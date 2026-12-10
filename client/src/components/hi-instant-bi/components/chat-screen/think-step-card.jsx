import { CaretRightOutlined } from "@ant-design/icons";
import { Modal, Row, Typography } from "antd";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import notify from "../../../hi-notifications/notify";
import InstantBITooltip from "../../instant-bi-tooltip-title";
import { cleanSQL, getInstantBIAgentSubject } from "../../utils/common-utils";
import {
  activeHreportSnapshot,
  applyReportModelToActiveHreport,
  buildSemanticDetails,
  loadChartDataInsight,
} from "../../utils/instant-bi-requests";
import { IbResponseError } from "../ib-custom-chart";
import InstantChartView from "./chart-view";
import ChatTabs from "./chat-tabs";
import { getSharedChatTabsShell } from "./chat-tabs-shared";
import { buildSqlDetailsFallback, cleanText, collapsedQuestionLead, thinkStepSequenceId } from "./think-plan-helpers";
import { useSlashExploreOnActiveTab, useSlashMode } from "../../slash/slash-mode";

const { Text } = Typography;

const GENERIC_STEP_ERRORS = new Set([
  "no report model available for this step.",
  "report model is not available for this step yet.",
  "unable to load visualization.",
]);

const errorText = (value) => {
  if (value == null || value === false) return "";
  if (typeof value === "string") return value.trim();
  if (typeof value === "object") {
    return String(value.message || value.error || "").trim();
  }
  return String(value).trim();
};

const stepErrorDetails = (item = {}) => {
  const chat = item.fullChatResponse || item.chat_response || {};
  const sql = chat.sql && typeof chat.sql === "object" ? chat.sql : {};
  const seen = new Set();
  const lines = [];
  [
    item.sql_error,
    item.sqlError,
    chat.sql_error,
    sql.error,
    chat.error,
    item.error,
    item.execution_result,
    item.vizError,
    item.analysis,
  ].forEach((value) => {
    const text = errorText(value);
    const key = text.toLowerCase();
    if (!text || GENERIC_STEP_ERRORS.has(key) || seen.has(key)) return;
    seen.add(key);
    lines.push(text);
  });
  return lines.join("\n\n");
};

