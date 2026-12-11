import { act, fireEvent, render, screen } from "@testing-library/react";
import { Modal } from "antd";
import { Provider } from "react-redux";
import { createStore } from "redux";

jest.mock("react-markdown", () => ({
  __esModule: true,
  default: ({ children }) =>
    require("react").createElement("div", { "data-testid": "markdown" }, children),
}));

jest.mock("../../../components/hi-instant-bi/components/chat-screen/chat-tabs", () => ({
  __esModule: true,
  default: () =>
    require("react").createElement("div", { "data-testid": "ib-think-step-chat-tabs" }),
}));

jest.mock("../../../components/hi-instant-bi/components/chat-screen/chart-view", () => ({
  __esModule: true,
  default: () => null,
}));

jest.mock("../../../components/hi-instant-bi/instant-bi-tooltip-title", () => ({
  __esModule: true,
  default: ({ children }) => children,
}));

jest.mock("../../../components/hi-notifications/notify", () => () => ({
  error: jest.fn(),
  success: jest.fn(),
}));

jest.mock("../../../components/hi-instant-bi/utils/instant-bi-requests", () => ({
  __esModule: true,
  loadChartDataInsight: jest.fn(() => ({ abort: jest.fn() })),
  applyReportModelToActiveHreport: jest.fn(() => Promise.resolve()),
  activeHreportSnapshot: jest.fn(() => ({ activeReportId: "report-1", isEmpty: true })),
  buildSemanticDetails: jest.fn((args) => args),
}));

const ThinkStepCard = require("../../../components/hi-instant-bi/components/chat-screen/think-step-card").default;
const {
  applyReportModelToActiveHreport,
  activeHreportSnapshot,
} = require("../../../components/hi-instant-bi/utils/instant-bi-requests");
const {
  SlashModeContext,
  SlashExploreContext,
} = require("../../../components/hi-instant-bi/slash/slash-mode");

const store = createStore((state = {
  hreport: { present: { reports: [] } },
}) => state);

const stepItem = {
  index: 1,
  question: "Travel cost by type",
  title: "Travel Cost",
  report_model: { data_model: {}, viz_model: {} },
  fullChatResponse: {
    summary: { insight: "Cost varies by travel type." },
    report_model: { data_model: {}, viz_model: {} },
  },
};

const renderCard = ({ slashMode = false, exploreOnActiveTab = false } = {}) => render(
  <Provider store={store}>
    <SlashModeContext.Provider value={slashMode}>
      <SlashExploreContext.Provider value={exploreOnActiveTab}>
        <ThinkStepCard
          item={stepItem}
          planMessageId="message-1"
          planChatSequenceId="seq-1"
          dispatch={store.dispatch}
          activeReport={{ id: "report-1" }}
        />
      </SlashExploreContext.Provider>
    </SlashModeContext.Provider>
  </Provider>
);

describe("ThinkStepCard - Slash mode", () => {
  beforeEach(() => {
    applyReportModelToActiveHreport.mockClear();
    activeHreportSnapshot.mockReset();
    activeHreportSnapshot.mockReturnValue({ activeReportId: "report-1", isEmpty: true });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("hides per-step chart tab icons in Slash mode", () => {
    renderCard({ slashMode: true, exploreOnActiveTab: true });

    fireEvent.click(screen.getByTestId("ib-think-step-toggle-1"));

    expect(screen.queryByTestId("ib-think-step-chat-tabs")).toBeNull();
    expect(document.querySelector(".ib-think-step__tabs")).toBeNull();
  });

  test("shows per-step chart tab icons outside Slash mode", () => {
    renderCard();

    fireEvent.click(screen.getByTestId("ib-think-step-toggle-1"));

    expect(screen.getByTestId("ib-think-step-chat-tabs")).toBeTruthy();
    expect(document.querySelector(".ib-think-step__tabs")).toBeTruthy();
  });

  test("draws the step chart on the current report tab when opened in Slash", () => {
    renderCard({ slashMode: true, exploreOnActiveTab: true });

    fireEvent.click(screen.getByTestId("ib-think-step-caret-1"));

    expect(applyReportModelToActiveHreport).toHaveBeenCalledWith(expect.objectContaining({
      dispatch: store.dispatch,
      reportModel: stepItem.report_model,
    }));
  });

  test("asks for confirmation before replacing existing canvas content", () => {
    let confirmConfig = null;
    jest.spyOn(Modal, "confirm").mockImplementation((config) => {
      confirmConfig = config;
    });
    activeHreportSnapshot.mockReturnValue({ activeReportId: "report-1", isEmpty: false });
    renderCard({ slashMode: true, exploreOnActiveTab: true });

    fireEvent.click(screen.getByTestId("ib-think-step-caret-1"));

    expect(Modal.confirm).toHaveBeenCalledTimes(1);
    expect(confirmConfig.title).toMatch(/replace the current visualization/i);
    expect(confirmConfig.content).toMatch(/already shows a visualization/i);
    expect(confirmConfig.content).toMatch(/new tab/i);
    expect(confirmConfig.okText).toBe("Yes");
    expect(confirmConfig.cancelText).toBe("No");
    expect(applyReportModelToActiveHreport).not.toHaveBeenCalled();

    act(() => {
      confirmConfig.onOk();
    });

    expect(applyReportModelToActiveHreport).toHaveBeenCalledWith(expect.objectContaining({
      reportModel: stepItem.report_model,
    }));
    expect(screen.getByTestId("ib-think-step-toggle-1").getAttribute("aria-expanded")).toBe("true");
  });

  test("keeps the current canvas when the user chooses No", () => {
    let confirmConfig = null;
    jest.spyOn(Modal, "confirm").mockImplementation((config) => {
      confirmConfig = config;
    });
    activeHreportSnapshot.mockReturnValue({ activeReportId: "report-1", isEmpty: false });
    renderCard({ slashMode: true, exploreOnActiveTab: true });

    fireEvent.click(screen.getByTestId("ib-think-step-caret-1"));
    act(() => {
      confirmConfig.onCancel();
    });

    expect(applyReportModelToActiveHreport).not.toHaveBeenCalled();
    expect(screen.getByTestId("ib-think-step-toggle-1").getAttribute("aria-expanded")).toBe("false");
  });

  test("does not redraw the chart when collapsing a Slash step", () => {
    renderCard({ slashMode: true, exploreOnActiveTab: true });

    fireEvent.click(screen.getByTestId("ib-think-step-caret-1"));
    applyReportModelToActiveHreport.mockClear();
    fireEvent.click(screen.getByTestId("ib-think-step-caret-1"));

    expect(applyReportModelToActiveHreport).not.toHaveBeenCalled();
  });
});
