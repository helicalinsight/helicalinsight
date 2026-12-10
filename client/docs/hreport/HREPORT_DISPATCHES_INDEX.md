# HReport Dispatches Index

Lookup of **parent (main) dispatches** and **isolated dispatches** for the hreport module. Child/sub-dispatches that only exist inside a parent flow are listed under that parent, not as separate top-level entries.

Use this when reviewing AI-generated Redux changes: prefer an existing parent orchestrator, or a single isolated action — do not invent new multi-dispatch sequences that duplicate parents.

**State:** `state.hreport.present` (reducer wrapped with `redux-undo`).  
**Actions:** `src/redux/actions/hreport.actions.js` — all plain `{ type, payload }` (no thunks).  
**Orchestration:** helpers take `dispatch` and call several creators in sequence.

**Legend**
- **PARENT** — orchestrator that fires multiple child dispatches (or wraps another parent).
- **ISOLATED** — stands alone; does not spawn child dispatches. May still appear as a child inside a parent.
- `undoRedoAction: true` on a payload means **exclude from undo history**, not “this is an undo”.

---

## Architecture notes

| Topic | Detail |
|---|---|
| No thunks in actions | Multi-step work lives in `base.js`, bridge, page, and component handlers. |
| Undo filter | ~27 types tracked (`hreportIncludingTypes`). Skipped if `payload.undoRedoAction` or `payload.reportData.loading`. |
| Loading bracket | `set…Loading(true)` → work → data → `set…Loading(false)` (closing often `undoRedoAction: true`). |
| History types | `HREPORT_UNDO` / `HREPORT_REDO` / `CLEAR_HREPORT_HISTORY` handled by redux-undo, not the reducer. |
| Overloads | `LOAD_REPORT_DATA` covers results, loading flags, full-state load, and drill-through child. |

---

## 1. PARENT / MAIN dispatches

### P1. `generateReport(activeReport, dispatch, getApi, callback)`

| | |
|---|---|
| **Where** | `components/hi-reports/utils/base.js` |
| **Why** | Main **Generate / Refresh / Re-render** engine: build query, fetch data (or SQL), push results into the store. |
| **Children (typical)** | `setAbortRequest(false)` → `setHReportLoading(true)` → `setHReportEditLoading(false)` → `loadReportData({loading})` → on success `loadReportData(results)` + `setHReportLoading(false)`; on `generateQuery` → `updateSqlQuery`; on error → invalid `loadReportData` + loading false. Filter mode short-circuits with `loadReportData` + loading. |
| **Call when** | User clicks Generate/Refresh; viz/sub-viz change needs data; JSON apply after merge; bridge display; table paging (non–fetch-all); drill-through open; properties that need refetch. |
| **Call sites** | `helical-reports-page.jsx`, `hr-taskbar-items.jsx`, `hi-viz-area.jsx`, `viz-list*.jsx`, `toolbar.jsx`, `properties.jsx`, `hr-json-editor.jsx`, `hreport-bridge.js`. |

Do **not** reimplement fetch + `loadReportData` + loading flags by hand — call `generateReport`.

---

### P2. `createHReportBridge(props).init()`

| | |
|---|---|
| **Where** | `components/bridges/hreport/hreport-bridge.js` |
| **Why** | Headlessly build a full hreport from Instant BI / dashboard `report_model` (AI chat preview, dashboard conversion). |
| **Children** | `loadIntialReport` **or** `addNewReport` → `loadMetadata` (or via **P4** `openMetadata`) → per-field `addFieldToCanvas` + alias/orderBy/aggregations/floating/`updateColumn` → filters (`createFilter`, conditions, values, anchors, aliases) → optional `loadReportFilters` / `changeEditorContent`+`applyReportScripts` / `changeOptions` / `updateCustomChart` / viz marks (`updateSelectedType`, `updateSubVizType`, dual-axis `toggleCombineCharts`) → **P1** `generateReport` → poll `setHReportLoading(false)`. Most payloads use `undoRedoAction: true`. |
| **Call when** | Instant BI needs to materialize a report; dashboard bridge converts a grid item. |
| **Call sites** | `instant-bi-requests.js`, `common-utils.js`, `dashboard-bridge.js`. |

