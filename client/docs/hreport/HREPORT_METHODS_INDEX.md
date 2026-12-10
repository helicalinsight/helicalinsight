# HReport Methods Index

Lookup reference for the hreport (`hi-reports`) module. Use this when reviewing or incorporating AI-generated changes: locate the existing method, confirm parameters, and reuse it instead of inventing parallel helpers.

**Paths** are relative to `src/` unless noted. Abbreviation: `HR` = `components/hi-reports`.

**Legend**
- **Pub** — exported / public API
- **Int** — internal helper
- **Handler** — component-local logic (not a shared util)

---

## Module map

```
components/hi-reports/
├── hr-taskbar-items.jsx
├── hi-editing-area/     # tools pane (viz, filters, options, SQL, scripts, CSS, JSON, properties)
├── hi-fields-area/      # rows/columns shelves, field chips, DB-function editor
├── hi-viz-area/         # canvas / chart renderers
└── utils/               # generate/save/open, scripts, JSON, constants

Related (outside hi-reports):
├── components/bridges/hreport/
├── redux/actions/hreport.actions.js
├── redux/reducers/hreport.reducer.js
├── base/requests/hreport.requests.js
└── hooks/useHreportGridLayout.js
```

**Typical data flow**
1. UI or bridge dispatches an action → `hreport.reducer` (often via `addFieldToReport` / `addFilterToReport`).
2. `generateReport` (`HR/utils/base.js`) builds a `ReportQuery` → `requests.hreport.fetchData`.
3. Result lands via `loadReportData`.
4. Live state is `state.hreport.present` (redux-undo wrapper).

---

## 1. HTTP layer — `base/requests/hreport.requests.js`

Factory: `hreportRequests(dispatch)` → registered as `requests.hreport`.

| Method | Parameters | Responsibility |
|---|---|---|
| `getMetadata` | `(formData, uri, callback, errback)` | POST `adhoc/metadata/get`. Load datasource metadata. Returns request handle. |
| `getFunctions` | same | POST `adhoc/metadata/getFunctions`. Load DB/aggregate function catalogs. |
| `getDateFunctions` | same | POST `content/static/getContents` for `Static/standardDate`. |
| `fetchData` | same | POST `adhoc/report/fetchData`. Execute report query. |
| `generateQuery` | same | POST `adhoc/report/generateQuery`. Return SQL only. |
| `saveReport` | same | POST `adhoc/report/saveReport`. Persist report (no handle returned). |
| `getReportForEdit` | same | POST `adhoc/report/getReportForEdit`. |
| `getReport` | same | POST `adhoc/report/getReport`. Open / dashboard / filter modes. |
| `getCube` | same | POST `adhoc/cube/getCube`. |
| `getGeoJsonData` | `(formData /* file name */, uri, callback, errback)` | GET map GeoJSON under `/getExternalResource?path=System/Map/…`. |
| `getGeojsonListingData` | `(formData /* base64 JSON */, …)` | GET monitor listing service for geo resources. |

`uri` is ignored and overwritten internally.

---

## 2. Core report engine — `HR/utils/base.js`

