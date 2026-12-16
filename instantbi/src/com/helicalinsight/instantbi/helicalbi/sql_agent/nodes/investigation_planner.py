"""LLM + fallback builders for strategy-aware InvestigationPlan charts.

Used by the plan-context graph's draft node. Prompt framing (think flat-SQL
rules, persona/strategy blocks) is assembled here; strategy selection itself
lives in ``helicalbi.sql_agent.strategy``.
"""
from __future__ import annotations

import logging
import re
import time
from typing import Any, Dict, List, Mapping, Optional

from langchain_core.messages import AIMessage, HumanMessage
from langchain_core.prompts import PromptTemplate

from helicalbi.sql_agent.config import (
    CONTEXT_PLAN_PROMPT,
    SQL_SHAPE_DERIVED_TABLES,
    THINK_FLAT_SQL_PLAN_RULES,
)
from helicalbi.sql_agent.constants import (
    CAP_KEY_APPLICABLE_TO,
    CAP_KEY_APPLICABLE_TO_SNAKE,
    DEFAULT_DASHBOARD_SUB_QUESTIONS,
    DEFAULT_OVERVIEW_CHARS,
    MIN_KPI_QUESTIONS,
    MIN_SUPPORTING_QUESTIONS,
)
from helicalbi.sql_agent.prompt import _THINK_QUESTION_SYSTEM
from helicalbi.sql_agent.llm import invoke_agent_model
from helicalbi.sql_agent.models import DashboardChartSpec, InvestigationPlan
from helicalbi.sql_agent.modes import truncate_text
from helicalbi.sql_agent.personas import DEFAULT_PERSONA, PERSONA_TIERS, persona_prompt_block
from helicalbi.sql_agent.strategy_tree import (
    analytical_operations_prompt_block,
    attach_strategy,
    charts_from_strategy,
    charts_within_diagnostic_scope,
    diagnostic_activity_reason,
    diagnostic_capabilities_prompt_block,
    diagnostic_field_scope,
    diagnostic_scope_lock,
    get_strategy,
    iter_applicable_measures,
    list_strategies,
    load_analytical_operations,
    select_analytical_operations,
    select_strategy,
    strategy_catalog_prompt_block,
    strategy_prompt_block,
)

logger = logging.getLogger(__name__)


def _resolve_strategy(
    question: str,
    persona: Mapping[str, Any],
    strategy: Optional[Mapping[str, Any]] = None,
) -> dict[str, Any]:
    if isinstance(strategy, Mapping) and strategy.get("id"):
        return dict(strategy)
    attached = persona.get("strategy") if isinstance(persona.get("strategy"), Mapping) else None
    if attached and attached.get("id"):
        return dict(attached)
    return select_strategy(question, persona=persona)


def _applied_strategy(
    parsed: InvestigationPlan,
    suggested: Mapping[str, Any],
) -> dict[str, Any]:
    """Honor an LLM substitution when it is a real catalog strategy; keep hints."""
    catalog = list_strategies()
    forced = str((suggested.get("selection") or {}).get("source") or "") == "hint"
    if forced:
        return dict(suggested)
    candidate = str(parsed.strategy_id or "").strip()
    if not candidate and parsed.strategies:
        candidate = str(parsed.strategies[0] or "").strip()
    suggested_id = str(suggested.get("id") or "")
    if not candidate or candidate not in catalog:
        return dict(suggested)
    applied = get_strategy(candidate)
    selection = dict(suggested.get("selection") or {})
    if candidate != suggested_id:
        selection["source"] = "llm_adapt"
        selection["suggested_strategy_id"] = suggested_id
    selection["strategy_id"] = candidate
    applied["selection"] = selection
    return applied


