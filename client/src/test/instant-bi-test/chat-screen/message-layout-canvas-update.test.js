import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Modal } from "antd";
import { Provider } from "react-redux";
import { createStore } from "redux";

const mockNotifySuccess = jest.fn();
const mockNotifyError = jest.fn();
const mockActiveHreportSnapshot = jest.fn(() => ({
  activeReportId: "report-1",
  isEmpty: false,
}));

jest.mock("react-markdown", () => ({
  __esModule: true,
  default: ({ children }) =>
    require("react").createElement("div", { "data-testid": "markdown" }, children),
}));

jest.mock("../../../components/hi-instant-bi/components/chat-screen/chat-tabs", () => ({
  __esModule: true,
  default: () => require("react").createElement("div", { "data-testid": "ib-chat-tabs" }),
  DataInsightBody: () => null,
}));

jest.mock("../../../components/hi-instant-bi/components/chat-screen/chart-view", () => ({
  __esModule: true,
  default: () => null,
}));

jest.mock("../../../components/hi-instant-bi/instant-bi-tooltip-title", () => ({
  __esModule: true,
  default: ({ children }) => children,
}));

jest.mock("../../../components/common/components/hi-loading-bar", () => ({
  __esModule: true,
  default: () => require("react").createElement("div", { "data-testid": "hi-loading-bar" }),
}));

jest.mock("../../../components/hi-notifications/notify", () => () => ({
  error: mockNotifyError,
  success: mockNotifySuccess,
}));

jest.mock("../../../components/hi-instant-bi/utils/instant-bi-requests", () => ({
  __esModule: true,
  loadChartDataInsight: jest.fn(() => ({ abort: jest.fn() })),
  applyReportModelToActiveHreport: jest.fn(),
  activeHreportSnapshot: (...args) => mockActiveHreportSnapshot(...args),
  buildSemanticDetails: jest.fn((args) => args),
  shouldUseLoadChatPayloadForInsight: jest.fn(() => false),
}));

const MessageLayout = require("../../../components/hi-instant-bi/components/chat-screen/message-layout").default;
const {
  applyReportModelToActiveHreport,
} = require("../../../components/hi-instant-bi/utils/instant-bi-requests");
const {
  SlashModeContext,
  SlashExploreContext,
} = require("../../../components/hi-instant-bi/slash/slash-mode");

const reportModel = { data_model: {}, viz_model: { chart: { viz: "Bar" } } };

const chatItem = {
  isUser: false,
  text: "Cost varies by travel type.",
  userInput: "Travel cost by type",
  chatSequenceId: "1",
  fullChatResponse: {
    report_model: reportModel,
    viz: { vf_title: "Travel Cost" },
    summary: { insight: "Cost varies by travel type." },
  },
};

const makeStore = ({ canvasFields = [] } = {}) => createStore((state = {
  hreport: {
    present: {
      activeReportId: "report-1",
      reports: [{ id: "report-1", fields: canvasFields }],
    },
  },
  app: { applicationSettingsData: { streamResponse: true } },
}) => state);

const renderMessage = (store = makeStore()) =>
  render(
    <Provider store={store}>
      <SlashModeContext.Provider value={true}>
        <SlashExploreContext.Provider value={true}>
          <MessageLayout
            chatItem={chatItem}
            index={0}
            {...chatItem}
            activeReport={{ id: "report-1", chats: [] }}
            dispatch={store.dispatch}
          />
        </SlashExploreContext.Provider>
      </SlashModeContext.Provider>
    </Provider>
  );

describe("MessageLayout - Slash Fast answer canvas replacement", () => {
  beforeEach(() => {
    mockNotifySuccess.mockClear();
    mockNotifyError.mockClear();
    mockActiveHreportSnapshot.mockReset();
    mockActiveHreportSnapshot.mockReturnValue({ activeReportId: "report-1", isEmpty: false });
    applyReportModelToActiveHreport.mockReset();
    applyReportModelToActiveHreport.mockResolvedValue({ error: false });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("asks for confirmation before replacing existing canvas content", () => {
    let confirmConfig = null;
    jest.spyOn(Modal, "confirm").mockImplementation((config) => {
      confirmConfig = config;
    });
    const store = makeStore({ canvasFields: [{ id: "field-1" }] });
    renderMessage(store);

    fireEvent.click(screen.getByTestId("ib-fast-viz-toggle"));

    expect(Modal.confirm).toHaveBeenCalledTimes(1);
    expect(confirmConfig.title).toMatch(/replace the current visualization/i);
    expect(confirmConfig.content).toMatch(/already shows a visualization/i);
    expect(confirmConfig.content).toMatch(/new tab/i);
    expect(confirmConfig.content).toMatch(/do you want to continue/i);
    expect(confirmConfig.okText).toBe("Yes");
    expect(confirmConfig.cancelText).toBe("No");
    expect(applyReportModelToActiveHreport).not.toHaveBeenCalled();

    act(() => {
      confirmConfig.onOk();
    });

    expect(applyReportModelToActiveHreport).toHaveBeenCalledWith(expect.objectContaining({
      reportModel,
    }));
    expect(screen.getByTestId("ib-fast-viz-toggle").getAttribute("aria-expanded")).toBe("true");
  });

  test("keeps the current canvas when the user chooses No", () => {
    let confirmConfig = null;
    jest.spyOn(Modal, "confirm").mockImplementation((config) => {
      confirmConfig = config;
    });
    const store = makeStore({ canvasFields: [{ id: "field-1" }] });
    renderMessage(store);

    fireEvent.click(screen.getByTestId("ib-fast-viz-toggle"));
    act(() => {
      confirmConfig.onCancel();
    });

    expect(applyReportModelToActiveHreport).not.toHaveBeenCalled();
    expect(screen.getByTestId("ib-fast-viz-toggle").getAttribute("aria-expanded")).toBe("false");
  });

  test("loads immediately when the canvas is empty", async () => {
    const confirmSpy = jest.spyOn(Modal, "confirm");
    mockActiveHreportSnapshot.mockReturnValue({ activeReportId: "report-1", isEmpty: true });
    renderMessage(makeStore());

    fireEvent.click(screen.getByTestId("ib-fast-viz-toggle"));

    expect(confirmSpy).not.toHaveBeenCalled();
    await waitFor(() => {
      expect(applyReportModelToActiveHreport).toHaveBeenCalledWith(expect.objectContaining({
        reportModel,
      }));
    });
    expect(screen.getByTestId("ib-fast-viz-toggle").getAttribute("aria-expanded")).toBe("true");
  });

  test("does not start another canvas update when collapsing the answer", async () => {
    renderMessage(makeStore({ canvasFields: [{ id: "field-1" }] }));

    jest.spyOn(Modal, "confirm").mockImplementation(({ onOk }) => onOk());
    fireEvent.click(screen.getByTestId("ib-fast-viz-toggle"));
    await waitFor(() => {
      expect(applyReportModelToActiveHreport).toHaveBeenCalled();
    });
    applyReportModelToActiveHreport.mockClear();

    fireEvent.click(screen.getByTestId("ib-fast-viz-toggle"));

    expect(applyReportModelToActiveHreport).not.toHaveBeenCalled();
  });
});
