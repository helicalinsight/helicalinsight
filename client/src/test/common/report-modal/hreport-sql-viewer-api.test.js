import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Provider } from "react-redux";
import { createStore } from "redux";
import yaml from "js-yaml";

const mockGenerateQueryReq = jest.fn();
const mockFetchDataReq = jest.fn();
const mockOpenMetadata = jest.fn();
const mockNotifySuccess = jest.fn();
const mockNotifyError = jest.fn();
const mockNotifyWarning = jest.fn();
const mockCopyToClipboard = jest.fn(() => Promise.resolve());

jest.mock("../../../redux/reducers/hCR.reducer", () => ({
  __esModule: true,
  hcrReducer: () => ({}),
  hcrTabInitialState: {},
}));

jest.mock("../../../redux/reducers/hreport.reducer", () => ({
  __esModule: true,
  dateConditions: [],
  default: () => ({}),
}));

jest.mock("../../../base/requests", () => ({
  __esModule: true,
  default: {
    hreport: () => ({
      generateQuery: (...args) => mockGenerateQueryReq(...args),
      fetchData: (...args) => mockFetchDataReq(...args),
    }),
  },
}));

jest.mock("../../../components/hi-notifications/notify", () => () => ({
  success: (...args) => mockNotifySuccess(...args),
  error: (...args) => mockNotifyError(...args),
  warning: (...args) => mockNotifyWarning(...args),
}));

jest.mock("../../../components/common/json-editor", () => ({
  __esModule: true,
  JsonEditorPanel: ({ value, language = "json", onChange, onSave, onCopy, hasUnsavedChanges, saveTitle }) => (
    <div>
      <textarea
        data-testid="hr-json-model-editor"
        data-language={language}
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
      />
      <button
        type="button"
        data-testid="hr-json-copy"
        onClick={() => onCopy?.()}
      >
        Copy
      </button>
      <button
        type="button"
        data-testid="hr-json-apply"
        disabled={!hasUnsavedChanges}
        onClick={() => onSave?.()}
      >
        {saveTitle || "Apply"}
      </button>
    </div>
  ),
  copyToClipboard: (...args) => mockCopyToClipboard(...args),
  unwrapStatePayload: (data) => data,
}));

jest.mock("../../../components/hi-reports/utils/utilities", () => ({
  __esModule: true,
  preExecution: (report) => ({
    fields: report.fields || [],
    filters: report.filters || [],
    scripts: report.scripts || [],
    properties: report.properties || {},
  }),
  preFetch: ({ query }) => {
    if (query?.reportFormData) {
      query.reportFormData();
    }
  },
  postFetch: (report) => ({ data: report.data || [], metadata: report.reportMetadata || [{}] }),
  selectBuilder: (field, database, query) => {
    if (field?.hidden && !field?.hiddenIncludeInResultSet) return;
    if (query?.select && field?.column) {
      const label = field.alias || field.autogen_alias || field.label || field.column;
      query.select(
        field.columnID ? { name: `${database}.${field.column}`, id: field.columnID } : `${database}.${field.column}`,
        label,
      );
    }
  },
  whereBuilder: jest.fn(),
  add_column: jest.fn(),
  add_filter: jest.fn(),
  add_mark: jest.fn(),
  add_row: jest.fn(),
  postExecution: jest.fn(() => ({})),
}));

jest.mock("../../../utils/filter-utils", () => ({
  __esModule: true,
  checkIsValidDateFilter: jest.fn(() => true),
  getRelativeDate: jest.fn(),
  prepareRelativeOptionFromAnchor: jest.fn(),
  rangeConditions: [],
  updateRelativeDateAnchor: jest.fn(),
  getCanvasFieldDataType: jest.fn(),
  getDatePart: jest.fn(),
  getInitialMapping: jest.fn(() => ({ isEnabled: false })),
  defaultAnchor: "today",
}));

jest.mock("../../../components/hi-dashboard-designer/utils/common-functions", () => ({
  __esModule: true,
  makeid: () => "mock-id",
}));

const originalFetch = global.fetch;
global.fetch = jest.fn((url) => {
  const urlStr = String(url);
  if (urlStr.includes(".wasm") || urlStr.includes("muze")) {
    return new Promise(() => {});
  }
  return Promise.resolve({
    ok: true,
    status: 200,
    headers: { get: () => "" },
    json: async () => ({}),
    text: async () => "{}",
    arrayBuffer: async () => new ArrayBuffer(0),
  });
});

const baseUtils = require("../../../components/hi-reports/utils/base");

const HrJsonEditor = require("../../../components/hi-reports/hi-editing-area/components/json/hr-json-editor").default;

const metadataFixture = {
  name: "HIUSER",
  metadataDir: "0007",
  metadataName: "Metadata_1",
  formData: { location: "0007", metadataFileName: "Metadata_1.metadata" },
  tables: {
    travel_details: {
      name: "travel_details",
      alias: "travel_details",
      columns: {
        booking_platform: { id: "col-bp", name: "booking_platform", alias: "booking_platform", type: { VARCHAR: "text" } },
        destination: { id: "col-dest", name: "destination", alias: "destination", type: { VARCHAR: "text" } },
        destination_id: { id: "col-did", name: "destination_id", alias: "destination_id", type: { INTEGER: "numeric" } },
        travel_cost: { id: "col-cost", name: "travel_cost", alias: "travel_cost", type: { INTEGER: "numeric" } },
        travel_type: { id: "col-type", name: "travel_type", alias: "travel_type", type: { VARCHAR: "text" } },
        mode_of_payment: { id: "col-mop", name: "mode_of_payment", alias: "mode_of_payment", type: { VARCHAR: "text" } },
        created_date: { id: "col-cdate", name: "created_date", alias: "created_date", type: { TIMESTAMP: "dateTime" } },
        created_time: { id: "col-ctime", name: "created_time", alias: "created_time", type: { TIME: "time" } },
      },
    },
  },
};

const BACKEND_SQL = [
  "SELECT",
  "  travel_details.booking_platform,",
  "  travel_details.destination,",
  "  SUM(travel_details.destination_id) AS sum_destination_id",
  "FROM travel_details",
  "GROUP BY travel_details.booking_platform, travel_details.destination",
].join("\n");

const buildHReportStore = (initialReport) => {
  const dispatched = [];
  const reducer = (
    state = {
      app: { applicationSettingsData: { userData: { user: { name: "hiadmin" } } } },
      hreport: { present: { reports: [initialReport] } },
    },
    action,
  ) => {
    dispatched.push(action);
    if (action.type === "UPDATE_SQL_QUERY") {
      return {
        ...state,
        hreport: {
          present: {
            reports: state.hreport.present.reports.map((r) =>
              r.active
                ? {
                    ...r,
                    sqlString: action.payload?.query,
                    ...(Array.isArray(action.payload?.metadata) && action.payload.metadata.length
                      ? { sqlMetadata: action.payload.metadata }
                      : {}),
                  }
                : r,
            ),
          },
        },
      };
    }
    if (action.type === "LOAD_REPORT_DATA") {
      return {
        ...state,
        hreport: {
          present: {
            reports: state.hreport.present.reports.map((r) =>
              r.id === (action.payload?.id || r.id) ? { ...r, ...action.payload } : r,
            ),
          },
        },
      };
    }
    return state;
  };
  return { store: createStore(reducer), dispatched };
};

