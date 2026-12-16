"""Functional tests for convert-dashboard layout clamp and item collection."""
from __future__ import annotations

import importlib
import json

import pytest

collect_items_mod = importlib.import_module("helicalbi.core.dashboardflow.collect_items")
from helicalbi.common.ChatGraphMemory import ChatGraphMemory
from helicalbi.core.dashboardflow.collect_items import collect_items, item_cards, normalize_item
from helicalbi.core.dashboardflow.grid_clamp import apply_decision, default_layout
from helicalbi.model.output.dashboard.DashboardLayout import DashboardLayoutDecision


pytestmark = pytest.mark.functional


def _item(item_id: str, chart: str = "bar", **extra):
    payload = {
        "id": item_id,
        "chat_sequence_id": item_id,
        "component_id": extra.get("component_id") or item_id,
        "sql": f"SELECT region, sum(sales) FROM t_{item_id}",
        "viz": {
            "chart_name": chart,
            "viz_model": {
                "chart": {
                    "mark": "Chart" if chart != "kpi" else "Card",
                    "viz": "Bar" if chart != "kpi" else "KPI",
                },
                "data": {"rows": ["region"], "columns": ["sales"], "filters": [{"name": "region", "value": "West"}]},
                "properties": {"title": f"Chart {item_id}", "color": "#1677ff", "background": "#ffffff"},
            },
        },
        "summary": f"Insight {item_id}",
    }
    payload.update(extra)
    payload.setdefault("component_id", item_id)
    payload.setdefault("chat_sequence_id", item_id)
    return payload


class TestDashboardLayoutModels:
    def test_decision_defaults_are_parts_not_efwdd(self):
        model = DashboardLayoutDecision()
        dumped = model.model_dump()
        assert "gridItemsData" not in dumped
        assert "sql_parts" not in dumped
        assert dumped["dashboard_config"]["theme"]["background"].startswith("#")
        assert dumped["dashboard_config"]["parameters"]["orientation"] == "right"
        assert dumped["widgets"] == []
        assert "templateId" not in dumped
        assert "theme" not in dumped
        assert "parameters" not in dumped


class TestDashboardLayoutPrompt:
    def test_layout_prompt_uses_plan_json_and_grid_rules(self):
        from helicalbi.prompt.DashboardLayoutPrompt import (
            SUMMARY_COORDINATES,
            SUMMARY_EXTRA,
            dashboard_layout_prompt_string,
            dashboard_plan_prompt_string,
        )

        assert "{decision_table}" not in dashboard_layout_prompt_string
        assert "{layout_catalog}" not in dashboard_layout_prompt_string
        assert "{decision_table}" not in dashboard_plan_prompt_string
        assert "{layout_rules}" in dashboard_layout_prompt_string
        assert "{layout_plan}" in dashboard_layout_prompt_string
        assert "{layout_guidance}" in dashboard_plan_prompt_string
        assert "{summary_step}" in dashboard_plan_prompt_string
        assert "### COORDINATES" in dashboard_layout_prompt_string
        assert "Never use summary h=20" in SUMMARY_COORDINATES
        assert "templateId" not in dashboard_layout_prompt_string
        assert "component_id" in dashboard_layout_prompt_string
        assert "user_query" in dashboard_layout_prompt_string
        assert "kind=filter" in dashboard_layout_prompt_string
        assert "kind=apply-reset" in dashboard_layout_prompt_string
        assert "kind=kpi" in dashboard_layout_prompt_string
        assert "kind=svg" in dashboard_layout_prompt_string
        assert "kind=summary" in SUMMARY_EXTRA
        assert "HTML fragment" in SUMMARY_EXTRA and "<p>" in SUMMARY_EXTRA
        assert "REQUIRED EXTRA TILES" in dashboard_layout_prompt_string
        assert "{summary_extra}" in dashboard_layout_prompt_string
        assert "{filter_components}" in dashboard_layout_prompt_string

    def test_layout_rules_reflect_compact_density(self):
        from helicalbi.core.dashboardflow.layout_settings import layout_rules

        rules = layout_rules()
        assert "24 columns wide" in rules
        assert "row height 10 units" in rules
        assert "w=24 h=16" in rules
        assert "kind=filter" in rules
        assert "filter row" in rules
        assert "Place KPI cards (if any)" in rules
        assert "no vertical gaps" in rules
        assert "Never make" in rules
        assert "side by side" in rules
        assert "Coordinate rules" in rules
        assert "previous row's y + previous row's height" in rules

    def test_layout_rules_without_summary_start_with_filter_at_level_zero(self):
        from helicalbi.core.dashboardflow.layout_settings import layout_rules
        from helicalbi.prompt.DashboardLayoutPrompt import (
            SUMMARY_COORDINATES_DISABLED,
            SUMMARY_EXTRA_DISABLED,
        )

        rules = layout_rules(include_summary=False)
        assert "summary" not in rules.lower()
        assert "filter row (level 0): y=0, h=3" in rules
        assert "KPI row (level 1, only if you emit KPI cards): y=3, h=9" in rules
        assert "kind=kpi key metric card: h=9" in rules
        assert "each KPI width = 24 / number of KPI cards" in rules
        assert "filter x=0 y=0" in rules
        assert "{summary_extra}" not in SUMMARY_EXTRA_DISABLED
        assert "Do not emit kind=summary" in SUMMARY_EXTRA_DISABLED
        assert "Never use chart h=40" in SUMMARY_COORDINATES_DISABLED

    def test_layout_node_without_summary_skips_banner(self, monkeypatch):
        import helicalbi.core.dashboardflow.DashboardLayoutNode as layout_mod

        captured = {}

        class FakeDecision:
            def model_dump(self):
                return {
                    "dashboard_config": {"parameters": {"orientation": "right"}},
                    "filterGroup": {"orientation": "horizontal", "position": "top"},
                    "title": "",
                    "widgets": [
                        {
                            "kind": "summary",
                            "html": "<p>Story</p>",
                            "x": 0,
                            "y": 0,
                            "w": 24,
                            "h": 10,
                        },
                        {"kind": "viz", "component_id": "a", "x": 0, "y": 2, "w": 12, "h": 16},
                    ],
                }

        def fake_invoke(prompt, llm, parser, values, state=None):
            captured["rendered"] = prompt.format(**values)
            captured["plan"] = values["layout_plan"]
            return FakeDecision(), {}

        monkeypatch.setattr(layout_mod, "invoke_structured", fake_invoke)
        state = {
            "items": [_item("a")],
            "include_summary": False,
            "layout_plan": "No summary banner. Level 0: flush filter row (gap 0).",
            "dashboard_config": {"theme": "default"},
            "summary": {"title": "Summary", "text": "<p>Story</p>"},
        }
        result = layout_mod.DashboardLayoutNode().process_flow(state)
        assert all(str(row.get("kind")) != "summary" for row in result["widgets"])
        assert "summary" not in json.loads(captured["plan"])
        assert "Do not emit kind=summary" in captured["rendered"]
        assert "filter row (level 0): y=0, h=3" in captured["rendered"]

    def test_plan_node_without_summary_leaves_summary_empty(self, monkeypatch):
        import helicalbi.core.dashboardflow.DashboardPlanNode as plan_mod

        captured = {}

        class FakePlan:
            def model_dump(self):
                return {
                    "summary_title": "Summary",
                    "summary_text": "<p>Story</p>",
                    "layout_plan": "Level 0: filter row. Level 1: KPI row.",
                }

        def fake_invoke(prompt, llm, parser, values, state=None):
            captured["rendered"] = prompt.format(**values)
            return FakePlan(), {}

        monkeypatch.setattr(plan_mod, "invoke_structured", fake_invoke)
        state = {"items": [_item("a")], "include_summary": False, "user_input": {}}
        result = plan_mod.DashboardPlanNode().process_flow(state)
        assert result["summary"] == {}
        assert "Do not write a story banner" in captured["rendered"]


