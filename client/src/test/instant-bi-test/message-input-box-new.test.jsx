import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import "@testing-library/jest-dom";
import { Provider } from "react-redux";
import { Modal } from "antd";
import MessageInputBoxNew from "../../components/hi-instant-bi/components/chat-screen/message-input-box-new";
import { SlashModeContext } from "../../components/hi-instant-bi/slash/slash-mode";
import { clearIBChatMessages } from "../../redux/actions/instant-bi.actions";

jest.mock("../../components/hi-instant-bi/instant-bi-tooltip-title", () => {
  return function MockInstantBITooltip({ children, title }) {
    return (
      <div data-testid="ib-tooltip" data-title={title || ""}>
        {children}
      </div>
    );
  };
});

jest.mock("../../components/hi-notifications/notify", () => () => ({
  warning: jest.fn(),
}));

jest.mock(
  "../../components/hi-instant-bi/components/chat-screen/chat-suggestions",
  () => {
    return function MockChatSuggestions(props) {
      return (
        <div data-testid="chat-suggestions-mock">
          {props.loadingRecommendation ? (
            <button
              type="button"
              data-testid="mock-abort-recommendations"
              onClick={props.onAbortRecommendations}
            >
              Abort suggestions
            </button>
          ) : null}
        </div>
      );
    };
  },
);

function createStore() {
  return {
    getState: () => ({
      app: {
        tutorialData: {},
        activeRoute: "",
      },
      fileBrowser: {
        showFileBrowser: false,
      },
    }),
    dispatch: jest.fn(),
    subscribe: () => () => {},
  };
}

const defaultActiveReport = {
  recommendationsVisible: true,
  loadingRecommendation: false,
  recommendations: [],
  inputValue: "",
  subject: { model: { file: "sample.agent" } },
};

const defaultProps = {
  onSend: jest.fn(),
  botStatus: false,
  activeReport: defaultActiveReport,
  dispatch: jest.fn(),
  isMetadataPresent: true,
  connectMetadata: jest.fn(),
  metadataLoading: false,
  onAbortRequest: jest.fn(),
  onAbortRecommendations: jest.fn(),
  activeReportId: "report-1",
  isEditMode: false,
  metadata: { data: { agentName: "sample.agent" } },
};

const renderInput = (ui) =>
  render(<Provider store={createStore()}>{ui}</Provider>);

const slashActiveReport = {
  ...defaultActiveReport,
  id: "report-1",
  activeChatID: "chat-1",
};

