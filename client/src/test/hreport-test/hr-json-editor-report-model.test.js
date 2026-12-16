import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Provider } from "react-redux";
import { createStore } from "redux";
import yaml from "js-yaml";

jest.setTimeout(30000);

const __originalFetch = global.fetch;
global.fetch = jest.fn((url, ...rest) => {
  const urlStr = String(url);
  if (urlStr.includes(".wasm") || urlStr.includes("muze")) {
    return new Promise(() => {});
  }
  return __originalFetch ? __originalFetch(url, ...rest) : Promise.reject(new Error("fetch not available"));
});
afterAll(() => {
  global.fetch = __originalFetch;
});

const applyReportModelToActiveHreport = jest.fn(() => Promise.resolve({ error: false }));
const mockCopyToClipboard = jest.fn(() => Promise.resolve());

jest.mock("../../components/common/json-editor", () => ({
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
  unwrapStatePayload: (data) => (data && typeof data === "object" && data.state != null
    ? (typeof data.state === "string" ? JSON.parse(data.state) : data.state)
    : data),
}));

jest.mock("../../components/hi-notifications/notify", () => () => ({
  success: jest.fn(),
  error: jest.fn(),
  warning: jest.fn(),
}));

jest.mock("../../components/hi-instant-bi/utils/instant-bi-requests", () => ({
  __esModule: true,
  applyReportModelToActiveHreport: (...args) => applyReportModelToActiveHreport(...args),
}));

jest.mock("../../components/hi-reports/utils/base", () => ({
  __esModule: true,
  generateReport: jest.fn(),
  openMetadata: jest.fn(),
  fetchReportSqlQuery: jest.fn(async (report) => ({
    error: false,
    query: report?.sqlString
      || "SELECT travel_details.destination AS Destination FROM travel_details GROUP BY travel_details.destination",
  })),
}));

const { generateReport, openMetadata } = require("../../components/hi-reports/utils/base");
const HrJsonEditor = require("../../components/hi-reports/hi-editing-area/components/json/hr-json-editor").default;

const REPORT_ID = "report-1";

// Canonical Isomorphic Report Model helpers (`model:` envelope, profile: minimal)
const getBand = (parsed, name) =>
  (parsed?.model?.bands || []).find((band) => band?.name === name);
const getDetailElement = (parsed) =>
  (getBand(parsed, "Minimal") || getBand(parsed, "detail"))?.elements?.[0];
const getHeaderTitle = (parsed) =>
  getBand(parsed, "header")?.elements?.find((el) => el?.id === "report-title")?.value;
const legacyReportModel = {
  viz_model: {
    data: { columns: ["Travel Type"] },
    chart: { mark: "Chart", viz: "bar" },
  },
  data_model: {
    columns: [{ alias: "Travel Type", column: { id: "col-tt", name: "travel.travel_type" } }],
  },
};

const buildStore = (instantSemantic) => createStore((state = {
  app: { applicationSettingsData: { userData: { user: {} } } },
  hreport: {
    present: {
      reports: [{
        id: REPORT_ID,
        active: true,
        metadata: {
          name: "HIUSER",
          tables: {
            travel: {
              name: "travel",
              alias: "travel",
              columns: {
                travel_type: { id: "col-tt", name: "travel_type", alias: "travel_type", type: { VARCHAR: "text" } },
              },
            },
          },
        },
        functions: {},
        databaseFunctions: {},
        dateFunctions: {},
        instantSemantic,
      }],
    },
  },
}) => state);