describe("SQL Viewer API Integration (adhoc/report/generateQuery -> Report Model -> Execution)", () => {
  afterAll(() => {
    global.fetch = originalFetch;
  });

  beforeEach(() => {
    mockGenerateQueryReq.mockReset();
    mockFetchDataReq.mockReset();
    mockOpenMetadata.mockReset();
    mockNotifySuccess.mockClear();
    mockNotifyError.mockClear();
    mockNotifyWarning.mockClear();
    mockCopyToClipboard.mockClear();
  });

  test("fetchReportSqlQuery calls adhoc/report/generateQuery via generateReport(generateQuery: true), dispatches UPDATE_SQL_QUERY, and handles failure without fallback", async () => {
    mockGenerateQueryReq.mockImplementationOnce((_fd, _uri, cb) => {
      cb({ status: 200, query: BACKEND_SQL, data: [] });
    });

    const { store, dispatched } = buildHReportStore({
      id: "r-sql-1",
      active: true,
      metadata: metadataFixture,
      fields: [
        { id: "f1", addedAs: "column", alias: "booking_platform", column: "travel_details.booking_platform", columnID: "col-bp" },
        { id: "f2", addedAs: "row", alias: "sum_destination_id", column: "travel_details.destination_id", columnID: "col-did", aggregate: ["db.generic.aggregate.sum"] },
      ],
      filters: [],
      options: { sample: "sample", limitBy: 1000 },
      scripts: [],
      properties: {},
    });

    const okResult = await baseUtils.fetchReportSqlQuery(
      store.getState().hreport.present.reports[0],
      store.dispatch,
      jest.fn(),
    );

    expect(okResult).toEqual({ error: false, query: BACKEND_SQL });
    expect(mockGenerateQueryReq).toHaveBeenCalledTimes(1);
    expect(mockFetchDataReq).not.toHaveBeenCalled();
    expect(dispatched.some((a) => a.type === "UPDATE_SQL_QUERY" && a.payload.query === BACKEND_SQL)).toBe(true);
    expect(store.getState().hreport.present.reports[0].sqlString).toBe(BACKEND_SQL);

    // API error returns error without any frontend SQL generation fallback
    mockGenerateQueryReq.mockImplementationOnce((_fd, _uri, _cb, errBack) => {
      errBack({ message: "SQL service unavailable" });
    });

    const errResult = await baseUtils.fetchReportSqlQuery(
      store.getState().hreport.present.reports[0],
      store.dispatch,
      jest.fn(),
    );
    expect(errResult).toEqual({
      error: true,
      message: "SQL service unavailable",
      query: "",
    });
  });

  test("fetchReportSqlQuery returns translated fallback messages when the backend sends no query or no error message", async () => {
    const { store } = buildHReportStore({
      id: "r-sql-fallback",
      active: true,
      metadata: metadataFixture,
      fields: [
        { id: "f1", addedAs: "column", alias: "booking_platform", column: "travel_details.booking_platform", columnID: "col-bp" },
      ],
      filters: [],
      options: { sample: "sample", limitBy: 1000 },
      scripts: [],
      properties: {},
    });
    const getReport = () => store.getState().hreport.present.reports[0];

    // Success response without a query
    mockGenerateQueryReq.mockImplementationOnce((_fd, _uri, cb) => {
      cb({ status: 200, query: "", data: [] });
    });
    await expect(
      baseUtils.fetchReportSqlQuery(getReport(), store.dispatch, jest.fn()),
    ).resolves.toEqual({
      error: true,
      message: "Backend SQL Viewer API did not return a query.",
      query: "",
    });

    // Error response without any message
    mockGenerateQueryReq.mockImplementationOnce((_fd, _uri, _cb, errBack) => {
      errBack({});
    });
    await expect(
      baseUtils.fetchReportSqlQuery(getReport(), store.dispatch, jest.fn()),
    ).resolves.toEqual({
      error: true,
      message: "Failed to generate SQL query from backend.",
      query: "",
    });
    expect(mockFetchDataReq).not.toHaveBeenCalled();
  });

  test("opening Report Model fetches backend SQL into model.data.query while preserving schema structure and _preserve", async () => {
    let resolveGenerateQuery;
    mockGenerateQueryReq.mockImplementationOnce((_fd, _uri, cb) => {
      resolveGenerateQuery = cb;
    });

    const { store } = buildHReportStore({
      id: "r-open-sql",
      active: true,
      metadata: metadataFixture,
      selectedType: "Table",
      marksList: [{ value: "_all_", id: "m-all", subVizType: "" }],
      fields: [
        { id: "f1", addedAs: "column", alias: "booking_platform", column: "travel_details.booking_platform", columnID: "col-bp", dataType: "text", groupBy: ["db.generic.groupBy.group"] },
        { id: "f2", addedAs: "column", alias: "destination", column: "travel_details.destination", columnID: "col-dest", dataType: "text", groupBy: ["db.generic.groupBy.group"] },
        { id: "f3", addedAs: "row", alias: "sum_destination_id", column: "travel_details.destination_id", columnID: "col-did", dataType: "numeric", aggregate: ["db.generic.aggregate.sum"] },
      ],
      filters: [],
      options: { sample: "sample", limitBy: 1000 },
      scripts: [],
      properties: {},
      sqlString: "",
    });

    render(
      <Provider store={store}>
        <HrJsonEditor reportId="r-open-sql" getApi={jest.fn()} />
      </Provider>,
    );


    // Loading spinner shown while awaiting SQL Viewer API
    await waitFor(() => {
      expect(screen.getByTestId("hi-report-modal-sql-loading")).toBeInTheDocument();
    });
    expect(yaml.load(screen.getByTestId("hr-json-model-editor").value).model.data.query).toBeUndefined();

    // Backend returns converted SQL
    resolveGenerateQuery({ status: 200, query: BACKEND_SQL, data: [] });

    await waitFor(() => {
      expect(screen.queryByTestId("hi-report-modal-sql-loading")).not.toBeInTheDocument();
      const parsed = yaml.load(screen.getByTestId("hr-json-model-editor").value);
      expect(parsed.model.version).toBe("1.0");
      expect(parsed.model.type).toBe("report");
      expect(parsed.model.profile).toBe("minimal");
      expect(parsed.model.theme).toBeUndefined();
      expect(parsed.model.export).toBeUndefined();
      expect(parsed.model.dependency).toEqual({
        source: "Metadata_1.metadata",
        location: "0007",
      });
      expect(parsed.model.data.mode).toBeUndefined();
      expect(parsed.model.data.limit).toBeUndefined();
      expect(parsed.model.data.options).toBeUndefined();
      expect(parsed.model.data.query).toBe(BACKEND_SQL);
      expect(parsed.model.data.fields).toEqual([
        { name: "booking_platform", type: "string" },
        { name: "destination", type: "string" },
        { name: "sum_destination_id", type: "decimal" },
      ]);
      expect(parsed.model.bands).toEqual([
        {
          name: "Minimal",
          label: "Analysis Body",
          elements: [{ id: "primary-viz", type: "table" }],
        },
      ]);
      expect(parsed.model._preserve).toBeUndefined();
      expect(screen.getByTestId("hr-json-model-editor").value).not.toContain("_preserve");
    });

    // Copy icon and full-selection DOM copy include exact backend _preserve
    fireEvent.click(screen.getByTestId("hr-json-copy"));
    await waitFor(() => {
      expect(mockCopyToClipboard).toHaveBeenCalledTimes(1);
    });
    const copiedParsed = yaml.load(mockCopyToClipboard.mock.calls[0][0]);
    expect(copiedParsed.model._preserve).toBeTruthy();
    expect(copiedParsed.model.data.query).toBe(BACKEND_SQL);

    // Partial selection DOM copy is NOT intercepted/overridden
    const editorEl = screen.getByTestId("hr-json-model-editor");
    editorEl.focus();
    editorEl.setSelectionRange(0, 6);
    const partialClipboardData = { setData: jest.fn() };
    fireEvent.copy(editorEl, { clipboardData: partialClipboardData });
    expect(partialClipboardData.setData).not.toHaveBeenCalled();

    // Full visible model selection DOM copy includes _preserve in clipboardData
    editorEl.setSelectionRange(0, editorEl.value.length);
    const fullClipboardData = { setData: jest.fn() };
    fireEvent.copy(editorEl, { clipboardData: fullClipboardData });
    expect(fullClipboardData.setData).toHaveBeenCalledTimes(1);
    expect(fullClipboardData.setData.mock.calls[0][0]).toBe("text/plain");
    expect(yaml.load(fullClipboardData.setData.mock.calls[0][1]).model._preserve).toBe(
      copiedParsed.model._preserve,
    );
  });

  test("shows error and aborts without frontend fallback when SQL Viewer API fails on open or apply", async () => {
    mockGenerateQueryReq.mockImplementationOnce((_fd, _uri, _cb, errBack) => {
      errBack({ message: "Metadata SQL generation failed" });
    });

    const { store } = buildHReportStore({
      id: "r-err-sql",
      active: true,
      metadata: metadataFixture,
      selectedType: "Table",
      fields: [
        { id: "f1", addedAs: "column", alias: "destination", column: "travel_details.destination", columnID: "col-dest" },
      ],
      filters: [],
      options: { sample: "sample", limitBy: 1000 },
      scripts: [],
      properties: {},
      sqlString: "",
    });

    render(
      <Provider store={store}>
        <HrJsonEditor reportId="r-err-sql" getApi={jest.fn()} />
      </Provider>,
    );


    await waitFor(() => {
      expect(screen.getByTestId("hi-report-modal-validation-error")).toHaveTextContent(
        "Metadata SQL generation failed",
      );
      expect(mockNotifyError).toHaveBeenCalledTimes(1);
    });
    expect(screen.queryByTestId("hi-report-modal-sql-loading")).not.toBeInTheDocument();
    expect(yaml.load(screen.getByTestId("hr-json-model-editor").value).model.data.query).toBeUndefined();

    // Toggling off and back on after transient failure retries SQL Viewer API cleanly
    mockNotifyError.mockClear();
    mockGenerateQueryReq.mockImplementationOnce((_fd, _uri, cb) => {
      cb({ status: 200, query: BACKEND_SQL, data: [] });
    });
    fireEvent.click(screen.getByTestId("hi-hr-json-report-model-toggle"));
    fireEvent.click(screen.getByTestId("hi-hr-json-report-model-toggle"));

    await waitFor(() => {
      expect(screen.queryByTestId("hi-report-modal-validation-error")).not.toBeInTheDocument();
      expect(screen.queryByTestId("hi-report-modal-sql-loading")).not.toBeInTheDocument();
      expect(yaml.load(screen.getByTestId("hr-json-model-editor").value).model.data.query).toBe(BACKEND_SQL);
    });

    // Failure during Apply emits a single error notification, keeps dirty state, and does not execute fetchData
    mockNotifyError.mockClear();
    mockGenerateQueryReq.mockImplementationOnce((_fd, _uri, _cb, errBack) => {
      errBack({ message: "Apply SQL generation failed" });
    });
    const edited = yaml.load(screen.getByTestId("hr-json-model-editor").value);
    edited.model.name = "Updated Report Name";
    fireEvent.change(screen.getByTestId("hr-json-model-editor"), {
      target: { value: yaml.dump(edited) },
    });
    fireEvent.click(screen.getByTestId("hr-json-apply"));

    await waitFor(() => {
      expect(screen.getByTestId("hi-report-modal-validation-error")).toHaveTextContent(
        "Apply SQL generation failed",
      );
      expect(mockNotifyError).toHaveBeenCalledTimes(1);
    });
    expect(mockFetchDataReq).not.toHaveBeenCalled();
  });

  test("applies Report Model via SQL Viewer API before executing table report and preserving _preserve", async () => {
    const pastedPreserve = Buffer.from(
      JSON.stringify({
        unknownTopLevel: {
          customEngineFlag: true,
          __modelExtras: {
            mqlSnapshot: {
              columns: [
                { field: "travel_details.booking_platform", as: "travel_details.booking_platform" },
                { field: "travel_details.destination", as: "travel_details.destination" },
              ],
              rows: [
                { field: "travel_details.destination_id", as: "sum_destination_id", aggregation: "sum" },
              ],
            },
          },
        },
      }),
      "utf8",
    ).toString("base64");

    const pastedYaml = `
model:
  version: '1.0'
  type: report
  profile: minimal
  theme: null
  dependency:
    source: Metadata_1.metadata
    location: '0007'
  data:
    mode: mql
    query: |-
      SELECT
        travel_details.booking_platform,
        travel_details.destination,
        SUM(travel_details.destination_id) AS sum_destination_id
      FROM travel_details
      GROUP BY travel_details.booking_platform, travel_details.destination
    fields:
      - name: travel_details.booking_platform
        type: string
      - name: travel_details.destination
        type: string
      - name: sum_destination_id
        type: decimal
  bands:
    - name: Minimal
      label: Analysis Body
      elements:
        - id: primary-viz
          type: table
  export: null
  _preserve: ${pastedPreserve}
`;

    mockGenerateQueryReq.mockImplementationOnce((_fd, _uri, cb) => {
      cb({ status: 200, query: BACKEND_SQL, data: [] });
    });
    mockFetchDataReq.mockImplementationOnce((_fd, _uri, cb) => {
      cb({ status: 200, data: [{ destination: "Paris", sum_destination_id: 42 }], metadata: [{}] });
    });

    const { store, dispatched } = buildHReportStore({
      id: "r-apply-sql",
      active: true,
      metadata: metadataFixture,
      selectedType: "",
      fields: [],
      filters: [],
      options: { sample: "sample", limitBy: 1000 },
      scripts: [],
      properties: {},
    });

    render(
      <Provider store={store}>
        <HrJsonEditor reportId="r-apply-sql" getApi={jest.fn()} />
      </Provider>,
    );

    fireEvent.change(screen.getByTestId("hr-json-model-editor"), {
      target: { value: pastedYaml },
    });
    fireEvent.click(screen.getByTestId("hr-json-apply"));

    await waitFor(() => {
      expect(mockGenerateQueryReq).toHaveBeenCalledTimes(1);
      expect(mockFetchDataReq).toHaveBeenCalledTimes(1);
    });

    const loadDataAction = dispatched.find(
      (a) => a.type === "LOAD_REPORT_DATA" && a.payload?.selectedType === "Table",
    );
    expect(loadDataAction).toBeTruthy();
    expect(loadDataAction.payload.sqlString).toBe(BACKEND_SQL);
    expect(loadDataAction.payload.customEngineFlag).toBe(true);
    expect(loadDataAction.payload.fields).toHaveLength(3);
  });

  test("maps GridBar SQL Viewer output aliases, color/tooltip encodings, filters, edit/apply/execute, and reopen round-trip", async () => {
    const gridBarSql = [
      "SELECT",
      '    (\'City\'||"HIUSER"."travel_details"."destination") AS "destination",',
      '    SUM("HIUSER"."travel_details"."travel_cost") AS "sum_travel_cost",',
      '    "HIUSER"."travel_details"."travel_type" AS "travel_type",',
      '    "HIUSER"."travel_details"."mode_of_payment" AS "travel_details_mode_of_payment"',
      'FROM "HIUSER"."travel_details"',
      'WHERE ("HIUSER"."travel_details"."travel_type" = \'Domestic\')',
      "GROUP BY",
      '    (\'City\'||"HIUSER"."travel_details"."destination"),',
      '    "HIUSER"."travel_details"."travel_type",',
      '    "HIUSER"."travel_details"."mode_of_payment"',
      'ORDER BY "sum_travel_cost" ASC',
      "FETCH FIRST 12 ROWS ONLY",
    ].join("\n");

    const gridBarMeta = [
      {
        1: { name: "destination", type: "varchar" },
        2: { name: "sum_travel_cost", type: "numeric" },
        3: { name: "travel_type", type: "varchar" },
        4: { name: "travel_details_mode_of_payment", type: "varchar" },
      },
    ];

    mockGenerateQueryReq.mockImplementation((_fd, _uri, cb) => {
      cb({ status: 200, query: gridBarSql, metadata: gridBarMeta, data: [] });
    });
    mockFetchDataReq.mockImplementationOnce((_fd, _uri, cb) => {
      cb({
        status: 200,
        data: [
          {
            destination: "CityParis",
            sum_travel_cost: 420,
            travel_type: "Domestic",
            travel_details_mode_of_payment: "Card",
          },
        ],
        metadata: gridBarMeta,
      });
    });

    const { store, dispatched } = buildHReportStore({
      id: "r-gridbar-sql",
      active: true,
      metadata: metadataFixture,
      selectedType: "GridChart",
      marksList: [
        {
          value: "_all_",
          id: "m-all",
          subVizType: "bar",
          color: { fields: [{ id: "f-type" }] },
          tooltip: {
            fields: [
              { id: "f-dest" },
              { id: "f-cost" },
              { id: "f-type" },
              { id: "f-mop" },
            ],
          },
        },
      ],
      fields: [
        {
          id: "f-dest",
          addedAs: "column",
          alias: "destination",
          column: "travel_details.destination",
          columnID: "col-dest",
          type: { dataType: "text", backendDataType: "java.lang.String" },
          databaseFunction: {
            key: "sql.text.concat",
            value: "CONCAT",
            parameters: [
              { name: "str1", column: false, value: "'City'" },
              { name: "str2", column: true, value: "travel_details.destination" },
            ],
          },
          functionsDefinition: "CONCAT('City', travel_details.destination)",
          groupBy: ["db.generic.groupBy.group"],
        },
        {
          id: "f-cost",
          addedAs: "row",
          alias: "sum_travel_cost",
          column: "travel_details.travel_cost",
          columnID: "col-cost",
          type: { dataType: "numeric", backendDataType: "java.lang.Integer" },
          floatingType: "continous",
          aggregate: ["db.generic.aggregate.sum"],
        },
        {
          id: "f-type",
          addedAs: "color",
          alias: "travel_type",
          column: "travel_details.travel_type",
          columnID: "col-type",
          type: { dataType: "text", backendDataType: "java.lang.String" },
          groupBy: ["db.generic.groupBy.group"],
        },
        {
          id: "f-mop",
          addedAs: "column",
          alias: "travel_details_mode_of_payment",
          column: "travel_details.mode_of_payment",
          columnID: "col-mop",
          type: { dataType: "text", backendDataType: "java.lang.String" },
          groupBy: ["db.generic.groupBy.group"],
        },
      ],
      filters: [
        {
          uid: "flt-type",
          alias: "travel_type",
          column: "travel_details.travel_type",
          columnID: "col-type",
          dataType: "text",
          condition: "EQUALS",
          values: ["Domestic"],
        },
      ],
      databaseFunctions: {
        text: [
          {
            key: "sql.text.concat",
            value: "CONCAT",
            // eslint-disable-next-line no-template-curly-in-string
            signature: "CONCAT(${str1}, ${str2})",
            returns: "text",
            parameters: [
              { name: "str1", column: false, defaultValue: "'City'" },
              { name: "str2", column: true, defaultValue: "travel_details.destination" },
            ],
          },
        ],
      },
      options: { sample: "sample", limitBy: 12, prependTableNameToAlias: true },
      scripts: [],
      properties: {},
      sqlString: "",
    });

    const { rerender } = render(
      <Provider store={store}>
        <HrJsonEditor reportId="r-gridbar-sql" getApi={jest.fn()} />
      </Provider>,
    );

    // 1. Report Model opens by default -> SQL Viewer API called -> YAML shows exact result fields, Minimal encodings, and source filter

    await waitFor(() => {
      expect(mockGenerateQueryReq).toHaveBeenCalledTimes(1);
    });
    expect(screen.queryByTestId("hi-report-modal-validation-error")).not.toBeInTheDocument();

    await waitFor(() => {
      const editor = screen.getByTestId("hr-json-model-editor");
      expect(editor).toHaveAttribute("data-language", "yaml");
      const parsed = yaml.load(editor.value);
      expect(parsed?.model?.data?.query).toBe(gridBarSql);
      expect(parsed.model.data.fields).toEqual([
        { name: "destination", type: "string" },
        { name: "sum_travel_cost", type: "decimal" },
        { name: "travel_type", type: "string" },
        { name: "travel_details_mode_of_payment", type: "string" },
      ]);
      expect(parsed.model.filters).toEqual([
        {
          field: "travel_details.travel_type",
          operator: "equals",
          values: ["Domestic"],
        },
      ]);
      expect(parsed.model.bands).toEqual([
        {
          name: "Minimal",
          label: "Analysis Body",
          elements: [
            {
              id: "primary-viz",
              type: "gridBar",
              encodings: {
                "x-axis": ["destination", "travel_details_mode_of_payment"],
                "y-axis": "sum_travel_cost",
                color: "travel_type",
                tooltip: [
                  "destination",
                  "sum_travel_cost",
                  "travel_type",
                  "travel_details_mode_of_payment",
                ],
              },
            },
          ],
        },
      ]);
      expect(parsed.model._preserve).toBeUndefined();
    });

    // Copy before Apply preserves hidden _preserve from initial model
    fireEvent.click(screen.getByTestId("hr-json-copy"));
    await waitFor(() => {
      expect(mockCopyToClipboard).toHaveBeenCalledTimes(1);
    });
    expect(yaml.load(mockCopyToClipboard.mock.calls[0][0]).model._preserve).toBeTruthy();

    // 2. Edit a filter value and Apply -> SQL Viewer API + fetchData execute -> _preserve & GridBar encodings preserved
    const edited = yaml.load(screen.getByTestId("hr-json-model-editor").value);
    edited.model.filters[0].values = ["International"];
    fireEvent.change(screen.getByTestId("hr-json-model-editor"), {
      target: { value: yaml.dump(edited) },
    });
    fireEvent.click(screen.getByTestId("hr-json-apply"));

    await waitFor(() => {
      expect(mockFetchDataReq).toHaveBeenCalledTimes(1);
    });

    const appliedAction = dispatched
      .slice()
      .reverse()
      .find(
        (a) =>
          a.type === "LOAD_REPORT_DATA" &&
          a.payload?.loadState === true &&
          a.payload?.selectedType === "GridChart",
      );
    expect(appliedAction).toBeTruthy();
    expect(appliedAction.payload.sqlString).toBe(gridBarSql);
    expect(appliedAction.payload.filters[0].column).toBe("travel_details.travel_type");
    expect(appliedAction.payload.filters[0].values).toEqual(["International"]);
    const allMark = appliedAction.payload.marksList.find((m) => m.value === "_all_");
    expect(allMark.color.fields).toHaveLength(1);
    expect(allMark.tooltip.fields).toHaveLength(4);

    const executedAction = dispatched.find(
      (a) => a.type === "LOAD_REPORT_DATA" && Array.isArray(a.payload?.reportData?.data),
    );
    expect(executedAction).toBeTruthy();
    expect(executedAction.payload.reportData.data[0]).toMatchObject({
      destination: "CityParis",
      sum_travel_cost: 420,
      travel_type: "Domestic",
      travel_details_mode_of_payment: "Card",
    });

    // 3. Reopen saved/applied state still produces canonical model cleanly
    rerender(
      <Provider store={store}>
        <HrJsonEditor reportId="r-gridbar-sql" getApi={jest.fn()} />
      </Provider>,
    );
    const reopenedParsed = yaml.load(screen.getByTestId("hr-json-model-editor").value);
    expect(reopenedParsed.model.filters[0].field).toBe("travel_details.travel_type");
    expect(reopenedParsed.model.bands[0].name).toBe("Minimal");
  });

  test("Report Modal matches SQL Viewer exact backend SQL, payload, Redux state, YAML/JSON, fingerprint refresh, and post-Apply SQL update", async () => {
    const EXACT_SQL_VIEWER_SQL = [
      "select ",
      '\t(\'City\'||"HIUSER"."travel_details"."destination") as "destination",',
      ' \tsum("HIUSER"."travel_details"."travel_cost") as "sum_travel_cost",',
      ' \t"HIUSER"."travel_details"."travel_type" as "travel_type",',
      ' \t"HIUSER"."travel_details"."mode_of_payment" as "travel_details_mode_of_payment"',
      "from",
      '\t"HIUSER"."travel_details" ',
      "where",
      '\t( "HIUSER"."travel_details"."travel_type" = \'Domestic\' ) ',
      "group by",
      '\t(\'City\'||"HIUSER"."travel_details"."destination"), "HIUSER"."travel_details"."travel_type", "HIUSER"."travel_details"."mode_of_payment" ',
      ' order by "sum_travel_cost" asc FETCH FIRST 12 ROWS ONLY',
    ].join("\n");

    const EXACT_UPDATED_SQL = [
      "select ",
      '\t(\'City\'||"HIUSER"."travel_details"."destination") as "destination",',
      ' \tsum("HIUSER"."travel_details"."travel_cost") as "sum_travel_cost"',
      "from",
      '\t"HIUSER"."travel_details" ',
      "where",
      '\t( "HIUSER"."travel_details"."travel_type" = \'International\' ) ',
      'FETCH FIRST 12 ROWS ONLY',
    ].join("\n");

    const exactSqlMeta = [
      {
        1: { name: "destination", type: "text" },
        2: { name: "sum_travel_cost", type: "numeric" },
        3: { name: "travel_type", type: "text" },
        4: { name: "travel_details_mode_of_payment", type: "text" },
      },
    ];

    // 1. Verify actual Redux reducer UPDATE_SQL_QUERY preserves exact verbatim sqlString & sqlMetadata
    const actualHreportReducer = jest.requireActual("../../../redux/reducers/hreport.reducer").default;
    const baseReduxState = {
      reports: [
        { id: "r-sql-parity", active: true, sqlString: "", fields: [] },
        { id: "r-other", active: false, sqlString: "SELECT 1", fields: [] },
      ],
    };
    const nextReduxState = actualHreportReducer(baseReduxState, {
      type: "UPDATE_SQL_QUERY",
      payload: { query: EXACT_SQL_VIEWER_SQL, metadata: exactSqlMeta },
    });
    expect(nextReduxState.reports[0].sqlString).toBe(EXACT_SQL_VIEWER_SQL);
    expect(nextReduxState.reports[0].sqlMetadata).toEqual(exactSqlMeta);
    expect(nextReduxState.reports[1].sqlString).toBe("SELECT 1");

    // 2. Verify SQL Viewer (generateReport with generateQuery: true) and Report Modal (fetchBackendQuery)
    //    send identical formData (including Table reportData.pageSize limitBy handling!) to adhoc/report/generateQuery
    const { generateReport } = require("../../../components/hi-reports/utils/base");
    const { default: hreportAdapter } = require("../../../components/common/report-modal/adapters/hreport-adapter");

    const tableReport = {
      id: "r-sql-parity",
      active: true,
      reportInfo: { reportName: "Case 1" },
      metadata: metadataFixture,
      selectedType: "Table",
      reportData: {
        pageSize: 25,
        properties: { table: { recordsPerPage: 25, fetchAllRecords: false } },
      },
      marksList: [{ value: "_all_", id: "m-all", subVizType: "table" }],
      fields: [
        {
          id: "f-dest",
          addedAs: "column",
          alias: "destination",
          column: "travel_details.destination",
          columnID: "col-dest",
        },
        {
          id: "f-cost",
          addedAs: "row",
          alias: "sum_travel_cost",
          column: "travel_details.travel_cost",
          columnID: "col-cost",
          aggregate: ["db.generic.aggregate.sum"],
        },
      ],
      filters: [
        {
          uid: "flt-type",
          alias: "travel_type",
          column: "travel_details.travel_type",
          columnID: "col-type",
          dataType: "text",
          condition: "EQUALS",
          values: ["Domestic"],
        },
      ],
      options: { sample: "sample", limitBy: 12, prependTableNameToAlias: true },
      scripts: [],
      properties: {},
      sqlString: "",
    };

    const capturedPayloads = [];
    mockGenerateQueryReq.mockImplementation((fd, _uri, cb) => {
      capturedPayloads.push(fd);
      cb({ status: 200, query: EXACT_SQL_VIEWER_SQL, metadata: exactSqlMeta, data: [] });
    });

    await generateReport({ ...tableReport, generateQuery: true, user: {} }, jest.fn(), jest.fn());
    await hreportAdapter.fetchBackendQuery({
      activeReport: tableReport,
      adapterContext: { user: {}, getApi: jest.fn() },
      dispatch: jest.fn(),
    });

    expect(capturedPayloads).toHaveLength(2);
    // Normalize transient requestId UUID before comparing SQL Viewer vs Report Modal payload parity
    const sqlViewerPayload = { ...capturedPayloads[0], requestId: "same" };
    const reportModalPayload = { ...capturedPayloads[1], requestId: "same" };
    expect(reportModalPayload).toEqual(sqlViewerPayload);
    expect(capturedPayloads[1].limitBy).toBe(25);

    // 3. Render Report Modal Drawer -> verify YAML literal block scalar, exact `toBe` string equality in YAML & JSON,
    //    query fingerprint invalidation on selectedType change, and post-Apply SQL update
    mockGenerateQueryReq.mockReset();
    mockFetchDataReq.mockReset();
    mockGenerateQueryReq.mockImplementation((_fd, _uri, cb) => {
      cb({ status: 200, query: EXACT_SQL_VIEWER_SQL, metadata: exactSqlMeta, data: [] });
    });
    mockFetchDataReq.mockImplementation((_fd, _uri, cb) => {
      cb({ status: 200, data: [{ destination: "CityParis", sum_travel_cost: 420 }], metadata: exactSqlMeta });
    });

    const backendGridReportModel = {
      data_model: {
        sql: EXACT_SQL_VIEWER_SQL,
        columns: [
          {
            alias: "destination",
            column: { id: "col-dest", name: "travel_details.destination" },
          },
          {
            alias: "sum_travel_cost",
            column: { id: "col-cost", name: "travel_details.travel_cost" },
            aggregate: true,
            aggregateList: ["db.generic.aggregate.sum"],
          },
        ],
        functions: {
          aggregate: [
            {
              column: { id: "col-cost", name: "travel_details.travel_cost" },
              function: "db.generic.aggregate.sum",
              alias: "sum_travel_cost",
            },
          ],
          groupBy: [{ column: "destination" }],
        },
        location: "0007",
        metadataFileName: "Metadata_1",
        filters: [
          {
            alias: "travel_type",
            column: { id: "col-type", name: "travel_details.travel_type" },
            condition: "EQUALS",
            values: ["Domestic"],
            dataType: "text",
          },
        ],
        filterExpression: [],
        limitBy: 12,
        options: { prependTableNameToAlias: true },
      },
      viz_model: {
        data: { columns: ["destination"], rows: ["sum_travel_cost"] },
        chart: { viz: "table", mark: "Grid Chart" },
        properties: {},
      },
      interactions: {
        selectedType: "GridChart",
        subVizType: "table",
        dualaxis: false,
      },
    };
    const gridReportState = {
      ...tableReport,
      selectedType: "GridChart",
      reportData: undefined,
      instantSemantic: {
        reportModel: backendGridReportModel,
        chatId: "chat-sql-parity",
      },
    };
    const { store } = buildHReportStore(gridReportState);

    const { rerender } = render(
      <Provider store={store}>
        <HrJsonEditor reportId="r-sql-parity" getApi={jest.fn()} />
      </Provider>,
    );

    const sqlToggle = screen.getByTestId("hi-hr-json-report-model-toggle");
    if (sqlToggle.getAttribute("aria-checked") !== "true") {
      fireEvent.click(sqlToggle);
    }

    let initialYamlText = "";
    await waitFor(() => {
      const editor = screen.getByTestId("hr-json-model-editor");
      expect(editor).toHaveAttribute("data-language", "yaml");
      initialYamlText = editor.value;
      const parsedYaml = yaml.load(initialYamlText);
      expect(parsedYaml?.model?.data?.query).toBe(EXACT_SQL_VIEWER_SQL);
    });

    // YAML displays readable multiline block scalar (`query: |-`), NOT double-quoted escaped string
    expect(initialYamlText).toContain("query: |-");
    expect(initialYamlText).not.toContain('query: "select');
    expect(initialYamlText).toContain('("City"||"HIUSER"."travel_details"."destination")'.replace(/"City"/g, "'City'"));
    expect(initialYamlText).toContain("FETCH FIRST 12 ROWS ONLY");

    // Switching YAML -> JSON displays the restored pre-commit Instant BI JSON schema,
    // and switching back JSON -> YAML retains exact SQL equality without losing SQL
    fireEvent.click(screen.getByRole("radio", { name: "JSON" }));
    await waitFor(() => {
      const editor = screen.getByTestId("hr-json-model-editor");
      expect(editor).toHaveAttribute("data-language", "json");
      const parsedJson = JSON.parse(editor.value);
      expect(parsedJson.model).toBeUndefined();
      expect(parsedJson.viz_model.data.columns).toEqual(["destination"]);
      expect(parsedJson.viz_model.data.rows).toEqual(["sum_travel_cost"]);
      expect(parsedJson.data_model.filters).toHaveLength(1);
    });

    fireEvent.click(screen.getByRole("radio", { name: "YAML" }));
    await waitFor(() => {
      const editor = screen.getByTestId("hr-json-model-editor");
      expect(editor).toHaveAttribute("data-language", "yaml");
      const parsedYaml = yaml.load(editor.value);
      expect(parsedYaml.model.data.query).toBe(EXACT_SQL_VIEWER_SQL);
    });

    // Switch back to JSON, edit filter value & click Apply -> fetches updated SQL,
    // keeps JSON view in Instant BI schema, and switching back to YAML reflects updated SQL
    fireEvent.click(screen.getByRole("radio", { name: "JSON" }));
    await waitFor(() => {
      expect(screen.getByTestId("hr-json-model-editor")).toHaveAttribute("data-language", "json");
    });
    mockGenerateQueryReq.mockImplementationOnce((_fd, _uri, cb) => {
      cb({ status: 200, query: EXACT_UPDATED_SQL, metadata: exactSqlMeta, data: [] });
    });
    const editedModel = JSON.parse(screen.getByTestId("hr-json-model-editor").value);
    editedModel.data_model.filters[0].values = ["International"];
    fireEvent.change(screen.getByTestId("hr-json-model-editor"), {
      target: { value: JSON.stringify(editedModel, null, 2) },
    });
    fireEvent.click(screen.getByTestId("hr-json-apply"));

    await waitFor(() => {
      expect(store.getState().hreport.present.reports[0].sqlString).toBe(EXACT_UPDATED_SQL);
      expect(screen.getByTestId("hr-json-apply")).toBeDisabled();
      const parsedAfterApply = JSON.parse(screen.getByTestId("hr-json-model-editor").value);
      expect(parsedAfterApply.model).toBeUndefined();
      expect(parsedAfterApply.data_model.filters[0].values).toEqual(["International"]);
    });

    fireEvent.click(screen.getByRole("radio", { name: "YAML" }));
    await waitFor(() => {
      const parsedYamlAfterApply = yaml.load(screen.getByTestId("hr-json-model-editor").value);
      expect(parsedYamlAfterApply.model.data.query).toBe(EXACT_UPDATED_SQL);
    });

    // Changing a SQL-affecting property (selectedType -> Table) updates fingerprint and triggers fresh API call
    const callsBeforeSwitch = mockGenerateQueryReq.mock.calls.length;
    mockGenerateQueryReq.mockImplementationOnce((_fd, _uri, cb) => {
      cb({ status: 200, query: EXACT_SQL_VIEWER_SQL, metadata: exactSqlMeta, data: [] });
    });
    store.dispatch({
      type: "LOAD_REPORT_DATA",
      payload: {
        ...store.getState().hreport.present.reports[0],
        selectedType: "Table",
        reportData: { pageSize: 10, properties: { table: { recordsPerPage: 10 } } },
      },
    });
    rerender(
      <Provider store={store}>
        <HrJsonEditor reportId="r-sql-parity" getApi={jest.fn()} />
      </Provider>,
    );

    await waitFor(() => {
      expect(mockGenerateQueryReq.mock.calls.length).toBeGreaterThan(callsBeforeSwitch);
    });
  }, 15000);

  test("direct YAML and JSON field edits (created_date -> created_time) update Redux state, SQL generation, execution, save/reopen, and reject invalid fields like Report Spec", async () => {
    const CREATED_DATE_SQL = [
      "select ",
      '\t"HIUSER"."travel_details"."created_date" as "created_date",',
      ' \tsum("HIUSER"."travel_details"."travel_cost") as "sum_travel_cost"',
      "from",
      '\t"HIUSER"."travel_details" ',
      "where",
      '\t( "HIUSER"."travel_details"."created_date" = \'2025-01-01\' ) ',
      "group by",
      '\t"HIUSER"."travel_details"."created_date"',
    ].join("\n");

    const CREATED_TIME_SQL = [
      "select ",
      '\t"HIUSER"."travel_details"."created_time" as "created_time",',
      ' \tsum("HIUSER"."travel_details"."travel_cost") as "sum_travel_cost"',
      "from",
      '\t"HIUSER"."travel_details" ',
      "where",
      '\t( "HIUSER"."travel_details"."created_time" = \'12:00:00\' ) ',
      "group by",
      '\t"HIUSER"."travel_details"."created_time"',
    ].join("\n");

    const cdateMeta = [
      {
        1: { name: "created_date", type: "timestamp" },
        2: { name: "sum_travel_cost", type: "numeric" },
      },
    ];
    const ctimeMeta = [
      {
        1: { name: "created_time", type: "time" },
        2: { name: "sum_travel_cost", type: "numeric" },
      },
    ];

    const initialReport = {
      id: "r-edit-field",
      active: true,
      reportInfo: { reportName: "Date Report", uuid: "rep-uuid-1", location: "/reports" },
      metadata: metadataFixture,
      selectedType: "GridChart",
      marksList: [
        {
          value: "_all_",
          id: "m-all",
          subVizType: "bar",
          color: { fields: [{ id: "f-cdate" }] },
        },
      ],
      fields: [
        {
          id: "f-cdate",
          addedAs: "column",
          alias: "created_date",
          label: "created_date",
          metaDataAlias: "created_date",
          column: "travel_details.created_date",
          columnID: "col-cdate",
          type: { dataType: "dateTime", backendDataType: "java.sql.Timestamp" },
          groupBy: ["db.generic.groupBy.group"],
        },
        {
          id: "f-cost",
          addedAs: "row",
          alias: "sum_travel_cost",
          label: "sum_travel_cost",
          metaDataAlias: "travel_cost",
          column: "travel_details.travel_cost",
          columnID: "col-cost",
          type: { dataType: "numeric", backendDataType: "java.lang.Integer" },
          floatingType: "continous",
          aggregate: ["db.generic.aggregate.sum"],
          orderBy: ["ASC"],
        },
      ],
      filters: [
        {
          uid: "flt-cdate",
          alias: "created_date",
          label: "created_date",
          metaDataAlias: "created_date",
          column: "travel_details.created_date",
          columnID: "col-cdate",
          dataType: "dateTime",
          condition: "EQUALS",
          values: ["2025-01-01"],
        },
      ],
      styles: ".custom-edit { color: navy; }",
      options: { sample: "sample", limitBy: 50, prependTableNameToAlias: false },
      scripts: [],
      properties: { legend: { show: true } },
      sqlString: "",
    };

    mockGenerateQueryReq.mockImplementationOnce((_fd, _uri, cb) => {
      cb({ status: 200, query: CREATED_DATE_SQL, metadata: cdateMeta, data: [] });
    });

    const { store, dispatched } = buildHReportStore(initialReport);
    const { unmount } = render(
      <Provider store={store}>
        <HrJsonEditor reportId="r-edit-field" getApi={jest.fn()} />
      </Provider>,
    );


    await waitFor(() => {
      const parsed = yaml.load(screen.getByTestId("hr-json-model-editor").value);
      expect(parsed?.model?.data?.query).toBe(CREATED_DATE_SQL);
    });

    // 1. Direct YAML edit: replace created_date -> created_time in x-axis, color, data.fields, and filter
    const editedYaml = yaml.load(screen.getByTestId("hr-json-model-editor").value);
    editedYaml.model.data.fields[0] = { name: "created_time", type: "time" };
    editedYaml.model.filters[0] = {
      field: "travel_details.created_time",
      operator: "equals",
      values: ["12:00:00"],
    };
    editedYaml.model.bands[0].elements[0].encodings["x-axis"] = "created_time";
    editedYaml.model.bands[0].elements[0].encodings.color = "created_time";

    const genQueryPayloads = [];
    const fetchDataPayloads = [];
    mockGenerateQueryReq.mockImplementationOnce((fd, _uri, cb) => {
      genQueryPayloads.push(fd);
      cb({ status: 200, query: CREATED_TIME_SQL, metadata: ctimeMeta, data: [] });
    });
    mockFetchDataReq.mockImplementationOnce((fd, _uri, cb) => {
      fetchDataPayloads.push(fd);
      cb({ status: 200, data: [{ created_time: "12:00:00", sum_travel_cost: 300 }], metadata: ctimeMeta });
    });

    fireEvent.change(screen.getByTestId("hr-json-model-editor"), {
      target: { value: yaml.dump(editedYaml) },
    });
    fireEvent.click(screen.getByTestId("hr-json-apply"));

    await waitFor(() => {
      expect(fetchDataPayloads).toHaveLength(1);
    });

    const appliedReport = store.getState().hreport.present.reports[0];
    // HReport internal state contains created_time with resolved columnID & no stale created_date
    expect(appliedReport.fields.some((f) => f.column.includes("created_date"))).toBe(false);
    const createdTimeField = appliedReport.fields.find((f) => f.addedAs === "column");
    expect(createdTimeField).toMatchObject({
      column: "travel_details.created_time",
      columnID: "col-ctime",
      alias: "created_time",
    });
    const sumCostField = appliedReport.fields.find((f) => f.addedAs === "row");
    expect(sumCostField).toMatchObject({
      column: "travel_details.travel_cost",
      columnID: "col-cost",
      aggregate: ["db.generic.aggregate.sum"],
      orderBy: ["ASC"],
    });
    expect(appliedReport.filters[0]).toMatchObject({
      column: "travel_details.created_time",
      columnID: "col-ctime",
      alias: "created_time",
      values: ["12:00:00"],
    });
    expect(appliedReport.styles).toBe(".custom-edit { color: navy; }");
    expect(appliedReport.sqlString).toBe(CREATED_TIME_SQL);

    // SQL Viewer API & fetchData received created_time (not created_date)
    expect(genQueryPayloads[0].columns).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          alias: "created_time",
          column: { id: "col-ctime", name: "HIUSER.travel_details.created_time" },
        }),
      ]),
    );
    expect(fetchDataPayloads[0].columns).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          alias: "created_time",
          column: { id: "col-ctime", name: "HIUSER.travel_details.created_time" },
        }),
      ]),
    );
    expect(appliedReport.reportData.data).toEqual([{ created_time: "12:00:00", sum_travel_cost: 300 }]);

    // Editor now shows updated SQL and created_time fields
    await waitFor(() => {
      const refreshedYaml = yaml.load(screen.getByTestId("hr-json-model-editor").value);
      expect(refreshedYaml.model.data.query).toBe(CREATED_TIME_SQL);
      expect(refreshedYaml.model.data.fields[0].name).toBe("created_time");
    });

    // 2. Save & Reopen: getSaveData strips sqlString/sqlMetadata while keeping created_time; reopen regenerates CREATED_TIME_SQL
    const savePayload = baseUtils.getSaveData(appliedReport);
    expect(savePayload.sqlString).toBeUndefined();
    expect(savePayload.sqlMetadata).toBeUndefined();
    expect(savePayload.state.fields.some((f) => f.column === "travel_details.created_time")).toBe(true);

    unmount();
    mockGenerateQueryReq.mockImplementationOnce((_fd, _uri, cb) => {
      cb({ status: 200, query: CREATED_TIME_SQL, metadata: ctimeMeta, data: [] });
    });
    const reopenedBackendModel = {
      data_model: {
        sql: CREATED_TIME_SQL,
        columns: [
          {
            alias: "created_time",
            column: { id: "col-ctime", name: "travel_details.created_time" },
          },
          {
            alias: "sum_travel_cost",
            column: { id: "col-cost", name: "travel_details.travel_cost" },
            aggregate: true,
            aggregateList: ["db.generic.aggregate.sum"],
          },
        ],
        functions: {
          aggregate: [
            {
              column: { id: "col-cost", name: "travel_details.travel_cost" },
              function: "db.generic.aggregate.sum",
              alias: "sum_travel_cost",
            },
          ],
          groupBy: [{ column: "created_time" }],
        },
        filters: [
          {
            alias: "created_time",
            column: { id: "col-ctime", name: "travel_details.created_time" },
            condition: "EQUALS",
            values: ["12:00:00"],
            dataType: "time",
          },
        ],
        filterExpression: [],
        limitBy: 50,
      },
      viz_model: {
        data: { columns: ["created_time"], rows: ["sum_travel_cost"] },
        chart: { viz: "bar", mark: "Chart" },
        properties: { legend: { show: true } },
      },
      interactions: {
        selectedType: "Antcharts",
        subVizType: "bar",
        dualaxis: false,
      },
    };
    const reopenedState = {
      ...appliedReport,
      sqlString: "",
      sqlMetadata: undefined,
      instantSemantic: {
        reportModel: reopenedBackendModel,
        chatId: "chat-edit-field",
      },
    };
    const { store: reopenedStore } = buildHReportStore(reopenedState);
    render(
      <Provider store={reopenedStore}>
        <HrJsonEditor reportId="r-edit-field" getApi={jest.fn()} />
      </Provider>,
    );
    const reopenToggle = screen.getByTestId("hi-hr-json-report-model-toggle");
    if (reopenToggle.getAttribute("aria-checked") !== "true") {
      fireEvent.click(reopenToggle);
    }
    await waitFor(() => {
      const parsedReopen = yaml.load(screen.getByTestId("hr-json-model-editor").value);
      expect(parsedReopen.model.data.query).toBe(CREATED_TIME_SQL);
    });

    // 3. Direct JSON edit: switch YAML -> JSON (restored Instant BI schema), change created_time -> created_date, and apply
    fireEvent.click(screen.getByRole("radio", { name: "JSON" }));
    await waitFor(() => {
      expect(screen.getByTestId("hr-json-model-editor")).toHaveAttribute("data-language", "json");
    });
    const jsonModel = JSON.parse(screen.getByTestId("hr-json-model-editor").value);
    expect(jsonModel.model).toBeUndefined();
    expect(jsonModel.viz_model).toBeDefined();
    expect(jsonModel.data_model).toBeDefined();
    jsonModel.viz_model.data.columns[0] = "created_date";
    jsonModel.data_model.columns[0] = {
      alias: "created_date",
      column: { name: "travel_details.created_date" },
    };
    jsonModel.data_model.functions.groupBy = [{ column: "created_date" }];
    jsonModel.data_model.filters[0].alias = "created_date";
    jsonModel.data_model.filters[0].column = { name: "travel_details.created_date" };

    mockGenerateQueryReq.mockImplementationOnce((_fd, _uri, cb) => {
      cb({ status: 200, query: CREATED_DATE_SQL, metadata: cdateMeta, data: [] });
    });
    mockFetchDataReq.mockImplementationOnce((_fd, _uri, cb) => {
      cb({ status: 200, data: [{ created_date: "2025-01-01", sum_travel_cost: 150 }], metadata: cdateMeta });
    });

    fireEvent.change(screen.getByTestId("hr-json-model-editor"), {
      target: { value: JSON.stringify(jsonModel, null, 2) },
    });
    fireEvent.click(screen.getByTestId("hr-json-apply"));

    await waitFor(() => {
      const updated = reopenedStore.getState().hreport.present.reports[0];
      expect(updated.fields.find((f) => f.addedAs === "column").column).toBe("travel_details.created_date");
      expect(updated.filters[0].column).toBe("travel_details.created_date");
      expect(updated.sqlString).toBe(CREATED_DATE_SQL);
    });

    // 4. Invalid replacement field triggers metadata-mismatch warning without calling fetchData (matches Report Spec)
    const fetchCallsBeforeInvalid = mockFetchDataReq.mock.calls.length;
    mockNotifyWarning.mockClear();
    const badJson = JSON.parse(screen.getByTestId("hr-json-model-editor").value);
    badJson.viz_model.data.columns[0] = "non_existent_col";
    badJson.data_model.columns[0] = {
      alias: "non_existent_col",
      column: { name: "travel_details.non_existent_col" },
    };
    fireEvent.change(screen.getByTestId("hr-json-model-editor"), {
      target: { value: JSON.stringify(badJson, null, 2) },
    });
    fireEvent.click(screen.getByTestId("hr-json-apply"));

    await waitFor(() => {
      expect(mockNotifyWarning).toHaveBeenCalledTimes(1);
    });
    expect(mockFetchDataReq).toHaveBeenCalledTimes(fetchCallsBeforeInvalid);
    expect(dispatched.length).toBeGreaterThan(0);
  });
});