describe("MessageInputBoxNew", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("should renders the square stop icon while bot is responding", () => {
    renderInput(<MessageInputBoxNew {...defaultProps} botStatus />);
    expect(screen.getByTestId("ib-chat-abort-button")).toBeInTheDocument();
    expect(screen.getByLabelText("Abort this request")).toBeInTheDocument();
    expect(document.querySelector(".ib-stop-icon")).toBeInTheDocument();
    expect(screen.queryByTestId("ib-chat-send-button")).not.toBeInTheDocument();
  });

  it("calls onAbortRequest when stop button is clicked", () => {
    const onAbortRequest = jest.fn();
    renderInput(
      <MessageInputBoxNew {...defaultProps} botStatus onAbortRequest={onAbortRequest} />,
    );
    fireEvent.click(screen.getByTestId("ib-chat-abort-button"));
    expect(onAbortRequest).toHaveBeenCalledTimes(1);
  });

  it("should passes onAbortRecommendations to ChatSuggestions while loading", () => {
    const onAbortRecommendations = jest.fn();
    renderInput(
      <MessageInputBoxNew
        {...defaultProps}
        activeReport={{
          ...defaultActiveReport,
          loadingRecommendation: true,
        }}
        onAbortRecommendations={onAbortRecommendations}
      />,
    );
    fireEvent.click(screen.getByTestId("mock-abort-recommendations"));
    expect(onAbortRecommendations).toHaveBeenCalledTimes(1);
  });

  it("shows a confirmation dialog when the Slash clear chat button is clicked", () => {
    const confirmSpy = jest.spyOn(Modal, "confirm").mockImplementation(() => {});
    const dispatch = jest.fn();

    renderInput(
      <SlashModeContext.Provider value={true}>
        <MessageInputBoxNew
          {...defaultProps}
          dispatch={dispatch}
          activeReport={slashActiveReport}
        />
      </SlashModeContext.Provider>,
    );

    fireEvent.click(screen.getByTestId("ib-slash-clear-chat"));

    expect(confirmSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Clear chat?",
        content: "Are you sure you want to clear this chat? All chats will be removed.",
        okText: "Clear",
        cancelText: "Cancel",
      }),
    );
    expect(dispatch).not.toHaveBeenCalledWith(
      clearIBChatMessages({ reportId: "report-1", activeChatID: "chat-1" }),
    );
  });

  it("clears the Slash chat only after the confirmation is accepted", () => {
    let onOk;
    jest.spyOn(Modal, "confirm").mockImplementation((options) => {
      onOk = options.onOk;
    });
    const dispatch = jest.fn();
    const onAbortRequest = jest.fn();

    renderInput(
      <SlashModeContext.Provider value={true}>
        <MessageInputBoxNew
          {...defaultProps}
          botStatus
          dispatch={dispatch}
          onAbortRequest={onAbortRequest}
          activeReport={slashActiveReport}
        />
      </SlashModeContext.Provider>,
    );

    fireEvent.click(screen.getByTestId("ib-slash-clear-chat"));
    expect(onAbortRequest).not.toHaveBeenCalled();
    expect(dispatch).not.toHaveBeenCalledWith(
      clearIBChatMessages({ reportId: "report-1", activeChatID: "chat-1" }),
    );

    onOk();

    expect(onAbortRequest).toHaveBeenCalledTimes(1);
    expect(dispatch).toHaveBeenCalledWith(
      clearIBChatMessages({ reportId: "report-1", activeChatID: "chat-1" }),
    );
  });

  it("disables clear chat and chat mode when no semantic model is connected", () => {
    const confirmSpy = jest.spyOn(Modal, "confirm").mockImplementation(() => {});
    const onChatModeChange = jest.fn();

    renderInput(
      <SlashModeContext.Provider value={true}>
        <MessageInputBoxNew
          {...defaultProps}
          isMetadataPresent={false}
          onChatModeChange={onChatModeChange}
          activeReport={slashActiveReport}
        />
      </SlashModeContext.Provider>,
    );

    const clearChatButton = screen.getByTestId("ib-slash-clear-chat");
    const agentButton = screen.getByTestId("hi-instant-bi-agent-icon");
    // Reuse the same ib-metadata-button control as connect-semantic (no custom clear-chat chrome).
    expect(clearChatButton).toHaveClass("ib-metadata-button");
    expect(clearChatButton).not.toHaveClass("ib-slash-clear-chat");
    expect(clearChatButton.closest(".left-icons-container")).toBe(
      agentButton.closest(".left-icons-container"),
    );
    expect(clearChatButton).toBeDisabled();
    fireEvent.click(clearChatButton);
    expect(confirmSpy).not.toHaveBeenCalled();

    const chatModeSelect = screen.getByTestId("ib-chat-mode-select");
    expect(chatModeSelect).toHaveClass("ant-select-disabled");
    fireEvent.mouseDown(chatModeSelect.querySelector(".ant-select-selector"));
    expect(onChatModeChange).not.toHaveBeenCalled();
  });

  it("enables clear chat and chat mode after a semantic model is connected", () => {
    renderInput(
      <SlashModeContext.Provider value={true}>
        <MessageInputBoxNew
          {...defaultProps}
          isMetadataPresent
          activeReport={slashActiveReport}
        />
      </SlashModeContext.Provider>,
    );

    expect(screen.getByTestId("ib-slash-clear-chat")).not.toBeDisabled();
    expect(screen.getByTestId("ib-chat-mode-select")).not.toHaveClass("ant-select-disabled");
  });

  it("uses Slash in the connect-model tooltip while Slash mode is active", () => {
    renderInput(
      <SlashModeContext.Provider value={true}>
        <MessageInputBoxNew
          {...defaultProps}
          isMetadataPresent={false}
          activeReport={slashActiveReport}
        />
      </SlashModeContext.Provider>,
    );

    const tooltips = screen.getAllByTestId("ib-tooltip");
    const agentTooltip = tooltips.find((node) =>
      node.querySelector('[data-testid="hi-instant-bi-agent-icon"]'),
    );
    expect(agentTooltip).toHaveAttribute(
      "data-title",
      "Connect your Semantic Model to start using Slash",
    );
  });

  it("keeps Instant BI in the connect-model tooltip outside Slash mode", () => {
    renderInput(
      <MessageInputBoxNew
        {...defaultProps}
        isMetadataPresent={false}
      />,
    );

    const tooltips = screen.getAllByTestId("ib-tooltip");
    const agentTooltip = tooltips.find((node) =>
      node.querySelector('[data-testid="hi-instant-bi-agent-icon"]'),
    );
    expect(agentTooltip).toHaveAttribute(
      "data-title",
      "Connect your Semantic Model to start using Instant BI",
    );
  });
});
