"""Deterministic execution of a stored investigation plan (no ReAct planner).

Each chart runs: semantic retrieve → generate SQL → execute (with retry) →
build report → insight. Progress phrases and failure defaults live in
``helicalbi.sql_agent.constants``. Plan domain/topic seeding uses
``helicalbi.sql_agent.util.normalize``.
"""
from __future__ import annotations

import logging
import random
from typing import Any, Dict, List, Sequence

from helicalbi.sql_agent.activity_details import append_trace, trace_entry
from helicalbi.sql_agent.constants import (
    CHART_BUILD_FAILURE_DEFAULT,
    DEFAULT_DASHBOARD_SUB_QUESTIONS,
    EXECUTE_STEP_DEFAULT_LABEL,
    EXECUTE_STEP_DONE,
    EXECUTE_STEP_FAILED,
    EXECUTE_STEP_STARTED,
)
from helicalbi.sql_agent.state import AgentState
from helicalbi.sql_agent.tools.analysis import analysis_tools
from helicalbi.sql_agent.tools.context import AgentToolContext
from helicalbi.sql_agent.tools.report import report_tools
from helicalbi.sql_agent.tools.semantic import semantic_tools
from helicalbi.sql_agent.tools.findings import value_found_summary
from helicalbi.sql_agent.tools.sql import sql_tools
from helicalbi.sql_agent.util.normalize import as_name_list, plan_scope
from helicalbi.sql.sql_retry import SQL_RETRY_MAX, rewrite_failed_sql_prompt

logger = logging.getLogger(__name__)


def planned_charts(state: AgentState | dict[str, Any] | None) -> List[dict[str, Any]]:
    """Chart specs from the stored plan that have a non-empty question."""
    plan = (state or {}).get("investigation_plan") or {}
    charts: List[dict[str, Any]] = []
    for chart in plan.get("charts") or []:
        if not isinstance(chart, dict):
            continue
        question = str(chart.get("question") or "").strip()
        if question:
            charts.append(chart)
    return charts


def has_planned_charts(state: AgentState | dict[str, Any] | None) -> bool:
    return bool(planned_charts(state))


def _as_name_list(value: Any) -> List[str]:
    """Backward-compatible alias for :func:`as_name_list`."""
    return as_name_list(value)


def _merge(state: dict[str, Any], patch: Any) -> dict[str, Any]:
    if not isinstance(patch, dict) or not patch:
        return state
    merged = dict(state)
    merged.update(patch)
    return merged


def _seed_plan_scope(work: dict[str, Any]) -> tuple[list[str], list[str]]:
    """Copy plan topics/domains onto working state (fallback to prior selections)."""
    plan = work.get("investigation_plan") or {}
    topics, domains = plan_scope(plan)
    topics = topics or as_name_list(work.get("selected_topics"))
    domains = domains or as_name_list(work.get("selected_domains"))
    if topics:
        work["selected_topics"] = topics
    if domains:
        work["selected_domains"] = domains
    return topics, domains


def _apply_viz_hint(work: dict[str, Any], chart: dict[str, Any]) -> dict[str, Any]:
    hint = str(chart.get("viz_hint") or "").strip()
    if not hint:
        return work
    work["viz_hint"] = hint
    # Planned hint survives the viz-selection LLM, which overwrites
    # viz_hint with its own pick; the filler honors it when compatible.
    work["planned_viz_hint"] = hint
    session = work.get("session_context")
    if not isinstance(session, dict):
        return work
    last = session.get("_last_sql_state")
    if isinstance(last, dict):
        last = dict(last)
        last["viz_hint"] = hint
        last["planned_viz_hint"] = hint
        last["visualization"] = hint
        session["_last_sql_state"] = last
        work["session_context"] = session
    return work


