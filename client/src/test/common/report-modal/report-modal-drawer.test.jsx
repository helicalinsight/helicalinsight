import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Provider } from "react-redux";
import { createStore } from "redux";
import {
  ReportModalDrawer,
  registerReportAdapter,
} from "../../../components/common/report-modal";

const mockCopyToClipboard = jest.fn(() => Promise.resolve());
let latestMountedEditor = null;
const mockExecuteEdits = jest.fn();

jest.mock("../../../components/common/json-editor", () => {
  const ReactActual = require("react");
  return {
    __esModule: true,
    JsonEditorPanel: ({
      value,
      language = "json",
      onChange,
      onSave,
      onCopy,
      onEditorMount,
      hasUnsavedChanges,
      saveTitle,
    }) => {
      const valueRef = ReactActual.useRef(value);
      valueRef.current = value;
      // Mirrors Monaco's own buffer, which can differ from the `value` prop (e.g. after Ctrl+Z).
      const contentRef = ReactActual.useRef(value);
      const onChangeRef = ReactActual.useRef(onChange);
      onChangeRef.current = onChange;
      const domNodeRef = ReactActual.useRef(null);
      const selectionRef = ReactActual.useRef("");
      const keyDownHandlersRef = ReactActual.useRef([]);

      ReactActual.useEffect(() => {
        contentRef.current = value;
      }, [value]);

      ReactActual.useEffect(() => {
        const fakeEditor = {
          getDomNode: () => domNodeRef.current,
          getRawOptions: () => ({ readOnly: false }),
          getSelections: () => [{ startLineNumber: 1, startColumn: 1, endLineNumber: 1, endColumn: 1 }],
          pushUndoStop: jest.fn(),
          // Simulates the user's buffer changing inside Monaco (typing, Ctrl+Z, Ctrl+Y).
          simulateBufferChange: (text) => {
            contentRef.current = text;
            onChangeRef.current?.(text);
          },
          executeEdits: (source, edits) => {
            mockExecuteEdits(source, edits);
            const nextText = edits.map((edit) => edit.text).join("");
            contentRef.current = nextText;
            onChangeRef.current?.(nextText);
            return true;
          },
          setMockSelection: (text) => {
            selectionRef.current = text;
          },
          triggerKeyDown: (event) => {
            keyDownHandlersRef.current.forEach((cb) => cb(event));
          },
          getSelection: () => ({
            isEmpty: () => !selectionRef.current,
          }),
          getModel: () => ({
            getValueInRange: () => selectionRef.current,
            getValue: () => contentRef.current,
            getFullModelRange: () => ({ startLineNumber: 1, startColumn: 1, endLineNumber: 9999, endColumn: 1 }),
          }),
          onKeyDown: (cb) => {
            keyDownHandlersRef.current.push(cb);
            return {
              dispose: () => {
                keyDownHandlersRef.current = keyDownHandlersRef.current.filter((h) => h !== cb);
              },
            };
          },
        };
        latestMountedEditor = fakeEditor;
        onEditorMount?.(fakeEditor, { KeyCode: { KeyC: 33 } });
      }, []);

      return (
        <div ref={domNodeRef} data-testid="mock-monaco-dom-node">
          <textarea
            data-testid="mock-json-editor-panel"
            data-language={language}
            value={value}
            onChange={(e) => onChange?.(e.target.value)}
          />
          <button
            type="button"
            data-testid="mock-json-copy-btn"
            onClick={() => onCopy?.()}
          >
            Copy
          </button>
          <button
            type="button"
            data-testid="mock-json-apply-btn"
            disabled={!hasUnsavedChanges}
            onClick={() => onSave?.()}
          >
            {saveTitle || "Apply"}
          </button>
        </div>
      );
    },
    copyToClipboard: (...args) => mockCopyToClipboard(...args),
    unwrapStatePayload: (data) => data,
  };
});

// Pass-through spy so the drawer's IntelliSense lifecycle can be asserted while keeping real behaviour.
const mockIntellisenseHandles = [];
jest.mock("../../../components/common/report-modal/schema/yaml-schema-intellisense", () => {
  const actual = jest.requireActual(
    "../../../components/common/report-modal/schema/yaml-schema-intellisense",
  );
  return {
    ...actual,
    registerReportModelYamlIntelliSense: jest.fn((...args) => {
      const handle = actual.registerReportModelYamlIntelliSense(...args);
      const spyHandle = {
        refreshMarkers: jest.fn(handle.refreshMarkers),
        dispose: jest.fn(handle.dispose),
      };
      mockIntellisenseHandles.push(spyHandle);
      return spyHandle;
    }),
  };
});