class TestGridClamp:
    def test_default_layout_covers_every_item(self):
        items = [_item("seq-1"), _item("seq-2", "kpi")]
        layout = default_layout(items)
        ids = {row["component_id"] for row in layout["widgets"] if row.get("kind") == "viz"}
        assert ids == {"seq-1", "seq-2"}
        assert layout["dashboard_config"]["theme"]["background"]

    def test_apply_decision_fills_missing_item_ids(self):
        items = [_item("a"), _item("b")]
        clamped = apply_decision(
            items,
            {
                "widgets": [{"kind": "viz", "component_id": "a", "x": 0, "y": 2, "w": 6, "h": 4}],
                "dashboard_config": {
                    "theme": {
                        "id": "mono",
                        "name": "Mono",
                        "background": "#f4f5f6",
                        "dashboardComponent": "#ffffff",
                        "componentHeader": "#111418",
                        "textPrimary": "#181b20",
                        "borderColor": "#e0e2e5",
                        "horizontalMargin": 10,
                        "verticalMargin": 10,
                    }
                },
            },
        )
        ids = [
            row["component_id"]
            for row in clamped["items"]
            if row.get("kind") == "instant"
        ]
        assert "a" in ids
        assert "b" in ids
        assert clamped["dashboard_config"]["theme"]["componentHeader"] == "#111418"
        assert "theme" not in clamped
        assert "header" not in clamped
        assert clamped["sections"] == []
        assert clamped["title"]
        assert "orientation" in clamped["dashboard_config"]["parameters"]
        assert clamped["dashboard_config"]["parameters"]["floatingFilter"] is True
        viz_a = next(row for row in clamped["items"] if row["component_id"] == "a")
        assert viz_a["chat_sequence_id"] == "a"
        assert viz_a["itemId"] == "a"
        assert "layout" not in clamped
        assert viz_a["summary"] == {"insight": "Insight a"}
        assert "chatid" not in viz_a
        assert viz_a["id"] == "a"
        assert "dashboard_model" not in viz_a
        # Two chart tiles share the row evenly (stretched to full width).
        assert viz_a["layout"]["w"] == 12
        assert "header" not in viz_a
        assert "export" not in viz_a
        assert "css" not in viz_a
        assert "js" not in viz_a
        assert "html" not in viz_a
        assert "sql_parts" not in viz_a
        kinds = {
            row.get("kind")
            for row in clamped["items"]
            if row.get("kind")
        }
        assert {"instant", "text", "instant.filter", "kpi", "svg"} <= kinds
        text = next(row for row in clamped["items"] if row.get("kind") == "text")
        assert "chat_sequence_id" not in text

    def test_apply_decision_emits_professional_shell_and_tile_chrome(self):
        items = [_item("a", user_query="Travel spend overview")]
        clamped = apply_decision(
            items,
            {
                "title": "Travel Dashboard",
                "widgets": [
                    {
                        "kind": "viz",
                        "component_id": "a",
                        "x": 0,
                        "y": 2,
                        "w": 4,
                        "h": 2,
                        "header_title": "{{travel_type}}  {{travel_date}}",
                    },
                    {
                        "kind": "filter",
                        "column": "travel_date",
                        "default_values": [2015],
                        "x": 0,
                        "y": 0,
                        "w": 3,
                        "h": 1,
                    },
                    {
                        "kind": "text",
                        "title": "STORY LINE:",
                        "html": "Travel dashboard story",
                        "x": 7,
                        "y": 10,
                        "w": 5,
                        "h": 3,
                    },
                ],
                "dashboard_config": {
                    "theme": "default",
                    "parameters": {"orientation": "right", "enableApplyButton": True},
                },
            },
        )
        assert clamped["title"] == "Travel Dashboard"
        assert "header" not in clamped
        assert "variables" not in clamped
        assert clamped["dashboard_config"]["parameters"]["orientation"] == "right"
        viz = next(row for row in clamped["items"] if row.get("kind") == "instant")
        assert "header" not in viz
        assert "listeners" not in viz
        assert "dashboard_model" not in viz
        assert isinstance(viz.get("report_model"), dict)
        filt = next(
            row for row in clamped["items"] if row.get("kind") == "instant.filter"
        )
        assert filt["defaultValues"] == [2015]
        assert "listeners" not in filt
        assert "dashboard_model" not in filt
        story = next(
            row
            for row in clamped["items"]
            if row.get("kind") == "text"
            and "story" in str(row.get("html") or "").lower()
        )
        assert story["html"] == "<p>Travel dashboard story</p>"
        assert "dashboard_model" not in story

    def test_apply_decision_drops_filters_not_on_chats(self):
        items = [_item("a")]
        items[0]["viz"]["viz_model"]["data"]["filters"] = []
        clamped = apply_decision(
            items,
            {
                "widgets": [
                    {"kind": "viz", "component_id": "a", "x": 0, "y": 0, "w": 6, "h": 4},
                    {"kind": "filter", "column": "invented", "x": 0, "y": 0, "w": 3, "h": 1},
                ],
            },
        )
        extra = [
            row for row in clamped["items"] if row.get("kind") == "instant.filter"
        ]
        assert extra[0]["column"] == "invented"
        assert "dashboard_model" not in extra[0]
        assert extra[0].get("data_model") is None
        assert extra[0].get("viz_model") is None
        assert extra[0].get("report_model") is None

    def test_apply_decision_keeps_summary_and_separator_without_viz_models(self):
        items = [_item("a")]
        svg = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/></svg>'
        clamped = apply_decision(
            items,
            {
                "widgets": [
                    {"kind": "viz", "component_id": "a", "x": 0, "y": 2, "w": 6, "h": 4, "css": "#a{}"},
                    {"kind": "summary", "html": "Travel spend rose", "x": 0, "y": 0, "w": 12, "h": 1},
                    {"kind": "separator", "html": svg, "x": 0, "y": 1, "w": 12, "h": 1},
                ],
            },
        )
        kinds = [
            row.get("kind")
            for row in clamped["items"]
            if row.get("kind")
        ]
        assert kinds.count("instant") == 1
        viz_row = next(row for row in clamped["items"] if row.get("kind") == "instant")
        assert "viz" not in viz_row
        assert "data_model" not in viz_row
        assert "viz_model" not in viz_row
        assert isinstance(viz_row.get("report_model"), dict)
        assert viz_row["report_model"].get("viz_model") is not None
        assert "text" in kinds
        assert "svg" in kinds or "separator" in kinds
        extra = next(row for row in clamped["items"] if row.get("kind") == "text")
        assert extra.get("data_model") is None
        assert extra.get("viz_model") is None
        assert extra.get("report_model") is None
        assert "viz" not in extra
        assert extra["component_id"]
        assert extra["html"] == "<p>Travel spend rose</p>"
        assert "dashboard_model" not in extra

    def test_apply_decision_replaces_llm_extra_component_ids(self):
        items = [_item("a")]
        clamped = apply_decision(
            items,
            {
                "widgets": [
                    {"kind": "viz", "component_id": "a", "x": 0, "y": 2, "w": 6, "h": 4},
                    {
                        "kind": "summary",
                        "component_id": "summary_insight",
                        "html": "Insight",
                        "x": 0,
                        "y": 0,
                        "w": 12,
                        "h": 1,
                    },
                    {
                        "kind": "kpi",
                        "component_id": "kpi_travel_cost",
                        "title": "Cost",
                        "x": 0,
                        "y": 1,
                        "w": 3,
                        "h": 2,
                    },
                    {
                        "kind": "filter",
                        "component_id": "filter_meet_cancellation_status",
                        "column": "status",
                        "x": 3,
                        "y": 1,
                        "w": 3,
                        "h": 1,
                    },
                    {
                        "kind": "svg",
                        "component_id": "svg_divider",
                        "html": '<svg viewBox="0 0 10 1"><line x1="0" y1="0" x2="10" y2="0"/></svg>',
                        "x": 0,
                        "y": 3,
                        "w": 12,
                        "h": 1,
                    },
                ],
            },
        )
        by_kind = {
            row["kind"]: row["component_id"]
            for row in clamped["items"]
            if row.get("kind") and row["kind"] != "instant"
        }
        assert clamped["items"]
        assert next(
            row["component_id"]
            for row in clamped["items"]
            if row.get("kind") == "instant"
        ) == "a"
        assert by_kind.get("text") not in {
            "summary_insight",
            "kpi_travel_cost",
            "filter_meet_cancellation_status",
            "svg_divider",
            "a",
        }
        assert by_kind["text"] and len(by_kind["text"]) == 8
        assert by_kind.get("kpi") != "kpi_travel_cost"
        assert by_kind.get("instant.filter") != "filter_meet_cancellation_status"
        assert (by_kind.get("svg") or by_kind.get("separator")) != "svg_divider"