def _append_failure(work: dict[str, Any], question: str, error: str, *, title: str = "") -> dict[str, Any]:
    ctx = AgentToolContext(work)
    seq = ctx.unique_seq()
    collected = list(work.get("collected_data") or [])
    message = (error or CHART_BUILD_FAILURE_DEFAULT).strip()
    collected.append(
        {
            "sub_question": question,
            "title": title,
            "pruned_schema": work.get("current_schema_subset") or "",
            "generated_sql": work.get("generated_sql") or "",
            "execution_result": message,
            "analysis": message,
            "chat_response": {
                "error": message,
                "summary": {"insight": message},
                "data": [],
                "viz": {},
                "sql": {},
            },
            "report_model": {},
            "chat_seq_id": seq,
            "include_in_dashboard": False,
        }
    )
    work["collected_data"] = collected
    work["current_chat_seq_id"] = seq
    return work


def _rewrite_prompt(question: str, sql: str, error: str, *, flat_sql: bool = False) -> str:
    """Feed prior SQL + engine error into the next generation attempt."""
    return rewrite_failed_sql_prompt(question, sql, error, flat_sql=flat_sql)


def _needs_prior_value(chart: Dict[str, Any], question: str) -> bool:
    """True when this question is a drill-down that depends on the previous result."""
    if chart.get("uses_prior_value") is True:
        return True
    text = question.lower()
    return "value found" in text or "previous question" in text


def _with_prior_value(prompt: str, *, prior_question: str, prior_value: str) -> str:
    """Attach the value found by the previous question when a drill-down needs it."""
    if "Value found:" in prompt:
        return prompt
    found = prior_value.strip() or "No value was returned by the previous question."
    block = (
        "Drill-down: this question depends on the previous result. "
        "Filter or focus using the value found. Keep the same measure and dimensions.\n"
        f"Previous question: {prior_question or '(none)'}\n"
        f"Value found: {found}"
    )
    return f"{prompt.rstrip()}\n\n{block}"


# Aliases kept for any external monkeypatches that target these names.
_STEP_STARTED = EXECUTE_STEP_STARTED
_STEP_DONE = EXECUTE_STEP_DONE
_STEP_FAILED = EXECUTE_STEP_FAILED


def _step_status_line(phrases: Sequence[str], label: str, *, lead: bool) -> str:
    """Pick one phrase at random and place it beside the step title."""
    phrase = random.choice(phrases)
    text = (label or EXECUTE_STEP_DEFAULT_LABEL).strip()
    if lead:
        return f"{phrase} {text}."
    return f"{text} {phrase}."


