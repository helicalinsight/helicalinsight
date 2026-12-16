import store from './hreport-bridge.store';
import createHReportBridge from '../../../components/bridges/hreport/hreport-bridge';
import { v4 as uuidv4 } from 'uuid';
import {
    addNewReport,
    loadIntialReport,
    loadMetadata,
    loadReportData,
    addFieldToCanvas,
    removeFieldFromCanvas,
    updateOrderBy,
    updateFieldAlias,
    createFilter,
    changeFilterCondition,
    changeFilterValue,
    updateAnchorDate,
    updateFilter,
    updateFilterAlias,
    updateCustomCondition,
    updateCustomChart,
    updateSelectedType,
    updateSubVizType,
    toggleCombineCharts,
    setHReportLoading,
    updateAggregations,
    toggleFloating,
    loadReportFilters,
    changeOptions,
    changeEditorContent,
    applyReportScripts,
    updateCanvasField,
    updateReportProperty,
    changeReport,
    resetReportCanvas,
    updateReportFile,
} from '../../../redux/actions/hreport.actions';
import { checkReportsAvailable } from '../../../components/bridges/hreport/utils';
import { saveDataBaseFunction } from '../../../components/hi-reports/hi-fields-area/utils/utilities';
import { generateReport, openMetadata } from '../../../components/hi-reports/utils/base';

jest.mock('uuid', () => ({ v4: jest.fn() }));
jest.mock('../../../redux/actions/hreport.actions', () => require('./hreport-bridge.store').actionCreators);
jest.mock('../../../components/bridges/hreport/utils', () => require('./hreport-bridge.store').bridgeUtils);
jest.mock('../../../components/hi-reports/hi-editing-area/utils/constants', () => ({
    conditions: {
        EQUALS: 'Equals',
        IS_ONE_OF: 'Is one of',
        IS_NOT_ONE_OF: 'Is not one of',
        CONTAINS: 'Contains',
        CUSTOM: 'Custom',
    },
}));
jest.mock('../../../components/hi-reports/hi-fields-area/utils/utilities', () => ({
    saveDataBaseFunction: jest.fn(({ fields, editingField }) => {
        const target = (fields || []).find((item) => item.id === editingField.id);
        if (target) {
            target.functionsDefinition = editingField.functionsDefinition;
        }
    }),
}));
jest.mock('../../../components/hi-reports/utils/base', () => ({
    generateReport: jest.fn(),
    openMetadata: jest.fn(),
}));
jest.mock('../../../components/hi-reports/utils/utilities', () => ({
    getTableTree: jest.fn(() => ({ tables: require('./hreport-bridge.store').state.tables })),
}));

const REPORT_ID = 'report-under-test';

let dispatch;
let uuidSeq = 0;

function defaultTables() {
    return [
        {
            id: 't1',
            children: [
                { alias: 'revenue', column: { id: 'col-revenue', name: 'revenue' } },
                { alias: 'region', column: { id: 'col-region', name: 'region' } },
                { alias: 'order_date', column: { id: 'col-date', name: 'order_date' } },
            ],
        },
    ];
}

function buildBridge(overrides = {}) {
    return createHReportBridge({ reportId: REPORT_ID, dispatch, ...overrides });
}

function makeReportModel({
    columns = [],
    rows = [],
    detailedColumns = [],
    filters = [],
    aggregate = [],
    groupBy = [],
    location = '',
    metadataFileName = '',
    mark = '',
    viz = '',
    vfTemplate = '',
    limitBy = null,
    filterExpression = [],
} = {}) {
    const vf_template = vfTemplate ? (typeof btoa !== 'undefined' ? btoa(vfTemplate) : Buffer.from(vfTemplate, 'binary').toString('base64')) : '';
    return {
        viz: { vf_template },
        viz_model: {
            data: { columns, rows },
            chart: { viz, mark },
        },
        data_model: {
            columns: detailedColumns,
            functions: { aggregate, groupBy },
            location,
            metadataFileName,
            filters,
            limitBy,
            filterExpression,
        },
    };
}

function makeDetailed(alias, id, overrides = {}) {
    return {
        alias,
        column: { id, name: alias },
        ...overrides,
    };
}

async function flushPromises() {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
}

async function initBridgeWithModel(reportModel, extraProps = {}) {
    const bridge = buildBridge({ reportModel, ...extraProps });
    await bridge.init();
    await flushPromises();
    return bridge;
}

async function initBridgeWithMetadata(extraProps = {}) {
    // helper for inline metadata path: reportModel is required, reportMetadata is provided
    // extraProps may contain reportModel overrides or reportMetadata
    return initBridgeWithModel(extraProps.reportModel, extraProps);
}

const undoableActionCreators = [
    addNewReport,
    loadIntialReport,
    loadMetadata,
    loadReportData,
    addFieldToCanvas,
    removeFieldFromCanvas,
    updateOrderBy,
    updateFieldAlias,
    createFilter,
    changeFilterCondition,
    changeFilterValue,
    updateFilter,
    updateFilterAlias,
    updateCustomCondition,
    updateCustomChart,
    updateSelectedType,
    updateSubVizType,
    toggleCombineCharts,
    setHReportLoading,
    updateAggregations,
    toggleFloating,
    loadReportFilters,
    changeOptions,
    changeEditorContent,
    applyReportScripts,
    updateCanvasField,
];

function expectEveryActionPayloadToSkipUndoRedo() {
    undoableActionCreators.forEach((actionCreator) => {
        actionCreator.mock.calls.forEach(([payload]) => {
            expect(payload).toEqual(expect.objectContaining({ undoRedoAction: true }));
        });
    });
}

beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    store.reset(defaultTables());
    uuidSeq = 0;
    uuidv4.mockImplementation(() => `gen-${++uuidSeq}`);
    dispatch = jest.fn();
    openMetadata.mockResolvedValue({ metadata: { name: 'loaded-meta' } });
    // ensure global atob/btoa exist for node
    if (typeof global.atob === 'undefined') {
        global.atob = (str) => Buffer.from(str, 'base64').toString('binary');
    }
    if (typeof global.btoa === 'undefined') {
        global.btoa = (str) => Buffer.from(str, 'binary').toString('base64');
    }
});

afterEach(() => {
    jest.useRealTimers();
});

describe('createHReportBridge - getReportId', () => {
    test('returns the reportId passed in props', () => {
        const bridge = buildBridge({ reportId: 'my-report' });
        expect(bridge.getReportId()).toBe('my-report');
    });

    test('generates a uuid when reportId is not provided', () => {
        const bridge = createHReportBridge({ dispatch });
        expect(uuidv4).toHaveBeenCalledTimes(1);
        expect(bridge.getReportId()).toBe('gen-1');
    });
});