Do **not** manually sequence field/filter/viz dispatches for AI models — use the bridge.

---

### P3. Page bootstrap (`helical-reports-page.jsx` mount effect)

| | |
|---|---|
| **Where** | `pages/helical-reports-page.jsx` (~mount `useEffect`) |
| **Why** | Initialize workspace per mode: `create` / `edit` / `open` / `dashboard` / `filter` / Instant-BI handoff. |
| **Children (branch)** | `removeAllReports` + `editReport` (**P10**); `fetchReport` then **P1** or MapChart preload `loadReportData`; `loadIntialReport`; `loadReportFromLocalStorage`; `updateFullScreenState`; `createFilter` for open-mode drilldown; unmount: `removeReport`, `clearUndoRedoHistory`, `removeAllReports`. |
| **Call when** | Entering the reports page / mode change — not for in-page incremental edits. |

---

### P4. `openMetadata(formData, dispatch, getApi, responseOnly?)`

| | |
|---|---|
| **Where** | `components/hi-reports/utils/base.js` |
| **Why** | Connect a metadata (datasource) file and fill the sidebar catalogs. |
| **Children** | `setHreportSidebarLoading(true)` → `loadMetadata({metadata, funcs, dateFunctions})` → `setHreportSidebarLoading(false, undoRedoAction)`. |
| **Call when** | User picks/connects metadata; bridge needs to fetch metadata from info. |
| **Often preceded by** | `setHrSidebar('metadata')` (page modal OK). |

---

### P5. `openCube(formData, dispatch)`

| | |
|---|---|
| **Where** | `components/hi-reports/utils/base.js` |
| **Why** | Connect a cube datasource. |
| **Children** | `loadMetadata({loading:true, isCube:true})` → `loadMetadata({metadata, isCube, funcs, dateFunctions, cube})` (error → loading false). |
| **Call when** | User selects a cube; typically after `setHrSidebar('cube')`. |

---

### P6. `loadChildReport(file, dispatch, getApi)`

| | |
|---|---|
| **Where** | `components/hi-reports/utils/base.js` |
| **Why** | Load a **drill-through child** report into the store. |
| **Children** | `setChildReportLoading(true)` → `fetchReport` → `setChildReportLoading(false)` + `setHReportLoading(false)` + `loadDrillReport(state)`. |
| **Call when** | Opening a linked drill-through report from the page. |

---

### P7. `saveReportFile` / `saveReport`

| | |
|---|---|
| **Where** | `components/hi-reports/utils/base.js` |
| **Why** | Persist the active report to the server and stamp file/version info. |
| **Children** | `isSavingHreports(true)` → save request → `updateReportFile` + file-browser save → `isSavingHreports(false)` → `addVersionToReport`. |
| **Call when** | Save / Save As from toolbar or page handlers. Prefer `saveReportFile` as the entry. |

---

### P8. `fetchFilterValues(data, dispatch, getApi)`

| | |
|---|---|
| **Where** | `utils/filter-utils.js` (shared filter util) |
| **Why** | Populate a filter’s dropdown value list. |
| **Children** | `loadFilterValues({…, loading:true})` → success/error `loadFilterValues({values, loading:false})`. |
| **Call when** | User opens/loads filter values in the filters pane. |
| **Related isolated** | `loadValuesRange` — single dispatch for range fetch (same file). |

---

### P9. `handleHreportUndoClick`

| | |
|---|---|
| **Where** | `components/hi-reports/hr-taskbar-items.jsx` |
| **Why** | Undo **and** clear stale loading spinners (loading actions are not in undo history). |
| **Children** | `hreportUndo()` → `setHreportSidebarLoading({undoRedoAction:true})` → `setMetadataLoading({undoRedoAction:true})` → `setHReportLoading({id: activeReportId, loading:false})`. |
| **Call when** | Toolbar / shortcut undo that must leave UI non-spinning. |
| **Isolated variants** | Plain `hreportUndo()` / `hreportRedo()` for simple history steps. |