| Method | Parameters | Responsibility | Vis. |
|---|---|---|---|
| `loadChildReport` | `(file, dispatch, getApi)` | Load drill-through child: loading flags → `fetchReport` → `loadDrillReport`. | Pub |
| `prepareFetchReportStateResponse` | `(res)` | Flatten `{data, message}` into one object. | Pub |
| `fetchReport` | `({file, mode, parameters, fromDrillThrough}, dispatch, getApi)` | Open/edit/create report. Ad-hoc metadata path or network fetch; resolves `createActiveReport`. | Pub |
| `fetchGeojsonListingData` | `(formData, dispatch)` | Base64-encode and request geojson listing. | Pub |
| `fetchGeojsonData` | `(formData, dispatch)` | Fetch a geojson file. | Pub |
| `getGeoJsonData` | `({value, id, type, successCB, errorCB}, dispatch)` | Fetch geojson and dispatch `updateGeoJsonData`. | Pub |
| `getAppliedDatabaseFunctions` | `(res)` | Collect applied + nested DB functions for open/dashboard modes. | Pub |
| `selectBuilder` | `(field, database, query)` | Add a field to `ReportQuery` (select/aggregate/groupBy/orderBy/function/hide). | Pub |
| `whereBuilder` | `({field, query, filterCondition, database})` | Add filter via `where` / `orWhere` using `conditionSymbols`. | Pub |
| `checkEmptyFilters` | `(filters, dispatch)` | Always returns `false` today (body effectively dead). | Pub |
| `getIndexForNewValue` | `(arr)` | Next free numeric key. | Pub |
| `getValueObjectForMeasure` | `(name, value, customFrontendFields)` | Row for Measure Names / Measure Values. | Pub |
| `measureDataUpdateFn` | `(data, metadata, measureFieldNames, customFrontendFields, chartType)` | Pivot measure columns into Measure Names/Values. | Pub |
| `generateReport` | `(activeReport, dispatch, getApi, callback)` | **Main fetch pipeline**: validate → scripts (`preExecution`/`preFetch`) → query → execute → `postFetch`/`postExecution` → `loadReportData` + loading flags. Also supports `generateQuery` / `getFormData` / paging / print. | Pub |
| `saveReport` | `(activeReport, dispatch)` | Build payload via `getSaveData`, POST save, update file info, toggle `isSavingHreports`. | Pub |
| `saveReportFile` | `(activeReport, dispatch)` | `checkEmptyFilters` → `saveReport` → `addVersionToReport`. | Pub |
| `getSaveData` | `(activeReport)` | Build save payload (strip runtime keys, trim drill list, changed properties only, `appliedDbfs`, version). | Pub |
| `extractAppliedDbFunctions` | `(reportData, databaseFunctions)` | Applied DB functions across fields/filters for persistence. | Pub |
| `setActiveReport` | `({list, index, updatedData, deleteId})` | Immer helper to move active flag (drill-through nav). | Pub |
| `fetchMetadata` | `(formData, dispatch, getApi)` | Promise wrapper around `getMetadata`. | Pub |
| `fetchFunctions` | `(formData, dispatch, getApi)` | Promise wrapper around `getFunctions`. | Pub |
| `fetchDateFuncs` | `(formData, dispatch, getApi)` | Promise wrapper around `getDateFunctions`. | Pub |
| `isRawDbFunction` | `(databaseFunction)` | True if key ends in `RAW`. | Pub |
| `reportHasRawSql` | `(report)` | True if any field/filter uses RAW. | Pub |
| `openMetadata` | `(formData, dispatch, getApi, responseOnly?)` | Load metadata + functions + date functions → `manipulateMDForMultiConn` → `loadMetadata`. Used by page and bridge. | Pub |
| `openCube` | `(formData, dispatch)` | Load cube + functions → `loadMetadata({isCube:true,…})`. | Pub |
| `replaceStylesAndStylesIdInActiveReport` | `({styles, stylesId, dispatch})` | Regenerate unique CSS id and rewrite style text. | Pub |
| `createActiveReport` | `(res, formData, dispatch, mode)` | Hydrate loaded response into store-ready report (Int). | Int |
| `createReportFromOldState` | `(state)` | Legacy `columns`/`visualisation` → `fields`/`selectedType` (Int). | Int |

Constants of note: `conditionSymbols`, `HREPORT_VERSION = 1`.

---

## 3. Report utilities — `HR/utils/utilities.js`

| Method | Parameters | Responsibility | Vis. |
|---|---|---|---|
| `getTableTree` | `(metadata, metadataSearchText)` | Metadata → sorted table/column tree (multi-connection, search, expand). | Pub |
| `generateFieldAlias` | `({fields, prependTableNameToAlias, table, column, defaultFunction, mark, addedAs})` | Unique field aliases (`sum_x_1`, …). | Pub |
| `executeScript` | `(report, script, dispatch)` | Run user script via `new Function`; toast on error. | Pub |
| `getMilliseconds` | `(timeInString /* HH:mm:ss */)` | Convert to ms. | Pub |
| `addFieldToReport` | `(payload, report, dispatch)` | **Core add-field logic** used by reducer: resolve column/table, marks, drill-through, alias, floating, geo, formats. | Pub |
| `addFilterToReport` | `(payload, report, dispatch)` | **Core create-filter logic** used by reducer: type, DB returns, date defaults, mapping, cascade. | Pub |
| `add_row` / `remove_row` / `add_column` / `remove_column` / `add_mark` / `remove_mark` / `add_filter` / `remove_filter` | `(args, exposedVars, dispatch)` | Script API mutators keeping rows/columns/mark_fields in sync. | Pub |
| `setFilterExpression` | `(report, ...args)` | Prefetch script helper: named filters → `${i}` placeholders on query. | Pub |
| `combine_measures_data` | `(args, exposedVars, reportMetadata)` | Post-fetch helper over `measureDataUpdateFn`. | Pub |
| `preExecution` / `preFetch` / `postFetch` / `postExecution` | `(report, dispatch)` | Run lifecycle scripts with exposed vars from `constants.js`. | Pub |
| `resetShortcuts` | `(dispatch)` | Clear keys-pressed + shortcut location. | Pub |
| `isMatchingShortcut` / `isMatchingShortcutWithShiftKey` | `(keysPressed, shortcut)` | Chord matchers. | Pub |
| `getHrPropertyLabel` | `({text, label})` | Label JSX with shortcut hint. | Pub |
| `handleVizShortcuts` | `(key, vizRef, dispatch)` | Key → viz type (t/r/g/m/x/v/o/k). | Pub |
| `handleHrShortcuts` | `(dispatch, keysPressed)` | `Alt+…` → editing pane. | Pub |
| `getCanvasStyles` | `({canvasProperties, chartAreaHeight, chartAreaWidth, width})` | CSS for fitWidth / fitHeight / entireView. | Pub |

