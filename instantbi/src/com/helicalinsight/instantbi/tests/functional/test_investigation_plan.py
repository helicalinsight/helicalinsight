"""Persona mapping, plan memory, and investigation planner fallbacks."""

import pytest

from helicalbi.common.ChatGraphMemory import chat_graph_memory
from helicalbi.sql_agent.investigation import (
    PLAN_READY_MESSAGE,
    create_and_store_plan,
    is_execute_plan_request,
    stored_plan_or_raise,
)
from helicalbi.sql_agent.models import DashboardChartSpec, InvestigationPlan
from helicalbi.sql_agent.nodes.investigation_planner import (
    build_investigation_plan,
    fallback_investigation_plan,
)
from helicalbi.sql_agent.personas import (
    PERSONA_ANALYST,
    PERSONA_EXECUTIVE,
    PERSONA_OPERATIONAL,
    PERSONA_TACTICAL,
    STRATEGY_INVERTED_PYRAMID,
    STRATEGY_MECE,
    STRATEGY_PROGRESSIVE_DISCLOSURE,
    STRATEGY_SEMANTIC_COLOR,
    resolve_persona,
)
from helicalbi.sql_agent.plan_memory import has_plan, load_plan, save_plan


pytestmark = pytest.mark.functional


@pytest.fixture(autouse=True)
def _clear_plan_memory():
    chat_graph_memory.clear()
    yield
    chat_graph_memory.clear()


def test_is_execute_plan_request():
    assert is_execute_plan_request("execute plan") is True
    assert is_execute_plan_request("  Execute   Plan  ") is True
    assert is_execute_plan_request("run_plan") is True
    assert is_execute_plan_request("compare sales", {"action": "execute"}) is True
    assert is_execute_plan_request("compare sales") is False
    assert is_execute_plan_request("execute a campaign") is False


def test_resolve_persona_from_role_and_profile():
    executive = resolve_persona([{"id": 1, "roleName": "CFO"}])
    assert executive["name"] == PERSONA_EXECUTIVE

    operational = resolve_persona(["Supply Chain Lead"])
    assert operational["name"] == PERSONA_OPERATIONAL

    tactical = resolve_persona([], [{"name": "title", "value": "Product Owner"}])
    assert tactical["name"] == PERSONA_TACTICAL

    analyst = resolve_persona(["ROLE_USER"], [{"name": "persona", "value": "Data Analyst"}])
    assert analyst["name"] == PERSONA_ANALYST

    hinted = resolve_persona(["ROLE_USER"], hint="executive")
    assert hinted["name"] == PERSONA_EXECUTIVE


def test_decision_tree_picks_one_strategy():
    from helicalbi.sql_agent.strategy_tree import (
        classify_intent,
        clear_strategy_catalog_cache,
        select_strategy,
    )

    clear_strategy_catalog_cache()

    ceo = resolve_persona(["CEO"])
    revenue = select_strategy("Are we meeting our monthly revenue targets?", persona=ceo)
    assert classify_intent("Are we meeting our monthly revenue targets?") == "target"
    assert revenue["id"] == STRATEGY_INVERTED_PYRAMID
    assert revenue["selection"]["source"] == "decision_tree"

    analyst = resolve_persona(["Data Analyst"])
    attrition = select_strategy("Why is engineering team attrition spiking?", persona=analyst)
    assert attrition["id"] == STRATEGY_PROGRESSIVE_DISCLOSURE

    stock = select_strategy(
        "Which fulfillment centers are running out of stock?",
        persona=resolve_persona(["Product Owner"]),
    )
    assert stock["id"] == STRATEGY_SEMANTIC_COLOR

    tactical = resolve_persona(["Product Owner"])
    margins = select_strategy("What factors are squeezing our profit margins?", persona=tactical)
    assert margins["id"] == STRATEGY_MECE

    qoq = (
        "Why my sales are dropping or increasing for last quarter "
        "as compared to first quarter"
    )
    assert classify_intent(qoq) == "compare"
    qoq_plan = select_strategy(qoq, persona=tactical)
    assert qoq_plan["id"] == STRATEGY_PROGRESSIVE_DISCLOSURE
    assert qoq_plan["selection"]["intent"] == "compare"

    forced = select_strategy("any question", persona=ceo, hint="mece_metric_structuring")
    assert forced["id"] == STRATEGY_MECE
    assert forced["selection"]["source"] == "hint"

    retired = select_strategy("any question", persona=ceo, hint="so_what_contextual_anchoring")
    assert retired["id"] == STRATEGY_INVERTED_PYRAMID