describe('createHReportBridge - report registration', () => {
    test('does nothing when reportModel is empty', async () => {
        const bridge = buildBridge({ reportModel: {} });
        await bridge.init();
        await flushPromises();
        expect(checkReportsAvailable).not.toHaveBeenCalled();
        expect(loadIntialReport).not.toHaveBeenCalled();
        expect(addNewReport).not.toHaveBeenCalled();
        expect(generateReport).not.toHaveBeenCalled();
    });

    test('dispatches loadIntialReport when no reports exist yet', async () => {
        const reportModel = makeReportModel({
            columns: [],
            detailedColumns: [],
            location: '/reports',
            metadataFileName: 'meta.json',
        });
        // use async metadata path so we need to wait for openMetadata
        await initBridgeWithModel(reportModel, {
            reportMetadata: { metadata: { name: 'sales-meta' }, formData: {} },
        });
        expect(checkReportsAvailable).toHaveBeenCalledWith(dispatch);
        expect(loadIntialReport).toHaveBeenCalledWith({
            reportId: REPORT_ID,
            isInstantReport: true,
            undoRedoAction: true,
        });
        expect(addNewReport).not.toHaveBeenCalled();
    });

    test('dispatches addNewReport when reports already exist', async () => {
        store.ensureReport('existing-report');
        const reportModel = makeReportModel({
            columns: ['region'],
            detailedColumns: [makeDetailed('region', 'col-region')],
        });
        await initBridgeWithModel(reportModel, {
            reportMetadata: { metadata: { tables: defaultTables() } },
        });
        expect(addNewReport).toHaveBeenCalledWith({
            reportId: REPORT_ID,
            isInstantReport: true,
            undoRedoAction: true,
        });
        expect(loadIntialReport).not.toHaveBeenCalled();
    });

    test('marks the new visible report tab as loading so the main canvas shows LoadingBar', async () => {
        store.ensureReport('existing-report');
        const reportModel = makeReportModel({
            columns: ['region'],
            detailedColumns: [makeDetailed('region', 'col-region')],
        });
        await initBridgeWithModel(reportModel, {
            visibleReportTab: true,
            reportName: 'Travel Cost by Type',
            reportMetadata: { metadata: { tables: defaultTables() } },
        });
        expect(addNewReport).toHaveBeenCalledWith({
            reportId: REPORT_ID,
            isInstantReport: false,
            undoRedoAction: true,
            reportName: 'Travel Cost by Type',
        });
        expect(setHReportLoading).toHaveBeenCalledWith({
            reportId: REPORT_ID,
            loading: true,
            undoRedoAction: true,
        });
    });

    test('renames the active report tab from the query when reusing it', async () => {
        store.ensureReport(REPORT_ID);
        const reportModel = makeReportModel({
            columns: ['region'],
            detailedColumns: [makeDetailed('region', 'col-region')],
        });
        await initBridgeWithModel(reportModel, {
            reuseActiveReport: true,
            reportId: REPORT_ID,
            semanticDetails: { userInput: 'total travel cost by year' },
            reportMetadata: { metadata: { tables: defaultTables() } },
        });
        expect(changeReport).toHaveBeenCalledWith({ id: REPORT_ID });
        expect(updateReportFile).toHaveBeenCalledWith(expect.objectContaining({
            reportName: 'total travel cost by year',
        }));
        expect(resetReportCanvas).toHaveBeenCalledWith({ reportId: REPORT_ID });
        expect(addNewReport).not.toHaveBeenCalled();
    });
});

describe('createHReportBridge - init with inline reportMetadata', () => {
    test('pushes metadata into redux and reads tables from it', async () => {
        const reportModel = makeReportModel({
            detailedColumns: [],
        });
        const reportMetadata = { metadata: { name: 'sales-meta' } };
        await initBridgeWithModel(reportModel, { reportMetadata });

        expect(loadMetadata).toHaveBeenCalledWith({ ...reportMetadata, undoRedoAction: true });
        expect(openMetadata).not.toHaveBeenCalled();
    });

    test('adds columns resolved by plain alias string', async () => {
        const reportModel = makeReportModel({
            columns: ['region'],
            detailedColumns: [makeDetailed('region', 'col-region')],
        });
        await initBridgeWithModel(reportModel, {
            reportMetadata: { metadata: { name: 'sales-meta' } },
        });

        expect(addFieldToCanvas).toHaveBeenCalledTimes(1);
        expect(addFieldToCanvas).toHaveBeenCalledWith({
            addedAs: 'column',
            id: 'gen-1',
            alias: 'region',
            column: { id: 'col-region', name: 'region' },
            undoRedoAction: true,
        });
    });

    test('adds rows resolved by column.id for object fields', async () => {
        const reportModel = makeReportModel({
            rows: ['revenue'],
            detailedColumns: [makeDetailed('revenue', 'col-revenue')],
        });
        await initBridgeWithModel(reportModel, {
            reportMetadata: { metadata: { name: 'sales-meta' } },
        });

        expect(addFieldToCanvas).toHaveBeenCalledWith({
            addedAs: 'row',
            id: 'gen-1',
            alias: 'revenue',
            column: { id: 'col-revenue', name: 'revenue' },
            undoRedoAction: true,
        });
    });

    test('resolves fields given as dotted table.column name via column.name', async () => {
        const reportModel = makeReportModel({
            rows: ['region'],
            detailedColumns: [
                {
                    alias: 'region',
                    column: { id: 'col-region', name: 'sales.region' },
                    name: 'sales.region',
                    id: 'col-region',
                },
            ],
        });
        // The detailed column has name 'sales.region'; getFieldToAdd copies name, id, alias.
        // Then getColumnFromMetadataTables will see field.name = 'sales.region' and alias pop = 'region'
        await initBridgeWithModel(reportModel, {
            reportMetadata: { metadata: { name: 'sales-meta' } },
        });

        expect(addFieldToCanvas).toHaveBeenCalledWith(
            expect.objectContaining({ addedAs: 'row', id: 'gen-1', alias: 'region', undoRedoAction: true })
        );
    });

    test('dispatches updateOrderBy when field has an order', async () => {
        const reportModel = makeReportModel({
            columns: ['region'],
            detailedColumns: [makeDetailed('region', 'col-region', { order: 'asc' })],
        });
        await initBridgeWithModel(reportModel, {
            reportMetadata: { metadata: { name: 'sales-meta' } },
        });

        expect(updateOrderBy).toHaveBeenCalledWith({ id: 'gen-1', key: 'asc', undoRedoAction: true });
    });

    test('applies database function and alias for non custom fields', async () => {
        const reportModel = makeReportModel({
            columns: ['Region Label'],
            detailedColumns: [
                { alias: 'Region Label', column: { id: 'col-region', name: 'region' }, databaseFunction: 'UPPER' },
            ],
        });
        await initBridgeWithModel(reportModel, {
            reportMetadata: { metadata: { name: 'sales-meta' } },
        });

        expect(saveDataBaseFunction).toHaveBeenCalledTimes(1);
        const payload = saveDataBaseFunction.mock.calls[0][0];
        expect(payload.editingField).toEqual(
            expect.objectContaining({
                id: 'gen-1',
                functionsDefinition: 'UPPER',
            })
        );
        expect(payload.fields).toHaveLength(1);
        expect(updateFieldAlias).toHaveBeenCalledWith({ id: 'gen-1', alias: 'Region Label', undoRedoAction: true });
    });

    test('skips database function and alias handling for custom fields', async () => {
        const reportModel = makeReportModel({
            columns: ['calc'],
            detailedColumns: [
                { alias: 'calc', custom: true, column: { expr: 'a + b' } },
            ],
        });
        await initBridgeWithModel(reportModel, {
            reportMetadata: { metadata: { name: 'sales-meta' } },
        });

        expect(addFieldToCanvas).toHaveBeenCalledWith({
            addedAs: 'column',
            id: 'gen-1',
            alias: 'calc',
            column: { expr: 'a + b' },
            genre: 'custom-formula',
            undoRedoAction: true,
        });
        expect(saveDataBaseFunction).not.toHaveBeenCalled();
        expect(updateFieldAlias).not.toHaveBeenCalled();
    });

    test('dispatches updateAggregations when aggregate is defined', async () => {
        const reportModel = makeReportModel({
            columns: ['revenue'],
            detailedColumns: [makeDetailed('revenue', 'col-revenue', { aggregate: true, aggregateList: ['SUM'] })],
        });
        await initBridgeWithModel(reportModel, {
            reportMetadata: { metadata: { name: 'sales-meta' } },
        });

        expect(updateAggregations).toHaveBeenCalledWith({
            id: 'gen-1',
            key: ['SUM'],
            group: 'aggregate',
            undoRedoAction: true,
        });
        expect(updateAggregations).toHaveBeenCalledWith({
            id: 'gen-1',
            key: [],
            group: 'groupBy',
            undoRedoAction: true,
        });
        expect(toggleFloating).toHaveBeenCalledWith({
            id: 'gen-1',
            reportId: REPORT_ID,
            floatingType: '',
            undoRedoAction: true,
        });
    });

    test('keeps a grouped year dimension discrete', async () => {
        const reportModel = makeReportModel({
            columns: ['Year'],
            groupBy: [{ column: 'Year', custom: true }],
            detailedColumns: [
                makeDetailed('Year', 'col-date', {
                    databaseFunction: 'YEAR("travel_details"."travel_date")',
                }),
            ],
        });
        await initBridgeWithModel(reportModel, {
            reportMetadata: { metadata: { name: 'sales-meta' } },
        });

        expect(toggleFloating).toHaveBeenCalledWith({
            id: 'gen-1',
            reportId: REPORT_ID,
            floatingType: 'discrete',
            undoRedoAction: true,
        });
    });

    test('does not mark a year field discrete when it is not a group-by dimension', async () => {
        const reportModel = makeReportModel({
            columns: ['Year'],
            detailedColumns: [
                makeDetailed('Year', 'col-date', {
                    databaseFunction: 'YEAR("travel_details"."travel_date")',
                }),
            ],
        });
        await initBridgeWithModel(reportModel, {
            reportMetadata: { metadata: { name: 'sales-meta' } },
        });

        expect(toggleFloating).not.toHaveBeenCalledWith(
            expect.objectContaining({ floatingType: 'discrete' })
        );
    });

    test('does not mark an aggregated date part discrete', async () => {
        const reportModel = makeReportModel({
            columns: ['Year'],
            detailedColumns: [
                makeDetailed('Year', 'col-date', {
                    databaseFunction: 'YEAR("travel_details"."travel_date")',
                    aggregate: true,
                    aggregateList: ['SUM'],
                }),
            ],
        });
        await initBridgeWithModel(reportModel, {
            reportMetadata: { metadata: { name: 'sales-meta' } },
        });

        expect(toggleFloating).toHaveBeenCalledWith({
            id: 'gen-1',
            reportId: REPORT_ID,
            floatingType: '',
            undoRedoAction: true,
        });
        expect(toggleFloating).not.toHaveBeenCalledWith(
            expect.objectContaining({ floatingType: 'discrete' })
        );
    });

    test('does not clear floatingType for non-aggregate dimensions', async () => {
        const reportModel = makeReportModel({
            rows: ['region'],
            detailedColumns: [makeDetailed('region', 'col-region')],
        });
        await initBridgeWithModel(reportModel, {
            reportMetadata: { metadata: { name: 'sales-meta' } },
        });

        expect(toggleFloating).not.toHaveBeenCalled();
    });

    test('reports no access instead of adding a bare field when a column cannot be matched in tables', async () => {
        const onError = jest.fn();
        const reportModel = makeReportModel({
            columns: ['does-not-exist'],
            detailedColumns: [makeDetailed('does-not-exist', 'col-unknown')],
        });
        await initBridgeWithModel(reportModel, {
            onError,
            reportMetadata: { metadata: { name: 'sales-meta' } },
        });

        // The user's metadata does not expose this column, so the bridge must
        // not send a query for it and must not leave the canvas loading.
        expect(addFieldToCanvas).not.toHaveBeenCalled();
        expect(generateReport).not.toHaveBeenCalled();
        expect(loadReportData).toHaveBeenCalledWith(expect.objectContaining({
            id: REPORT_ID,
            loadState: true,
            undoRedoAction: true,
            reportData: expect.objectContaining({
                invalid: true,
                data: [],
                loading: false,
            }),
        }));
        expect(setHReportLoading).toHaveBeenCalledWith({
            reportId: REPORT_ID,
            loading: false,
            undoRedoAction: true,
        });
        expect(onError).toHaveBeenCalledWith({
            error: { message: 'The requested table/column is not available' },
        });
    });

    test('does not add anything when viz columns do not match any detailedColumns', async () => {
        const reportModel = makeReportModel({
            columns: ['does-not-exist'],
            detailedColumns: [makeDetailed('region', 'col-region')],
        });
        await initBridgeWithModel(reportModel, {
            reportMetadata: { metadata: { name: 'sales-meta' } },
        });
        expect(addFieldToCanvas).not.toHaveBeenCalled();
    });
});

