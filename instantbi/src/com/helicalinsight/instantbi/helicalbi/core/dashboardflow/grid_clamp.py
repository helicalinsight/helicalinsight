"""Deterministic dashboard layout composition for convert-dashboard.

The server owns the final coordinates: filter/apply-reset tiles are
repacked flush in one row at the configured tile size, and every widget
row band is packed end to end from y=0 with no empty rows between the
filter row and the other widgets. Only the deterministic fallback
(default_layout / _build_filter_group) composes positions for tiles
that have none.
"""
from __future__ import annotations

import html
import re
from typing import Any

from helicalbi.core.dashboardflow.collect_items import (
    column_leaf,
    column_table,
    filter_title,
    new_component_id,
)
from helicalbi.core.dashboardflow.layout_settings import (
    get_layout_settings,
    kpi_desired_size as _kpi_desired_size,
    scale_rects,
    validate_filter_group,
)
from helicalbi.model.output.dashboard.ApplyResetComponent import ApplyResetComponent
from helicalbi.model.output.dashboard.DashboardModel import DashboardModel
from helicalbi.model.output.dashboard.Kind import Kind
from helicalbi.model.output.dashboard.Layout import Layout


def _is_kpi(item: dict[str, Any]) -> bool:
    viz = item.get("viz") or {}
    viz_parts = item.get("viz_parts") or {}
    model = item.get("viz_model") if isinstance(item.get("viz_model"), dict) else {}
    chart_name = str(viz.get("chart_name") or viz_parts.get("chart_name") or "").lower()
    mark = str(
        (model.get("chart") or {}).get("mark")
        or ((viz.get("viz_model") or {}).get("chart") or {}).get("mark")
        or viz_parts.get("mark")
        or ""
    ).lower()
    return chart_name == "kpi" or mark == "card"


_FALLBACK_SVG = (
    '<svg viewBox="0 0 120 8" xmlns="http://www.w3.org/2000/svg">'
    '<rect width="120" height="2" y="3" rx="1" fill="#1677ff"/></svg>'
)
_EXTRA_KINDS = {
    "summary",
    "text",
    "separator",
    "filter",
    "kpi",
    "svg",
    "image",
    "apply_reset",
}
_HTML_TAG_RE = re.compile(r"<\s*/?\s*[a-zA-Z]")
_UNSAFE_BLOCK_RE = re.compile(
    r"<\s*(script|style|iframe|object|embed)\b[^>]*>.*?<\s*/\s*\1\s*>",
    re.IGNORECASE | re.DOTALL,
)
_UNSAFE_TAG_RE = re.compile(
    r"</?\s*(script|style|iframe|object|embed)\b[^>]*>",
    re.IGNORECASE,
)
_ON_ATTR_RE = re.compile(
    r"""\s+on[a-zA-Z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)""",
    re.IGNORECASE,
)
_DEFAULT_PARAMETERS = {
    "enable": True,
    "orientation": "right",
    "enableApplyButton": True,
    "floatingFilter": True,
    "closeOnApply": False,
}


def _dashboard_config(payload: dict[str, Any]) -> dict[str, Any]:
    """Normalize parent dashboard_config (theme + parameters) from payload."""
    from helicalbi.model.output.dashboard.DashboardConfig import (
        DashboardConfig,
        default_dashboard_config,
    )

    raw = payload.get("dashboard_config")
    if raw is None:
        raw = payload.get("dashboardConfig")
    if not isinstance(raw, dict):
        raw = {}
    # Accept top-level parameters during transition and nest under dashboard_config.
    if "parameters" not in raw and isinstance(payload.get("parameters"), dict):
        raw = {**raw, "parameters": payload["parameters"]}
    if raw:
        return DashboardConfig.model_validate(raw).model_dump()
    return default_dashboard_config().model_dump()


def _normalize_kind(kind: str, *, aid: str, known: set[str]) -> str:
    value = str(kind or "viz").strip().lower()
    aliases = {
        "chart": "viz",
        "report": "viz",
        "instant": "viz",
        "insight": "summary",
        "overview": "summary",
        "story": "text",
        "storyline": "text",
        "slicer": "filter",
        "instant.filter": "filter",
        "apply-reset": "apply_reset",
        "apply_reset": "apply_reset",
        "applyreset": "apply_reset",
        "apply": "apply_reset",
        "reset": "apply_reset",
        "button": "apply_reset",
        "metric": "kpi",
        "key_metric": "kpi",
        "key-metric": "kpi",
        "card": "kpi",
        "icon": "svg",
        "image": "svg",
        "rule": "svg",
        "separator": "svg",
        "html": "svg",
    }
    value = aliases.get(value, value)
    if value == "kpi" and aid in known:
        return "viz"
    if value not in {"viz"} | _EXTRA_KINDS and value != "svg":
        return "viz" if aid in known else ""
    return value


def _dashboard_parameters(payload: dict[str, Any] | None = None, *, config: dict[str, Any] | None = None) -> dict[str, Any]:
    raw = {}
    if isinstance(config, dict) and isinstance(config.get("parameters"), dict):
        raw = config["parameters"]
    elif isinstance(payload, dict) and isinstance(payload.get("parameters"), dict):
        raw = payload["parameters"]
    orientation = str(raw.get("orientation") or _DEFAULT_PARAMETERS["orientation"]).lower()
    if orientation not in {"right", "left", "top"}:
        orientation = "right"
    return {
        "enable": bool(raw.get("enable", _DEFAULT_PARAMETERS["enable"])),
        "orientation": orientation,
        "enableApplyButton": bool(
            raw.get("enableApplyButton", _DEFAULT_PARAMETERS["enableApplyButton"])
        ),
        "floatingFilter": bool(raw.get("floatingFilter", _DEFAULT_PARAMETERS["floatingFilter"])),
        "closeOnApply": bool(raw.get("closeOnApply", _DEFAULT_PARAMETERS["closeOnApply"])),
    }


def _default_values(raw: dict[str, Any]) -> list[Any]:
    values = raw.get("default_values")
    if not values:
        values = raw.get("defaultValues")
    if values is None:
        values = raw.get("values")
    if isinstance(values, list):
        return list(values)
    if values in (None, ""):
        return []
    return [values]


def _viz_rows(item: dict[str, Any]) -> list[str]:
    model = item.get("viz_model") if isinstance(item.get("viz_model"), dict) else {}
    if not model:
        model = ((item.get("viz") or {}).get("viz_model") or {}) if isinstance(item.get("viz"), dict) else {}
    data = model.get("data") if isinstance(model.get("data"), dict) else {}
    names: list[str] = []
    for raw in list(data.get("rows") or []) + list(data.get("filters") or []):
        if isinstance(raw, str) and raw.strip():
            name = column_leaf(raw)
        elif isinstance(raw, dict):
            name = column_leaf(raw.get("column") or raw.get("name") or raw.get("alias") or raw)
        else:
            name = ""
        if name:
            names.append(name)
    return names


def _viz_measures(item: dict[str, Any]) -> list[str]:
    model = item.get("viz_model") if isinstance(item.get("viz_model"), dict) else {}
    if not model:
        model = ((item.get("viz") or {}).get("viz_model") or {}) if isinstance(item.get("viz"), dict) else {}
    data = model.get("data") if isinstance(model.get("data"), dict) else {}
    names: list[str] = []
    for raw in list(data.get("columns") or []):
        if isinstance(raw, str) and raw.strip():
            name = column_leaf(raw)
        elif isinstance(raw, dict):
            name = column_leaf(raw.get("column") or raw.get("name") or raw.get("alias") or raw)
        else:
            name = ""
        if name:
            names.append(name)
    return names


def _item_key(item: dict[str, Any]) -> str:
    return str(item.get("component_id") or item.get("id") or "")


def _widget_size(
    raw: dict[str, Any],
    *,
    default_w: int,
    default_h: int,
):
    w = raw.get("w") if raw.get("w") not in (None, "") else raw.get("width")
    h = raw.get("h") if raw.get("h") not in (None, "") else raw.get("height")
    x = raw.get("x")
    y = raw.get("y")
    return (
        int(x) if x not in (None, "") else 0,
        int(y) if y not in (None, "") else 0,
        int(w) if w not in (None, "") else default_w,
        int(h) if h not in (None, "") else default_h,
    )


