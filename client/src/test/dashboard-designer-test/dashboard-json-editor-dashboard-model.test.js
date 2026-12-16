import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Provider } from "react-redux";
import { createStore } from "redux";
import { toEditableDashboardModel } from "../../components/hi-dashboard-designer/components/json-editor/dashboard-json-utils";

const applyInstantDashboardToCanvas = jest.fn(() => true);

jest.mock("../../components/common/json-editor", () => ({
  __esModule: true,
  JsonEditorPanel: ({ value, onChange, onSave, hasUnsavedChanges, saveTitle }) => (
    <div>
      <textarea
        data-testid="dashboard-json-model-editor"
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
      />
      <button
        type="button"
        data-testid="dashboard-json-apply"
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

jest.mock("../../components/hi-instant-bi/utils/explore-instant-dashboard", () => ({
  __esModule: true,
  applyInstantDashboardToCanvas: (...args) => applyInstantDashboardToCanvas(...args),
}));

jest.mock("antd", () => {
  const React = require("react");
  return {
    Drawer: ({ title, children }) => (
      <div>
        <div data-testid="dashboard-json-drawer-title">{title}</div>
        {children}
      </div>
    ),
    Switch: ({ checked, onChange, disabled, ...rest }) => (
      <input
        type="checkbox"
        role="switch"
        checked={Boolean(checked)}
        disabled={disabled}
        onChange={(e) => onChange?.(e.target.checked)}
        {...rest}
      />
    ),
  };
});

const DashboardJsonEditor = require("../../components/hi-dashboard-designer/components/json-editor/dashboard-json-editor").default;

const dashboardModel = {
  title: "Travel Dashboard",
  items: [
    {
      kind: "instant",
      component_id: "tile-1",
      layout: { x: 0, y: 0, w: 6, h: 4 },
      report_model: { viz_model: { chart: "bar" } },
    },
  ],
};

const buildStore = (instantDashboard = null) => createStore((state = {
  designer: {
    present: {
      gridItemsData: [],
      layout: [],
      savedReportName: "Travel",
      instantSubject: { model: { file: "sales.metadata" } },
      instantDashboard,
    },
  },
  hreport: {
    present: {
      reports: [{ id: "hr-1" }],
    },
  },
}) => state);

describe("DashboardJsonEditor - dashboard model apply", () => {
  beforeEach(() => {
    applyInstantDashboardToCanvas.mockClear();
  });

  test("shows a Dashboard Model toggle and applies edits through the dashboard bridge", async () => {
    const steps = [{ index: 1, report_model: dashboardModel.items[0].report_model }];
    const questionsHistory = [{ chat_seq_id: 1, hreportId: "hr-1" }];
    const store = buildStore({
      dashboardModel: {
        ...dashboardModel,
        dashboardid: "dash-1",
        chatid: "chat-1",
        token_usage: { total_tokens: 3 },
      },
      steps,
      questionsHistory,
    });

    render(
      <Provider store={store}>
        <DashboardJsonEditor visible setFileInfo={jest.fn()} />
      </Provider>,
    );

    const toggle = screen.getByTestId("dashboard-json-dashboard-model-toggle");
    expect(toggle).toBeEnabled();

    // Instant dashboards open on the Dashboard Model pane.
    await waitFor(() => {
      expect(screen.getByTestId("dashboard-json-apply")).toHaveTextContent("Apply Dashboard Model");
    });

    const editor = screen.getByTestId("dashboard-json-model-editor");
    // Envelope fields from the chat payload are stripped from the editable model.
    expect(editor.value).not.toContain("dashboardid");
    expect(editor.value).not.toContain("token_usage");
    expect(editor.value).toContain("Travel Dashboard");

    const nextModel = {
      ...dashboardModel,
      title: "Travel Dashboard Updated",
      items: [
        {
          ...dashboardModel.items[0],
          layout: { x: 0, y: 0, w: 12, h: 4 },
        },
      ],
    };
    fireEvent.change(editor, { target: { value: JSON.stringify(nextModel, null, 2) } });
    fireEvent.click(screen.getByTestId("dashboard-json-apply"));

    await waitFor(() => {
      // Same path as the first Instant BI dashboard response: paint the model
      // without forcing every tile through hreport rebuild / HI re-fetch.
      expect(applyInstantDashboardToCanvas).toHaveBeenCalledWith(expect.objectContaining({
        dashboardModel: toEditableDashboardModel(nextModel),
        steps,
        questionsHistory,
        reports: [{ id: "hr-1" }],
        rebuildReports: false,
      }));
    });
  });

  test("disables the Dashboard Model toggle when no model is stored", () => {
    const store = buildStore(null);

    render(
      <Provider store={store}>
        <DashboardJsonEditor visible setFileInfo={jest.fn()} />
      </Provider>,
    );

    expect(screen.getByTestId("dashboard-json-dashboard-model-toggle")).toBeDisabled();
    expect(screen.getByTestId("dashboard-json-apply")).not.toHaveTextContent("Apply Dashboard Model");
  });
});