describe('createHReportBridge - filters', () => {
    async function initFilterWithDatePart(condition, datePart = 'individual') {
        store.reset([
            {
                id: 't1',
                children: [
                    {
                        alias: 'order_date',
                        column: { id: 'col-date', name: 'order_date' },
                        ...(datePart ? { datePart } : {}),
                    },
                ],
            },
        ]);
        const reportModel = makeReportModel({
            detailedColumns: [makeDetailed('order_date', 'col-date')],
            filters: [
                {
                    alias: 'order_date',
                    column: { id: 'col-date', name: 'order_date' },
                    condition,
                    values: ['2024'],
                },
            ],
        });
        await initBridgeWithModel(reportModel, {
            reportMetadata: { metadata: { name: 'sales-meta' } },
        });
    }

    test('creates a metadata filter with condition, values and alias', async () => {
        const reportModel = makeReportModel({
            detailedColumns: [makeDetailed('region', 'col-region')],
            filters: [
                { alias: 'Zone', column: { id: 'col-region', name: 'region' }, condition: 'EQUALS', values: ['EMEA'] },
            ],
        });
        // The filter alias Zone will be copied via getFieldToAdd as alias, and id as col-region
        await initBridgeWithModel(reportModel, {
            reportMetadata: { metadata: { name: 'sales-meta' } },
        });

        expect(createFilter).toHaveBeenCalledWith(
            expect.objectContaining({
                uid: 'gen-1',
                columnID: 'col-region',
                from: 'metadata',
                alias: 'region', // from tables column alias
                undoRedoAction: true,
            })
        );
        expect(changeFilterCondition).toHaveBeenCalledWith({
            uid: 'gen-1',
            condition: 'EQUALS',
            undoRedoAction: true,
        });
        expect(changeFilterValue).toHaveBeenCalledWith({
            value: ['EMEA'],
            uid: 'gen-1',
            reportId: REPORT_ID,
            undoRedoAction: true,
        });
        // updateFilterAlias uses filterField.alias which is Zone (filter's alias)
        expect(updateFilterAlias).toHaveBeenCalledWith({
            uid: 'gen-1',
            alias: 'Zone',
            reportId: REPORT_ID,
            undoRedoAction: true,
        });
    });

    test.each(['IS_ONE_OF', 'IS_NOT_ONE_OF'])(
        'uses select date values for date-part filters with %s',
        async (condition) => {
            await initFilterWithDatePart(condition);

            expect(updateFilter).toHaveBeenCalledWith(
                expect.objectContaining({
                    uid: 'gen-1',
                    columnID: 'col-date',
                    datePart: 'individual',
                    dateValuesType: 'select',
                    condition,
                    reportId: REPORT_ID,
                    undoRedoAction: true,
                })
            );
            expect(changeFilterCondition).not.toHaveBeenCalled();
        }
    );

    test('keeps the regular condition update for date-part filters outside IS_ONE_OF variants', async () => {
        await initFilterWithDatePart('EQUALS');

        expect(changeFilterCondition).toHaveBeenCalledWith({
            uid: 'gen-1',
            condition: 'EQUALS',
            undoRedoAction: true,
        });
        expect(updateFilter).not.toHaveBeenCalled();
    });

    test('keeps the regular condition update for non-date-part IS_ONE_OF filters', async () => {
        await initFilterWithDatePart('IS_ONE_OF', null);

        expect(changeFilterCondition).toHaveBeenCalledWith({
            uid: 'gen-1',
            condition: 'IS_ONE_OF',
            undoRedoAction: true,
        });
        expect(updateFilter).not.toHaveBeenCalled();
    });

    test('ignores unknown filter conditions', async () => {
        const reportModel = makeReportModel({
            detailedColumns: [makeDetailed('region', 'col-region')],
            filters: [{ alias: 'region', column: { id: 'col-region', name: 'region' }, condition: 'NOPE', values: ['x'] }],
        });
        await initBridgeWithModel(reportModel, {
            reportMetadata: { metadata: { name: 'sales-meta' } },
        });

        expect(createFilter).toHaveBeenCalled();
        expect(changeFilterCondition).not.toHaveBeenCalled();
        expect(changeFilterValue).toHaveBeenCalled();
    });

    test('applies custom condition for CUSTOM filters', async () => {
        const reportModel = makeReportModel({
            detailedColumns: [makeDetailed('region', 'col-region')],
            filters: [
                {
                    alias: 'region',
                    column: { id: 'col-region', name: 'region' },
                    condition: 'CUSTOM',
                    customCondition: 'region = "EMEA"',
                },
            ],
        });
        await initBridgeWithModel(reportModel, {
            reportMetadata: { metadata: { name: 'sales-meta' } },
        });

        expect(changeFilterCondition).toHaveBeenCalledWith({
            uid: 'gen-1',
            condition: 'CUSTOM',
            undoRedoAction: true,
        });
        expect(updateCustomCondition).toHaveBeenCalledWith({
            uid: 'gen-1',
            customCondition: 'region = "EMEA"',
            undoRedoAction: true,
        });
    });

    test('preserves isCustomValue and encloseInQuotes for SQL expression bounds', async () => {
        const reportModel = makeReportModel({
            detailedColumns: [makeDetailed('order_date', 'col-date')],
            filters: [
                {
                    alias: 'order_date',
                    column: { id: 'col-date', name: 'order_date' },
                    condition: 'CUSTOM',
                    customCondition: '>=',
                    isCustomValue: true,
                    encloseInQuotes: false,
                    values: ["DATETRUNC('QUARTER', CURRENT_DATE)"],
                },
            ],
        });
        await initBridgeWithModel(reportModel, {
            reportMetadata: { metadata: { name: 'sales-meta' } },
        });

        expect(updateCustomCondition).toHaveBeenCalledWith({
            uid: 'gen-1',
            customCondition: '>=',
            undoRedoAction: true,
        });
        expect(updateFilter).toHaveBeenCalledWith(
            expect.objectContaining({
                uid: 'gen-1',
                reportId: REPORT_ID,
                isCustomValue: true,
                encloseInQuotes: false,
                undoRedoAction: true,
            })
        );
        expect(updateAnchorDate).not.toHaveBeenCalled();
    });

    test('dispatches the relative anchor for an isRelative filter', async () => {
        const reportModel = makeReportModel({
            detailedColumns: [makeDetailed('travel_date', 'col-date')],
            filters: [
                {
                    alias: 'travel_date',
                    column: { id: 'col-date', name: 'travel_date' },
                    condition: 'IS_BETWEEN',
                    isRelative: true,
                    values: ['year-1', 'today'],
                },
            ],
        });
        await initBridgeWithModel(reportModel, {
            reportMetadata: { metadata: { name: 'sales-meta' } },
        });

        expect(changeFilterValue).not.toHaveBeenCalled();
        expect(updateAnchorDate).toHaveBeenCalledWith(expect.objectContaining({
            uid: 'gen-1',
            reportId: REPORT_ID,
            anchorDateData: expect.objectContaining({
                relativePart: 'year',
                value: 1,
                direction: 'last',
                active: 3,
                isAnchor: false,
            }),
        }));
    });

    test('adds db-function backed filters as temporary columns then removes them', async () => {
        const reportModel = makeReportModel({
            detailedColumns: [makeDetailed('order_date', 'col-date')],
            filters: [
                { alias: 'order_date', column: { id: 'col-date', name: 'order_date' }, databaseFunction: 'YEAR', condition: 'EQUALS' },
            ],
        });
        await initBridgeWithModel(reportModel, {
            reportMetadata: { metadata: { name: 'sales-meta' } },
        });

        expect(addFieldToCanvas).toHaveBeenCalledWith(
            expect.objectContaining({ addedAs: 'column', id: 'gen-1', undoRedoAction: true })
        );
        expect(saveDataBaseFunction).toHaveBeenCalledTimes(1);
        expect(saveDataBaseFunction.mock.calls[0][0].editingField).toEqual(
            expect.objectContaining({ id: 'gen-1', functionsDefinition: 'YEAR' })
        );
        expect(createFilter).toHaveBeenCalledWith(
            expect.objectContaining({
                uid: 'gen-1',
                reportId: REPORT_ID,
                functionsDefinition: 'YEAR',
                undoRedoAction: true,
            })
        );
        expect(removeFieldFromCanvas).toHaveBeenCalledWith({
            field: expect.objectContaining({ id: 'gen-1' }),
            undoRedoAction: true,
        });

        const report = store.ensureReport(REPORT_ID);
        expect(report.fields).toHaveLength(0);
    });

    test('reports no access for filters that reference a table hidden by metadata security', async () => {
        const reportModel = makeReportModel({
            detailedColumns: [makeDetailed('region', 'col-region')],
            filters: [{
                alias: 'missing',
                column: { id: 'missing-col', name: 'restricted_table.missing_column' },
                condition: 'EQUALS',
                values: ['x'],
            }],
        });
        await initBridgeWithModel(reportModel, {
            reportMetadata: { metadata: { name: 'sales-meta' } },
        });

        // A filter over a hidden table must not be dropped silently: that would
        // run the report without the restriction the filter was meant to apply.
        expect(createFilter).not.toHaveBeenCalled();
        expect(changeFilterCondition).not.toHaveBeenCalled();
        expect(changeFilterValue).not.toHaveBeenCalled();
        expect(updateFilterAlias).not.toHaveBeenCalled();
        expect(generateReport).not.toHaveBeenCalled();
        expect(loadReportData).toHaveBeenCalledWith(expect.objectContaining({
            reportData: expect.objectContaining({ invalid: true }),
        }));
    });

    test('skips an unresolved filter on a visible table instead of blocking the report', async () => {
        // The table is visible in metadata, only the column is missing from the
        // model, so this must not be treated as an access restriction.
        store.reset([
            {
                id: 't1',
                name: 'travel_details',
                alias: 'travel_details',
                children: [
                    { alias: 'region', column: { id: 'col-region', name: 'region' } },
                ],
            },
        ]);
        const reportModel = makeReportModel({
            detailedColumns: [makeDetailed('region', 'col-region')],
            filters: [{
                alias: 'missing',
                column: { id: 'missing-col', name: 'travel_details.missing_column' },
                condition: 'EQUALS',
                values: ['x'],
            }],
        });
        await initBridgeWithModel(reportModel, {
            reportMetadata: { metadata: { name: 'sales-meta' } },
        });

        // The table is visible, so this is a model/metadata mismatch rather than
        // an access restriction. Skip only this filter and keep the report.
        expect(createFilter).not.toHaveBeenCalled();
        expect(generateReport).toHaveBeenCalled();
        expect(loadReportData).not.toHaveBeenCalledWith(expect.objectContaining({
            reportData: expect.objectContaining({ invalid: true }),
        }));
    });

    test('resolves date/time filters when model and metadata ids differ by type', async () => {
        store.reset([
            {
                id: 't1',
                children: [
                    {
                        alias: 'travel_date',
                        column: { id: '23779', name: 'travel_date' },
                    },
                ],
            },
        ]);
        const reportModel = makeReportModel({
            filters: [{
                alias: 'Year',
                label: 'Year',
                column: {
                    id: 23779,
                    name: 'sampletraveldata.public.travel_details.travel_date',
                },
                condition: 'IS_BETWEEN',
                values: ['year', 'year'],
                isRelative: true,
            }],
        });

        await initBridgeWithModel(reportModel, {
            reportMetadata: { metadata: { name: 'sales-meta' } },
        });

        expect(createFilter).toHaveBeenCalledWith(expect.objectContaining({
            uid: 'gen-1',
            columnID: '23779',
            from: 'metadata',
        }));
        expect(generateReport).toHaveBeenCalled();
        expect(loadReportData).not.toHaveBeenCalledWith(expect.objectContaining({
            reportData: expect.objectContaining({ invalid: true }),
        }));
    });

    test('resolves date/time filters from a dotted column name when the model has no id', async () => {
        store.reset([
            {
                id: 't1',
                children: [
                    {
                        alias: 'travel_date',
                        column: { id: '23779', name: 'travel_date' },
                    },
                ],
            },
        ]);
        const reportModel = makeReportModel({
            filters: [{
                alias: 'Year',
                column: {
                    name: 'sampletraveldata.public.travel_details.travel_date',
                },
                condition: 'IS_ONE_OF',
                values: ['year', 'year-1'],
                isRelative: true,
            }],
        });

        await initBridgeWithModel(reportModel, {
            reportMetadata: { metadata: { name: 'sales-meta' } },
        });

        expect(createFilter).toHaveBeenCalledWith(expect.objectContaining({
            uid: 'gen-1',
            columnID: '23779',
            from: 'metadata',
        }));
        expect(generateReport).toHaveBeenCalled();
        expect(loadReportData).not.toHaveBeenCalledWith(expect.objectContaining({
            reportData: expect.objectContaining({ invalid: true }),
        }));
    });

    test('calls eventUpdater on filter creation (is mocked if store has filter)', async () => {
        // To trigger eventUpdater, we need getFilterById to return something.
        // Our store does not automatically store filters, but we can mock that
        // getReportById returns a report with filters containing the created uid
        const eventUpdater = jest.fn();
        const originalGetReportById = store.bridgeUtils.getReportById.getMockImplementation();
        // Make getReportById return a report that already has the filter to trigger eventUpdater path
        // Simpler: we patch getReportById to return filters after createFilter
        const mockReport = store.ensureReport(REPORT_ID);
        mockReport.filters = [{ uid: 'gen-1', alias: 'region' }];
        store.bridgeUtils.getReportById.mockImplementation((dispatchArg, reportId) => {
            const r = store.state.reports.find((item) => item.id === reportId) || {};
            // ensure filters include gen-1 when asked
            if (r.id === REPORT_ID && !r.filters.find(f => f.uid === 'gen-1')) {
                r.filters.push({ uid: 'gen-1', alias: 'region' });
            }
            return r;
        });

        const reportModel = makeReportModel({
            detailedColumns: [makeDetailed('region', 'col-region')],
            filters: [{ alias: 'region', column: { id: 'col-region', name: 'region' }, condition: 'EQUALS', values: ['EMEA'] }],
        });
        const bridge = buildBridge({ reportModel, reportMetadata: { metadata: { name: 'x' } }, eventUpdater });
        await bridge.init();
        await flushPromises();

        expect(eventUpdater).toHaveBeenCalledWith(expect.objectContaining({ event: 'add_filter', hreportId: REPORT_ID }));

        store.bridgeUtils.getReportById.mockImplementation(originalGetReportById);
    });

    test('uses interactions.filters via loadReportFilters instead of addFilters', async () => {
        const reportModel = makeReportModel({
            detailedColumns: [makeDetailed('region', 'col-region')],
            filters: [{ alias: 'region', column: { id: 'col-region', name: 'region' }, condition: 'EQUALS', values: ['EMEA'] }],
        });
        const interactions = { filters: [{ uid: 'f1', column: 'col-region', condition: 'EQUALS' }] };
        await initBridgeWithModel(reportModel, {
            reportMetadata: { metadata: { name: 'sales-meta' } },
            interactions,
        });

        expect(loadReportFilters).toHaveBeenCalledWith({
            reportId: REPORT_ID,
            filters: interactions.filters,
            undoRedoAction: true,
        });
        expect(createFilter).not.toHaveBeenCalled();
    });
});