describe("HrJsonEditor - v2 report model apply, sync, and portability", () => {
  beforeEach(() => {
    applyReportModelToActiveHreport.mockClear();
    generateReport.mockClear();
    openMetadata.mockClear();
  });

  test("keeps chatId and chatSequenceId when applying an edited report model on an explored report", async () => {
    const store = buildStore({
      reportModel: legacyReportModel,
      chatId: "chat-123",
      chatSequenceId: "seq-9",
      userInput: "travel cost by type",
      insight: "International leads spend.",
    });

    render(
      <Provider store={store}>
        <HrJsonEditor reportId={REPORT_ID} getApi={jest.fn()} />
      </Provider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("hr-json-apply")).toHaveTextContent("Apply Report Model");
    });

    const editor = screen.getByTestId("hr-json-model-editor");
    expect(editor).toHaveAttribute("data-language", "yaml");
    const nextModel = {
      ...legacyReportModel,
      viz_model: { ...legacyReportModel.viz_model, chart: { mark: "Chart", viz: "line" } },
    };
    fireEvent.change(editor, { target: { value: JSON.stringify(nextModel, null, 2) } });
    fireEvent.click(screen.getByTestId("hr-json-apply"));

    await waitFor(() => {
      expect(generateReport).toHaveBeenCalledWith(
        expect.objectContaining({
          id: REPORT_ID,
          instantSemantic: expect.objectContaining({
            reportModel: nextModel,
            chatId: "chat-123",
            chatSequenceId: "seq-9",
            userInput: "travel cost by type",
            insight: "International leads spend.",
          }),
        }),
        expect.any(Function),
        expect.any(Function),
      );
      expect(applyReportModelToActiveHreport).not.toHaveBeenCalled();
    });
  });

  test("opens regular reports on Report Model by default, defaults Report Model to YAML, supports YAML/JSON switch, and does not attach instantSemantic", async () => {
    const regularStore = createStore((state = {
      app: { applicationSettingsData: { userData: { user: {} } } },
      hreport: {
        present: {
          reports: [{
            id: REPORT_ID,
            active: true,
            metadata: {
              name: "HIUSER",
              tables: {
                travel_details: {
                  name: "travel_details",
                  columns: {
                    destination: { id: "col-dest", name: "destination", alias: "destination" },
                  },
                },
              },
            },
            selectedType: "Antcharts",
            marksList: [{ value: "_all_", subVizType: "bar" }],
            fields: [{
              id: "f1",
              addedAs: "column",
              alias: "Destination",
              column: "travel_details.destination",
              columnID: "col-dest",
              groupBy: ["db.generic.groupBy.group"],
            }],
            filters: [],
            options: { sample: "sample", limitBy: 50 },
            scripts: [],
            properties: {},
          }],
        },
      },
    }) => state);

    const getApi = jest.fn();
    render(
      <Provider store={regularStore}>
        <HrJsonEditor reportId={REPORT_ID} getApi={getApi} />
      </Provider>,
    );

    const toggle = screen.getByTestId("hi-hr-json-report-model-toggle");
    expect(toggle).not.toBeDisabled();
    expect(screen.getByTestId("hr-json-apply")).toHaveTextContent("Apply Report Model");

    // Users can still switch to Report Spec and back.
    fireEvent.click(toggle);
    expect(screen.getByTestId("hr-json-apply")).toHaveTextContent("Apply JSON");
    fireEvent.click(toggle);
    expect(screen.getByTestId("hr-json-apply")).toHaveTextContent("Apply Report Model");

    const editor = screen.getByTestId("hr-json-model-editor");
    expect(editor).toHaveAttribute("data-language", "yaml");
    let derivedYaml;
    await waitFor(() => {
      derivedYaml = yaml.load(editor.value);
      expect(derivedYaml.model.data.query).toBe(
        "SELECT travel_details.destination AS Destination FROM travel_details GROUP BY travel_details.destination",
      );
    });
    expect(derivedYaml.model).toMatchObject({ version: "1.0", type: "report", profile: "minimal" });
    expect(derivedYaml.model.layout).toBeUndefined();
    expect(derivedYaml.model.data.mode).toBeUndefined();
    expect(derivedYaml.model.data.limit).toBeUndefined();
    expect(derivedYaml.model.data.options).toBeUndefined();
    expect(derivedYaml.model.theme).toBeUndefined();
    expect(derivedYaml.model.export).toBeUndefined();
    expect(derivedYaml.model.data.mql).toBeUndefined();
    expect(derivedYaml.model.data.fields).toEqual([{ name: "Destination", type: "string" }]);
    expect(derivedYaml.model.bands[0].name).toBe("Minimal");
    expect(getDetailElement(derivedYaml)).toEqual({
      id: "primary-viz",
      type: "bar",
      encodings: { "x-axis": "Destination" },
    });
    // Old top-level v2 keys are no longer displayed
    expect(derivedYaml.columns).toBeUndefined();
    expect(derivedYaml.visualization).toBeUndefined();

    // Switch YAML -> JSON using format toggle -> regular reports without backend response.report_model show unavailable notice & empty editor
    const jsonRadio = screen.getByRole("radio", { name: "JSON" });
    fireEvent.click(jsonRadio);
    await waitFor(() => {
      expect(editor).toHaveAttribute("data-language", "json");
      expect(editor.value).toBe("");
      expect(screen.getByTestId("hi-report-modal-json-unavailable")).toBeInTheDocument();
    });

    // Switch back JSON -> YAML restores the canonical YAML cleanly
    fireEvent.click(screen.getByRole("radio", { name: "YAML" }));
    await waitFor(() => {
      expect(editor).toHaveAttribute("data-language", "yaml");
      expect(yaml.load(editor.value).model.bands[0].elements[0].type).toBe("bar");
    });

    // Paste a valid Instant BI JSON payload -> unavailable notice clears and Apply runs without attaching instantSemantic
    fireEvent.click(screen.getByRole("radio", { name: "JSON" }));
    await waitFor(() => {
      expect(editor).toHaveAttribute("data-language", "json");
    });
    const updatedModel = {
      data_model: {
        columns: [
          {
            alias: "Destination",
            column: { id: "col-dest", name: "travel_details.destination" },
          },
        ],
        functions: {
          aggregate: [],
          groupBy: [{ column: "Destination" }],
        },
        limitBy: 50,
      },
      viz_model: {
        data: { columns: ["Destination"], rows: [] },
        chart: { mark: "Chart", viz: "line" },
        properties: {},
      },
    };
    fireEvent.change(editor, { target: { value: JSON.stringify(updatedModel, null, 2) } });
    fireEvent.click(screen.getByTestId("hr-json-apply"));

    await waitFor(() => {
      expect(generateReport).toHaveBeenCalledWith(
        expect.objectContaining({
          id: REPORT_ID,
          selectedType: "Antcharts",
          marksList: expect.arrayContaining([
            expect.objectContaining({ value: "_all_", subVizType: "line" }),
          ]),
        }),
        expect.any(Function),
        getApi,
      );
      expect(generateReport.mock.calls[0][0].instantSemantic).toBeUndefined();
    });
  });

  test("syncs UI / Redux changes and Report Spec apply into v2 Report Model immediately", async () => {
    const initialState = {
      app: { applicationSettingsData: { userData: { user: {} } } },
      hreport: {
        present: {
          reports: [{
            id: REPORT_ID,
            active: true,
            metadata: {
              name: "HIUSER",
              tables: {
                travel_details: {
                  name: "travel_details",
                  columns: {
                    destination: { id: "col-dest", name: "destination", alias: "destination" },
                  },
                },
              },
            },
            selectedType: "Table",
            marksList: [{ value: "_all_", subVizType: "" }],
            fields: [],
            filters: [],
            options: { sample: "sample", limitBy: 50 },
            scripts: [],
            properties: {},
          }],
        },
      },
    };
    const syncStore = createStore((state = initialState, action) => {
      if (action.type === "LOAD_REPORT_DATA") {
        return {
          ...state,
          hreport: {
            ...state.hreport,
            present: {
              ...state.hreport.present,
              reports: state.hreport.present.reports.map((report) =>
                report.id === REPORT_ID ? { ...report, ...action.payload } : report,
              ),
            },
          },
        };
      }
      return state;
    });

    render(
      <Provider store={syncStore}>
        <HrJsonEditor reportId={REPORT_ID} getApi={jest.fn()} />
      </Provider>,
    );

    // HReport opens on Report Model by default; switch to Report Spec for this edit.
    fireEvent.click(screen.getByTestId("hi-hr-json-report-model-toggle"));
    const editor = screen.getByTestId("hr-json-model-editor");
    const spec = JSON.parse(editor.value);
    const updatedSpec = {
      ...spec,
      selectedType: "Antcharts",
      marksList: [{ value: "_all_", subVizType: "arc" }],
    };
    fireEvent.change(editor, { target: { value: JSON.stringify(updatedSpec, null, 2) } });
    fireEvent.click(screen.getByTestId("hr-json-apply"));

    fireEvent.click(screen.getByTestId("hi-hr-json-report-model-toggle"));

    await waitFor(() => {
      const syncedModel = yaml.load(screen.getByTestId("hr-json-model-editor").value);
      expect(getDetailElement(syncedModel).type).toBe("pie");
    });

    // Simulate a live UI edit in Redux (e.g. changing chart title) -> Report Model updates live
    syncStore.dispatch({
      type: "LOAD_REPORT_DATA",
      payload: {
        properties: { title: { show: true, value: "Live UI Title" } },
      },
    });

    await waitFor(() => {
      const syncedAfterUi = yaml.load(screen.getByTestId("hr-json-model-editor").value);
      expect(getHeaderTitle(syncedAfterUi)).toBe("Live UI Title");
    });
  });

  test("blocks Report Model apply on metadata mismatch without invoking generateReport", async () => {
    const mismatchStore = createStore((state = {
      app: { applicationSettingsData: { userData: { user: {} } } },
      hreport: {
        present: {
          reports: [{
            id: REPORT_ID,
            active: true,
            metadata: {
              name: "HIUSER",
              tables: {
                travel_details: {
                  name: "travel_details",
                  columns: {
                    destination: { id: "col-dest", name: "destination", alias: "destination" },
                  },
                },
              },
            },
            fields: [],
            filters: [],
            marksList: [{ value: "_all_", subVizType: "" }],
            options: { sample: "sample", limitBy: 50 },
            scripts: [],
            properties: {},
          }],
        },
      },
    }) => state);

    render(
      <Provider store={mismatchStore}>
        <HrJsonEditor reportId={REPORT_ID} getApi={jest.fn()} />
      </Provider>,
    );

    fireEvent.change(screen.getByTestId("hr-json-model-editor"), {
      target: {
        value: "columns:\n  - unknown_ghost_col\nvisualization:\n  type: table",
      },
    });
    fireEvent.click(screen.getByTestId("hr-json-apply"));

    await waitFor(() => {
      expect(generateReport).not.toHaveBeenCalled();
      expect(applyReportModelToActiveHreport).not.toHaveBeenCalled();
    });
  });

  test("preserves colors, marks, properties, and styles when v2 Report Model YAML is pasted into an empty new tab (auto-loading metadata)", async () => {
    const metadata = {
      name: "HIUSER",
      metadataDir: "/meta",
      metadataName: "dimdate",
      tables: {
        dimdate: {
          name: "dimdate",
          columns: {
            created_date: { id: "col-date", name: "created_date", alias: "created_date" },
            dim_id: { id: "col-id", name: "dim_id", alias: "dim_id" },
          },
        },
      },
    };

    const tab1Report = {
      id: "tab-1",
      active: true,
      metadata,
      selectedType: "GridChart",
      combine: false,
      activeMark: "m-1",
      marksList: [{
        value: "_all_",
        id: "m-1",
        subVizType: "bar",
        color: { fields: [{ id: "f-date-1" }] },
        size: { fields: [] },
        label: { fields: [] },
        tooltip: { fields: [] },
        shape: { fields: [] },
        detail: { fields: [] },
      }],
      fields: [
        {
          id: "f-date-1",
          addedAs: "column",
          alias: "created_date",
          column: "dimdate.created_date",
          columnID: "col-date",
          groupBy: ["db.generic.groupBy.group"],
        },
        {
          id: "f-sum-1",
          addedAs: "row",
          alias: "sum_dim_id",
          column: "dimdate.dim_id",
          columnID: "col-id",
          aggregate: ["db.generic.aggregate.sum"],
        },
      ],
      filters: [],
      properties: {
        formatColor: {
          defaultColor: { r: 220, g: 50, b: 120, a: 1 },
          dataColors: [{ value: "2018-06-01", color: "#DC3278" }],
        },
        chartTheme: {
          colorPalette: ["#DC3278", "#2ECC71"],
          enableCustomColors: true,
          paletteName: "Custom",
        },
        legend: { legendPosition: "right" },
      },
      chartColorPalette: { "Custom Colors": { Custom: ["#DC3278", "#2ECC71"] } },
      stylesId: "hi-report-tab1",
      styles: "#hi-report-tab1 .custom-bar { opacity: 0.9; }",
      options: { sample: "sample", limitBy: 50 },
      scripts: [],
    };

    const tab1Store = createStore((state = {
      app: { applicationSettingsData: { userData: { user: {} } } },
      hreport: { present: { reports: [tab1Report] } },
    }) => state);

    const { unmount } = render(
      <Provider store={tab1Store}>
        <HrJsonEditor reportId="tab-1" getApi={jest.fn()} />
      </Provider>,
    );

    await waitFor(() => {
      const visibleYaml = screen.getByTestId("hr-json-model-editor").value;
      expect(visibleYaml).not.toContain("_preserve");
      const parsed = yaml.load(visibleYaml);
      const detail = getDetailElement(parsed);
      expect(parsed.model.profile).toBe("minimal");
      expect(detail.type).toBe("gridBar");
      expect(detail.encodings.color).toBe("created_date");
      expect(detail.colors.theme.paletteName).toBe("Custom");
    });
    mockCopyToClipboard.mockClear();
    fireEvent.click(screen.getByTestId("hr-json-copy"));
    await waitFor(() => {
      expect(mockCopyToClipboard).toHaveBeenCalledTimes(1);
    });
    const copiedModelYaml = mockCopyToClipboard.mock.calls[0][0];
    expect(yaml.load(copiedModelYaml).model._preserve).toBeTruthy();
    unmount();

    // Open brand-new empty Tab 2 WITHOUT metadata preloaded -> must resolve metadata automatically!
    let tab2State = {
      app: { applicationSettingsData: { userData: { user: {} } } },
      hreport: {
        present: {
          reports: [{
            id: "tab-2-uuid",
            active: true,
            metadata: null,
            selectedType: "",
            marksList: [{ value: "_all_", id: "m-tab2", subVizType: "" }],
            fields: [],
            filters: [],
            properties: {},
            options: { sample: "sample", limitBy: 50 },
            scripts: [],
          }],
        },
      },
    };
    const baseTab2Store = createStore((state = tab2State, action) => {
      if (action.type === "LOAD_REPORT_DATA") {
        tab2State = {
          ...state,
          hreport: {
            ...state.hreport,
            present: {
              ...state.hreport.present,
              reports: state.hreport.present.reports.map((report) =>
                report.id === "tab-2-uuid" ? { ...report, ...action.payload } : report,
              ),
            },
          },
        };
        return tab2State;
      }
      return state;
    });
    const rawDispatch = baseTab2Store.dispatch.bind(baseTab2Store);
    baseTab2Store.dispatch = (action) => {
      if (typeof action === "function") {
        return action(baseTab2Store.dispatch, baseTab2Store.getState);
      }
      return rawDispatch(action);
    };

    openMetadata.mockImplementation(async () => ({
      error: false,
      metadata,
      funcs: { functions: {}, databaseFunctions: {} },
      dateFunctions: {},
    }));

    const tab2GetApi = jest.fn();
    render(
      <Provider store={baseTab2Store}>
        <HrJsonEditor reportId="tab-2-uuid" getApi={tab2GetApi} />
      </Provider>,
    );

    fireEvent.change(screen.getByTestId("hr-json-model-editor"), {
      target: { value: copiedModelYaml },
    });
    fireEvent.click(screen.getByTestId("hr-json-apply"));

    await waitFor(() => {
      expect(openMetadata).toHaveBeenCalledWith(
        { location: "/meta", metadataFileName: "dimdate.metadata" },
        expect.any(Function),
      );
      const finalTab2 = baseTab2Store.getState().hreport.present.reports[0];
      const dateField = finalTab2.fields.find((f) => f.alias === "created_date");
      expect(dateField).toBeDefined();
      expect(dateField.id).not.toBe("f-date-1");
      expect(finalTab2.marksList[0].color.fields).toEqual([{ id: dateField.id }]);
      expect(finalTab2.properties.formatColor).toEqual(
        expect.objectContaining(tab1Report.properties.formatColor),
      );
      expect(finalTab2.properties.chartTheme).toEqual(
        expect.objectContaining(tab1Report.properties.chartTheme),
      );
      expect(finalTab2.chartColorPalette).toEqual(tab1Report.chartColorPalette);
      expect(finalTab2.stylesId).toBe("hi-report-tab");
      expect(finalTab2.styles).toBe("#hi-report-tab .custom-bar { opacity: 0.9; }");
      expect(generateReport).toHaveBeenCalledWith(
        expect.objectContaining({ id: "tab-2-uuid", selectedType: "GridChart" }),
        expect.any(Function),
        tab2GetApi,
      );
    });
  });

  test("shows a completely blank editor on an empty report without banner text", async () => {
    const emptyStore = createStore((state = {
      app: { applicationSettingsData: { userData: { user: {} } } },
      hreport: {
        present: {
          reports: [{
            id: REPORT_ID,
            active: true,
            metadata: { name: "HIUSER", tables: {} },
            reportInfo: { location: "", uuid: "", reportName: "Untitled 1" },
            selectedType: "",
            marksList: [{ value: "_all_", id: "m1", subVizType: "", color: { fields: [] }, size: { fields: [] }, label: { fields: [] }, tooltip: { fields: [] }, shape: { fields: [] }, detail: { fields: [] } }],
            fields: [],
            filters: [],
            options: { sample: "sample", limitBy: 50 },
            scripts: [],
            properties: {},
          }],
        },
      },
    }) => state);

    render(
      <Provider store={emptyStore}>
        <HrJsonEditor reportId={REPORT_ID} getApi={jest.fn()} />
      </Provider>,
    );

    await waitFor(() => {
      expect(screen.queryByTestId("hi-hr-json-model-empty-state")).toBeNull();
      expect(screen.getByTestId("hr-json-model-editor").value).toBe("");
    });
  });

  test("preserves exact YAML comments and formatting after Apply and Redux updates, and keeps JSON when JSON is entered", async () => {
    const initialState = {
      app: { applicationSettingsData: { userData: { user: {} } } },
      hreport: {
        present: {
          reports: [{
            id: REPORT_ID,
            active: true,
            metadata: {
              name: "HIUSER",
              tables: {
                travel_details: {
                  name: "travel_details",
                  alias: "travel_details",
                  columns: {
                    destination: { id: "col-dest", name: "destination", alias: "destination", type: { VARCHAR: "text" } },
                  },
                },
              },
            },
            selectedType: "Antcharts",
            marksList: [{ value: "_all_", id: "m1", subVizType: "bar" }],
            fields: [{
              id: "f1",
              addedAs: "column",
              alias: "Destination",
              column: "travel_details.destination",
              columnID: "col-dest",
              groupBy: ["db.generic.groupBy.group"],
            }],
            filters: [],
            options: { sample: "sample", limitBy: 50 },
            scripts: [],
            properties: {},
          }],
        },
      },
    };
    const yamlStore = createStore((state = initialState, action) => {
      if (action.type === "LOAD_REPORT_DATA") {
        return {
          ...state,
          hreport: {
            ...state.hreport,
            present: {
              ...state.hreport.present,
              reports: state.hreport.present.reports.map((report) =>
                report.id === REPORT_ID ? { ...report, ...action.payload } : report,
              ),
            },
          },
        };
      }
      return state;
    });

    render(
      <Provider store={yamlStore}>
        <HrJsonEditor reportId={REPORT_ID} getApi={jest.fn()} />
      </Provider>,
    );

    const editor = screen.getByTestId("hr-json-model-editor");
    const yamlInput = [
      "# User YAML comment preserved on same-tab Apply",
      "columns:",
      "  - field: destination",
      "    as: Destination",
      "visualization:",
      "  type: line",
    ].join("\n");

    fireEvent.change(editor, { target: { value: yamlInput } });
    expect(editor).toHaveAttribute("data-language", "yaml");
    fireEvent.click(screen.getByTestId("hr-json-apply"));

    await waitFor(() => {
      expect(generateReport).toHaveBeenCalledTimes(1);
      expect(editor).toHaveAttribute("data-language", "yaml");
      expect(editor.value).toBe(yamlInput);
    });

    yamlStore.dispatch({
      type: "LOAD_REPORT_DATA",
      payload: { reportData: { data: [{ Destination: "NYC" }] } },
    });

    await waitFor(() => {
      expect(editor).toHaveAttribute("data-language", "yaml");
      expect(editor.value).toBe(yamlInput);
    });

    const jsonInput = JSON.stringify({
      columns: [{ field: "destination", as: "Destination" }],
      visualization: { type: "bar" },
    }, null, 2);
    fireEvent.change(editor, { target: { value: jsonInput } });
    expect(editor).toHaveAttribute("data-language", "json");
    fireEvent.click(screen.getByTestId("hr-json-apply"));

    await waitFor(() => {
      expect(editor).toHaveAttribute("data-language", "json");
      expect(editor.value).toBe(jsonInput);
    });
  });

  test("resets unsaved state and avoids stale model text when switching reportId tabs", async () => {
    const store = createStore((state = {
      app: { applicationSettingsData: { userData: { user: {} } } },
      hreport: {
        present: {
          reports: [
            {
              id: "tab-a",
              active: false,
              metadata: { name: "HIUSER", tables: {} },
              selectedType: "Antcharts",
              marksList: [{ value: "_all_", subVizType: "bar" }],
              fields: [],
              filters: [],
              properties: {},
            },
            {
              id: "tab-b",
              active: true,
              metadata: { name: "HIUSER", tables: {} },
              selectedType: "Antcharts",
              marksList: [{ value: "_all_", subVizType: "pie" }],
              fields: [],
              filters: [],
              properties: {},
            },
          ],
        },
      },
    }) => state);

    const { rerender } = render(
      <Provider store={store}>
        <HrJsonEditor reportId="tab-a" getApi={jest.fn()} />
      </Provider>,
    );

    fireEvent.change(screen.getByTestId("hr-json-model-editor"), {
      target: { value: "visualization:\n  type: line" },
    });
    expect(screen.getByTestId("hr-json-apply")).not.toBeDisabled();

    rerender(
      <Provider store={store}>
        <HrJsonEditor reportId="tab-b" getApi={jest.fn()} />
      </Provider>,
    );

    // Opens on the Report Model default for the new tab and clears unsaved edits from Tab A
    await waitFor(() => {
      expect(screen.getByTestId("hr-json-apply")).toHaveTextContent("Apply Report Model");
      expect(screen.getByTestId("hr-json-apply")).toBeDisabled();
    });

    await waitFor(() => {
      const tabBModel = yaml.load(screen.getByTestId("hr-json-model-editor").value);
      expect(getDetailElement(tabBModel).type).toBe("pie");
    });
  });

  test("passes Measure Names & Values (custom_frontend_field: true) safely to generateReport", async () => {
    const metadata = {
      name: "HIUSER",
      tables: {
        travel: {
          name: "travel",
          columns: {
            destination: { id: "col-d", name: "destination", alias: "destination", type: { VARCHAR: "text" } },
            travel_cost: { id: "col-c", name: "travel_cost", alias: "travel_cost", type: { INTEGER: "numeric" } },
          },
        },
      },
    };
    const store = createStore((state = {
      app: { applicationSettingsData: { userData: { user: {} } } },
      hreport: {
        present: {
          reports: [{
            id: REPORT_ID,
            active: true,
            metadata,
            fields: [],
            filters: [],
            marksList: [{ value: "_all_", id: "m1", subVizType: "" }],
            properties: {},
          }],
        },
      },
    }) => state);

    render(
      <Provider store={store}>
        <HrJsonEditor reportId={REPORT_ID} getApi={jest.fn()} />
      </Provider>,
    );

    fireEvent.change(screen.getByTestId("hr-json-model-editor"), {
      target: {
        value: [
          "columns:",
          "  - destination",
          "  - name: Measure Name",
          "    kind: measureName",
          "rows:",
          "  - name: Measure Value",
          "    kind: measureValue",
          "measures:",
          "  enabled: true",
          "  items:",
          "    - field: travel_cost",
          "      aggregation: sum",
          "visualization:",
          "  type: table",
        ].join("\n"),
      },
    });
    fireEvent.click(screen.getByTestId("hr-json-apply"));

    await waitFor(() => {
      expect(generateReport).toHaveBeenCalledTimes(1);
      const sentReport = generateReport.mock.calls[0][0];
      const mName = sentReport.fields.find((f) => f.column === "frontend_custom_measure_name");
      const mVal = sentReport.fields.find((f) => f.column === "frontend_custom_measure_value");
      expect(mName.custom_frontend_field).toBe(true);
      expect(mVal.custom_frontend_field).toBe(true);
      expect(mName.groupBy).toEqual([]);
      expect(sentReport.measures.enable).toBe(true);
    });
  });

  test("does not block Report Spec Apply even if Report Model serialization throws", async () => {
    let shouldThrowInModelSync = false;
    const instantSemanticWithGuard = {};
    Object.defineProperty(instantSemanticWithGuard, "reportModel", {
      enumerable: true,
      get() {
        if (shouldThrowInModelSync) {
          shouldThrowInModelSync = false;
          throw new Error("Simulated model serialization failure");
        }
        return undefined;
      },
    });

    const specStore = createStore((state = {
      app: { applicationSettingsData: { userData: { user: {} } } },
      hreport: {
        present: {
          reports: [{
            id: REPORT_ID,
            active: true,
            instantSemantic: instantSemanticWithGuard,
            metadata: {
              name: "HIUSER",
              tables: {
                travel_details: {
                  name: "travel_details",
                  columns: {
                    destination: { id: "col-dest", name: "destination", alias: "destination" },
                  },
                },
              },
            },
            selectedType: "Table",
            marksList: [{ value: "_all_", subVizType: "" }],
            fields: [{
              id: "f1",
              addedAs: "column",
              alias: "Destination",
              column: "travel_details.destination",
              columnID: "col-dest",
            }],
            filters: [],
            options: { sample: "sample", limitBy: 50 },
            scripts: [],
            properties: {},
          }],
        },
      },
    }) => state);

    render(
      <Provider store={specStore}>
        <HrJsonEditor reportId={REPORT_ID} getApi={jest.fn()} />
      </Provider>,
    );

    // HReport opens on Report Model by default; switch to Report Spec for this edit.
    fireEvent.click(screen.getByTestId("hi-hr-json-report-model-toggle"));
    const editor = screen.getByTestId("hr-json-model-editor");
    const spec = JSON.parse(editor.value);
    fireEvent.change(editor, {
      target: { value: JSON.stringify({ ...spec, selectedType: "Card" }, null, 2) },
    });
    shouldThrowInModelSync = true;
    fireEvent.click(screen.getByTestId("hr-json-apply"));

    await waitFor(() => {
      expect(generateReport).toHaveBeenCalledWith(
        expect.objectContaining({ id: REPORT_ID, selectedType: "Card" }),
        expect.any(Function),
        expect.any(Function),
      );
    });
  });

  test("records Report Model Apply in Redux undo/redo history and forwards table pagination options to generateReport", async () => {
    const { combineReducers } = require("redux");
    const undoable = require("redux-undo").default;
    const hreportReducer = require("../../redux/reducers/hreport.reducer").default;
    const { hreportUndoRedoConfig } = require("../../redux/undoRedoConfigs");
    const actionTypes = require("../../redux/actions/actionTypes").default;
    const { loadReportData } = require("../../redux/actions/hreport.actions");

    const initialReport = {
      id: REPORT_ID,
      active: true,
      instantSemantic: { reportModel: legacyReportModel },
      metadata: {
        name: "HIUSER",
        tables: {
          travel: {
            name: "travel",
            alias: "travel",
            columns: {
              travel_type: { id: "col-tt", name: "travel_type", alias: "travel_type", type: { VARCHAR: "text" } },
            },
          },
        },
      },
      functions: {},
      databaseFunctions: {},
      dateFunctions: {},
      selectedType: "Table",
      marksList: [{ value: "_all_", id: "m1", subVizType: "" }],
      fields: [{
        id: "f-tt",
        addedAs: "column",
        alias: "Travel Type",
        column: "travel.travel_type",
        columnID: "col-tt",
      }],
      filters: [],
      options: { sample: "sample", limitBy: 50 },
      scripts: [],
      properties: { table: { recordsPerPage: 25, fetchAllRecords: false } },
    };

    const store = createStore(
      combineReducers({
        app: (state = { applicationSettingsData: { userData: { user: {} } } }) => state,
        hreport: undoable(hreportReducer, hreportUndoRedoConfig),
      }),
    );
    store.dispatch(loadReportData({ ...initialReport, loadState: true, undoRedoAction: true }));
    const pastLenBefore = store.getState().hreport.past.length;

    const { unmount } = render(
      <Provider store={store}>
        <HrJsonEditor reportId={REPORT_ID} getApi={jest.fn()} />
      </Provider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("hr-json-apply")).toHaveTextContent("Apply Report Model");
    });

    const editor = screen.getByTestId("hr-json-model-editor");
    fireEvent.change(editor, {
      target: {
        value: [
          "columns:",
          "  - field: travel_type",
          "    as: Travel Type",
          "visualization:",
          "  type: bar",
          "  options:",
          "    table:",
          "      recordsPerPage: 100",
          "      fetchAllRecords: true",
        ].join("\n"),
      },
    });
    fireEvent.click(screen.getByTestId("hr-json-apply"));

    await waitFor(() => {
      const currentReport = store.getState().hreport.present.reports.find((r) => r.id === REPORT_ID);
      expect(currentReport.selectedType).toBe("Antcharts");
      expect(store.getState().hreport.past.length).toBe(pastLenBefore + 1);
      expect(generateReport).toHaveBeenCalledWith(
        expect.objectContaining({
          id: REPORT_ID,
          reportData: undefined,
          properties: expect.objectContaining({
            table: expect.objectContaining({ recordsPerPage: 100, fetchAllRecords: true }),
          }),
        }),
        expect.any(Function),
        expect.any(Function),
      );
    });

    unmount();
    store.dispatch({ type: actionTypes.HREPORT_UNDO });
    expect(
      store.getState().hreport.present.reports.find((r) => r.id === REPORT_ID).selectedType,
    ).toBe("Table");
  }, 60000);

  test("resolves metadata on empty (no-fields) Report Model Apply when metadata reference is provided", async () => {
    const resolvedMeta = {
      name: "HIUSER",
      location: "TravelData",
      fileName: "TravelData.metadata",
      tables: {
        travel: {
          name: "travel",
          alias: "travel",
          columns: {
            travel_type: { id: "col-tt", name: "travel_type", alias: "travel_type", type: { VARCHAR: "text" } },
          },
        },
      },
    };
    const dispatchedActions = [];
    let currentReportState = {
      id: REPORT_ID,
      active: true,
      metadata: null,
      fields: [],
      filters: [],
      marksList: [{ value: "_all_", id: "m1", subVizType: "" }],
      properties: {},
      instantSemantic: { reportModel: { viz_model: {}, data_model: {} } },
    };
    openMetadata.mockImplementation(async () => {
      currentReportState = { ...currentReportState, metadata: resolvedMeta };
      return { error: false, metadata: resolvedMeta };
    });

    const emptyStore = createStore((state = {
      app: { applicationSettingsData: { userData: { user: {} } } },
      hreport: { present: { reports: [currentReportState] } },
    }, action) => {
      dispatchedActions.push(action);
      if (action?.type && action?.payload?.id === REPORT_ID) {
        currentReportState = { ...currentReportState, ...action.payload };
        return { ...state, hreport: { present: { reports: [currentReportState] } } };
      }
      return state;
    });

    const { unmount } = render(
      <Provider store={emptyStore}>
        <HrJsonEditor reportId={REPORT_ID} getApi={jest.fn()} />
      </Provider>,
    );

    const editor = screen.getByTestId("hr-json-model-editor");
    fireEvent.change(editor, {
      target: {
        value: [
          "data:",
          "  source: TravelData.metadata",
          "  location: TravelData",
          "visualization:",
          "  type: pie",
        ].join("\n"),
      },
    });
    fireEvent.click(screen.getByTestId("hr-json-apply"));

    await waitFor(() => {
      expect(openMetadata).toHaveBeenCalledWith(
        expect.objectContaining({
          location: "TravelData",
          metadataFileName: "TravelData.metadata",
        }),
        expect.any(Function),
      );
      const loadAction = dispatchedActions.find((a) => a?.payload?.selectedType === "Antcharts");
      expect(loadAction).toBeDefined();
      expect(loadAction.payload.undoRedoAction).toBeUndefined();
    });
    unmount();
  });

  test("renders FilterValues and RangeSelection with Report Model transformed filters without isEnabled TypeError", async () => {
    const FilterValues = require("../../components/hi-reports/hi-editing-area/components/filters/filter-values").default;
    const RangeSelection = require("../../components/hi-reports/hi-editing-area/components/filters/range-selection").default;
    const { transformReportModelToSpec } = require("../../components/hi-reports/utils/hr-report-model-utils");

    const baseReport = {
      id: REPORT_ID,
      active: true,
      metadata: {
        name: "HIUSER",
        tables: {
          travel: {
            name: "travel",
            alias: "travel",
            columns: {
              travel_type: { id: "col-tt", name: "travel_type", alias: "travel_type", type: { VARCHAR: "text" } },
              travel_cost: { id: "col-tc", name: "travel_cost", alias: "travel_cost", type: { INTEGER: "numeric" } },
            },
          },
        },
      },
      fields: [],
      filters: [],
      marksList: [{ value: "_all_", id: "m1", subVizType: "" }],
      properties: {},
    };

    const transformed = transformReportModelToSpec({
      columns: [{ field: "travel_type", as: "Travel Type" }],
      filters: [
        { field: "travel_type", as: "Travel Type", operator: "in", values: ["Domestic"] },
        { field: "travel_cost", as: "Travel Cost", operator: "inRange", values: [100, 500] },
      ],
      visualization: { type: "table" },
    }, baseReport);

    expect(transformed.filters[0].cascade).toEqual({ isEnabled: false, filters: [], filtersCount: 0 });
    expect(transformed.filters[0].mapping.isEnabled).toBe(true);
    expect(transformed.filters[1].cascade).toEqual({ isEnabled: false, filters: [], filtersCount: 0 });
    expect(transformed.filters[1].mapping.isEnabled).toBe(true);

    const store = createStore((state = {
      app: { applicationSettingsData: { userData: { user: {} } } },
      hreport: { present: { reports: [transformed] } },
    }) => state);

    const { unmount } = render(
      <Provider store={store}>
        <FilterValues
          filter={transformed.filters[0]}
          values={transformed.filters[0].values}
          reportId={REPORT_ID}
          abortFilterValues={jest.fn()}
          getFilterValues={jest.fn()}
          onChange={jest.fn()}
        />
        <RangeSelection
          filter={transformed.filters[1]}
          values={transformed.filters[1].values}
          reportId={REPORT_ID}
          getMinMaxValues={jest.fn()}
          onChange={jest.fn()}
        />
      </Provider>,
    );
    unmount();
  });

  test("reconstructs Screenshot 1 & 2 scenario (gridBar + color encoding + dataColors tuples) across tabs in YAML and JSON", async () => {
    const travelMeta = {
      name: "HIUSER",
      metadataDir: "0007",
      metadataName: "Metadata_1",
      tables: {
        travel_details: {
          name: "travel_details",
          alias: "travel_details",
          columns: {
            booking_platform: { id: "c-bp", name: "booking_platform", alias: "booking_platform", type: { VARCHAR: "text" } },
            destination_id: { id: "c-did", name: "destination_id", alias: "destination_id", type: { INTEGER: "numeric" } },
            travel_type: { id: "c-tt", name: "travel_type", alias: "travel_type", type: { VARCHAR: "text" } },
          },
        },
        trvel_view: {
          name: "trvel_view",
          alias: "trvel_view",
          type: "view",
          columns: {
            booking_platform: { id: "v-bp", name: "booking_platform", alias: "booking_platform", type: { VARCHAR: "text" } },
            travel_type: { id: "v-tt", name: "travel_type", alias: "travel_type", type: { VARCHAR: "text" } },
          },
        },
      },
    };

    const tab1Report = {
      id: "tab-1",
      active: true,
      metadata: travelMeta,
      selectedType: "GridChart",
      combine: false,
      marksList: [{
        value: "_all_",
        id: "m-all-1",
        subVizType: "bar",
        color: { fields: [{ id: "f-tt-1" }] },
        size: { fields: [] },
        label: { fields: [] },
        tooltip: { fields: [] },
        shape: { fields: [] },
        detail: { fields: [] },
      }],
      fields: [
        {
          id: "f-bp-1",
          addedAs: "column",
          alias: "booking_platform",
          column: "travel_details.booking_platform",
          columnID: "c-bp",
          groupBy: ["db.generic.groupBy.group"],
        },
        {
          id: "f-did-1",
          addedAs: "row",
          alias: "sum_destination_id",
          column: "travel_details.destination_id",
          columnID: "c-did",
          aggregate: ["db.generic.aggregate.sum"],
          orderBy: ["asc"],
        },
        {
          id: "f-tt-1",
          addedAs: "color",
          alias: "travel_type",
          column: "travel_details.travel_type",
          columnID: "c-tt",
          groupBy: ["db.generic.groupBy.group"],
        },
      ],
      filters: [
        {
          uid: "flt-bp-1",
          alias: "booking_platform",
          column: "travel_details.booking_platform",
          columnID: "c-bp",
          condition: "IS_ONE_OF",
          values: [],
          groupBy: ["db.generic.groupBy.group"],
        },
      ],
      properties: {
        title: { show: true, value: "Post Execution-Set title to the report" },
        legend: { legendPosition: "bottom" },
        formatColor: {
          dataColors: [["formatColorField", ""], ["formatColorStyle", ""]],
          formatColorField: "",
          formatColorStyle: "",
        },
      },
      options: { sample: "sample", limitBy: 20, prependTableNameToAlias: true },
      scripts: [],
    };

    const tab1Store = createStore((state = {
      app: { applicationSettingsData: { userData: { user: {} } } },
      hreport: { present: { reports: [tab1Report] } },
    }) => state);

    const { unmount: unmountTab1 } = render(
      <Provider store={tab1Store}>
        <HrJsonEditor reportId="tab-1" getApi={jest.fn()} />
      </Provider>,
    );

    await waitFor(() => {
      const visibleYaml = screen.getByTestId("hr-json-model-editor").value;
      expect(visibleYaml).toContain("type: gridBar");
      expect(visibleYaml).not.toContain("_preserve");
    });
    mockCopyToClipboard.mockClear();
    fireEvent.click(screen.getByTestId("hr-json-copy"));
    await waitFor(() => {
      expect(mockCopyToClipboard).toHaveBeenCalledTimes(1);
    });
    const copiedYaml = mockCopyToClipboard.mock.calls[0][0];
    expect(yaml.load(copiedYaml).model._preserve).toBeTruthy();

    fireEvent.click(screen.getByRole("radio", { name: "JSON" }));
    await waitFor(() => {
      expect(screen.getByTestId("hr-json-model-editor").value).toBe("");
      expect(screen.getByTestId("hi-report-modal-json-unavailable")).toBeInTheDocument();
    });
    unmountTab1();

    generateReport.mockClear();
    openMetadata.mockClear();
    openMetadata.mockImplementation(async () => ({
      error: false,
      metadata: travelMeta,
      funcs: { functions: {}, databaseFunctions: {} },
      dateFunctions: {},
    }));

    let tab2State = {
      app: { applicationSettingsData: { userData: { user: {} } } },
      hreport: {
        present: {
          reports: [{
            id: "tab-2-empty",
            active: true,
            metadata: null,
            selectedType: "",
            marksList: [{ value: "_all_", id: "m-t2", subVizType: "" }],
            fields: [],
            filters: [],
            properties: {},
            options: { sample: "sample", limitBy: 50 },
            scripts: [],
          }],
        },
      },
    };
    const tab2Store = createStore((state = tab2State, action) => {
      if (action.type === "LOAD_REPORT_DATA") {
        tab2State = {
          ...state,
          hreport: {
            ...state.hreport,
            present: {
              ...state.hreport.present,
              reports: state.hreport.present.reports.map((r) =>
                r.id === "tab-2-empty" ? { ...r, ...action.payload } : r,
              ),
            },
          },
        };
        return tab2State;
      }
      return state;
    });
    const rawDispatch = tab2Store.dispatch.bind(tab2Store);
    tab2Store.dispatch = (action) =>
      typeof action === "function" ? action(tab2Store.dispatch, tab2Store.getState) : rawDispatch(action);

    const { unmount: unmountTab2 } = render(
      <Provider store={tab2Store}>
        <HrJsonEditor reportId="tab-2-empty" getApi={jest.fn()} />
      </Provider>,
    );

    fireEvent.change(screen.getByTestId("hr-json-model-editor"), { target: { value: copiedYaml } });
    fireEvent.click(screen.getByTestId("hr-json-apply"));

    await waitFor(() => {
      expect(generateReport).toHaveBeenCalledTimes(1);
    });

    const sent = generateReport.mock.calls[0][0];
    const sentColor = sent.fields.find((f) => f.addedAs === "color");
    expect(sentColor).toBeDefined();
    expect(sentColor.groupBy).toEqual(["db.generic.groupBy.group"]);
    expect(sent.fields.find((f) => f.addedAs === "column").groupBy).toEqual(["db.generic.groupBy.group"]);
    expect(sent.properties.formatColor.dataColors).toEqual([
      ["formatColorField", ""],
      ["formatColorStyle", ""],
    ]);
    unmountTab2();
  });

  test("reconstructs complex multi-feature report (custom SQL, DB function, hidden column, Measure Names/Values, filters, formatting) across tabs in YAML and JSON", async () => {
    const complexMeta = {
      name: "HIUSER",
      metadataDir: "0007",
      metadataName: "Metadata_1",
      tables: {
        travel_details: {
          name: "travel_details",
          alias: "travel_details",
          columns: {
            booking_platform: { id: "c-bp", name: "booking_platform", alias: "booking_platform", type: { VARCHAR: "text" } },
            destination_id: { id: "c-did", name: "destination_id", alias: "destination_id", type: { INTEGER: "numeric" } },
            travel_cost: { id: "c-tc", name: "travel_cost", alias: "travel_cost", type: { DOUBLE: "numeric" } },
            is_cancelled: { id: "c-ic", name: "is_cancelled", alias: "is_cancelled", type: { BOOLEAN: "boolean" } },
          },
        },
      },
    };
    const dbFuncs = {
      text: [{ name: "upper", databaseName: "text", returnType: "text", parameters: [{ name: "str", type: "text" }] }],
    };

    const tab1Report = {
      id: "tab-complex-1",
      active: true,
      metadata: complexMeta,
      functions: dbFuncs,
      databaseFunctions: dbFuncs,
      dateFunctions: {},
      selectedType: "Table",
      combine: false,
      marksList: [{ value: "_all_", id: "m-c-1", subVizType: "" }],
      fields: [
        {
          id: "f-bp-uid-1",
          addedAs: "column",
          alias: "upper_platform",
          column: "travel_details.booking_platform",
          columnID: "c-bp",
          groupBy: ["db.generic.groupBy.group"],
          orderBy: ["asc"],
          functionsDefinition: "upper(travel_details.booking_platform)",
          databaseFunction: {
            name: "upper",
            value: "upper(travel_details.booking_platform)",
            args: ["travel_details.booking_platform"],
            dataType: "text",
            alias: "upper_platform",
          },
        },
        {
          id: "f-custom-uid-2",
          addedAs: "column",
          alias: "net_cost",
          column: "travel_details.travel_cost * 0.9",
          columnID: "custom-net-cost",
          custom: true,
          genre: "custom-formula",
          aggregate: ["db.generic.aggregate.sum"],
          hidden: true,
        },
        {
          id: "f-mn-uid-3",
          addedAs: "column",
          alias: "Measure Name",
          column: "frontend_custom_measure_name",
          custom_frontend_field: true,
        },
        {
          id: "f-mv-uid-4",
          addedAs: "row",
          alias: "Measure Value",
          column: "frontend_custom_measure_value",
          custom_frontend_field: true,
        },
        {
          id: "f-did-uid-5",
          addedAs: "measure_field",
          alias: "sum_destination_id",
          column: "travel_details.destination_id",
          columnID: "c-did",
          aggregate: ["db.generic.aggregate.sum"],
        },
        {
          id: "f-tc-uid-6",
          addedAs: "measure_field",
          alias: "avg_travel_cost",
          column: "travel_details.travel_cost",
          columnID: "c-tc",
          aggregate: ["db.generic.aggregate.avg"],
        },
      ],
      filters: [
        {
          uid: "flt-bool-1",
          alias: "is_cancelled",
          column: "travel_details.is_cancelled",
          columnID: "c-ic",
          condition: "EQUALS",
          values: [false],
          groupBy: ["db.generic.groupBy.group"],
        },
        {
          uid: "flt-having-2",
          alias: "sum_destination_id",
          column: "travel_details.destination_id",
          columnID: "c-did",
          condition: "GREATER_THAN",
          values: [10],
          aggregate: ["db.generic.aggregate.sum"],
        },
      ],
      properties: {
        table: { recordsPerPage: 25, fetchAllRecords: false },
        format: {
          formatFields: [
            {
              id: "f-did-uid-5",
              values: { field: "f-did-uid-5", prefix: "$", decimals: 0 },
            },
          ],
        },
        formatColor: {
          dataColors: [["formatColorField", "f-did-uid-5"], ["formatColorStyle", "red"]],
          formatColorField: "f-did-uid-5",
          formatColorStyle: "red",
        },
        axisRange: {
          fields: [
            {
              id: "f-tc-uid-6",
              data: { applyRangeOn: "f-tc-uid-6", minRange: 0, maxRange: 500 },
            },
          ],
        },
      },
      options: { sample: "sample", limitBy: 100 },
      scripts: [{ id: "pre-fetch", value: 'setFilterExpression("", "B");' }],
    };

    const tab1Store = createStore((state = {
      app: { applicationSettingsData: { userData: { user: {} } } },
      hreport: { present: { reports: [tab1Report] } },
    }) => state);

    const { unmount: unmountTab1 } = render(
      <Provider store={tab1Store}>
        <HrJsonEditor reportId="tab-complex-1" getApi={jest.fn()} />
      </Provider>,
    );

    await waitFor(() => {
      const visibleYaml = screen.getByTestId("hr-json-model-editor").value;
      expect(visibleYaml).toContain("type: table");
      expect(visibleYaml).not.toContain("_preserve");
      expect(visibleYaml).not.toContain("f-did-uid-5");
      expect(visibleYaml).not.toContain("f-tc-uid-6");
    });
    mockCopyToClipboard.mockClear();
    fireEvent.click(screen.getByTestId("hr-json-copy"));
    await waitFor(() => {
      expect(mockCopyToClipboard).toHaveBeenCalledTimes(1);
    });
    const copiedYaml = mockCopyToClipboard.mock.calls[0][0];
    expect(yaml.load(copiedYaml).model._preserve).toBeTruthy();

    fireEvent.click(screen.getByRole("radio", { name: "JSON" }));
    await waitFor(() => {
      expect(screen.getByTestId("hr-json-model-editor").value).toBe("");
      expect(screen.getByTestId("hi-report-modal-json-unavailable")).toBeInTheDocument();
    });
    unmountTab1();

    generateReport.mockClear();
    openMetadata.mockClear();
    openMetadata.mockImplementation(async () => ({
      error: false,
      metadata: complexMeta,
      funcs: { functions: dbFuncs, databaseFunctions: dbFuncs },
      dateFunctions: {},
    }));

    let tab2State = {
      app: { applicationSettingsData: { userData: { user: {} } } },
      hreport: {
        present: {
          reports: [{
            id: "tab-complex-2",
            active: true,
            metadata: null,
            selectedType: "",
            marksList: [{ value: "_all_", id: "m-c-2", subVizType: "" }],
            fields: [],
            filters: [],
            properties: {},
            options: { sample: "sample", limitBy: 50 },
            scripts: [],
          }],
        },
      },
    };
    const tab2Store = createStore((state = tab2State, action) => {
      if (action.type === "LOAD_REPORT_DATA") {
        tab2State = {
          ...state,
          hreport: {
            ...state.hreport,
            present: {
              ...state.hreport.present,
              reports: state.hreport.present.reports.map((r) =>
                r.id === "tab-complex-2" ? { ...r, ...action.payload } : r,
              ),
            },
          },
        };
        return tab2State;
      }
      return state;
    });
    const rawDispatch = tab2Store.dispatch.bind(tab2Store);
    tab2Store.dispatch = (action) =>
      typeof action === "function" ? action(tab2Store.dispatch, tab2Store.getState) : rawDispatch(action);

    const { unmount: unmountTab2 } = render(
      <Provider store={tab2Store}>
        <HrJsonEditor reportId="tab-complex-2" getApi={jest.fn()} />
      </Provider>,
    );

    fireEvent.change(screen.getByTestId("hr-json-model-editor"), { target: { value: copiedYaml } });
    fireEvent.click(screen.getByTestId("hr-json-apply"));

    await waitFor(() => {
      expect(generateReport).toHaveBeenCalledTimes(1);
    });

    const sent = generateReport.mock.calls[0][0];
    expect(sent.selectedType).toBe("Table");
    const sentDbFunc = sent.fields.find((f) => f.alias === "upper_platform");
    expect(sentDbFunc.functionsDefinition).toBe("upper(travel_details.booking_platform)");
    expect(sentDbFunc.databaseFunction.name).toBe("upper");
    expect(sentDbFunc.orderBy).toEqual(["asc"]);
    const sentCustom = sent.fields.find((f) => f.alias === "net_cost");
    expect(sentCustom.custom).toBe(true);
    expect(sentCustom.column).toBe("travel_details.travel_cost * 0.9");
    expect(sentCustom.hidden).toBe(true);
    expect(sent.fields.some((f) => f.column === "frontend_custom_measure_name" && f.custom_frontend_field)).toBe(true);
    expect(sent.fields.some((f) => f.column === "frontend_custom_measure_value" && f.custom_frontend_field)).toBe(true);
    expect(sent.filters.find((f) => f.column === "travel_details.is_cancelled").values).toEqual([false]);
    const sentPreFetch = (sent.scripts || []).find((s) => s.id === "pre-fetch");
    expect(sentPreFetch?.value).toContain('setFilterExpression("", "B")');

    const remappedDidId = sent.fields.find((f) => f.alias === "sum_destination_id").id;
    const remappedTcId = sent.fields.find((f) => f.alias === "avg_travel_cost").id;
    expect(remappedDidId).not.toBe("f-did-uid-5");
    expect(remappedTcId).not.toBe("f-tc-uid-6");
    expect(sent.properties.format.formatFields[0].values.field).toBe(remappedDidId);
    expect(sent.properties.formatColor.dataColors).toEqual([
      ["formatColorField", remappedDidId],
      ["formatColorStyle", "red"],
    ]);
    expect(sent.properties.axisRange.fields[0].data.applyRangeOn).toBe(remappedTcId);
    unmountTab2();
  });
});