---

### P10. `editReport(file)`

| | |
|---|---|
| **Where** | `pages/helical-reports-page.jsx` |
| **Why** | Open a saved `.hr` for editing (new tab if one already open). |
| **Children** | `setHReportEditLoading(true)` → `addNewReport` → `fetchReport` → **P1** `generateReport` or `loadReportData` (errors / MapChart) → `setHReportEditLoading(false)`. |
| **Call when** | Edit flow from page / file browser handoff into edit mode. |

---

### P11. Tab change + `clearGridChart`

| | |
|---|---|
| **Where** | Page `changeTab`; `clearGridChart` in `hi-viz-area/utils/utillities.js` |
| **Why** | Switch report tabs and force Muze **GridChart** remount. |
| **Children** | `changeReport({id})` → `reRenderGridChart({selectedType:""})` → (timeout) `reRenderGridChart({selectedType:"GridChart"})`. |
| **Call when** | Switching tabs when GridChart may be stale. |
| **Note** | Instant BI `chat-tabs.jsx` may dispatch `changeReport` alone (**isolated** use). |

---

### P12. Layout / shelf toggles

| | |
|---|---|
| **Where** | `hr-taskbar-items.jsx` + `hooks/useHreportGridLayout.js` |
| **Why** | Toggle metadata/tools shelves (and preview) and keep grid layout in sync. |
| **Children** | `updateReportLayout({pane})` → `updateGridItemsLayout({layout})` via `handleToggle`. Preview: `updatePreviewState()` → layout update. |
| **Call when** | Shelf / preview toolbar actions. |
| **Isolated sibling** | `toggleFieldsAreaShelf` → only `updateReportLayout`. |

---

### P13. Smaller UI parents

| Handler | File | Why | Children (summary) |
|---|---|---|---|
| `toggleFloatingType` | `hi-fields-area/menu.jsx` | Discrete ↔ continuous + sync marks/reference | `toggleFloating` → `addConvertedDimensionToMarks` → `addConvertedDimensionToReference` |
| `handleAggregates` | `menu.jsx` | Change aggregation; auto-format text→numeric | `updateAggregations` → optional `updateFormatProperty` |
| `handleGeographicType` | `menu.jsx` | Set geo role and load GeoJSON | `updateGeographicType` → `getGeoJsonData` → `updateGeoJsonData` |
| `handleChangeSubViz` | `viz-list*.jsx` | Change chart subtype and refresh | optional `updateCustomChart` / `updateCardProperties` → `updateSubVizType` → **P1** |
| Properties Apply | `properties.jsx` | Apply pane groups; refetch if table fetch-all changed | `updateReportProperty` → conditional **P1** |
| Card trend toggle | `properties.jsx` | Add/remove trend field | `addFieldToCanvas({trend_field})` **or** `updateTrendField()` |
| `handleApplyJson` | `hr-json-editor.jsx` | Apply JSON editor to live report | `loadReportData(loadState)` → deferred **P1**; loading false on failure |
| Drill-through open | `toolbar.jsx` | Open linked report with context | `fetchReport` → `removeDrillthroughChildData` → **P1** (`fromDrillThrough`) |
| `handleDrillThrough` | `cell-card.jsx` | Activate drill-through from cell menu | `setMenuData(null)` → guarded `setDrillthroughActive` |
| `fetchMoreData` | `hi-viz-area.jsx` | Table paging | `loadReportData` (fetch-all) **or** **P1** |
| `handleAbort` | `hi-viz-area.jsx` / metadata area | Cancel in-flight fetch | `setHReportEditLoading(false)` + `setHReportLoading(false)` (+ `setAbortRequest(true)` in viz) |
| Metadata modal OK | page | Reset report (optional) then open metadata | conditional `resetActiveReport` → `setHrSidebar` → **P4** |