describe('createHReportBridge - viz types and marks', () => {
    test('dispatches the vf template code when provided (base64 decoded)', async () => {
        const reportModel = makeReportModel({
            vfTemplate: '<vf>chart</vf>',
        });
        await initBridgeWithModel(reportModel, {
            reportMetadata: { metadata: { name: 'sales-meta' } },
        });

        expect(updateCustomChart).toHaveBeenCalledWith({ code: '<vf>chart</vf>', undoRedoAction: true });
    });

    test('maps mark and sub viz types', async () => {
        const reportModel = makeReportModel({
            mark: 'KPI',
            viz: 'bar',
        });
        await initBridgeWithModel(reportModel, {
            reportMetadata: { metadata: { name: 'sales-meta' } },
        });

        expect(updateSubVizType).toHaveBeenCalledWith({
            value: '_all_',
            name: 'bar',
            id: 'mark-all-id',
            undoRedoAction: true,
        });
        expect(updateSelectedType).toHaveBeenCalledWith({ selectedType: 'Card', undoRedoAction: true });
    });

    test('maps InstantBI Grid Table picker label to S2Chart', async () => {
        const reportModel = makeReportModel({
            mark: 'Grid Table',
            viz: 'Grid table',
        });
        await initBridgeWithModel(reportModel, {
            reportMetadata: { metadata: { name: 'sales-meta' } },
        });
        expect(updateSelectedType).toHaveBeenCalledWith({ selectedType: 'S2Chart', undoRedoAction: true });
    });

    test('maps InstantBI Maps picker label to MapChart', async () => {
        const reportModel = makeReportModel({
            mark: 'Maps',
            viz: 'Heatmap',
        });
        await initBridgeWithModel(reportModel, {
            reportMetadata: { metadata: { name: 'sales-meta' } },
        });
        expect(updateSelectedType).toHaveBeenCalledWith({ selectedType: 'MapChart', undoRedoAction: true });
    });

    test('stamps geographicType from geographicRoles onto the map dimension', async () => {
        store.reset([
            {
                id: 't1',
                children: [
                    { alias: 'destination', column: { id: '1071', name: 'destination' } },
                    { alias: 'travel_cost', column: { id: '1072', name: 'travel_cost' } },
                ],
            },
        ]);
        const reportModel = makeReportModel({
            rows: ['Client Destination'],
            columns: ['Travel Cost'],
            mark: 'Maps',
            viz: 'Heatmap',
            detailedColumns: [
                makeDetailed('Client Destination', '1071', {
                    column: {
                        name: 'sampletraveldata.public.travel_details.destination',
                        id: '1071',
                    },
                }),
                makeDetailed('Travel Cost', '1072', {
                    aggregate: true,
                    aggregateList: ['db.generic.aggregate.sum'],
                    column: {
                        name: 'sampletraveldata.public.travel_details.travel_cost',
                        id: '1072',
                    },
                }),
            ],
        });
        reportModel.viz_model.properties = {
            geographicRoles: { 'Client Destination': 'city' },
        };
        await initBridgeWithModel(reportModel, {
            reportMetadata: { metadata: { name: 'travel-meta' } },
        });

        expect(addFieldToCanvas).toHaveBeenCalledWith(
            expect.objectContaining({
                addedAs: 'row',
                geographicType: 'city',
                column: expect.objectContaining({ id: '1071' }),
                undoRedoAction: true,
            })
        );
        expect(updateFieldAlias).toHaveBeenCalledWith({
            id: 'gen-2',
            alias: 'Client Destination',
            undoRedoAction: true,
        });
        const measureCall = addFieldToCanvas.mock.calls.find(
            ([payload]) => payload.column && payload.column.id === '1072'
        );
        expect(measureCall[0].geographicType).toBeUndefined();
    });

    test('plots two measures on a grid-chart dual axis with mark and color', async () => {
        store.reset([
            {
                id: 't1',
                children: [
                    { alias: 'region', column: { id: 'col-region', name: 'region' } },
                    { alias: 'sales', column: { id: 'col-sales', name: 'sales' } },
                    { alias: 'cost', column: { id: 'col-cost', name: 'cost' } },
                ],
            },
        ]);
        const reportModel = makeReportModel({
            columns: ['region'],
            rows: ['sales', 'cost'],
            mark: 'Grid Chart',
            viz: 'Bar',
            detailedColumns: [
                makeDetailed('region', 'col-region'),
                makeDetailed('sales', 'col-sales', {
                    aggregate: true,
                    aggregateList: ['db.generic.aggregate.sum'],
                }),
                makeDetailed('cost', 'col-cost', {
                    aggregate: true,
                    aggregateList: ['db.generic.aggregate.sum'],
                }),
            ],
        });
        reportModel.viz_model.chart.dualaxis = true;
        reportModel.viz_model.chart.measures = [
            { field: 'sales', viz: 'Bar', color: '#5B8FF9' },
            { field: 'cost', viz: 'Arc', color: '#E8684A' },
        ];
        const eventUpdater = jest.fn();
        await initBridgeWithModel(reportModel, {
            reportMetadata: { metadata: { name: 'sales-meta' } },
            eventUpdater,
        });

        expect(updateSelectedType).toHaveBeenCalledWith({
            selectedType: 'GridChart',
            undoRedoAction: true,
        });
        expect(toggleCombineCharts).toHaveBeenCalledWith({
            reportId: REPORT_ID,
            undoRedoAction: true,
        });
        expect(updateSubVizType).toHaveBeenCalledWith(expect.objectContaining({
            value: 'sales',
            name: 'bar',
            seriesColor: '#5B8FF9',
            undoRedoAction: true,
        }));
        expect(updateSubVizType).toHaveBeenCalledWith(expect.objectContaining({
            value: 'cost',
            name: 'line',
            seriesColor: '#E8684A',
            undoRedoAction: true,
        }));
        expect(addFieldToCanvas).toHaveBeenCalledWith(expect.objectContaining({
            defaultFunction: 'db.generic.aggregate.sum',
            column: expect.objectContaining({ id: 'col-sales' }),
            undoRedoAction: true,
        }));
        expect(eventUpdater).toHaveBeenCalledWith(expect.objectContaining({
            event: 'change_viz',
            data: expect.objectContaining({ selectedType: 'GridChart', dualaxis: true }),
        }));
    });

    test('assigns palette series colors from the bridge when measure color is empty', async () => {
        store.reset([
            {
                id: 't1',
                children: [
                    { alias: 'region', column: { id: 'col-region', name: 'region' } },
                    { alias: 'sales', column: { id: 'col-sales', name: 'sales' } },
                    { alias: 'cost', column: { id: 'col-cost', name: 'cost' } },
                ],
            },
        ]);
        const reportModel = makeReportModel({
            columns: ['region'],
            rows: ['sales', 'cost'],
            mark: 'Grid Chart',
            viz: 'Bar',
            detailedColumns: [
                makeDetailed('region', 'col-region'),
                makeDetailed('sales', 'col-sales', {
                    aggregate: true,
                    aggregateList: ['db.generic.aggregate.sum'],
                }),
                makeDetailed('cost', 'col-cost', {
                    aggregate: true,
                    aggregateList: ['db.generic.aggregate.sum'],
                }),
            ],
        });
        reportModel.viz_model.chart.dualaxis = true;
        reportModel.viz_model.chart.measures = [
            { field: 'sales', viz: 'Bar', color: '  ' },
            { field: 'cost', viz: 'Line' },
        ];
        await initBridgeWithModel(reportModel, {
            reportMetadata: { metadata: { name: 'sales-meta' } },
        });

        expect(updateSubVizType).toHaveBeenCalledWith(expect.objectContaining({
            value: 'sales',
            name: 'bar',
            seriesColor: '#5B8FF9',
            undoRedoAction: true,
        }));
        expect(updateSubVizType).toHaveBeenCalledWith(expect.objectContaining({
            value: 'cost',
            name: 'line',
            seriesColor: '#5AD8A6',
            undoRedoAction: true,
        }));
    });

    test('calls eventUpdater on viz change', async () => {
        const eventUpdater = jest.fn();
        const reportModel = makeReportModel({
            mark: 'KPI',
            viz: 'bar',
        });
        await initBridgeWithModel(reportModel, {
            reportMetadata: { metadata: { name: 'sales-meta' } },
            eventUpdater,
        });
        expect(eventUpdater).toHaveBeenCalledWith({
            hreportId: REPORT_ID,
            event: 'change_viz',
            data: { selectedType: 'Card', subVizType: 'bar', dualaxis: false },
        });
    });

    test('overrides viz with interactions', async () => {
        const reportModel = makeReportModel({
            mark: 'KPI',
            viz: 'bar',
        });
        const interactions = { selectedType: 'Table', subVizType: 'line' };
        await initBridgeWithModel(reportModel, {
            reportMetadata: { metadata: { name: 'sales-meta' } },
            interactions,
        });
        expect(updateSelectedType).toHaveBeenCalledWith({
            selectedType: 'Table',
            undoRedoAction: true,
        });
        expect(updateSubVizType).toHaveBeenCalledWith(
            expect.objectContaining({ name: 'line', undoRedoAction: true })
        );
    });

    test('does not map unknown chart types', async () => {
        const reportModel = makeReportModel({
            mark: 'WeirdType',
            viz: 'bar',
        });
        await initBridgeWithModel(reportModel, {
            reportMetadata: { metadata: { name: 'sales-meta' } },
        });

        expect(updateSubVizType).toHaveBeenCalled();
        expect(updateSelectedType).not.toHaveBeenCalled();
    });

    test('skips sub viz update when report has no _all_ mark', async () => {
        store.reset(defaultTables());
        const report = store.ensureReport(REPORT_ID);
        report.marksList = [];

        const reportModel = makeReportModel({
            mark: 'KPI',
            viz: 'bar',
        });
        // need to ensure registration creates report with empty marksList stays empty
        // Our before init, report already exists with empty marksList, checkReportsAvailable will be true -> addNewReport creates another report?
        // To keep single report with empty marksList, reset and manually adjust after registration
        // Simpler: mock getReportById to return report with empty marksList for viz step
        const originalImpl = store.bridgeUtils.getReportById.getMockImplementation();
        store.bridgeUtils.getReportById.mockImplementation((d, id) => {
            if (id === REPORT_ID) return { ...store.state.reports.find(r => r.id === id), marksList: [] };
            return store.state.reports.find(r => r.id === id) || {};
        });

        await initBridgeWithModel(reportModel, {
            reportMetadata: { metadata: { name: 'sales-meta' } },
        });

        expect(updateSubVizType).not.toHaveBeenCalled();
        expect(updateSelectedType).toHaveBeenCalledWith({
            selectedType: 'Card',
            undoRedoAction: true,
        });

        store.bridgeUtils.getReportById.mockImplementation(originalImpl);
    });

    test('vizType is lowercased', async () => {
        const reportModel = makeReportModel({
            mark: 'Chart',
            viz: 'BAR',
        });
        await initBridgeWithModel(reportModel, {
            reportMetadata: { metadata: { name: 'sales-meta' } },
        });
        expect(updateSubVizType).toHaveBeenCalledWith(
            expect.objectContaining({ name: 'bar', undoRedoAction: true })
        );
    });
});

