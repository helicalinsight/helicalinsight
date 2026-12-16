# CH-9747 Layout Grid Config — Fix Details

Branch: `ch-9747-layout-grid-config`
Scope: Instant BI dashboard layout (backend-authoritative coordinates),
minimalist instant filter rendering on the client, KPI tile placement,
and KPI/supporting question generation counts.

## Commits on this branch

| Commit | Message |
|---|---|
| `2c4b934ac` | feat(reports): add instant.dashboard.filter minimalist mode |
| `08756ef0f` | fix(instant-bi): cap filter/apply rows and shift widgets up *(client-side; later superseded by backend packing, see `a3594b495`)* |
| `1931249ec` | fix(dashboard-layout): pack filter row and widget bands without gaps |
| `4e9123074` | refactor(dashboard-layout): make backend density layout authoritative, drop layout templates |
| `95c8e6a70` | refactor(sql-agent): update investigation planning for level-based layouts |
| `a3594b495` | refactor(instant-bi): rely on backend packing for filter rows |
| `2bb86d584` | fix(dashboard-layout): center KPI tiles after filters at desired size |
| `8fa6321dd` | feat(sql-agent): guarantee 4 filter-connected KPI questions with diagnostic capabilities |
| `f9267d75c` | feat(sql-agent): guarantee configured minimum KPI questions with or without diagnostic capabilities |
| `2a3c66744` | feat(sql-agent): increase question configuration beyond KPI minimum |

## 1. Backend layout coordinates (`grid_clamp.py`, `dashboard.py`)

Problem: the LLM placed filter tiles with large horizontal gaps, KPI tiles
at chart size, and left empty rows between widget bands. The clamp copied
those rectangles verbatim, and the think-mode cleanup skipped empty-row
compaction whenever a filter group existed.

Fixes:

- `_compose_llm_filter_group` repacks filter/apply-reset tiles flush
  left-to-right (gap 0) at the configured tile size instead of copying
  LLM `x/y/w/h`; Apply/Reset sits immediately after the last filter.
- `_pack_widget_rects` groups tiles into row bands by overlapping `y`
  ranges and stacks the bands end-to-end from `y=0`, removing empty rows
  between the filter row and every other widget row. Side-by-side `x`
  positions and intentional overlaps (floating tiles) are preserved.
- KPI tiles are laid out side by side (parallel, in reading order,
  wrapping only when the row is full — no centering) immediately below
  the filter row in the top section, at the desired KPI size (`w=4,
  h=9` in compact; 1/6 grid width, ~90px tall, scaled per density) so
  they never render at chart size or stacked top-to-bottom. Widgets
  starting in the KPI band move below it (no dead space under the
  KPIs, KPIs never covered by charts); with no KPIs, widgets simply
  occupy the space after the filters. Empty-row band packing then
  closes any remaining gaps.
- Chart (viz) tiles share the full grid width evenly within each class,
  like the KPI row: L1 charts (`w=columns / number of L1 items`, e.g.
  4 bars -> 6 each, 5 -> 5,5,5,5,4), L2 trend charts (Line / Area:
  `w=columns / number of L2 items`, e.g. 2 -> 12 each, 3 -> 8 each), and
  detail tiles (Table / Grid Table: `w=columns / number of tables`, 1 ->
  24, 2 -> 12 each). Every class forms its own complete row with no
  trailing space. KPI tiles are always snapped into a parallel
  row starting at `x=0` with each KPI width = `columns / number of KPIs`
  so the row fills the whole width. Invented placeholder `kind=kpi`
  extras are excluded from that count (they are dropped later) so the
  real KPIs are not shifted to the right. Duplicate chart items are also
  removed before layout so repeated KPIs do not consume KPI slots.
  Filters are 2 columns wide (3 when
  the label is longer than 12 characters). The layout prompt guidance
  was updated to match.
- `sql_agent/nodes/dashboard.py::_filter_invented_tiles` now always runs
  `_compact_empty_rows` and refreshes filter-group metadata afterwards.
- The client applies backend coordinates verbatim (frontend compaction
  was removed in `a3594b495`); packing/shifting is backend-owned.

## 2. Client rendering (`instant.dashboard.filter`)

New display mode `instant.dashboard.filter` for dashboard instant
filters, plumbed page → editing area → filters → filter component.
Internal report mode remains `"filter"` (display-mode overlay), so
generation/fetch behavior is unchanged.

- Collapsed: label text only — transparent Tag (no background color),
  themed header-color text, no expand caret, no card border.
  Card background (`filterBGColor`) is kept.
- Hover (or expanded): reveals the header tools (search, ALL, and the
  other associated tools); expanded state retains full filter
  functionality (search input, values, date/relative/range filters).
- Instant apply/reset tiles: single-row, borderless text buttons —
  Apply in primary blue, Reset in default text color (no background).