def _item_data_model(item: dict[str, Any]) -> dict[str, Any]:
    data_model = item.get("data_model") if isinstance(item.get("data_model"), dict) else {}
    if data_model:
        return data_model
    report = item.get("report_model") if isinstance(item.get("report_model"), dict) else {}
    nested = report.get("data_model") if isinstance(report.get("data_model"), dict) else {}
    return nested or {}


def _data_model_dimension_filters(item: dict[str, Any]) -> list[dict[str, Any]]:
    """Non-aggregated columns from data_model — preferred slicer fields."""
    dims: list[dict[str, Any]] = []
    for raw in _item_data_model(item).get("columns") or []:
        if not isinstance(raw, dict):
            continue
        if raw.get("aggregate") or raw.get("aggregateList"):
            continue
        if raw.get("hidden"):
            continue
        dims.append(raw)
    return dims


def _filter_match_key(raw: Any, *, table: str = "") -> tuple[str, str] | None:
    if isinstance(raw, str) and raw.strip():
        column = column_leaf(raw)
        return (column_table(raw, table).lower(), column.lower()) if column else None
    if not isinstance(raw, dict):
        return None
    source = raw.get("column") if raw.get("column") not in (None, "") else raw.get("name")
    if source in (None, ""):
        source = raw.get("alias")
    column = column_leaf(source)
    if not column:
        return None
    return column_table(source, raw.get("table") or table).lower(), column.lower()


def _extract_column_ref(raw: Any) -> dict[str, Any] | None:
    if not isinstance(raw, dict):
        return None
    ref = raw.get("column") if isinstance(raw.get("column"), dict) else raw
    if isinstance(ref, dict) and ref.get("name") and not isinstance(ref.get("name"), dict):
        return {"name": str(ref.get("name")), "id": str(ref.get("id") or "")}
    return None


def _build_column_pool(
    items_by_id: dict[str, dict[str, Any]],
    filter_rows: list[dict[str, Any]],
) -> dict[Any, Any]:
    pool: dict[Any, Any] = {}
    table_prefixes: dict[str, str] = {}

    def _index_ref(ref: Any, fallback_table: str = "") -> None:
        extracted = _extract_column_ref(ref)
        if not extracted:
            return
        name = extracted["name"]
        leaf = column_leaf(name).lower()
        tbl = (column_table(name) or fallback_table).lower()
        if tbl and tbl not in table_prefixes and "." in name:
            table_prefixes[tbl] = name.rsplit(".", 1)[0]
        if leaf:
            if tbl:
                pool[(tbl, leaf)] = extracted
            if ("", leaf) not in pool:
                pool[("", leaf)] = extracted

    for row in filter_rows:
        _index_ref(row.get("column_ref"), str(row.get("table") or ""))
        _index_ref(row.get("column"), str(row.get("table") or ""))

    for item in items_by_id.values():
        dm = _item_data_model(item)
        for col in dm.get("columns") or []:
            if isinstance(col, dict):
                _index_ref(col.get("column"))
        for flt in dm.get("filters") or []:
            if isinstance(flt, dict):
                _index_ref(flt.get("column"))

    pool["__prefixes__"] = table_prefixes
    return pool


def _resolve_column_ref(
    data_model: dict[str, Any],
    column: str,
    table: str = "",
    *,
    pool: dict[Any, Any] | None = None,
    spec: dict[str, Any] | None = None,
) -> Any:
    """Prefer the wire ``{name, id}`` ref from spec, columns, filters, or dashboard pool."""
    if spec:
        extracted = _extract_column_ref(spec.get("column_ref")) or _extract_column_ref(spec.get("column"))
        if extracted:
            return extracted

    target = column_leaf(column)
    if not target:
        return column

    # 1. Target data_model.columns
    for raw in data_model.get("columns") or []:
        if not isinstance(raw, dict):
            continue
        alias = str(raw.get("alias") or "").strip()
        ref = raw.get("column")
        leaf = column_leaf(ref if ref not in (None, "") else alias)
        if leaf.lower() != target.lower() and alias.lower() != target.lower():
            continue
        extracted = _extract_column_ref(ref)
        if extracted:
            return extracted
        if isinstance(ref, dict) or (isinstance(ref, str) and ref.strip()):
            return ref

    # 2. Target data_model.filters
    for raw in data_model.get("filters") or []:
        if not isinstance(raw, dict):
            continue
        alias = str(raw.get("alias") or raw.get("label") or "").strip()
        ref = raw.get("column")
        leaf = column_leaf(ref if ref not in (None, "") else alias)
        if leaf.lower() != target.lower() and alias.lower() != target.lower():
            continue
        extracted = _extract_column_ref(ref)
        if extracted:
            return extracted

    # 3. Global dashboard pool across all items
    if pool:
        tbl = table.lower()
        if (tbl, target.lower()) in pool:
            return pool[(tbl, target.lower())]
        if ("", target.lower()) in pool:
            return pool[("", target.lower())]
        prefixes = pool.get("__prefixes__") or {}
        if tbl and tbl in prefixes:
            return {"name": f"{prefixes[tbl]}.{target}", "id": ""}

    return column


def _wire_slicer_filter(
    spec: dict[str, Any],
    data_model: dict[str, Any],
    *,
    index: int,
    pool: dict[Any, Any] | None = None,
) -> dict[str, Any]:
    column = column_leaf(spec.get("column") if spec.get("column") not in (None, "") else spec.get("name"))
    table = column_table(
        spec.get("column") if spec.get("column") not in (None, "") else spec.get("name"),
        spec.get("table"),
    )
    alias = str(spec.get("alias") or spec.get("label") or filter_title(spec) or column or "Filter").strip()
    label = str(spec.get("label") or spec.get("alias") or alias).strip()
    column_ref = _resolve_column_ref(data_model, column, table, pool=pool, spec=spec)
    values = spec.get("default_values")
    if values is None:
        values = spec.get("defaultValues")
    wire: dict[str, Any] = {
        "column": column_ref,
        "label": label,
        "alias": alias,
        "operator": "AND",
        "id": index,
        "mode": "auto",
        "condition": "EQUALS",
        "values": list(values or []),
    }
    if table and not isinstance(column_ref, dict):
        wire["table"] = table
    return wire


def _rebuild_filter_expression(filters: list[Any]) -> list[str] | None:
    aliases: list[str] = []
    for raw in filters:
        if not isinstance(raw, dict):
            continue
        alias = str(raw.get("alias") or raw.get("label") or "").strip()
        if not alias:
            alias = column_leaf(raw.get("column") or raw.get("name") or raw.get("alias"))
        if alias:
            aliases.append(alias)
    if not aliases:
        return None
    if len(aliases) == 1:
        return [aliases[0]]
    joined = aliases[0]
    for alias in aliases[1:]:
        joined = f"{joined} AND {alias}"
    return [joined]


def _inject_filters_into_item(
    item: dict[str, Any],
    filter_specs: list[dict[str, Any]],
    *,
    pool: dict[Any, Any] | None = None,
) -> None:
    """Ensure source chart data_model.filters includes each dashboard slicer column."""
    if not filter_specs:
        return
    data_model = dict(_item_data_model(item))
    existing = [
        dict(raw) if isinstance(raw, dict) else raw
        for raw in (data_model.get("filters") or [])
    ]
    seen: set[tuple[str, str]] = set()
    for raw in existing:
        key = _filter_match_key(raw)
        if key:
            seen.add(key)
    changed = False
    for spec in filter_specs:
        key = _filter_match_key(spec)
        spec_alias = str(spec.get("alias") or spec.get("label") or "").strip()
        if not key or key in seen:
            if key and spec_alias:
                for raw in existing:
                    if isinstance(raw, dict) and _filter_match_key(raw) == key:
                        if raw.get("alias") != spec_alias or raw.get("label") != spec_alias:
                            raw["alias"] = spec_alias
                            raw["label"] = spec_alias
                            changed = True
            continue
        existing.append(_wire_slicer_filter(spec, data_model, index=len(existing), pool=pool))
        seen.add(key)
        changed = True
    if not existing:
        return
    if (
        not changed
        and data_model.get("filters")
        and data_model.get("filterExpression")
        and data_model.get("customFilterExpression")
    ):
        return
    for idx, raw in enumerate(existing):
        if isinstance(raw, dict):
            raw["id"] = idx
    data_model["filters"] = existing
    expr = _rebuild_filter_expression(existing)
    if expr is not None:
        data_model["filterExpression"] = expr
    tokens = " AND ".join(f"${{{idx}}}" for idx in range(len(existing)))
    if tokens:
        data_model["customFilterExpression"] = f" {tokens} "
    item["data_model"] = data_model
    report = item.get("report_model") if isinstance(item.get("report_model"), dict) else None
    if report is not None:
        item["report_model"] = {**report, "data_model": data_model}