describe('createHReportBridge - display report and completion', () => {
    test('passes merged active report and user to generateReport and completes on success', async () => {
        const onComplete = jest.fn();
        const reportModel = makeReportModel({});
        await initBridgeWithModel(reportModel, {
            reportMetadata: { metadata: { name: 'sales-meta' } },
            onComplete,
        });

        expect(generateReport).toHaveBeenCalledTimes(1);
        const [payload, usedDispatch, successCallback] = generateReport.mock.calls[0];
        expect(payload).toEqual(expect.objectContaining({ id: REPORT_ID }));
        expect(payload.user).toEqual(store.state.user);
        expect(usedDispatch).toBe(dispatch);
        expect(typeof successCallback).toBe('function');

        successCallback();
        expect(onComplete).toHaveBeenCalledWith(true, expect.objectContaining({ id: REPORT_ID }));
    });

    test('turns the Visualization title on from the Instant BI chart title before the chart is drawn', async () => {
        const reportModel = makeReportModel({});
        reportModel.viz_model.properties = { title: 'Model title' };
        await initBridgeWithModel(reportModel, {
            reportMetadata: { metadata: { name: 'sales-meta' } },
            semanticDetails: { vizDetails: { vf_title: 'Travel data' } },
            setChartTitle: true,
        });

        expect(updateReportProperty).toHaveBeenCalledWith({
            properties: {
                title: expect.objectContaining({
                    show: true,
                    value: 'Travel data',
                    alignment: 'left',
                    fontSize: 14,
                    fontWeight: 600,
                }),
            },
        });
        expect(updateReportProperty.mock.invocationCallOrder[0]).toBeLessThan(
            generateReport.mock.invocationCallOrder[0]
        );
    });

    test('leaves the Visualization title alone unless Slash asked for it', async () => {
        const reportModel = makeReportModel({});
        reportModel.viz_model.properties = { title: 'Model title' };
        await initBridgeWithModel(reportModel, {
            reportMetadata: { metadata: { name: 'sales-meta' } },
            semanticDetails: { vizDetails: { vf_title: 'Travel data' } },
        });

        expect(updateReportProperty).not.toHaveBeenCalled();
    });
});