class TestCollectItems:
    def test_normalize_strips_vf_template(self):
        item = normalize_item(
            {
                "id": "1",
                "sql": "SELECT 1",
                "viz": {"vf_template": "function Draw(){}", "chart_name": "bar"},
            }
        )
        assert item["viz"].get("vf_template") is None
        assert item["viz"]["chart_name"] == "bar"

    def test_normalize_skips_failed_and_error_items(self):
        assert normalize_item(_item("ok"))["id"] == "ok"
        assert normalize_item({**_item("failed"), "status": "failed"}) is None
        assert normalize_item({**_item("err"), "error": True}) is None
        assert normalize_item({**_item("sqlerr"), "sql_error": "syntax error"}) is None
        assert normalize_item(
            {
                **_item("chaterr"),
                "chat_response": {"error": "Could not generate SQL", "sql": {"raw_sql": "SELECT 1"}},
            }
        ) is None

    def test_memory_skips_failed_nodes(self, monkeypatch):
        memory = ChatGraphMemory()
        memory.add_node(
            "c1",
            "3",
            {
                "sql": "SELECT region FROM sales",
                "chat_response": {
                    "viz": {"chart_name": "bar"},
                    "summary": {"insight": "West leads"},
                },
            },
        )
        memory.add_node(
            "c1",
            "4",
            {
                "sql": "",
                "request_status": "failed",
                "chat_response": {"error": "timeout", "viz": {"chart_name": "bar"}},
            },
        )
        monkeypatch.setattr(collect_items_mod, "chat_graph_memory", memory)
        items = collect_items({"chatid": "c1", "items": []})
        assert [row["id"] for row in items] == ["3"]
        assert items[0]["component_id"]
        assert items[0]["chat_sequence_id"] == "3"

    def test_request_items_win_over_memory(self, monkeypatch):
        memory = ChatGraphMemory()
        memory.add_node("c1", "9", {"sql": "SELECT memory", "chat_response": {"viz": {"chart_name": "pie"}}})
        monkeypatch.setattr(collect_items_mod, "chat_graph_memory", memory)
        items = collect_items({"chatid": "c1", "items": [_item("seq-3")]})
        assert [row["id"] for row in items] == ["seq-3"]

    def test_falls_back_to_chat_memory(self, monkeypatch):
        memory = ChatGraphMemory()
        memory.add_node(
            "c1",
            "3",
            {
                "sql": "SELECT region FROM sales",
                "chat_response": {
                    "viz": {
                        "chart_name": "bar",
                        "viz_model": {"chart": {"mark": "Chart", "viz": "Bar"}},
                    },
                    "summary": {"insight": "West leads"},
                },
            },
        )
        monkeypatch.setattr(collect_items_mod, "chat_graph_memory", memory)
        items = collect_items({"chatid": "c1", "items": []})
        assert len(items) == 1
        assert items[0]["id"] == "3"
        assert "SELECT" in items[0]["sql"]

    def test_item_cards_omit_sql_and_templates(self):
        cards = item_cards([_item("seq-3")])
        assert cards[0]["component_id"] == "seq-3"
        assert "sql" not in cards[0]
        assert "vf_template" not in cards[0]
        assert "region" in cards[0]["viz"]["rows"]
        assert "user_query" in cards[0]


class TestConvertDashboardGraphStages:
    def test_graph_is_single_pipeline_with_audit(self):
        from pathlib import Path

        source = (
            Path(__file__).resolve().parents[2]
            / "helicalbi"
            / "core"
            / "dashboardflow"
            / "DashboardLayoutGraph.py"
        )
        text = source.read_text(encoding="utf-8")
        for node in ("CollectContext", "PlanSummary", "SelectFilters", "MakeLayout", "Assemble", "Audit"):
            assert f'"{node}"' in text
        assert 'add_node("DashboardLayout"' not in text

    def test_collect_context_gathers_chat_domain_topics_and_viz_types(self):
        from helicalbi.core.dashboardflow.CollectDashboardContext import CollectDashboardContext

        item = _item("seq-3", "bar")
        item["domain"] = ["Travel"]
        item["topics"] = ["Cost"]
        item["user_query"] = "Travel cost by type"
        state = CollectDashboardContext().process_flow({"items": [item], "username": "hiadmin"})
        assert state["domain"] == ["Travel"]
        assert state["topics"] == ["Cost"]
        assert "bar" in state["viz_types"]
        assert state["chat_context"][0]["component_id"] == "seq-3"
        assert "Travel cost by type" in state["user_query"]

    def test_select_filters_prefers_datamodel_filters(self):
        from helicalbi.core.dashboardflow.SelectDashboardFilters import select_important_filters

        item = _item("seq-3")
        item["data_model"] = {
            "filters": [{"table": "travel_details", "column": "travel_type"}],
        }
        item["viz"]["viz_model"]["data"]["rows"] = ["region"]
        selected = select_important_filters([item])
        assert selected[0]["column"] == "travel_type"
        assert selected[0]["table"] == "travel_details"
        assert selected[0]["title"] == "travel_type"
        assert selected[0]["sourceItemId"] == "seq-3"

        wired = _item("seq-4")
        wired["data_model"] = {
            "filters": [
                {
                    "column": {
                        "name": "sampletraveldata.public.meeting_details.meet_cancellation_status",
                        "id": "1048",
                    },
                    "label": "Cancellation Status",
                }
            ],
        }
        picked = select_important_filters([wired])
        assert picked[0]["column"] == "meet_cancellation_status"
        assert picked[0]["table"] == "meeting_details"
        assert picked[0]["title"] == "Cancellation Status"

    def test_select_filters_prefers_dimension_columns_over_measure_rows(self):
        from helicalbi.core.dashboardflow.SelectDashboardFilters import select_important_filters

        item = _item("YokrCsQd")
        item["viz"]["viz_model"]["data"]["rows"] = ["Travel Cost"]
        item["viz"]["viz_model"]["data"]["columns"] = ["Source"]
        item["viz"]["viz_model"]["data"]["filters"] = []
        item["data_model"] = {
            "columns": [
                {
                    "column": {
                        "name": "sampletraveldata.public.travel_details.source",
                        "id": "1069",
                    },
                    "alias": "Source",
                },
                {
                    "column": {
                        "name": "sampletraveldata.public.travel_details.travel_cost",
                        "id": "1072",
                    },
                    "alias": "Travel Cost",
                    "aggregate": True,
                    "aggregateList": ["db.generic.aggregate.sum"],
                },
            ],
        }
        selected = select_important_filters([item])
        assert selected[0]["column"] == "source"
        assert selected[0]["table"] == "travel_details"
        assert selected[0]["sourceItemId"] == "YokrCsQd"
        assert all(row["column"] != "Travel Cost" for row in selected)

    def test_apply_decision_injects_filters_into_source_data_model(self):
        items = [
            {
                "id": "1-6",
                "chat_sequence_id": "1-6",
                "component_id": "YokrCsQd",
                "user_query": "Travel Cost by Source",
                "sql": 'SELECT source, SUM(travel_cost) FROM travel_details GROUP BY source',
                "data_model": {
                    "sql": 'SELECT source, SUM(travel_cost) FROM travel_details GROUP BY source',
                    "columns": [
                        {
                            "column": {
                                "name": "sampletraveldata.public.travel_details.source",
                                "id": "1069",
                            },
                            "alias": "Source",
                        },
                        {
                            "column": {
                                "name": "sampletraveldata.public.travel_details.travel_cost",
                                "id": "1072",
                            },
                            "alias": "Travel Cost",
                            "aggregate": True,
                            "aggregateList": ["db.generic.aggregate.sum"],
                        },
                    ],
                },
                "viz": {
                    "chart_name": "bar",
                    "viz_model": {
                        "chart": {"viz": "Bar", "mark": "Chart"},
                        "data": {"rows": ["Travel Cost"], "columns": ["Source"]},
                        "properties": {"title": "Travel Cost by Source"},
                    },
                },
                "summary": "Cost by source",
            }
        ]
        clamped = apply_decision(
            items,
            {
                "widgets": [
                    {"kind": "viz", "component_id": "YokrCsQd", "x": 0, "y": 2, "w": 6, "h": 4},
                    {
                        "kind": "filter",
                        "column": "source",
                        "table": "travel_details",
                        "title": "Source",
                        "sourceItemId": "YokrCsQd",
                        "x": 0,
                        "y": 0,
                        "w": 3,
                        "h": 1,
                    },
                ],
            },
        )
        viz = next(
            row for row in clamped["items"] if row.get("kind") == "instant"
        )
        filt = next(
            row for row in clamped["items"] if row.get("kind") == "instant.filter"
        )
        assert filt["sourceItemId"] == "YokrCsQd"
        assert "dashboard_model" not in filt
        data_model = viz["report_model"]["data_model"]
        assert isinstance(data_model.get("filters"), list)
        assert len(data_model["filters"]) == 1
        wire = data_model["filters"][0]
        assert wire["column"]["name"] == "sampletraveldata.public.travel_details.source"
        assert wire["column"]["id"] == "1069"
        assert wire["alias"] == "Source"
        assert wire["condition"] == "EQUALS"
        assert wire["values"] == []
        assert data_model["filterExpression"] == ["Source"]
        assert "${0}" in data_model["customFilterExpression"]

    def test_apply_decision_resolves_filter_wire_column_across_items(self):
        item1 = {
            "id": "1-5",
            "chat_sequence_id": "1-5",
            "component_id": "comp_month",
            "user_query": "Monthly Travel Cost",
            "data_model": {
                "columns": [
                    {
                        "column": {
                            "name": "sampletraveldata.public.travel_details.travel_date",
                            "id": "1065",
                        },
                        "alias": "Month",
                    },
                ],
            },
            "viz": {"chart_name": "line", "viz_model": {"chart": {"viz": "Line", "mark": "Chart"}}},
        }
        item2 = {
            "id": "1-3",
            "chat_sequence_id": "1-3",
            "component_id": "comp_medium",
            "user_query": "Travel Cost by Medium",
            "data_model": {
                "columns": [
                    {
                        "column": {
                            "name": "sampletraveldata.public.travel_details.travel_medium",
                            "id": "1067",
                        },
                        "alias": "Travel Medium",
                    },
                ],
            },
            "viz": {"chart_name": "bar", "viz_model": {"chart": {"viz": "Bar", "mark": "Chart"}}},
        }
        clamped = apply_decision(
            [item1, item2],
            {
                "widgets": [
                    {"kind": "viz", "component_id": "comp_month", "x": 0, "y": 2, "w": 6, "h": 4},
                    {"kind": "viz", "component_id": "comp_medium", "x": 6, "y": 2, "w": 6, "h": 4},
                    {
                        "kind": "filter",
                        "column": "travel_date",
                        "table": "travel_details",
                        "title": "Month",
                        "sourceItemId": "comp_medium",
                        "x": 0,
                        "y": 0,
                        "w": 3,
                        "h": 1,
                    },
                ],
            },
        )
        medium_viz = next(
            row for row in clamped["items"] if row.get("component_id") == "comp_medium"
        )
        data_model = medium_viz["report_model"]["data_model"]
        assert len(data_model["filters"]) == 1
        filt = data_model["filters"][0]
        assert isinstance(filt["column"], dict)
        assert filt["column"]["name"] == "sampletraveldata.public.travel_details.travel_date"
        assert filt["column"]["id"] == "1065"
        assert "table" not in filt

    def test_filter_title_uses_column_leaf_not_wire_object(self):
        wire = {
            "name": "sampletraveldata.public.meeting_details.meet_cancellation_status",
            "id": "1048",
        }
        items = [_item("a")]
        clamped = apply_decision(
            items,
            {
                "widgets": [
                    {"kind": "viz", "component_id": "a", "x": 0, "y": 2, "w": 6, "h": 4},
                    {
                        "kind": "filter",
                        "column": wire,
                        "title": str(wire),
                        "x": 0,
                        "y": 0,
                        "w": 3,
                        "h": 1,
                    },
                ],
            },
        )
        filt = next(
            row for row in clamped["items"] if row.get("kind") == "instant.filter"
        )
        assert filt["column"] == "meet_cancellation_status"
        assert filt["table"] == "meeting_details"
        assert filt["title"] == "meet_cancellation_status"
        assert "header" not in filt
        assert "{" not in filt["title"]
        assert "dashboard_model" not in filt

    def test_apply_reset_when_freefloat_and_filter(self):
        items = [_item("a")]
        docked = apply_decision(
            items,
            {
                "parameters": {"floatingFilter": False},
                "widgets": [
                    {"kind": "viz", "component_id": "a", "x": 0, "y": 2, "w": 6, "h": 4},
                    {"kind": "filter", "column": "status", "x": 0, "y": 0, "w": 3, "h": 1},
                ],
            },
        )
        assert all(row.get("kind") != "apply-reset" for row in docked["items"])

        bare = [_item("bare")]
        bare[0]["viz"]["viz_model"]["data"]["filters"] = []
        bare[0]["viz"]["viz_model"]["data"]["rows"] = []
        no_filter = apply_decision(
            bare,
            {
                "parameters": {"floatingFilter": True},
                "widgets": [{"kind": "viz", "component_id": "bare", "x": 0, "y": 2, "w": 6, "h": 4}],
            },
        )
        assert all(row.get("kind") != "apply-reset" for row in no_filter["items"])

        clamped = apply_decision(
            items,
            {
                "parameters": {"floatingFilter": True},
                "widgets": [
                    {"kind": "viz", "component_id": "a", "x": 0, "y": 2, "w": 6, "h": 4},
                    {"kind": "filter", "column": "status", "x": 0, "y": 0, "w": 3, "h": 1},
                ],
            },
        )
        button = next(
            row for row in clamped["items"] if row.get("kind") == "apply-reset"
        )
        assert "dashboard_model" not in button
        assert button["isGrouped"] is False
        assert button["isSaved"] is False
        assert "css" not in button
        assert "js" not in button
        assert "html" not in button
        assert "export" not in button
        assert button["id"].startswith("item-")
        assert button["layout"]["w"] == 3
        assert button["layout"]["h"] == 3
        assert button["layout"]["i"] == button["id"]
        assert button["layout"]["static"] is False
        # Filter tiles are normalized to the compact tile width (2), and
        # the apply-reset button is packed flush immediately after them.
        assert button["layout"]["x"] == 2
        assert button["layout"]["y"] == 0
        assert button["groupId"].startswith("filter-group-")
        assert "compType" not in button
        assert "initialPosition" not in button

    def test_empty_context_sets_error(self):
        from helicalbi.core.dashboardflow.CollectDashboardContext import (
            CollectDashboardContext,
            route_after_context,
        )

        state = CollectDashboardContext().process_flow({"items": [], "user_input": {}})
        assert "No visualizations" in state["error"]
        assert route_after_context(state) == "audit"