def test_fallback_plan_uses_inverted_pyramid_for_executives():
    persona = resolve_persona(["CEO"])
    plan = fallback_investigation_plan(
        "Are we meeting our monthly revenue targets?",
        persona=persona,
        max_charts=5,
    )
    assert plan.persona == PERSONA_EXECUTIVE
    # Strategy slots now carry the configured mix: KPI slots first.
    assert [chart.viz_hint for chart in plan.charts] == ["kpi", "kpi", "kpi", "kpi", "bar"]
    assert plan.charts[0].context_anchor
    assert "headline KPI for:" not in plan.charts[0].question.lower()
    assert "{question}" not in plan.charts[0].question


def test_build_investigation_plan_uses_llm_then_caps_charts(monkeypatch):
    parsed = InvestigationPlan(
        persona=PERSONA_TACTICAL,
        tier="tactical",
        strategies=[STRATEGY_MECE],
        original_question="What factors are squeezing our profit margins?",
        charts=[
            DashboardChartSpec(title=f"C{i}", question=f"q{i}", viz_hint="kpi")
            for i in range(8)
        ],
    )
    monkeypatch.setattr(
        "helicalbi.sql_agent.nodes.investigation_planner.invoke_agent_model",
        lambda *args, **kwargs: parsed,
    )
    persona = resolve_persona(["Marketing Manager"])
    plan = build_investigation_plan(
        "What factors are squeezing our profit margins?",
        persona=persona,
        semantic_overview="Domain: SaaS Finance",
        max_charts=3,
    )
    # The configured minimum question mix (MIN_KPI_QUESTIONS +
    # MIN_SUPPORTING_QUESTIONS = 8) wins over a smaller caller chart limit.
    assert len(plan.charts) == 8
    assert plan.persona == PERSONA_TACTICAL
    assert plan.strategy_id == STRATEGY_MECE


def test_build_investigation_plan_promotes_to_four_kpi_questions_without_diagnostic_capabilities(monkeypatch):
    # No diagnostic capabilities configured: KPI questions are still
    # guaranteed (promotion over the plan's own measures), honoring the
    # MIN_KPI_QUESTIONS configuration knob.
    parsed = InvestigationPlan(
        persona=PERSONA_TACTICAL,
        tier="tactical",
        strategies=[STRATEGY_MECE],
        original_question="Why did travel spend change?",
        charts=[
            DashboardChartSpec(title="Total", question="What is total travel cost?", viz_hint="kpi", measure_hints=["Travel Cost"]),
            DashboardChartSpec(title="By route", question="Travel cost by route?", viz_hint="bar", measure_hints=["Travel Cost"]),
            DashboardChartSpec(title="By month", question="Travel cost by month?", viz_hint="line", measure_hints=["Travel Cost"]),
            DashboardChartSpec(title="By client", question="Travel cost by client?", viz_hint="bar", measure_hints=["Travel Cost"]),
            DashboardChartSpec(title="Table", question="Travel cost rows?", viz_hint="table"),
        ],
    )
    monkeypatch.setattr(
        "helicalbi.sql_agent.nodes.investigation_planner.invoke_agent_model",
        lambda *args, **kwargs: parsed,
    )
    persona = resolve_persona(["Marketing Manager"])
    plan = build_investigation_plan(
        "Why did travel spend change?",
        persona=persona,
        max_charts=5,
    )
    assert sum(1 for chart in plan.charts if chart.viz_hint == "kpi") >= 4
    assert [chart.viz_hint for chart in plan.charts[:4]] == ["kpi"] * 4