---

### P14. Cross-slice parents that include hreport

| Flow | File | Why | Hreport children |
|---|---|---|---|
| Open `.hr` in viewer | `FbTable.jsx` / `FbContextMenu.jsx` | Leave designer, view report | `removeAllReports` + route/view-mode actions |
| Dashboard item Edit | `hi-grid-item.jsx` | Edit `.hr` from dashboard | `removeAllReports` + edit-mode + route |
| Dashboard filter fan-out | `hi-dashboard/index.jsx` | Apply filter to each grid report | `createFilter` per item |
| Convert dashboard seed | `designer-page.jsx` | InstantBI → dashboard | `loadReportsFromLocalStorage` + dashboard actions |
| Drilldown IPC | page helpers | Host dashboard vs standalone | Fallback isolated: `createFilter` / `addDilldownFilter` / `deleteDilldownFilter` |

---

## 2. ISOLATED dispatches

Single plain actions. Use these for one-shot UI updates. If you need several of them together for a known workflow, check **§1** for an existing parent first.

Payload shape is `(data)` → `{ type, payload: data }` unless noted.

### 2.1 Report lifecycle & tabs

| Type / creator | Parameters (payload) | Why / when |
|---|---|---|
| `LOAD_INTIAL_REPORT` / `loadIntialReport` | `{ reportId, isInstantReport? }` | Seed one blank report (page create; also child of P2). |
| `ADD_NEW_REPORT` / `addNewReport` | `{ reportId?, isInstantReport? }` | New report tab. |
| `CHANGE_REPORT` / `changeReport` | `{ id }` | Activate a tab (also child of P11). |
| `REMOVE_REPORT` / `removeReport` | `{ id }` | Close one tab. |
| `REMOVE_ALL_REPORTS` / `removeAllReports` | (optional) | Wipe all reports (page/FB/dashboard). |
| `REMOVE_ALL_REPORTS_EXCEPT_ONE` / `removeAllReportsExceptOne` | `{ reportId }` | Keep one report (**no production call site**). |
| `RESET_ACTIVE_REPORT` / `resetActiveReport` | `{ reportId, metadata, … }` | Blank active report but keep metadata. |
| `LOAD_REPORT_FROM_LOCALSTORAGE` / `loadReportFromLocalStorage` | `{ report }` | Instant-BI new-window handoff. |
| `LOAD_REPORTS_FROM_LOCALSTORAGE` / `loadReportsFromLocalStorage` | `{ reports }` | Seed multiple reports (dashboard conversion). |
| `LOAD_DRILL_REPORT` / `loadDrillReport` | state object | Attach drill child (mainly P6). |
| `LOAD_REPORT_DATA` / `loadReportData` | overloaded payload | Results / loading / full state / drill child. Prefer via **P1** when fetching. |
| `LOAD_REPORT_STATE` / `loadReportState` | temp report | Merge into active (**no call site**). |
| `REPORT_IS_SAVING` / `isSavingHreports` | `bool` | Save spinner flag (mainly P7). |
| `UPDATE_REPORT_FILE` / `updateReportFile` | `{ location, reportName, uuid, mode }` | Stamp saved file info (P7). |
| `ADD_VERSION_TO_REPORT` / `addVersionToReport` | version number | Stamp schema version (P7). |
| `RESET_REPORTS_FILTERS` / `resetReportsFilters` | none | Reset filters to base (**no call site**). |

### 2.2 Loading & chrome UI

