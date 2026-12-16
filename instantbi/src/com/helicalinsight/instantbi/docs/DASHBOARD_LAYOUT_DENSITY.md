# Dashboard layout density contract

InstantBI composes dashboards on a density grid and sends the final layout to
the client. The client applies the payload verbatim; it does not rescale,
compact, clamp, or reflow anything.

## Configuration

`helicalbi/config/dashboard_layout.yaml` is the single source of truth:

- `default_density: compact`
- density presets `none`, `roomy`, `cozy`, `compact` with
  `columns`, `row_height`, margins, and the responsive column counts
- base tile sizes (`viz`, `kpi`, `summary`, `filter`, `apply_reset`, ...)
- filter-group rules (max 4 filters, gap, allowed top/bottom position)

Density tile sizes are derived from the base grid:

```
x, w *= density.columns / base.columns
y, h *= base.row_height / density.row_height
```

The compact density sets `filter` and `apply_reset` to a minimum height of 3
rows (4×3 and 3×3) and gives the layout prompt shorter recommended heights
(`viz` 16, `kpi` 8, summary 10/12, svg 4) so generated dashboards stay short.
The LLM places every tile, including the filter and apply-reset tiles, and the
server uses the returned `x/y/w/h` unchanged: no overlap push, no block
normalization, and no height clamp. Filters touch (`gap: 0`). In think mode the
story banner is removed: the filter row is level 0 (`y=0`, height 3) and the
KPI row, when present, is level 1 (`y=3`). The prompt also requires contiguous
coordinates: each row starts at the previous row's `y + height`, and each
tile's `x` follows the previous tile's `x + width`. The layout prompt receives
these grid rules plus the plan JSON instruction (including the strategy
`layout` text); there is no template catalog. When the LLM omits the filters,
the deterministic fallback still composes a safe layout.

## Defaults and overrides

- Theme: **Corporate Blue** (`corporate-pro`) unless the request sends
  `dashboard_config.theme` (catalog id/name or a full theme object).
- Density: **compact** unless the request sends
  `dashboard_config.density` (`none | roomy | cozy | compact`).
- The CLI/LLM never chooses the theme or density.
- The layout LLM chooses only `filterGroup.position` (`top` or `bottom`).
  Filters are always composed side by side in one horizontal row.

## Filter group

All filters (maximum four) plus the apply-reset button form one filter-group
block. The block is reserved as a single widget by the layout engine:

- horizontal row: `w = filters*4 + apply*3`, minimum `h = 3`
- `orientation` is always `horizontal`; `position` is `top` or `bottom`
- charts, KPIs, and decorations are kept outside the row
- think mode removes the story banner, so the filter row is level 0 (`y=0`)
  and the KPI row (when present) is level 1 (`y=3`)
- when a summary is present (non-think), the filter row follows it at `y=10`
- filters touch: `gap: 0`, so the next filter's `x` = previous `x` + width
- the LLM emits the filter/apply tiles; the server fills their component data
  and keeps their coordinates
- the prompt asks for no empty rows, so the first chart follows the filter row
  immediately when there are no KPI cards
- filter/apply items carry `groupId`; the block metadata lives in
  `dashboard_config.filterGroup`
- tiles emitted without `x/y` get a default rectangle: they start below
  the bottom of the positioned tiles (in the LLM path, below the
  LLM-placed filter block). Tiles that carry coordinates are never
  moved, pushed, or clamped.

## Output contract

```json
"dashboard_config": {
  "layoutMode": "backend",
  "density": "compact",
  "grid": {
    "columns": 24,
    "rowHeight": 10,
    "horizontalMargin": 6,
    "verticalMargin": 6,
    "breakpoints": { "lg": 1200, "md": 996, "sm": 768, "xs": 480, "xxs": 240 },
    "columnsByBreakpoint": { "lg": 24, "md": 24, "sm": 12, "xs": 8, "xxs": 4 },
    "compactType": null,
    "preventCollision": true,
    "allowOverlap": false,
    "autoSize": true
  },
  "filterGroup": {
    "id": "filter-group-abcd1234",
    "orientation": "horizontal",
    "position": "top",
    "x": 0, "y": 0, "w": 19, "h": 3,
    "gap": 0,
    "filterIds": ["..."],
    "applyId": "item-..."
  },
  "theme": { "name": "Corporate Blue", "id": "corporate-pro" }
}
```

## Client rules

When `dashboard_config.layoutMode` is `backend` (or `grid` is present):

- write `columnsByBreakpoint` into the columns grid settings and
  `breakpoints` into the breakpoints grid settings;
- write `rowHeight`, `horizontalMargin`, `verticalMargin`, and the grid flags
  into the grid settings;
- set the density mode from `dashboard_config.density`;
- set the theme mode from `dashboard_config.theme`;
- copy every item's `x/y/w/h` exactly from `dashboard_model.layout`;
- render `filterGroup` and its members as one block;
- do **not** call `applyDensity`, `scaleLayout`, the filter compactor, the
  grid-spacing overrides, or any hardcoded 12-column clamp.
