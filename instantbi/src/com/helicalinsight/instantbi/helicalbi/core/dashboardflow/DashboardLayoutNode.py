"""LLM node that places viz, summary, KPI, and svg widgets on the density grid."""
from __future__ import annotations

import json
import logging

from langchain_core.output_parsers import PydanticOutputParser
from langchain_core.prompts import PromptTemplate

from helicalbi.common.LlmInvokeHelper import invoke_structured
from helicalbi.common.configuration import llm
from helicalbi.core.dashboardflow.collect_items import item_cards
from helicalbi.core.dashboardflow.grid_clamp import default_layout
from helicalbi.core.dashboardflow.layout_settings import (
    get_layout_settings,
    layout_rules,
)
from helicalbi.model.DashboardLayoutState import DashboardLayoutState
from helicalbi.model.output.dashboard.DashboardLayout import DashboardLayoutDecision
from helicalbi.prompt.DashboardLayoutPrompt import (
    SUMMARY_COORDINATES,
    SUMMARY_COORDINATES_DISABLED,
    SUMMARY_EXTRA,
    SUMMARY_EXTRA_DISABLED,
    dashboard_layout_prompt_string,
)
from helicalbi.prompt.FormatInstruction import (
    brief_format_instructions,
    format_instruction_string,
)

logger = logging.getLogger(__name__)


def _merge_planned_widgets(
    state: DashboardLayoutState, widgets: list[dict], *, include_summary: bool = True
) -> list[dict]:
    merged = [row for row in widgets if isinstance(row, dict)]
    if not include_summary:
        return [
            row
            for row in merged
            if str(row.get("kind") or "").lower() not in {"summary", "text"}
        ]
    kinds = {str(row.get("kind") or "").lower() for row in merged}
    summary = state.get("summary") if isinstance(state.get("summary"), dict) else {}
    if not ({"summary", "text"} & kinds) and (summary.get("text") or summary.get("title")):
        settings = get_layout_settings()
        columns = int(settings["grid"]["columns"])
        summary_tile = settings["tiles"].get("summary") or {}
        summary_h = int(summary_tile.get("max_height") or summary_tile.get("height") or 1)
        text = str(summary.get("text") or "")
        long_tile = settings["tiles"].get("summary_long") or {}
        long_h = int(
            long_tile.get("max_height") or long_tile.get("height") or summary_h
        )
        merged.append(
            {
                "kind": "summary",
                "title": summary.get("title") or "Summary",
                "text": text,
                "html": text,
                "x": 0,
                "y": 0,
                "w": columns,
                "h": long_h if len(text) > 140 else summary_h,
            }
        )
    return merged


class DashboardLayoutNode:
    def process_flow(self, state: DashboardLayoutState) -> DashboardLayoutState:
        items = state.get("items") or []
        if state.get("error") or not items:
            return state

        fallback = default_layout(items)
        include_summary = bool(state.get("include_summary", True))
        try:
            parser = PydanticOutputParser(pydantic_object=DashboardLayoutDecision)
            prompt = PromptTemplate(
                template=dashboard_layout_prompt_string + format_instruction_string,
                input_variables=["item_cards", "username", "layout_plan", "filter_components"],
                partial_variables={
                    "format_instructions": brief_format_instructions(parser.pydantic_object),
                    "layout_rules": layout_rules(include_summary=include_summary),
                    "summary_extra": SUMMARY_EXTRA if include_summary else SUMMARY_EXTRA_DISABLED,
                    "summary_coordinate_warning": (
                        SUMMARY_COORDINATES
                        if include_summary
                        else SUMMARY_COORDINATES_DISABLED
                    ),
                },
            )
            plan = {
                "dashboard_config": state.get("dashboard_config") or {},
                "layout_plan": state.get("layout_plan") or "",
            }
            if include_summary:
                plan["summary"] = state.get("summary") or {}
            decision, _ = invoke_structured(
                prompt,
                llm,
                parser,
                {
                    "item_cards": json.dumps(
                        item_cards(
                            items,
                            domain=state.get("domain"),
                            topics=state.get("topics"),
                        ),
                        default=str,
                    ),
                    "username": state.get("username") or "",
                    "layout_plan": json.dumps(plan, default=str),
                    "filter_components": json.dumps(state.get("filter_components") or [], default=str),
                },
                state=state,
            )
            dumped = decision.model_dump() if hasattr(decision, "model_dump") else dict(decision)
            # Theme and density are server-owned (request or backend default).
            # The layout LLM may only contribute parameters.
            base_config = state.get("dashboard_config") or fallback["dashboard_config"]
            llm_config = dumped.get("dashboard_config") if isinstance(dumped.get("dashboard_config"), dict) else {}
            parameters = (
                llm_config.get("parameters")
                if isinstance(llm_config.get("parameters"), dict)
                else base_config.get("parameters")
            )
            state["dashboard_config"] = {
                **base_config,
                **({"parameters": parameters} if isinstance(parameters, dict) else {}),
            }
            state["filter_group"] = (
                dumped.get("filterGroup")
                if isinstance(dumped.get("filterGroup"), dict)
                else state.get("filter_group") or {}
            )
            if dumped.get("title"):
                state["title"] = str(dumped.get("title") or "")
            state["widgets"] = _merge_planned_widgets(
                state, dumped.get("widgets") or fallback["widgets"], include_summary=include_summary
            )
        except Exception:
            logger.exception("Dashboard layout LLM failed; using deterministic layout")
            state["dashboard_config"] = state.get("dashboard_config") or fallback["dashboard_config"]
            state["filter_group"] = state.get("filter_group") or {}
            state["widgets"] = _merge_planned_widgets(
                state, fallback["widgets"], include_summary=include_summary
            )
        return state