---

## 4. Report JSON — `HR/utils/hr-json-utils.js`

| Method | Parameters | Responsibility | Vis. |
|---|---|---|---|
| `buildReportJsonDocument` | `(reportState)` | Editable state + `reportName`. | Pub |
| `serializeReportJson` | `(activeReport)` | Pretty JSON string. | Pub |
| `parseReportJsonText` | `(rawJsonText)` | Parse/unwrap; empty → `{}`. | Pub |
| `mergeReportJsonIntoReport` | `(activeReport, parsedReportState)` | Merge JSON; reset `reportData` / `cellMenuData`. | Pub |
| `normalizeReportForFetch` | `(report, user)` | Defaults for fields, filters, marks, scripts, analytics, options, `selectedType`. | Pub |
| `getReportJsonFetchDecision` | `(report)` | `{shouldFetch, reason, message, mismatchedFields}`. | Pub |
| `canFetchReportFromJson` | `(report)` | Boolean wrapper over decision. | Pub |
| `buildMetadataMismatchReportData` | `(message)` | Invalid `reportData` shape for mismatch UI. | Pub |

Also exports: `REPORT_JSON_PROTECTED_KEYS`, `METADATA_MISMATCH_MESSAGE`.

---

## 5. Multi-connection & constants

### `HR/utils/manipulateMDForMultiConn.js`

| Method | Parameters | Responsibility |
|---|---|---|
| `manipulateMDForMultiConn` | `({metadata})` | Merge `connections[].tables` into `metadata.tables`; tag datasource; uniquify colliding names. |

### `HR/utils/constants.js` (data catalogs)

Exports (Pub): `dateTypes`, `dateFormats`, `dateFunctions`, `markTypes`, `referenceLineMarkTypes`, `initialReferenceLineList`, `referenceLineAll`, `intialMarks`, `preExecutionVars`, `preFetchVars`, `postFetchVars`, `postExecutionVars`, `monacoReactCodeEditorOptions`, `geographicalSubTypes`, `orderBySubMenuOptions`, `mapColors`, `customFieldDataTypeList`.

---

## 6. Redux — actions & reducer

### `redux/actions/hreport.actions.js`

All creators are plain: `(data) => ({ type, payload: data })` unless noted.