def execute_plan_node(state: AgentState) -> Dict[str, Any]:
    """Run each planned chart: generate_sql → execute_query → build_report.

    On execute failure, rewrite SQL from the error in an agentic retry loop.
    """
    work = dict(state)
    charts = planned_charts(work)
    max_charts = int(
        work.get("max_sub_questions") or len(charts) or DEFAULT_DASHBOARD_SUB_QUESTIONS
    )
    charts = charts[: max(1, max_charts)]
    plan_topics, plan_domains = _seed_plan_scope(work)
    loops = 0
    original = str(work.get("original_question") or "").strip()

    activity_trace = list(work.get("activity_trace") or [])
    chart_traces: List[Dict[str, Any]] = []
    try:
        retrieved = semantic_tools.retrieve(original or (charts[0]["question"] if charts else ""), work)
        work = _merge(work, retrieved.get("state_patch") or {})
        loops += 1
        activity_trace = append_trace(
            activity_trace,
            trace_entry(
                "semantic_retrieve",
                stage="execute_graph",
                result={
                    "topics": list(work.get("selected_topics") or []),
                    "domains": list(work.get("selected_domains") or []),
                },
                reason="Retrieved semantic scope for planned chart execution.",
            ),
        )
    except Exception:
        logger.exception("Plan execute: semantic retrieve failed")
        activity_trace = append_trace(
            activity_trace,
            trace_entry(
                "semantic_retrieve",
                stage="execute_graph",
                status="error",
                reason="Semantic retrieve failed; continuing with plan scope.",
            ),
        )
    if plan_topics:
        work["selected_topics"] = plan_topics
    if plan_domains:
        work["selected_domains"] = plan_domains

    logger.info("Plan execute: %s chart(s) in stored order", len(charts))
    prior_question = ""
    prior_value = ""
    session = work.get("session_context") if isinstance(work.get("session_context"), dict) else {}
    progress_cb = session.get("_on_progress") if isinstance(session, dict) else None

    def _progress(stage: str, status: str, message: str) -> None:
        if callable(progress_cb):
            try:
                progress_cb(stage, status, message)
            except Exception:
                logger.debug("execute_plan progress callback failed", exc_info=True)

    for chart_index, chart in enumerate(charts, start=1):
        question = str(chart.get("question") or "").strip()
        title = str(chart.get("title") or "").strip()
        want_chart = chart.get("include_in_dashboard") is not False
        label = title or question
        logger.info("Plan execute chart=%s question=%s", title or "untitled", question)
        _progress(
            "think_step",
            "started",
            _step_status_line(_STEP_STARTED, label, lead=True),
        )
        step_ok = True

        try:
            chart_topic = str(chart.get("topic") or "").strip()
            chart_components = [
                str(item).strip()
                for item in (chart.get("components") or [])
                if str(item).strip()
            ]
            chart_hints = [
                str(item).strip()
                for item in (chart.get("measure_hints") or [])
                if str(item).strip()
            ]
            if chart_topic or plan_topics:
                work["selected_topics"] = list(
                    dict.fromkeys(
                        ([chart_topic] if chart_topic else []) + list(plan_topics or [])
                    )
                )
            if plan_domains:
                work["selected_domains"] = list(plan_domains)
            work["chart_components"] = chart_components
            work["chart_measure_hints"] = chart_hints
            if chart_components or chart_hints:
                hint_bits = []
                if chart_hints:
                    hint_bits.append("Preferred measures: " + ", ".join(chart_hints))
                if chart_components:
                    hint_bits.append("Preferred components: " + ", ".join(chart_components))
                prior = str(work.get("current_semantic_context") or "").strip()
                work["current_semantic_context"] = (
                    f"{prior}\n" + "\n".join(hint_bits) if prior else "\n".join(hint_bits)
                ).strip()

            prompt = question
            drill_down = _needs_prior_value(chart, question)
            if drill_down:
                prompt = _with_prior_value(
                    prompt,
                    prior_question=prior_question,
                    prior_value=prior_value,
                )
            executed: Dict[str, Any] = {"ok": False, "error": "SQL execution failed"}
            sql_attempts = 0
            last_error = ""
            for attempt in range(SQL_RETRY_MAX):
                sql_attempts = attempt + 1
                generated = sql_tools.generate(question, work, prompt=prompt)
                work = _merge(work, generated.get("state_patch") or {})
                loops += 1
                if not generated.get("ok"):
                    executed = {
                        "ok": False,
                        "error": generated.get("error") or "SQL generation failed",
                    }
                    last_error = str(executed["error"])
                    # Still try rewrite from generation error on next attempt.
                    prompt = _rewrite_prompt(
                        question,
                        work.get("generated_sql") or "",
                        executed["error"],
                        flat_sql=bool(work.get("flat_sql")),
                    )
                    if drill_down:
                        prompt = _with_prior_value(
                            prompt,
                            prior_question=prior_question,
                            prior_value=prior_value,
                        )
                    continue

                sql = generated.get("sql") or work.get("generated_sql") or ""
                executed = sql_tools.execute(sql, work)
                work = _merge(work, executed.get("state_patch") or {})
                loops += 1
                if executed.get("ok"):
                    break
                err = executed.get("error") or work.get("sql_error") or "SQL execution failed"
                last_error = str(err)
                logger.info(
                    "Plan execute retry %s/%s for %s: %s",
                    attempt + 1,
                    SQL_RETRY_MAX,
                    title or question[:40],
                    err,
                )
                prompt = _rewrite_prompt(
                    question,
                    sql,
                    err,
                    flat_sql=bool(work.get("flat_sql")),
                )
                if drill_down:
                    prompt = _with_prior_value(
                        prompt,
                        prior_question=prior_question,
                        prior_value=prior_value,
                    )

            if not executed.get("ok"):
                step_ok = False
                work = _append_failure(
                    work,
                    question,
                    executed.get("error") or "SQL execution failed",
                    title=title,
                )
                chart_traces.append(
                    {
                        "index": chart_index,
                        "question": question,
                        "title": title,
                        "status": "failed",
                        "sql_attempts": sql_attempts,
                        "result": last_error or executed.get("error") or "SQL execution failed",
                        "reason": (
                            f"SQL failed after {sql_attempts} attempt(s): "
                            f"{last_error or executed.get('error') or 'unknown error'}"
                        ),
                    }
                )
                prior_question = question
                prior_value = ""
                continue

            found = value_found_summary(work.get("query_result"))
            if found:
                prior_question = question
                prior_value = found

            if not want_chart:
                # Build report_model + sql metadata (and chat memory under parent_seq_N)
                # so Preview/Metrics work without a second interactive-chat call.
                work = _apply_viz_hint(work, chart)
                built = report_tools.build(question, work)
                work = _merge(work, built.get("state_patch") or {})
                loops += 1
                if not built.get("ok"):
                    analyzed = analysis_tools.analyze(
                        str(work.get("query_result") or "")[:4000],
                        work,
                        question=question,
                        title=title,
                    )
                    work = _merge(work, analyzed.get("state_patch") or {})
                    loops += 1
                    collected = list(work.get("collected_data") or [])
                    analysis_text = ""
                    if collected:
                        last = dict(collected[-1])
                        last["title"] = title
                        last["include_in_dashboard"] = False
                        collected[-1] = last
                        work["collected_data"] = collected
                        analysis_text = str(last.get("analysis") or "").strip()
                    chart_traces.append(
                        {
                            "index": chart_index,
                            "question": question,
                            "title": title,
                            "status": "ok",
                            "sql_attempts": sql_attempts,
                            "kind": "text_insight",
                            "result": analysis_text[:500],
                            "reason": (
                                str(chart.get("purpose") or "").strip()
                                or "Text insight produced after viz build failed."
                            ),
                        }
                    )
                    continue

                # Overlay: summary.insight stays on SqlSuccessPrompt (no result rows).
                # STEP_INSIGHT still writes analysis so the Conclusion can use findings.
                from helicalbi.sql_agent.tools.analysis import (
                    _llm_step_insight,
                    _sample_rows_from_raw,
                    _MAX_SAMPLE_ROWS,
                    apply_sql_success_insight,
                )

                sql_session = (
                    work.get("session_context")
                    if isinstance(work.get("session_context"), dict)
                    else {}
                )
                last_sql = (
                    sql_session.get("_last_sql_state")
                    if isinstance(sql_session, dict)
                    else None
                )
                sample_data: list = []
                if isinstance(last_sql, dict):
                    from helicalbi.sql_agent.tools.context import AgentToolContext

                    preview = AgentToolContext(work).preview_data(last_sql)
                    if isinstance(preview, list) and preview:
                        sample_data = preview[:_MAX_SAMPLE_ROWS]
                if not sample_data:
                    sample_data = _sample_rows_from_raw(
                        work.get("query_result") or "",
                        limit=_MAX_SAMPLE_ROWS,
                    )
                llm_insight = _llm_step_insight(
                    question=question,
                    title=title,
                    sql=str(work.get("generated_sql") or ""),
                    sample_data=sample_data,
                    state=work,
                )
                narrative_analysis = str(llm_insight.analysis or "").strip() if llm_insight else ""
                collected = list(work.get("collected_data") or [])
                if collected:
                    last = dict(collected[-1])
                    last["title"] = title
                    last["include_in_dashboard"] = False
                    last = apply_sql_success_insight(
                        last,
                        work,
                        question=question,
                        sql=str(work.get("generated_sql") or ""),
                        last_sql=last_sql if isinstance(last_sql, dict) else None,
                    )
                    if narrative_analysis:
                        last["analysis"] = narrative_analysis
                    chat_response = dict(last.get("chat_response") or {})
                    if not last.get("report_model") and chat_response.get("report_model"):
                        last["report_model"] = chat_response.get("report_model")
                    collected[-1] = last
                    work["collected_data"] = collected
                insight_text = ""
                if collected:
                    last_step = collected[-1]
                    summary = ((last_step.get("chat_response") or {}).get("summary") or {})
                    insight_text = str(summary.get("insight") or "").strip()
                loops += 1
                chart_traces.append(
                    {
                        "index": chart_index,
                        "question": question,
                        "title": title,
                        "status": "ok",
                        "sql_attempts": sql_attempts,
                        "kind": "text_insight",
                        "result": (insight_text or narrative_analysis)[:500],
                        "reason": (
                            str(chart.get("purpose") or "").strip()
                            or "Built report_model for Preview; narrative for final answer."
                        ),
                    }
                )
                continue

            work = _apply_viz_hint(work, chart)
            built = report_tools.build(question, work)
            work = _merge(work, built.get("state_patch") or {})
            loops += 1
            if not built.get("ok"):
                step_ok = False
                work = _append_failure(
                    work,
                    question,
                    built.get("error") or "Visualization failed",
                    title=title,
                )
                chart_traces.append(
                    {
                        "index": chart_index,
                        "question": question,
                        "title": title,
                        "status": "failed",
                        "sql_attempts": sql_attempts,
                        "kind": "visualization",
                        "result": built.get("error") or "Visualization failed",
                        "reason": "Query succeeded but visualization build failed.",
                    }
                )
                continue
            collected = list(work.get("collected_data") or [])
            if collected and title:
                last = dict(collected[-1])
                last["title"] = title
                collected[-1] = last
                work["collected_data"] = collected
            chart_traces.append(
                {
                    "index": chart_index,
                    "question": question,
                    "title": title,
                    "status": "ok",
                    "sql_attempts": sql_attempts,
                    "kind": "visualization",
                    "result": title or question,
                    "reason": (
                        str(chart.get("purpose") or "").strip()
                        or "Chart built for dashboard layout."
                    ),
                }
            )
        finally:
            _progress(
                "think_step",
                "done" if step_ok else "failed",
                _step_status_line(
                    _STEP_DONE if step_ok else _STEP_FAILED,
                    label,
                    lead=False,
                ),
            )

    activity_trace = append_trace(
        activity_trace,
        trace_entry(
            "execute_plan",
            stage="execute_graph",
            result={"charts": chart_traces, "chart_count": len(chart_traces)},
            reason=f"Executed {len(chart_traces)} planned question(s) in stored order.",
        ),
    )

    return {
        "collected_data": work.get("collected_data") or [],
        "asked_questions": work.get("asked_questions") or [],
        "session_context": work.get("session_context") or {},
        "selected_topics": work.get("selected_topics") or [],
        "selected_domains": work.get("selected_domains") or [],
        "current_semantic_context": work.get("current_semantic_context"),
        "current_schema_subset": work.get("current_schema_subset"),
        "token_usage": work.get("token_usage") or {},
        "tool_loop_count": loops,
        "is_complete": True,
        "generated_sql": work.get("generated_sql"),
        "query_result": work.get("query_result"),
        "sql_error": work.get("sql_error"),
        "current_sub_question": work.get("current_sub_question"),
        "current_chat_seq_id": work.get("current_chat_seq_id"),
        "current_chat_response": work.get("current_chat_response"),
        "activity_trace": activity_trace,
    }
