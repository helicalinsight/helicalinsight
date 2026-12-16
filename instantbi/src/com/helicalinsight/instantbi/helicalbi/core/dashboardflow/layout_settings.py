"""Dashboard layout density and filter-group rules.

Loaded from ``config/dashboard_layout.yaml``. The YAML mirrors the client
density presets (none / roomy / cozy / compact) and the responsive column
counts per breakpoint. The backend is authoritative: it composes the final
coordinates in the selected density and emits the grid contract that the
client applies verbatim.
"""
from __future__ import annotations

import logging
import os
from functools import lru_cache
from typing import Any

from helicalbi.core.ConfigLoader import ConfigLoader

logger = logging.getLogger(__name__)

_CONFIG_FILE = "dashboard_layout.yaml"

# Kept in sync with dashboard_layout.yaml so the layout still works when the
# file is missing (for example in a stripped deployment).
_DEFAULT_DOCUMENT: dict[str, Any] = {
    "version": 1,
    "default_density": "compact",
    "screen_breakpoints": {
        "lg": 1200,
        "md": 996,
        "sm": 768,
        "xs": 480,
        "xxs": 240,
    },
    "base": {
        "columns": 12,
        "row_height": 100,
        "tiles": {
            "viz": {"width": 6, "height": 4},
            "kpi": {"width": 3, "height": 2},
            "summary": {"width": 12, "height": 1},
            "summary_long": {"width": 12, "height": 2},
            "svg": {"width": 12, "height": 1},
            "filter": {"width": 3, "height": 1, "max_height": 3},
            "apply_reset": {"width": 2, "height": 1, "max_height": 3},
        },
    },
    "filter_group": {
        "max_filters": 4,
        "gap": 0,
        "padding": 0,
        "orientation": "horizontal",
        "default": {"orientation": "horizontal", "position": "top"},
        "allowed": {
            "horizontal": ["top", "bottom"],
        },
    },
    "densities": {
        "none": {
            "name": "None",
            "columns": 12,
            "row_height": 100,
            "horizontal_margin": 10,
            "vertical_margin": 10,
            "aspect_ratio": "12:100",
            "columns_by_breakpoint": {"lg": 12, "md": 12, "sm": 6, "xs": 4, "xxs": 2},
        },
        "roomy": {
            "name": "Roomy",
            "columns": 12,
            "row_height": 20,
            "horizontal_margin": 16,
            "vertical_margin": 16,
            "aspect_ratio": "12:20",
            "columns_by_breakpoint": {"lg": 12, "md": 12, "sm": 6, "xs": 4, "xxs": 2},
        },
        "cozy": {
            "name": "Cozy",
            "columns": 24,
            "row_height": 50,
            "horizontal_margin": 10,
            "vertical_margin": 10,
            "aspect_ratio": "24:50",
            "columns_by_breakpoint": {"lg": 24, "md": 24, "sm": 12, "xs": 8, "xxs": 4},
        },
        "compact": {
            "name": "Compact",
            "columns": 24,
            "row_height": 10,
            "horizontal_margin": 6,
            "vertical_margin": 6,
            "aspect_ratio": "24:10",
            "columns_by_breakpoint": {"lg": 24, "md": 24, "sm": 12, "xs": 8, "xxs": 4},
            "tiles": {
                "viz": {"max_height": 16},
                "kpi": {"max_height": 8},
                "summary": {"max_height": 10},
                "summary_long": {"max_height": 12},
                "svg": {"max_height": 4},
                "filter": {"width": 2, "max_height": 3},
                "apply_reset": {"width": 3, "max_height": 3},
            },
        },
    },
}

_BASE_BREAKPOINT_COLUMNS = {"lg": 12, "md": 12, "sm": 6, "xs": 4, "xxs": 2}


def _plain(value: Any) -> Any:
    """Convert ruamel CommentedMap/Seq into plain dicts/lists."""
    if isinstance(value, dict):
        return {key: _plain(item) for key, item in value.items()}
    if isinstance(value, (list, tuple)):
        return [_plain(item) for item in value]
    return value


def _deep_merge(base: dict[str, Any], override: dict[str, Any]) -> dict[str, Any]:
    result = dict(base)
    for key, value in override.items():
        if isinstance(value, dict) and isinstance(result.get(key), dict):
            result[key] = _deep_merge(result[key], value)
        else:
            result[key] = value
    return result


