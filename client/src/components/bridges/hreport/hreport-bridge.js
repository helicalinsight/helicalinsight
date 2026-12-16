import { isEmpty } from 'lodash';
import { v4 as uuidv4 } from 'uuid';
import {
    addFieldToCanvas,
    addNewReport,
    applyReportScripts,
    changeEditorContent,
    changeFilterCondition,
    changeFilterValue,
    changeOptions,
    changeReport,
    createFilter,
    loadIntialReport,
    loadMetadata,
    loadReportData,
    loadReportFilters,
    removeFieldFromCanvas,
    resetReportCanvas,
    setHReportLoading,
    setReportSemantic,
    toggleFloating,
    updateAggregations,
    updateCanvasField,
    updateCustomChart,
    updateCustomCondition,
    updateFieldAlias,
    updateAnchorDate,
    updateFilter,
    updateFilterAlias,
    updateOrderBy,
    updateReportFile,
    updateReportProperty,
    updateSelectedType,
    updateSubVizType,
    toggleCombineCharts
} from '../../../redux/actions/hreport.actions';
import { conditions } from '../../hi-reports/hi-editing-area/utils/constants';
import { saveDataBaseFunction } from '../../hi-reports/hi-fields-area/utils/utilities';
import {
    generateReport,
    openMetadata
} from '../../hi-reports/utils/base';
import { getTableTree } from '../../hi-reports/utils/utilities';
import i18n from '../../../i18n';
import { checkReportsAvailable, exploredSemanticPayload, getReportById, getUserState } from './utils';
import { resolveHreportSelectedType } from './viz-type-map';
import {
    compareObjects,
    defaultAnchor,
    getDateFromValue,
    getRelativeAnchor,
    getRelativeDateFromValue,
} from '../../../utils/filter-utils';

// Dashboard theme entry points for hreport. Other modules must use these
// instead of importing the hreport theme action directly.
export {
    applyDashboardThemeToReports,
    applyDashboardThemeToReportModel,
    clearDashboardThemeFromReports,
    clearDashboardThemeFromReportModel,
    getDashboardThemeReportProperties,
    mergeReportThemeProperties,
    shouldClearDashboardThemeColors,
} from './hreport-theme';

