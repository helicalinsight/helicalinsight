const state = {
    reports: [],
    user: { userId: 'user-1', userName: 'Test User' },
    tables: [],
};

function ensureReport(reportId) {
    let report = state.reports.find((item) => item.id === reportId);
    if (!report) {
        report = {
            id: reportId,
            fields: [],
            filters: [],
            marksList: [{ id: 'mark-all-id', value: '_all_' }],
            databaseFunctions: {},
            hreportLoading: false,
        };
        state.reports.push(report);
    }
    return report;
}

function latestReport() {
    return state.reports[state.reports.length - 1];
}

function reset(tables = []) {
    state.reports = [];
    state.tables = tables;
}

const actionCreators = {
    addNewReport: jest.fn(({ reportId }) => {
        ensureReport(reportId);
        return { type: 'ADD_NEW_REPORT', reportId };
    }),
    loadIntialReport: jest.fn(({ reportId }) => {
        ensureReport(reportId);
        return { type: 'LOAD_INITIAL_REPORT', reportId };
    }),
    loadMetadata: jest.fn((payload) => ({ type: 'LOAD_METADATA', payload })),
    addFieldToCanvas: jest.fn((payload) => {
        const report = latestReport();
        if (report) {
            report.fields.push({ ...payload });
        }
        return { type: 'ADD_FIELD_TO_CANVAS', payload };
    }),
    removeFieldFromCanvas: jest.fn(({ field }) => {
        const report = latestReport();
        if (report) {
            report.fields = report.fields.filter((item) => item.id !== field.id);
        }
        return { type: 'REMOVE_FIELD_FROM_CANVAS', field };
    }),
    updateOrderBy: jest.fn((payload) => ({ type: 'UPDATE_ORDER_BY', payload })),
    updateFieldAlias: jest.fn((payload) => ({ type: 'UPDATE_FIELD_ALIAS', payload })),
    createFilter: jest.fn((payload) => {
        const report = latestReport();
        if (report) {
            report.filters.push({ ...payload, uid: payload.uid });
        }
        return { type: 'CREATE_FILTER', payload };
    }),
    changeFilterCondition: jest.fn((payload) => ({ type: 'CHANGE_FILTER_CONDITION', payload })),
    changeFilterValue: jest.fn((payload) => ({ type: 'CHANGE_FILTER_VALUE', payload })),
    updateAnchorDate: jest.fn((payload) => {
        const report = latestReport();
        if (report && payload?.anchorDateData) {
            report.filters = report.filters.map((filter) =>
                filter.uid === payload.uid
                    ? { ...filter, anchor: payload.anchorDateData, values: payload.value, dateValuesType: 'datePicker' }
                    : filter
            );
        }
        return { type: 'UPDATE_ANCHOR_DATE', payload };
    }),
    updateFilterAlias: jest.fn((payload) => ({ type: 'UPDATE_FILTER_ALIAS', payload })),
    updateFilter: jest.fn((payload) => {
        const report = latestReport();
        if (report) {
            report.filters = report.filters.map((filter) =>
                filter.uid === payload.uid ? { ...filter, ...payload } : filter
            );
        }
        return { type: 'UPDATE_FILTER', payload };
    }),
    updateCustomCondition: jest.fn((payload) => ({ type: 'UPDATE_CUSTOM_CONDITION', payload })),
    updateCustomChart: jest.fn((payload) => ({ type: 'UPDATE_CUSTOM_CHART', payload })),
    updateSelectedType: jest.fn((payload) => ({ type: 'UPDATE_SELECTED_TYPE', payload })),
    updateSubVizType: jest.fn((payload) => ({ type: 'UPDATE_SUB_VIZ_TYPE', payload })),
    toggleCombineCharts: jest.fn((payload) => ({ type: 'TOGGLE_COMBINE_CHARTS', payload })),
    setHReportLoading: jest.fn((payload) => ({ type: 'SET_HREPORT_LOADING', payload })),
    // The bridge writes the access-error canvas state through this action.
    loadReportData: jest.fn((payload) => ({ type: 'LOAD_REPORT_DATA', payload })),
    setReportSemantic: jest.fn((payload) => ({ type: 'SET_REPORT_SEMANTIC', payload })),
    updateAggregations: jest.fn((payload) => ({ type: 'UPDATE_AGGREGATIONS', payload })),
    toggleFloating: jest.fn((payload) => ({ type: 'TOGGLE_FLOATING', payload })),
    loadReportFilters: jest.fn((payload) => ({ type: 'LOAD_REPORT_FILTERS', payload })),
    changeOptions: jest.fn((payload) => ({ type: 'CHANGE_OPTIONS', payload })),
    changeEditorContent: jest.fn((payload) => ({ type: 'CHANGE_EDITOR_CONTENT', payload })),
    applyReportScripts: jest.fn((payload) => ({ type: 'APPLY_REPORT_SCRIPTS', payload })),
    updateCanvasField: jest.fn((payload) => ({ type: 'UPDATE_CANVAS_FIELD', payload })),
    changeReport: jest.fn((payload) => ({ type: 'CHANGE_REPORT', payload })),
    resetReportCanvas: jest.fn((payload) => ({ type: 'RESET_REPORT_CANVAS', payload })),
    updateReportFile: jest.fn((payload) => {
        const report = latestReport();
        if (report) {
            report.reportInfo = {
                ...(report.reportInfo || {}),
                location: payload.location,
                uuid: payload.uuid,
                reportName: payload.reportName,
            };
            report.mode = payload.mode;
        }
        return { type: 'UPDATE_REPORT_FILE', payload };
    }),
    // Store the title on the report so the chart snapshot can read it, the same way the reducer does.
    updateReportProperty: jest.fn((payload) => {
        const report = latestReport();
        if (report && payload?.properties) {
            report.properties = { ...(report.properties || {}), ...payload.properties };
        }
        return { type: 'UPDATE_REPORT_PROPERTY', payload };
    }),
};

const bridgeUtils = {
    // This file replaces the bridge utils module, so the helper has to live on the mock too.
    hasSemanticEntries: (value) =>
        Boolean(value && typeof value === "object" && !Array.isArray(value) && Object.keys(value).length),
    exploredSemanticPayload: (details) => (
        details && typeof details === "object" && !Array.isArray(details) && Object.keys(details).length
            ? details
            : null
    ),
    checkReportsAvailable: jest.fn(() => state.reports.length > 0),
    getReportById: jest.fn((dispatchArg, reportId) =>
        state.reports.find((item) => item.id === reportId) || {}
    ),
    getUserState: jest.fn(() => state.user),
};

module.exports = { state, ensureReport, latestReport, reset, actionCreators, bridgeUtils };