| Type / creator | Parameters | Why / when |
|---|---|---|
| `SET_HREPORT_LOADING` / `setHReportLoading` | `{ reportId?, loading }` | Per-report fetch spinner. |
| `SET_HREPORT_EDIT_LOADING` / `setHReportEditLoading` | bool / payload | Edit-mode spinner. |
| `SET_HREPORT_SIDEBAR_LOADING` / `setHreportSidebarLoading` | `{ loading, undoRedoAction? }` | Sidebar spinner. |
| `SET_METADATA_LOADING` / `setMetadataLoading` | `{ loading, undoRedoAction? }` | Metadata spinner. |
| `SET_CHILD_REPORT_LOADING` / `setChildReportLoading` | `boolean` | Drill child load (P6). |
| `ABORT_REQUEST` / `setAbortRequest` | `bool` | Mark fetch aborted. |
| `HR_SIDEBAR` / `setHrSidebar` | `'metadata' \| 'cube'` | Sidebar mode. |
| `UPDATE_FULLSCREEN_STATE` / `updateFullScreenState` | `bool` | Fullscreen flag. |
| `UPDATE_PREVIEW_STATE` / `updatePreviewState` | (often none) | Toggle preview. |
| `UPDATE_REPORT_LAYOUT` / `updateReportLayout` | `{ pane }` | Toggle a shelf (undo-tracked). |
| `UPDATE_GRID_ITEMS_LAYOUT` / `updateGridItemsLayout` | `{ layout }` | Grid layout breakpoints (undo-tracked). |
| `UPDATE_REPORT_MODAL` / `updateReportModal` | `{ open, reportId }` | Maximize modal. |
| `CHANGE_EDITING_PANE` / `changeEditingPane` | `{ id }` | Active tools pane. |
| `SHOW_ALL_VIZUALIZATIONS` / `setShowAllVizualizations` | value | Show full viz list (string value is `'SHOW_ALL_VISUALIZATIONS'`). |
| `SET_MENU_DATA` / `setMenuData` | `{ reportId, menu }` | Cell / context menu payload (charts). |
| `UPDATE_GEO_JSON_DATA` / `updateGeoJsonData` | `{ data, type }` | Cache GeoJSON (via `getGeoJsonData`). |

### 2.3 Metadata

| Type / creator | Parameters | Why / when |
|---|---|---|
| `LOAD_METADATA` / `loadMetadata` | metadata + funcs payload | Attach catalogs to report (prefer **P4/P5/P2**). |
| `SEARCH_IN_METADATA` / `searchInMetadata` | `{ searchText }` | Sidebar search. |
| `ON_EXPAND_TABLE` / `onExpandTable` | `{ key }` | Expand metadata tree row. |

### 2.4 Canvas & fields