- Dashboard tile chrome: instant filter/apply tiles get no theme
  border/shadow in the designer; tile background is kept.
- Sub-filters (`filter-values`, `date-filter`, `hi-datepicker`,
  `relative-list`) treat the new mode like `"filter"`.

## 3. Question generation counts (backend configuration)

New/changed knobs in `helicalbi/sql_agent/constants.py`
(re-exported from `config.py`):

- `MIN_KPI_QUESTIONS = 4` — every generated plan contains at least this
  many KPI questions, each connected to the dashboard filters (framed
  over the filter dimensions so one filter set drives every KPI).
  Active with or without diagnostic capabilities; when capabilities are
  configured/matched, their applicable measures and scope dimensions
  control the framing. Existing questions are promoted first; any
  shortfall is synthesized over those measures/dimensions.
- `MIN_SUPPORTING_QUESTIONS = 4` — plans also keep at least this many
  non-KPI supporting questions (synthesized if KPI promotion would
  otherwise leave a KPI-only plan).
- `DEFAULT_DASHBOARD_SUB_QUESTIONS`: 5 → **10** (matches the
  `application_config.yaml` ceiling `dashboard.max_sub_questions: 10`).
- Agent mode profiles (`modes.py`): balanced `max_charts` 5 → **10**
  (guidance updated), research 8 → **12**; fast stays 2 by design.
- Think-mode flat-SQL cap now reads `DEFAULT_DASHBOARD_SUB_QUESTIONS`
  instead of a hardcoded 5; planner `max_charts` defaults use the config.

Prompt instructions were updated in `plan_prompts.py` and
`sql_agent/constants.py` (`DIAGNOSTIC_PROMPT_RULE`,
`THINK_PROMPT_FOOTER`, `THINK_PROMPT_FOOTER_LOCKED`) to require the
configured KPI minimum connected to the dashboard filters.

## 4. Pre-existing working-copy changes committed in groups

- `4e9123074`: backend-authoritative density layout (config/docs,
  dashboardflow nodes, layout settings/models, prompts; deleted
  `LayoutTemplates.py`; `templateId` removal; related tests).
- `95c8e6a70`: investigation planning/strategy updates for level-based
  layouts (sql_agent planner files, dashboard strategies, tests).

## 5. Verification

Backend (pytest, functional):

- `test_dashboard_layout.py` — 46 passed (incl. packed filter
  coordinates, sparse-coordinate packing, LLM-decided KPI placement).
- `test_investigation_plan.py` + `test_plan_context_graph.py` — passed
  (KPI promotion/synthesis with and without diagnostic capabilities,
  `MIN_KPI_QUESTIONS` configurability, supporting-question guarantee).
- `test_agent_modes.py` — passed.

Client (Jest):

- `instant-dashboard-filter.test.js` — collapsed label-only, no
  background/border/caret, hover reveals search + ALL, expanded keeps
  tools.
- `assemble-instant-dashboard.test.js` — 11 passed (backend coordinates
  applied verbatim).
- `filters.test.js`, `filter-mode1.test.js`, `pagesHelperMethods.test.js`
  — passed. ESLint on touched client files: 0 errors.
  `editing.scss` compiles cleanly with sass.

## 6. Deliberately not committed

- `helicalbi/config/llm_config.yaml` — contains a hardcoded provider API
  key where `${DEEPSEEK_API_KEY}` was used before, plus provider/base-URL
  switches. Rotate the key, restore the env-var reference locally, and
  commit the provider change separately if wanted.
- `rmp_tmp.py` — untracked scratch script (CRLF rewrite helper); left
  out of version control.

## Notes

- Restart the backend to pick up backend layout/question changes.
- Filter row height and widget positions are backend-authoritative:
  adjust densities/tile sizes in `dashboard_layout.yaml` /
  `layout_settings.py`, not on the client.

## 7. Explained in simple words (for non-technical readers)

Imagine the dashboard as a page being laid out before it reaches you.
Earlier, the spacing was decided loosely, so filters were scattered far
apart, there were big empty gaps, and the headline-number boxes (KPIs)
were huge and off-center. This work fixes the page layout once, in the
server, so every dashboard comes out neat:

1. **Filters are now a tidy row at the top.** Before: `Meeting Date`,
   `Source`, and the Apply/Reset buttons sat far apart with empty space
   between them, and a large blank area below before the first chart.
   Now the server places them side by side with no wasted gaps, and
   every chart starts right after the previous one. No blank bands.
   Charts share the full width evenly within each class — L1 charts
   (`24 / number of L1 items`), L2 trend charts (`24 / number of L2
   items`), and tables/grid-tables (`24 / number of tables`) — with
   every row complete and no trailing space. KPIs share their row evenly
   (`24 / number of KPIs`) starting at `x=0`, and filters are 2 columns
   wide (3 for long labels).
