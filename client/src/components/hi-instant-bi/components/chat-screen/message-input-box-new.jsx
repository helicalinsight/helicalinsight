import { LoadingOutlined, SendOutlined, BulbOutlined, ThunderboltOutlined, DeleteOutlined } from '@ant-design/icons';
import { Modal, Select, Tooltip } from 'antd';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { changeIBInputValue, clearIBChatMessages, updateInstantBILayout, updateRecommendationsVisibility } from '../../../../redux/actions/instant-bi.actions';
import BeatLoader from './beat-loader';
import ChatSuggestions from './chat-suggestions';
import "./message-input-box-new.scss";
import InstantBITooltip from '../../instant-bi-tooltip-title';
import notify from '../../../hi-notifications/notify';
import AiDisclaimer from './ai-disclaimer';
import TutorialInfo from '../../../common/hi-tutorial';
import { CustomIcon } from '../../../common/custom-icons/CustomIcon';
import { getVizHeight } from '../../utils/common-utils';
import { DASHBOARD_ENVIRONMENT, SLASH_ENVIRONMENT, SLASH_MODE, useSlashMode } from '../../slash/slash-mode';

const BrainIcon = (props = {}) => (
    <svg
        viewBox="0 0 24 24"
        width="1em"
        height="1em"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        {...props}
    >
        <path d="M9.5 4.5a3.5 3.5 0 0 0-3.4 4.2A3.5 3.5 0 0 0 4 12a3.5 3.5 0 0 0 2.2 3.2A3.5 3.5 0 0 0 9.5 19.5h1" />
        <path d="M14.5 4.5a3.5 3.5 0 0 1 3.4 4.2A3.5 3.5 0 0 1 20 12a3.5 3.5 0 0 1-2.2 3.2A3.5 3.5 0 0 1 14.5 19.5h-1" />
        <path d="M12 4.5v15" />
        <path d="M9.5 9h5" />
        <path d="M9.5 13h5" />
    </svg>
);

const CHAT_MODE_OPTIONS = [
    {
        value: "auto",
        titleKey: "common:AUTO",
        icon: <ThunderboltOutlined />,
    },
    {
        value: "fast",
        titleKey: "instantBi:MODE_FAST",
        icon: <BulbOutlined />,
    },
    {
        value: "think",
        titleKey: "instantBi:MODE_THINK",
        icon: <BrainIcon />,
    },
];

const CHAT_MODES = CHAT_MODE_OPTIONS.map((option) => option.value);

export const resolveChatMode = (mode) => {
    const value = String(mode || "").toLowerCase();
    return CHAT_MODES.includes(value) ? value : "auto";
};