def test_build_investigation_plan_keeps_supporting_questions_beyond_kpis(monkeypatch):
    # Promotion alone would turn every chart into a KPI; the plan must
    # still keep supporting (non-KPI) questions beyond the KPI minimum.
    parsed = InvestigationPlan(
        persona=PERSONA_TACTICAL,
        tier="tactical",
        strategies=[STRATEGY_MECE],
        original_question="Why did travel spend change?",
        charts=[
            DashboardChartSpec(title="Total", question="What is total travel cost by region?", viz_hint="kpi", measure_hints=["Travel Cost"], components=["Travel Cost", "Region"]),
            DashboardChartSpec(title="By route", question="Travel cost by route?", viz_hint="bar", measure_hints=["Travel Cost"], components=["Travel Cost", "Region"]),
            DashboardChartSpec(title="By month", question="Travel cost by month?", viz_hint="line", measure_hints=["Travel Cost"], components=["Travel Cost", "Region"]),
            DashboardChartSpec(title="By client", question="Travel cost by client?", viz_hint="bar", measure_hints=["Travel Cost"], components=["Travel Cost", "Region"]),
        ],
    )
    monkeypatch.setattr(
        "helicalbi.sql_agent.nodes.investigation_planner.invoke_agent_model",
        lambda *args, **kwargs: parsed,
    )
    persona = resolve_persona(["Marketing Manager"])
    plan = build_investigation_plan(
        "Why did travel spend change?",
        persona=persona,
        max_charts=10,
    )
    kpis = [chart for chart in plan.charts if chart.viz_hint == "kpi"]
    supporting = [chart for chart in plan.charts if chart.viz_hint != "kpi"]
    assert len(kpis) >= 4
    assert len(supporting) >= 4
    assert [chart.viz_hint for chart in plan.charts[:4]] == ["kpi"] * 4


def test_min_kpi_questions_is_configurable(monkeypatch):
    import helicalbi.sql_agent.nodes.investigation_planner as planner_mod

    monkeypatch.setattr(planner_mod, "MIN_KPI_QUESTIONS", 2)
    monkeypatch.setattr(planner_mod, "MIN_SUPPORTING_QUESTIONS", 1)
    parsed = InvestigationPlan(
        persona=PERSONA_TACTICAL,
        tier="tactical",
        strategies=[STRATEGY_MECE],
        charts=[
            DashboardChartSpec(title="Total", question="What is total travel cost?", viz_hint="kpi", measure_hints=["Travel Cost"]),
            DashboardChartSpec(title="By route", question="Travel cost by route?", viz_hint="bar", measure_hints=["Travel Cost"]),
            DashboardChartSpec(title="By month", question="Travel cost by month?", viz_hint="line", measure_hints=["Travel Cost"]),
        ],
    )
    monkeypatch.setattr(
        "helicalbi.sql_agent.nodes.investigation_planner.invoke_agent_model",
        lambda *args, **kwargs: parsed,
    )
    persona = resolve_persona(["Marketing Manager"])
    plan = build_investigation_plan(
        "Why did travel spend change?",
        persona=persona,
        max_charts=5,
    )
    assert [chart.viz_hint for chart in plan.charts] == ["kpi", "kpi", "line"]


def test_build_investigation_plan_promotes_to_four_kpi_questions_with_diagnostic_capabilities(monkeypatch):
    parsed = InvestigationPlan(
        persona=PERSONA_TACTICAL,
        tier="tactical",
        strategies=[STRATEGY_MECE],
        original_question="Why did travel spend change?",
        charts=[
            DashboardChartSpec(title="Total", question="What is total travel cost?", viz_hint="kpi", measure_hints=["Travel Cost"]),
            DashboardChartSpec(title="By route", question="Travel cost by route?", viz_hint="bar", measure_hints=["Travel Cost"]),
            DashboardChartSpec(title="By month", question="Travel cost by month?", viz_hint="line", measure_hints=["Travel Cost"]),
            DashboardChartSpec(title="By client", question="Travel cost by client?", viz_hint="bar", measure_hints=["Travel Cost"]),
            DashboardChartSpec(title="Table", question="Travel cost rows?", viz_hint="table"),
        ],
    )
    monkeypatch.setattr(
        "helicalbi.sql_agent.nodes.investigation_planner.invoke_agent_model",
        lambda *args, **kwargs: parsed,
    )
    persona = resolve_persona(["Marketing Manager"])
    plan = build_investigation_plan(
        "Why did travel spend change?",
        persona=persona,
        max_charts=5,
        diagnostic_capabilities=[{"capability": "Spend diagnosis", "applicableTo": ["Travel Cost"]}],
    )
    # At least 4 KPI questions, ordered first so the chart cap keeps them.
    assert [chart.viz_hint for chart in plan.charts[:4]] == ["kpi"] * 4
    assert sum(1 for chart in plan.charts if chart.viz_hint == "kpi") >= 4