def _config_mtime() -> float:
    try:
        return os.path.getmtime(ConfigLoader.resolve_path(_CONFIG_FILE))
    except OSError:
        return -1.0


@lru_cache(maxsize=4)
def _load_document_cached(_mtime: float) -> dict[str, Any]:
    try:
        loaded = _plain(ConfigLoader.load_raw_config(_CONFIG_FILE))
    except Exception:
        logger.exception("Failed to load %s; using built-in dashboard layout defaults.", _CONFIG_FILE)
        return _plain(_DEFAULT_DOCUMENT)
    if not isinstance(loaded, dict) or not loaded:
        return _plain(_DEFAULT_DOCUMENT)
    return _deep_merge(_plain(_DEFAULT_DOCUMENT), loaded)


def clear_layout_settings_cache() -> None:
    """Clear the cached YAML document (tests / runtime reloads)."""
    _load_document_cached.cache_clear()


def _document() -> dict[str, Any]:
    return _load_document_cached(_config_mtime())


def default_density() -> str:
    value = str(_document().get("default_density") or "compact").strip().lower()
    densities = _document().get("densities") or {}
    return value if value in densities else "compact"


def list_densities() -> list[str]:
    return sorted((_document().get("densities") or {}).keys())


def _columns_by_breakpoint(columns: int) -> dict[str, int]:
    scale = columns / float(_DEFAULT_DOCUMENT["base"]["columns"])
    return {
        key: max(2, int(round(value * scale)))
        for key, value in _BASE_BREAKPOINT_COLUMNS.items()
    }


def _positive_int(value: Any, fallback: int) -> int:
    try:
        parsed = int(value)
    except (TypeError, ValueError):
        return fallback
    return parsed if parsed > 0 else fallback


def _int_or(value: Any, fallback: int) -> int:
    try:
        return int(value)
    except (TypeError, ValueError):
        return fallback


def _merge_filter_group(
    document: dict[str, Any], density_entry: dict[str, Any]
) -> dict[str, Any]:
    base = _plain(document.get("filter_group") or {})
    override = density_entry.get("filter_group") if isinstance(density_entry.get("filter_group"), dict) else {}
    merged = _deep_merge(base, override)
    default = merged.get("default") if isinstance(merged.get("default"), dict) else {}
    allowed = merged.get("allowed") if isinstance(merged.get("allowed"), dict) else {}
    return {
        "maxFilters": max(1, _positive_int(merged.get("max_filters"), 4)),
        "gap": max(0, _int_or(merged.get("gap"), 0)),
        "padding": max(0, _int_or(merged.get("padding"), 0)),
        "default": {
            "orientation": str(default.get("orientation") or "horizontal").strip().lower(),
            "position": str(default.get("position") or "top").strip().lower(),
        },
        "allowed": {
            "horizontal": [
                str(item).strip().lower()
                for item in (allowed.get("horizontal") or ["top", "bottom"])
            ],
            "vertical": [
                str(item).strip().lower()
                for item in (allowed.get("vertical") or [])
            ],
        },
    }


def _effective_tiles(
    base_tiles: dict[str, Any],
    density_tiles: dict[str, Any],
    width_scale: float,
    height_scale: float,
) -> dict[str, dict[str, int]]:
    tiles: dict[str, dict[str, int]] = {}
    for kind, size in base_tiles.items():
        if not isinstance(size, dict):
            continue
        tiles[str(kind)] = {
            "width": max(1, int(round(_positive_int(size.get("width"), 1) * width_scale))),
            "height": max(1, int(round(_positive_int(size.get("height"), 1) * height_scale))),
        }
    for kind, size in density_tiles.items():
        if not isinstance(size, dict):
            continue
        key = str(kind)
        current = tiles.setdefault(key, {"width": 1, "height": 1})
        if size.get("width") is not None:
            current["width"] = max(1, _positive_int(size.get("width"), current["width"]))
        if size.get("height") is not None:
            current["height"] = max(1, _positive_int(size.get("height"), current["height"]))
        if size.get("max_height") is not None:
            current["max_height"] = max(1, _positive_int(size.get("max_height"), current["height"]))
    return tiles