describe('createHReportBridge - hreport loading poller', () => {
    let successCallback;

    beforeEach(async () => {
        const reportModel = makeReportModel({});
        await initBridgeWithModel(reportModel, {
            reportMetadata: { metadata: { name: 'sales-meta' } },
        });
        [[, , successCallback]] = generateReport.mock.calls;
        successCallback();
        jest.clearAllMocks();
    });

    test('starts polling and clears loading flag once report is flagged as loading', () => {
        store.ensureReport(REPORT_ID).hreportLoading = true;

        jest.advanceTimersByTime(2000);

        expect(setHReportLoading).toHaveBeenCalledTimes(1);
        expect(setHReportLoading).toHaveBeenCalledWith({
            reportId: REPORT_ID,
            loading: false,
            undoRedoAction: true,
        });

        jest.advanceTimersByTime(6000);
        expect(setHReportLoading).toHaveBeenCalledTimes(1);
    });

    test('stops without dispatching when report has no loading flag (interval clears after first tick)', () => {
        store.ensureReport(REPORT_ID).hreportLoading = false;
        jest.advanceTimersByTime(2000);
        expect(setHReportLoading).not.toHaveBeenCalled();
        jest.advanceTimersByTime(11000);
        expect(setHReportLoading).not.toHaveBeenCalled();
    });
});

