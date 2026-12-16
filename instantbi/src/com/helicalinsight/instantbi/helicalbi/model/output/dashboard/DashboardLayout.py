"""Convert-dashboard LLM contract: widgets keyed by component_id.

Wire shape mirrors Helical Insight efwdd designer parts (not full efwdd JSON):

- dashboard shell: title, dashboard_config, layout
- per-item ``dashboard_model`` (``DashboardModel``): ``Kind`` + ``Layout`` + extras
- per-item ``report_model`` (viz tiles only): data_model + viz_model
"""
from __future__ import annotations

from typing import Any, Literal, Optional

from pydantic import BaseModel, Field

from helicalbi.model.output.dashboard.DashboardConfig import (
    DashboardConfig,
    default_dashboard_config,
)


class DashboardFilterGroup(BaseModel):
    """Filter row: the LLM places the filter and apply-reset tiles."""

    orientation: Literal["horizontal", "vertical"] = Field(
        default="horizontal",
        description=(
            "horizontal = filters left-to-right with apply-reset inline after the last "
            "filter (position top/bottom); vertical = filters stacked with apply-reset at "
            "the bottom (position left/right)."
        ),
    )
    position: Literal["top", "bottom", "left", "right"] = Field(
        default="top",
        description="Where the single filter-group block sits on the dashboard grid.",
    )


class DashboardWidget(BaseModel):
    """One dashboard tile. Chat viz widgets reuse an input component_id."""

    component_id: str = Field(
        default="",
        description="Python-assigned id for a chat viz, or a new id for summary/svg/filter tiles.",
    )
    kind: str = Field(
        default="viz",
        description=(
            "viz or instant = chat chart/report; summary or text = HTML story banner; "
            "kpi = key metric card; filter or instant.filter = slicer; "
            "apply-reset = apply/reset button inline after the filters; "
            "svg|image = inline SVG decoration."
        ),
    )
    title: str = Field(default="", description="Skeleton tile title shown in the designer.")
    x: int = Field(default=0)
    y: int = Field(default=0)
    w: int = Field(default=0, description="Grid width in density columns (0 = density default).")
    h: int = Field(default=0, description="Grid height in density rows (0 = density default).")
    width: Optional[int] = Field(
        default=None,
        description="Optional LLM alias for w; not emitted on output layout.",
    )
    height: Optional[int] = Field(
        default=None,
        description="Optional LLM alias for h; not emitted on output layout.",
    )
    css: str = Field(default="", description="Optional widget css section.")
    js: str = Field(default="", description="Optional widget javascript section.")
    html: str = Field(
        default="",
        description=(
            "Widget HTML. For a story banner (kind summary or text) this must be an HTML "
            "fragment of one or more <p> elements, with optional <strong> and <ul><li>. "
            "Never plain text. For svg tiles, inline <svg>. No script, style, or event handlers."
        ),
    )
    column: str = Field(default="", description="Filter column when kind=filter.")
    table: str = Field(default="", description="Filter table when kind=filter.")
    text: str = Field(
        default="",
        description="Same HTML fragment as html when kind is summary or text. Not plain text.",
    )
    header_title: str = Field(
        default="",
        description=(
            "Optional tile header title override (supports {{variable}} placeholders). "
            "When empty, frontend falls back to title."
        ),
    )
    export: bool = Field(
        default=True,
        description="Whether the tile exposes export actions (viz tiles).",
    )
    default_values: list[Any] = Field(
        default_factory=list,
        description="Initial filter values when kind=filter.",
    )
    defaultValues: list[Any] = Field(
        default_factory=list,
        description="Initial filter values when kind=filter (wire alias of default_values).",
    )
    sourceItemId: str = Field(
        default="",
        description="Source chat item id when kind=filter.",
    )
    label: str = Field(default="", description="Filter display label when kind=filter.")
    alias: str = Field(default="", description="Filter display alias when kind=filter.")


class DashboardPlan(BaseModel):
    """First-pass plan: dashboard_config and the summary component."""

    dashboard_config: DashboardConfig = Field(
        default_factory=default_dashboard_config,
        description="Parent chrome: theme + parameters drawer settings.",
    )
    title: str = Field(default="", description="Dashboard display name.")
    summary_title: str = Field(default="Summary")
    summary_text: str = Field(
        default="",
        description=(
            "Story banner as an HTML fragment, not plain text. Use one or more <p> elements "
            "that say what the dashboard shows and how to read it. Optional <strong> and a "
            "short <ul> of <li> items. No <html>, <body>, <script>, <style>, or event handlers."
        ),
    )
    layout_plan: str = Field(
        default="",
        description="Short placement plan for charts, KPIs, and the filter row on the density grid.",
    )


class DashboardLayoutDecision(BaseModel):
    """Structured LLM output. Frontend assembles designer JSON from items + dashboard_model."""

    dashboard_config: DashboardConfig = Field(
        default_factory=default_dashboard_config,
        description="Parent chrome: theme + parameters drawer settings.",
    )
    filterGroup: DashboardFilterGroup = Field(
        default_factory=DashboardFilterGroup,
        description=(
            "Choose how the single filter-group block is arranged. horizontal places "
            "filters side by side with apply-reset inline (top/bottom); vertical stacks "
            "filters with apply-reset at the bottom (left/right)."
        ),
    )
    title: str = Field(default="", description="Dashboard display name for the shell.")
    widgets: list[DashboardWidget] = Field(
        default_factory=list,
        description=(
            "One viz widget per chat component_id, plus summary, kpi, svg/image, "
            "filter, and apply-reset tiles. The LLM owns every x/y/w/h; the server "
            "uses them unchanged."
        ),
    )