const MessageInputBoxNew = (props = {}) => {
    const { t } = useTranslation();
    const chatModeSelectOptions = CHAT_MODE_OPTIONS.map((option) => ({
        value: option.value,
        label: (
            <span className="ib-chat-mode-option">
                {option.icon}
                <span className="ib-chat-mode-option__label">{t(option.titleKey)}</span>
            </span>
        ),
    }));
    const {
        onSend = () => { },
        botStatus,
        botMessage = '',
        recommendation = '',
        activeReport: {
            recommendationsVisible = false,
            loadingRecommendation = false,
            recommendations = [],
            inputValue,
            subject = {},
        },
        handleChangeRecommendation = () => { },
        dispatch,
        isMetadataPresent,
        connectMetadata = () => { },
        metadataLoading,
        onClickRecommendation = () => { },
        isOpenMode,
        isEditMode,
        metadata,
        onAbortRequest = () => { },
        onAbortRecommendations = () => { },
        isFullWidth,
        activeReportId,
        activeReport,
        messages = [],
        chatMode = "auto",
        onChatModeChange = () => { },
        environment,
    } = props || {}
    const slashMode = useSlashMode();
    // The second line names the assistant. The third line names report or dashboard designing.
    const slashWelcomeLine = slashMode && {
        [SLASH_ENVIRONMENT]: "I can help you with report designing.",
        [DASHBOARD_ENVIRONMENT]: "I can help you with dashboard designing.",
    }[String(environment || "").toLowerCase()];
    // Slash stays read-only until a semantic model is connected.
    const slashNeedsModel = slashMode && !isMetadataPresent;
    // Empty Slash is sized like the hreport chart and shows Welcome to Slash.
    const slashEmpty = slashMode && !messages?.length;
    // Do not show autosuggestions in Slash, including after a model is connected.
    const showSuggestions = (recommendationsVisible || loadingRecommendation) && !isEditMode && !slashMode;
    const [rows, setRows] = useState(1)
    const Notify = notify(dispatch);
    const setInputValue = (value) => {
        dispatch(changeIBInputValue({ value }))
    }
    const handleOpenMetadataShelf = () => {
        dispatch(updateInstantBILayout({ key: "metadataShelf", value: true }))
    }

    const handleChange = (e) => {
        const { value } = e?.target || {}
        setInputValue(value)
    }

    const handleSendMessage = (message) => {
        if (!message.length || botStatus) return;
         if (!isMetadataPresent) {
           Notify.warning({
             type: "Frontend",
             message: t("instantBi:SELECT_SEMANTIC_MODEL_WARNING"),
           });
           return;
         }
        onSend(message, resolveChatMode(chatMode))
        setInputValue('')
        if (recommendationsVisible) {
            dispatch(updateRecommendationsVisibility({ visible: false, reportId: activeReportId }))
            handleChangeRecommendation("")
        }
    }
    // Slash only. Stops a running request and removes every message in this chat.
    const clearChat = () => {
        if (botStatus) onAbortRequest()
        const reportId = activeReport?.id || activeReportId
        const activeChatID = activeReport?.activeChatID
        if (reportId && activeChatID) {
            dispatch(clearIBChatMessages({ reportId, activeChatID }))
        }
        setInputValue('')
    }
    const handleClearChat = () => {
        Modal.confirm({
            title: "Clear chat?",
            content: "Are you sure you want to clear this chat? All chats will be removed.",
            okText: "Clear",
            cancelText: "Cancel",
            onOk: clearChat,
        });
    }
    const connectedAgentName = subject?.model?.file ?? subject?.agent?.file ?? metadata?.data?.modelName ?? "";
    const handleConnectOrChangeSemanticModel = () => {
        if (!isMetadataPresent) {
            connectMetadata();
            return;
        }
        Modal.confirm({
            title: "Change semantic model?",
            content: slashMode
                ? "Are you sure you want to choose another semantic model? Your current Slash chat will be cleared and all report tabs will be reset to a single new report."
                : "Are you sure you want to choose another semantic model? Your current chat will be reset.",
            okText: "Change model",
            cancelText: "Cancel",
            onOk: () => {
                connectMetadata();
            },
        });
    };
    const metadataContainer = (
      <div className="left-icons-container">
        {!isOpenMode && (
          <>
            <TutorialInfo elementKey="hi-instant-bi-agent-icon" placement="topLeft">
              <InstantBITooltip
                title={
                  !isMetadataPresent
                    ? t("instantBi:CONNECT_SEMANTIC_MODEL_TO_START", {
                        productName: slashMode ? SLASH_MODE : "Instant BI",
                      })
                    : t("instantBi:CHATTING_WITH", { name: connectedAgentName })
                }
              >
                <button
                  className="ib-metadata-button"
                  data-testid="hi-instant-bi-agent-icon"
                  onClick={handleConnectOrChangeSemanticModel}
                >
                  {!isMetadataPresent && (
                    <div className="ib-metadata-not-present-dot" />
                  )}
                  {!metadataLoading ? (
                    <span
                      className={
                        !isMetadataPresent ? "" : "instant-bi-metadata-selected"
                      }
                    >
                      <CustomIcon name="Cube" />
                    </span>
                  ) : (
                    <LoadingOutlined />
                  )}
                </button>
              </InstantBITooltip>
            </TutorialInfo>
          </>
        )}
        {slashMode ? (
          <InstantBITooltip title="Clear chat">
            <span>
              <button
                type="button"
                className="ib-metadata-button"
                onClick={handleClearChat}
                data-testid="ib-slash-clear-chat"
                aria-label="Clear chat"
                disabled={!isMetadataPresent}
              >
                <DeleteOutlined />
              </button>
            </span>
          </InstantBITooltip>
        ) : null}
      </div>
    );

    const sendButtonContainer = (
        <div className="ib-action-buttons">
            {botStatus ? (
                <InstantBITooltip title={t("instantBi:ABORT_REQUEST")}>
                    <button
                        className="icon-button ib-metadata-button stop-button"
                        onClick={() => onAbortRequest()}
                        data-testid="ib-chat-abort-button"
                        aria-label={t("instantBi:ABORT_REQUEST")}
                    >
                        <span className="ib-stop-icon" aria-hidden="true" />
                    </button>
                </InstantBITooltip>
            ) : (
                <TutorialInfo elementKey="hi-instant-bi-send-query" placement="topRight">
                    <InstantBITooltip title={t("instantBi:SEND_SHORTCUT_HINT")} >
                        <button
                            className="icon-button ib-metadata-button send-button"
                            onClick={() => handleSendMessage(inputValue)}
                            data-testid="ib-chat-send-button"
                        >
                            <SendOutlined size={20} /> {'  '}
                        </button>
                    </InstantBITooltip>
                </TutorialInfo>
            )}
        </div>
    )

    useEffect(() => {
        if (recommendation?.length) {
            setInputValue(recommendation)
        }
    }, [recommendation])

    useEffect(() => {
        if (inputValue) {
            const lineBreakCount = (inputValue.match(/\n/g) || []).length;
            if (lineBreakCount > 0 && lineBreakCount <= 5) {
                setRows(lineBreakCount)
            }
            if (lineBreakCount === 0) setRows(1)
        } else {
            setRows(1)
        }
    }, [inputValue])

    // slash-panel marks this mode so the composer can be square. --slash is the empty welcome layout.
    return (
        <div
            className={`ib-chat-container${slashMode ? " ib-chat-container--slash-panel" : ""}${slashEmpty ? " ib-chat-container--slash" : ""}`}
            style={slashEmpty ? { height: `${getVizHeight("Chart")}rem`, width: "100%" } : undefined}
        >
              {slashEmpty && (
                <div className="ib-slash-welcome">
                    <h2>Welcome to Slash</h2>
                    <p className="ib-slash-welcome__role">Your AI assistant</p>
                    {slashWelcomeLine && (
                        <p>{slashWelcomeLine}</p>
                    )}
                </div>
              )}
              {botStatus ?
                <Tooltip title={t("instantBi:CLICK_TO_ABORT_REQUEST")}>
                    <div className='instant-bi-beat-loader' onClick={() => onAbortRequest()}>
                        <span>{botMessage || t("instantBi:LET_ME_FIND_OUT")}</span>
                        <BeatLoader />
                    </div>
                </Tooltip> : null}

            <div className="search-section" >
                <TutorialInfo elementKey="hi-instant-bi-editor-pane" placement="top">
                <div
                    // className={`search-container ${isFullWidth ? "no-border-shadow" : ""}`}
                    className={`search-container${slashMode ? " search-container--square" : ""}`}
                    data-testid="hi-instant-bi-editor-pane"
                >
                    <div
                        //  className={`search-input-wrapper ${isFullWidth ? "no-bottom-margin" : ""}`}
                        className={`search-input-wrapper`}
                    >
                        {/* {isFullWidth ? metadataContainer : null} */}
                        <textarea
                            type="text"
                            id="ib-search-input"
                            placeholder={slashNeedsModel ? "Connect a semantic model to get started..." : slashMode ? "Ask about your data..." : t("instantBi:ASK_ANYTHING_PLACEHOLDER")}
                            value={inputValue}
                            onChange={handleChange}
                            rows={rows}
                            className="search-input"
                            // className={"search-input" + (!isMetadataPresent ? " input-box-disabled" : "")}
                            onKeyDown={(e) => {
                                if (e.key === "Enter" && !botStatus && !slashNeedsModel) {
                                    if (e.shiftKey) {
                                        return;
                                    }
                                    if (e.ctrlKey) {
                                        setInputValue(inputValue + "\n")
                                        return;
                                    }
                                    e.preventDefault();
                                    handleSendMessage(inputValue)
                                    return;
                                }
                            }}
                            disabled={botStatus || slashNeedsModel}
                        />
                        {/* {isFullWidth ? sendButtonContainer : null} */}
                    </div>

                    <div className="action-buttons-row">
                        <div className="ib-chat-mode-and-meta">
                            {metadataContainer}
                            <InstantBITooltip
                                title={
                                    (() => {
                                        const found = CHAT_MODE_OPTIONS.find(
                                            (option) => option.value === resolveChatMode(chatMode)
                                        );
                                        return found ? t(found.titleKey) : t("instantBi:CHAT_MODE");
                                    })()
                                }
                            >
                                <span className="ib-chat-mode-select-wrap">
                                    <Select
                                        className="ib-chat-mode-select"
                                        value={resolveChatMode(chatMode)}
                                        onChange={(value) => onChatModeChange(value)}
                                        disabled={botStatus || !isMetadataPresent}
                                        options={chatModeSelectOptions}
                                        dropdownClassName="ib-chat-mode-select-dropdown"
                                        data-testid="ib-chat-mode-select"
                                        aria-label={t("instantBi:CHAT_MODE")}
                                        dropdownMatchSelectWidth={false}
                                        showArrow={false}
                                        suffixIcon={null}
                                    />
                                </span>
                            </InstantBITooltip>
                        </div>
                        {sendButtonContainer}
                    </div>

                    {/* {!isFullWidth ? <div className="action-buttons-row">
                        {metadataContainer}
                        {sendButtonContainer}
                    </div> : null} */}
                </div>
                </TutorialInfo>
            </div>

            {messages?.length > 0 && (
                <AiDisclaimer className="ib-ai-disclaimer--editor" slashMode={slashMode} />
            )}

            {/* chat suggestions */}
            {showSuggestions && (
                <ChatSuggestions
                    {...{
                        loadingRecommendation,
                        recommendations,
                        onClickRecommendation,
                        handleSendMessage,
                        botStatus,
                        onAbortRecommendations,
                    }}
                />
            )}
        </div >
    )
}

export default MessageInputBoxNew