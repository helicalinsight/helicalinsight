import {
  CaretRightOutlined,
  InfoCircleOutlined,
  ReloadOutlined
} from "@ant-design/icons"
import { Modal, Popover, Row, Space, Typography } from 'antd'
import React, { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSelector } from 'react-redux'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import LoadingBar from '../../../common/components/hi-loading-bar'
import HIIcon from '../../../common/icons/hi-icons'
import notify from '../../../hi-notifications/notify'
import InstantBITooltip from '../../instant-bi-tooltip-title'
import { cleanSQL, getInstantBIAgentSubject, parseBackendErrorMessage, resolveInstantBiSql } from '../../utils/common-utils'
import { activeHreportSnapshot, applyReportModelToActiveHreport, buildSemanticDetails, loadChartDataInsight, shouldUseLoadChatPayloadForInsight } from '../../utils/instant-bi-requests'
import { IbResponseError } from '../ib-custom-chart'
import IBSpace from '../ib-space/ib-space'
import InstantChartView from "./chart-view"
import ChatScreenRecommendationSkeleton from './chat-screen-skeleton'
import "./chat-screen.scss"
import ChatTabs, { DataInsightBody } from "./chat-tabs"
import { getSharedChatTabsShell } from "./chat-tabs-shared"
import { DASHBOARD_ENVIRONMENT, useSlashExploreOnActiveTab, useSlashMode } from "../../slash/slash-mode";
import ThinkPlanPanel from "./think-plan-panel"
import WorkBehindIcon from "./work-behind-icon"

const { Text } = Typography

const LOADED_CHAT_SOURCES = ["play-button", "auto-load", "scroll-load"];

const escapeRegExp = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Fast answers one question, so [1] markers are not citations.
const stripFastCitations = (text = "") => String(text || "").replace(/\s*\[\d+\]/g, "");

const fastInsightBody = (text = "", title = "") => {
  let body = stripFastCitations(text).trim();
  const heading = String(title || "").trim();
  if (!heading) return body;
  const escaped = escapeRegExp(heading);
  body = body.replace(new RegExp(`^#{1,6}\\s*${escaped}\\s*`, "i"), "");
  body = body.replace(new RegExp(`^\\*\\*${escaped}\\*\\*\\s*`, "i"), "");
  return body.trim();
};

export const DataInsightTokenUsage = ({ tokens = {} }) => {
  const [open, setOpen] = useState(false);
  const entries = Object.entries(tokens);

  useEffect(() => {
    if (!open) return;
    const scrollEl = document.getElementById('scrollableDiv');
    if (!scrollEl) return;
    const close = () => setOpen(false);
    scrollEl.addEventListener('scroll', close, { passive: true });
    return () => scrollEl.removeEventListener('scroll', close);
  }, [open]);

  if (!entries.length) return null;

  const content = (
    <div
      className="message-container__data-insight-token-popover"
      onClick={(e) => e.stopPropagation()}
    >
      {entries.map(([key, value]) => (
        <div key={key} className="message-container__data-insight-token-row">
          <span className="message-container__data-insight-token-label">
            {key.replace(/_/g, " ")}
          </span>
          <span className="message-container__data-insight-token-value">
            {value ?? "—"}
          </span>
        </div>
      ))}
    </div>
  );

  return (
    <Popover
      content={content}
      trigger="click"
      placement="topRight"
      open={open}
      onOpenChange={setOpen}
      overlayClassName="message-container__data-insight-token-popover-overlay"
    >
      <InfoCircleOutlined className="message-container__data-insight-info-icon" />
    </Popover>
  );
};