| Type / creator | Parameters | Why / when |
|---|---|---|
| `ADD_FIELD_TO_CANVAS` / `addFieldToCanvas` | field add payload | Drop/add field to shelf. |
| `REMOVE_FIELD_FROM_CANVAS` / `removeFieldFromCanvas` | `{ field }` | Remove field. |
| `MOVE_FIELD_IN_CANVAS` / `moveFieldInCanvas` | `{ source, target }` | Reorder. |
| `SWAP_CANVAS_FIELD` / `swapCanvasField` | `{ fieldIds }` | Swap row/column. |
| `CLEAR_FIELDS_SHELF` / `clearFiledsShelf` | `{ fieldType }` | Clear a shelf. |
| `UPDATE_CANVAS_FIELD` / `updateCanvasField` | `{ id, key }` | Toggle field flag. |
| `UPDATE_AGGREGATIONS` / `updateAggregations` | `{ id, group, key }` | Aggregate / groupBy. |
| `UPDATE_FIELD_ALIAS` / `updateFieldAlias` | `{ id, alias }` | Rename. |
| `UPDATE_ORDER_BY` / `updateOrderBy` | `{ id, key }` | Sort. |
| `HIDE_FIELD` / `hideField` | `{ id }` | Hide field. |
| `TOGGLE_HIDDEN_FIELDS` / `toggleHidenFields` | `{ showHiddenColumns\|Rows }` | Show/hide hidden shelves. |
| `TOGGLE_FLOATING` / `toggleFloating` | `{ id, reportId?, floatingType }` | Discrete / continuous (see P13 for full sync). |
| `UPDATE_GEOGRAPHIC_TYPE` / `updateGeographicType` | `{ id, group, key }` | Geo role. |
| `UPDATE_CUSTOM_FIELD_DATA_TYPE` / `updateCustomFieldDataType` | `{ reportId, fieldId, type }` | Custom field type. |
| `UPDATE_FORMAT_PROPERTY` / `updateFormatProperty` | `{ id, values }` | Per-field auto-format. |
| `ADD_MEASURE_FIELD` / `addMeasureField` | new field | Measure Names/Values field. |
| `ENABLE_MEASURE_MARKS` / `enableMeasureMarks` | `{ enable }` | Toggle measure marks UI. |
| `UPDATE_TREND_FIELD` / `updateTrendField` | (often none) | Remove trend field. |
| `EDIT_FIELD_FUNCTIONS` / `editFieldFunctions` | `{ id }` | Open DB-fn editor. |
| `UPADATE_FUNCTION_DEFINATION` / `updateFunctionDefination` | `{ functionsDefinition }` | Live editor text. |
| `UPDATE_EDITING_FIELD` / `updateEditingField` | `{ editingField }` | Editing-field buffer. |
| `UPDATE_COLUMN` / `updateColumn` | `{ editingField }` | Commit edited field / DB fn (`saveDataBaseFunction`). |
| `TOGGLE_QUERY_EDITOR` / `toggleQueryEditor` | `{ fieldType?, id? }` | Custom column editor open/close. |
| `UPDATE_CUSTOM_COLUMN` / `updateCustomColumn` | `{ column, alias, id, type }` | Update custom SQL column. |
| `SAVE_QUERY` / `saveQuery` | data | **No call site**; reducer no-op. |
| `CLEAR_DB_FUNCTION` / `clearDatabaseFunction` | data | **No call site**. |
| `UPDATE_SQL_QUERY` / `updateSqlQuery` | `{ query }` | Store generated SQL (mainly P1). |

### 2.5 Marks, viz, properties, scripts

| Type / creator | Parameters | Why / when |
|---|---|---|
| `ADD_FIELD_TO_MARKS` / `addFieldToMarks` | `{ fieldId, addedAs, mark, markType }` | Drop canvas field on mark. |
| `REMOVE_FIELD_FROM_MARKS` / `removeFieldFromMarks` | `{ mark, field, markType }` | Remove from mark. |
| `UPDATE_SUB_VIZ_TYPE` / `updateSubVizType` | `{ value, name, id }` | Chart subtype. |
| `UPDATE_SELECTED_TYPE` / `updateSelectedType` | `{ selectedType }` | Main viz family (mainly P2). |
| `TOGGLE_COMBINE_CHARTS` / `toggleCombineCharts` | `{ reportId }` | Dual-axis / combine. |
| `CHANGE_OPTIONS` / `changeOptions` | `{ sample?, limitBy?, prependTableNameToAlias? }` | Options pane / limit. |
| `UPDATE_REPORT_PROPERTY` / `updateReportProperty` | `{ properties }` | Apply property groups. |
| `UPDATE_CARD_PROPERTIES` / `updateCardProperties` | `{ properties }` | KPI card props. |
| `UPDATE_MAP_CHART_PROPERTIES` / `updateMapChartProperties` | `{ properties }` | Map pan/zoom/etc. |
| `RESET_TABLE_PROPERTY` / `resetTableProperty` | data | Call site commented out. |
| `CHANGE_TABLE_RECORDS_PER_PAGE` / `changeTableRecordsPerPage` | `{ page, refresh?, reportId? }` | Table page size. |
| `UPDATE_TABLE_FILTERS` / `updateTableFilters` | `{ filters, reportId }` | Client table filters. |
| `RE_RENDER_GRID_CHART` / `reRenderGridChart` | selectedType / reportId | Remount GridChart (P11). |
| `UPDATE_CUSTOM_CHART` / `updateCustomChart` | VF code/props | Custom/VF chart. |
| `RESET_CUSTOM_CHART` / `resetCustomChart` | data | **No call site**. |
| `UPDATE_REFERENCE_LINE_VALUE` / `updateReferenceLineValue` | nested payload | Reference line value. |
| `ADD_CONVERTED_DIMENSION_TO_MARKSLIST` / `addConvertedDimensionToMarks` | data | Sync marks after floating toggle (P13). |
| `ADD_CONVERTED_DIMENSION_TO_REFERENCELIST` / `addConvertedDimensionToReference` | data | Sync reference lines (P13). |
| Palette CRUD | `addCustomChartColorPalette`, `deleteCustomChartColorPalette`, `copyColorPaletteToOtherReports` | Custom palettes. |
| `UPDATE_ANALYTICS` / `updateAnalytics` | item | Analytics config. |
| Styles | `setHreportStylesId`, `saveHreportStyles` | CSS id / styles text. |
| Scripts | `changeEditorContent`, `changeActiveScript`, `addNewScript()`, `deleteScript`, `applyReportScripts()` | Script editor (apply after edit). |
| `CHANGE_INTERACTIVITY` / `changeInteractivity` | flags + `reportId` | Drill-down/through toggles. |