| Group | Creators |
|---|---|
| Lifecycle | `loadIntialReport`, `addNewReport`, `changeReport`, `removeReport`, `removeAllReports`, `removeAllReportsExceptOne`, `resetActiveReport`, `loadReportState`, `loadDrillReport`, `loadReportData`, `loadReportFromLocalStorage`, `loadReportsFromLocalStorage`, `updateReportFile`, `addVersionToReport`, `isSavingHreports(bool)` |
| Metadata | `loadMetadata`, `loadCube`†, `saveGetCubeRes`, `searchInMetadata`, `onExpandTable`, `setMetadataLoading`, `setHreportSidebarLoading`, `setHrSidebar`, `updateGeoJsonData`, `updateGeographicType` |
| Fields | `addFieldToCanvas`, `removeFieldFromCanvas`, `updateCanvasField`, `moveFieldInCanvas`, `swapCanvasField`, `clearFiledsShelf`, `updateFieldAlias`, `updateCustomColumn`, `updateColumn`, `updateEditingField`, `updateAggregations`, `updateOrderBy`, `hideField`, `toggleHidenFields`, `toggleFloating`, `editFieldFunctions`, `toggleQueryEditor`, `saveQuery`, `updateFunctionDefination`, `clearDatabaseFunction`, `updateCustomFieldDataType`, `addMeasureField`, `enableMeasureMarks`, `updateTrendField`, `removeAggregateForAdvanceFilter` |
| Filters | `createFilter`, `updateFilter`, `deleteFilter`, `updateFilterAlias`, `toggleFilter`, `changeFilterCondition`, `updateCustomCondition`, `changeFilterSearch`, `loadFilterValues`, `loadValuesRange`, `updateDatePart`, `changeFilterValue`, `updateAnchorDate`, `updateFilterMapping`, `toggleFilterVisibility`, `toggleFilterUnique`, `toggleFilterIngnorance`, `updateFilterAdvDbFns`, `changeDateFilterFormat`, `addCustomDisplayDateFormat`, `updateCustomDisplayDateFormat`, `loadReportFilters`, `resetReportsFilters`, `updateTableFilters`, `addDilldownFilter`, `deleteDilldownFilter` |
| Marks / viz | `addFieldToMarks`, `removeFieldFromMarks`, `updateSubVizType`, `updateSelectedType`, `toggleCombineCharts`, `changeInteractivity`, `addConvertedDimensionToMarks`, `addConvertedDimensionToReference`, `changeReferenceLine`†, `updateReferenceLineValue`, `updateCustomChart`, `resetCustomChart`, `updateMapChartProperties`, `reRenderGridChart`, `changeTableRecordsPerPage`, `resetTableProperty`, `updateCardProperties`, `setShowAllVizualizations` |
| Properties | `updateReportProperty`, `updateFormatProperty`, `updateAnalytics`, `setHreportStylesId`, `saveHreportStyles`, `addCustomChartColorPalette`, `deleteCustomChartColorPalette`, `removeCustomChartColorPalette`†, `copyColorPaletteToOtherReports` |
| Scripts / SQL / options | `changeActiveScript`, `addNewScript`, `deleteScript`, `changeEditorContent`, `applyReportScripts`, `changeOptions`, `updateSqlQuery` |
| UI / loading | `changeEditingPane`, `updatePreviewState`, `updateFullScreenState`, `setMenuData`, `updateReportLayout`, `updateGridItemsLayout`, `updateReportModal`, `setHReportLoading`, `setHReportEditLoading`, `setChildReportLoading(boolean)`, `setAbortRequest` |
| Drill-through | `updateDrillThroughList`, `removeDrillReport`, `removeDrillthroughChildData`, `setDrillthroughActive`, `setEnableDrillthroughReportLink` |
| History | `hreportUndo()`, `hreportRedo()`, `clearUndoRedoHistory()` — no payload; handled by redux-undo |

† No matching reducer case (dead / orphan).

### `redux/reducers/hreport.reducer.js`

| Symbol | Parameters | Responsibility | Vis. |
|---|---|---|---|
| `dateConditions` | const | Date-like type list; used by utilities. | Pub |
| `getHreportInitialGridLayout` | `()` | Initial react-grid-layout for sidebar / chart / editing panes. | Pub |
| `hreportReducer` (default) | `(state, action)` | Immer `produce` switch over all hreport types; wrapped with `undoable` in `redux/index.js`. | Pub |

Delegates: `addFieldToReport`, `addFilterToReport`, property helpers from `property-utils`.

---

## 7. Bridge — `components/bridges/hreport/`

### `utils.js`

| Method | Parameters | Responsibility |
|---|---|---|
| `checkReportsAvailable` | `(dispatch)` | True if any report exists (reads via thunk). |
| `getReportById` | `(dispatch, reportId)` | Report or `{}`. |
| `getActiveHReport` | `(dispatch)` | Active report or `null`. |
| `getUserState` | `(dispatch)` | `userData` or `{}`. |

### `viz-type-map.js`

| Method | Parameters | Responsibility |
|---|---|---|
| `resolveHreportSelectedType` | `(markOrType: string)` | Map picker labels → internal `selectedType` (`S2Chart`, `MapChart`, `Antcharts`, `Card`, `GridChart`, `VF`, `Table`, …). |

### `hreport-bridge.js`