def test_build_investigation_plan_synthesizes_kpi_questions_from_diagnostic_capabilities(monkeypatch):
    parsed = InvestigationPlan(
        persona=PERSONA_TACTICAL,
        tier="tactical",
        strategies=[STRATEGY_MECE],
        original_question="Why did travel spend change?",
        charts=[
            DashboardChartSpec(title="Total", question="What is total travel cost?", viz_hint="kpi", measure_hints=["Travel Cost"], components=["Travel Cost"]),
        ],
    )
    monkeypatch.setattr(
        "helicalbi.sql_agent.nodes.investigation_planner.invoke_agent_model",
        lambda *args, **kwargs: parsed,
    )
    persona = resolve_persona(["Marketing Manager"])
    plan = build_investigation_plan(
        "Why did travel spend change?",
        persona=persona,
        max_charts=5,
        diagnostic_capabilities=[
            {
                "capability": "Spend diagnosis",
                "applicableTo": ["Travel Cost", "Meeting Count", "Average Distance", "Trip Count"],
            }
        ],
    )
    kpis = [chart for chart in plan.charts if chart.viz_hint == "kpi"]
    assert len(kpis) >= 4
    # Synthesized KPI questions are single-value aggregates over the
    # applicable measures (no dimension breakdown), so execution renders
    # them as KPI cards rather than grouped bar charts.
    for chart in kpis:
        assert " by " not in chart.question.lower()
        assert chart.measure_hints
        assert set(chart.measure_hints) <= {
            "Travel Cost", "Meeting Count", "Average Distance", "Trip Count"
        }


def test_diagnostic_prompt_requires_four_filter_connected_kpi_questions():
    from helicalbi.sql_agent.strategy_tree import diagnostic_capabilities_prompt_block

    block = diagnostic_capabilities_prompt_block(
        [{"capability": "Spend diagnosis", "applicableTo": ["Travel Cost"], "uses": ["trend"]}]
    )
    assert "at least 4 KPI questions" in block
    assert "connected" in block
    assert "dashboard filters" in block


def test_clean_question_text_strips_dashboard_filter_meta_clause():
    from helicalbi.sql_agent.nodes.investigation_planner import clean_question_text

    cleaned = clean_question_text(
        "For each sales_date YEAR in the last 3 years, what is the total sales_amount, "
        "so the current year can be compared with the prior year, "
        "filtered by the dashboard's sales_date window and Client Name?"
    )
    assert "filtered by" not in cleaned.lower()
    assert "dashboard" not in cleaned.lower()
    assert cleaned.startswith("For each sales_date YEAR")
    assert cleaned.endswith("prior year?")
    assert cleaned.endswith("?")
    # Ordinary breakdown questions are untouched.
    assert clean_question_text("What is travel cost by region?") == "What is travel cost by region?"


def test_build_investigation_plan_adapts_to_similar_strategy(monkeypatch):
    parsed = InvestigationPlan(
        persona=PERSONA_TACTICAL,
        tier="tactical",
        strategies=[STRATEGY_PROGRESSIVE_DISCLOSURE],
        strategy_id=STRATEGY_PROGRESSIVE_DISCLOSURE,
        original_question="Why did travel spend change?",
        rationale="MECE driver split is not in the travel model; use drill-down instead.",
        charts=[
            DashboardChartSpec(
                title="Total travel spend",
                question="What is total travel cost this period?",
                viz_hint="kpi",
            ),
            DashboardChartSpec(
                title="Spend by route",
                question="What is travel cost by origin and destination?",
                viz_hint="bar",
            ),
        ],
        layout_guidance="KPI then route breakdown",
    )
    monkeypatch.setattr(
        "helicalbi.sql_agent.nodes.investigation_planner.invoke_agent_model",
        lambda *args, **kwargs: parsed,
    )
    persona = resolve_persona(["Marketing Manager"])
    plan = build_investigation_plan(
        "Why did travel spend change?",
        persona=persona,
        semantic_overview="Domain: Travel Spend. Topics: Travel Routes, Trip Economics.",
        max_charts=5,
    )
    assert plan.strategy_id == STRATEGY_PROGRESSIVE_DISCLOSURE
    assert plan.charts[1].question == "What is travel cost by origin and destination?"