def fallback_investigation_plan(
    question: str,
    *,
    persona: Mapping[str, Any],
    max_charts: int = DEFAULT_DASHBOARD_SUB_QUESTIONS,
    strategy: Optional[Mapping[str, Any]] = None,
    selected_domains: Optional[List[str]] = None,
    selected_topics: Optional[List[str]] = None,
) -> InvestigationPlan:
    """Deterministic plan from the selected strategy's JSON chart skeleton."""
    chosen = _resolve_strategy(question, persona, strategy)
    if chosen.get("id") and not chosen.get("charts"):
        chosen = {**get_strategy(str(chosen.get("id"))), **chosen}
    name = str(persona.get("name") or DEFAULT_PERSONA)
    strategy_id = str(chosen.get("id") or "")
    charts = [
        DashboardChartSpec.model_validate(item)
        for item in charts_from_strategy(chosen, question, max_charts=max_charts)
    ]
    domains = [str(d).strip() for d in (selected_domains or []) if str(d).strip()]
    topics = [str(t).strip() for t in (selected_topics or []) if str(t).strip()]
    return InvestigationPlan(
        persona=name,
        tier=str(persona.get("tier") or PERSONA_TIERS.get(name) or "tactical"),
        strategies=[strategy_id] if strategy_id else [],
        strategy_id=strategy_id,
        domain=domains[0] if domains else "",
        topics=topics,
        original_question=question,
        rationale=(
            f"Fallback {name} plan using decision-tree strategy "
            f"{chosen.get('title') or strategy_id}."
        ),
        charts=charts,
    )



def _charts_for_configured_scope(scope: Mapping[str, Any]) -> list[DashboardChartSpec]:
    """One flat question per configured strategy, using only the configured fields."""
    measures = [str(name).strip() for name in (scope.get("measures") or []) if str(name).strip()]
    dimensions = [str(name).strip() for name in (scope.get("dimensions") or []) if str(name).strip()]
    measure_text = ", ".join(measures) if measures else "the configured measure"
    dimension_text = ", ".join(dimensions)
    charts: list[DashboardChartSpec] = []
    for name in scope.get("strategies") or []:
        strategy_name = str(name).strip()
        if not strategy_name:
            continue
        if dimension_text:
            question = f"What is {measure_text} by {dimension_text} using {strategy_name}?"
        else:
            question = f"What is {measure_text} using {strategy_name}?"
        charts.append(
            DashboardChartSpec(
                level="L1",
                title=strategy_name.replace("_", " ").title(),
                question=question,
                viz_hint="bar" if dimensions else "line",
                purpose=f"Configured {strategy_name} question.",
                operation=strategy_name,
                analytical_strategy=strategy_name,
                components=[*measures, *dimensions],
                measure_hints=list(measures),
            )
        )
    return charts


def _constrain_think_plan(
    plan: InvestigationPlan,
    scope: Mapping[str, Any],
) -> InvestigationPlan:
    """Drop think-mode charts that leave the configured strategy, measure, and dimension set."""
    kept = charts_within_diagnostic_scope(
        [chart.model_dump() for chart in (plan.charts or [])],
        scope,
    )
    charts = [DashboardChartSpec.model_validate(chart) for chart in kept] or _charts_for_configured_scope(scope)
    if not charts:
        return plan
    data = plan.model_dump()
    data["charts"] = [chart.model_dump() for chart in charts]
    data["analytical_operations"] = list(scope.get("strategies") or [])
    activity = str(scope.get("activity_reason") or "").strip()
    if activity:
        data["rationale"] = activity
    data["query_analytical_strategies"] = [
        {"question": chart.question, "analytical_strategy": chart.operation}
        for chart in charts
        if str(chart.question or "").strip()
    ]
    return InvestigationPlan.model_validate(data)