jest.mock("../../../components/hi-notifications/notify", () => () => ({
  success: jest.fn(),
  error: jest.fn(),
  warning: jest.fn(),
}));

jest.mock("../../../components/hi-reports/utils/base", () => ({
  __esModule: true,
  generateReport: jest.fn(),
  openMetadata: jest.fn(),
  fetchReportSqlQuery: jest.fn(async (report) => ({
    error: false,
    query: report?.sqlString || "",
  })),
}));

const store = createStore(() => ({
  app: { applicationSettingsData: { userData: { user: {} } } },
  hreport: { present: { reports: [] } },
  cannedReports: { present: { datasourceListToRender: [] } },
}));

describe("ReportModalDrawer (single reusable drawer across report types)", () => {
  it("renders minimal profile badge and Report Spec/Model controls for hreport", () => {
    render(
      <Provider store={store}>
        <ReportModalDrawer
          reportType="hreport"
          reportKey="hr-1"
          activeReport={{ id: "hr-1", metadata: { name: "HIUSER", tables: {} } }}
          visible
        />
      </Provider>,
    );

    expect(screen.getByTestId("hi-hr-json-report-model-toggle")).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("hi-hr-json-report-model-toggle"));
    expect(screen.getByTestId("hi-report-modal-profile-tag")).toHaveTextContent("minimal");
    expect(screen.getByTestId("hi-hr-report-model-format-toggle")).toBeInTheDocument();
  });

  it("displays inline validation errors cleanly when invalid YAML is applied in hreport model view", async () => {
    render(
      <Provider store={store}>
        <ReportModalDrawer
          reportType="hreport"
          reportKey="hr-invalid-1"
          activeReport={{ id: "hr-invalid-1", metadata: { name: "HIUSER", tables: {} } }}
          visible
        />
      </Provider>,
    );

    fireEvent.click(screen.getByTestId("hi-hr-json-report-model-toggle"));
    expect(screen.getByTestId("hi-report-modal-profile-tag")).toHaveTextContent("minimal");

    const editor = screen.getByTestId("mock-json-editor-panel");
    fireEvent.change(editor, {
      target: {
        value: "model:\n  profile: invalid-profile\n  bands:\n    - name: unknownBand\n      elements: []\n",
      },
    });
    fireEvent.click(screen.getByTestId("mock-json-apply-btn"));

    await waitFor(() => {
      expect(screen.getByTestId("hi-report-modal-validation-error")).toBeInTheDocument();
    });
  });

  it("supports registering and rendering a future report type without modifying the drawer", async () => {
    const applyModelMock = jest.fn(async ({ rawText }) => ({
      handled: true,
      nextModelText: rawText,
    }));

    registerReportAdapter("future-dashboard", {
      reportType: "future-dashboard",
      defaultProfile: "dashboard",
      getDrawerConfig: () => ({
        specLabel: "Dashboard Spec",
        modelLabel: "Dashboard Model",
        applySpecLabel: "Apply Spec",
        applyModelLabel: "Apply Dashboard Model",
        copiedSpecMessage: "Copied",
        copyFailedMessage: "Failed",
        invalidSpecMessage: (e) => e.message,
        invalidModelMessage: (e) => e.message,
      }),
      getActiveProfile: () => "dashboard",
      toRawSpec: () => JSON.stringify({ widgets: [] }, null, 2),
      toUnifiedModel: () => "model:\n  version: \"1.0\"\n  type: dashboard\n  profile: dashboard\n",
      applyRawSpec: () => ({ handled: true }),
      applyUnifiedModel: applyModelMock,
    });

    render(
      <Provider store={store}>
        <ReportModalDrawer
          reportType="future-dashboard"
          reportKey="dash-1"
          activeReport={{ id: "dash-1" }}
          visible
        />
      </Provider>,
    );

    fireEvent.click(screen.getByRole("switch"));
    expect(screen.getByTestId("hi-report-modal-profile-tag")).toHaveTextContent("dashboard");

    fireEvent.change(screen.getByTestId("mock-json-editor-panel"), {
      target: { value: "model:\n  version: \"1.0\"\n  name: Executive Dashboard\n  type: dashboard\n  profile: dashboard\n" },
    });
    fireEvent.click(screen.getByTestId("mock-json-apply-btn"));

    await waitFor(() => {
      expect(applyModelMock).toHaveBeenCalledTimes(1);
    });
  });

  it("hides _preserve in YAML/JSON editor while preserving it in Copy icon, full Monaco Ctrl+C, partial selection native copy, and Apply", async () => {
    mockCopyToClipboard.mockClear();
    const applyModelMock = jest.fn(({ rawText }) => ({
      handled: true,
      nextModelText: rawText,
    }));
    const fullYamlWithPreserve = [
      "model:",
      "  version: '1.0'",
      "  id: preserve-drawer",
      "  name: Drawer Report",
      "  type: dashboard",
      "  profile: dashboard",
      "  _preserve: eyJzZWNyZXQiOiJ2YWx1ZSJ9",
      "",
    ].join("\n");

    registerReportAdapter("future-dashboard", {
      reportType: "future-dashboard",
      defaultProfile: "dashboard",
      getDrawerConfig: () => ({
        specLabel: "Dashboard Spec",
        modelLabel: "Dashboard Model",
        applySpecLabel: "Apply Spec",
        applyModelLabel: "Apply Dashboard Model",
        copiedSpecMessage: "Copied",
        copyFailedMessage: "Failed",
        invalidSpecMessage: (e) => e.message,
        invalidModelMessage: (e) => e.message,
      }),
      getActiveProfile: () => "dashboard",
      toRawSpec: () => JSON.stringify({ widgets: [] }, null, 2),
      toUnifiedModel: (_report, _ctx, fmt = "yaml") =>
        fmt === "json"
          ? JSON.stringify(
              {
                model: {
                  version: "1.0",
                  id: "preserve-drawer",
                  name: "Drawer Report",
                  type: "dashboard",
                  profile: "dashboard",
                  _preserve: "eyJzZWNyZXQiOiJ2YWx1ZSJ9",
                },
              },
              null,
              2,
            )
          : fullYamlWithPreserve,
      applyRawSpec: () => ({ handled: true }),
      applyUnifiedModel: applyModelMock,
    });

    render(
      <Provider store={store}>
        <ReportModalDrawer
          reportType="future-dashboard"
          reportKey="dash-preserve"
          activeReport={{ id: "dash-preserve" }}
          visible
        />
      </Provider>,
    );

    fireEvent.click(screen.getByRole("switch"));

    const editor = screen.getByTestId("mock-json-editor-panel");
    expect(editor.value).not.toContain("_preserve");
    expect(editor.value).not.toContain("eyJzZWNyZXQiOiJ2YWx1ZSJ9");

    // Switching to JSON also keeps _preserve hidden
    fireEvent.click(screen.getByRole("radio", { name: "JSON" }));
    expect(screen.getByTestId("mock-json-editor-panel").value).not.toContain("_preserve");

    // Copy icon copies complete JSON including hidden _preserve
    fireEvent.click(screen.getByTestId("mock-json-copy-btn"));
    await waitFor(() => {
      expect(mockCopyToClipboard).toHaveBeenCalledTimes(1);
    });
    expect(JSON.parse(mockCopyToClipboard.mock.calls[0][0]).model._preserve).toBe(
      "eyJzZWNyZXQiOiJ2YWx1ZSJ9",
    );

    // Partial selection Ctrl+C via Monaco does NOT override native copy
    mockCopyToClipboard.mockClear();
    const partialPreventDefault = jest.fn();
    latestMountedEditor.setMockSelection("\"name\": \"Drawer Report\"");
    latestMountedEditor.triggerKeyDown({
      ctrlKey: true,
      keyCode: 33,
      preventDefault: partialPreventDefault,
      stopPropagation: jest.fn(),
    });
    expect(partialPreventDefault).not.toHaveBeenCalled();
    expect(mockCopyToClipboard).not.toHaveBeenCalled();

    // Full visible model selection Ctrl+C via Monaco copies complete JSON including _preserve
    const fullPreventDefault = jest.fn();
    latestMountedEditor.setMockSelection(screen.getByTestId("mock-json-editor-panel").value);
    latestMountedEditor.triggerKeyDown({
      ctrlKey: true,
      keyCode: 33,
      preventDefault: fullPreventDefault,
      stopPropagation: jest.fn(),
    });
    expect(fullPreventDefault).toHaveBeenCalledTimes(1);
    await waitFor(() => {
      expect(mockCopyToClipboard).toHaveBeenCalledTimes(1);
    });
    expect(JSON.parse(mockCopyToClipboard.mock.calls[0][0]).model._preserve).toBe(
      "eyJzZWNyZXQiOiJ2YWx1ZSJ9",
    );

    // Editing a visible field & applying merges hidden _preserve back into applyUnifiedModel
    const editedObj = JSON.parse(screen.getByTestId("mock-json-editor-panel").value);
    editedObj.model.name = "Updated Visible Name";
    fireEvent.change(screen.getByTestId("mock-json-editor-panel"), {
      target: { value: JSON.stringify(editedObj, null, 2) },
    });
    fireEvent.click(screen.getByTestId("mock-json-apply-btn"));

    await waitFor(() => {
      expect(applyModelMock).toHaveBeenCalledTimes(1);
    });
    expect(applyModelMock.mock.calls[0][0].parsedModel.model.name).toBe("Updated Visible Name");
    expect(applyModelMock.mock.calls[0][0].parsedModel.model._preserve).toBe(
      "eyJzZWNyZXQiOiJ2YWx1ZSJ9",
    );
    expect(screen.getByTestId("mock-json-editor-panel").value).not.toContain("_preserve");
  });

  it("keeps hreport YAML (canonical) and JSON (backend response.report_model) independent on clean/dirty switches, Copy, Apply, and Report Spec sync", async () => {
    const yaml = require("js-yaml");
    const backendReportModel = {
      data_model: {
        sql: "SELECT travel_details.destination AS Destination FROM travel_details GROUP BY travel_details.destination",
        columns: [
          {
            alias: "Destination",
            column: { id: "col-dest", name: "travel_details.destination" },
          },
        ],
        functions: { aggregate: [], groupBy: [{ column: "Destination" }] },
        location: "0007",
        metadataFileName: "Metadata_1",
        filters: [],
        filterExpression: [],
        limitBy: 50,
      },
      viz_model: {
        data: { columns: ["Destination"], rows: [] },
        chart: { mark: "Chart", viz: "bar" },
        properties: { legend: { show: false } },
      },
      interactions: {
        selectedType: "Antcharts",
        subVizType: "bar",
        dualaxis: false,
      },
    };
    const hreportReport = {
      id: "hr-dual-1",
      active: true,
      reportInfo: { reportName: "Dual View Report" },
      metadata: {
        name: "HIUSER",
        metadataDir: "0007",
        metadataName: "Metadata_1",
        tables: {
          travel_details: {
            name: "travel_details",
            alias: "travel_details",
            columns: {
              destination: { id: "col-dest", name: "destination", alias: "destination", type: { VARCHAR: "text" } },
              travel_type: { id: "col-tt", name: "travel_type", alias: "travel_type", type: { VARCHAR: "text" } },
            },
          },
        },
      },
      selectedType: "Antcharts",
      marksList: [{ value: "_all_", id: "m-all", subVizType: "bar" }],
      fields: [
        {
          id: "f-dest",
          addedAs: "column",
          alias: "Destination",
          column: "travel_details.destination",
          columnID: "col-dest",
          groupBy: ["db.generic.groupBy.group"],
        },
      ],
      filters: [],
      options: { sample: "sample", limitBy: 50 },
      scripts: [],
      properties: { legend: { show: false } },
      customFlag: true,
      instantSemantic: {
        reportModel: backendReportModel,
        chatId: "chat-dual",
      },
      sqlString: "SELECT travel_details.destination AS Destination FROM travel_details GROUP BY travel_details.destination",
    };

    const dualReducer = (
      state = {
        app: { applicationSettingsData: { userData: { user: {} } } },
        hreport: { present: { reports: [hreportReport] } },
        cannedReports: { present: { datasourceListToRender: [] } },
      },
      action,
    ) => {
      if (action?.type === "LOAD_REPORT_DATA") {
        return {
          ...state,
          hreport: {
            present: {
              reports: state.hreport.present.reports.map((r) =>
                r.id === (action.payload?.id || r.id)
                  ? { ...r, ...action.payload }
                  : r,
              ),
            },
          },
        };
      }
      return state;
    };
    const dualStore = createStore(dualReducer);
    const { useSelector } = require("react-redux");
    const DualConnectedDrawer = () => {
      const active = useSelector((s) => s.hreport.present.reports[0]);
      return (
        <ReportModalDrawer
          reportType="hreport"
          reportKey="hr-dual-1"
          activeReport={active}
          visible
        />
      );
    };

    render(
      <Provider store={dualStore}>
        <DualConnectedDrawer />
      </Provider>,
    );

    // 1. Open Report Model -> YAML view shows canonical reference-based schema with hidden _preserve
    fireEvent.click(screen.getByTestId("hi-hr-json-report-model-toggle"));
    const editor = screen.getByTestId("mock-json-editor-panel");
    await waitFor(() => {
      expect(editor).toHaveAttribute("data-language", "yaml");
      const parsedYaml = yaml.load(editor.value);
      expect(parsedYaml.model).toBeDefined();
      expect(parsedYaml.model.profile).toBe("minimal");
      expect(parsedYaml.model.data.query).toBe(hreportReport.sqlString);
      expect(parsedYaml.model._preserve).toBeUndefined();
    });

    // 2. Switch to JSON (clean) -> displays exact backend response.report_model verbatim
    fireEvent.click(screen.getByRole("radio", { name: "JSON" }));
    await waitFor(() => {
      expect(editor).toHaveAttribute("data-language", "json");
      expect(JSON.parse(editor.value)).toEqual(backendReportModel);
    });

    // Copy in JSON view preserves exact backend report_model without canonical wrapper or _preserve
    mockCopyToClipboard.mockClear();
    fireEvent.click(screen.getByTestId("mock-json-copy-btn"));
    await waitFor(() => {
      expect(mockCopyToClipboard).toHaveBeenCalledTimes(1);
    });
    const copiedJsonObj = JSON.parse(mockCopyToClipboard.mock.calls[0][0]);
    expect(copiedJsonObj).toEqual(backendReportModel);

    // 3. Edit JSON (viz_model.chart.viz -> area) & switch JSON -> YAML -> unsaved edit converted to canonical YAML
    const editedJson = JSON.parse(editor.value);
    editedJson.viz_model.chart.viz = "area";
    fireEvent.change(editor, { target: { value: JSON.stringify(editedJson, null, 2) } });
    fireEvent.click(screen.getByRole("radio", { name: "YAML" }));
    await waitFor(() => {
      expect(editor).toHaveAttribute("data-language", "yaml");
      const convertedYaml = yaml.load(editor.value);
      expect(convertedYaml.model.bands[0].elements[0].type).toBe("area");
      expect(convertedYaml.model.data.query).toBe(hreportReport.sqlString);
    });

    // 4. Switch YAML -> JSON again -> Apply Report Spec keeps backend reportModel verbatim without frontend fabrication
    fireEvent.click(screen.getByRole("radio", { name: "JSON" }));
    await waitFor(() => {
      expect(editor).toHaveAttribute("data-language", "json");
      expect(JSON.parse(editor.value)).toEqual(backendReportModel);
    });

    fireEvent.click(screen.getByTestId("hi-hr-json-report-model-toggle"));
    fireEvent.change(editor, {
      target: {
        value: JSON.stringify({
          ...hreportReport,
          selectedType: "Antcharts",
          marksList: [{ value: "_all_", id: "m-all", subVizType: "pie" }],
        }, null, 2),
      },
    });
    fireEvent.click(screen.getByTestId("mock-json-apply-btn"));
    fireEvent.click(screen.getByTestId("hi-hr-json-report-model-toggle"));
    await waitFor(() => {
      expect(editor).toHaveAttribute("data-language", "json");
      expect(JSON.parse(editor.value)).toEqual(backendReportModel);
    });
    fireEvent.click(screen.getByRole("radio", { name: "YAML" }));
    await waitFor(() => {
      expect(yaml.load(editor.value).model.bands[0].elements[0].type).toBe("pie");
    });
  });

  it("handles missing backend response.report_model explicitly on normal reports without losing unsaved YAML edits", async () => {
    const yaml = require("js-yaml");
    const normalReport = {
      id: "hr-normal-no-ib",
      active: true,
      metadata: {
        name: "HIUSER",
        metadataDir: "0007",
        metadataName: "Metadata_1",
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
      marksList: [{ value: "_all_", id: "m-all", subVizType: "bar" }],
      fields: [
        {
          id: "f-dest",
          addedAs: "column",
          alias: "Destination",
          column: "travel_details.destination",
          columnID: "col-dest",
          groupBy: ["db.generic.groupBy.group"],
        },
      ],
      filters: [],
      options: { sample: "sample", limitBy: 50 },
      scripts: [],
      properties: {},
      sqlString: "SELECT travel_details.destination AS Destination FROM travel_details",
    };
    const store = createStore((state = {
      app: { applicationSettingsData: { userData: { user: {} } } },
      hreport: { present: { reports: [normalReport] } },
      cannedReports: { present: { datasourceListToRender: [] } },
    }) => state);

    render(
      <Provider store={store}>
        <ReportModalDrawer
          reportType="hreport"
          reportKey="hr-normal-no-ib"
          activeReport={normalReport}
          visible
        />
      </Provider>,
    );

    fireEvent.click(screen.getByTestId("hi-hr-json-report-model-toggle"));
    const editor = screen.getByTestId("mock-json-editor-panel");
    await waitFor(() => {
      expect(editor).toHaveAttribute("data-language", "yaml");
      expect(yaml.load(editor.value).model.bands[0].elements[0].type).toBe("bar");
    });

    // Make dirty YAML edit, then switch to JSON -> shows explicit unavailable alert & empty editor
    const editedYaml = editor.value.replace("type: bar", "type: line");
    fireEvent.change(editor, { target: { value: editedYaml } });
    fireEvent.click(screen.getByRole("radio", { name: "JSON" }));

    await waitFor(() => {
      expect(editor).toHaveAttribute("data-language", "json");
      expect(editor.value).toBe("");
      expect(screen.getByTestId("hi-report-modal-json-unavailable")).toBeInTheDocument();
    });
    expect(screen.getByTestId("hi-report-modal-json-unavailable")).toHaveTextContent(
      "Instant BI JSON (report_model) is only available for reports generated by Instant BI.",
    );

    // Switch back to YAML -> stashed dirty YAML edits are restored intact
    fireEvent.click(screen.getByRole("radio", { name: "YAML" }));
    await waitFor(() => {
      expect(editor).toHaveAttribute("data-language", "yaml");
      expect(yaml.load(editor.value).model.bands[0].elements[0].type).toBe("line");
    });
  });

  it("displays the $schema directive in Report Modal YAML view while hiding _preserve and preserves both on Copy and Apply", async () => {
    const {
      REPORT_MODEL_YAML_SCHEMA_DIRECTIVE,
    } = require("../../../components/common/report-modal");
    mockCopyToClipboard.mockClear();
    const applyModelMock = jest.fn(({ rawText }) => ({
      handled: true,
      nextModelText: rawText,
    }));
    const customDirective = "$schema: https://docs.helicalinsight.com/schema/1.0/report-model.json";
    const yamlWithDirectiveAndPreserve = [
      customDirective,
      "model:",
      "  version: '1.0'",
      "  id: schema-drawer",
      "  name: Schema Drawer",
      "  type: dashboard",
      "  profile: dashboard",
      "  _preserve: eyJzZWNyZXQiOiJ2YWx1ZSJ9",
      "",
    ].join("\n");

    registerReportAdapter("future-dashboard-schema", {
      reportType: "future-dashboard-schema",
      defaultProfile: "dashboard",
      getDrawerConfig: () => ({
        specLabel: "Dashboard Spec",
        modelLabel: "Dashboard Model",
        applySpecLabel: "Apply Spec",
        applyModelLabel: "Apply Dashboard Model",
        copiedSpecMessage: "Copied",
        copyFailedMessage: "Failed",
        invalidSpecMessage: (e) => e.message,
        invalidModelMessage: (e) => e.message,
      }),
      getActiveProfile: () => "dashboard",
      toRawSpec: () => JSON.stringify({ widgets: [] }, null, 2),
      toUnifiedModel: () => yamlWithDirectiveAndPreserve,
      applyRawSpec: () => ({ handled: true }),
      applyUnifiedModel: applyModelMock,
    });

    render(
      <Provider store={store}>
        <ReportModalDrawer
          reportType="future-dashboard-schema"
          reportKey="dash-schema"
          activeReport={{ id: "dash-schema" }}
          visible
        />
      </Provider>,
    );

    fireEvent.click(screen.getByRole("switch"));
    const editor = screen.getByTestId("mock-json-editor-panel");

    expect(editor.value.startsWith(`${customDirective}\n`)).toBe(true);
    expect(editor.value).not.toContain("yaml-language-server:");
    expect(editor.value).not.toContain("_preserve");
    expect(REPORT_MODEL_YAML_SCHEMA_DIRECTIVE).toBe(
      "$schema: /schema/report-model",
    );

    // Copy preserves both custom $schema directive and hidden _preserve
    fireEvent.click(screen.getByTestId("mock-json-copy-btn"));
    await waitFor(() => {
      expect(mockCopyToClipboard).toHaveBeenCalledTimes(1);
    });
    expect(mockCopyToClipboard.mock.calls[0][0].startsWith(`${customDirective}\n`)).toBe(true);
    expect(mockCopyToClipboard.mock.calls[0][0]).toContain("_preserve: eyJzZWNyZXQiOiJ2YWx1ZSJ9");

    // Edit visible name & Apply -> preserves both custom $schema directive and hidden _preserve
    fireEvent.change(editor, {
      target: { value: editor.value.replace("Schema Drawer", "Schema Drawer Updated") },
    });
    fireEvent.click(screen.getByTestId("mock-json-apply-btn"));

    await waitFor(() => {
      expect(applyModelMock).toHaveBeenCalledTimes(1);
    });
    expect(applyModelMock.mock.calls[0][0].rawText.startsWith(`${customDirective}\n`)).toBe(true);
    expect(applyModelMock.mock.calls[0][0].parsedModel.model.name).toBe("Schema Drawer Updated");
    expect(applyModelMock.mock.calls[0][0].parsedModel.model._preserve).toBe(
      "eyJzZWNyZXQiOiJ2YWx1ZSJ9",
    );
  });

  it("blocks changing type or profile in HReport Report Modal with an inline validation error", async () => {
    const dispatchSpy = jest.fn();
    const store = createStore(() => ({}));
    store.dispatch = dispatchSpy;

    render(
      <Provider store={store}>
        <ReportModalDrawer
          reportType="hreport"
          reportKey="hr-locked-profile"
          activeReport={{
            id: "hr-locked-profile",
            selectedType: "Table",
            fields: [],
            filters: [],
            marksList: [{ id: "m1", value: "_all_" }],
            properties: {},
          }}
          visible
        />
      </Provider>,
    );

    fireEvent.click(screen.getByRole("switch"));
    const editor = screen.getByTestId("mock-json-editor-panel");

    fireEvent.change(editor, {
      target: {
        value: [
          "model:",
          "  version: '1.0'",
          "  type: dashboard",
          "  profile: detailed",
          "  bands: []",
        ].join("\n"),
      },
    });

    fireEvent.click(screen.getByTestId("mock-json-apply-btn"));

    await waitFor(() => {
      expect(screen.getByTestId("hi-report-modal-validation-error")).toBeInTheDocument();
    });
    expect(screen.getByTestId("hi-report-modal-validation-error").textContent).toMatch(/cannot be changed/i);
    expect(dispatchSpy).not.toHaveBeenCalled();
  });

  it("registers YAML IntelliSense on editor mount, tracks the Report Model view, and disposes on unmount", () => {
    const {
      registerReportModelYamlIntelliSense,
    } = require("../../../components/common/report-modal/schema/yaml-schema-intellisense");
    registerReportModelYamlIntelliSense.mockClear();
    mockIntellisenseHandles.length = 0;

    const { unmount } = render(
      <Provider store={store}>
        <ReportModalDrawer
          reportType="hreport"
          reportKey="hr-intellisense"
          activeReport={{ id: "hr-intellisense", metadata: { name: "HIUSER", tables: {} } }}
          visible
        />
      </Provider>,
    );

    expect(registerReportModelYamlIntelliSense).toHaveBeenCalledTimes(1);
    const [editorArg, monacoArg, options] = registerReportModelYamlIntelliSense.mock.calls[0];
    expect(editorArg).toBe(latestMountedEditor);
    expect(monacoArg).toEqual({ KeyCode: { KeyC: 33 } });
    expect(options.isReportModelActive()).toBe(false);
    expect(options.getProfile()).toBe("minimal");

    const [handle] = mockIntellisenseHandles;
    handle.refreshMarkers.mockClear();
    fireEvent.click(screen.getByTestId("hi-hr-json-report-model-toggle"));
    expect(options.isReportModelActive()).toBe(true);
    expect(handle.refreshMarkers).toHaveBeenCalled();

    expect(handle.dispose).not.toHaveBeenCalled();
    unmount();
    expect(handle.dispose).toHaveBeenCalled();
  });
});