Factory: `createHReportBridge(props)` → `{ init, getReportId }`.

**Props:** `{ reportModel, reportId, reportMetadata, dispatch, onComplete, onError, eventUpdater, interactions }`.

| Method | Parameters | Responsibility | Vis. |
|---|---|---|---|
| `createHReportBridge` | `(props)` | Build InstantBI/dashboard → hreport orchestrator. | Pub |
| `init` | `()` async | Setup → register report → metadata → fields/filters/viz → `generateReport`. | Pub |
| `getReportId` | `()` | Given or generated uuid. | Pub |
| `getHreportInfo` | `(reportModel)` | Normalize model → fields, filters, marks, dual-axis, VF template, limits. | Int |
| `addFieldToReport` | `(field, fieldId, fieldToAdd, addedAs)` | Canvas add + orderBy / DB fn / alias / aggregations / floating / flags. | Int |
| `addFilters` | `(tables)` | Create filters with conditions, relative dates, aliases, custom values. | Int |
| `updateReportVizDetails` | `(metadata)` | Orchestrate fields, filters, options, scripts, viz/marks. | Int |
| `displayReport` | `()` | Call `generateReport` for the active report. | Int |
| `changeSelectedVizType` | `(vizType, clear)` | `updateSelectedType` via `resolveHreportSelectedType`. | Int |
| `applyDualAxis` | `()` | Combine charts + per-measure sub-viz/color. | Int |

Callers: `instant-bi-requests.js`, `common-utils.js`, `dashboard-bridge.js`.

---

## 8. Layout hook — `hooks/useHreportGridLayout.js`

| Method | Parameters | Responsibility | Vis. |
|---|---|---|---|
| `useHreportGridLayout` | `({preview, fullscreen, metadataShelf, toolsAreaShelf, mode})` | Returns `{ handleToggle }`. | Pub |
| `createGridItems` | `(layout flags)` | Breakpoint layouts; mode `open` forces sidebar width 0. | Int |
| `handleToggle` | `(key, value)` | Recompute layout and dispatch `updateGridItemsLayout`. | Pub |

---

## 9. Editing-area utils

### `HR/hi-editing-area/utils/filter-utils.js`

| Method | Parameters | Responsibility |
|---|---|---|
| `getFilterDataType` | `(filter)` | `filter.dataType`. |
| `previousStateInstance` | Map API `{save, restore, clear, getMap}` | Per-config filter UI state cache; cleared on editing-area unmount. |
| `checkForDisplayDBMonthFunction` | `(condition, filter, notify, dispatch, dbValue)` | Warn when range + `monthname` DB fn unsupported. |
| `getRelativeDateValues` | `(data, values, filter)` | Map values → relative-date options. |

### `HR/hi-editing-area/utils/marks-utils.js`

| Method | Parameters | Responsibility |
|---|---|---|
| `dropIntoMarks` | `(data, dispatch)` | Drop onto mark shelf: canvas → `addFieldToMarks`; metadata → add field as mark. |
| `dropIntoParams` | `(data, dispatch)` | Drop into drill-through params (hidden `drillthrough_field`). |
| `checkMarkFieldDisable` | `({selectedType, subVizType, markType, vfMarks, progressChartType})` | Whether a mark slot is disabled. |
| `dropIntoMeasureNameAndValue` | `(data, fields, dispatch)` | Add `measure_field` to canvas. |
| `getActiveMarksOptionForMeasureField` | `({marksList, selectedType, customChart, fields})` | Enabled mark types for measure fields. |
| `checkIsSubVizApplicable` | `(type, subVizType, fields)` | Sub-viz allowed for current row/column shape. |

### `HR/hi-editing-area/utils/property-utils.js`

Key Pub helpers (file is large; prefer these over new property math):