const FastAnswer = ({
  summary = "",
  title = "",
  question = "",
  open = false,
  onToggle = () => { },
  chartClassName = "",
  tabsProps = {},
  maximized = false,
  onCloseMaximized = () => { },
  chartProps = {},
  isLoadingDataInsight = false,
  dataInsightTrail = [],
  dataInsightContent = "",
  handleAbortDataInsight = () => { },
  hasDataInsightTokens = false,
  dataInsightTokens = {},
  showInlineChart = true,
  expandedFooter = null,
}) => {
  const { t } = useTranslation();
  const collapsedQuestion = String(title || question || "").trim() || "Chart";
  // The chart keeps Explain's click handler. The text itself renders under the question.
  const chartTabsProps = {
    ...tabsProps,
    dataInsightContent: "",
    isLoadingDataInsight: false,
    dataInsightTrail: [],
  };
  // Same explanation block Explain chart shows, placed under the question.
  const dataInsight = (
    <DataInsightBody
      isLoadingDataInsight={isLoadingDataInsight}
      dataInsightTrail={dataInsightTrail}
      dataInsightContent={dataInsightContent}
      handleAbortDataInsight={handleAbortDataInsight}
      hasDataInsightTokens={hasDataInsightTokens}
      dataInsightTokens={dataInsightTokens}
    />
  );
  return (
    <div className="message-container__bot-content ib-fast-answer">
      {summary ? (
        <div className="message-container__bot-markdown-renderer ib-fast-answer__summary">
          <Markdown remarkPlugins={[remarkGfm]}>{summary}</Markdown>
        </div>
      ) : null}
      <div className="ib-fast-answer__question">
        <div className="ib-fast-answer__header">
          <span className="ib-fast-answer__title">{collapsedQuestion}</span>
          <button
            type="button"
            className="ib-think-step__handle"
            onClick={onToggle}
            aria-expanded={open}
            aria-label={open ? (showInlineChart ? "Hide visualization" : "Collapse") : (showInlineChart ? "Show visualization" : "Expand")}
            data-testid="ib-fast-viz-toggle"
          >
            <CaretRightOutlined className={`ib-think-step__caret${open ? " is-expanded" : ""}`} />
          </button>
        </div>
        {open && showInlineChart ? (
          <div className={chartClassName}>
            <Row justify={"end"} className="instant-chart-tabs-row">
              <ChatTabs {...chartTabsProps} />
            </Row>
            <Modal
              title={t("common:PREVIEW")}
              visible={maximized}
              onCancel={onCloseMaximized}
              width="95%"
              style={{ top: 20 }}
              footer={null}
              wrapClassName="ib-chart-preview-modal"
              destroyOnClose
            >
              <InstantChartView
                className="chart-wrapper--modal"
                {...chartProps}
              />
            </Modal>
          </div>
        ) : null}
        {open && expandedFooter ? (
          <div className="ib-fast-answer__icons">{expandedFooter}</div>
        ) : null}
        {dataInsight}
      </div>
    </div>
  );
};