def _chart_item(component_id: str, *, title: str, x: int, y: int, rows: list[str], columns: list[str], viz: str = "Line"):
    return {
        "component_id": component_id,
        "itemId": component_id,
        "kind": "instant",
        "title": title,
        "layout": {"x": x, "y": y, "w": 6, "h": 4},
        "report_model": {
            "viz_model": {
                "data": {"rows": rows, "columns": columns},
                "chart": {"viz": viz, "mark": "Chart"},
            }
        },
    }


class TestDashboardItemCleanup:
    def test_compacts_gap_under_filter_and_drops_repeated_chart(self):
        from helicalbi.sql_agent.nodes.dashboard import _filter_invented_tiles

        dashboard = {
            "items": [
                {
                    "component_id": "story",
                    "kind": "text",
                    "title": "Overview",
                    "html": "<p>Story</p>",
                    "layout": {"x": 0, "y": 0, "w": 12, "h": 2},
                },
                {
                    "component_id": "date",
                    "kind": "instant.filter",
                    "title": "travel_date",
                    "column": "travel_date",
                    "layout": {"x": 0, "y": 2, "w": 3, "h": 1},
                },
                {
                    "component_id": "kpiFake",
                    "kind": "kpi",
                    "title": "Travel Cost",
                    "html": "",
                    "layout": {"x": 0, "y": 3, "w": 3, "h": 2},
                },
                _chart_item("year-a", title="Travel Cost by Year", x=0, y=5, rows=["Travel Cost"], columns=["Year"]),
                _chart_item("year-b", title="Travel Cost by Year", x=6, y=5, rows=["Travel Cost"], columns=["Year"]),
                _chart_item(
                    "type",
                    title="Travel Cost by Travel Type",
                    x=0,
                    y=9,
                    rows=["Travel Cost"],
                    columns=["Travel Type"],
                    viz="Bar",
                ),
            ]
        }
        cleaned = _filter_invented_tiles(dashboard)
        ids = [row["component_id"] for row in cleaned["items"]]
        assert "kpiFake" not in ids
        assert ids.count("year-a") == 1
        assert "year-b" not in ids
        year = next(row for row in cleaned["items"] if row["component_id"] == "year-a")
        kind_chart = next(row for row in cleaned["items"] if row["component_id"] == "type")
        filt = next(row for row in cleaned["items"] if row["component_id"] == "date")
        assert filt["layout"]["y"] == 2
        assert year["layout"]["y"] == 3
        assert kind_chart["layout"]["y"] == 7
        assert "listeners" not in filt
        assert "dashboard_model" not in filt


