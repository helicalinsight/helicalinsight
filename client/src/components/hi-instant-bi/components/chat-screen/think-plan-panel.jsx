import React, { useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { Tabs, Typography } from "antd";
import { ConsoleSqlOutlined, DashboardOutlined, DatabaseOutlined, ExportOutlined, EyeOutlined, HistoryOutlined } from "@ant-design/icons";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import InstantBITooltip from "../../instant-bi-tooltip-title";
import { hasDashboardTileModel } from "../../../bridges/dashboard/dashboard-bridge";
import { JsonTab } from "./chat-tabs";
import WorkBehindIcon from "./work-behind-icon";
import IBDashboardView from "./ib-dashboard-view/ib-dashboard-view";
import ThinkCitationMarkdown from "./think-citation-markdown";
import { firstNonEmptyJson } from "./think-plan-helpers";
import ThinkStepCard from "./think-step-card";
import AISparklesIcon from "./ai-sparkles-icon";
import ChatTypingText from "./chat-typing-text";
import LoadingBar from "../../../common/components/hi-loading-bar";
import notify from "../../../hi-notifications/notify";
import { getInstantBIAgentSubject } from "../../utils/common-utils";
import { applyInstantDashboardToCanvas, exploreInstantDashboard } from "../../utils/explore-instant-dashboard";
import { loadInstantBIDataInsight, openThinkReportsAsTabs } from "../../utils/instant-bi-requests";
import { SLASH_ENVIRONMENT, useSlashMode } from "../../slash/slash-mode";
import { useDashboardView } from "./dashboard-view-coordinator";

const { Text } = Typography;

const ThinkPlanPanel = ({
  questionHistory = [],
  askedQuestions = [],
  openingInsight = "",
  finalAnswer = "",
  citedQuestionIndexes: _citedQuestionIndexes = [],
  isStreaming = false,
  activityTrail = [],
  userInput = "",
  planMessageId = "",
  planChatSequenceId = "",
  isOpenMode = false,
  isEditMode = false,
  onShowQuestion,
  dispatch,
  activeReport,
  llmActivityDetails = null,
  plan = null,
  dashboardModel = null,
  dataInsight = "",
  suppressEmbeddedDashboard = false,
  environment = "",
}) => {
  const slashMode = useSlashMode();
  const { t } = useTranslation();
  const streamResponse = useSelector((state) => Boolean(state.app.applicationSettingsData?.streamResponse));
  const reports = useSelector((state) => state.hreport?.present?.reports || []);
  const items = useMemo(() => {
    if ((questionHistory || []).length) return questionHistory;
    return (askedQuestions || []).map((question, index) => ({
      index: index + 1,
      question,
      title: "",
    }));
  }, [questionHistory, askedQuestions]);

  const resolvedDashboardModel = firstNonEmptyJson(
    dashboardModel,
    plan?.dashboard,
    plan?.dashboard_model,
    plan,
  );
  const resolvedActivityDetails = firstNonEmptyJson(
    llmActivityDetails,
    {
      ...(firstNonEmptyJson(plan) ? { plan } : {}),
      ...(Array.isArray(activityTrail) && activityTrail.length
        ? { activity_trail: activityTrail }
        : {}),
      ...(items.length ? { question_history: items } : {}),
    },
  );
  const [planView, setPlanView] = useState("preview");
  const [citationFocus, setCitationFocus] = useState({ index: null, nonce: 0 });
  const {
    activeDashboardViewId,
    activateDashboardView,
    deactivateDashboardView,
  } = useDashboardView();

  const canViewDashboard = Boolean(resolvedDashboardModel)
    && (questionHistory || []).some(hasDashboardTileModel);
  // A Helical Report opens each Think chart as its own tab instead of a dashboard.
  const openReportsInTabs = String(environment || "").toLowerCase() === SLASH_ENVIRONMENT;
  const hasThinkCharts = (items || []).some(hasDashboardTileModel);
  // Designer Slash keeps the written answer. The dashboard is not mounted inside the compact chat.
  const showEmbeddedDashboard = canViewDashboard && !suppressEmbeddedDashboard && !openReportsInTabs;
  // The button stays so the same click can draw the dashboard on the designer canvas.
  // On a Helical Report the charts stay unopened until this designer icon is clicked.
  const showViewDashboardButton = openReportsInTabs ? hasThinkCharts : canViewDashboard;

  const isDashboardViewActive = planView === "dashboardView"
    && showEmbeddedDashboard
    && activeDashboardViewId === planMessageId;
  const highlightClearRef = useRef(null);
  const [isLoadingDataInsight, setIsLoadingDataInsight] = useState(false);
  const [isOpeningReports, setIsOpeningReports] = useState(false);
  const [dataInsightTrail, setDataInsightTrail] = useState([]);
  const [dataInsightContent, setDataInsightContent] = useState(dataInsight || "");
  const dataInsightApiRef = useRef(null);
  const dataInsightAbortedRef = useRef(false);
  const Notify = notify(dispatch);
  useEffect(() => {
    // Drop a leftover embedded dashboard so Slash keeps showing the written answer.
    if (!suppressEmbeddedDashboard || planView !== "dashboardView") return;
    deactivateDashboardView(planMessageId);
    setPlanView(null);
  }, [deactivateDashboardView, planMessageId, planView, suppressEmbeddedDashboard]);

  useEffect(() => {
    if (planView !== "dashboardView") return;
    if (activeDashboardViewId !== planMessageId) {
      setPlanView(null);
    }
  }, [activeDashboardViewId, planMessageId, planView]);

  const handleTabChange = (active) => {
    if (active === "dashboardView") {
      if (openReportsInTabs) {
        if (isOpeningReports) return;
        // Paint the Slash-window loader first, then open tabs on the next tick
        // so bridge work cannot block that paint.
        flushSync(() => {
          setIsOpeningReports(true);
        });
        setTimeout(() => {
          Promise.resolve(openThinkReportsAsTabs({
            dispatch,
            steps: items,
            chatId: activeReport?.activeChatID || "",
            planChatSequenceId,
            agent: getInstantBIAgentSubject(activeReport),
          }))
            .catch(() => {})
            .finally(() => setIsOpeningReports(false));
        }, 0);
        return;
      }
      // Leave the compact chat unchanged. The bridge draws this dashboard on the designer canvas.
      if (suppressEmbeddedDashboard) {
        applyInstantDashboardToCanvas({
          dispatch,
          dashboardModel: resolvedDashboardModel,
          steps: questionHistory,
          questionsHistory: items,
          reports,
          activeReport,
        });
        return;
      }
      if (planView === "dashboardView") {
        deactivateDashboardView(planMessageId);
        setPlanView(null);
      } else {
        activateDashboardView(planMessageId);
        setPlanView("dashboardView");
      }
      return;
    }
    if (planView === "dashboardView") {
      deactivateDashboardView(planMessageId);
    }
    setPlanView((current) => (current === active ? null : active));
  };

  const handleCitationClick = (stepIndex) => {
    const target = Number(stepIndex);
    if (!Number.isFinite(target) || target < 1) return;
    setCitationFocus((prev) => ({ index: target, nonce: prev.nonce + 1 }));
    if (highlightClearRef.current) {
      clearTimeout(highlightClearRef.current);
    }
    highlightClearRef.current = setTimeout(() => {
      setCitationFocus((prev) => (
        prev.index === target ? { index: null, nonce: prev.nonce } : prev
      ));
    }, 1600);
    // Wait for expand paint before scrolling so the step is visible.
    window.setTimeout(() => {
      const el = document.querySelector(`[data-testid="ib-think-step-${target}"]`);
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 60);
  };

  useEffect(() => {
    if (dataInsight) setDataInsightContent(dataInsight);
  }, [dataInsight]);

  useEffect(() => () => {
    if (highlightClearRef.current) clearTimeout(highlightClearRef.current);
    if (dataInsightApiRef.current) {
      dataInsightAbortedRef.current = true;
      dataInsightApiRef.current.abort();
      dataInsightApiRef.current = null;
    }
  }, []);

  const handleAbortDataInsight = () => {
    dataInsightAbortedRef.current = true;
    dataInsightApiRef.current?.abort();
    dataInsightApiRef.current = null;
    setIsLoadingDataInsight(false);
  };

  const handleExploreDashboard = () => {
    if (typeof dispatch !== "function") return;
    exploreInstantDashboard({
      dashboardModel: resolvedDashboardModel,
      steps: questionHistory,
      questionsHistory: items,
      reports,
      activeReport,
    });
  };

  const handleDataInsight = () => {
    if (!(isOpenMode || isEditMode) || isLoadingDataInsight || !dispatch) return;
    const reportId = activeReport?.id;
    const activeChatID = activeReport?.activeChatID;
    const reportInfo = activeReport?.reportInfo || {};
    if (!reportId || !activeChatID || !planChatSequenceId) {
      Notify?.error?.({
        type: "Frontend",
        message: t("instantBi:UNABLE_TO_EXPLAIN_INVESTIGATION_MISSING_SEQ"),
      });
      return;
    }
    dataInsightAbortedRef.current = false;
    setIsLoadingDataInsight(true);
    setDataInsightTrail([]);
    const agentSubject = getInstantBIAgentSubject(activeReport) || {};
    dataInsightApiRef.current = loadInstantBIDataInsight({
      dispatch,
      reportId,
      chatSequenceId: planChatSequenceId,
      userInput,
      location: reportInfo?.location,
      fileName: reportInfo?.uuid || (reportInfo?.reportName && `${reportInfo.reportName}.instant`),
      chatId: activeChatID,
      agent: agentSubject,
      useLoadChatPayload: Boolean(isOpenMode || isEditMode),
      think: true,
      existingChatResponse: {},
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

  const renderThinkStepCard = ({ item, stepIndex, onShowQuestion = () => { }, renderChartOnly = false, dashboardMode }) => {
    return (
      <ThinkStepCard
        key={`${stepIndex}-${item.question || ""}`}
        item={item}
        planMessageId={planMessageId}
        planChatSequenceId={planChatSequenceId}
        isStreaming={false}
        isOpenMode={isOpenMode}
        isEditMode={isEditMode}
        onShowQuestion={onShowQuestion}
        dispatch={dispatch}
        activeReport={activeReport}
        llmActivityDetails={resolvedActivityDetails}
        plan={plan}
        expandSignal={
          citationFocus.index === stepIndex ? citationFocus.nonce : 0
        }
        citationHighlight={citationFocus.index === stepIndex}
        renderChartOnly={renderChartOnly}
        dashboardMode={dashboardMode}
      />
    )
  }

  if (isStreaming) {
    return (
      <div className="ib-think-plan ib-think-plan--streaming">
        <div className="ib-stream-with-work-behind" data-testid="ib-think-streaming">
          <WorkBehindIcon
            active
            lines={activityTrail}
            question={userInput}
            fallback={t("instantBi:PLANNING_SUPPORTING_QUESTIONS")}
            testId="ib-think-plan-work-behind"
          />
        </div>
      </div>
    );
  }

  return (
    <div className="ib-think-plan" data-testid="ib-think-plan">
      {canViewDashboard && !isOpenMode && !slashMode ? (
        <InstantBITooltip title={t("instantBi:EXPLORE_THIS_DASHBOARD")}>
          <button
            type="button"
            className="ib-think-plan__explore-dashboard-fab"
            data-testid="ib-think-plan-explore-dashboard"
            onClick={handleExploreDashboard}
            aria-label={t("instantBi:EXPLORE_THIS_DASHBOARD")}
          >
            <ExportOutlined />
          </button>
        </InstantBITooltip>
      ) : null}
      {(isOpenMode || isEditMode) && !isDashboardViewActive ? (
        <InstantBITooltip title={t("instantBi:EXPLAIN")}>
          <button
            type="button"
            className="ib-think-plan__data-insight-fab"
            data-testid="ib-think-plan-data-insight-btn"
            onClick={handleDataInsight}
            disabled={isLoadingDataInsight}
            aria-label={t("instantBi:EXPLAIN_THIS_DASHBOARD")}
          >
            <AISparklesIcon />
          </button>
        </InstantBITooltip>
      ) : null}
      {items.length ? (
        <>
          <div className="ib-think-plan__toolbar">
            <div className={`ib-think-plan__toolbar-actions${planView ? " is-open" : ""}`}>
              <InstantBITooltip title={t("common:PREVIEW")}>
                <button
                  type="button"
                  className={`ib-think-plan__icon-btn${planView === "preview" ? " is-active" : ""}`}
                  onClick={() => handleTabChange("preview")}
                  data-testid="ib-think-plan-preview"
                  aria-pressed={planView === "preview"}
                >
                  <EyeOutlined />
                </button>
              </InstantBITooltip>

              {showViewDashboardButton ? (
                <InstantBITooltip title={openReportsInTabs ? "Open reports in tabs" : t("instantBi:VIEW_DASHBOARD")}>
                  <button
                    type="button"
                    className={`ib-think-plan__icon-btn${planView === "dashboardView" ? " is-active" : ""}`}
                    onClick={() => handleTabChange("dashboardView")}
                    data-testid="ib-think-plan-view-dashboard"
                    aria-pressed={planView === "dashboardView"}
                    disabled={isOpeningReports}
                  >
                    <DashboardOutlined />
                  </button>
                </InstantBITooltip>
              ) : null}
              <InstantBITooltip title={t("instantBi:ACTIVITY_DETAILS")}>
                <button
                  type="button"
                  className={`ib-think-plan__icon-btn${planView === "activity" ? " is-active" : ""}`}
                  onClick={() => handleTabChange("activity")}
                  data-testid="ib-think-plan-activity-details"
                  aria-pressed={planView === "activity"}
                >
                  <DatabaseOutlined />
                </button>
              </InstantBITooltip>
              <InstantBITooltip title={t("instantBi:DASHBOARD_MODEL")}>
                <button
                  type="button"
                  className={`ib-think-plan__icon-btn${planView === "dashboard" ? " is-active" : ""}`}
                  onClick={() => handleTabChange("dashboard")}
                  data-testid="ib-think-plan-dashboard-model"
                  aria-pressed={planView === "dashboard"}
                >
                  <ConsoleSqlOutlined />
                </button>
              </InstantBITooltip>
              {streamResponse && !isOpenMode && !isEditMode ? (
                <InstantBITooltip title={t("instantBi:WORKINGS")}>
                  <button
                    type="button"
                    className={`ib-think-plan__icon-btn${planView === "workings" ? " is-active" : ""}`}
                    onClick={() => handleTabChange("workings")}
                    data-testid="ib-think-plan-workings"
                    aria-pressed={planView === "workings"}
                  >
                    <HistoryOutlined />
                  </button>
                </InstantBITooltip>
              ) : null}
            </div>
          </div>
          <div className="ib-think-plan__tabs">
            <Tabs
              activeKey={planView}
              onChange={handleTabChange}
              renderTabBar={() => <></>}
              animated={false}
            >
              {streamResponse && !isOpenMode && !isEditMode ? (
                <Tabs.TabPane key="workings" tab="">
                  <div className="ib-think-plan__inspector" data-testid="ib-think-plan-inspector-workings">
                    {Array.isArray(activityTrail) && activityTrail.length ? (
                      <WorkBehindIcon
                        lines={activityTrail}
                        question={userInput}
                        fallback={t("instantBi:NO_WORKINGS_RECORDED_INVESTIGATION")}
                        testId="ib-think-plan-workings-panel"
                      />
                    ) : (
                      <Text type="secondary">{t("instantBi:NO_WORKINGS_RECORDED_INVESTIGATION")}</Text>
                    )}
                  </div>
                </Tabs.TabPane>
              ) : null}
              <Tabs.TabPane key="dashboard" tab="">
                <div className="ib-think-plan__inspector" data-testid="ib-think-plan-inspector-dashboard">
                  <JsonTab value={resolvedDashboardModel} emptyLabel={t("instantBi:NO_DASHBOARD_MODEL_AVAILABLE")} />
                </div>
              </Tabs.TabPane>
              <Tabs.TabPane key="activity" tab="">
                <div className="ib-think-plan__inspector" data-testid="ib-think-plan-inspector-activity">
                  <JsonTab value={resolvedActivityDetails} emptyLabel={t("instantBi:NO_LLM_ACTIVITY_DETAILS_AVAILABLE")} />
                </div>
              </Tabs.TabPane>
              {showEmbeddedDashboard ? (
                <Tabs.TabPane key="dashboardView" tab="">
                  <div className="ib-think-plan__inspector" data-testid="ib-think-plan-inspector-dashboard-view">
                    <IBDashboardView
                      dashboardModel={resolvedDashboardModel}
                      steps={questionHistory}
                      dispatch={dispatch}
                      activeReport={activeReport}
                      planMessageId={planMessageId}
                      isOpenMode={isOpenMode}
                      active={isDashboardViewActive}
                      questionsHistory={items}
                    />
                  </div>
                </Tabs.TabPane>
              ) : null}
            </Tabs>
          </div>
        </>
      ) : null}

      {!isDashboardViewActive ? (
        <div>
          {isOpeningReports ? (
            <div
              className="ib-data-insight-loading-bar"
              data-testid="ib-think-open-reports-loading"
            >
              <LoadingBar />
            </div>
          ) : null}
          {openingInsight ? (
            <div
              className="message-container__bot-markdown-renderer ib-think-plan__intro"
              data-testid="ib-think-plan-intro"
            >
              <Markdown remarkPlugins={[remarkGfm]}>{openingInsight}</Markdown>
            </div>
          ) : null}

          <div className="ib-think-plan__details">
            <div className="ib-think-plan__steps">
              {items.map((item, idx) => {
                const stepIndex = item.index || idx + 1;
                return renderThinkStepCard({ item, stepIndex, onShowQuestion });
              })}
              {!items.length ? (
                <Text type="secondary">{t("instantBi:PREPARING_SUPPORTING_QUESTIONS")}</Text>
              ) : null}
            </div>

            {finalAnswer ? (
              <div className="message-container__bot-content ib-think-final">
                <div className="ib-think-final__answer">
                  <div className="message-container__bot-markdown-renderer">
                    <ThinkCitationMarkdown onCitationClick={handleCitationClick}>
                      {finalAnswer}
                    </ThinkCitationMarkdown>
                  </div>
                </div>
              </div>
            ) : null}

            {(isLoadingDataInsight || dataInsightContent) ? (
              <div
                className="message-container__data-insight"
                data-testid="ib-think-final-data-insight"
              >
                {isLoadingDataInsight ? (
                  <div
                    className="ib-data-insight-loading-bar"
                    data-testid="ib-think-final-data-insight-loading"
                  >
                    <LoadingBar handleClick={handleAbortDataInsight} />
                    <ChatTypingText
                      lines={dataInsightTrail}
                      question={userInput}
                      fallback={t("instantBi:PREPARING_EXPLANATION")}
                      active={isLoadingDataInsight}
                    />
                  </div>
                ) : (
                  <div className="message-container__data-insight-body">
                    <ThinkCitationMarkdown onCitationClick={handleCitationClick}>
                      {dataInsightContent}
                    </ThinkCitationMarkdown>
                  </div>
                )}
              </div>
            ) : null}

          </div>
        </div>
      ) : null}
    </div>
  );
};

export default ThinkPlanPanel;