2. **Filters look minimal.** At rest you see only the filter name in
   color — no box border, no background fill, no small arrow. Moving
   the mouse over a filter reveals its tools (search and ALL); clicking
   the name opens it and everything works exactly as before. The
   Apply/Reset buttons are likewise plain text (Apply in blue,
   Reset in normal color) with no boxes around them.
3. **Headline numbers (KPIs) are a sensible size, placed by the
   planner.** Before, a KPI could take up most of the page. Now every
   KPI card is 9 rows tall on the 24-column grid and the server always
   snaps them into one parallel row at `x=0`, splitting the full width
   evenly (`24 / number of KPIs`, e.g. 4 KPIs at w=6 each) in the top
   section right below the filters (never stacked top-to-bottom), and
   charts that were sitting beside
   or over them move below so no blank space is left underneath and
   KPIs are never covered. When there is no KPI, charts use the space
   directly after the filters.
4. **More useful questions are generated.** The system now always
   prepares at least 4 KPI questions that are tied to the dashboard
   filters (changing a filter affects them all), plus at least 4
   supporting questions (breakdowns/trends), whether or not any special
   "diagnostic capability" guidance is configured. If such guidance is
   configured, it steers which measures and filter choices those
   questions use. The total number of questions per dashboard was
   raised from 5 to 10 in the server configuration (research-depth
   mode: 12), so there is room for the KPIs and the supporting charts.
   These numbers live in one configuration setting
   (`MIN_KPI_QUESTIONS`, `MIN_SUPPORTING_QUESTIONS`,
   `DEFAULT_DASHBOARD_SUB_QUESTIONS`) and can be tuned without code
   changes.
5. **One place decides the layout.** All of this spacing now happens in
   the server; the screen simply shows what the server sends. An
   earlier attempt that adjusted spacing in the browser was removed so
   the two never fight each other.

Nothing was committed for the provider config file
(`llm_config.yaml`): it contains a hardcoded API key and local server
addresses. That key should be rotated and replaced by the usual
environment-variable reference before anything is committed.

## 8. Test case names

Backend — dashboard layout (`tests/functional/test_dashboard_layout.py`):

- `test_llm_filter_coordinates_are_packed_flush`
- `test_sparse_llm_coordinates_are_packed_without_gaps`
- `test_kpi_tiles_keep_llm_position_but_desired_size`
- `test_stacked_kpi_tiles_are_laid_out_side_by_side`
- `test_llm_filter_coordinates_leave_unspecified_tiles_below_filter_row`
- `test_without_summary_filter_is_level_zero_and_kpi_level_one`
- `test_without_summary_kpi_without_coords_is_level_one`
- `test_apply_reset_when_freefloat_and_filter`
- `test_compacts_gap_under_filter_and_drops_repeated_chart`
- `test_max_four_filters_and_server_owned_choice`

Backend — question generation (`tests/functional/test_investigation_plan.py`):

- `test_build_investigation_plan_promotes_to_four_kpi_questions_with_diagnostic_capabilities`
- `test_build_investigation_plan_promotes_to_four_kpi_questions_without_diagnostic_capabilities`
- `test_build_investigation_plan_synthesizes_kpi_questions_from_diagnostic_capabilities`
- `test_build_investigation_plan_keeps_supporting_questions_beyond_kpis`
- `test_min_kpi_questions_is_configurable`
- `test_diagnostic_prompt_requires_four_filter_connected_kpi_questions`
- `test_build_investigation_plan_uses_llm_then_caps_charts`
- `test_build_investigation_plan_adapts_to_similar_strategy`
- `test_build_investigation_plan_keeps_hinted_strategy`
- `test_think_plan_frames_questions_with_create_agent`
- `test_build_investigation_plan_falls_back_when_llm_fails`

Backend — diagnostic capabilities & agent modes:

- `test_diagnostic_capabilities_indexing_and_retrieval`
- `test_diagnostic_capabilities_object_shaped_uses_and_applicable_to`
- `test_think_mode_uses_applicable_measures_and_classified_uses`
- `test_think_mode_repairs_plan_missing_diagnostic_uses`
- `test_config_ceiling_caps_mode_charts`
- `test_fast_mode_is_cheaper_than_research`

Client (Jest):

- `collapsed shows label only, hover reveals search + ALL, expanded keeps tools`
  (`instant-dashboard-filter.test.js`)
- `copies backend widget rectangles verbatim` (`assemble-instant-dashboard.test.js`)
- `does not shift backend coordinates on the client (packing is backend-owned)`
  (`assemble-instant-dashboard.test.js`)
- `detects a backend-authored layout` (`assemble-instant-dashboard.test.js`)
- `rendering filters` / `rendering filter advance mode`
  (`filters.test.js`)