const ThinkStepCard = ({
  item,
  planMessageId = "",
  planChatSequenceId = "",
  isStreaming = false,
  isOpenMode = false,
  isEditMode = false,
  onShowQuestion = () => { },
  dispatch,
  activeReport,
  llmActivityDetails = null,
  plan = null,
  expandSignal = 0,
  citationHighlight = false,
  renderChartOnly = false,
  dashboardMode = false
}) => {
  const { t } = useTranslation();
  const index = item.index || 0;
  const question = item.question || "";
  const fullChatResponse = item.fullChatResponse
    || item.chat_response
    || item.chatResponse
    || {};
  const insight = cleanText(fullChatResponse?.summary?.insight);
  const vizDetails = item.vizDetails || fullChatResponse?.viz || {};
  const sqlDetails = buildSqlDetailsFallback(item, llmActivityDetails, plan);
  const resolvedSql = sqlDetails?.raw_sql || "";
  const resolvedData = Array.isArray(item.data) ? item.data : [];
  const resolvedVf = item.vf
    || (vizDetails?.vf_template ? (() => {
      try {
        return atob(vizDetails.vf_template);
      } catch (_err) {
        return "";
      }
    })() : "");
  const hasViz = Boolean(fullChatResponse?.hreportId);
  const liveHreport = useSelector((state) =>
    (state.hreport?.present?.reports || []).find((report) => report.id === fullChatResponse?.hreportId)
  );
  const isLoadingViz = Boolean(item.vizLoading);
  const hasReportModel = Boolean(
    Object.keys(item.report_model || item.reportModel || fullChatResponse?.report_model || {}).length
  );
  const tokenUsage = fullChatResponse?.token_usage || {};
  const chartSettings = vizDetails?.settings || {};
  const hasMessage = Boolean(insight || question);
  const stepHeading = item.title || question || t("instantBi:QUESTION_NUMBER", { index });
  const stepChatSeqId = thinkStepSequenceId({
    chatSeqId: item.chat_seq_id || item.chatSeqId,
    parentSeqId: planChatSequenceId,
    index,
  });
  const [isMaximized, setIsMaximized] = useState(false);
  const [expanded, setExpanded] = useState(Boolean(isStreaming));
  const collapsedQuestion = !expanded && question && question !== stepHeading ? question : "";
  const [isLoadingDataInsight, setIsLoadingDataInsight] = useState(false);
  const [dataInsightTrail, setDataInsightTrail] = useState([]);
  const [dataInsightContent, setDataInsightContent] = useState(
    fullChatResponse?.data_insight?.insight || ""
  );
  const dataInsightApiRef = useRef(null);
  const dataInsightAbortedRef = useRef(false);
  const previewHydratedRef = useRef(false);
  const slashMode = useSlashMode();
  const exploreOnActiveTab = useSlashExploreOnActiveTab();
  const Notify = notify(dispatch);

  useEffect(() => {
    if (!isStreaming) {
      setExpanded(false);
    }
  }, [isStreaming]);

  useEffect(() => {
    if (expandSignal) {
      setExpanded(true);
    }
  }, [expandSignal]);

  useEffect(() => {
    // Hosted Slash waits for the Explore icon. Do not build the chart while the answer streams in.
    if (
      exploreOnActiveTab
      || previewHydratedRef.current
      || isStreaming
      || isLoadingViz
      || hasViz
      || !hasReportModel
      || !question
      || !onShowQuestion
    ) {
      return;
    }
    previewHydratedRef.current = true;
    onShowQuestion(question, index, item);
  }, [
    hasReportModel,
    hasViz,
    index,
    isLoadingViz,
    isStreaming,
    item,
    onShowQuestion,
    question,
  ]);

  const handleCopySQL = async () => {
    try {
      await navigator.clipboard.writeText(cleanSQL(resolvedSql));
    } catch (_err) { /* ignore */ }
  };

  const stepReportModel = item.report_model
    || item.reportModel
    || fullChatResponse?.report_model
    || {};

  // Same as Fast Slash expand: opening a step draws its chart on the active Helical Report tab.
  const handleStepToggle = () => {
    const next = !expanded;
    if (next && slashMode && exploreOnActiveTab && dispatch) {
      const openStepOnActiveTab = () => {
        applyReportModelToActiveHreport({
          dispatch,
          reportModel: stepReportModel,
          semanticDetails: buildSemanticDetails({
            vizDetails,
            reportModel: stepReportModel,
            fullChatResponse,
            insight,
            chatId: activeReport?.activeChatID,
            chatSequenceId: stepChatSeqId,
            userInput: question,
            agent: getInstantBIAgentSubject(activeReport),
          }),
        });
        setExpanded(true);
      };
      const { isEmpty } = activeHreportSnapshot(dispatch);
      if (isEmpty) {
        openStepOnActiveTab();
        return;
      }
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
        onOk: openStepOnActiveTab,
        onCancel: () => { },
      });
      return;
    }
    setExpanded(next);
  };

  const handleAbortDataInsight = () => {
    dataInsightAbortedRef.current = true;
    dataInsightApiRef.current?.abort();
    dataInsightApiRef.current = null;
    setIsLoadingDataInsight(false);
  };

  const handleDataInsight = () => {
    if (!hasViz || isLoadingDataInsight || !dispatch) return;
    const reportId = activeReport?.id;
    const activeChatID = activeReport?.activeChatID;
    if (!reportId || !activeChatID || !stepChatSeqId) {
      Notify?.error?.({
        type: "Frontend",
        message: t("instantBi:UNABLE_TO_EXPLAIN_CHART_MISSING_SEQ"),
      });
      return;
    }
    dataInsightAbortedRef.current = false;
    setIsLoadingDataInsight(true);
    setDataInsightTrail([]);
    const agentSubject = getInstantBIAgentSubject(activeReport) || {};
    const reportInfo = activeReport?.reportInfo || {};
    dataInsightApiRef.current = loadChartDataInsight({
      hreport: liveHreport,
      dispatch,
      reportId,
      chatSequenceId: stepChatSeqId,
      userInput: question,
      location: reportInfo?.location,
      fileName: reportInfo?.uuid || (reportInfo?.reportName && `${reportInfo.reportName}.instant`),
      chatId: activeChatID,
      agent: agentSubject,
      useLoadChatPayload: Boolean(isOpenMode || isEditMode),
      existingChatResponse: fullChatResponse,
      Notify,
      abortedRef: dataInsightAbortedRef,
      onProgress: (progress) => {
        if (progress?.message) {
          setDataInsightTrail((prev) => {
            if (prev[prev.length - 1] === progress.message) return prev;
            return [...prev, progress.message];
          });
        }
      },
      onComplete: (result) => {
        setIsLoadingDataInsight(false);
        dataInsightApiRef.current = null;
        const insight = result?.insight
          || result?.response?.insight
          || result?.data_insight?.insight
          || "";
        if (insight) setDataInsightContent(insight);
      },
    });
  };

  const tabsProps = {
    ...getSharedChatTabsShell({
      isOpenMode,
      isEditMode,
      hasMessage,
      showMaximizeButton: hasViz,
      isMaximized,
      setIsMaximized,
      showDataInsightButton: hasViz && !isLoadingDataInsight,
      workingLines: item.vizActivityTrail || [],
      workingActive: isLoadingViz,
      workingQuestion: question,
      workingFallback: t("instantBi:NO_WORKINGS_RECORDED_RESPONSE"),
    }),
    showWorkingTab: false,
    vizDetails,
    resolvedData,
    resolvedVf,
    id: `${planMessageId || "think"}_${index}`,
    chartSettings,
    setHasPreviewError: () => { },
    resolvedFullChatResponse: fullChatResponse,
    fullChatResponse,
    isLoadingDataInsight,
    dataInsightTrail,
    dataInsightContent,
    handleAbortDataInsight,
    hasDataInsightTokens: false,
    dataInsightTokens: {},
    resolvedSql: resolvedSql
      ? `\`\`\`sql\n${cleanSQL(resolvedSql)}\n\`\`\``
      : "",
    handleCopySQL,
    sqlDetails,
    tokenUsage,
    dispatch,
    handleDataInsight,
    activeReport,
    isPreviewLoading: isLoadingViz,
    previewActivityTrail: item.vizActivityTrail || (
      isLoadingViz ? [t("instantBi:PREPARING_VIZ_FROM_REPORT_MODEL")] : []
    ),
    previewPlaceholder: !isStreaming && (item.vizError || !hasReportModel) ? (
      <IbResponseError details={stepErrorDetails(item)} />
    ) : hasReportModel ? (
      <Text type="secondary">{t("instantBi:OPEN_PREVIEW_TO_LOAD_CHART")}</Text>
    ) : null,
    onPreviewActivate: () => {
      if (!question || isStreaming || isLoadingViz || hasViz || !hasReportModel) return;
      onShowQuestion?.(question, index, item);
    },
  };

  // Slash opens charts from Open reports in tabs. Per-step Preview/Explore/SQL icons are not used.
  const renderChart = slashMode ? null : (
    <div className="chart-container chart-container--with-tabs ib-think-step__tabs">
      <Row justify="end" className="instant-chart-tabs-row">
        <ChatTabs {...tabsProps} dashboardMode={dashboardMode} />
      </Row>
      <Modal
        title={t("common:PREVIEW")}
        visible={isMaximized && hasViz}
        onCancel={() => setIsMaximized(false)}
        width="95%"
        style={{ top: 20 }}
        footer={null}
        wrapClassName="ib-chart-preview-modal"
        destroyOnClose
      >
        <InstantChartView
          data={resolvedData}
          vf={resolvedVf}
          id={`${planMessageId || "think"}_${index}`}
          chartName={vizDetails?.chart_name}
          chartSettings={chartSettings}
          plotConfig={vizDetails?.plot_config}
          className="chart-wrapper--modal"
          fullChatResponse={fullChatResponse}
        />
      </Modal>
    </div>
  );

  if (renderChartOnly) {
    return renderChart
  }

  return (
    <div
      className={`message-container__bot-content ib-think-step${expanded ? " is-expanded" : " is-collapsed"}${citationHighlight ? " is-citation-focus" : ""}`}
      data-testid={`ib-think-step-${index}`}
    >
      <div className="ib-think-step__header">
        <span className="ib-think-step__rail-node" aria-hidden="true" />
        <button
          type="button"
          className="ib-think-step__toggle"
          onClick={handleStepToggle}
          aria-expanded={expanded}
          aria-label={expanded ? t("instantBi:COLLAPSE_STEP") : t("instantBi:EXPAND_STEP")}
          data-testid={`ib-think-step-toggle-${index}`}
        >
          {collapsedQuestion && !isOpenMode ? (
            <InstantBITooltip
              title={`${collapsedQuestionLead(collapsedQuestion)} ${collapsedQuestion}`}
              placement="topLeft"
              mouseEnterDelay={0.15}
              overlayClassName="ib-think-step-question-tooltip"
              overlayStyle={{ maxWidth: 480 }}
            >
              <span className="ib-think-step__toggle-label">{stepHeading}</span>
            </InstantBITooltip>
          ) : (
            <span className="ib-think-step__toggle-label">{stepHeading}</span>
          )}
        </button>
        <InstantBITooltip
          title={expanded ? t("instantBi:HIDE_DETAILS") : t("instantBi:SEE_DETAILS")}
          placement="topRight"
          mouseEnterDelay={0}
          mouseLeaveDelay={0}
          align={{ offset: [4, -2] }}
        >
          <button
            type="button"
            className="ib-think-step__handle"
            onClick={handleStepToggle}
            aria-label={expanded ? t("instantBi:HIDE_DETAILS") : t("instantBi:SEE_DETAILS")}
            data-testid={`ib-think-step-caret-${index}`}
          >
            <CaretRightOutlined
              className={`ib-think-step__caret${expanded ? " is-expanded" : ""}`}
            />
          </button>
        </InstantBITooltip>
      </div>
      {expanded ? (
        <div className="ib-think-step__body">
          <div className="message-container__bot-markdown-renderer ib-think-step__markdown">
            {question && stepHeading !== question ? (
              <div className="ib-think-step__question">{question}</div>
            ) : null}
            {insight ? (
              <div className="ib-think-step__section">
                <Markdown remarkPlugins={[remarkGfm]}>{insight}</Markdown>
              </div>
            ) : null}
          </div>
          {renderChart}
        </div>
      ) : null}
    </div>
  );
};

export default ThinkStepCard;