| Method | Parameters | Responsibility |
|---|---|---|
| `applyFormatProperties` | `(activeReport)` | Seed auto-format for non-text fields. |
| `getPropertyAxisRange` | `(field, chartType)` | `{min, max, tickInterval?, type?}`. |
| `getClosestRoundNumber` | `(high)` | Nice round-up. |
| `getMinAndMaxRangeForSynchronize` | `(rows, columns, fields, actualData)` | Shared sync axis range. |
| `getUpdatedProperties` | `(itemsData, groupKey, initialReport)` | Pane group → `{key: value}`. |
| `getUpdatedRangeProperties` | `(reportData, itemsData, groupKey, fieldsData, fieldId, axisRangeDataType, synchronize, metadata)` | Build `axisRange`. |
| `getFormatFields` | `(itemsData, groupKey, fieldsData, fieldId, showAllFormatFields)` | Build `format`. |
| `getUpdatedColorProperties` | `(…)` | Build `formatColor`. |
| `getUpdatedCardProperties` | `(itemsData, groupKey)` | Card props (`cardTitle` → `title`). |
| `getDataTypeValues` / `getDefaultAFDataTypeValues` | `(dataType)` | Default / auto-format values. |
| `getFields` | `(report, showAll, type, addTooltip)` | Field option lists for property selects. |
| `generateColorRange` | `(startColor, endColor, N)` | Interpolate N colors. |
| `generateColorRanges` / `generateColorsFromRange` | `(data, formatColor)` | Stepped / sorted color schemes. |
| `getGridChartColorFormatScheme` | `(formatColor, domainData, combine)` | Muze color scheme. |
| `getPropertyItems` | `(large options object)` | Full property-pane item list. |
| `getAppliedUpdatedProperties` | `(data)` | Aggregate all pane groups into one `properties` object (Apply). |
| `getColorSelectOptions` | `({data, chartColorPalette, onEdit, onDelete, onCopy})` | Palette select options. |
| `rgbaToHex` | `(rgba)` | Hex conversion. |
| `getCustomFieldDataType` | `(metadata, field)` | Infer custom field type. |

### `HR/hi-editing-area/utils/constants.js`

| Method | Parameters | Responsibility |
|---|---|---|
| `getPivotCharts` | `()` | Static pivot chart name list. |
| `getChartsList` | `()` | Static chart name list. |

Also data: `vizList`, `vizListNew`, `conditions`, `allConditions`, `applicableVizForColumnsAndRowsMap`, `formatGroupOptions`, …

### `HR/hi-editing-area/components/properties/property-card-utils.js`

| Method | Parameters | Responsibility |
|---|---|---|
| `addDashes` | `(str)` | CamelCase → kebab-case. |
| `getCardIconValues` | `(showMoreCardIcons)` | Icon select options. |
| `SVGDisplay` | `({svgString, color})` | Inline SVG icon. |
| `getCardValue` | `(type, value, colorValue, showMoreCardIcons)` | Render card prefix/suffix (icon/url/svg/static). |

### `HR/hi-editing-area/components/values/utils.js`

| Method | Parameters | Responsibility |
|---|---|---|
| `getMarkTitle` | `(selectedType, subVizType, markType)` | Display title for mark slot. |

---

## 10. Fields-area utils — `HR/hi-fields-area/utils/`

| File → method | Parameters | Responsibility |
|---|---|---|
| `add-column.js` (default) | `({col, paramCol, path})` | Set DB-fn parameter column (path or last-focus DOM). |
| `add-func.js` (default) | `({col, func, path, intial})` | Set root or nested `databaseFunction`. |
| `get-param-path.js` (default) | `(path: number[])` | Expand indices → `["databaseFunction","parameters",…]`. |
| `parse-db-func.js` → `parseDbFuncString` | `({databaseFunctions, fields, editingField})` | Parse `FN(a,b)` / `RAW(...)` into DB-fn tree on editing field. |
| `suggetions.js` → `getSuggestions` | `(value, list)` | Prefix match for autosuggest. |
| → `getSuggestionValue` | `(suggestion)` | `{value, type}`. |
| → `checkIsFound` | `({newValue, databaseFunctions})` | Token is known function. |
| → `addSelectedValue` | `(currentValue, lastCursorPos)` | Insert suggestion (+ `()` for functions). |
| → `getTooltip` / `getActiveFunc` | `(databaseFunctions, lastCursorPos)` | Active function + arg index for hints. |
| → `validate` | `(text)` | `true` means **invalid** (unbalanced parens). |
| `utilities.js` → `isCastOrRawFunctionUsed` | `(functionsDefinition)` | Detect `CAST(` / `RAW(`. |
| → `saveDataBaseFunction` | `({databaseFunctions, fields, editingField}, dispatch)` | Parse, apply returns, clear floating, `updateColumn`. Used by bridge + editors. |

---

## 11. Viz-area utils

### `HR/hi-viz-area/utils/utillities.js`

