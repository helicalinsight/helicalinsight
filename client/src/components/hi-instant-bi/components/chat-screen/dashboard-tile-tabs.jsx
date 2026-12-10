import { ConsoleSqlOutlined, DatabaseOutlined, EyeOutlined, FullscreenOutlined } from "@ant-design/icons";
import { Modal, Tabs } from "antd";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useDispatch, useSelector } from "react-redux";
import { refreshDashboard } from "../../../../redux/actions";
import notify from "../../../hi-notifications/notify";
import InstantBITooltip from "../../instant-bi-tooltip-title";
import { cleanSQL, getHReportSelectedChartType, resolveInstantBiSql } from "../../utils/common-utils";
import { loadChartDataInsight } from "../../utils/instant-bi-requests";
import InstantChartView from "./chart-view";
import { PreviewTab, SemanticTab, SQLTab } from "./chat-tabs";
import "./dashboard-tile-tabs.scss";
import { v4 as uuidv4 } from "uuid";

const resolveTileReportModel = (reportInfo = {}) =>
  reportInfo?.file?.report_model
  || reportInfo?.file?.instant_item?.chat_response?.report_model
  || reportInfo?.file?.instant_item?.report_model
  || {};

const getTitle = (icon, title = "") => {
  return (<InstantBITooltip title={title}>{icon}</InstantBITooltip>)
}