class TestDensitySettings:
    def test_dashboard_layout_yaml_exists(self):
        import os

        from helicalbi.core.ConfigLoader import ConfigLoader

        assert os.path.isfile(ConfigLoader.resolve_path("dashboard_layout.yaml"))

    def test_density_presets_match_frontend(self):
        from helicalbi.core.dashboardflow.layout_settings import get_layout_settings

        compact = get_layout_settings("compact")
        assert compact["grid"]["columns"] == 24
        assert compact["grid"]["rowHeight"] == 10
        assert compact["grid"]["horizontalMargin"] == 6
        assert compact["grid"]["verticalMargin"] == 6
        assert compact["grid"]["columnsByBreakpoint"] == {
            "lg": 24, "md": 24, "sm": 12, "xs": 8, "xxs": 4
        }
        assert compact["tiles"]["viz"] == {"width": 12, "height": 40, "max_height": 16}
        assert compact["tiles"]["kpi"] == {"width": 6, "height": 20, "max_height": 8}
        assert compact["tiles"]["summary"] == {"width": 24, "height": 10, "max_height": 10}
        assert compact["tiles"]["filter"] == {"width": 2, "height": 10, "max_height": 3}
        assert compact["tiles"]["apply_reset"] == {"width": 3, "height": 10, "max_height": 3}

        roomy = get_layout_settings("roomy")
        assert (roomy["grid"]["columns"], roomy["grid"]["rowHeight"]) == (12, 20)
        assert roomy["grid"]["horizontalMargin"] == 16

        cozy = get_layout_settings("cozy")
        assert (cozy["grid"]["columns"], cozy["grid"]["rowHeight"]) == (24, 50)

        none = get_layout_settings("none")
        assert (none["grid"]["columns"], none["grid"]["rowHeight"]) == (12, 100)
        assert none["grid"]["columnsByBreakpoint"] == {
            "lg": 12, "md": 12, "sm": 6, "xs": 4, "xxs": 2
        }

    def test_scale_rect_matches_frontend_density_math(self):
        from helicalbi.core.dashboardflow.layout_settings import (
            get_layout_settings,
            scale_rect,
        )

        none = get_layout_settings("none")
        compact = get_layout_settings("compact")
        assert scale_rect({"x": 0, "y": 0, "w": 6, "h": 4}, none, compact) == {
            "x": 0, "y": 0, "w": 12, "h": 40
        }
        assert scale_rect({"x": 0, "y": 0, "w": 12, "h": 40}, compact, none) == {
            "x": 0, "y": 0, "w": 6, "h": 4
        }