function getHreportInfo(reportModel = {}) {
    const {
        viz = {},
        viz_model = {},
        data_model = {}
    } = reportModel || {};

    const {
        vf_template = ""
    } = viz || {};

    const {
        data = {},
        chart = {},
        // properties = {}
    } = viz_model || {};

    const {
        rows = [],
        columns = []
    } = data || {};

    const {
        viz: vizType = "",
        mark = "",
        dualaxis = false,
        measures: dualAxisMeasures = []
    } = chart || {};

    const props = viz_model?.properties || {};
    const geographicRoles = props.geographicRoles || props.geographic_roles || {};
    const isMapMark = String(mark || "").toLowerCase() === "maps";

    const {
        columns: detailedColumns = [],
        functions = {},
        location = "",
        metadataFileName = "",
        filters = [],
        limitBy,
        filterExpression = []
    } = data_model || {};

    const { groupBy = [] } = functions || {};

    const columnToReturn = [],
        rowsToReturn = [],
        filtersToReturn = [],
        fetchAndHideFields = [];

    function getGroupBy(column) {
        return groupBy.find((clm) => clm.column === column.alias)
    }

    function inferGeographicType(name = "") {
        const text = String(name || "").trim().toLowerCase();
        if (!text) return "";
        const fromRoles = geographicRoles[name] || geographicRoles[text];
        if (fromRoles) return String(fromRoles).trim();
        if (/\b(lat|latitude)\b/.test(text) || /(^|_)lat($|_)/.test(text)) return "lat";
        if (/\b(lon|lng|long|longitude)\b/.test(text) || /(^|_)lon(g)?($|_)/.test(text)) return "long";
        if (/\b(city|cities)\b/.test(text)) return "city";
        if (/\b(state|province|states|provinces)\b/.test(text)) return "state";
        if (/\b(country|countries)\b/.test(text)) return "country";
        if (/\bworld\b/.test(text)) return "world";
        return "";
    }


    function getFieldToAdd(item) {
        const column = {
            alias: item.alias,
            name: item?.column?.name,
            id: item?.column?.id
        }
        if (item.databaseFunction) {
            column.databaseFunction = item.databaseFunction
        }
        if (item.order) {
            column.order = item.order
        }
        if (item.custom) {
            column.custom = item.custom
            column.column = item.column
        }
        if (item.aggregate && Array.isArray(item?.aggregateList) && item?.aggregateList?.length) {
            column.aggregate = item?.aggregateList
        }

        const groupByFn = getGroupBy(item);
        column.groupBy = groupByFn ? true : false;

        if (item.hidden && item.includeInResultset) {
            column.fetchAndHide = true;
        }
        const geoType = String(item.geographicType || item.geographic_type || "").trim();
        if (geoType) {
            column.geographicType = geoType;
        } else if (isMapMark) {
            const inferred = inferGeographicType(item.alias || item?.column?.name || "");
            if (inferred) {
                column.geographicType = inferred;
            }
        }
        return column;
    }

    function getFieldsOtherThanRowAndColumn() {
        const rowColumnFields = [...rows, ...columns];
        return detailedColumns.filter((dColumn) => !rowColumnFields.includes(dColumn.alias));
    }

    if (columns.length) {
        columns.forEach((column) => {
            const dColumn = detailedColumns.find((dColumn) => dColumn.alias === column);
            if (dColumn) {
                columnToReturn.push(getFieldToAdd(dColumn));
            }
        })
    }

    if (rows.length) {
        rows.forEach((row) => {
            const dRow = detailedColumns.find((dColumn) => dColumn.alias === row);
            if (dRow) {
                rowsToReturn.push(getFieldToAdd(dRow));
            }
        })
    }

    if (filters.length) {
        filters.forEach((filter) => {
            const { column, ...rest } = filter || {}
            filtersToReturn.push({
                ...rest,
                ...(getFieldToAdd(filter) || {}),
            })
        })
    }

    const otherFields = getFieldsOtherThanRowAndColumn();
    if (otherFields.length) {
        otherFields.forEach((field) => {
            if (field.hidden && field.includeInResultset) {
                fetchAndHideFields.push(getFieldToAdd(field))
            }
        })
    }

    if (fetchAndHideFields.length) {
        fetchAndHideFields.forEach((field) => {
            const dColumn = detailedColumns.find((dColumn) => dColumn.alias === field.alias);
            if (dColumn) {
                columnToReturn.push(getFieldToAdd(dColumn));
            }
        })
    }

    // Fallback title when the chat did not send vf_title. The Visualization panel stores its own title object later.
    const chartTitle = String(
        (typeof props.title === "string" ? props.title : "")
        || viz?.vf_title
        || ""
    ).trim();

    return {
        metadataInfo: {
            location,
            metadataFileName,
        },
        columns: columnToReturn,
        rows: rowsToReturn,
        filters: filtersToReturn,
        markType: mark,
        vizType: vizType ? vizType.toLowerCase() : "",
        dualaxis: Boolean(dualaxis),
        dualAxisMeasures: Array.isArray(dualAxisMeasures) ? dualAxisMeasures : [],
        vfTemplate: atob(vf_template),
        limitBy,
        filterExpression,
        chartTitle,
    }
}

// Match the Instant BI fast-answer title: left, 14px, weight 600.
// Other title fields (color, padding, position) stay as they are on the report.
const exploredChartTitle = (currentTitle = {}, exploredTitle = "") => {
    const value = String(exploredTitle || "").trim();
    if (!value) return null;
    return {
        ...currentTitle,
        show: true,
        value,
        alignment: "left",
        fontSize: 14,
        fontWeight: 600,
    };
};

// updateReportProperty copies this onto report.properties and report.reportData.properties.
// The chart and the Visualization panel both read report.reportData.properties.title.
// Call without a dispatch to build the title object only.
export const dispatchExploredChartTitle = (dispatch, currentTitle, exploredTitle) => {
    const title = exploredChartTitle(currentTitle, exploredTitle);
    if (!title) return null;
    if (typeof dispatch === "function") {
        dispatch(updateReportProperty({
            properties: { title },
        }));
    }
    return title;
};

const buildAccessErrorReportData = (message) => ({
    invalid: true,
    message,
    data: [],
    loading: false,
});

