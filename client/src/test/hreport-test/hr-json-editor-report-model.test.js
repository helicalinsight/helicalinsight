import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Provider } from "react-redux";
import { createStore } from "redux";

const applyReportModelToActiveHreport = jest.fn(() => Promise.resolve({ error: false }));

jest.mock("../../components/common/json-editor", () => ({
  __esModule: true,
  JsonEditorPanel: ({ value, onChange, onSave, hasUnsavedChanges, saveTitle }) => (
    <div>
      <textarea
        data-testid="hr-json-model-editor"
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
      />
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
  copyToClipboard: jest.fn(),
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

const HrJsonEditor = require("../../components/hi-reports/hi-editing-area/components/json/hr-json-editor").default;

const REPORT_ID = "report-1";
const reportModel = {
  data_model: { columns: ["Travel Type"] },
  viz_model: { chart: "bar" },
};

const buildStore = (instantSemantic) => createStore((state = {
  app: { applicationSettingsData: { userData: { user: {} } } },
  hreport: {
    present: {
      reports: [{
        id: REPORT_ID,
        active: true,
        metadata: { tables: [] },
        functions: {},
        databaseFunctions: {},
        dateFunctions: {},
        instantSemantic,
      }],
    },
  },
}) => state);

describe("HrJsonEditor - report model apply", () => {
  beforeEach(() => {
    applyReportModelToActiveHreport.mockClear();
  });

  test("keeps chatId and chatSequenceId when applying an edited report model", async () => {
    const store = buildStore({
      reportModel,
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

    // Explored reports open on the Report Model pane without a manual toggle.
    await waitFor(() => {
      expect(screen.getByTestId("hr-json-apply")).toHaveTextContent("Apply Report Model");
    });

    const editor = screen.getByTestId("hr-json-model-editor");
    const nextModel = {
      ...reportModel,
      viz_model: { chart: "line" },
    };
    fireEvent.change(editor, { target: { value: JSON.stringify(nextModel, null, 2) } });
    fireEvent.click(screen.getByTestId("hr-json-apply"));

    await waitFor(() => {
      expect(applyReportModelToActiveHreport).toHaveBeenCalledWith(expect.objectContaining({
        reportId: REPORT_ID,
        reportModel: nextModel,
        semanticDetails: expect.objectContaining({
          reportModel: nextModel,
          chatId: "chat-123",
          chatSequenceId: "seq-9",
          userInput: "travel cost by type",
          insight: "International leads spend.",
        }),
      }));
    });
  });
});