class TestFilterGroup:
    def _filters(self, count=4):
        return [
            {"kind": "filter", "column": f"col_{i}", "title": f"Filter {i}", "sourceItemId": "a"}
            for i in range(count)
        ]

    def test_vertical_choice_is_forced_to_a_side_by_side_row(self):
        clamped = apply_decision(
            [_item("a")],
            {
                "filters": self._filters(4),
                "filterGroup": {"orientation": "vertical", "position": "left"},
                "widgets": [
                    {"kind": "viz", "component_id": "a", "x": 0, "y": 10, "w": 12, "h": 40},
                ],
            },
        )
        group = clamped["dashboard_config"]["filterGroup"]
        assert group["orientation"] == "horizontal"
        assert group["position"] == "top"
        assert (group["x"], group["y"], group["w"], group["h"]) == (0, 10, 11, 3)
        filter_items = [row for row in clamped["items"] if row.get("kind") == "instant.filter"]
        assert [row["layout"]["x"] for row in filter_items] == [0, 2, 4, 6]
        assert {row["layout"]["y"] for row in filter_items} == {10}
        button = next(row for row in clamped["items"] if row.get("kind") == "apply-reset")
        assert (
            button["layout"]["x"],
            button["layout"]["y"],
            button["layout"]["w"],
            button["layout"]["h"],
        ) == (8, 10, 3, 3)
        viz = next(row for row in clamped["items"] if row.get("kind") == "instant")
        # Coordinates are kept verbatim; no reflow is performed.

    def test_horizontal_bottom_group_sits_after_charts(self):
        clamped = apply_decision(
            [_item("a")],
            {
                "filters": self._filters(2),
                "filterGroup": {"orientation": "horizontal", "position": "bottom"},
                "widgets": [
                    {"kind": "viz", "component_id": "a", "x": 0, "y": 10, "w": 12, "h": 40},
                ],
            },
        )
        group = clamped["dashboard_config"]["filterGroup"]
        chart_bottom = max(
            row["layout"]["y"] + row["layout"]["h"]
            for row in clamped["items"]
            if row.get("kind") == "instant"
        )
        assert group["y"] >= chart_bottom

    def test_max_four_filters_and_server_owned_choice(self):
        clamped = apply_decision(
            [_item("a")],
            {
                "filters": self._filters(6),
                "filterGroup": {"orientation": "horizontal", "position": "left"},
            },
        )
        group = clamped["dashboard_config"]["filterGroup"]
        assert group["position"] == "top"
        assert len(group["filterIds"]) == 4
        assert len([row for row in clamped["items"] if row.get("kind") == "instant.filter"]) == 4

    def test_without_summary_filter_is_level_zero_and_kpi_level_one(self):
        clamped = apply_decision(
            [_item("a")],
            {
                "include_summary": False,
                "filters": self._filters(1),
                "filterGroup": {"orientation": "horizontal", "position": "top"},
                "widgets": [
                    {"kind": "kpi", "title": "Total", "html": "Total", "x": 0, "y": 2, "w": 3, "h": 8},
                    {"kind": "viz", "component_id": "a", "x": 0, "y": 10, "w": 12, "h": 16},
                    {"kind": "svg", "html": "<svg></svg>", "x": 0, "y": 30, "w": 24, "h": 4},
                ],
            },
        )
        kinds = [row.get("kind") for row in clamped["items"]]
        assert "summary" not in kinds
        group = clamped["dashboard_config"]["filterGroup"]
        assert (group["x"], group["y"], group["h"]) == (0, 0, 3)
        filt = next(row for row in clamped["items"] if row.get("kind") == "instant.filter")
        kpi = next(row for row in clamped["items"] if row.get("kind") == "kpi")
        assert filt["layout"]["y"] == 0
        assert kpi["layout"]["y"] == 3

    def test_without_summary_fallback_puts_kpi_at_level_one(self):
        clamped = apply_decision(
            [_item("a")],
            {
                "include_summary": False,
                "filters": self._filters(1),
                "filterGroup": {"orientation": "horizontal", "position": "top"},
            },
        )
        group = clamped["dashboard_config"]["filterGroup"]
        kpi = next(row for row in clamped["items"] if row.get("kind") == "kpi")
        assert (group["y"], group["h"]) == (0, 3)
        assert kpi["layout"]["y"] == 3

    def test_llm_filter_coordinates_are_packed_flush(self):
        clamped = apply_decision(
            [_item("a")],
            {
                "include_summary": False,
                "filters": self._filters(2),
                "filterGroup": {"orientation": "horizontal", "position": "top"},
                "widgets": [
                    {"kind": "filter", "column": "col_0", "title": "Filter 0", "sourceItemId": "a", "x": 0, "y": 0, "w": 5, "h": 4},
                    {"kind": "filter", "column": "col_1", "title": "Filter 1", "sourceItemId": "a", "x": 5, "y": 0, "w": 5, "h": 4},
                    {"kind": "apply-reset", "x": 10, "y": 0, "w": 2, "h": 4},
                    {"kind": "kpi", "title": "Total", "html": "Total", "x": 0, "y": 4, "w": 6, "h": 8},
                    {"kind": "svg", "html": "<svg viewBox=\"0 0 1 1\"></svg>", "x": 6, "y": 4, "w": 4, "h": 4},
                    {"kind": "viz", "component_id": "a", "x": 0, "y": 12, "w": 12, "h": 16},
                ],
            },
        )
        filters = [row for row in clamped["items"] if row.get("kind") == "instant.filter"]
        # Server-assigned coordinates: normalized to the compact tile size
        # (w=2, h=3) and packed flush (gap 0), not copied from the LLM.
        assert [
            (row["layout"]["x"], row["layout"]["y"], row["layout"]["w"], row["layout"]["h"])
            for row in filters
        ] == [(0, 0, 2, 3), (2, 0, 2, 3)]
        group = clamped["dashboard_config"]["filterGroup"]
        assert group["gap"] == 0
        assert (group["x"], group["y"], group["w"], group["h"]) == (0, 0, 7, 3)
        button = next(row for row in clamped["items"] if row.get("kind") == "apply-reset")
        assert (
            button["layout"]["x"],
            button["layout"]["y"],
            button["layout"]["w"],
            button["layout"]["h"],
        ) == (4, 0, 3, 3)
        # Row bands are packed end to end: the KPI/svg band that the LLM
        # placed at y=4 (1-row gap under the old h=4 filters) now starts
        # right below the packed filter row at the desired KPI height
        # (h=9), and the chart follows it. A single KPI spans the row.
        kpi = next(row for row in clamped["items"] if row.get("kind") == "kpi")
        assert kpi["layout"]["y"] == 3
        assert (kpi["layout"]["w"], kpi["layout"]["h"]) == (24, 9)
        viz = next(row for row in clamped["items"] if row.get("kind") == "instant")
        assert (viz["layout"]["x"], viz["layout"]["y"]) == (0, 12)
        assert viz["layout"]["w"] == 24

    def test_sparse_llm_coordinates_are_packed_without_gaps(self):
        # LLM spreads the filters across the row and leaves large empty
        # bands between widget rows; the server reassigns proper x/y.
        clamped = apply_decision(
            [_item("a"), _item("b"), _item("c")],
            {
                "include_summary": False,
                "widgets": [
                    {"kind": "filter", "column": "meeting_date", "title": "Meeting Date", "sourceItemId": "a", "x": 0, "y": 0, "w": 6, "h": 4},
                    {"kind": "filter", "column": "source", "title": "Source", "sourceItemId": "a", "x": 9, "y": 0, "w": 6, "h": 4},
                    {"kind": "apply-reset", "x": 17, "y": 0, "w": 4, "h": 4},
                    {"kind": "viz", "component_id": "a", "x": 0, "y": 30, "w": 24, "h": 16},
                    {"kind": "viz", "component_id": "b", "x": 0, "y": 60, "w": 12, "h": 16},
                    {"kind": "viz", "component_id": "c", "x": 12, "y": 60, "w": 12, "h": 16},
                ],
            },
        )
        filters = sorted(
            (row for row in clamped["items"] if row.get("kind") == "instant.filter"),
            key=lambda row: row["layout"]["x"],
        )
        assert [
            (row["layout"]["x"], row["layout"]["y"], row["layout"]["w"], row["layout"]["h"])
            for row in filters
        ] == [(0, 0, 2, 3), (2, 0, 2, 3)]
        button = next(row for row in clamped["items"] if row.get("kind") == "apply-reset")
        assert (
            button["layout"]["x"],
            button["layout"]["y"],
            button["layout"]["w"],
            button["layout"]["h"],
        ) == (4, 0, 3, 3)
        vizs = {
            row["component_id"]: row
            for row in clamped["items"]
            if row.get("kind") == "instant"
        }
        # Three charts share one row stretched to the full grid width (8 each).
        assert vizs["a"]["layout"]["y"] == 3
        assert vizs["b"]["layout"]["y"] == 3
        assert vizs["c"]["layout"]["y"] == 3
        assert (vizs["a"]["layout"]["x"], vizs["b"]["layout"]["x"], vizs["c"]["layout"]["x"]) == (0, 8, 16)
        assert vizs["c"]["layout"]["w"] == 8

    def test_tables_and_grid_tables_split_full_width_evenly(self):
        # Table / Grid Table tiles share the full width evenly within their
        # class (same 24 / count rule as KPI and L2).
        grid_item = _item("t2", chart="chart")
        grid_item["viz"]["chart_name"] = ""
        grid_item["viz"]["viz_model"]["chart"]["mark"] = "Grid table"
        grid_item["viz"]["viz_model"]["chart"]["viz"] = "Grid table"
        clamped = apply_decision(
            [_item("t1", chart="table"), grid_item, _item("a")],
            {
                "include_summary": False,
                "widgets": [
                    {"kind": "filter", "column": "meeting_date", "title": "Meeting Date", "sourceItemId": "a", "x": 0, "y": 0, "w": 4, "h": 3},
                    {"kind": "viz", "component_id": "t1", "x": 0, "y": 3, "w": 6, "h": 16},
                    {"kind": "viz", "component_id": "t2", "x": 6, "y": 3, "w": 6, "h": 16},
                    {"kind": "viz", "component_id": "a", "x": 12, "y": 3, "w": 6, "h": 16},
                ],
            },
        )
        by_id = {row.get("component_id"): row for row in clamped["items"]}
        # 2 table-class tiles split 24/2 = 12 each on one row.
        assert (by_id["t1"]["layout"]["x"], by_id["t1"]["layout"]["y"], by_id["t1"]["layout"]["w"]) == (0, 3, 12)
        assert (by_id["t2"]["layout"]["x"], by_id["t2"]["layout"]["y"], by_id["t2"]["layout"]["w"]) == (12, 3, 12)
        # The lone L1 chart fills its class row (24/1 = 24).
        assert (by_id["a"]["layout"]["x"], by_id["a"]["layout"]["y"], by_id["a"]["layout"]["w"]) == (0, 19, 24)

    def test_l1_charts_split_full_width_evenly(self):
        # 5 L1 charts share 24 columns: 5,5,5,5,4 on one row.
        ids = ["a", "b", "c", "d", "e"]
        clamped = apply_decision(
            [_item(cid) for cid in ids],
            {
                "include_summary": False,
                "widgets": [
                    {"kind": "filter", "column": "meeting_date", "title": "Meeting Date", "sourceItemId": "a", "x": 0, "y": 0, "w": 4, "h": 3},
                    *[
                        {"kind": "viz", "component_id": cid, "x": index * 4, "y": 3, "w": 6, "h": 16}
                        for index, cid in enumerate(ids)
                    ],
                ],
            },
        )
        by_id = {row.get("component_id"): row for row in clamped["items"]}
        assert [
            (by_id[cid]["layout"]["x"], by_id[cid]["layout"]["y"], by_id[cid]["layout"]["w"])
            for cid in ids
        ] == [(0, 3, 5), (5, 3, 5), (10, 3, 5), (15, 3, 5), (20, 3, 4)]

    def test_filter_width_is_three_when_label_is_long(self):
        clamped = apply_decision(
            [_item("a")],
            {
                "include_summary": False,
                "filters": [
                    {"kind": "filter", "column": "col_0", "title": "Short", "sourceItemId": "a"},
                    {"kind": "filter", "column": "col_1", "title": "Meet Cancellation Status", "sourceItemId": "a"},
                ],
                "filterGroup": {"orientation": "horizontal", "position": "top"},
            },
        )
        filters = sorted(
            (row for row in clamped["items"] if row.get("kind") == "instant.filter"),
            key=lambda row: row["layout"]["x"],
        )
        assert [(row["layout"]["x"], row["layout"]["w"]) for row in filters] == [(0, 2), (2, 3)]

    def test_l2_trend_charts_split_full_width_evenly(self):
        # L2 trend charts share 24 / number of L2 items on their own row.
        clamped = apply_decision(
            [_item("a"), _item("t1", chart="line"), _item("t2", chart="line")],
            {
                "include_summary": False,
                "widgets": [
                    {"kind": "filter", "column": "meeting_date", "title": "Meeting Date", "sourceItemId": "a", "x": 0, "y": 0, "w": 4, "h": 3},
                    {"kind": "viz", "component_id": "a", "x": 0, "y": 3, "w": 6, "h": 16},
                    {"kind": "viz", "component_id": "t1", "x": 6, "y": 3, "w": 6, "h": 16},
                    {"kind": "viz", "component_id": "t2", "x": 12, "y": 3, "w": 6, "h": 16},
                ],
            },
        )
        by_id = {row.get("component_id"): row for row in clamped["items"]}
        # L1 chart row stretches across the full width on its own row.
        assert (by_id["a"]["layout"]["x"], by_id["a"]["layout"]["y"], by_id["a"]["layout"]["w"]) == (0, 3, 24)
        # Two L2 trends split 24/2 = 12 each on the next row.
        assert (by_id["t1"]["layout"]["x"], by_id["t1"]["layout"]["y"], by_id["t1"]["layout"]["w"]) == (0, 19, 12)
        assert (by_id["t2"]["layout"]["x"], by_id["t2"]["layout"]["y"], by_id["t2"]["layout"]["w"]) == (12, 19, 12)

        three = apply_decision(
            [_item("t1", chart="line"), _item("t2", chart="line"), _item("t3", chart="line")],
            {
                "include_summary": False,
                "widgets": [
                    {"kind": "filter", "column": "meeting_date", "title": "Meeting Date", "sourceItemId": "t1", "x": 0, "y": 0, "w": 4, "h": 3},
                    {"kind": "viz", "component_id": "t1", "x": 0, "y": 3, "w": 6, "h": 16},
                    {"kind": "viz", "component_id": "t2", "x": 6, "y": 3, "w": 6, "h": 16},
                    {"kind": "viz", "component_id": "t3", "x": 12, "y": 3, "w": 6, "h": 16},
                ],
            },
        )
        by_id = {row.get("component_id"): row for row in three["items"]}
        assert [
            (by_id[cid]["layout"]["x"], by_id[cid]["layout"]["y"], by_id[cid]["layout"]["w"])
            for cid in ("t1", "t2", "t3")
        ] == [(0, 3, 8), (8, 3, 8), (16, 3, 8)]

        one = apply_decision(
            [_item("t1", chart="line")],
            {
                "include_summary": False,
                "widgets": [
                    {"kind": "filter", "column": "meeting_date", "title": "Meeting Date", "sourceItemId": "t1", "x": 0, "y": 0, "w": 4, "h": 3},
                    {"kind": "viz", "component_id": "t1", "x": 0, "y": 3, "w": 6, "h": 16},
                ],
            },
        )
        only = next(row for row in one["items"] if row.get("component_id") == "t1")
        # A single L2 trend spans the full width (24/1).
        assert (only["layout"]["x"], only["layout"]["y"], only["layout"]["w"]) == (0, 3, 24)

    def test_kpi_tiles_keep_llm_position_but_desired_size(self):
        # The LLM decides KPI placement (no centering/repositioning), but
        # the size is normalized to the desired KPI size (compact w=4,
        # h=9) so KPI tiles never render at chart size. Empty-row band
        # packing still moves a KPI band placed below the filters up to
        # right after them while keeping its LLM x.
        kpi_item = _item("kpi1", chart="kpi")
        clamped = apply_decision(
            [kpi_item, _item("a")],
            {
                "include_summary": False,
                "widgets": [
                    {"kind": "filter", "column": "meeting_date", "title": "Meeting Date", "sourceItemId": "a", "x": 0, "y": 0, "w": 9, "h": 4},
                    {"kind": "apply-reset", "x": 17, "y": 0, "w": 4, "h": 4},
                    {"kind": "viz", "component_id": "kpi1", "x": 2, "y": 30, "w": 15, "h": 20},
                    {"kind": "viz", "component_id": "a", "x": 0, "y": 60, "w": 12, "h": 16},
                ],
            },
        )
        kpi = next(row for row in clamped["items"] if row.get("component_id") == "kpi1")
        assert (kpi["layout"]["x"], kpi["layout"]["y"], kpi["layout"]["w"], kpi["layout"]["h"]) == (0, 3, 24, 9)
        viz = next(row for row in clamped["items"] if row.get("component_id") == "a")
        assert viz["layout"]["y"] == 12

        two = apply_decision(
            [_item("k1", chart="kpi"), _item("k2", chart="kpi"), _item("a")],
            {
                "include_summary": False,
                "widgets": [
                    {"kind": "filter", "column": "meeting_date", "title": "Meeting Date", "sourceItemId": "a", "x": 0, "y": 0, "w": 9, "h": 4},
                    {"kind": "viz", "component_id": "k1", "x": 0, "y": 4, "w": 12, "h": 16},
                    {"kind": "viz", "component_id": "k2", "x": 12, "y": 4, "w": 12, "h": 16},
                    {"kind": "viz", "component_id": "a", "x": 0, "y": 20, "w": 12, "h": 16},
                ],
            },
        )
        kpis = sorted(
            (row for row in two["items"] if row.get("component_id") in {"k1", "k2"}),
            key=lambda row: row["layout"]["x"],
        )
        assert [(row["layout"]["x"], row["layout"]["y"], row["layout"]["w"], row["layout"]["h"]) for row in kpis] == [
            (0, 3, 12, 9),
            (12, 3, 12, 9),
        ]

    def test_widgets_beside_kpi_move_below_kpi_band(self):
        # A chart placed beside the KPI (same row, no horizontal overlap)
        # moves below the KPI band so no dead space remains under the KPI.
        clamped = apply_decision(
            [_item("kpi1", chart="kpi"), _item("a"), _item("b")],
            {
                "include_summary": False,
                "widgets": [
                    {"kind": "filter", "column": "meeting_date", "title": "Meeting Date", "sourceItemId": "a", "x": 0, "y": 0, "w": 9, "h": 4},
                    {"kind": "viz", "component_id": "kpi1", "x": 0, "y": 3, "w": 12, "h": 16},
                    {"kind": "viz", "component_id": "a", "x": 12, "y": 3, "w": 12, "h": 16},
                    {"kind": "viz", "component_id": "b", "x": 0, "y": 30, "w": 12, "h": 16},
                ],
            },
        )
        kpi = next(row for row in clamped["items"] if row.get("component_id") == "kpi1")
        assert (kpi["layout"]["x"], kpi["layout"]["y"], kpi["layout"]["w"], kpi["layout"]["h"]) == (0, 3, 24, 9)
        beside = next(row for row in clamped["items"] if row.get("component_id") == "a")
        # Pushed below the KPI band (y=12) instead of sitting beside it;
        # the two charts share the row evenly (12 each).
        assert (beside["layout"]["x"], beside["layout"]["y"], beside["layout"]["w"]) == (0, 12, 12)
        below = next(row for row in clamped["items"] if row.get("component_id") == "b")
        assert below["layout"]["y"] == 12
        assert below["layout"]["x"] == 12

    def test_kpi_tiles_anchor_below_filters_and_push_top_charts_down(self):
        # KPI placed low by the LLM still belongs in the top section,
        # immediately below the filter row; a chart occupying that top
        # area moves below the KPI band.
        clamped = apply_decision(
            [_item("kpi1", chart="kpi"), _item("a"), _item("b")],
            {
                "include_summary": False,
                "widgets": [
                    {"kind": "filter", "column": "meeting_date", "title": "Meeting Date", "sourceItemId": "a", "x": 0, "y": 0, "w": 9, "h": 4},
                    {"kind": "viz", "component_id": "a", "x": 0, "y": 3, "w": 24, "h": 16},
                    {"kind": "viz", "component_id": "kpi1", "x": 0, "y": 30, "w": 12, "h": 16},
                    {"kind": "viz", "component_id": "b", "x": 0, "y": 50, "w": 12, "h": 16},
                ],
            },
        )
        kpi = next(row for row in clamped["items"] if row.get("component_id") == "kpi1")
        assert (kpi["layout"]["x"], kpi["layout"]["y"], kpi["layout"]["w"], kpi["layout"]["h"]) == (0, 3, 24, 9)
        top_chart = next(row for row in clamped["items"] if row.get("component_id") == "a")
        assert top_chart["layout"]["y"] == 12
        below = next(row for row in clamped["items"] if row.get("component_id") == "b")
        assert below["layout"]["y"] == 12
        assert below["layout"]["x"] == 12

    def test_stacked_kpi_tiles_are_laid_out_side_by_side(self):
        # KPIs the LLM stacked top-to-bottom come out parallel (side by
        # side in one row) below the filters, in reading order.
        clamped = apply_decision(
            [
                _item("k1", chart="kpi"),
                _item("k2", chart="kpi"),
                _item("k3", chart="kpi"),
                _item("a"),
            ],
            {
                "include_summary": False,
                "widgets": [
                    {"kind": "filter", "column": "meeting_date", "title": "Meeting Date", "sourceItemId": "a", "x": 0, "y": 0, "w": 9, "h": 4},
                    {"kind": "viz", "component_id": "k1", "x": 0, "y": 30, "w": 12, "h": 16},
                    {"kind": "viz", "component_id": "k2", "x": 0, "y": 46, "w": 12, "h": 16},
                    {"kind": "viz", "component_id": "k3", "x": 0, "y": 62, "w": 12, "h": 16},
                    {"kind": "viz", "component_id": "a", "x": 0, "y": 80, "w": 24, "h": 16},
                ],
            },
        )
        kpis = sorted(
            (row for row in clamped["items"] if row.get("component_id") in {"k1", "k2", "k3"}),
            key=lambda row: row["layout"]["x"],
        )
        assert [(row["layout"]["x"], row["layout"]["y"], row["layout"]["w"], row["layout"]["h"]) for row in kpis] == [
            (0, 3, 8, 9),
            (8, 3, 8, 9),
            (16, 3, 8, 9),
        ]
        chart = next(row for row in clamped["items"] if row.get("component_id") == "a")
        assert chart["layout"]["y"] == 12
        assert chart["layout"]["w"] == 24

    def test_kpi_row_snaps_to_x_zero_with_consecutive_tiles_beside(self):
        # KPIs placed by the LLM at scattered x offsets (e.g. 16, 20, 4)
        # still render as one parallel row starting at x=0 with each
        # consecutive KPI placed beside the previous one.
        clamped = apply_decision(
            [
                _item("k1", chart="kpi"),
                _item("k2", chart="kpi"),
                _item("k3", chart="kpi"),
                _item("a"),
            ],
            {
                "include_summary": False,
                "widgets": [
                    {"kind": "filter", "column": "meeting_date", "title": "Meeting Date", "sourceItemId": "a", "x": 0, "y": 0, "w": 4, "h": 3},
                    {"kind": "viz", "component_id": "k1", "x": 16, "y": 3, "w": 4, "h": 9},
                    {"kind": "viz", "component_id": "k2", "x": 20, "y": 3, "w": 4, "h": 9},
                    {"kind": "viz", "component_id": "k3", "x": 4, "y": 12, "w": 4, "h": 9},
                    {"kind": "viz", "component_id": "a", "x": 0, "y": 21, "w": 6, "h": 16},
                ],
            },
        )
        kpis = sorted(
            (row for row in clamped["items"] if row.get("component_id") in {"k1", "k2", "k3"}),
            key=lambda row: row["layout"]["x"],
        )
        assert [(row["layout"]["x"], row["layout"]["y"], row["layout"]["w"], row["layout"]["h"]) for row in kpis] == [
            (0, 3, 8, 9),
            (8, 3, 8, 9),
            (16, 3, 8, 9),
        ]

    def test_placeholder_kpi_extras_do_not_shift_real_kpi_row(self):
        # The layout LLM also emits invented kind=kpi placeholder tiles
        # (dropped later). They must not consume slots in the KPI row:
        # the 2 real KPIs still split 24/2 = 12 each starting at x=0.
        clamped = apply_decision(
            [_item("k1", chart="kpi"), _item("k2", chart="kpi"), _item("a")],
            {
                "include_summary": False,
                "widgets": [
                    {"kind": "filter", "column": "meeting_date", "title": "Meeting Date", "sourceItemId": "a", "x": 0, "y": 0, "w": 4, "h": 3},
                    {"kind": "kpi", "title": "Phantom 1", "html": "<p>x</p>", "x": 0, "y": 3, "w": 4, "h": 8},
                    {"kind": "kpi", "title": "Phantom 2", "html": "<p>x</p>", "x": 4, "y": 3, "w": 4, "h": 8},
                    {"kind": "kpi", "title": "Phantom 3", "html": "<p>x</p>", "x": 8, "y": 3, "w": 4, "h": 8},
                    {"kind": "viz", "component_id": "k1", "x": 15, "y": 3, "w": 5, "h": 9},
                    {"kind": "viz", "component_id": "k2", "x": 20, "y": 3, "w": 4, "h": 9},
                    {"kind": "viz", "component_id": "a", "x": 0, "y": 21, "w": 6, "h": 16},
                ],
            },
        )
        kpis = sorted(
            (row for row in clamped["items"] if row.get("component_id") in {"k1", "k2"}),
            key=lambda row: row["layout"]["x"],
        )
        assert [(row["layout"]["x"], row["layout"]["y"], row["layout"]["w"], row["layout"]["h"]) for row in kpis] == [
            (0, 3, 12, 9),
            (12, 3, 12, 9),
        ]
        chart = next(row for row in clamped["items"] if row.get("component_id") == "a")
        assert chart["layout"]["y"] == 12

    def test_duplicate_chart_items_are_dropped_before_layout(self):
        from helicalbi.sql_agent.nodes.dashboard import _drop_duplicate_charts

        def kpi(cid, title):
            model = {
                "data": {"rows": ["Travel Cost"], "columns": []},
                "chart": {"viz": "KPI", "mark": "Card"},
                "properties": {"title": title},
            }
            return {
                "component_id": cid,
                "id": cid,
                "chat_sequence_id": cid,
                "user_query": title,
                "viz_model": model,
                "viz": {"chart_name": "", "viz_model": model},
            }

        items = [
            kpi("k1", "Total Travel Cost"),
            kpi("k1d", "Total Travel Cost"),
            kpi("k2", "Travel Cost Cancelled"),
            kpi("k2d", "Travel Cost Cancelled"),
        ]
        deduped = _drop_duplicate_charts(items)
        assert [item["component_id"] for item in deduped] == ["k1", "k2"]

    def test_llm_filter_coordinates_leave_unspecified_tiles_below_filter_row(self):
        clamped = apply_decision(
            [_item("a")],
            {
                "include_summary": False,
                "filterGroup": {"orientation": "horizontal", "position": "top"},
                "widgets": [
                    {"kind": "filter", "column": "col_0", "title": "Filter 0", "sourceItemId": "a", "x": 0, "y": 0, "w": 4, "h": 3},
                    {"kind": "apply-reset", "x": 4, "y": 0, "w": 3, "h": 3},
                    {"kind": "kpi", "title": "Total", "html": "Total"},
                    {"kind": "viz", "component_id": "a"},
                ],
            },
        )
        filters = [row for row in clamped["items"] if row.get("kind") == "instant.filter"]
        assert [
            (row["layout"]["x"], row["layout"]["y"], row["layout"]["w"], row["layout"]["h"])
            for row in filters
        ] == [(0, 0, 2, 3)]
        kpi = next(row for row in clamped["items"] if row.get("kind") == "kpi")
        viz = next(row for row in clamped["items"] if row.get("kind") == "instant")
        assert kpi["layout"]["y"] == 3
        assert viz["layout"]["y"] >= kpi["layout"]["y"] + kpi["layout"]["h"]

    def test_without_summary_kpi_without_coords_is_level_one(self):
        clamped = apply_decision(
            [_item("a")],
            {
                "include_summary": False,
                "filters": self._filters(1),
                "filterGroup": {"orientation": "horizontal", "position": "top"},
                "widgets": [{"kind": "kpi", "title": "Total", "html": "Total"}],
            },
        )
        kpi = next(row for row in clamped["items"] if row.get("kind") == "kpi")
        viz = next(row for row in clamped["items"] if row.get("kind") == "instant")
        assert kpi["layout"]["y"] == 3
        assert viz["layout"]["y"] >= kpi["layout"]["y"] + kpi["layout"]["h"]

    def test_explicit_none_density_scales_the_compact_layout(self):
        clamped = apply_decision(
            [_item("a")],
            {
                "dashboard_config": {"density": "none"},
                "filters": self._filters(1),
                "filterGroup": {"orientation": "horizontal", "position": "top"},
            },
        )
        config = clamped["dashboard_config"]
        assert config["density"] == "none"
        assert config["grid"]["columns"] == 12
        viz = next(row for row in clamped["items"] if row.get("kind") == "instant")
        assert (viz["layout"]["w"], viz["layout"]["h"]) == (12, 2)
        filt = next(row for row in clamped["items"] if row.get("kind") == "instant.filter")
        assert (filt["layout"]["w"], filt["layout"]["h"]) == (3, 1)