def test_build_investigation_plan_keeps_hinted_strategy(monkeypatch):
    from helicalbi.sql_agent.strategy_tree import select_strategy

    parsed = InvestigationPlan(
        persona=PERSONA_EXECUTIVE,
        tier="strategic",
        strategies=[STRATEGY_PROGRESSIVE_DISCLOSURE],
        strategy_id=STRATEGY_PROGRESSIVE_DISCLOSURE,
        charts=[DashboardChartSpec(title="KPI", question="What is total travel cost?", viz_hint="kpi")],
    )
    monkeypatch.setattr(
        "helicalbi.sql_agent.nodes.investigation_planner.invoke_agent_model",
        lambda *args, **kwargs: parsed,
    )
    persona = resolve_persona(["CEO"])
    hinted = select_strategy("Why did spend change?", persona=persona, hint=STRATEGY_MECE)
    plan = build_investigation_plan(
        "Why did spend change?",
        persona=persona,
        strategy=hinted,
        max_charts=3,
    )
    assert plan.strategy_id == STRATEGY_MECE
    assert plan.charts[0].question == "What is total travel cost?"


def test_plan_prompt_allows_similar_line_adaptation():
    from helicalbi.sql_agent.config import CONTEXT_PLAN_PROMPT

    assert "{strategy_catalog}" in CONTEXT_PLAN_PROMPT
    assert "{grounding_pack}" in CONTEXT_PLAN_PROMPT
    assert "semantic model" in CONTEXT_PLAN_PROMPT.lower()
    assert "poor fit" in CONTEXT_PLAN_PROMPT
    assert "layout suggestion" in CONTEXT_PLAN_PROMPT
    assert "Never copy" in CONTEXT_PLAN_PROMPT
    assert "average order value" in CONTEXT_PLAN_PROMPT.lower()
    assert "measure_hints" in CONTEXT_PLAN_PROMPT
    assert "think across relations" in CONTEXT_PLAN_PROMPT
    assert "same-table" in CONTEXT_PLAN_PROMPT
    assert "{sql_shape_rules}" in CONTEXT_PLAN_PROMPT
    assert "{scope_lock}" in CONTEXT_PLAN_PROMPT
    assert "{chart_limit}" in CONTEXT_PLAN_PROMPT
    from helicalbi.sql_agent.config import THINK_FLAT_SQL_PLAN_RULES

    assert "drill-down" in THINK_FLAT_SQL_PLAN_RULES
    assert "only when" in THINK_FLAT_SQL_PLAN_RULES
    assert "value found" in THINK_FLAT_SQL_PLAN_RULES
    assert "subquery" in THINK_FLAT_SQL_PLAN_RULES


def test_resolve_plan_runtime_prefers_catalog_layout():
    from helicalbi.sql_agent.strategy.runtime import resolve_plan_runtime

    resolved = resolve_plan_runtime(
        {
            "strategy_id": "mece_metric_structuring",
            "layout_guidance": "custom plan text",
        }
    )
    assert resolved["layout_guidance"].startswith("No summary banner")
    assert "Filter row first (flush, gap 0)" in resolved["layout_guidance"]
    assert "L0 Executive Summary (The What)" in resolved["layout_guidance"]
    assert "Plan-specific: custom plan text" in resolved["layout_guidance"]


def test_strategy_prompt_omits_question_templates():
    from helicalbi.sql_agent.strategy_tree import (
        clear_strategy_catalog_cache,
        get_strategy,
        strategy_prompt_block,
    )

    clear_strategy_catalog_cache()
    block = strategy_prompt_block(get_strategy(STRATEGY_MECE))
    assert "Purpose:" in block
    assert "question_template" not in block
    assert "What is the primary outcome KPI for:" not in block
    assert "{question}" not in block
    assert "Independent drivers" not in block
    assert "band=" in block
    # KPI slots carry their context anchors and the configured mix line.
    assert "context_anchor: vs compared period" in block
    assert "at least 4 KPI questions" in block
    assert block.count("viz=kpi") >= 4
    assert "viz=" in block