### 2.6 Drill-through & drill-down

| Type / creator | Parameters | Why / when |
|---|---|---|
| `UPDATE_DRILL_THROUGH_LIST` / `updateDrillThroughList` | list payload | Configure linked reports. |
| `REMOVE_DRILL_REPORT` / `removeDrillReport` | id payload | Remove linked report. |
| `SET_DRILLTHROUGH_ACTIVE` / `setDrillthroughActive` | `{ id }` | Active drill-through target. |
| `REMOVE_DRILLTHROUGH_CHILD_REPORT_DATA` / `removeDrillthroughChildData` | `{ id }` | Clear child data before reopen. |
| `ENABLE_DRILLTHROUGH_REPORT_LINK` / `setEnableDrillthroughReportLink` | flag | Enable report link UX. |
| `ADD_DRILLDOWN_FILTER` / `addDilldownFilter` | `{ newFltr, reportId }` | Add drill-down filter (IPC fallback). |
| `DELETE_DRILLDOWN_FILTER` / `deleteDilldownFilter` | `{ drillDownIds, currentDrillDown, reportId }` | Remove drill-down filter. |

### 2.7 Filters

| Type / creator | Parameters | Why / when |
|---|---|---|
| `CREATE_FILTER` / `createFilter` | filter create payload | New filter (undo-tracked). |
| `DELETE_FILTER` / `deleteFilter` | `{ uid }` | Remove filter. |
| `UPDATE_FILTER` / `updateFilter` | filter + optional `reportId` | Patch filter fields. |
| `UPDATE_FILTER_ALIAS` / `updateFilterAlias` | alias payload | Rename filter. |
| `TOGGLE_FILTER` / `toggleFilter` | `{ uid, reportId? }` | Enable/disable. |
| `CHANGE_FILTER_CONDITION` / `changeFilterCondition` | `{ uid, condition }` | Operator. |
| `UPDATE_CUSTOM_CONDITION` / `updateCustomCondition` | payload | Custom condition text. |
| `CHANGE_FILTER_SEARCH` / `changeFilterSearch` | search payload | Filter list search. |
| `CHANGE_FILTER_VALUES` / `changeFilterValue` | `{ value, uid, reportId?, mode? }` | Selected values. |
| `UPDATE_ANCHOR_DATE` / `updateAnchorDate` | relative-date anchor | Relative date anchor. |
| `UPDATE_DATE_PART` / `updateDatePart` | date-part payload | Date part. |
| `UPDATE_FILTER_MAPPING` / `updateFilterMapping` | `{ tempFilter, type? }` | Display/value mapping / cascade. |
| `TOGGLE_FILTER_VISIBILITY` / `toggleFilterVisibility` | payload | Hide/show in UI. |
| `TOGGLE_FILTER_UNIQUE` / `toggleFilterUnique` | payload | Unique values flag. |
| `TOGGLE_FILTER_IGNORANCE` / `toggleFilterIngnorance` | payload | Ignore filter flag. |
| Date format helpers | `changeDateFilterFormat`, `addCustomDisplayDateFormat`, `updateCustomDisplayDateFormat` | Display formats. |
| `UPDATE_FILTER_ADV_DB_FUNCTIONS` / `updateFilterAdvDbFns` | advanced DB fns | Filter DB functions. |
| `REMOVE_ADVANCE_AGGREGATE_FROM_REORT` / `removeAggregateForAdvanceFilter` | `{ uid, type }` | Clear advance aggregate. |
| `LOAD_REPORT_FILTERS` / `loadReportFilters` | `{ reportId, filters }` | Bulk set filters (mainly P2). |
| `FETCH_FILTER_VALUES` / `loadFilterValues` | `{ values, uid, reportId, loading }` | Prefer via **P8**. |
| `LOAD_VALUES_RANGE` / `loadValuesRange` | `{ valuesRange, uid, reportId }` | Numeric/date range values. |