| Area | Methods | Responsibility |
|---|---|---|
| Number / units | `hrNumberFormat`, `gridChartNumberFormat`, `hrPropertyNumberFormat`, `thousandSperatorFunc`, `getDisplayUnit`, `genaratePercentage`, `addPrefixAndSuffix`, `isFloat` | Display formatting. |
| Format engine | `getNumberFormat`, `getNewTimeFormat`, `getNewDateFormat`, `getCustomFormatColor`, `handleApplyCustomFormatting`, `applyProperties`, `getUnFormmatedText`, `getPropertyText`, `getPropertyFieldInfo`, `getGridAxisTextFormat`, `getFormattedLabel` | Number/date/time/color format pipeline. |
| Marks / color / size | `getMarks`, `createColorsList`, `createsizesList`, `createMaxValue`, `getColorsByThemeColors`, `generateFormatColorRamp`, `isColorFieldDimension` | Mark-driven visual encodings. |
| Axes / layout | `calculateAxesValues`, `getGridLineConfig`, `applyStylesToMuzeTicks`, `getAxisConfig`, `detectOverlapping`, `removeOverlapping`, `getChartMaxScaleValue`, `calculateReferenceLinePosition`, `getPreviewStyles` | Chart geometry and labels. |
| Maps | `getGeometryForMap`, `getFormattedDataForMap`, `constructGeoJsonData`, `getMapChartLegend`, `getMapChartTooltip`, `getMapChartValues`, `getMapPropertiesPayload`, … | Map data + legend/tooltip/token. |
| Aggregation / tooltip | `calcFunc`, `tooltipTemplateLiquidJS`, `calculateRadialPercentage` | Totals and Liquid tooltips. |
| Redux helpers | `checkIfDrillThrough`, `clearGridChart` | Drill state read; force GridChart remount via `reRenderGridChart`. |

### `HR/hi-viz-area/utils/grid-chart-utils.js`

| Method | Parameters | Responsibility |
|---|---|---|
| `getFieldInfo` | `(reportData)` | Muze schema + chart data from fields/marks/metadata. |
| `formatterFn` | `(…)` | Muze tooltip formatter. |
| `dateFormat` | `(val, part)` | SQL date part → moment format. |
| `getGridChartTextLayerConfig` / `getGridChartSingleMeasureLayer` | props / (…) | Muze layer configs. |
| `getTransformType` | `(barType)` | Bar transform type. |
| `pathPlotFn` / `textAngleFn` | `()` | Plot helpers. |

### `HR/hi-viz-area/utils/gradient.js`

| Method | Parameters | Responsibility |
|---|---|---|
| `generateColor` | `(colorStart, colorEnd, alpha)` | Interpolate between two colors. |

### `HR/hi-viz-area/table/table-utils.js`

| Method | Parameters | Responsibility |
|---|---|---|
| `getTableTotal` / `getTotals` / `getTableTotalFragment` | various | Totals and summary row JSX. |
| `getTableHiddenAndTotalFields` | `(fields, table)` | Hidden/total field sets. |
| `getTableOperations` | `(info)` | AntD sorter/search/filter when `fetchAllRecords`. |
| `measureTextWidth` / `calculateScrollWidth` | `(…)` | Column width helpers. |
| `handleMeasureFieldsFormatting` / `handleMeasureFieldFormattingForCrosstab` | `(…)` | Measure formatting for table/crosstab. |
| `addContainerHeightForPrint` | `(numberOfRecords, table)` | Inject print CSS. |

### `HR/hi-viz-area/ant-charts/ant-utils.js`

| Method | Parameters | Responsibility |
|---|---|---|
| `prepareHierarchyData` / `prepareHierarchicalData` | `(…)` | Hierarchy for tree/sankey-style charts. |
| `getProgressChartProperties` / `getTickValues` | `(…)` | Progress chart config. |
| `getAntChartTheme` / `registerAntdTheme` | `(…)` | Theme registration. |
| `constructCalendarChartData` / `getCalendarData` | `(…)` | Calendar chart data. |
| `calculateTrendPercentage` / `getTrendData` / `getCardTableData` | `(…)` | Card / KPI trend helpers. |
| `getChartTooltipTemplate` | `({data, tooltipTemplate, report, Notify})` | Ant chart tooltip. |

Also: `plotReferenceLineContent` exported from `ant-chart.jsx`.

### `HR/hi-viz-area/custom-charts/utilities.js`