function createHReportBridge(props = {}) {
    const {
        reportModel = {},
        reportId: hReportId = null,
        reportMetadata = null,
        dispatch: rawDispatch,
        onComplete = () => { },
        onError = () => { },
        eventUpdater = () => { },
        interactions = {},
        reuseActiveReport = false,
        visibleReportTab = false,
        reportName = "",
        // Used for the chart title and to keep the report model. SQL, viz, and token fields are not stored.
        semanticDetails = null,
        // Passed by Slash when a chart is drawn onto a report. The Instant BI chat chart does not pass it.
        setChartTitle = false,
        // One Explore run (including the async report fetch) shares this id so
        // redux-undo stores the whole run as a single undo/redo step.
        undoGroup = null,
    } = props;

    const dispatch = undoGroup
        ? (action) => {
            if (typeof action === "function") return rawDispatch(action);
            if (!action || typeof action !== "object") return rawDispatch(action);
            return rawDispatch({
                ...action,
                meta: { ...(action.meta || {}), undoGroup },
            });
        }
        : rawDispatch;

    let reportId = hReportId ? hReportId : uuidv4(),
        metadataInfo = {},
        rows = [],
        columns = [],
        filters = [],
        markType = "",
        vizType = "",
        dualaxis = false,
        dualAxisMeasures = [],
        vfTemplate = "",
        canvasFieldIds = {},
        limitBy = null,
        filterExpression = [],
        chartTitle = "";

    function setupReportData(reportModel) {
        const reportData = getHreportInfo(reportModel);
        metadataInfo = reportData.metadataInfo;
        rows = reportData.rows;
        columns = reportData.columns;
        filters = reportData.filters;
        markType = reportData.markType;
        vizType = reportData.vizType;
        dualaxis = reportData.dualaxis;
        dualAxisMeasures = reportData.dualAxisMeasures;
        vfTemplate = reportData.vfTemplate;
        canvasFieldIds = {};
        limitBy = reportData.limitBy;
        filterExpression = reportData.filterExpression;
        // Kept so the chart can still be titled when Explore has no chat title.
        chartTitle = reportData.chartTitle || "";
    }

    function markReportLoading() {
        // Show LoadingBar on the main canvas as soon as the tab exists, before fields and fetch finish.
        dispatch(setHReportLoading({ reportId, loading: true, undoRedoAction: true }));
    }

    // Slash Fast/Think names the report tab from an explicit title or the query on semanticDetails.
    function resolvedReportTabName() {
        const title = String(
            reportName
            || (semanticDetails && semanticDetails.userInput)
            || ""
        ).trim();
        return title.slice(0, 80);
    }

    function renameActiveReportTab(nextName) {
        if (!nextName) return;
        const report = getReportById(dispatch, reportId) || {};
        dispatch(updateReportFile({
            location: report.reportInfo?.location,
            uuid: report.reportInfo?.uuid,
            reportName: nextName,
            mode: report.mode,
        }));
    }

    function registerReport() {
        // Explore replaces the open report tab. Clear the previous chart before drawing the new one.
        if (reuseActiveReport) {
            dispatch(changeReport({ id: reportId }));
            renameActiveReportTab(resolvedReportTabName());
            dispatch(resetReportCanvas({ reportId }));
            markReportLoading();
            return;
        }
        const available = checkReportsAvailable(dispatch);
        if (!available) {
            addInitialReport();
        } else {
            addReport();
        }
        if (visibleReportTab) {
            markReportLoading();
        }
    }

    function reportRegistration() {
        const tabName = resolvedReportTabName();
        return {
            reportId,
            isInstantReport: !visibleReportTab,
            undoRedoAction: true,
            ...(visibleReportTab && tabName ? { reportName: tabName } : {}),
        };
    }

    function addReport() {
        dispatch(addNewReport(reportRegistration()));
    }

    function addInitialReport() {
        dispatch(loadIntialReport(reportRegistration()));
    }

    function isObject(obj) {
        return obj !== null && typeof obj === 'object';
    }

    function isString(str) {
        return typeof str === 'string';
    }

    async function loadCurrentReportMetadata(info = metadataInfo) {
        const { location = '', metadataFileName = '' } = info;
        const formData = { location: location, metadataFileName };
        const metadata = await openMetadata(formData, dispatch);

        if (metadata?.error) {
            onError({ error: metadata.error })
            throw new Error(metadata.error?.message || 'Failed to load hreport metadata');
        }

        return metadata
    }

    function getMetadataTables(metadata) {
        return getTableTree(metadata)?.tables || [];
    }

    function getSimplifiedColumns(tables = []) {
        return tables.flatMap((table) => table.children || [])
    }

    function getColumnByAlias(columns, alias) {
        const wanted = String(alias ?? "").trim().toLowerCase();
        if (!wanted) return undefined;
        return columns.find((column) => (
            String(column.alias ?? "").trim().toLowerCase() === wanted
        ));
    }

    function getColumnById(columns, id) {
        if (id === undefined || id === null || id === "") return undefined;
        const wanted = String(id);
        return columns.find(({ column, columnId, key }) => (
            [column?.id, column?.columnId, columnId, key]
                .some((candidate) => candidate !== undefined && String(candidate) === wanted)
        ));
    }

    function getColumnByName(columns, name) {
        if (!isString(name)) return undefined;
        const text = name.trim();
        if (!text) return undefined;
        // Report models may use schema-qualified names such as
        // database.schema.table.column while metadata exposes table.column
        // or a bare alias, so match the last segment as well.
        const alias = text.split(".").pop();
        return getColumnByAlias(columns, alias) || getColumnByAlias(columns, text);
    }

    function getColumnFromMetadataTables(tables, field) {
        if (field?.custom) {
            return {
                alias: field.alias,
                column: field.column,
                genre: "custom-formula"
            }
        }
        const flattenColumns = getSimplifiedColumns(tables);
        const idCandidates = isObject(field)
            ? [field?.id, field?.column?.id, field?.columnID]
            : [];
        for (const id of idCandidates) {
            const column = getColumnById(flattenColumns, id);
            if (column) return column;
        }
        const nameCandidates = isObject(field)
            ? [
                field?.name,
                field?.column?.name,
                isString(field?.column) ? field.column : "",
            ]
            : [field];
        for (const name of nameCandidates) {
            const column = getColumnByName(flattenColumns, name);
            if (column) return column;
        }
        // Do not build a field from an empty placeholder. A column that the
        // user's metadata does not expose is treated as an access error below.
        return null;
    }

    // Filters are not always shaped like canvas fields: date/time filters can
    // carry columnID/column.id, a dotted column name, or only an alias.
    function getFilterColumnFromMetadataTables(tables, filterField) {
        if (!filterField) return null;
        const flattenColumns = getSimplifiedColumns(tables);
        const idCandidates = [
            filterField.columnID,
            filterField.columnId,
            filterField.id,
            filterField.column?.id,
        ];
        for (const id of idCandidates) {
            const column = getColumnById(flattenColumns, id);
            if (column) return column;
        }
        const nameCandidates = [
            filterField.column?.name,
            filterField.name,
            isString(filterField.column) ? filterField.column : "",
            filterField.alias,
            filterField.label,
        ];
        for (const name of nameCandidates) {
            const column = getColumnByName(flattenColumns, name);
            if (column) return column;
        }
        return null;
    }

    function getRequestedTableName(field) {
        if (!isObject(field)) return "";
        if (isString(field.tableName) && field.tableName) return field.tableName;
        if (isString(field.table) && field.table) return field.table;
        if (isObject(field.table)) {
            return String(field.table.name || field.table.alias || "");
        }
        // The filter is flattened by getHreportInfo, so a dotted
        // schema.table.column can arrive as `name` (column object stripped)
        // rather than `column.name`. Read every shape before giving up.
        const qualified =
            (isString(field.column) ? field.column : field.column?.name)
            || field.name
            || field.columnName;
        if (!isString(qualified)) return "";
        const parts = qualified.split(".").filter(Boolean);
        return parts.length > 1 ? parts[parts.length - 2] : "";
    }

    function isMetadataTablePresent(tables, tableName) {
        const wanted = String(tableName || "").trim().toLowerCase();
        if (!wanted) return true;
        return tables.some((table) => (
            [table?.name, table?.alias, table?.tableName, table?.key, table?.id]
                .some((candidate) => (
                    String(candidate ?? "").trim().toLowerCase() === wanted
                ))
        ));
    }

    function getRequestedFieldLabel(field) {
        if (isString(field)) return field;
        const columnName = typeof field?.column === "string" ? field.column : "";
        return String(
            field?.alias
            || field?.column?.name
            || columnName
            || field?.name
            || ""
        ).trim();
    }

    const DUAL_AXIS_VIZ = new Set(["bar", "line", "area", "point", "tick"]);

    // Fallback series colors when a dual-axis measure has no explicit color.
    // Same order as Ant Design Charts' default categorical palette.
    const COMBINED_SERIES_COLORS = [
        "#5B8FF9",
        "#5AD8A6",
        "#5D7092",
        "#F6BD16",
        "#6F5EF9",
        "#6DC8EC",
        "#945FB9",
        "#FF9845",
        "#1E9493",
        "#FF99C3",
    ];

    function resolveDualViz(name) {
        const key = String(name || "").trim().toLowerCase();
        return DUAL_AXIS_VIZ.has(key) ? key : "line";
    }

    function resolveCombinedSeriesColor(seriesColor, index = 0) {
        const explicit = typeof seriesColor === "string" ? seriesColor.trim() : "";
        if (explicit) return explicit;
        if (!COMBINED_SERIES_COLORS.length) return "";
        return COMBINED_SERIES_COLORS[index % COMBINED_SERIES_COLORS.length] || "";
    }

    function aggregateDefaultFunction(field) {
        const list = Array.isArray(field?.aggregate) ? field.aggregate : [];
        return list.find((item) => typeof item === "string" && item.includes(".")) || "";
    }

    function addFieldToReport(field, fieldId, fieldToAdd, addedAs = "column") {
        if (field?.alias) {
            canvasFieldIds[field.alias] = fieldId;
        }
        const defaultFunction = aggregateDefaultFunction(field);
        dispatch(addFieldToCanvas({
            addedAs,
            id: fieldId,
            ...fieldToAdd,
            ...(field.geographicType ? { geographicType: field.geographicType } : {}),
            ...(defaultFunction ? { defaultFunction } : {}),
            undoRedoAction: true,
        }))
        if (field.order) {
            dispatch(updateOrderBy({ id: fieldId, key: field.order, undoRedoAction: true }))
        }
        if (!field.custom) {
            if (field.databaseFunction && isString(field.databaseFunction)) {
                addDBFuncToField(fieldId, field.databaseFunction)
            }
            if (field.alias) {
                dispatch(updateFieldAlias({ id: fieldId, alias: field.alias, undoRedoAction: true }))
            }
        }
        if (field.aggregate) {
            dispatch(updateAggregations({ id: fieldId, key: field.aggregate, group: "aggregate", undoRedoAction: true }))
            // InstantBI applies aggregate after addFieldToCanvas; clear the default
            // discrete floatingType so COUNT/SUM measures behave as continuous.
            dispatch(toggleFloating({ id: fieldId, reportId, floatingType: "", undoRedoAction: true }))
        }
        if (!field.aggregate) {
            dispatch(updateAggregations({ id: fieldId, key: [], group: "aggregate", undoRedoAction: true }))
            // Group-by fields are dimensions. Numeric parts such as YEAR() are
            // cleared to continuous when the database function is saved.
            if (field.groupBy) {
                dispatch(toggleFloating({ id: fieldId, reportId, floatingType: "discrete", undoRedoAction: true }))
            }
        }
        if (field.fetchAndHide) {
            dispatch(updateCanvasField({ id: fieldId, key: "hiddenIncludeInResultSet", undoRedoAction: true }));
        }
        if (field.groupBy) {
            dispatch(updateAggregations({ id: fieldId, key: ['db.generic.groupBy.group'], group: "groupBy", undoRedoAction: true }))
        }
        if (!field.groupBy) {
            dispatch(updateAggregations({ id: fieldId, key: [], group: "groupBy", undoRedoAction: true }))
        }
    }

    function removeFieldFromReport(fieldId) {
        const field = getFieldById(fieldId);
        dispatch(removeFieldFromCanvas({ field, undoRedoAction: true }))
    }

    function getUnresolvedFieldLabels(fields, tables) {
        return fields
            .filter((field) => !getColumnFromMetadataTables(tables, field))
            .map(getRequestedFieldLabel);
    }

    function getUnresolvedFilterLabels(filterFields, tables) {
        return filterFields
            .filter((filterField) => {
                if (filterField?.custom) return false;
                if (getFilterColumnFromMetadataTables(tables, filterField)) return false;
                // Only a filter that points at a table the user cannot see is an
                // access error. Date/time filters that the model expresses with a
                // different id/name shape are skipped by addFilters, not treated
                // as a restricted table.
                const tableName = getRequestedTableName(filterField);
                return Boolean(tableName) && !isMetadataTablePresent(tables, tableName);
            })
            .map(getRequestedFieldLabel);
    }

    function addFieldsToReport(fields, tables, addedAs) {
        fields.forEach((field) => {
            let columnToAdd = getColumnFromMetadataTables(tables, field);
            if (columnToAdd) {
                const newFiledId = uuidv4();
                addFieldToReport(field, newFiledId, columnToAdd, addedAs)
            }
        })
    }

    function addColumns(tables = []) {
        addFieldsToReport(columns, tables, 'column');
    }

    function addRows(tables = []) {
        addFieldsToReport(rows, tables, 'row');
    }

    function getAllFilterConditions() {
        return Object.keys(conditions)
    }

    function getFieldById(id) {
        const currentReport = getCurrentReport();
        const { fields = [] } = currentReport || {};
        return fields.find((field) => field.id === id);
    }

    function addDBFuncToField(fieldId, dbFunc) {
        const field = getFieldById(fieldId);
        if (field) {
            const currentReport = getCurrentReport();
            const { databaseFunctions, fields = [] } = currentReport || {};
            let editingField = { ...field, functionsDefinition: dbFunc };
            saveDataBaseFunction({ databaseFunctions, fields, editingField }, dispatch)
        }
    }

    function updateFilterCondition(filterId, condition) {
        const allConditions = getAllFilterConditions();
        if (allConditions.includes(condition)) {
            dispatch(changeFilterCondition({ uid: filterId, condition, undoRedoAction: true }))
        }
    }

    function updateFilterValues(filterId, value) {
        dispatch(changeFilterValue({ value, uid: filterId, reportId, undoRedoAction: true }));
    }

    function mergeAnchor(base, extra) {
        const next = { ...base };
        if (!extra || typeof extra !== "object") return next;
        Object.keys(extra).forEach((key) => {
            if (extra[key] !== undefined) next[key] = extra[key];
        });
        return next;
    }

    function dispatchRelativeAnchor(filterId, tokens) {
        const created = getFilterById(filterId) || {};
        const list = Array.isArray(tokens) ? tokens : [tokens];
        const isRange = list.length > 1;
        let anchorDateData = mergeAnchor(defaultAnchor(), created.anchor);
        if (isRange && list[1] === "to_date") {
            const parts = getDateFromValue(list[0], created, 1, true);
            if (parts && typeof parts === "object") {
                anchorDateData = mergeAnchor(anchorDateData, { ...getRelativeAnchor(parts), active: 6 });
            }
        } else if (isRange) {
            const first = getDateFromValue(list[0], created, 1, true);
            const second = getDateFromValue(list[1], created, 2, true);
            const anchorA = first && typeof first === "object" ? getRelativeAnchor(first) : null;
            const anchorB = second && typeof second === "object" ? getRelativeAnchor(second) : null;
            if (anchorA && anchorB) {
                anchorDateData = mergeAnchor(anchorDateData, compareObjects(anchorA, anchorB));
            } else if (anchorA) {
                anchorDateData = mergeAnchor(anchorDateData, anchorA);
            }
        } else {
            const parts = getDateFromValue(list[0], created, 1, true);
            if (parts && typeof parts === "object") {
                anchorDateData = mergeAnchor(anchorDateData, getRelativeAnchor(parts));
            }
        }
        const concrete = getRelativeDateFromValue(list, { ...created, anchor: anchorDateData });
        dispatch(updateAnchorDate({
            uid: filterId,
            reportId,
            value: concrete,
            anchorDateData,
        }));
    }

    function addFilters(tables = []) {
        filters.forEach((filterField) => {
            const { condition } = filterField || {}
            const filterColumn = getFilterColumnFromMetadataTables(tables, filterField)
            const filterId = uuidv4();
            if (filterColumn && !filterField.custom) {
                if (filterField.databaseFunction) {
                    addFieldToReport(filterField, filterId, filterColumn, "column")
                    const field = getFieldById(filterId);
                    dispatch(createFilter({ ...field, uid: filterId, reportId, active: false, undoRedoAction: true }));
                    removeFieldFromReport(filterId)
                } else {
                    dispatch(createFilter({
                        ...filterColumn,
                        uid: filterId,
                        columnID: filterColumn.column?.id ?? filterColumn.columnId ?? filterField.id,
                        from: "metadata",
                        active: false,
                        undoRedoAction: true,
                    }))
                }
                const filter = getFilterById(filterId);
                if (filter.datePart) {
                    if (["IS_ONE_OF", "IS_NOT_ONE_OF"].includes(condition)) {
                        dispatch(updateFilter({ ...filter, dateValuesType: "select", condition, reportId, undoRedoAction: true }))
                    } else {
                        updateFilterCondition(filterId, condition)
                    }
                } else {
                    updateFilterCondition(filterId, condition)
                }

                if (filterField.customCondition) {
                    dispatch(updateCustomCondition({ uid: filterId, customCondition: filterField.customCondition, undoRedoAction: true }))
                }

                if (filterField.isRelative && filterField.values) {
                    dispatchRelativeAnchor(filterId, filterField.values)
                } else if (filterField.values) {
                    updateFilterValues(filterId, filterField.values)
                }

                if (filterField.alias) {
                    dispatch(updateFilterAlias({ uid: filterId, alias: filterField.alias, reportId, undoRedoAction: true }))
                }

                // Keep InstantBI Adhoc flags so SQL expression bounds are not quoted.
                const createdFilter = getFilterById(filterId);
                if (createdFilter) {
                    if (filterField.isCustomValue != null || filterField.encloseInQuotes != null) {
                        dispatch(updateFilter({
                            ...createdFilter,
                            ...(filterField.isCustomValue != null
                                ? { isCustomValue: filterField.isCustomValue }
                                : {}),
                            ...(filterField.encloseInQuotes != null
                                ? { encloseInQuotes: filterField.encloseInQuotes }
                                : {}),
                            uid: filterId,
                            reportId,
                            undoRedoAction: true,
                        }));
                    }
                    eventUpdater({
                        hreportId: reportId,
                        event: "add_filter",
                        data: getFilterById(filterId) || createdFilter,
                    });
                }
            }
        })
    }

    function addProperties() { } // to do

    function onReportGenSuccess() {
        // The canvas draws the insight from this payload and uses the chat ids to explain again.
        const storedSemantic = exploredSemanticPayload(semanticDetails);
        if (!isEmpty(storedSemantic)) {
            dispatch(setReportSemantic({
                reportId,
                semanticDetails: storedSemantic,
            }));
        }
        onComplete(true, getCurrentReport());
        lookForLoadingReports()
    }

    function lookForLoadingReports() {
        let time = 0
        const interval = setInterval(() => {
            time += 2
            const activeReport = getCurrentReport();
            if (activeReport) {
                if (activeReport.hreportLoading) {
                    dispatch(setHReportLoading({ reportId, loading: false, undoRedoAction: true }))
                }
                clearInterval(interval);
            }
            if (time > 10) {
                clearInterval(interval);
            }
        }, 2000);

    }

    function reportWithExploredTitle(report) {
        // The chat preview keeps the title the chart already draws. Slash opts in when it places the chart on a report.
        if (!setChartTitle || !report) return report;
        // The chat title wins. The model title is only used when the chat has none.
        const title = exploredChartTitle(
            report.properties?.title || {},
            semanticDetails?.vizDetails?.vf_title || chartTitle
        );
        if (!title) return report;
        // generateReport snapshots properties. The drawn chart reads reportData.properties.
        const properties = { ...(report.properties || {}), title };
        return {
            ...report,
            properties,
            reportData: report.reportData
                ? {
                    ...report.reportData,
                    properties: { ...(report.reportData.properties || {}), title },
                }
                : report.reportData,
        };
    }

    function displayReport() {
        const currentReport = getCurrentReport();
        const titledReport = reportWithExploredTitle(currentReport);
        const title = titledReport?.properties?.title;
        // The fetch replaces reportData with a copy taken at request time, which drops a later write.
        // Dispatch before the request, and again after the data lands, so the panel keeps this title.
        if (titledReport !== currentReport && title) {
            dispatchExploredChartTitle(dispatch, title, title.value);
        }
        const user = getUserState(dispatch);
        const fetchResult = generateReport({ ...titledReport, user }, dispatch, onReportGenSuccess, () => {
            if (titledReport !== currentReport && title) {
                dispatchExploredChartTitle(dispatch, title, title.value);
            }
        });
        if (fetchResult?.then) {
            fetchResult.then((success) => {
                if (success !== false) return;
                const failedReport = getCurrentReport() || {};
                const backendMessage = failedReport?.reportData?.message || "";
                onError(backendMessage ? { error: { message: backendMessage } } : { error: true });
            }).catch(() => onError({ error: true }));
        }
    }

    function getCurrentReport() {
        return getReportById(dispatch, reportId);
    }

    function getFilterById(id) {
        const currentReport = getCurrentReport();
        const { filters = [] } = currentReport || {};
        return filters.find((filter) => filter.uid === id) || null;
    }

    function getReportId() {
        return reportId;
    }

    function updateVFTemplate() {
        if (vfTemplate) {
            dispatch(updateCustomChart({ code: vfTemplate, undoRedoAction: true }));
        }
    }

    function changeSelectedVizType(vizType, clear = false) {
        const selectedType = resolveHreportSelectedType(vizType);
        if (selectedType) {
            dispatch(updateSelectedType({ selectedType, undoRedoAction: true }))
        }

        if (!vizType && clear) {
            dispatch(updateSelectedType({ selectedType: "Table", undoRedoAction: true }))
        }
    }

    function changeSubVizType(subVizType) {
        const currentReport = getCurrentReport();
        const allMark = currentReport?.marksList?.find((item) => item?.value === "_all_");
        if (allMark && subVizType) {
            dispatch(updateSubVizType({ value: allMark.value, name: subVizType, id: allMark?.id, undoRedoAction: true }))
        }
    }

    function usesDualAxis() {
        return Boolean(dualaxis) && dualAxisMeasures.length > 1;
    }

    function applyDualAxis() {
        const currentReport = getCurrentReport();
        if (!currentReport?.combine) {
            dispatch(toggleCombineCharts({ reportId, undoRedoAction: true }));
        }
        const marks = currentReport?.marksList || [];
        let measureIndex = 0;
        dualAxisMeasures.forEach((item) => {
            const fieldName = item?.field;
            if (!fieldName) return;
            const fieldId = canvasFieldIds[fieldName];
            const mark = marks.find((entry) => fieldId && entry.id === fieldId)
                || marks.find((entry) => entry.value === fieldName);
            const id = mark?.id || fieldId;
            const value = mark?.value && mark.value !== "_all_" ? mark.value : fieldName;
            if (!id || value === "_all_") return;
            dispatch(updateSubVizType({
                value,
                name: resolveDualViz(item.viz),
                id,
                seriesColor: resolveCombinedSeriesColor(item.color, measureIndex),
                undoRedoAction: true,
            }));
            measureIndex += 1;
        });
    }

    function updateVizAndMarks() {
        let selectedType = resolveHreportSelectedType(markType) || markType,
            subVizType = vizType;
        if (!isEmpty(interactions)) {
            selectedType = interactions?.selectedType || selectedType;
            subVizType = interactions?.subVizType || subVizType;
        }
        const dual = usesDualAxis();
        if (dual) {
            selectedType = "GridChart";
        }
        changeSubVizType(subVizType);
        changeSelectedVizType(selectedType);
        if (dual) {
            applyDualAxis();
        }
        eventUpdater({
            hreportId: reportId,
            event: "change_viz",
            data: { selectedType, subVizType, dualaxis: dual },
        });
    }

    function updateMetadataForReport(reportMetadata) {
        dispatch(loadMetadata({ ...reportMetadata, undoRedoAction: true }));
    }

    function updateHreportFilters(filters = []) {
        if (!filters.length) return;

        dispatch(loadReportFilters({ reportId, filters, undoRedoAction: true }));
    }

    function updateLimitBy(limitBy) {
        if (limitBy !== null && limitBy !== undefined) {
            dispatch(changeOptions({ sample: "sample", limitBy, prependTableNameToAlias: false, undoRedoAction: true }));
        }
    }

    function updateFilterExpression(filterExpression = []) {
        if (Array.isArray(filterExpression) && filterExpression.length) {
            dispatch(changeEditorContent({ id: "pre-fetch", value: `setFilterExpression(${filterExpression.map(item => `"${item}"`).join(', ')})`, undoRedoAction: true }))
            dispatch(applyReportScripts({ undoRedoAction: true }))
        }
        return;
    }

    function showTableAccessError() {
        const message = i18n.t("instantBi:TABLE_COLUMN_NOT_AVAILABLE");
        // Keep the tab usable and show the access reason on the canvas instead
        // of firing a fetch that the backend will reject.
        dispatch(loadReportData({
            ...getCurrentReport(),
            id: reportId,
            reportData: buildAccessErrorReportData(message),
            loadState: true,
            undoRedoAction: true,
        }));
        dispatch(setHReportLoading({ reportId, loading: false, undoRedoAction: true }));
        onError({ error: { message } });
    }

    function updateReportVizDetails(metadata) {
        const metadataTables = getMetadataTables(metadata);
        // Check every requested field before touching the canvas, so a report
        // is either fully built or shows the access message with no leftovers.
        const unresolvedFields = [
            ...(columns.length ? getUnresolvedFieldLabels(columns, metadataTables) : []),
            ...(rows.length ? getUnresolvedFieldLabels(rows, metadataTables) : []),
            ...(isEmpty(interactions) && filters.length
                ? getUnresolvedFilterLabels(filters, metadataTables)
                : []),
        ];
        if (unresolvedFields.length) {
            showTableAccessError();
            return;
        }
        if (columns.length) {
            addColumns(metadataTables);
        }
        if (rows.length) {
            addRows(metadataTables);
        }
        if (isEmpty(interactions)) {
            if (filters.length) {
                addFilters(metadataTables);
            }
        } else {
            updateHreportFilters(interactions.filters);
        }
        updateFilterExpression(filterExpression);
        updateLimitBy(limitBy);
        updateVFTemplate();
        updateVizAndMarks();
        displayReport();
    }

    async function getMetadataUsingInfo(metadataInfo) {
        if (!isEmpty(metadataInfo)) {
            const loadedMetadata = await loadCurrentReportMetadata(metadataInfo);
            if (loadedMetadata) {
                updateReportVizDetails(loadedMetadata?.metadata);
            } else {
                onError({ error: true })
            }
        }
    }


    async function init() {
        if (!isEmpty(reportModel)) {
            setupReportData(reportModel);
            registerReport();
            if (!isEmpty(reportMetadata)) {
                updateMetadataForReport(reportMetadata);
                const { metadata } = reportMetadata || {};
                updateReportVizDetails(metadata);
            } else {
                await getMetadataUsingInfo(metadataInfo);
            }
        } else {
            onError({ error: true })
        }
    }

    const result = {
        init,
        getReportId
    };

    return result;
}

export default createHReportBridge;