def _frame_think_questions(
    *,
    inputs: dict[str, Any],
    state: Optional[Dict[str, Any]],
) -> InvestigationPlan:
    """Think-only planner. Context is fixed; the agent only frames questions."""
    from langchain.agents import create_agent

    from helicalbi.common.LlmInvokeHelper import (
        get_token_usage_factory,
        merge_time_consumed,
        merge_token_usage,
    )
    from helicalbi.common.configuration import llm as default_llm
    from helicalbi.model.TimeConsumed import TimeConsumed

    user_prompt = PromptTemplate(
        template=CONTEXT_PLAN_PROMPT,
        input_variables=list(inputs.keys()),
        partial_variables={
            "format_instructions": (
                "Return the investigation plan fields. Domain and topics are already chosen."
            ),
        },
    )
    agent = create_agent(
        default_llm,
        tools=None,
        system_prompt=_THINK_QUESTION_SYSTEM,
        response_format=InvestigationPlan,
        name="think_question_framer",
    )
    started = time.perf_counter()
    result = agent.invoke({"messages": [HumanMessage(content=user_prompt.format(**inputs))]})
    elapsed = time.perf_counter() - started
    structured = result.get("structured_response") if isinstance(result, dict) else None
    if isinstance(structured, InvestigationPlan):
        parsed = structured
    elif isinstance(structured, dict):
        parsed = InvestigationPlan.model_validate(structured)
    else:
        raise ValueError("Think question agent returned no investigation plan")
    if state is not None:
        for message in reversed(list(result.get("messages") or [])):
            if isinstance(message, AIMessage):
                usage = get_token_usage_factory(None).from_ai_message(message)
                merge_token_usage(state, usage)
                merge_time_consumed(state, TimeConsumed(llm_seconds=round(elapsed, 3)))
                break
    return parsed


def _cap_charts(plan: InvestigationPlan, max_charts: int) -> InvestigationPlan:
    limit = max(1, int(max_charts or 1))
    if len(plan.charts) <= limit:
        return plan
    capped_charts = plan.charts[:limit]
    queries = [
        {
            "question": str(chart.question or "").strip(),
            "analytical_strategy": str(chart.analytical_strategy or chart.operation or "").strip(),
        }
        for chart in capped_charts
        if str(chart.question or "").strip()
    ]
    return plan.model_copy(update={"charts": capped_charts, "query_analytical_strategies": queries})


def _is_kpi_chart(chart: DashboardChartSpec) -> bool:
    return str(chart.viz_hint or "").strip().lower() == "kpi"


# Dashboard/filter meta-clauses the LLM sometimes echoes into question
# prose (e.g. ", filtered by the dashboard's sales_date window ...").
# Filter connection belongs in components/measure_hints, not wording.
_META_FILTER_CLAUSE = re.compile(
    r",?\s*(?:filtered|scoped) by (?:the\s+)?(?:dashboard|this dashboard|these filters|the selected filters)\b.*$",
    re.IGNORECASE,
)


def clean_question_text(question: str) -> str:
    """Remove dashboard/filter meta-clauses from a framed question."""
    cleaned = _META_FILTER_CLAUSE.sub("", str(question or "").strip()).strip().rstrip(",").strip()
    if cleaned and not cleaned.endswith("?"):
        cleaned += "?"
    return cleaned


def _is_aggregate_chart(chart: DashboardChartSpec) -> bool:
    """Single-value question (no dimension breakdown) -> renders as a KPI card."""
    hints = {str(value).strip().lower() for value in (chart.measure_hints or [])}
    dims = [
        str(component).strip()
        for component in (chart.components or [])
        if str(component).strip() and str(component).strip().lower() not in hints
    ]
    return not dims and not re.search(r"\bby\s+\w", str(chart.question or "").lower())