const { fetchReportSqlQuery: mockFetchReportSqlQuery } = require("../../../components/hi-reports/utils/base");

describe("ReportModalDrawer error messages", () => {
  it("labels an unparseable Report Model as an invalid report model, not invalid JSON", async () => {
    render(
      <Provider store={store}>
        <ReportModalDrawer
          reportType="hreport"
          reportKey="hr-unparseable-yaml"
          activeReport={{ id: "hr-unparseable-yaml", metadata: { name: "HIUSER", tables: {} } }}
          visible
        />
      </Provider>,
    );

    fireEvent.click(screen.getByTestId("hi-hr-json-report-model-toggle"));
    fireEvent.change(screen.getByTestId("mock-json-editor-panel"), {
      target: { value: "model:\n  name: [unclosed\n" },
    });
    fireEvent.click(screen.getByTestId("mock-json-apply-btn"));

    const alert = await screen.findByTestId("hi-report-modal-validation-error");
    expect(alert).toHaveTextContent("Invalid report model:");
    expect(alert).not.toHaveTextContent("Invalid JSON");
  });

  it("shows the translated SQL fetch failure when the SQL request fails without a message", async () => {
    mockFetchReportSqlQuery.mockImplementationOnce(() => Promise.reject({}));
    const report = {
      id: "hr-sql-fetch-fail",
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
      fields: [
        {
          id: "f-dest",
          addedAs: "column",
          alias: "Destination",
          column: "travel_details.destination",
          columnID: "col-dest",
        },
      ],
      filters: [],
      options: { sample: "sample", limitBy: 50 },
      scripts: [],
      properties: {},
    };
    // Stable reference, as HrJsonEditor memoizes it, so the SQL fetch effect is not re-run and cancelled.
    const adapterContext = { reportId: "hr-sql-fetch-fail", getApi: jest.fn(), user: {} };

    render(
      <Provider store={store}>
        <ReportModalDrawer
          reportType="hreport"
          reportKey="hr-sql-fetch-fail"
          activeReport={report}
          adapterContext={adapterContext}
          visible
        />
      </Provider>,
    );

    fireEvent.click(screen.getByTestId("hi-hr-json-report-model-toggle"));

    expect(await screen.findByTestId("hi-report-modal-validation-error")).toHaveTextContent(
      "Failed to fetch SQL from SQL Viewer API.",
    );
    expect(mockFetchReportSqlQuery).toHaveBeenCalled();
  });
});