describe('createHReportBridge - init with metadataInfo (async load)', () => {
    test('loads metadata via openMetadata and builds the report from it', async () => {
        const reportModel = makeReportModel({
            columns: ['region'],
            detailedColumns: [makeDetailed('region', 'col-region')],
            location: '/reports',
            metadataFileName: 'meta.json',
        });
        const bridge = buildBridge({ reportModel });
        await bridge.init();
        await flushPromises();
        // need to flush the async getMetadataUsingInfo which calls openMetadata
        // openMetadata is mocked async, so flush again
        await flushPromises();

        expect(openMetadata).toHaveBeenCalledWith(
            { location: '/reports', metadataFileName: 'meta.json' },
            dispatch
        );
        expect(loadMetadata).not.toHaveBeenCalled();
        expect(addFieldToCanvas).toHaveBeenCalledWith(
            expect.objectContaining({ addedAs: 'column', alias: 'region', undoRedoAction: true })
        );
        expect(generateReport).toHaveBeenCalled();
    });

    test('routes empty reportMetadata objects through the async branch', async () => {
        const reportModel = makeReportModel({
            columns: ['region'],
            detailedColumns: [makeDetailed('region', 'col-region')],
            location: '/reports',
            metadataFileName: 'meta.json',
        });
        const bridge = buildBridge({ reportModel, reportMetadata: {} });
        await bridge.init();
        await flushPromises();
        await flushPromises();

        expect(openMetadata).toHaveBeenCalled();
        expect(loadMetadata).not.toHaveBeenCalled();
    });

    test('reports an error and rejects when metadata loading fails', async () => {
        const onError = jest.fn();
        openMetadata.mockResolvedValue({ error: { message: 'bad metadata file' } });

        const reportModel = makeReportModel({
            location: '/x',
            metadataFileName: 'y.json',
        });
        const bridge = buildBridge({
            reportModel,
            onError,
        });

        await expect(bridge.init()).rejects.toThrow('bad metadata file');

        expect(onError).toHaveBeenCalledWith({ error: { message: 'bad metadata file' } });
        expect(generateReport).not.toHaveBeenCalled();
        expect(addFieldToCanvas).not.toHaveBeenCalled();
        expect(openMetadata).toHaveBeenCalled();
    });

    test('reports an error without throwing when no metadata comes back', async () => {
        const onError = jest.fn();
        openMetadata.mockResolvedValue(null);

        const reportModel = makeReportModel({
            location: '/x',
            metadataFileName: 'y.json',
        });
        const bridge = buildBridge({
            reportModel,
            onError,
        });

        await bridge.init();
        await flushPromises();
        await flushPromises();

        expect(onError).toHaveBeenCalledWith({ error: true });
        expect(generateReport).not.toHaveBeenCalled();
        expect(addFieldToCanvas).not.toHaveBeenCalled();
    });

    test('calls openMetadata even when metadataInfo has empty strings (isEmpty check on non-empty object)', async () => {
        const reportModel = makeReportModel({
            // no location/metadataFileName -> still {location:'', metadataFileName:''} which is not empty per lodash
        });
        const bridge = buildBridge({ reportModel });
        await bridge.init();
        await flushPromises();
        expect(openMetadata).toHaveBeenCalledWith({ location: '', metadataFileName: '' }, dispatch);
        expect(generateReport).toHaveBeenCalled();
    });
});