const DashboardTileTabs = ({ hreportId, gridId = "", reportInfo = {}, parameter, listeners, isOpenMode } = {}) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const Notify = notify(dispatch);

  const [activeTab, setActiveTab] = useState("preview");
  const [isMaximized, setIsMaximized] = useState(false);
  const [isLoadingDataInsight, setIsLoadingDataInsight] = useState(false);
  const [dataInsightTrail, setDataInsightTrail] = useState([]);
  const [dataInsightContent, setDataInsightContent] = useState(
    reportInfo?.file?.instant_item?.chat_response?.data_insight?.insight || ""
  );
  const dataInsightApiRef = useRef(null);
  const dataInsightAbortedRef = useRef(false);

  const reports = useSelector((state) => state.hreport?.present?.reports || []);
  const dashboardVariables = useSelector((state) => state.dashboard.present.dashboardVariables);
  const refreshReports = useSelector((state) => state.dashboard.present.refreshReports);
  const applyDashboardFilters = useSelector((state) => state.designer?.present?.applyDashboardFilters);
  const enableApplyButton = useSelector(
    (state) =>
      state.designer?.present?.designerSettings?.find((item) => item.key === "parameters")
        ?.values?.enableApplyButton
  );

  const appliedVariablesRef = useRef(dashboardVariables);
  const appliedAtRef = useRef(applyDashboardFilters);
  if (!enableApplyButton) {
    appliedVariablesRef.current = dashboardVariables;
  } else if (applyDashboardFilters !== appliedAtRef.current) {
    appliedVariablesRef.current = dashboardVariables;
    appliedAtRef.current = applyDashboardFilters;
  }
  const appliedDashboardVariables = appliedVariablesRef.current;

  const prevRefresh = useRef(refreshReports);
  useEffect(() => {
    prevRefresh.current = refreshReports;
  }, [refreshReports]);

  useEffect(() => () => {
    if (dataInsightApiRef.current) {
      dataInsightAbortedRef.current = true;
      dataInsightApiRef.current.abort();
      dataInsightApiRef.current = null;
    }
  }, []);

  if (!hreportId) return null;

  const reportModel = resolveTileReportModel(reportInfo);
  const vizModel = reportModel?.viz_model || {};
  const dataModel = reportModel?.data_model || {};
  const chartName = String(vizModel?.chart?.viz || "Chart").toLowerCase();
  const sql = dataModel?.sql || "";

  const canMaximize = Boolean(hreportId)

  let dashboardFilter = { ...parameter?.dashboardFilter };

  let parameters = {};

  // A dashboard instant filter broadcasts under its canonical column name. When a
  // tile's report filter uses a different display name, map it back so the value
  // still lands on that filter (and the filter expression stays untouched).
  const filterAliasMap = reportInfo?.filterAliasMap || {};
  listeners?.forEach((item) => {
    if (appliedDashboardVariables[item] && !filterAliasMap[item]) {
      parameters[item] = appliedDashboardVariables[item];
    }
  });
  listeners?.forEach((item) => {
    const target = filterAliasMap[item];
    if (target && appliedDashboardVariables[item]) {
      parameters[target] = appliedDashboardVariables[item];
    }
  });
  const allFilters = parameter?.dashboardFilter ? appliedDashboardVariables : null

  const handleRefreshDashboard = () => {
    dispatch(refreshDashboard())
  }

  const handleCopySQL = async () => {
    try {
      await navigator.clipboard.writeText(cleanSQL(sql));
      Notify.success({ type: "Frontend", message: t("instantBi:SQL_COPIED") });
    } catch (err) { }
  };

  const modalVizType = getHReportSelectedChartType(hreportId, reports, "");

  const { file = {} } = reportInfo || {};
  const { instant_item = {} } = file || {}
  const { chat_response = {} } = instant_item || {};

  const cleanedSql = resolveInstantBiSql({
    fullChatResponse: chat_response
  });
  const resolvedSql = cleanedSql ? `\`\`\`sql\n${cleanedSql}\n\`\`\`` : "";

  const handleAbortDataInsight = () => {
    dataInsightAbortedRef.current = true;
    dataInsightApiRef.current?.abort();
    dataInsightApiRef.current = null;
    setIsLoadingDataInsight(false);
  };

  const handleDataInsight = () => {
    if (isLoadingDataInsight || !dispatch) return;
    const reportId = uuidv4();
    const chatId = hreportId;
    const chatSequenceId = instant_item?.chat_seq_id || instant_item?.chatSeqId || "";
    const userInput = instant_item?.question || "";
    const agentSubject = instant_item?.subject || {};
    if (!chatId || !chatSequenceId || !userInput) {
      Notify?.error?.({
        type: "Frontend",
        message: t("instantBi:UNABLE_TO_EXPLAIN_MISSING_CONTEXT"),
      });
      return;
    }
    dataInsightAbortedRef.current = false;
    setIsLoadingDataInsight(true);
    setDataInsightTrail([]);
    const liveReport = reports.find((report) => report.id === hreportId);
    const liveData = liveReport?.reportData?.data || [];
    dataInsightApiRef.current = loadChartDataInsight({
      hreport: liveReport,
      dispatch,
      reportId,
      chatSequenceId,
      userInput,
      chatId,
      agent: agentSubject,
      existingChatResponse: {
        ...chat_response,
        sql: chat_response?.sql || (cleanedSql ? { raw_sql: cleanedSql } : {}),
        data: liveData,
        hreportId,
      },
      skipDispatch: true,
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

  const currentHReport = reports.find((report) => report.id === hreportId);

  const commonProps = {
    vizDetails: chat_response?.viz || {},
    sqlDetails: chat_response?.sql || {},
    tokenUsage: chat_response?.token_usage || {},
    isOpenMode,
    isEditMode: false,
    showDataInsightButton: Boolean(hreportId) && !isLoadingDataInsight,
    handleDataInsight,
    resolvedFullChatResponse: chat_response,
    fullChatResponse: {
      ...chat_response,
      hreportId
    },
    isLoadingDataInsight,
    dataInsightTrail,
    dataInsightContent,
    handleAbortDataInsight,
    hasDataInsightTokens: {},
    dispatch,
    activeReport: {},
    handleCopySQL,
    resolvedSql,
    dashboardMode: true,
    extraProps: {
      parameters,
      dashboardFilter,
      allFilters,
      // refreshDashboard: handleRefreshDashboard,
      cacheRefresh: refreshReports !== prevRefresh.current,
      cacheRefreshCount: refreshReports,
      // onChange
    },
    filters: currentHReport?.filters,
    openModeFilters: true
  }

  const handleTabChange = (active) => {
    if (active === "maximize") {
      setIsMaximized?.(true);
      return;
    }
    setActiveTab(active);
  };


  const semanticPane = (
    <Tabs.TabPane tab={getTitle(<DatabaseOutlined />, t("instantBi:SEMANTIC"))} key="semantic">
      <SemanticTab {...commonProps} />
    </Tabs.TabPane>
  );
  const previewPane = (
    <Tabs.TabPane tab={getTitle(<EyeOutlined />, t("common:PREVIEW"))} key="preview">
      <PreviewTab {...commonProps} setActiveTab={setActiveTab} />
    </Tabs.TabPane>
  );
  const sqlPane = (
    <Tabs.TabPane tab={getTitle(<ConsoleSqlOutlined />, t("instantBi:SQL"))} key="sql">
      <SQLTab {...commonProps} />
    </Tabs.TabPane>
  );

  return (
    <div className="ib-dashboard-tile-tabs" key={gridId}>
      <Tabs
        className="dashboard-icon-tabs"
        activeKey={activeTab}
        onChange={handleTabChange}
      >
        {
          <Tabs.TabPane tab={getTitle(<FullscreenOutlined />, t("instantBi:MAXIMIZE"))} key="maximize">
            {null}
          </Tabs.TabPane>
        }
        {previewPane}
        {semanticPane}
        {sqlPane}
      </Tabs>

      <Modal
        title={t("common:PREVIEW")}
        visible={isMaximized && canMaximize}
        onCancel={() => setIsMaximized(false)}
        width="95%"
        style={{ top: 20 }}
        footer={null}
        wrapClassName="ib-chart-preview-modal"
        destroyOnClose
      >
        <InstantChartView
          data={[]}
          vf=""
          id={gridId}
          chartName={chartName}
          chartSettings={{}}
          plotConfig={{}}
          className="chart-wrapper--modal"
          fullChatResponse={commonProps.fullChatResponse}
          vizType={modalVizType}
          extraProps={{}}
        />
      </Modal>
    </div>
  );
};

export default DashboardTileTabs;