def _sync_source_filters(
    items_by_id: dict[str, dict[str, Any]],
    filter_rows: list[dict[str, Any]],
) -> None:
    """Write emitted instant.filter columns onto each source item's data_model."""
    pool = _build_column_pool(items_by_id, filter_rows)
    by_source: dict[str, list[dict[str, Any]]] = {}
    for row in filter_rows:
        source_id = str(row.get("sourceItemId") or "").strip()
        if not source_id or source_id not in items_by_id:
            continue
        by_source.setdefault(source_id, []).append(row)
    for source_id, specs in by_source.items():
        _inject_filters_into_item(items_by_id[source_id], specs, pool=pool)


def _item_filters(
    items: list[dict[str, Any]], settings: dict[str, Any] | None = None
) -> list[dict[str, Any]]:
    """Dashboard slicers from data_model filters/dimensions, then viz shelves."""
    values = settings or get_layout_settings()
    tile = values["tiles"].get("filter") or {}
    filter_w = int(tile.get("width") or 3)
    filter_h = int(tile.get("height") or 1)
    filters: list[dict[str, Any]] = []
    item_ids = [_item_key(entry) for entry in items if _item_key(entry)]
    seen: set[tuple[str, str]] = set()
    for item in items:
        model = item.get("viz_model") if isinstance(item.get("viz_model"), dict) else {}
        viz_filters = (model.get("data") or {}).get("filters") or []
        if not viz_filters:
            viz_filters = (((item.get("viz") or {}).get("viz_model") or {}).get("data") or {}).get("filters") or []
        data_filters = _item_data_model(item).get("filters") or []
        dim_filters = _data_model_dimension_filters(item)
        row_dims = [{"name": name} for name in _viz_rows(item)]
        # Prefer real filters and dimension columns over measure-like row shelves.
        candidates = list(data_filters) + list(dim_filters) + list(viz_filters) + row_dims
        for raw in candidates:
            if isinstance(raw, str):
                raw = {"name": raw}
            if not isinstance(raw, dict):
                continue
            source = raw.get("column") if raw.get("column") not in (None, "") else raw.get("name")
            if source in (None, ""):
                source = raw.get("alias")
            column = column_leaf(source)
            table = column_table(source, raw.get("table"))
            key = (table.lower(), column.lower())
            if not column or key in seen:
                continue
            seen.add(key)
            col_ref = raw.get("column") if isinstance(raw, dict) and isinstance(raw.get("column"), dict) else None
            label = str(raw.get("label") or raw.get("alias") or "").strip()
            filt_item: dict[str, Any] = {
                "kind": "filter",
                "column": column,
                "table": table,
                "label": label,
                "sourceItemId": _item_key(item) or (item_ids[0] if item_ids else ""),
                "x": 0,
                "y": 0,
                "w": filter_w,
                "h": filter_h,
            }
            if col_ref:
                filt_item["column_ref"] = col_ref
            filters.append(filt_item)
    return filters


def _html_fragment(value: Any) -> str:
    """Narrative tile body. Plain prose becomes a paragraph; markup is kept."""
    text = str(value or "").strip()
    if not text:
        return ""
    if _HTML_TAG_RE.search(text):
        cleaned = _UNSAFE_BLOCK_RE.sub("", text)
        cleaned = _UNSAFE_TAG_RE.sub("", cleaned)
        cleaned = _ON_ATTR_RE.sub("", cleaned)
        return cleaned[:4000]
    return f"<p>{html.escape(text)}</p>"[:4000]


def _title_from_item(item: dict[str, Any] | None, *, kind: str, raw: dict[str, Any]) -> str:
    source = item or {}
    model = source.get("viz_model") if isinstance(source.get("viz_model"), dict) else {}
    props = model.get("properties") if isinstance(model.get("properties"), dict) else {}
    viz = source.get("viz") if isinstance(source.get("viz"), dict) else {}
    if kind == "filter":
        return filter_title(raw)
    if kind in {"summary", "text"}:
        return str(raw.get("title") or "Summary")
    if kind in {"svg", "image", "separator"}:
        return str(raw.get("title") or "")
    if kind == "kpi":
        return str(raw.get("title") or "Key metric")
    return str(
        raw.get("title")
        or props.get("title")
        or viz.get("vf_title")
        or source.get("user_query")
        or viz.get("chart_name")
        or "Chart"
    )


def _dashboard_model(
    raw: dict[str, Any],
    *,
    kind: str,
    item: dict[str, Any] | None = None,
) -> dict[str, Any]:
    body = str(raw.get("html") or raw.get("text") or raw.get("svg") or "")[:4000]
    if kind in {"summary", "text"}:
        body = _html_fragment(body)
    title = _title_from_item(item, kind=kind, raw=raw)
    export = None
    column = None
    table = None
    source_item_id = None
    default_values = None
    label = None
    alias = None
    if kind == "viz":
        export = bool(raw.get("export", True))
    if kind == "filter":
        source = raw.get("column") if raw.get("column") not in (None, "") else raw.get("name")
        column = column_leaf(source)
        table = column_table(source, raw.get("table"))
        source_item_id = str(raw.get("sourceItemId") or "")
        default_values = _default_values(raw)
        alias = str(raw.get("alias") or raw.get("label") or "").strip()
        label = str(raw.get("label") or raw.get("alias") or alias).strip()
    return DashboardModel(
        Kind.wire(kind),
        title=title,
        label=label or "",
        alias=alias or "",
        layout=Layout(raw.get("x"), raw.get("y"), raw.get("w"), raw.get("h")),
        css=str(raw.get("css") or "")[:4000],
        js=str(raw.get("js") or "")[:4000],
        html=body,
        export=export,
        column=column,
        table=table,
        source_item_id=source_item_id,
        default_values=default_values,
    ).to_dict()


def _summary_insight(source: dict[str, Any]) -> dict[str, str]:
    summary = source.get("summary")
    if isinstance(summary, dict):
        insight = str(summary.get("insight") or summary.get("text") or "")
    else:
        insight = str(summary or "")
    return {"insight": insight}


def _tile_size(
    settings: dict[str, Any], kind: str, fallback_w: int = 2, fallback_h: int = 2
) -> tuple[int, int]:
    tile = (settings.get("tiles") or {}).get(kind) or {}
    return (
        max(1, int(tile.get("width") or fallback_w)),
        max(1, int(tile.get("max_height") or tile.get("height") or fallback_h)),
    )


# A filter is 2 grid columns wide; labels longer than this get 3 columns.
FILTER_LONG_TEXT_LENGTH = 12


def _filter_width_for_spec(spec: dict[str, Any], settings: dict[str, Any]) -> int:
    """Filter width: base 2 units, 3 units when the display text is long."""
    columns = int(settings["grid"]["columns"])
    base_w, _ = _tile_size(settings, "filter", 2, 1)
    base_w = min(base_w, 2) if columns >= 24 else base_w
    text = filter_title(spec if isinstance(spec, dict) else {})
    width = base_w + (1 if len(text) > FILTER_LONG_TEXT_LENGTH else 0)
    return max(1, min(columns, width))


def _filter_row_from_spec(
    spec: dict[str, Any],
    settings: dict[str, Any],
    *,
    used_ids: set[str],
    x: int,
    y: int,
    w: int,
    h: int,
) -> dict[str, Any]:
    aid = new_component_id(used_ids)
    source = spec.get("column") if spec.get("column") not in (None, "") else spec.get("name")
    column = column_leaf(source)
    table = column_table(source, spec.get("table"))
    label = str(spec.get("label") or spec.get("alias") or "").strip()
    alias = str(spec.get("alias") or spec.get("label") or "").strip()
    row: dict[str, Any] = {
        "kind": "filter",
        "component_id": aid,
        "title": filter_title(spec),
        "label": label,
        "alias": alias,
        "header_title": str(spec.get("header_title") or filter_title(spec)),
        "x": x,
        "y": y,
        "w": w,
        "h": h,
        "css": "",
        "js": "",
        "html": "",
        "column": column,
        "table": table,
        "sourceItemId": str(spec.get("sourceItemId") or ""),
        "default_values": _default_values(spec),
        "export": True,
    }
    raw_col = spec.get("column")
    col_ref = (
        spec.get("column_ref")
        if isinstance(spec.get("column_ref"), dict)
        else (raw_col if isinstance(raw_col, dict) else None)
    )
    if col_ref:
        row["column_ref"] = col_ref
    return row