def _ensure_min_kpi_questions(
    plan: InvestigationPlan,
    diagnostic_capabilities: Optional[List[Dict[str, Any]]],
    scope: Optional[Mapping[str, Any]] = None,
) -> InvestigationPlan:
    """Guarantee the configured KPI + supporting question mix.

    With or without diagnostic capabilities, the plan keeps at least
    MIN_KPI_QUESTIONS KPI questions and at least MIN_SUPPORTING_QUESTIONS
    non-KPI supporting questions, all connected to the dashboard filters.
    Existing aggregate (single-value) questions are promoted to KPI
    first, then breakdown questions referencing an applicable measure;
    shortfalls are filled with new aggregate KPI questions over the
    applicable measures (total / period variants), which execution
    renders as KPI cards. KPI charts are ordered first so chart caps
    keep them.
    """
    caps = list(diagnostic_capabilities or [])

    charts = list(plan.charts or [])
    kpi_count = sum(1 for chart in charts if _is_kpi_chart(chart))
    if (
        kpi_count >= MIN_KPI_QUESTIONS
        and len(charts) - kpi_count >= MIN_SUPPORTING_QUESTIONS
    ):
        return plan

    applicable: list[str] = []
    for cap in caps:
        if isinstance(cap, Mapping):
            applicable.extend(
                iter_applicable_measures(
                    cap.get(CAP_KEY_APPLICABLE_TO) or cap.get(CAP_KEY_APPLICABLE_TO_SNAKE)
                )
            )
    scope_measures = [
        str(name).strip() for name in ((scope or {}).get("measures") or []) if str(name).strip()
    ]
    scope_dimensions = [
        str(name).strip() for name in ((scope or {}).get("dimensions") or []) if str(name).strip()
    ]
    scope_strategies = [
        str(name).strip() for name in ((scope or {}).get("strategies") or []) if str(name).strip()
    ]
    preferred = scope_measures or applicable

    def _references_preferred(chart: DashboardChartSpec) -> bool:
        names = {
            str(value).strip().lower()
            for value in list(chart.measure_hints or []) + list(chart.components or [])
        }
        return any(measure.lower() in names for measure in preferred)

    candidates = [chart for chart in charts if not _is_kpi_chart(chart)]

    def _promotion_rank(chart: DashboardChartSpec) -> int:
        aggregate = _is_aggregate_chart(chart)
        preferred_ref = _references_preferred(chart)
        if aggregate and preferred_ref:
            return 0
        if aggregate:
            return 1
        return 2 if preferred_ref else 3

    # Stable partition: aggregate questions about an applicable measure
    # first (they render as KPI cards), then other aggregates, then
    # breakdowns referencing an applicable measure.
    candidates.sort(key=_promotion_rank)
    for chart in candidates:
        if kpi_count >= MIN_KPI_QUESTIONS:
            break
        chart.viz_hint = "kpi"
        kpi_count += 1

    measures = list(preferred)
    if not measures:
        for chart in charts:
            for measure in chart.measure_hints or []:
                if str(measure).strip() and str(measure).strip() not in measures:
                    measures.append(str(measure).strip())
    topic = (
        next((chart.topic for chart in charts if chart.topic), "")
        or (plan.topics[0] if plan.topics else "")
    )
    operation = scope_strategies[0] if scope_strategies else ""
    # Without a diagnostic scope, reuse the dimensions the planned
    # charts already use (components that are not measures) so synthesized
    # questions stay connected to the same dashboard filters.
    derived_dimensions: list[str] = []
    for chart in charts:
        hints = {str(value).strip().lower() for value in (chart.measure_hints or [])}
        for component in chart.components or []:
            name = str(component).strip()
            if name and name.lower() not in hints and name not in derived_dimensions:
                derived_dimensions.append(name)
    dimension_options = scope_dimensions or derived_dimensions

    if kpi_count < MIN_KPI_QUESTIONS:
        # Synthesize aggregate KPI questions (single-value totals, with
        # period variants) so execution renders KPI cards, not grouped
        # bar charts. Dedupe against KPI questions already in the plan.
        variant_phrases = ("this year", "last year", "vs prior period", "vs target")
        represented_variants: set[tuple[str, str]] = set()
        for chart in charts:
            if not _is_kpi_chart(chart):
                continue
            question_lower = str(chart.question or "").lower()
            variant = next((v for v in variant_phrases if v in question_lower), "")
            for measure in chart.measure_hints or []:
                represented_variants.add((str(measure).strip().lower(), variant))
        synthesized: list[DashboardChartSpec] = []
        for measure in measures:
            for variant in ("", *variant_phrases):
                if kpi_count >= MIN_KPI_QUESTIONS:
                    break
                if (measure.lower(), variant) in represented_variants:
                    continue
                question = (
                    f"What is the total {measure} {variant}?"
                    if variant
                    else f"What is the total {measure}?"
                )
                synthesized.append(
                    DashboardChartSpec(
                        level="L0",
                        title=f"{measure} {variant}".strip() if variant else f"{measure} KPI",
                        question=question,
                        viz_hint="kpi",
                        purpose="KPI question connected to the dashboard filters.",
                        context_anchor=variant if variant.startswith("vs") else "",
                        topic=topic,
                        components=[measure],
                        measure_hints=[measure],
                        operation=operation,
                        analytical_strategy=operation,
                    )
                )
                represented_variants.add((measure.lower(), variant))
                kpi_count += 1
            if kpi_count >= MIN_KPI_QUESTIONS:
                break
        charts = synthesized + charts


    # Supporting (non-KPI) questions: a plan must not be KPI-only.
    non_kpi_count = sum(1 for chart in charts if not _is_kpi_chart(chart))
    if non_kpi_count < MIN_SUPPORTING_QUESTIONS:
        represented_support = {
            (
                str(measure).strip().lower(),
                str(dimension).strip().lower(),
            )
            for chart in charts
            if not _is_kpi_chart(chart)
            for measure in (chart.measure_hints or [])
            for dimension in (list(chart.components or []) + [""])
            if str(measure).strip()
        }
        synthesized_support: list[DashboardChartSpec] = []
        for measure in measures:
            for dimension in ([*dimension_options, ""] if dimension_options else [""]):
                if non_kpi_count >= MIN_SUPPORTING_QUESTIONS:
                    break
                if (measure.lower(), dimension.lower()) in represented_support:
                    continue
                synthesized_support.append(
                    DashboardChartSpec(
                        level="L1" if dimension else "L2",
                        title=f"{measure} by {dimension}" if dimension else f"{measure} trend",
                        question=(
                            f"What is {measure} by {dimension}?"
                            if dimension
                            else f"How has {measure} changed over time?"
                        ),
                        viz_hint="bar" if dimension else "line",
                        purpose=(
                            "Supporting breakdown question connected to the "
                            "dashboard filters."
                        ),
                        topic=topic,
                        components=[measure, dimension] if dimension else [measure],
                        measure_hints=[measure],
                        operation=operation,
                        analytical_strategy=operation,
                    )
                )
                non_kpi_count += 1
            if non_kpi_count >= MIN_SUPPORTING_QUESTIONS:
                break
        if non_kpi_count < MIN_SUPPORTING_QUESTIONS:
            # Measure x dimension combinations exhausted: period-variant
            # supporting questions (trend/comparison) fill the minimum.
            existing_questions = {
                str(chart.question or "").strip().lower() for chart in charts
            }
            for measure in measures:
                for variant_question, viz_hint in (
                    (f"What is {measure} this year vs last year?", "line"),
                    (f"How has {measure} changed vs the prior period?", "line"),
                    (f"What is {measure} by period?", "bar"),
                ):
                    if non_kpi_count >= MIN_SUPPORTING_QUESTIONS:
                        break
                    if variant_question.lower() in existing_questions:
                        continue
                    synthesized_support.append(
                        DashboardChartSpec(
                            level="L2",
                            title=f"{measure} period comparison",
                            question=variant_question,
                            viz_hint=viz_hint,
                            purpose=(
                                "Supporting breakdown question connected to the "
                                "dashboard filters."
                            ),
                            topic=topic,
                            components=[measure],
                            measure_hints=[measure],
                            operation=operation,
                            analytical_strategy=operation,
                        )
                    )
                    existing_questions.add(variant_question.lower())
                    non_kpi_count += 1
                if non_kpi_count >= MIN_SUPPORTING_QUESTIONS:
                    break
        charts = charts + synthesized_support

    if kpi_count >= MIN_KPI_QUESTIONS:
        charts = [chart for chart in charts if _is_kpi_chart(chart)] + [
            chart for chart in charts if not _is_kpi_chart(chart)
        ]
    return plan.model_copy(update={"charts": charts})