### 2.8 History

| Type / creator | Parameters | Why / when |
|---|---|---|
| `HREPORT_UNDO` / `hreportUndo` | none | Step undo (prefer P9 when clearing loaders). |
| `HREPORT_REDO` / `hreportRedo` | none | Step redo. |
| `CLEAR_HREPORT_HISTORY` / `clearUndoRedoHistory` | none | Clear undo stack (page unmount). Distinct from metadata’s same-named action. |

---

## 3. Instant-BI related (other slice)

Not hreport actions; listed so AI does not put them on the wrong slice.

| Type / creator | Why |
|---|---|
| `LOAD_METADATA_FOR_HREPORT` / `updateMetadataForHreport` | Cache metadata for later bridge use (`instantBI` slice). |
| `UPDATE_LOADING_STATUS_FOR_HREPORT` / `updateLoadingStatusForHreport` | Bridge complete/error loading flag. |
| `UPDATE_HREPORT_INITIAL_INTERACTION` / `updateHreportInitialInteraction` | Bridge `eventUpdater` → Instant BI. |

---

## 4. Quick “what should I dispatch?” map

| Intent | Prefer |
|---|---|
| Fetch / refresh report data | **P1** `generateReport` |
| Build report from AI / Instant BI model | **P2** bridge `init` |
| Connect metadata file | **P4** `openMetadata` |
| Connect cube | **P5** `openCube` |
| Save report | **P7** `saveReportFile` |
| Load filter dropdown values | **P8** `fetchFilterValues` |
| Open drill-through child | **P6** / toolbar drill flow |
| Undo with clean spinners | **P9** |
| Edit existing `.hr` | **P10** |
| Switch tab + GridChart | **P11** |
| Toggle shelf layout | **P12** |
| Discrete/continuous field | **P13** `toggleFloatingType` |
| Single field/filter/UI tweak | Matching **isolated** action in §2 |
| Apply JSON pane | **P13** `handleApplyJson` (not raw `loadReportData` alone) |

---

## 5. AI review checklist (dispatches)

1. **Never invent a new multi-step sequence** that duplicates P1–P14; extend or call the parent.
2. **Do not add thunks** to `hreport.actions.js` unless the team deliberately changes that pattern; pass `dispatch` into helpers like `base.js`.
3. **Loading + data pairs** belong inside parents; isolated loading flips alone are for abort/cleanup.
4. Use **`undoRedoAction: true`** for bridge/bootstrap/noise actions that must not pollute undo.
5. Prefer **`reportId` in payload** when targeting non-active reports (dashboard / multi-tab).
6. Avoid orphan creators (`loadCube`, `changeReferenceLine`, unused reset helpers) unless wiring a real reducer case and call site.
7. Keep typo’d API names unless doing a full rename (`loadIntialReport`, `addDilldownFilter`, …).
8. After AI adds a new action type: update **this file** (parent vs isolated) and the methods index.

---

## Related doc

- [HREPORT_METHODS_INDEX.md](./HREPORT_METHODS_INDEX.md) — methods, parameters, responsibilities.