def get_layout_settings(density: str | None = None) -> dict[str, Any]:
    """Return normalized grid, tile, and filter-group rules for a density."""
    document = _document()
    densities = document.get("densities") or {}
    selected = str(density or "").strip().lower()
    if not selected or selected not in densities:
        selected = default_density()
    entry = densities.get(selected) if isinstance(densities.get(selected), dict) else {}

    base = document.get("base") if isinstance(document.get("base"), dict) else {}
    base_columns = _positive_int(base.get("columns"), 12)
    base_row_height = _positive_int(base.get("row_height"), 100)
    columns = _positive_int(entry.get("columns"), base_columns)
    row_height = _positive_int(entry.get("row_height"), base_row_height)

    width_scale = columns / float(base_columns)
    height_scale = base_row_height / float(row_height)

    tiles = _effective_tiles(
        base.get("tiles") if isinstance(base.get("tiles"), dict) else {},
        entry.get("tiles") if isinstance(entry.get("tiles"), dict) else {},
        width_scale,
        height_scale,
    )

    columns_by_breakpoint = entry.get("columns_by_breakpoint")
    if isinstance(columns_by_breakpoint, dict) and columns_by_breakpoint:
        breakpoint_columns = {
            str(key): max(1, _positive_int(value, 1))
            for key, value in columns_by_breakpoint.items()
        }
    else:
        breakpoint_columns = _columns_by_breakpoint(columns)

    screen_breakpoints = document.get("screen_breakpoints") or {}
    breakpoints = {
        str(key): max(0, _int_or(value, 0))
        for key, value in screen_breakpoints.items()
    }

    grid = {
        "columns": columns,
        "rowHeight": row_height,
        "horizontalMargin": max(0, _int_or(entry.get("horizontal_margin"), 10)),
        "verticalMargin": max(0, _int_or(entry.get("vertical_margin"), 10)),
        "breakpoints": breakpoints,
        "columnsByBreakpoint": breakpoint_columns,
        "compactType": None,
        "preventCollision": True,
        "allowOverlap": False,
        "autoSize": True,
    }

    return {
        "id": selected,
        "name": str(entry.get("name") or selected.title()),
        "aspectRatio": str(entry.get("aspect_ratio") or ""),
        "base": {"columns": base_columns, "rowHeight": base_row_height},
        "scale": {"x": width_scale, "y": height_scale},
        "grid": grid,
        "tiles": tiles,
        "filterGroup": _merge_filter_group(document, entry),
    }


def validate_filter_group(
    raw: Any, settings: dict[str, Any] | None = None
) -> dict[str, str]:
    """Normalize the filter-group choice. Filters are always side by side."""
    values = settings or get_layout_settings()
    allowed = values["filterGroup"]["allowed"]
    default = values["filterGroup"]["default"]
    source = raw if isinstance(raw, dict) else {}

    allowed_positions = allowed.get("horizontal") or ["top", "bottom"]
    position = str(source.get("position") or default.get("position") or "top").strip().lower()
    if position not in allowed_positions:
        position = "top"
    return {"orientation": "horizontal", "position": position}


def _scale_span(start: float, end: float, scale: float, *, columns: int) -> tuple[int, int]:
    scaled_start = int(round(start * scale))
    scaled_end = int(round(end * scale))
    width = max(1, min(columns, scaled_end - scaled_start))
    next_x = max(0, min(scaled_start, max(0, columns - width)))
    width = max(1, min(width, columns - next_x))
    return next_x, width


def scale_rect(
    rect: dict[str, Any],
    from_settings: dict[str, Any],
    to_settings: dict[str, Any],
) -> dict[str, Any]:
    """Scale one rectangle between two density grids (frontend parity)."""
    if not isinstance(rect, dict):
        return rect
    try:
        x = float(rect.get("x") or 0)
        y = float(rect.get("y") or 0)
        w = float(rect.get("w") or 0)
        h = float(rect.get("h") or 0)
    except (TypeError, ValueError):
        return rect

    from_grid = from_settings.get("grid") or {}
    to_grid = to_settings.get("grid") or {}
    from_columns = _positive_int(from_grid.get("columns"), 12)
    to_columns = _positive_int(to_grid.get("columns"), 12)
    from_row = _positive_int(from_grid.get("rowHeight"), 100)
    to_row = _positive_int(to_grid.get("rowHeight"), 100)
    column_scale = to_columns / float(from_columns)
    row_scale = from_row / float(to_row)
    if column_scale == 1 and row_scale == 1:
        return rect

    next_x, next_w = _scale_span(x, x + w, column_scale, columns=to_columns)
    return {
        **rect,
        "x": next_x,
        "y": max(0, int(round(y * row_scale))),
        "w": next_w,
        "h": max(1, int(round(h * row_scale))),
    }