const MessageLayout = ({ chatItem = {}, index, ...rest }) => {
  const { t } = useTranslation();
  const streamResponse = useSelector((state) => Boolean(state.app.applicationSettingsData?.streamResponse));
  const {
    vf = "",
    data = [],
    id = "",
    metadata = [],
    sql = "",
    isFullWidth,
    isOpenMode,
    isEditMode,
    fullChatResponse = {},
    handleScroll = () => { },
    activeReport = {},
    dispatch,
    userInput = "",
    chatSequenceId,
    scrollableRootRef,
    onRequestChatLoad,
    onRetryLoad = () => { },
    loadingChatSequenceId,
    onAbortChatLoad = () => { },
    skippedSequenceIds = [],
    abortedSequenceIds = [],
    dataInsight: messageDataInsight = "",
    dataInsightTokenUsage = {},
    hreportLoading,
    onShowThinkQuestion,
    environment,
  } = rest || {}
  // Slash puts the bot icon above the bubble. Instant BI keeps it beside the row.
  const slashMode = useSlashMode();
  const exploreOnActiveTab = useSlashExploreOnActiveTab();
  // Designer Slash keeps the written answer in the chat. View Dashboard draws on the canvas instead.
  const dashboardSlash = slashMode && String(environment || "").toLowerCase() === DASHBOARD_ENVIRONMENT;
  const [activeTab, setActiveTab] = useState("preview"); // preview | data | sql
  const [isMaximized, setIsMaximized] = useState(false);
  const [hasPreviewError, setHasPreviewError] = useState(false);
  const [isLoadingDataInsight, setIsLoadingDataInsight] = useState(false);
  // Instant BI Fast answers open the chart immediately. Slash stays closed until the triangle is clicked.
  const [fastVizOpen, setFastVizOpen] = useState(!slashMode);
  const [dataInsightTrail, setDataInsightTrail] = useState([]);
  const messageRef = useRef(null);
  const dataInsightApiRef = useRef(null);
  const dataInsightAbortedRef = useRef(false);
  const Notify = notify(dispatch);
  const {
    reportInfo = {},
    metadata: reportMetadata = {},
    id: reportId,
    activeChatID,
    loadedChatResponses = {},
    loadedChatResponseSources = {},
  } = activeReport || {};
  const agentSubject = getInstantBIAgentSubject(activeReport) || {};
  const agentFile = agentSubject.file;
  const agentDir = agentSubject.dir;
  const dynamicFileName = reportInfo?.uuid || (reportInfo?.reportName && `${reportInfo.reportName}.instant`);
  const loadedChatResponse = loadedChatResponses?.[chatSequenceId] || null;
  const loadedChatResponseSource = loadedChatResponseSources?.[chatSequenceId];
  const isLoadedChatResponse = LOADED_CHAT_SOURCES.includes(loadedChatResponseSource);
  const effectiveLoadedChatResponse = isLoadedChatResponse ? loadedChatResponse : null;
  const {
    viz: loadedViz = {},
    sql: loadedSqlDetails = {},
    summary: loadedSummary = {},
    data: loadedData = [],
    metadata: loadedMetadata = [],
  } = effectiveLoadedChatResponse || {};
  const resolvedVf = loadedViz?.vf_template ? atob(loadedViz.vf_template) : vf;
  const cleanedSql = resolveInstantBiSql({
    loadedRawSql: loadedSqlDetails?.raw_sql,
    messageSql: sql,
    fullChatResponse,
  });
  const resolvedSql = cleanedSql ? `\`\`\`sql\n${cleanedSql}\n\`\`\`` : "";
  const resolvedText = loadedSummary?.insight || chatItem?.text || "";
  const resolvedData = effectiveLoadedChatResponse
    ? (Array.isArray(loadedData) ? loadedData : [])
    : data;
  const resolvedMetadata = effectiveLoadedChatResponse
    ? (Array.isArray(loadedMetadata) ? loadedMetadata : [])
    : metadata;
  const resolvedFullChatResponse = effectiveLoadedChatResponse || fullChatResponse;
  const chartHreportId = resolvedFullChatResponse?.hreportId;
  const liveHreport = useSelector((state) =>
    (state.hreport?.present?.reports || []).find((report) => report.id === chartHreportId)
  );
  const sqlDetails = resolvedFullChatResponse?.sql || {}
  const vizDetails = resolvedFullChatResponse?.viz || {}
  const chartSettings = vizDetails?.settings || {}
  const tokenUsage = resolvedFullChatResponse?.token_usage || {}
  const dataInsightContent =
    resolvedFullChatResponse?.data_insight?.insight || messageDataInsight || "";
  const dataInsightTokens =
    resolvedFullChatResponse?.data_insight?.token_usage || dataInsightTokenUsage || {};
  const hasDataInsightTokens = Object.keys(dataInsightTokens).length > 0;
  const hasInlineChatResponse =
    fullChatResponse && Object.keys(fullChatResponse).length > 0;
  const isFailedSequence = skippedSequenceIds.includes(chatSequenceId);
  const isAbortedSequence = abortedSequenceIds.includes(chatSequenceId);
  const isPendingScrollLoad = !chatItem.isUser && (isOpenMode || isEditMode) && chatItem?.needsLoadChat === true && !effectiveLoadedChatResponse && !hasInlineChatResponse && !isFailedSequence && !isAbortedSequence;
  const hasMessage = Boolean(resolvedText?.trim());
  const isLoadingChat = loadingChatSequenceId === chatSequenceId;
  const hasPreviewContent =
    Boolean(resolvedVf?.trim()) ||
    (Array.isArray(resolvedData) && resolvedData.length > 0);
  const showMaximizeButton = activeTab === "preview" && !chatItem?.error && !isFailedSequence && !hasPreviewError && !isLoadingChat;
  const showDataInsightButton = activeTab === "preview" && !chatItem?.error && !hasPreviewError && !isFailedSequence && !isAbortedSequence && !isPendingScrollLoad && !isLoadingChat && !isLoadingDataInsight;

  useEffect(() => {
    setHasPreviewError(false);
  }, [resolvedVf, id]);

  useEffect(() => {
    if (hasPreviewError) {
      setIsMaximized(false);
    }
  }, [hasPreviewError]);

  // useEffect(() => {
  //   if (!isPendingScrollLoad || !onRequestChatLoad) return;

  //   const scrollRoot = scrollableRootRef?.current;
  //   const messageNode = messageRef.current;
  //   if (!messageNode) return;
  //   if (!isOpenMode && !scrollRoot) return;

  //   const observer = new IntersectionObserver(
  //     (entries) => {
  //       if (entries.some((entry) => entry.isIntersecting)) {
  //         onRequestChatLoad(chatSequenceId);
  //       }
  //     },
  //     { root: isOpenMode ? null : scrollRoot, threshold: 0.2 }
  //   );

  //   observer.observe(messageNode);
  //   return () => observer.disconnect();
  // }, [
  //   isPendingScrollLoad,
  //   isOpenMode,
  //   chatSequenceId,
  //   onRequestChatLoad,
  //   scrollableRootRef,
  // ]);

  useEffect(() => {
    return () => {
      if (dataInsightApiRef.current) {
        dataInsightAbortedRef.current = true;
        dataInsightApiRef.current.abort();
        dataInsightApiRef.current = null;
      }
    };
  }, []);

  const onChange = (e) => {
    setActiveTab(e.target.value);
    handleScroll()
  };

  const handleAbortDataInsight = () => {
    dataInsightAbortedRef.current = true;
    dataInsightApiRef.current?.abort();
    dataInsightApiRef.current = null;
    setIsLoadingDataInsight(false);
  };

  const handleDataInsight = () => {
    if (isLoadingDataInsight) return;
    dataInsightAbortedRef.current = false;
    setIsLoadingDataInsight(true);
    setDataInsightTrail([]);
    dataInsightApiRef.current = loadChartDataInsight({
      hreport: liveHreport,
      dispatch,
      reportId,
      chatSequenceId,
      userInput,
      location: reportInfo?.location,
      fileName: dynamicFileName,
      chatId: activeChatID,
      agent: agentSubject,
      useLoadChatPayload: shouldUseLoadChatPayloadForInsight({
        isOpenMode,
        isEditMode,
        needsLoadChat: chatItem?.needsLoadChat,
        persistedInFile: chatItem?.persistedInFile,
      }),
      existingChatResponse: effectiveLoadedChatResponse || {
        ...fullChatResponse,
        data,
        metadata,
      } || {},
      Notify,
      abortedRef: dataInsightAbortedRef,
      onProgress: (progress) => {
        if (progress?.message) {
          setDataInsightTrail((prev) => {
            if (prev[prev.length - 1] === progress.message) {
              return prev;
            }
            return [...prev, progress.message];
          });
        }
      },
      onComplete: () => {
        setIsLoadingDataInsight(false);
        dataInsightApiRef.current = null;
      },
    });
  };

  const handleCopySQL = async () => {
    try {
      await navigator.clipboard.writeText(cleanSQL(resolvedSql));
      Notify.success({ type: "Frontend", message: t("instantBi:SQL_COPIED") });
    } catch (err) { }
  };

  const handleFastVizToggle = () => {
    const next = !fastVizOpen;
    const model = resolvedFullChatResponse?.report_model || fullChatResponse?.report_model;
    if (next && slashMode && exploreOnActiveTab && model && Object.keys(model).length) {
      const showSelectedResponse = () => {
        setFastVizOpen(true);
        // Existing Slash behavior: draw the selected answer on the open report tab.
        applyReportModelToActiveHreport({
          dispatch,
          reportModel: model,
          semanticDetails: buildSemanticDetails({
            vizDetails,
            reportModel: model,
            fullChatResponse,
            resolvedFullChatResponse,
            insight: resolvedText || dataInsightContent,
            chatId: activeChatID,
            chatSequenceId,
            userInput: chatItem.userInput || userInput,
            agent: agentSubject,
          }),
        });
      };
      const { isEmpty } = activeHreportSnapshot(dispatch);
      if (isEmpty) {
        showSelectedResponse();
      } else {
        Modal.confirm({
          title: t("instantBi:REPLACE_CANVAS_TITLE", {
            defaultValue: "Replace the current visualization?",
          }),
          content: t("instantBi:REPLACE_CANVAS_MESSAGE", {
            defaultValue:
              "The canvas already shows a visualization. Selecting this response will replace it. If you do not want to replace it, select the New Tab option to view the response separately. Do you want to continue?",
          }),
          okText: t("common:YES", { defaultValue: "Yes" }),
          cancelText: t("common:NO", { defaultValue: "No" }),
          onOk: showSelectedResponse,
          onCancel: () => setFastVizOpen(false),
        });
      }
      return;
    }
    setFastVizOpen(next);
  };

  const isLoadErrorState = isAbortedSequence || isFailedSequence;

  const renderLoadError = (message) => (
    <Space align="center" className="message-container__load-error" size={4}>
      <Text type="secondary">{message}</Text>
      <InstantBITooltip title={t("common:RETRY")}>
        <ReloadOutlined
          className="copy-chat-response-icon"
          data-testid="retry-chat-load"
          onClick={() => onRetryLoad(chatSequenceId)}
        />
      </InstantBITooltip>
    </Space>
  );

  const messageBubbleClassName = [
    "message-container__chat-message",
    chatItem.isUser
      ? "message-container__chat-message-user"
      : "message-container__chat-message-bot",
    isFullWidth ? "message-container__chat-message--constrained" : "",
    // chatItem?.error ? "message-container__chat-message--error" : "",
    isLoadErrorState ? "message-container__chat-message--load-error" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const tabsProps = {
    ...getSharedChatTabsShell({
      isOpenMode,
      isEditMode,
      hasMessage,
      showMaximizeButton,
      isMaximized,
      setIsMaximized,
      showDataInsightButton,
      workingLines: chatItem.activityTrail || [],
      workingActive: Boolean(chatItem.isStreaming),
      workingQuestion: chatItem.userInput || userInput || "",
      workingFallback: t("instantBi:NO_WORKINGS_RECORDED_RESPONSE"),
      streamingEnabled: streamResponse,
    }),
    vizDetails,
    resolvedVf,
    reportId,
    chatSequenceId,
    chatId: activeChatID || "",
    userInput: chatItem.userInput || userInput || "",
    resolvedData,
    id,
    chartSettings,
    setHasPreviewError,
    resolvedFullChatResponse,
    fullChatResponse: { ...fullChatResponse, hreportLoading },
    isLoadingDataInsight,
    dataInsightTrail,
    dataInsightContent,
    hasDataInsightTokens,
    dataInsightTokens,
    resolvedSql,
    handleAbortDataInsight,
    handleCopySQL,
    sqlDetails,
    tokenUsage,
    dispatch,
    handleDataInsight,
    activeReport,
  }

  const botAvatar = !chatItem.isUser ? (
    <div data-testid="bot-message" className="message-container__avatar">
      <HIIcon className="ib-chat-icon" name="hi-instant-bi-svg" />
    </div>
  ) : null;

  return (
    <div className="message-container" key={index} ref={messageRef}>
      <IBSpace space="8" className="message-container__row">
        {!slashMode && botAvatar}
        <IBSpace
          stack="vertical"
          alignItem={chatItem.isUser ? "end" : "start"}
          className="message-container__body"
          data-testid="message-id"
        >
          {slashMode && botAvatar}
          <Space
            className={messageBubbleClassName}
          >
            {chatItem.isUser ? (
              <Text>{chatItem.text}</Text>
            ) : isAbortedSequence ? (
              renderLoadError(t("instantBi:RESPONSE_ABORTED"))
            ) : isFailedSequence ? (
              renderLoadError(t("instantBi:UNABLE_TO_LOAD_RESPONSE"))
            ) : isPendingScrollLoad ? (
              isLoadingChat ? (
                <div className="ib-load-chat-loading-bar" data-testid="ib-load-chat-loading-bar">
                  <LoadingBar handleClick={onAbortChatLoad} />
                  <ChatScreenRecommendationSkeleton />
                </div>
              ) : (
                <Text type="secondary">{t("instantBi:JUST_A_MOMENT")}</Text>
              )
            ) : chatItem.isThinkPlan ? (
              <ThinkPlanPanel
                questionHistory={chatItem.questionHistory || []}
                askedQuestions={chatItem.askedQuestions || []}
                openingInsight={chatItem.openingInsight || ""}
                finalAnswer={chatItem.finalAnswer || (chatItem.isStreaming ? "" : resolvedText) || ""}
                citedQuestionIndexes={chatItem.citedQuestionIndexes || []}
                activityTrail={chatItem.activityTrail || []}
                userInput={chatItem.userInput || userInput}
                planMessageId={chatItem.id}
                planChatSequenceId={chatItem.chatSequenceId || chatSequenceId}
                isOpenMode={isOpenMode}
                isEditMode={isEditMode}
                isStreaming={Boolean(chatItem.isStreaming)}
                dispatch={dispatch}
                activeReport={activeReport}
                llmActivityDetails={chatItem.llmActivityDetails || null}
                plan={chatItem.plan || null}
                dashboardModel={chatItem.dashboardModel || null}
                suppressEmbeddedDashboard={dashboardSlash}
                environment={environment}
                dataInsight={chatItem.dataInsight || chatItem.fullChatResponse?.data_insight?.insight || ""}
                onShowQuestion={(question, index, stepItem) =>
                  onShowThinkQuestion?.(question, index, chatItem, stepItem)
                }
              />
            ) : chatItem.isStreaming ? (
              <div className="ib-stream-with-work-behind" data-testid="ib-streaming-activity">
                <WorkBehindIcon
                  active
                  lines={chatItem.activityTrail || []}
                  question={chatItem.userInput || userInput}
                  fallback={t("instantBi:WORKING_ON_VISUALIZATION")}
                  testId="ib-viz-stream-work-behind"
                />
              </div>
            ) : chatItem.error ? (
              // Reuse the shared Instant BI error template (the same one charts
              // render), so a failed answer never dumps the raw backend error
              // into the bubble. parseBackendErrorMessage already unwraps the
              // serialized {"message": ..., "className": ...} payloads.
              <div className="message-container__chat-error" data-testid="ib-chat-error">
                <IbResponseError
                  details={
                    parseBackendErrorMessage(resolvedText) ||
                    parseBackendErrorMessage(resolvedFullChatResponse?.error) ||
                    parseBackendErrorMessage(fullChatResponse?.error)
                  }
                />
              </div>
            ) : (
              // Explore, Explain, and Semantic are not shown in Slash.
              // Expanding the question already moves the chart and fills those report fields, and the explanation is under the question.
              <FastAnswer
                summary={fastInsightBody(resolvedText, vizDetails?.vf_title)}
                title={vizDetails?.vf_title}
                question={chatItem.userInput || userInput}
                open={fastVizOpen}
                onToggle={handleFastVizToggle}
                showInlineChart={!slashMode}
                expandedFooter={null}
                chartClassName={`chart-container${hasMessage ? " chart-container--with-tabs" : ""}${hasPreviewError && activeTab === "preview" ? " chart-container--preview-error" : ""}`}
                tabsProps={tabsProps}
                isLoadingDataInsight={isLoadingDataInsight}
                dataInsightTrail={dataInsightTrail}
                dataInsightContent={dataInsightContent}
                handleAbortDataInsight={handleAbortDataInsight}
                hasDataInsightTokens={hasDataInsightTokens}
                dataInsightTokens={dataInsightTokens}
                maximized={isMaximized && showMaximizeButton}
                onCloseMaximized={() => setIsMaximized(false)}
                chartProps={{
                  data: resolvedData,
                  vf: resolvedVf,
                  id,
                  chartName: vizDetails?.chart_name,
                  chartSettings,
                  plotConfig: vizDetails?.plot_config,
                  fullChatResponse,
                }}
              />
            )}
          </Space>
          <Space className="message-container__date-header">
            {chatItem.time}
          </Space>
        </IBSpace>
      </IBSpace>
    </div>
  );
}

// Don't re-render completed mesgs
export default React.memo(MessageLayout, (prev, next) => {
  const seq = prev.chatSequenceId;
  return (
    prev.chatItem === next.chatItem &&
    prev.environment === next.environment &&
    prev.isFullWidth === next.isFullWidth &&
    prev.isOpenMode === next.isOpenMode &&
    prev.isEditMode === next.isEditMode &&
    (prev.loadingChatSequenceId === seq) === (next.loadingChatSequenceId === seq) &&
    prev.skippedSequenceIds?.includes(seq) === next.skippedSequenceIds?.includes(seq) &&
    prev.abortedSequenceIds?.includes(seq) === next.abortedSequenceIds?.includes(seq) &&
    prev.activeReport?.loadedChatResponses?.[seq] ===
    next.activeReport?.loadedChatResponses?.[seq] &&
    prev.activeReport?.loadedChatResponseSources?.[seq] ===
    next.activeReport?.loadedChatResponseSources?.[seq]
  );
});