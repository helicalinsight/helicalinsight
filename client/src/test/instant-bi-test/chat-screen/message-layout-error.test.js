import { fireEvent, render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import { createStore } from "redux";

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

jest.mock("../../../components/hi-notifications/notify", () => () => ({
  error: jest.fn(),
  success: jest.fn(),
}));

jest.mock("../../../components/hi-instant-bi/utils/instant-bi-requests", () => ({
  __esModule: true,
  loadChartDataInsight: jest.fn(() => ({ abort: jest.fn() })),
  applyReportModelToActiveHreport: jest.fn(() => Promise.resolve()),
  buildSemanticDetails: jest.fn((args) => args),
  shouldUseLoadChatPayloadForInsight: jest.fn(() => false),
}));

const MessageLayout = require("../../../components/hi-instant-bi/components/chat-screen/message-layout").default;
const {
  SlashModeContext,
  SlashExploreContext,
} = require("../../../components/hi-instant-bi/slash/slash-mode");

const store = createStore((state = {
  hreport: { present: { reports: [] } },
  app: { applicationSettingsData: { streamResponse: true } },
}) => state);

const renderMessage = (chatItem) =>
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

describe("MessageLayout error responses", () => {
  test("reuses the shared error template with details behind a toggle", () => {
    renderMessage({
      isUser: false,
      error: true,
      text: "LLM is not configured. Please set the provider credentials.",
      userInput: "What are the total number of canceled meetings for the year 2026",
      chatSequenceId: "1",
      fullChatResponse: {},
    });

    const chatError = screen.getByTestId("ib-chat-error");
    expect(chatError.textContent).toContain("Something went wrong. Please try again.");
    expect(
      screen.queryByText("LLM is not configured. Please set the provider credentials.")
    ).toBeNull();
    expect(screen.queryByTestId("ib-fast-viz-toggle")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /view details/i }));

    expect(chatError.textContent).toContain(
      "LLM is not configured. Please set the provider credentials."
    );

    fireEvent.click(screen.getByRole("button", { name: /hide details/i }));

    expect(
      screen.queryByText("LLM is not configured. Please set the provider credentials.")
    ).toBeNull();
  });
});