| Method | Parameters | Responsibility |
|---|---|---|
| `getPropertiesConfig` | `(type /* antd\|muze\|table */, report, subVizType, otherProps)` | Unified VF property config. |
| `enableInteractivity` | `(type, report, otherProps)` | Drill-down / drill-through click handlers. |
| `getGridChartConfig` | `(report, data, cSchema)` | Muze config for custom charts. |
| `changePageSize` | `(report, page)` | Table page size helper. |
| `getTooltip` / `getGridChartLabels` / `getTableColumns` | various | VF runtime helpers. |

### `HR/hi-viz-area/s2-charts/build-grid-table-report.js`

| Method | Parameters | Responsibility |
|---|---|---|
| `buildGridTableReport` | `({dimensions, measures, formatStrings, showTotals})` | Minimal report object for S2 GridTable (InstantBI VF). |

### Pivot / OSM (summary)

- `pivot-view/utils/*`: pane trees, headers, values (`createPivotValues`, `getPaneTree`, …).
- `map-chart/osm-charts/utilities.js`: OSM icons + shape/color range helpers.
- `crosstab-boolean-config.js`: `getCrossTabBooleanConfig({crosstab})`.

---

## 12. Significant component handlers (lookup)

Prefer existing handlers when AI suggests new UI wiring.

| Location | Notable handlers | What they do |
|---|---|---|
| `hr-taskbar-items.jsx` | `getHrTaskBarItems`, `handleGenerate`, `handleRefreshData`, `handleUndo`/`handleRedo`, `handleHreportUndoClick`, shelf toggles | Toolbar + generate/refresh/undo. |
| `hi-editing-area.jsx` | `handleChangePane` | Switch tools pane. |
| `json/hr-json-editor.jsx` | `handleApplyJson` | Parse → merge → fetch decision → `loadReportData` / `generateReport`. |
| `editor/css-editor.jsx` | `handleApplyCss`, `errorHandlingLiquidJs` | Apply CSS; Liquid error toast. |
| `editor/js-editor.jsx` | `handleApply`, script CRUD handlers | Apply scripts. |
| `sql/sql.jsx` | `handleGenerateQuery` | `generateReport({generateQuery:true})`. |
| `viz-items/viz-list-new.jsx` | `handleClick`, `handleChangeSubViz` | Pick viz / sub-viz (+ generate). |
| `properties/properties.jsx` | `handleApplyProperties`, palette/trend handlers | Apply property groups; optional regenerate. |
| `filters/*` | drop/apply/condition/relative/date/advanced handlers | Full filter UX. |
| `hi-fields-area/menu.jsx` | aggregates, floating, geographic, orderBy, DB fn, use-as-filter | Field context menu. |
| `field-drop-area.jsx` | drop/swap/clear shelf | Shelf DnD. |
| `db-functions/editor.jsx` | parse/save/autosuggest handlers | DB function editor. |
| `hi-viz-area.jsx` | `fetchMoreData`, `handleAbort`, `handleBack`, CSS inject | Paging, abort, modal. |
| `toolbar.jsx` | drill-down / maximize | Viz toolbar. |
| `table/table.jsx` | page/size/hide/total/change | Table UX. |
| `grid-chart/grid-chart.jsx` | `createChart`, select/legend/reference | Muze chart. |

---

## 13. AI review checklist (methods)

When AI-generated code touches hreport:

1. **Reuse first** — search this index before adding a new util with the same job (`generateReport`, `openMetadata`, `addFieldToReport`, `saveDataBaseFunction`, property helpers, format helpers).
2. **Prefer `base.js` / `utilities.js` / bridge** for open/save/fetch/script flows; do not duplicate request wiring.
3. **Do not invent new action creators** for state that already has a case in `hreport.reducer.js`.
4. **Property / format math** belongs in `property-utils.js` or `hi-viz-area/utils/utillities.js`, not inline in JSX.
5. **DB functions** go through `parseDbFuncString` + `saveDataBaseFunction`.
6. **JSON apply** must use `hr-json-utils` decision helpers before fetch.
7. **Typos are API** — keep existing names (`loadIntialReport`, `clearFiledsShelf`, `toggleHidenFields`, `addDilldownFilter`, …) unless a deliberate rename lands everywhere.
8. **State reads** use `state.hreport.present`, not `state.hreport` raw.

---

## Related doc

- [HREPORT_DISPATCHES_INDEX.md](./HREPORT_DISPATCHES_INDEX.md) — parent and isolated dispatches only.