def _build_filter_group(
    widget_rects: list[dict[str, Any]],
    filter_specs: list[dict[str, Any]],
    settings: dict[str, Any],
    choice: dict[str, str],
    *,
    content_top: int,
    floating_filter: bool,
    used_ids: set[str],
) -> tuple[dict[str, Any] | None, dict[str, Any] | None]:
    """Compose the filter + apply-reset block as one reserved widget."""
    group_rules = settings["filterGroup"]
    specs = [row for row in filter_specs if isinstance(row, dict)][: int(group_rules["maxFilters"])]
    if not specs:
        return None, None

    columns = int(settings["grid"]["columns"])
    gap = int(group_rules["gap"])
    filter_w, filter_h = _tile_size(settings, "filter", 2, 1)
    apply_w, apply_h = _tile_size(settings, "apply_reset", 2, 1)
    spec_widths = [_filter_width_for_spec(spec, settings) for spec in specs]
    orientation = choice["orientation"]
    position = choice["position"]
    group_id = f"filter-group-{new_component_id(used_ids)}"

    if orientation == "horizontal":
        content_width = sum(spec_widths) + max(0, len(specs) - 1) * gap
        if floating_filter:
            content_width += gap + apply_w
        group_w = min(columns, max(1, content_width))
        group_h = max(filter_h, apply_h if floating_filter else filter_h)
        if position == "bottom":
            # Resolve the chart/KPI band first so the group sits below the
            # real bottom.
            chart_bottom = max(
                (
                    int(row.get("y") or 0) + int(row.get("h") or 0)
                    for row in widget_rects
                    if str(row.get("kind") or "") not in {"summary", "text"}
                ),
                default=content_top,
            )
            group_y = max(content_top, chart_bottom + gap)
        else:
            group_y = content_top
        group_x = 0
    else:
        group_w = max(filter_w, apply_w if floating_filter else filter_w)
        content_height = len(specs) * filter_h + max(0, len(specs) - 1) * gap
        if floating_filter:
            content_height += gap + apply_h
        group_h = max(filter_h, content_height)
        group_x = 0 if position == "left" else max(0, columns - group_w)
        group_y = content_top

    filter_ids: list[str] = []
    if orientation == "horizontal":
        cursor_x = group_x
        for spec, spec_w in zip(specs, spec_widths):
            row = _filter_row_from_spec(
                spec,
                settings,
                used_ids=used_ids,
                x=cursor_x,
                y=group_y,
                w=spec_w,
                h=filter_h,
            )
            filter_ids.append(str(row["component_id"]))
            widget_rects.append(row)
            cursor_x += spec_w + gap
        apply_entry = None
        if floating_filter:
            apply_x = min(max(0, cursor_x), max(0, columns - apply_w))
            apply_entry = {
                "component_id": f"item-{new_component_id(used_ids)}",
                "x": apply_x,
                "y": group_y,
                "w": apply_w,
                "h": apply_h,
            }
    else:
        cursor_y = group_y
        for spec, spec_w in zip(specs, spec_widths):
            row = _filter_row_from_spec(
                spec,
                settings,
                used_ids=used_ids,
                x=group_x,
                y=cursor_y,
                w=spec_w,
                h=filter_h,
            )
            filter_ids.append(str(row["component_id"]))
            widget_rects.append(row)
            cursor_y += filter_h + gap
        apply_entry = None
        if floating_filter:
            apply_entry = {
                "component_id": f"item-{new_component_id(used_ids)}",
                "x": group_x + max(0, group_w - apply_w),
                "y": cursor_y,
                "w": apply_w,
                "h": apply_h,
            }

    meta = {
        "id": group_id,
        "orientation": orientation,
        "position": position,
        "x": group_x,
        "y": group_y,
        "w": group_w,
        "h": group_h,
        "gap": gap,
        "filterIds": filter_ids,
        "applyId": str((apply_entry or {}).get("component_id") or ""),
    }
    return apply_entry, meta


def _content_top(widget_rects: list[dict[str, Any]]) -> int:
    """Return the bottom of the last story banner without moving any tile."""
    bottoms = [
        int(row.get("y") or 0) + int(row.get("h") or 0)
        for row in widget_rects
        if str(row.get("kind") or "") in {"summary", "text"}
    ]
    return max(bottoms) if bottoms else 0


def _compose_llm_filter_group(
    widget_rects: list[dict[str, Any]],
    llm_filters: list[dict[str, Any]],
    filter_specs: list[dict[str, Any]],
    llm_apply: list[dict[str, Any]],
    settings: dict[str, Any],
    choice: dict[str, str],
    *,
    used_ids: set[str],
    floating_filter: bool = True,
) -> tuple[dict[str, Any] | None, dict[str, Any] | None]:
    """Build filter/apply tiles with server-assigned, packed coordinates.

    The LLM proposes the filters and their order, but the server owns the
    rectangles: filters are repacked flush left-to-right (gap 0) at the
    configured tile size starting at the row's origin, so no horizontal
    space is wasted between slicers. Any selected filter the LLM omitted
    is appended flush after the last filter so no slicer is dropped.
    """
    columns = int(settings["grid"]["columns"])
    gap = int(settings["filterGroup"].get("gap") or 0)
    filter_w, filter_h = _tile_size(settings, "filter", 3, 1)
    apply_w, _apply_h = _tile_size(settings, "apply_reset", 2, 1)

    def _rect(raw: dict[str, Any]) -> tuple[int, int]:
        return (
            int(raw.get("x") or 0),
            int(raw.get("y") or 0),
        )

    origins = [_rect(raw) for raw in list(llm_filters) + list(llm_apply)]
    cursor_x = 0
    cursor_y = min((y for _x, y in origins), default=0)

    def _next_slot(w: int) -> tuple[int, int]:
        nonlocal cursor_x, cursor_y
        if cursor_x + w > columns and cursor_x > 0:
            cursor_x = 0
            cursor_y += filter_h + gap
        slot = (cursor_x, cursor_y)
        cursor_x += w + gap
        return slot

    rows: list[dict[str, Any]] = []
    seen: set[tuple[str, str]] = set()
    ordered_filters = sorted(
        enumerate(llm_filters),
        key=lambda pair: (int(pair[1].get("x") or 0), int(pair[1].get("y") or 0), pair[0]),
    )
    for _index, raw in ordered_filters:
        source = raw.get("column") if raw.get("column") not in (None, "") else raw.get("name")
        key = _filter_match_key(source, table=str(raw.get("table") or ""))
        if key is not None:
            if key in seen:
                continue
            seen.add(key)
        w = _filter_width_for_spec(raw, settings)
        x, y = _next_slot(w)
        rows.append(
            _filter_row_from_spec(raw, settings, used_ids=used_ids, x=x, y=y, w=w, h=filter_h)
        )

    for spec in filter_specs:
        source = spec.get("column") if spec.get("column") not in (None, "") else spec.get("name")
        key = _filter_match_key(source, table=str(spec.get("table") or ""))
        if key is not None:
            if key in seen:
                continue
            seen.add(key)
        w = _filter_width_for_spec(spec, settings)
        x, y = _next_slot(w)
        rows.append(
            _filter_row_from_spec(
                spec, settings, used_ids=used_ids, x=x, y=y, w=w, h=filter_h
            )
        )

    apply_entry = None
    if floating_filter:
        if rows:
            ax, ay = _next_slot(apply_w)
        else:
            ax, ay = 0, cursor_y
        apply_entry = {
            "component_id": f"item-{new_component_id(used_ids)}",
            "x": ax,
            "y": ay,
            "w": apply_w,
            "h": filter_h,
        }

    widget_rects.extend(rows)
    if not rows:
        return apply_entry, None

    rects = list(rows) + ([apply_entry] if apply_entry else [])
    group_x = min(int(row["x"]) for row in rects)
    group_y = min(int(row["y"]) for row in rects)
    group_w = max(int(row["x"]) + int(row["w"]) for row in rects) - group_x
    group_h = max(int(row["y"]) + int(row["h"]) for row in rects) - group_y
    meta = {
        "id": f"filter-group-{new_component_id(used_ids)}",
        "orientation": "horizontal",
        "position": choice["position"],
        "x": group_x,
        "y": group_y,
        "w": group_w,
        "h": group_h,
        "gap": 0,
        "filterIds": [str(row["component_id"]) for row in rows],
        "applyId": str((apply_entry or {}).get("component_id") or ""),
    }
    return apply_entry, meta