describe('createHReportBridge - undoRedoAction flag', () => {
    test('marks metadata, field, filter, viz, options and editor actions as non-undoable', async () => {
        store.reset([
            {
                id: 't1',
                children: [
                    { alias: 'region', column: { id: 'col-region', name: 'region' } },
                    { alias: 'revenue', column: { id: 'col-revenue', name: 'revenue' } },
                    { alias: 'order_date', column: { id: 'col-date', name: 'order_date' } },
                ],
            },
        ]);
        const reportModel = makeReportModel({
            columns: ['region', 'revenue'],
            detailedColumns: [
                makeDetailed('region', 'col-region'),
                makeDetailed('revenue', 'col-revenue', {
                    aggregate: true,
                    aggregateList: ['SUM'],
                    order: 'asc',
                }),
                makeDetailed('order_date', 'col-date', {
                    hidden: true,
                    includeInResultset: true,
                }),
            ],
            groupBy: [{ column: 'region' }],
            filters: [
                {
                    alias: 'region',
                    column: { id: 'col-region', name: 'region' },
                    condition: 'EQUALS',
                    values: ['EMEA'],
                },
                {
                    alias: 'order_date',
                    column: { id: 'col-date', name: 'order_date' },
                    condition: 'CUSTOM',
                    customCondition: '>=',
                    isCustomValue: true,
                    encloseInQuotes: false,
                    values: ['CURRENT_DATE'],
                },
            ],
            vfTemplate: '<vf>chart</vf>',
            mark: 'KPI',
            viz: 'bar',
            limitBy: 50,
            filterExpression: ['region = "EMEA"'],
        });

        await initBridgeWithModel(reportModel, {
            reportMetadata: { metadata: { name: 'sales-meta' } },
        });

        expectEveryActionPayloadToSkipUndoRedo();
        expect(loadIntialReport).toHaveBeenCalledWith(
            expect.objectContaining({ undoRedoAction: true })
        );
        expect(updateCanvasField).toHaveBeenCalledWith(
            expect.objectContaining({ undoRedoAction: true })
        );
        expect(changeOptions).toHaveBeenCalledWith(
            expect.objectContaining({ undoRedoAction: true })
        );
        expect(changeEditorContent).toHaveBeenCalledWith(
            expect.objectContaining({ undoRedoAction: true })
        );
        expect(applyReportScripts).toHaveBeenCalledWith({ undoRedoAction: true });
        expect(addNewReport).not.toHaveBeenCalled();
        expect(removeFieldFromCanvas).not.toHaveBeenCalled();
        expect(loadReportFilters).not.toHaveBeenCalled();
        expect(toggleCombineCharts).not.toHaveBeenCalled();
    });

    test('marks interaction filters and dual-axis actions as non-undoable', async () => {
        store.reset([
            {
                id: 't1',
                children: [
                    { alias: 'region', column: { id: 'col-region', name: 'region' } },
                    { alias: 'sales', column: { id: 'col-sales', name: 'sales' } },
                    { alias: 'cost', column: { id: 'col-cost', name: 'cost' } },
                ],
            },
        ]);
        const reportModel = makeReportModel({
            columns: ['region'],
            rows: ['sales', 'cost'],
            mark: 'Grid Chart',
            viz: 'Bar',
            detailedColumns: [
                makeDetailed('region', 'col-region'),
                makeDetailed('sales', 'col-sales', {
                    aggregate: true,
                    aggregateList: ['db.generic.aggregate.sum'],
                }),
                makeDetailed('cost', 'col-cost', {
                    aggregate: true,
                    aggregateList: ['db.generic.aggregate.sum'],
                }),
            ],
        });
        reportModel.viz_model.chart.dualaxis = true;
        reportModel.viz_model.chart.measures = [
            { field: 'sales', viz: 'Bar' },
            { field: 'cost', viz: 'Line' },
        ];
        const interactions = {
            filters: [{ uid: 'f1', column: 'col-region', condition: 'EQUALS' }],
        };

        await initBridgeWithModel(reportModel, {
            reportMetadata: { metadata: { name: 'sales-meta' } },
            interactions,
        });

        expectEveryActionPayloadToSkipUndoRedo();
        expect(loadReportFilters).toHaveBeenCalledWith(
            expect.objectContaining({ undoRedoAction: true })
        );
        expect(toggleCombineCharts).toHaveBeenCalledWith(
            expect.objectContaining({ undoRedoAction: true })
        );
        expect(updateSubVizType).toHaveBeenCalledWith(
            expect.objectContaining({ undoRedoAction: true })
        );
        expect(updateSelectedType).toHaveBeenCalledWith(
            expect.objectContaining({ undoRedoAction: true })
        );
        expect(createFilter).not.toHaveBeenCalled();
    });

    test('marks report registration and loading reset actions as non-undoable', async () => {
        store.ensureReport('existing-report');
        const reportModel = makeReportModel({});
        await initBridgeWithModel(reportModel, {
            reportMetadata: { metadata: { name: 'sales-meta' } },
        });

        expect(addNewReport).toHaveBeenCalledWith(
            expect.objectContaining({ undoRedoAction: true })
        );
        expect(loadIntialReport).not.toHaveBeenCalled();

        const [, , successCallback] = generateReport.mock.calls[0];
        successCallback();
        store.ensureReport(REPORT_ID).hreportLoading = true;
        jest.advanceTimersByTime(2000);

        expect(setHReportLoading).toHaveBeenCalledWith(
            expect.objectContaining({ undoRedoAction: true })
        );
    });
});

describe('createHReportBridge - undo grouping', () => {
    test('tags every action in one bridge run with the same undo group', async () => {
        store.ensureReport('existing-report');
        const reportModel = makeReportModel({
            columns: ['region'],
            detailedColumns: [makeDetailed('region', 'col-region')],
        });
        await initBridgeWithModel(reportModel, {
            reportMetadata: { metadata: { tables: defaultTables() } },
            undoGroup: 'explore-group-1',
        });

        const actions = dispatch.mock.calls
            .map(([action]) => action)
            .filter((action) => action && typeof action === 'object');

        expect(actions.length).toBeGreaterThan(0);
        actions.forEach((action) => {
            expect(action.meta).toEqual(expect.objectContaining({ undoGroup: 'explore-group-1' }));
        });
        // Registration is grouped too, so undo can remove the tab the bridge opened.
        expect(actions.some((action) => action.type === 'ADD_NEW_REPORT')).toBe(true);
    });

    test('leaves actions untouched when no undo group is passed', async () => {
        store.ensureReport('existing-report');
        const reportModel = makeReportModel({
            columns: ['region'],
            detailedColumns: [makeDetailed('region', 'col-region')],
        });
        await initBridgeWithModel(reportModel, {
            reportMetadata: { metadata: { tables: defaultTables() } },
        });

        const actions = dispatch.mock.calls
            .map(([action]) => action)
            .filter((action) => action && typeof action === 'object');

        expect(actions.length).toBeGreaterThan(0);
        actions.forEach((action) => {
            expect(action.meta).toBeUndefined();
        });
    });
});

describe('createHReportBridge - edge cases', () => {
    test('skips databaseFunction when it is not a string', async () => {
        const reportModel = makeReportModel({
            columns: ['region'],
            detailedColumns: [makeDetailed('region', 'col-region', { databaseFunction: { key: 'sql.sum' } })],
        });
        await initBridgeWithModel(reportModel, {
            reportMetadata: { metadata: { name: 'sales-meta' } },
        });
        expect(saveDataBaseFunction).not.toHaveBeenCalled();
        expect(addFieldToCanvas).toHaveBeenCalledTimes(1);
    });

    test('handles vfTemplate empty gracefully', async () => {
        const reportModel = makeReportModel({
            vfTemplate: '',
        });
        await initBridgeWithModel(reportModel, {
            reportMetadata: { metadata: { name: 'sales-meta' } },
        });
        expect(updateCustomChart).not.toHaveBeenCalled();
    });

    test('init does not throw when reportModel missing viz/data', async () => {
        const reportModel = { viz: {}, viz_model: {}, data_model: {} };
        await initBridgeWithModel(reportModel, {
            reportMetadata: { metadata: { name: 'sales-meta' } },
        });
        expect(generateReport).toHaveBeenCalled();
    });
});