def test_think_plan_frames_questions_with_create_agent(monkeypatch):
    parsed = InvestigationPlan(
        persona=PERSONA_TACTICAL,
        tier="tactical",
        strategies=[STRATEGY_MECE],
        strategy_id=STRATEGY_MECE,
        domain="Should Not Stick",
        topics=["Other Topic"],
        charts=[
            DashboardChartSpec(
                title="Travel Cost by Year",
                question="What is travel cost by year?",
                viz_hint="line",
                topic="Trip Economics",
            )
        ],
    )
    captured: dict = {}

    class _Agent:
        def invoke(self, payload):
            captured["messages"] = payload["messages"]
            return {"structured_response": parsed, "messages": []}

    def fake_create_agent(model, tools=None, **kwargs):
        captured["tools"] = tools
        captured["system"] = kwargs.get("system_prompt")
        captured["response_format"] = kwargs.get("response_format")
        return _Agent()

    monkeypatch.setattr("langchain.agents.create_agent", fake_create_agent)
    monkeypatch.setattr(
        "helicalbi.sql_agent.nodes.investigation_planner.invoke_agent_model",
        lambda *args, **kwargs: (_ for _ in ()).throw(AssertionError("dashboard planner should not run")),
    )
    persona = resolve_persona(["Marketing Manager"])
    plan = build_investigation_plan(
        "How has travel spend moved?",
        persona=persona,
        selected_domains=["Travel"],
        selected_topics=["Trip Economics"],
        grounding_pack="TOPIC Trip Economics\n  components: Travel Cost, Year",
        flat_sql=True,
        max_charts=4,
    )
    assert captured["tools"] is None
    assert captured["response_format"] is InvestigationPlan
    assert "already finalized" in captured["system"]
    assert "Trip Economics" in captured["messages"][0].content
    assert plan.domain == "Travel"
    assert plan.topics == ["Trip Economics"]
    assert plan.charts[0].question == "What is travel cost by year?"


def test_build_investigation_plan_falls_back_when_llm_fails(monkeypatch):
    def boom(*args, **kwargs):
        raise RuntimeError("llm down")

    monkeypatch.setattr(
        "helicalbi.sql_agent.nodes.investigation_planner.invoke_agent_model",
        boom,
    )
    persona = resolve_persona(["CMO"])
    plan = build_investigation_plan("Are we meeting targets?", persona=persona, max_charts=2)
    assert len(plan.charts) == 2
    assert plan.charts[0].viz_hint == "kpi"


def test_plan_memory_round_trip():
    save_plan("dash-1", "1", {"original_question": "q", "plan": {"charts": []}})
    assert has_plan("dash-1", "1") is True
    loaded = load_plan("dash-1", "1")
    assert loaded["kind"] == "dashboard_investigation_plan"
    assert loaded["original_question"] == "q"
    assert load_plan("dash-1", "2") is None


def test_create_and_store_plan(monkeypatch):
    from helicalbi.sql_agent.nodes.investigation_planner import fallback_investigation_plan as fb

    def _fake_graph(question, **kwargs):
        plan = fb(
            question,
            persona=kwargs["persona"],
            max_charts=kwargs["max_charts"],
            strategy=kwargs.get("strategy"),
        )
        return {
            "plan": plan.model_dump(),
            "selected_domains": ["Sales"],
            "selected_topics": ["Revenue"],
            "token_usage": {},
            "allowed_names": [],
            "grounding_pack": "",
            "validation_errors": [],
        }

    monkeypatch.setattr(
        "helicalbi.sql_agent.investigation.load_model_session",
        lambda **kwargs: {"semantic_overview": "Domain: Sales / Revenue"},
    )
    monkeypatch.setattr(
        "helicalbi.sql_agent.investigation.run_plan_context_graph",
        _fake_graph,
    )
    result = create_and_store_plan(
        "Are we meeting our monthly revenue targets?",
        session_cookie="cookie",
        username="cfo",
        model_file_name="model.json",
        model_location="/models",
        thread_id="dash-plan",
        chat_seq_id="1",
        user_role=[{"roleName": "CFO"}],
        user_profile=[{"name": "dept", "value": "finance"}],
    )
    assert result["phase"] == "plan"
    assert result["persona"]["name"] == PERSONA_EXECUTIVE
    assert result["strategy"] == STRATEGY_INVERTED_PYRAMID
    assert "strategies" not in result["persona"]
    assert "strategy" not in result["persona"]
    assert "strategy_guide" not in result["persona"]
    assert "template_id" not in result["persona"]
    assert "question_template" not in str(result)
    assert result["plan"]["strategy_id"] == STRATEGY_INVERTED_PYRAMID
    assert "strategies" not in result["plan"]
    assert "layout_guidance" not in result["plan"]
    stored = stored_plan_or_raise("dash-plan", "1")
    assert stored["plan"]["strategy_id"] == STRATEGY_INVERTED_PYRAMID
    assert "question_template" not in str(stored)
    assert stored["original_question"] == "Are we meeting our monthly revenue targets?"
    assert result["message"] == PLAN_READY_MESSAGE
    with pytest.raises(ValueError, match="No stored plan"):
        stored_plan_or_raise("dash-plan", "99")
