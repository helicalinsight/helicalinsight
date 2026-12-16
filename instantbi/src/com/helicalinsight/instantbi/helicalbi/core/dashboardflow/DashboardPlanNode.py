"""LLM node: summary component and high-level layout plan."""
from __future__ import annotations

import json
import logging
from typing import Any

from langchain_core.output_parsers import PydanticOutputParser
from langchain_core.prompts import PromptTemplate

from helicalbi.common.LlmInvokeHelper import invoke_structured
from helicalbi.common.configuration import llm
from helicalbi.core.dashboardflow.layout_settings import get_layout_settings
from helicalbi.model.DashboardLayoutState import DashboardLayoutState
from helicalbi.model.output.dashboard.DashboardConfig import (
    DashboardTheme,
    default_dashboard_config,
    resolve_theme,
)
from helicalbi.model.output.dashboard.DashboardLayout import DashboardPlan
from helicalbi.prompt.DashboardLayoutPrompt import (
    SUMMARY_PLAN_STEP,
    SUMMARY_PLAN_STEP_DISABLED,
    dashboard_plan_prompt_string,
)
from helicalbi.prompt.FormatInstruction import (
    brief_format_instructions,
    format_instruction_string,
)

logger = logging.getLogger(__name__)


def _fallback_summary(state: DashboardLayoutState) -> tuple[str, str]:
    texts = [str(item.get("summary") or "").strip() for item in (state.get("items") or [])]
    text = " ".join(part for part in texts if part).strip()
    if not text:
        queries = [str(item.get("user_query") or "").strip() for item in (state.get("items") or [])]
        text = next((query for query in queries if query), "Key insights")
    return "Summary", text[:400]


def _request_config(user_input: Any) -> dict[str, Any]:
    if not isinstance(user_input, dict):
        return {}
    for key in ("dashboard_config", "dashboardConfig"):
        value = user_input.get(key)
        if isinstance(value, dict):
            return value
    return {}


def _request_theme(user_input: Any) -> Any:
    config = _request_config(user_input)
    for key in ("theme", "themeName", "theme_name"):
        if key in config:
            return config.get(key)
    if isinstance(user_input, dict):
        for key in ("theme", "themeName", "theme_name"):
            if key in user_input:
                return user_input.get(key)
    return ""


def _request_density(user_input: Any) -> str:
    config = _request_config(user_input)
    value = config.get("density")
    if value is None and isinstance(user_input, dict):
        value = user_input.get("density")
    if isinstance(value, dict):
        value = value.get("id") or value.get("name")
    return str(value or "").strip().lower()


def _resolve_requested_theme(user_input: Any) -> DashboardTheme:
    value = _request_theme(user_input)
    if isinstance(value, dict):
        base = resolve_theme(value.get("id") or value.get("name"))
        merged = {**base.model_dump(), **value}
        return DashboardTheme.model_validate(merged)
    return resolve_theme(str(value or "") or None)


class DashboardPlanNode:
    def process_flow(self, state: DashboardLayoutState) -> DashboardLayoutState:
        if state.get("error") or not (state.get("items") or []):
            return state
        include_summary = bool(state.get("include_summary", True))
        title, text = _fallback_summary(state) if include_summary else ("", "")
        incoming_layout = str(state.get("layout_plan") or "").strip()
        user_input = state.get("user_input") or {}
        requested_theme = _resolve_requested_theme(user_input)
        density_settings = get_layout_settings(_request_density(user_input) or None)
        fallback_config = default_dashboard_config().model_dump()
        fallback_config["theme"] = requested_theme.model_dump()
        fallback_config["density"] = density_settings["id"]
        try:
            parser = PydanticOutputParser(pydantic_object=DashboardPlan)
            prompt = PromptTemplate(
                template=dashboard_plan_prompt_string + format_instruction_string,
                input_variables=[
                    "username",
                    "domain",
                    "topics",
                    "viz_types",
                    "chat_context",
                    "layout_guidance",
                ],
                partial_variables={
                    "format_instructions": brief_format_instructions(parser.pydantic_object),
                    "summary_step": (
                        SUMMARY_PLAN_STEP if include_summary else SUMMARY_PLAN_STEP_DISABLED
                    ),
                },
            )
            plan, _ = invoke_structured(
                prompt,
                llm,
                parser,
                {
                    "username": state.get("username") or "",
                    "domain": json.dumps(state.get("domain") or [], default=str),
                    "topics": json.dumps(state.get("topics") or [], default=str),
                    "viz_types": json.dumps(state.get("viz_types") or [], default=str),
                    "chat_context": json.dumps(state.get("chat_context") or [], default=str),
                    "layout_guidance": str(state.get("layout_plan") or ""),
                },
                state=state,
            )
            dumped = plan.model_dump() if hasattr(plan, "model_dump") else dict(plan)
            config = dumped.get("dashboard_config") if isinstance(dumped.get("dashboard_config"), dict) else {}
            parameters = (
                config.get("parameters")
                if isinstance(config.get("parameters"), dict)
                else fallback_config.get("parameters")
            )
            state["dashboard_config"] = {
                **fallback_config,
                **config,
                "theme": requested_theme.model_dump(),
                "density": density_settings["id"],
                **({"parameters": parameters} if isinstance(parameters, dict) else {}),
            }
            state["title"] = str(
                dumped.get("title") or state.get("user_query") or state.get("title") or ""
            ).strip()
            state["layout_plan"] = str(dumped.get("layout_plan") or incoming_layout)
            if include_summary:
                state["summary"] = {
                    "title": str(dumped.get("summary_title") or title),
                    "text": str(dumped.get("summary_text") or text),
                }
            else:
                state["summary"] = {}
        except Exception:
            logger.exception("Dashboard plan LLM failed; using chat summaries")
            state["dashboard_config"] = state.get("dashboard_config") or fallback_config
            state["title"] = str(state.get("user_query") or state.get("title") or "").strip()
            if include_summary:
                state["layout_plan"] = (
                    incoming_layout
                    or "Place a summary banner at the top, then KPIs and charts around the filter row."
                )
                state["summary"] = {"title": title, "text": text}
            else:
                state["layout_plan"] = (
                    incoming_layout
                    or "Place the filter row at level 0, then the KPI row and charts directly below."
                )
                state["summary"] = {}
        return state