const dispatchPaste = (target, text) => {
  const event = new Event("paste", { bubbles: true, cancelable: true });
  Object.defineProperty(event, "clipboardData", {
    value: { getData: (type) => (type === "text/plain" ? text : "") },
  });
  target.dispatchEvent(event);
  return event;
};

describe("ReportModalDrawer keeps _preserve hidden on paste and undo/redo", () => {
  const COPIED_MODEL_WITH_PRESERVE = [
    "$schema: /schema/report-model",
    "model:",
    '  version: "1.0"',
    "  name: Copied Report",
    "  type: report",
    "  profile: minimal",
    "  _preserve: eyJjb3BpZWQiOnRydWV9",
    "",
  ].join("\n");

  beforeEach(() => {
    mockExecuteEdits.mockClear();
    mockCopyToClipboard.mockClear();
  });

  const renderHReportDrawer = (reportKey) =>
    render(
      <Provider store={store}>
        <ReportModalDrawer
          reportType="hreport"
          reportKey={reportKey}
          activeReport={{ id: reportKey, metadata: { name: "HIUSER", tables: {} } }}
          visible
        />
      </Provider>,
    );

  it("pastes a copied model without _preserve as one undoable edit and keeps _preserve internally", async () => {
    renderHReportDrawer("hr-paste-new-tab");
    fireEvent.click(screen.getByTestId("hi-hr-json-report-model-toggle"));

    const pasteEvent = dispatchPaste(screen.getByTestId("mock-monaco-dom-node"), COPIED_MODEL_WITH_PRESERVE);

    // Monaco's own paste is cancelled, so the raw text never enters the editor or its undo stack.
    expect(pasteEvent.defaultPrevented).toBe(true);
    expect(mockExecuteEdits).toHaveBeenCalledTimes(1);
    const [, edits] = mockExecuteEdits.mock.calls[0];
    expect(edits.map((edit) => edit.text).join("")).not.toContain("_preserve");
    expect(edits.map((edit) => edit.text).join("")).toContain("name: Copied Report");
    await waitFor(() => {
      expect(screen.getByTestId("mock-json-editor-panel").value).toContain("name: Copied Report");
    });
    expect(screen.getByTestId("mock-json-editor-panel").value).not.toContain("_preserve");
    expect(latestMountedEditor.getModel().getValue()).not.toContain("_preserve");

    // The hidden value still round-trips through Copy.
    fireEvent.click(screen.getByTestId("mock-json-copy-btn"));
    await waitFor(() => expect(mockCopyToClipboard).toHaveBeenCalledTimes(1));
    expect(mockCopyToClipboard.mock.calls[0][0]).toContain("_preserve: eyJjb3BpZWQiOnRydWV9");
  });

  it("leaves a normal paste (no _preserve) to Monaco", () => {
    renderHReportDrawer("hr-paste-plain");
    fireEvent.click(screen.getByTestId("hi-hr-json-report-model-toggle"));

    const pasteEvent = dispatchPaste(screen.getByTestId("mock-monaco-dom-node"), "  name: Plain\n");

    expect(pasteEvent.defaultPrevented).toBe(false);
    expect(mockExecuteEdits).not.toHaveBeenCalled();
  });

  it("immediately re-hides _preserve when Ctrl+Z/Ctrl+Y brings it back into the editor buffer", async () => {
    jest.useFakeTimers();
    try {
      renderHReportDrawer("hr-undo-preserve");
      fireEvent.click(screen.getByTestId("hi-hr-json-report-model-toggle"));
      const visibleText = COPIED_MODEL_WITH_PRESERVE.replace("  _preserve: eyJjb3BpZWQiOnRydWV9\n", "");

      act(() => {
        latestMountedEditor.simulateBufferChange(visibleText);
      });
      // Undo restores an older buffer that still contained _preserve (React state is unchanged).
      act(() => {
        latestMountedEditor.simulateBufferChange(COPIED_MODEL_WITH_PRESERVE);
      });
      act(() => {
        jest.runOnlyPendingTimers();
      });

      expect(mockExecuteEdits).toHaveBeenCalledTimes(1);
      expect(mockExecuteEdits.mock.calls[0][1][0].text).toBe(visibleText);
      expect(latestMountedEditor.getModel().getValue()).toBe(visibleText);
      expect(screen.getByTestId("mock-json-editor-panel").value).not.toContain("_preserve");
    } finally {
      jest.useRealTimers();
    }
  });
});