def _output_item(base: dict[str, Any] | None, *, component_id: str, dashboard_model: dict[str, Any]) -> dict[str, Any]:
    source = dict(base or {})
    model_dict = dict(dashboard_model or {})
    kind = Kind.wire(str(model_dict.get("kind") or Kind.INSTANT))
    item = {
        "component_id": component_id,
        "itemId": component_id,
        **model_dict,
    }
    if kind == Kind.INSTANT:
        viz_model = source.get("viz_model")
        if not isinstance(viz_model, dict):
            nested = source.get("viz") if isinstance(source.get("viz"), dict) else {}
            viz_model = nested.get("viz_model") if isinstance(nested.get("viz_model"), dict) else None
        report = source.get("report_model") if isinstance(source.get("report_model"), dict) else {}
        data_model = source.get("data_model")
        if data_model is None and isinstance(report.get("data_model"), dict):
            data_model = report.get("data_model")
        if not isinstance(viz_model, dict) and isinstance(report.get("viz_model"), dict):
            viz_model = report.get("viz_model")
        item["report_model"] = {
            "data_model": data_model,
            "viz_model": viz_model,
        }
        seq = str(source.get("chat_sequence_id") or source.get("id") or "")
        item["id"] = source.get("id") or source.get("chat_sequence_id")
        item["chat_sequence_id"] = seq
        item["itemId"] = seq or component_id
        item["user_query"] = source.get("user_query")
        item["summary"] = _summary_insight(source)
    return item


def _extra_size(kind: str, settings: dict[str, Any]) -> tuple[int, int]:
    columns = int(settings["grid"]["columns"])
    if kind == "kpi":
        return _kpi_desired_size(settings)
    if kind == "filter":
        return _tile_size(settings, "filter", 3, 1)
    if kind in {"summary", "text"}:
        return columns, _tile_size(settings, "summary", columns, 1)[1]
    if kind in {"svg", "image", "separator"}:
        return columns, _tile_size(settings, "svg", columns, 1)[1]
    return _tile_size(settings, "viz", 6, 4)


def _push_extra(
    widget_rects: list[dict[str, Any]],
    used_ids: set[str],
    *,
    settings: dict[str, Any],
    kind: str,
    **fields: Any,
) -> None:
    # Extras never keep LLM-chosen names; always assign a random id.
    aid = new_component_id(used_ids)
    default_w, default_h = _extra_size(kind, settings)
    columns = int(settings["grid"]["columns"])
    x, y, w, h = _widget_size(
        fields,
        default_w=default_w,
        default_h=default_h,
    )
    widget_rects.append(
        {
            "kind": kind,
            "component_id": aid,
            "title": str(fields.get("title") or ""),
            "label": str(fields.get("label") or fields.get("alias") or ""),
            "alias": str(fields.get("alias") or fields.get("label") or ""),
            "header_title": str(fields.get("header_title") or fields.get("title") or ""),
            "x": x,
            "y": y,
            "w": w,
            "h": h,
            "css": str(fields.get("css") or "")[:4000],
            "js": str(fields.get("js") or "")[:4000],
            "html": str(fields.get("html") or fields.get("text") or fields.get("svg") or "")[:4000],
            "column": str(fields.get("column") or ""),
            "table": str(fields.get("table") or ""),
            "sourceItemId": str(fields.get("sourceItemId") or ""),
            "default_values": _default_values(fields),
            "export": bool(fields.get("export", True)),
        }
    )


def _ensure_required_extras(
    widget_rects: list[dict[str, Any]],
    items: list[dict[str, Any]],
    *,
    used_ids: set[str],
    settings: dict[str, Any],
    include_summary: bool = True,
) -> None:
    present = {str(row.get("kind") or "") for row in widget_rects}
    columns = int(settings["grid"]["columns"])
    summary_h = _tile_size(settings, "summary", columns, 1)[1] if include_summary else 0
    summary_long_h = (
        _tile_size(settings, "summary_long", columns, summary_h + 1)[1]
        if include_summary
        else 0
    )
    if include_summary and "summary" not in present and "text" not in present:
        text = " ".join(str(item.get("summary") or "").strip() for item in items).strip()
        if not text:
            queries = [str(item.get("user_query") or "").strip() for item in items]
            text = next((query for query in queries if query), "Key insights")
        _push_extra(
            widget_rects,
            used_ids,
            settings=settings,
            kind="summary",
            title="Summary",
            html=text[:400],
            x=0,
            y=0,
            w=columns,
            h=summary_long_h if len(text) > 140 else summary_h,
        )
    if "kpi" not in present:
        has_kpi_viz = any(_is_kpi(item) for item in items)
        if not has_kpi_viz:
            measures: list[str] = []
            for item in items:
                for name in _viz_measures(item):
                    if name not in measures:
                        measures.append(name)
            if not measures:
                measures = ["Key metric"]
            kpi_w, kpi_h = _tile_size(settings, "kpi", 3, 2)
            kpi_y = summary_h
            kpi_x = 0
            for name in measures[:4]:
                _push_extra(
                    widget_rects,
                    used_ids,
                    settings=settings,
                    kind="kpi",
                    title=name,
                    html=name,
                    x=kpi_x,
                    y=kpi_y,
                    w=kpi_w,
                    h=kpi_h,
                )
                kpi_x += kpi_w
                if kpi_x >= columns:
                    kpi_x = 0
                    kpi_y += kpi_h
    if not present.intersection({"svg", "image", "separator"}):
        svg_w, svg_h = _tile_size(settings, "svg", columns, 1)
        svg_y = summary_h
        _push_extra(
            widget_rects,
            used_ids,
            settings=settings,
            kind="svg",
            title="",
            html=_FALLBACK_SVG,
            x=0,
            y=svg_y,
            w=svg_w,
            h=svg_h,
        )


def _apply_think_mode_structure(widget_rects: list[dict[str, Any]]) -> None:
    """Enforce the think-mode level structure without reflowing tiles.

    The filter row is level 0. When KPI tiles exist the KPI row is level 1
    (y = filter bottom) and every other row starts at or below the KPI
    band bottom; without KPIs other rows start at the filter bottom.
    Rows already at or below their required row are left in place.
    """
    filter_bottom = 0
    for row in widget_rects:
        if str(row.get("kind") or "") in {"filter", "apply_reset"}:
            filter_bottom = max(
                filter_bottom,
                int(row.get("y") or 0) + int(row.get("h") or 0),
            )
    kpi_rows = [row for row in widget_rects if str(row.get("kind") or "") == "kpi"]
    if kpi_rows:
        kpi_y = max(filter_bottom, 0)
        settings = get_layout_settings()
        kpi_h = _kpi_desired_size(settings)[1]
        bottom = kpi_y + kpi_h
    else:
        kpi_y = None
        bottom = max(filter_bottom, 0)
    for row in widget_rects:
        kind = str(row.get("kind") or "")
        if kind in {"filter", "apply_reset", "summary", "text"}:
            continue
        if kind == "kpi":
            row["y"] = kpi_y
            if kpi_y + int(row.get("h") or 0) > bottom:
                bottom = kpi_y + int(row.get("h") or 0)
            continue
        y = max(int(row.get("y") or 0), bottom)
        row["y"] = y
        row_bottom = y + int(row.get("h") or 0)
        if row_bottom > bottom:
            bottom = row_bottom