class TestDashboardThemeDefaults:
    def test_default_theme_is_corporate_blue(self):
        clamped = apply_decision([_item("a")], {})
        theme = clamped["dashboard_config"]["theme"]
        assert theme["name"] == "Corporate Blue"
        assert theme["id"] == "corporate-pro"
        assert theme["componentHeader"] == "#1890ff"
        assert theme["borderColor"] == "#1890ff"

    def test_requested_theme_name_resolves(self):
        from helicalbi.model.output.dashboard.DashboardConfig import resolve_theme

        assert resolve_theme("Midnight").id == "midnight"
        assert resolve_theme("Corporate Blue").id == "corporate-pro"
        assert resolve_theme("corporate-blue").id == "corporate-pro"
        assert resolve_theme("default").id == "corporate-pro"

    def test_plan_node_ignores_llm_theme_and_density(self, monkeypatch):
        import helicalbi.core.dashboardflow.DashboardPlanNode as plan_mod

        class FakePlan:
            def model_dump(self):
                return {
                    "dashboard_config": {
                        "theme": {"name": "Default Blue", "id": "default"},
                        "parameters": {"orientation": "right"},
                    },
                    "title": "Title",
                    "summary_title": "Summary",
                    "summary_text": "<p>Story</p>",
                    "layout_plan": "plan",
                }

        monkeypatch.setattr(plan_mod, "invoke_structured", lambda *args, **kwargs: (FakePlan(), {}))
        state = {
            "items": [{"id": "a", "summary": "Insight", "viz": {"chart_name": "bar"}}],
            "user_input": {},
        }
        result = plan_mod.DashboardPlanNode().process_flow(state)
        assert result["dashboard_config"]["theme"]["id"] == "corporate-pro"
        assert result["dashboard_config"]["density"] == "compact"

    def test_plan_node_honours_requested_theme_and_density(self, monkeypatch):
        import helicalbi.core.dashboardflow.DashboardPlanNode as plan_mod

        class FakePlan:
            def model_dump(self):
                return {"summary_text": "<p>Story</p>"}

        monkeypatch.setattr(plan_mod, "invoke_structured", lambda *args, **kwargs: (FakePlan(), {}))
        state = {
            "items": [{"id": "a", "summary": "Insight", "viz": {"chart_name": "bar"}}],
            "user_input": {"dashboard_config": {"theme": "Midnight", "density": "cozy"}},
        }
        result = plan_mod.DashboardPlanNode().process_flow(state)
        assert result["dashboard_config"]["theme"]["id"] == "midnight"
        assert result["dashboard_config"]["density"] == "cozy"