def scale_rects(
    rects: list[dict[str, Any]],
    from_settings: dict[str, Any],
    to_settings: dict[str, Any],
) -> list[dict[str, Any]]:
    return [scale_rect(rect, from_settings, to_settings) for rect in rects]


def kpi_desired_size(settings: dict[str, Any]) -> tuple[int, int]:
    """Desired KPI tile size: 1/6 of the grid width, ~90px tall.

    In the compact density (24 columns, row height 10) this is w=4, h=9.
    Shared by the layout prompt rules and the clamp normalization.
    """
    columns = int(settings["grid"]["columns"])
    row_height = int(settings["grid"]["rowHeight"]) or 10
    width = max(1, columns // 6)
    height = max(1, int(90 / row_height + 0.5))
    return width, height


def layout_rules(
    settings: dict[str, Any] | None = None, *, include_summary: bool = True
) -> str:
    """Prompt block describing the compact grid, tile sizes, and filter row.

    ``include_summary=False`` drops the story banner (think mode) so the filter
    group becomes level 0 and the KPI row sits directly at level 1.
    """
    values = settings or get_layout_settings()
    grid = values["grid"]
    tiles = values["tiles"]
    columns = int(grid["columns"])
    row_height = int(grid["rowHeight"])

    def size(kind: str, fallback: tuple[int, int] = (2, 2)) -> tuple[int, int]:
        tile = tiles.get(kind) or {}
        return (
            int(tile.get("width") or fallback[0]),
            int(tile.get("max_height") or tile.get("height") or fallback[1]),
        )

    viz_w, viz_h = size("viz", (6, 4))
    # Chart tiles render in a 3-column layout (see clamp viz columns).
    viz_w = max(1, columns // 4)
    kpi_w, kpi_h = kpi_desired_size(values)
    summary_w, summary_h = size("summary", (columns, 1))
    _, summary_tall = size("summary_long", (summary_w, summary_h + 1))
    svg_w, svg_h = size("svg", (columns, 1))
    filter_w, filter_h = size("filter", (2, 1))
    apply_w, _ = size("apply_reset", (2, 1))
    group = values["filterGroup"]

    lines = [
        f"- Grid: {columns} columns wide, row height {row_height} units. "
        "x, y start at 0. Use w/h (or width/height).",
        f"- Density is {values['name']} ({values['id']}). These are final layout units; "
        "do not rescale them.",
        f"- kind=kpi key metric card: h={kpi_h}. The KPI row starts at x=0 and spans the "
        f"full grid width; each KPI width = {columns} / number of KPI cards "
        "(e.g. 4 KPIs -> w=6 each, 3 KPIs -> w=8 each).",
    ]
    if include_summary:
        lines.append(
            f"- kind=summary or kind=text (dashboard_model kind text): story banner, "
            f"full width w={summary_w}, short text h={summary_h}, longer text up to h={summary_tall}. "
            "html is an HTML fragment, never plain text."
        )
    lines.extend(
        [
            f"- kind=svg / image: small icon w={filter_w} h={filter_h} or a divider w={svg_w} h={svg_h}",
            f"- Charts (kind=viz, dashboard_model kind instant) share the full width evenly "
            f"within their class (w={columns} / number of items in that class, e.g. "
            f"{viz_w} = 24 / 4 L1 charts), h={viz_h}: "
            f"L1 charts (w={viz_w} for 4), L2 trend charts (Line / Area: "
            f"w={max(1, columns // 2)} for 2), Table / Grid Table detail "
            f"(w={columns} h={viz_h} for 1).",
            "- Use the stated compact heights exactly. Never make a chart, KPI"
            + (", summary," if include_summary else ",")
            + " or decoration taller than the height above.",
            "- Place KPI cards (if any) immediately below the filter row starting at x=0 and "
            "spanning the full grid width (no gaps). If there are no KPI cards, place the first "
            "chart immediately below the filter row.",
            "- Do not leave empty rows between sections. Every next row starts immediately after "
            "the previous row; no vertical gaps.",
            "- Required order: "
            + ("summary banner, " if include_summary else "")
            + "filter row (level 0), optional KPI row (level 1), then the remaining "
            "charts with no empty rows.",
            "- VALID COMPACT ROW POSITIONS (must match exactly for a top filter group):",
        ]
    )
    if include_summary:
        lines.extend(
            [
                f"  * summary: y=0, h={summary_h} (longer text h={summary_tall})",
                f"  * filter row (level 0): y={summary_h} "
                f"(longer text y={summary_tall}), h={filter_h}",
                f"  * KPI row (level 1, only if you emit KPI cards): y={summary_h + filter_h} "
                f"(longer text y={summary_tall + filter_h}), h={kpi_h}",
                f"  * first chart row: y={summary_h + filter_h} with no KPI cards, else "
                f"y={summary_h + filter_h + kpi_h} (longer text y={summary_tall + filter_h} "
                f"or y={summary_tall + filter_h + kpi_h}), h={viz_h}",
                f"  * next chart row: y = first chart row y + {viz_h}",
                "- Never use summary h=20, chart h=40, or chart y=48 in compact mode. "
                "Those are invalid.",
            ]
        )
    else:
        lines.extend(
            [
                f"  * filter row (level 0): y=0, h={filter_h}",
                f"  * KPI row (level 1, only if you emit KPI cards): y={filter_h}, h={kpi_h}",
                f"  * first chart row: y={filter_h} with no KPI cards, else "
                f"y={filter_h + kpi_h}, h={viz_h}",
                f"  * next chart row: y = first chart row y + {viz_h}",
                "- Never use chart h=40 or chart y=48 in compact mode. Those are invalid.",
            ]
        )
    lines.extend(
        [
            "- Coordinate rules for keeping the dashboard tight:",
            "  * Start at x=0, y=0.",
            "  * The next row starts at y = the previous row's y + previous row's height. "
            "Never add vertical space between rows.",
            "  * Start each row at x=0 and place tiles left-to-right; the next tile's x = "
            "previous tile's x + previous tile's width.",
        ]
    )
    if include_summary:
        lines.append(
            f"  * With one filter + apply, the compact example is: summary x=0 y=0 "
            f"w={summary_w} h={summary_h}; filter x=0 y={summary_h} w={filter_w} h={filter_h}; "
            f"apply-reset x={filter_w} y={summary_h} w={apply_w} h={filter_h}; "
            f"first chart x=0 y={summary_h + filter_h} w={viz_w} h={viz_h}. If you emit "
            f"KPI cards, put them in one row at x=0 y={summary_h + filter_h} h={kpi_h} "
            f"(each w={columns}/count) and start charts at y={summary_h + filter_h + kpi_h}."
        )
    else:
        lines.append(
            f"  * With one filter + apply, the compact example is: filter x=0 y=0 "
            f"w={filter_w} h={filter_h}; apply-reset x={filter_w} y=0 w={apply_w} h={filter_h}; "
            f"first chart x=0 y={filter_h} w={viz_w} h={viz_h}. If you emit KPI cards, put "
            f"them in one row at x=0 y={filter_h} h={kpi_h} (each w={columns}/count) and "
            f"start charts at y={filter_h + kpi_h}."
        )
    lines.extend(
        [
            f"- Emit one kind=filter tile for each of the up to {group['maxFilters']} selected "
            "filters, side by side at level 0. Filters touch: the next filter's x = the "
            "previous filter's x + its width (gap 0).",
            "- Emit one kind=apply-reset tile inline immediately after the last filter at the "
            "same y as the filter row.",
            f"- Choose filterGroup.position: {', '.join(group['allowed']['horizontal'])}. "
            f"Each filter is w={filter_w} h={filter_h}, or w={filter_w + 1} when its label is "
            f"longer than 12 characters; apply-reset is w={apply_w}. "
            f"The row width = sum of filter widths + {apply_w}.",
            "- Keep every chart, KPI"
            + (", summary," if include_summary else "")
            + " and decoration outside the filter row.",
            "- Do not use the word Dashboard in titles.",
        ]
    )
    return "\n".join(lines)


__all__ = [
    "clear_layout_settings_cache",
    "default_density",
    "get_layout_settings",
    "layout_rules",
    "list_densities",
    "scale_rect",
    "scale_rects",
    "validate_filter_group",
    "kpi_desired_size",
]