def build_investigation_plan(
    question: str,
    *,
    persona: Mapping[str, Any],
    semantic_overview: str = "",
    grounding_pack: str = "",
    validation_feedback: str = "",
    max_charts: int = DEFAULT_DASHBOARD_SUB_QUESTIONS,
    overview_chars: int = DEFAULT_OVERVIEW_CHARS,
    state: Optional[Dict[str, Any]] = None,
    strategy: Optional[Mapping[str, Any]] = None,
    selected_domains: Optional[List[str]] = None,
    selected_topics: Optional[List[str]] = None,
    flat_sql: bool = False,
    analytical_operations: Optional[List[Dict[str, Any]]] = None,
    diagnostic_capabilities: Optional[List[Dict[str, Any]]] = None,
    diagnostic_use_plan: Optional[List[Dict[str, Any]]] = None,
) -> InvestigationPlan:
    """LLM plan guided by strategy + topic grounding pack."""
    diag_caps = list(diagnostic_capabilities or [])
    chosen = _resolve_strategy(question, persona, strategy)
    if chosen.get("id") and not chosen.get("charts"):
        chosen = {**get_strategy(str(chosen.get("id"))), **chosen}
    if not diag_caps and isinstance(chosen, Mapping) and chosen.get("diagnostic_capability"):
        diag_caps = [dict(chosen["diagnostic_capability"])]
    work_persona = attach_strategy(persona, chosen)
    domains = [str(d).strip() for d in (selected_domains or []) if str(d).strip()]
    topics = [str(t).strip() for t in (selected_topics or []) if str(t).strip()]
    scope = (
        diagnostic_field_scope(list(diagnostic_use_plan or []), diag_caps)
        if flat_sql
        else {"strategies": [], "measures": [], "dimensions": []}
    )
    ops = (
        list(analytical_operations)
        if analytical_operations is not None
        else select_analytical_operations(question, diagnostic_capabilities=diag_caps)
    )
    if scope["strategies"]:
        by_name = {
            str(op.get("operation") or "").strip().lower(): op
            for op in load_analytical_operations()
            if str(op.get("operation") or "").strip()
        }
        for op in ops:
            name = str(op.get("operation") or "").strip()
            if name:
                by_name[name.lower()] = op
        configured_ops = [
            by_name[name.lower()]
            for name in scope["strategies"]
            if name.lower() in by_name
        ]
        if configured_ops:
            ops = configured_ops
    fallback = fallback_investigation_plan(
        question,
        persona=work_persona,
        max_charts=max_charts,
        strategy=chosen,
        selected_domains=domains,
        selected_topics=topics,
    )
    overview = truncate_text(semantic_overview or "", overview_chars)
    pack = truncate_text(grounding_pack or overview, overview_chars)
    feedback = str(validation_feedback or "").strip()
    chart_limit = max(1, int(max_charts or 1)) if max_charts is not None else None
    sql_shape_rules = SQL_SHAPE_DERIVED_TABLES
    if flat_sql:
        chart_limit = None
        sql_shape_rules = THINK_FLAT_SQL_PLAN_RULES
    strategy_block = strategy_prompt_block(chosen)
    if scope["strategies"]:
        strategy_block = (
            strategy_block
            + "\nDashboard layout slots above are optional. "
            "Do not write a question for every band. "
            "Every question must use the configured analytical strategy and only the configured dimensions."
        )
    catalog = strategy_catalog_prompt_block(exclude_id=str(chosen.get("id") or ""))
    if scope["strategies"]:
        catalog = (
            "None. Do not substitute another strategy. Configured strategies: "
            + ", ".join(scope["strategies"])
            + "."
        )
    else:
        catalog = (
            "Use only if the suggested strategy is a poor fit for the semantic model.\n"
            + catalog
        )
    operations_block = analytical_operations_prompt_block(ops)
    if scope["strategies"] and operations_block:
        operations_block = (
            "Configured analytical strategies (these are the only operations allowed):\n"
            + operations_block
        )
    prompt_inputs = {
        "persona_block": persona_prompt_block(work_persona),
        "strategy_block": strategy_block,
        "strategy_catalog": catalog,
        "analytical_operations_block": operations_block,
        "diagnostic_capabilities_block": diagnostic_capabilities_prompt_block(
            diag_caps,
            use_plan=list(diagnostic_use_plan or []) if flat_sql else None,
        ),
        "scope_lock": diagnostic_scope_lock(scope) if flat_sql else "",
        "original_question": question,
        "semantic_overview": overview,
        "grounding_pack": pack or "(no topic grounding pack; use semantic overview)",
        "validation_feedback": (
            f"Validation feedback from prior draft:\n{feedback}" if feedback else ""
        ),
        "max_charts": max_charts,
        "chart_limit": "",
        "sql_shape_rules": sql_shape_rules,
    }
    if domains or topics:
        prompt_inputs["validation_feedback"] = (
            "Finalized context (do not change): "
            f"domain={domains[:1]}; topics={topics}.\n"
            + str(prompt_inputs["validation_feedback"] or "")
        ).strip()
    try:
        if flat_sql:
            parsed = _frame_think_questions(inputs=prompt_inputs, state=state)
        else:
            parsed = invoke_agent_model(
                CONTEXT_PLAN_PROMPT,
                prompt_inputs,
                InvestigationPlan,
                state=state,
            )
    except Exception:
        logger.exception("Investigation planner LLM failed; using fallback plan")
        return _ensure_min_kpi_questions(fallback, diag_caps, scope)

    charts: List[DashboardChartSpec] = list(parsed.charts or [])
    if not charts and scope["strategies"]:
        charts = _charts_for_configured_scope(scope)
    if not charts:
        return _ensure_min_kpi_questions(fallback, diag_caps, scope)
    applied = _applied_strategy(parsed, chosen)
    data = parsed.model_dump()
    strategy_id = str(applied.get("id") or chosen.get("id") or parsed.strategy_id or "")
    data["persona"] = work_persona.get("name") or parsed.persona or DEFAULT_PERSONA
    data["tier"] = work_persona.get("tier") or parsed.tier or fallback.tier
    data["strategies"] = [strategy_id] if strategy_id else list(parsed.strategies or fallback.strategies)
    data["strategy_id"] = strategy_id
    data["original_question"] = question
    data["charts"] = charts
    if domains and (flat_sql or not str(data.get("domain") or "").strip()):
        data["domain"] = domains[0]
    if topics and (flat_sql or not data.get("topics")):
        data["topics"] = topics
    if ops and not data.get("analytical_operations"):
        data["analytical_operations"] = [
            str(op.get("operation") or "").strip()
            for op in ops
            if str(op.get("operation") or "").strip()
        ]
    plan = InvestigationPlan.model_validate(data)
    if flat_sql and scope["strategies"]:
        scope = {
            **scope,
            "activity_reason": diagnostic_activity_reason(diag_caps, scope),
        }
        plan = _constrain_think_plan(plan, scope)
    plan = _ensure_min_kpi_questions(plan, diag_caps, scope)
    for chart in plan.charts or []:
        chart.question = clean_question_text(chart.question)
    if flat_sql and len(plan.charts) > DEFAULT_DASHBOARD_SUB_QUESTIONS:
        plan = _cap_charts(plan, DEFAULT_DASHBOARD_SUB_QUESTIONS)
    elif chart_limit is not None and not flat_sql:
        # The configured minimum question mix (KPI + supporting) wins over
        # a smaller caller chart limit.
        effective_limit = max(
            chart_limit, MIN_KPI_QUESTIONS + MIN_SUPPORTING_QUESTIONS
        )
        return _cap_charts(plan, effective_limit)
    return plan