def _normalize_kpi_sizes(
    widget_rects: list[dict[str, Any]],
    items_by_id: dict[str, Any],
    settings: dict[str, Any],
) -> None:
    """Resize KPI tiles to the desired size and anchor them below the filters.

    KPI tiles (kind=kpi extras and viz items detected as KPI cards) are
    snapped into one parallel row starting at x=0 — the first KPI at the
    left edge, each consecutive KPI placed directly beside the previous
    one (wrapping to the next row only when the row is full) — immediately
    below the filter row (top section), at the desired KPI size so they
    never render at chart size. Widgets starting in the KPI band are moved
    below it so no dead space is left under the KPIs and KPIs are never
    covered by charts; with no KPI tiles, nothing moves. Empty-row band
    packing afterwards closes any gaps left behind.
    """
    columns = int(settings["grid"]["columns"])
    kpi_w, kpi_h = _kpi_desired_size(settings)

    def _is_real_kpi_row(row: dict[str, Any]) -> bool:
        kind = str(row.get("kind") or "")
        return kind == "viz" and _is_kpi(
            items_by_id.get(str(row.get("component_id") or "")) or {}
        )

    def _is_kpi_row(row: dict[str, Any]) -> bool:
        return str(row.get("kind") or "") == "kpi" or _is_real_kpi_row(row)

    for row in widget_rects:
        if _is_kpi_row(row):
            row["h"] = kpi_h

    # KPIs always sit in the top section, immediately below the filter
    # row (or the summary banner when there are no filters), laid out in
    # one parallel row starting at x=0. Their widths split the full grid
    # width evenly (columns / number of KPIs) so the row has no gaps.
    # LLM-invented placeholder `kind=kpi` extras must not consume slots in
    # that row: they are dropped later, which would leave the real KPIs
    # shifted to the right. Only real KPI viz tiles are distributed; the
    # placeholders are used only when the dashboard has no real KPI tiles.
    real_kpi_rows = [row for row in widget_rects if _is_real_kpi_row(row)]
    placeholder_kpi_rows = [
        row for row in widget_rects if str(row.get("kind") or "") == "kpi"
    ]
    kpi_rows = real_kpi_rows or placeholder_kpi_rows
    if kpi_rows:
        def _bottom_of(rows: list[dict[str, Any]]) -> int:
            return max(
                (int(row.get("y") or 0) + int(row.get("h") or 0) for row in rows),
                default=0,
            )

        filter_rows = [
            row for row in widget_rects if str(row.get("kind") or "") == "filter"
        ]
        summary_rows = [
            row
            for row in widget_rects
            if str(row.get("kind") or "") in {"summary", "text"}
        ]
        anchor_y = _bottom_of(filter_rows) if filter_rows else _bottom_of(summary_rows)
        ordered_kpis = sorted(
            kpi_rows, key=lambda r: (int(r.get("y") or 0), int(r.get("x") or 0))
        )
        count = len(ordered_kpis)
        base_w = max(1, columns // count)
        remainder = max(0, columns - base_w * count) if base_w * count <= columns else 0
        cursor_x = 0
        cursor_y = anchor_y
        for index, row in enumerate(ordered_kpis):
            width = base_w + (1 if index < remainder else 0)
            if cursor_x + width > columns and cursor_x > 0:
                cursor_x = 0
                cursor_y += kpi_h
            row["w"] = width
            row["h"] = kpi_h
            row["x"] = cursor_x
            row["y"] = cursor_y
            cursor_x += width

    placed_ids = {id(row) for row in kpi_rows}
    kpi_bounds = sorted(
        (
            int(row.get("y") or 0),
            int(row.get("y") or 0) + int(row.get("h") or 0),
        )
        for row in kpi_rows
    )
    for row in widget_rects:
        kind = str(row.get("kind") or "")
        if kind in {"filter", "summary", "text", "kpi"} or id(row) in placed_ids:
            continue
        for kpi_y, kpi_bottom in kpi_bounds:
            y = int(row.get("y") or 0)
            if kpi_y <= y < kpi_bottom:
                row["y"] = kpi_bottom



def _layout_viz_columns(
    widget_rects: list[dict[str, Any]],
    items_by_id: dict[str, Any],
    settings: dict[str, Any],
) -> None:
    """Lay out chart (viz) tiles in a space-filling multi-column grid.

    Every chart class — L1 charts, L2 trend charts (Line / Area), and
    detail tiles (Table / Grid Table) — shares the full grid width evenly
    within its class (columns / number of items in the class), like the
    KPI row, so each class forms complete rows with no trailing space.
    KPI tiles, filters, and summary/decorations are untouched.
    """
    columns = int(settings["grid"]["columns"])
    l1_w = max(1, columns // 4)
    l2_w = max(1, columns // 2)

    def _chart_names(item: dict[str, Any]) -> set[str]:
        viz = item.get("viz") if isinstance(item.get("viz"), dict) else {}
        model = item.get("viz_model") if isinstance(item.get("viz_model"), dict) else (
            viz.get("viz_model") if isinstance(viz.get("viz_model"), dict) else {}
        )
        chart = model.get("chart") if isinstance(model.get("chart"), dict) else {}
        return {
            str(viz.get("chart_name") or "").strip().lower(),
            str(chart.get("mark") or "").strip().lower(),
            str(chart.get("viz") or "").strip().lower(),
        }

    def _is_chart_row(row: dict[str, Any]) -> bool:
        if str(row.get("kind") or "") != "viz":
            return False
        item = items_by_id.get(str(row.get("component_id") or "")) or {}
        return not _is_kpi(item)

    def _is_table_row(row: dict[str, Any]) -> bool:
        item = items_by_id.get(str(row.get("component_id") or "")) or {}
        return any(
            name in {"table", "grid_table", "grid table", "crosstab"}
            for name in _chart_names(item)
        )

    def _is_l2_row(row: dict[str, Any]) -> bool:
        item = items_by_id.get(str(row.get("component_id") or "")) or {}
        return any(
            name in {"line", "area", "trend"} for name in _chart_names(item)
        )

    chart_rows = [row for row in widget_rects if _is_chart_row(row)]
    if not chart_rows:
        return
    chart_rows.sort(key=lambda r: (int(r.get("y") or 0), int(r.get("x") or 0)))

    def _row_class(row: dict[str, Any]) -> str:
        if _is_table_row(row):
            return "table"
        if _is_l2_row(row):
            return "l2"
        return "l1"

    # Every chart class (L1 charts, L2 trends, tables/grid-tables) shares the
    # full grid width evenly: w = columns / number of items in that class,
    # with any remainder distributed across the first items — same as the
    # KPI row.
    class_members: dict[str, list[dict[str, Any]]] = {}
    for row in chart_rows:
        class_members.setdefault(_row_class(row), []).append(row)
    widths_by_id: dict[int, int] = {}
    for members in class_members.values():
        count = len(members)
        base = max(1, columns // count)
        remainder = (
            max(0, columns - base * count)
            if base * count <= columns
            else 0
        )
        for index, row in enumerate(members):
            widths_by_id[id(row)] = base + (1 if index < remainder else 0)

    # Group tiles into rows by class, in reading order.
    rows: list[list[tuple[dict[str, Any], int]]] = []
    current: list[tuple[dict[str, Any], int]] = []
    used = 0
    current_class = ""
    for row in chart_rows:
        row_class = _row_class(row)
        desired = widths_by_id.get(id(row), l1_w)
        class_changed = bool(current) and row_class != current_class
        if current and (used + desired > columns or class_changed):
            rows.append(current)
            current = []
            used = 0
        current.append((row, desired))
        used += desired
        current_class = row_class
    if current:
        rows.append(current)

    cursor_y = int(chart_rows[0].get("y") or 0)
    for entries in rows:
        # Stretch any under-filled row across the full grid width so no
        # trailing columns are left empty.
        widths = [w for _row, w in entries]
        extra = max(0, columns - sum(widths))
        if extra and entries:
            share, remainder = divmod(extra, len(entries))
            widths = [
                w + share + (1 if index < remainder else 0)
                for index, w in enumerate(widths)
            ]
        cursor_x = 0
        row_height = 1
        for (row, _desired), width in zip(entries, widths):
            row["x"] = cursor_x
            row["w"] = width
            row["y"] = cursor_y
            cursor_x += width
            row_height = max(row_height, max(1, int(row.get("h") or 0)))
        cursor_y += row_height


def _pack_widget_rects(widget_rects: list[dict[str, Any]]) -> None:
    """Remove vertical gaps by packing row bands end to end from y=0.

    Tiles are grouped into bands by overlapping y ranges (side-by-side
    tiles and intentionally overlapping floating tiles stay in one band
    with their relative offsets preserved). Bands are then stacked with
    no empty rows between them, so every widget starts immediately below
    the previous row regardless of the gaps the LLM left.
    """

    def _num(row: dict[str, Any], key: str) -> int:
        return int(row.get(key) or 0)

    if not widget_rects:
        return
    ordered = sorted(widget_rects, key=lambda row: (_num(row, "y"), _num(row, "x")))
    bands: list[list[Any]] = []  # [min_y, bottom, [(row, offset), ...]]
    for row in ordered:
        y = _num(row, "y")
        bottom = y + max(1, _num(row, "h"))
        if bands and y < bands[-1][1]:
            bands[-1][1] = max(bands[-1][1], bottom)
            bands[-1][2].append((row, y - bands[-1][0]))
        else:
            bands.append([y, bottom, [(row, 0)]])

    cursor_y = 0
    for min_y, bottom, rows in bands:
        for row, offset in rows:
            row["y"] = cursor_y + offset
        cursor_y += bottom - min_y


def _position_unpositioned(
    widget_rects: list[dict[str, Any]],
    unpositioned: list[dict[str, Any]],
) -> None:
    """Default the rectangles of tiles that were emitted without x/y.

    The tiles keep their default width/height; only their position is
    defaulted, starting below the bottom of the positioned tiles.
    """
    if not unpositioned:
        return
    unpositioned_ids = {id(row) for row in unpositioned}
    floor = max(
        (
            int(row.get("y") or 0) + int(row.get("h") or 0)
            for row in widget_rects
            if id(row) not in unpositioned_ids
        ),
        default=0,
    )
    y = floor
    for row in unpositioned:
        row["x"] = 0
        row["y"] = y
        y += int(row.get("h") or 0)


def default_layout(
    items: list[dict[str, Any]], density: str | None = None
) -> dict[str, Any]:
    """Fallback composition when the LLM is skipped or returns an empty layout."""
    settings = get_layout_settings(density)
    columns = int(settings["grid"]["columns"])
    viz_w, viz_h = _tile_size(settings, "viz", 6, 4)
    kpi_w, kpi_h = _tile_size(settings, "kpi", 3, 2)
    x = 0
    y = 0
    widgets: list[dict[str, Any]] = []
    for item in items:
        aid = _item_key(item)
        if not aid:
            continue
        kpi = _is_kpi(item)
        w = kpi_w if kpi else viz_w
        h = kpi_h if kpi else viz_h
        if x + w > columns:
            x = 0
            y += h
        widgets.append(
            {
                "kind": "viz",
                "component_id": aid,
                "x": x,
                "y": y,
                "w": w,
                "h": h,
            }
        )
        x += w
        if x >= columns:
            x = 0
            y += h

    return {
        "dashboard_config": _dashboard_config({}),
        "widgets": widgets,
    }


def apply_decision(
    items: list[dict[str, Any]],
    decision: dict[str, Any] | None,
) -> dict[str, Any]:
    """Merge LLM widgets onto chat items, clamp overlaps, emit dashboard_model items.

    The LLM composes the layout in the default (compact) density. The server
    scales it when another density was requested, composes the filter-group
    block, and emits the final grid contract the client applies verbatim.
    """
    payload = decision if isinstance(decision, dict) else {}
    include_summary = bool(payload.get("include_summary", True))
    compose_settings = get_layout_settings()
    raw_config = payload.get("dashboard_config") if isinstance(payload.get("dashboard_config"), dict) else {}
    requested_density = raw_config.get("density")
    if isinstance(requested_density, dict):
        requested_density = requested_density.get("id") or requested_density.get("name")
    requested_density = str(requested_density or payload.get("density") or "").strip()
    target_settings = get_layout_settings(requested_density or None)
    compose_density = str(compose_settings["id"])
    target_density = str(target_settings["id"])
    compose_columns = int(compose_settings["grid"]["columns"])

    fallback = default_layout(items, density=compose_density)
    by_aid = {_item_key(item): item for item in items if _item_key(item)}
    known = set(by_aid)
    used_ids = set(known)

    dashboard_config = _dashboard_config(payload)
    parameters = _dashboard_parameters(payload, config=dashboard_config)
    dashboard_config = {**dashboard_config, "parameters": parameters}

    raw_widgets = [row for row in (payload.get("widgets") or []) if isinstance(row, dict)]
    if not include_summary:
        raw_widgets = [
            row
            for row in raw_widgets
            if str(row.get("kind") or "").lower() not in {"summary", "text"}
        ]
    if not raw_widgets:
        for row in payload.get("layout") or []:
            if not isinstance(row, dict):
                continue
            raw_widgets.append(
                {
                    "kind": "viz",
                    "component_id": str(row.get("component_id") or row.get("itemId") or ""),
                    "x": row.get("x"),
                    "y": row.get("y"),
                    "w": row.get("w") or row.get("width"),
                    "h": row.get("h") or row.get("height"),
                    "css": row.get("css") or "",
                    "js": row.get("js") or "",
                    "html": row.get("html") or "",
                }
            )
        summary_raw = payload.get("summary") if isinstance(payload.get("summary"), dict) else {}
        summary_text = str(summary_raw.get("text") or summary_raw.get("html") or "").strip()
        if include_summary and summary_text:
            summary_h = _tile_size(compose_settings, "summary", compose_columns, 1)[1]
            summary_long_h = _tile_size(
                compose_settings, "summary_long", compose_columns, summary_h + 1
            )[1]
            raw_widgets.append(
                {
                    "kind": "summary",
                    "text": summary_text,
                    "html": summary_text,
                    "x": 0,
                    "y": 0,
                    "w": compose_columns,
                    "h": summary_long_h if len(summary_text) > 140 else summary_h,
                }
            )
        for decoration in payload.get("decorations") or []:
            if isinstance(decoration, dict):
                raw_widgets.append({**decoration, "kind": decoration.get("kind") or "separator"})
    if not any(str(row.get("kind") or "viz").lower() == "viz" for row in raw_widgets):
        raw_widgets = list(fallback["widgets"]) + raw_widgets

    widget_rects: list[dict[str, Any]] = []
    llm_filters: list[dict[str, Any]] = []
    llm_apply: list[dict[str, Any]] = []
    seen_viz: set[str] = set()
    # Tiles that were emitted without x/y coordinates: the server assigns
    # their default rectangle (below the filter block) instead of keeping
    # the y=0 default.
    unpositioned: list[dict[str, Any]] = []
    for raw in raw_widgets:
        if not isinstance(raw, dict):
            continue
        kind = _normalize_kind(
            raw.get("kind") or "viz",
            aid=str(raw.get("component_id") or raw.get("itemId") or "").strip(),
            known=known,
        )
        aid = str(raw.get("component_id") or raw.get("itemId") or "").strip()
        if not kind:
            continue
        # The LLM owns every rectangle, including filter and apply-reset tiles.
        # Capture their coordinates and compose the block from them below.
        if kind == "filter":
            llm_filters.append(dict(raw))
            continue
        if kind == "apply_reset":
            llm_apply.append(dict(raw))
            continue
        if kind == "viz":
            if aid not in known or aid in seen_viz:
                continue
            seen_viz.add(aid)
            default_w, default_h = (
                _tile_size(compose_settings, "kpi", 3, 2)
                if _is_kpi(by_aid[aid])
                else _tile_size(compose_settings, "viz", 6, 4)
            )
            x, y, w, h = _widget_size(
                raw,
                default_w=default_w,
                default_h=default_h,
            )
            widget_rects.append(
                {
                    "kind": "viz",
                    "component_id": aid,
                    "title": str(raw.get("title") or ""),
                    "header_title": str(raw.get("header_title") or raw.get("title") or ""),
                    "header": raw.get("header") if isinstance(raw.get("header"), dict) else {},
                    "x": x,
                    "y": y,
                    "w": w,
                    "h": h,
                    "css": str(raw.get("css") or "")[:4000],
                    "js": str(raw.get("js") or "")[:4000],
                    "html": str(raw.get("html") or raw.get("svg") or "")[:4000],
                    "export": bool(raw.get("export", True)),
                }
            )
            if raw.get("x") is None and raw.get("y") is None:
                unpositioned.append(widget_rects[-1])
            continue
        if kind not in _EXTRA_KINDS:
            continue
        default_w, default_h = _extra_size(kind, compose_settings)
        # Ignore LLM component_id for extras (summary/kpi/svg); assign randomly.
        aid = new_component_id(used_ids)
        x, y, w, h = _widget_size(
            raw,
            default_w=default_w,
            default_h=default_h,
        )
        raw_col = raw.get("column")
        col_ref = (
            raw.get("column_ref")
            if isinstance(raw.get("column_ref"), dict)
            else (raw_col if isinstance(raw_col, dict) else None)
        )
        extra_row: dict[str, Any] = {
            "kind": kind,
            "component_id": aid,
            "x": x,
            "y": y,
            "w": w,
            "h": h,
            "css": str(raw.get("css") or "")[:4000],
            "js": str(raw.get("js") or "")[:4000],
            "html": str(raw.get("html") or raw.get("text") or raw.get("svg") or "")[:4000],
            "title": str(raw.get("title") or ""),
            "label": str(raw.get("label") or raw.get("alias") or ""),
            "alias": str(raw.get("alias") or raw.get("label") or ""),
            "header_title": str(raw.get("header_title") or raw.get("title") or ""),
            "header": raw.get("header") if isinstance(raw.get("header"), dict) else {},
            "column": column_leaf(raw.get("column") if raw.get("column") not in (None, "") else raw.get("name")),
            "table": column_table(
                raw.get("column") if raw.get("column") not in (None, "") else raw.get("name"),
                raw.get("table"),
            ),
            "sourceItemId": str(raw.get("sourceItemId") or (next(iter(known), ""))),
            "default_values": _default_values(raw),
            "export": bool(raw.get("export", True)),
        }
        if col_ref:
            extra_row["column_ref"] = col_ref
        widget_rects.append(extra_row)
        if raw.get("x") is None and raw.get("y") is None:
            unpositioned.append(extra_row)

    for aid, _item in by_aid.items():
        if aid in seen_viz:
            continue
        match = next((row for row in fallback["widgets"] if row.get("component_id") == aid), None)
        if match:
            appended = {**match, "css": "", "js": "", "html": "", "export": True}
            widget_rects.append(appended)
            unpositioned.append(appended)

    # When the LLM placed filters/apply-reset, its rectangles are authoritative:
    # do not reflow, push overlaps, or reserve an empty KPI band.
    own_all = bool(llm_filters or llm_apply)

    if not own_all:
        # Only the deterministic path adds missing tiles. When the LLM placed
        # filters it also owns the extras; synthesize nothing on its behalf.
        _ensure_required_extras(
            widget_rects,
            items,
            used_ids=used_ids,
            settings=compose_settings,
            include_summary=include_summary,
        )

    if target_density != compose_density:
        widget_rects = scale_rects(widget_rects, compose_settings, target_settings)
        if own_all:
            llm_filters = [
                scale_rect(row, compose_settings, target_settings) for row in llm_filters
            ]
            llm_apply = [
                scale_rect(row, compose_settings, target_settings) for row in llm_apply
            ]

    target_columns = int(target_settings["grid"]["columns"])

    filter_specs = payload.get("filters")
    if not isinstance(filter_specs, list) or not filter_specs:
        filter_specs = llm_filters or _item_filters(items, target_settings)
    filter_specs = [row for row in filter_specs if isinstance(row, dict)]

    group_choice = validate_filter_group(
        payload.get("filterGroup") or payload.get("filter_group"),
        target_settings,
    )
    floating_filter = bool(parameters.get("floatingFilter", True))
    if own_all:
        apply_entry, group_meta = _compose_llm_filter_group(
            widget_rects,
            llm_filters,
            filter_specs,
            llm_apply,
            target_settings,
            group_choice,
            used_ids=used_ids,
            floating_filter=floating_filter,
        )
        clamped = widget_rects
    else:
        content_top = max(
            (
                int(row.get("y") or 0) + int(row.get("h") or 0)
                for row in widget_rects
                if str(row.get("kind") or "") in {"summary", "text"}
            ),
            default=0,
        )
        apply_entry, group_meta = _build_filter_group(
            widget_rects,
            filter_specs,
            target_settings,
            group_choice,
            content_top=content_top,
            floating_filter=floating_filter,
            used_ids=used_ids,
        )
        clamped = widget_rects
    if not own_all and not include_summary:
        # Think mode: enforce the level structure (filter row level 0,
        # KPI row level 1) without reflowing any tile coordinates.
        _apply_think_mode_structure(widget_rects)
    elif unpositioned:
        # Tiles the LLM did not give coordinates for start below the
        # bottom of the positioned tiles; nothing else is moved.
        _position_unpositioned(widget_rects, unpositioned)
    # KPI tiles keep the LLM's position but get the desired KPI size;
    # then deterministic packing stacks row bands end to end from y=0
    # with no empty rows between the filter row and any other widget row.
    _normalize_kpi_sizes(widget_rects, by_aid, target_settings)
    _layout_viz_columns(widget_rects, by_aid, target_settings)
    _pack_widget_rects(widget_rects)
    if apply_entry and group_meta:
        filter_rows = [
            row for row in widget_rects if str(row.get("kind") or "") == "filter"
        ]
        if filter_rows:
            # Apply-reset follows the packed filters on the same row
            # (wrapping only if the row is full).
            apply_w = int(apply_entry.get("w") or 1)
            last = max(filter_rows, key=lambda row: (int(row.get("y") or 0), int(row.get("x") or 0)))
            apply_x = int(last.get("x") or 0) + int(last.get("w") or 0)
            apply_y = int(last.get("y") or 0)
            if apply_x + apply_w > target_columns:
                apply_x = int(filter_rows[0].get("x") or 0)
                apply_y = int(last.get("y") or 0) + int(last.get("h") or 0)
            apply_entry["x"] = apply_x
            apply_entry["y"] = apply_y
        rects = list(filter_rows) + [apply_entry]
        if rects:
            group_meta["x"] = min(int(row.get("x") or 0) for row in rects)
            group_meta["y"] = min(int(row.get("y") or 0) for row in rects)
            group_meta["w"] = (
                max(int(row.get("x") or 0) + int(row.get("w") or 0) for row in rects)
                - group_meta["x"]
            )
            group_meta["h"] = (
                max(int(row.get("y") or 0) + int(row.get("h") or 0) for row in rects)
                - group_meta["y"]
            )
    _sync_source_filters(
        by_aid,
        [row for row in clamped if str(row.get("kind") or "") == "filter"],
    )

    title = str(payload.get("title") or "").strip()
    if not title:
        title = next(
            (str(item.get("user_query") or "").strip() for item in items if str(item.get("user_query") or "").strip()),
            "Dashboard",
        )

    output_items: list[dict[str, Any]] = []
    filters: list[dict[str, Any]] = []
    decorations: list[dict[str, Any]] = []
    summary = {"title": "", "text": "", "x": 0, "y": 0, "w": target_columns, "h": 0}
    group_id = str((group_meta or {}).get("id") or "")

    for row in clamped:
        kind = str(row.get("kind") or "viz")
        aid = str(row.get("component_id") or "")
        model = _dashboard_model(
            row,
            kind=kind,
            item=by_aid.get(aid) if kind == "viz" else None,
        )
        if kind == "viz":
            output_items.append(_output_item(by_aid.get(aid), component_id=aid, dashboard_model=model))
        else:
            output_item = _output_item(None, component_id=aid, dashboard_model=model)
            if kind == "filter" and group_id:
                output_item["groupId"] = group_id
            output_items.append(output_item)
            if kind == "filter":
                default_values = list(model.get("defaultValues") or [])
                filters.append(
                    {
                        "column": row.get("column"),
                        "table": row.get("table"),
                        "sourceItemId": row.get("sourceItemId"),
                        "defaultValues": default_values,
                        "x": row["x"],
                        "y": row["y"],
                        "w": row["w"],
                        "h": row["h"],
                        "component_id": aid,
                        "groupId": group_id,
                    }
                )
            elif kind in {"summary", "text"}:
                summary = {
                    "title": str(row.get("title") or model.get("title") or ""),
                    "text": str(model.get("html") or ""),
                    "x": row["x"],
                    "y": row["y"],
                    "w": row["w"],
                    "h": row["h"],
                }
            else:
                decorations.append(
                    {
                        "kind": kind,
                        "component_id": aid,
                        "x": row["x"],
                        "y": row["y"],
                        "w": row["w"],
                        "h": row["h"],
                        "html": row.get("html") or "",
                        "css": row.get("css") or "",
                        "js": row.get("js") or "",
                    }
                )

    if apply_entry and group_meta:
        output_items.append(
            ApplyResetComponent(
                x=apply_entry["x"],
                y=apply_entry["y"],
                w=apply_entry["w"],
                h=apply_entry["h"],
                item_id=apply_entry["component_id"],
                group_id=group_meta["id"],
            ).to_dict()
        )

    dashboard_config = {
        **dashboard_config,
        "layoutMode": "backend",
        "density": target_settings["id"],
        "grid": target_settings["grid"],
    }
    if group_meta:
        dashboard_config["filterGroup"] = group_meta

    return {
        "title": title,
        "dashboard_config": dashboard_config,
        "items": output_items,
        "summary": summary,
        "sections": [],
        "filters": filters,
        "decorations": decorations,
    }
