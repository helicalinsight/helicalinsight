import { cloneDeep } from "lodash-es";
import { v4 as uuidv4 } from "uuid";
import i18n from "../../../i18n";
import requests from "../../../base/requests";
import { generateReport } from "../../hi-reports/utils/base";
import { uriConfig } from "../../../base/requests/instantbi.requests";
import { applySlashMode } from "../slash/slash-mode";
import { fileBrowserActions } from "../../../redux/actions";
import {
  addIBRecommendations,
  loadIBOpenChatResponse,
  loadingIBRecommendations,
  loadInstantBIMetadata,
  loadInstantBIReportData,
  resetIBChatId,
  savedConfigInstantBIFile,
  setIBChartList,
  setInstantBIPageLoading,
  updateBIBotStatus,
  updateHreportInitialInteraction,
  updateIBVizPreference,
  updateMetadataForHreport,
  updateRecommendationsVisibility
} from "../../../redux/actions/instant-bi.actions";
import { changeReport } from "../../../redux/actions/hreport.actions";
import createHReportBridge from "../../bridges/hreport/hreport-bridge";
import { hasSemanticEntries } from "../../bridges/hreport/utils";
import notify from "../../hi-notifications/notify";
import { openMetadata } from "../../hi-reports/utils/base";
import { IB_CHART_RENDER_ERROR } from "../components/ib-custom-chart";
import { getInsantBISaveData } from "./base";
import { getMetadataForHreport, loadInstantBiHreports } from "./common-utils";
import {
  applyHreportInteraction,
  applyHreportInteractionsToChatPayload,
} from "./report-model-interactions";
import { thinkStepSequenceId } from "../components/chat-screen/think-plan-helpers";

const recommendationsRequestsByReportId = new Map();

export const abortRecommendationsRequest = (reportId) => {
  const request = recommendationsRequestsByReportId.get(reportId);
  if (request) {
    request.abort();
    recommendationsRequestsByReportId.delete(reportId);
  }
};

const finishRecommendationsRequest = ({
  dispatch,
  activeReportId,
  abortedRef,
}) => {
  if (abortedRef?.current) {
    abortedRef.current = false;
  }
  dispatch(loadingIBRecommendations({ loading: false, reportId: activeReportId }));
  recommendationsRequestsByReportId.delete(activeReportId);
};

export const generateReportBasedOnQueryStringAPI = ({
  dispatch,
  formData,
  successCB,
  errorCB,
}) => {
  // let url;
  // dispatch((dispatch, getState) => {
  //   url = getState().app.applicationSettingsData.settings.adminPaths.profiles;
  // });

  requests.instantBI(dispatch).postInstantBIRequest({
    uri: uriConfig.adhocReportGetDerivedFormdata,
    formData,
    callback: successCB,
    errback: errorCB,
  });
};

const loadMetadataForHreport = async (res, dispatch, callback) => {
  const { data = {} } = res || {}
  const { metadata = {} } = data || {}
  const { location, metadataFileName } = metadata || {}
  const formData = { location, metadataFileName };
  const response = await openMetadata(formData, dispatch, () => { }, true);
  if (response && !response.error) {
    if (typeof callback === "function") {
      return callback(response)
    }
    dispatch(updateMetadataForHreport(response));
  }
  if (typeof callback === "function") {
    callback()
  }
}

export const openMetadataAPI = ({ formData, dispatch, displayNotification = true, recommendations = true, activeReportId, chatId }) => {
  const Notify = notify(dispatch);
  dispatch(loadInstantBIMetadata({ loading: true, reportId: activeReportId }));
  const transformedFormData = {
    dir: formData.location,
    file: formData.metadataFileName
  };

  requests.instantBI(dispatch).getMetadata({
    formData: transformedFormData,
    uri: uriConfig.adhocMetadataGet,
    callback: (res) => {
      let { classifier, uniqueId, metadataName, metadataDir } = res;
      res.formData = formData;
      let metadata = {
        location: formData.location,
        classifier: classifier,
        metadataFileName: uniqueId + ".metadata",
        metadataName,
        metadataDir,
      };
      dispatch(
        loadInstantBIMetadata({ formData, ...res, uid: uuidv4(), reportId: activeReportId, })
      );
      displayNotification && Notify.success({ type: "Frontend", message: i18n.t("instantBi:SEMANTIC_MODEL_CONNECTED") });
      recommendations && fetchRecommendationsAPI({ metadata, formData, dispatch, activeReportId, chatId });
      loadMetadataForHreport(res, dispatch)
    },
    errback: (e) => {
      dispatch(loadInstantBIMetadata({ loading: false, reportId: activeReportId }));
    },
  });
};

export const buildAgentConnectFormData = ({ path, title }) => {
  const fullPath = path;
  const pathParts = path.split("/");
  const metadataFileName = pathParts.pop();
  const location = pathParts.join("/");
  return {
    fullPath,
    formData: {
      location,
      metadataFileName,
      title,
      path: pathParts,
    },
  };
};

export const connectAgentToReport = ({ path, title, reportId, dispatch, recommendations = true }) => {
  if (!reportId) {
    return;
  }
  const { fullPath, formData } = buildAgentConnectFormData({ path, title });
  const chatId = uuidv4();
  dispatch(resetIBChatId({ reportId, newChatId: chatId }));
  openMetadataAPI({
    formData: { ...formData, path: fullPath },
    activeReportId: reportId,
    dispatch,
    chatId,
    recommendations,
  });
};

export const saveInstantBIReportAPI = ({
  activeReport,
  dispatch,
  saveFileInfo,
  // uuid,
  mode,
  // searchValue,
}) => {
  // const Notify = notify(dispatch);
  const saveData = getInsantBISaveData({ activeReport, saveFileInfo, dispatch, mode })
  dispatch(
    savedConfigInstantBIFile({
      isSaving: true,
    })
  );

  requests.instantBI(dispatch).saveInstantBIReport({
    formData: saveData,
    uri: uriConfig.adhocInstantSaveReport,
    callback: (res) => {
      if (res && res.uuid) {
        dispatch(
          savedConfigInstantBIFile({
            location: saveFileInfo.location,
            reportName: saveFileInfo.reportName,
            uuid: res.uuid,
            mode,
            isSaving: false,
          })
        );
        if (res.data) {
          dispatch(fileBrowserActions.saveFileinFb(res.data));
        }
      }
    },
    errback: (err) => {
      console.error(err);
      dispatch(
        savedConfigInstantBIFile({
          isSaving: false,
        })
      );
      // Notify.error({ type: "Backend", message: err.message });
    },
  });
};

export const fetchInstantBIReportAPI = ({
  file,
  dispatch,
  mode,
  setFileInfo,
  reportId,
  chatId
}) => {
  // const Notify = notify(dispatch);
  let { path, name } = file;
  let formData = {
    dir: path.replace(name, "").replace(/[\\|\/]+$/, ""),
    file: name,
  };
  dispatch(
    setInstantBIPageLoading({
      loading: true,
    })
  );
  let url = uriConfig.adhocInstantGetReport;
  let recommendations = true
  if (['edit'].includes(mode)) {
    url = uriConfig.adhocInstantGetReportForEdit
    recommendations = false
  }
  requests.instantBI(dispatch).getInstantBIReportForEdit({
    formData,
    uri: url,
    callback: (res) => {
      const { data = {} } = res || {}
      if (typeof setFileInfo === "function") {
        setFileInfo({ fileTitle: data?.reportName ?? '' });
      }
      // const chatId = data?.state?.activeChatID || uuidv4();
      // if (['edit'].includes(mode)) {
      //   const { metadata = {} } = data || {}
      //   let fullPath = `${metadata?.location}/${metadata?.metadataFileName}`
      //   let formData = {
      //     location: metadata?.location,
      //     metadataFileName: metadata?.metadataFileName,
      //     path: fullPath,
      //   };
      //   // openMetadataAPI({ formData: { ...formData, path: fullPath }, dispatch, displayNotification: false, recommendations, activeReportId: reportId, chatId });
      // }
      let payload = {
        data,
        location: formData.dir,
        uuid: formData.file,
        loading: false,
        mode,
        reportId
      }
      loadMetadataForHreport(
        res,
        dispatch,
        (reportMetadata) => {
          dispatch(loadInstantBIReportData({ ...payload, reportMetadata }));
          loadInstantBiHreports({
            dispatch,
            reportState: data.state,
          })
        })
    },
    errback: (err) => {
      dispatch(
        setInstantBIPageLoading({
          loading: false,
        })
      );
      // dispatch(setAccessDeniedInfo({ subTitle: err.message }));
      // dispatch(updateRoute("/access-denied"));
    },
  });
};

const handleUpdateHreportEvent = (reportId, { event, hreportId, data }, dispatch) => {
  dispatch(updateHreportInitialInteraction({ reportId, hreportId, data, event }))
}

export const parseInstantBIChatResponseBody = (chat_response = {}) => {
  const {
    viz = {},
    sql: sqlData = {},
    summary: summaryData = {},
    data = [],
    metadata = [],
    error = "",
  } = chat_response || {};
  const vf = viz.vf_template ? atob(viz.vf_template) : "";
  const vf_title = viz.vf_title || "";
  const sql = sqlData.raw_sql || "";
  const botMessage = summaryData.insight || "";
  const {
    data: _dataToRemove,
    metadata: _metadataToRemove,
    ...chatResponseWithoutData
  } = chat_response || {};

  return {
    vf,
    vf_title,
    sql,
    sqlDetails: sqlData,
    metadata,
    data,
    botMessage,
    createPreview: Boolean(vf),
    fullChatResponse: chatResponseWithoutData,
    error: error || "",
  };
};

/** Prefer response.message (status 0 toast body), then InstantBI error string/array. */
export const formatInstantBIChatErrorMessage = (payload) => {
  if (payload == null || payload === false) return "";
  if (typeof payload === "string") return payload.trim();
  if (typeof payload !== "object") return String(payload).trim();
  const message = payload.message;
  if (typeof message === "string" && message.trim()) return message.trim();
  const error = payload.error;
  if (typeof error === "string") return error.trim();
  if (Array.isArray(error)) {
    return error
      .map((part) => (typeof part === "string" ? part.trim() : ""))
      .filter(Boolean)
      .join("; ");
  }
  return "";
};

export const parseInstantBIChatResponse = (res) => {
  const rawMode = res?.mode;
  const mode = String(rawMode || "fast").toLowerCase();
  const steps = Array.isArray(res?.chat_responses) ? res.chat_responses : [];
  const askedQuestions = Array.isArray(res?.asked_questions) ? res.asked_questions : [];
  const questionHistory = Array.isArray(res?.question_history)
    ? res.question_history
    : askedQuestions.map((question, index) => ({
      index: index + 1,
      question,
      title: "",
    }));
  const phase = String(res?.phase || "").toLowerCase();
  const isThink = mode === "think" || (!rawMode && (steps.length > 0 || askedQuestions.length > 0));

  if (isThink) {
    const chatResponses = steps.map((step) => {
      const parsed = parseInstantBIChatResponseBody(step?.chat_response || {});
      const subQuestion = step?.sub_question || "";
      const title = step?.title || "";
      const analysis = step?.analysis || "";
      return {
        ...parsed,
        subQuestion,
        title,
        analysis,
        stepChatSeqId: step?.chat_seq_id || "",
        botMessage: parsed.botMessage || analysis || "",
        vf_title: parsed.vf_title || title || parsed.vf_title,
        error: parsed.error || "",
      };
    });
    return {
      mode: "think",
      phase: phase || (chatResponses.length ? "execute" : "plan"),
      chatResponses,
      askedQuestions,
      questionHistory,
      citedQuestionIndexes: Array.isArray(res?.cited_question_indexes)
        ? res.cited_question_indexes
        : [],
      openingInsight: res?.opening_insight || res?.openingInsight || "",
      finalAnswer: res?.final_answer || "",
      plan: res?.plan || {},
      llmActivityDetails: res?.llm_activity_details || null,
      dashboardModel: (() => {
        const dashboard = res?.dashboard;
        const model = res?.dashboard_model;
        if (dashboard && typeof dashboard === "object" && Object.keys(dashboard).length) return dashboard;
        if (model && typeof model === "object" && Object.keys(model).length) return model;
        return dashboard || model || null;
      })(),
      error: res?.error || "",
    };
  }

  return {
    mode: "fast",
    ...parseInstantBIChatResponseBody(res?.chat_response || {}),
    error: res?.error || (res?.chat_response || {}).error || "",
  };
};

const deliverParsedChatViaBridge = async ({
  parsedResponse,
  dispatch,
  activeReportId,
  onAIMessage,
  userInput,
  chatSequenceId,
  deferHreportToExplore = false,
}) => {
  if (parsedResponse.error) {
    onAIMessage({
      ...parsedResponse,
      botMessage: formatInstantBIChatErrorMessage(parsedResponse.error) || "",
      error: true,
      abortedRequest: false,
      userInput,
      chatSequenceId,
    });
    return;
  }

  // Remember the open tab before a Fast preview is created, then switch back to it.
  let restoreReportId = null;
  if (deferHreportToExplore) {
    dispatch((_, getState) => {
      restoreReportId = getState().hreport?.present?.activeReportId || null;
    });
  }

  const hreportProps = {
    reportId: uuidv4(),
  };
  hreportProps.reportMetadata = getMetadataForHreport(dispatch);
  if (parsedResponse.fullChatResponse) {
    parsedResponse.fullChatResponse.hreportId = hreportProps.reportId;
  }
  const pendingInteractions = {};

  await new Promise((resolve) => {
    const bridge = createHReportBridge({
      dispatch,
      reportModel: parsedResponse?.fullChatResponse?.report_model || {},
      onComplete: () => {
        const interactions = pendingInteractions[hreportProps.reportId] || {};
        const messagePayload = applyHreportInteractionsToChatPayload(
          parsedResponse,
          interactions
        );
        if (restoreReportId) {
          // Leave the open report as it is. Explore is what replaces that chart.
          dispatch(changeReport({ id: restoreReportId }));
        }
        onAIMessage({
          ...messagePayload,
          userInput,
          chatSequenceId,
        });
        resolve();
      },
      onError: (bridgeError) => {
        // A failed answer only returns to the open tab. It does not clear the chart already there.
        if (restoreReportId) {
          dispatch(changeReport({ id: restoreReportId }));
        }
        // Bridge access failures carry the user-facing detail. Keep it in the
        // chat error so the standard "View Details" template can show it.
        const errorMessage = bridgeError?.error?.message || bridgeError?.message || "";
        onAIMessage({
          botMessage: "",
          ...parsedResponse,
          ...(errorMessage ? { botMessage: errorMessage } : {}),
          error: true,
          abortedRequest: false,
          userInput,
          chatSequenceId,
        });
        resolve();
      },
      eventUpdater: (e) => {
        if (e?.hreportId) {
          pendingInteractions[e.hreportId] = applyHreportInteraction(
            pendingInteractions[e.hreportId],
            e
          );
        }
        handleUpdateHreportEvent(activeReportId, e, dispatch);
      },
      ...hreportProps,
    });
    bridge.init().catch(() => {
      // Same as onError: restore the open tab and leave its current chart alone.
      if (restoreReportId) {
        dispatch(changeReport({ id: restoreReportId }));
      }
      onAIMessage({
        botMessage: "",
        ...parsedResponse,
        error: true,
        abortedRequest: false,
        userInput,
        chatSequenceId,
      });
      resolve();
    });
  });
};

// Builds the chart for the Slash preview only. The open report stays until Explore is clicked.
export const buildChatChartWithoutActivating = ({ dispatch, reportModel }) => {
  if (!reportModel || !Object.keys(reportModel).length) return Promise.resolve("");
  return new Promise((resolve) => {
    deliverParsedChatViaBridge({
      parsedResponse: {
        fullChatResponse: { report_model: reportModel },
        error: "",
      },
      dispatch,
      deferHreportToExplore: true,
      onAIMessage: (payload) => resolve(payload?.fullChatResponse?.hreportId || ""),
    });
  });
};

const thinkStepReportModel = (step = {}) =>
  step?.report_model
  || step?.reportModel
  || step?.fullChatResponse?.report_model
  || step?.chat_response?.report_model
  || {};

// Prefer the user query for tab labels. Chart/vf titles stay for the Visualization panel.
const thinkStepTabTitle = (step = {}) => {
  const title = String(
    step?.question
    || step?.title
    || step?.vf_title
    || step?.fullChatResponse?.viz?.vf_title
    || "Report"
  ).trim();
  return title.slice(0, 80) || "Report";
};

export const activeHreportSnapshot = (dispatch) => {
  let activeReportId = null;
  let fields = [];
  dispatch((_, getState) => {
    const present = getState().hreport?.present || {};
    activeReportId = present.activeReportId || null;
    const report = (present.reports || []).find((item) => item.id === activeReportId) || {};
    fields = Array.isArray(report.fields) ? report.fields : [];
  });
  return {
    activeReportId,
    isEmpty: !fields.length,
  };
};

// generateReport can finish without onComplete/onError (empty fields, missing metadata, fetch error).
// Settle as soon as init returns so one failed chart cannot block the remaining tabs.
const settleThinkBridgeOpen = (start) => new Promise((resolve) => {
  let settled = false;
  const done = () => {
    if (settled) return;
    settled = true;
    resolve();
  };
  try {
    const initPromise = start(done);
    Promise.resolve(initPromise).then(done).catch(done);
  } catch (_err) {
    done();
  }
});

// init() returns before chart fetches finish, so Open Reports in Tabs must wait on hreportLoading
// or the Slash loading bar clears before it can paint.
export const waitForHreportTabLoads = (dispatch, { timeoutMs = 60000, pollMs = 200 } = {}) => (
  new Promise((resolve) => {
    const started = Date.now();
    const isBusy = () => {
      let busy = false;
      dispatch((_, getState) => {
        const reports = getState().hreport?.present?.reports || [];
        busy = reports.some((report) => Boolean(report.hreportLoading));
      });
      return busy;
    };
    if (!isBusy()) {
      resolve();
      return;
    }
    const tick = () => {
      if (!isBusy() || Date.now() - started >= timeoutMs) {
        resolve();
        return;
      }
      setTimeout(tick, pollMs);
    };
    setTimeout(tick, pollMs);
  })
);

const thinkStepSemanticDetails = ({
  step = {},
  chatId = "",
  planChatSequenceId = "",
  agent = null,
}) => {
  const reportModel = thinkStepReportModel(step);
  const fullChatResponse = step.fullChatResponse || step.chat_response || {};
  // Same sequence shape as Think step expand/explain in the chat panel.
  const chatSequenceId = thinkStepSequenceId({
    chatSeqId: step.chat_seq_id || step.chatSeqId,
    parentSeqId: planChatSequenceId,
    index: step.index,
  });
  return buildSemanticDetails({
    reportModel,
    fullChatResponse,
    insight: fullChatResponse?.summary?.insight
      || step.answer
      || step.analysis
      || "",
    chatId,
    chatSequenceId,
    userInput: step.question || "",
    agent,
  });
};

const openThinkStepAsNewTab = ({ dispatch, step, semanticDetails, undoGroup = null }) => settleThinkBridgeOpen((done) => {
  const bridge = createHReportBridge({
    dispatch,
    reportModel: thinkStepReportModel(step),
    visibleReportTab: true,
    reportName: thinkStepTabTitle(step),
    semanticDetails,
    // These tabs are opened from Helical Report Slash, so the chart title is written here too.
    setChartTitle: true,
    reportMetadata: getMetadataForHreport(dispatch),
    onComplete: done,
    onError: done,
    // The group starts before ADD_NEW_REPORT, so one undo closes the tab.
    undoGroup: undoGroup || `hreport-explore:${uuidv4()}`,
  });
  return bridge.init();
});

const listHreportTabs = (dispatch) => {
  let reports = [];
  dispatch((_, getState) => {
    reports = getState().hreport?.present?.reports || [];
  });
  return reports;
};

// Match a prior Open Reports in Tabs result so a second click updates that tab instead of cloning it.
const findExistingThinkTab = ({
  reports = [],
  step = {},
  chatId = "",
  planChatSequenceId = "",
  claimedIds = new Set(),
}) => {
  const title = thinkStepTabTitle(step);
  const sequenceId = thinkStepSequenceId({
    chatSeqId: step.chat_seq_id || step.chatSeqId,
    parentSeqId: planChatSequenceId,
    index: step.index,
  });
  const question = String(step.question || "").trim();
  return (Array.isArray(reports) ? reports : []).find((report) => {
    if (!report || claimedIds.has(report.id) || report.isInstantReport) return false;
    const semantic = report.instantSemantic || {};
    if (sequenceId && String(semantic.chatSequenceId || "").trim() === sequenceId) return true;
    if (
      chatId
      && String(semantic.chatId || "").trim() === String(chatId).trim()
      && question
      && String(semantic.userInput || "").trim() === question
    ) {
      return true;
    }
    return Boolean(title) && report.reportInfo?.reportName === title;
  }) || null;
};

// Each Think question with a chart becomes its own Helical Report tab.
// A second Open Reports in Tabs updates those tabs in place, like Fast Explore on the active tab.
export const openThinkReportsAsTabs = async ({
  dispatch,
  steps = [],
  chatId = "",
  planChatSequenceId = "",
  agent = null,
} = {}) => {
  const modeled = (Array.isArray(steps) ? steps : []).filter((step) => {
    const model = thinkStepReportModel(step);
    return model && typeof model === "object" && Object.keys(model).length > 0;
  });
  if (!modeled.length) return;

  // One Open Reports in Tabs click is one undo step: undo closes the tabs it
  // opened and restores the charts it replaced.
  const undoGroup = `hreport-explore:${uuidv4()}`;
  const { activeReportId, isEmpty } = activeHreportSnapshot(dispatch);
  const reports = listHreportTabs(dispatch);
  const claimedIds = new Set();
  let emptyActiveAvailable = Boolean(activeReportId && isEmpty);

  for (const step of modeled) {
    const semanticDetails = thinkStepSemanticDetails({
      step,
      chatId,
      planChatSequenceId,
      agent,
    });
    const existing = findExistingThinkTab({
      reports,
      step,
      chatId,
      planChatSequenceId,
      claimedIds,
    });

    if (existing) {
      claimedIds.add(existing.id);
      // Same as Fast: refresh the viz on the tab that already belongs to this Think step.
      Promise.resolve(applyReportModelToActiveHreport({
        dispatch,
        reportId: existing.id,
        reportModel: thinkStepReportModel(step),
        reportName: thinkStepTabTitle(step),
        semanticDetails,
        undoGroup,
      })).catch(() => {});
      continue;
    }

    if (emptyActiveAvailable && activeReportId && !claimedIds.has(activeReportId)) {
      claimedIds.add(activeReportId);
      emptyActiveAvailable = false;
      Promise.resolve(applyReportModelToActiveHreport({
        dispatch,
        reportId: activeReportId,
        reportModel: thinkStepReportModel(step),
        reportName: thinkStepTabTitle(step),
        semanticDetails,
        undoGroup,
      })).catch(() => {});
      continue;
    }

    await openThinkStepAsNewTab({
      dispatch,
      step,
      semanticDetails,
      undoGroup,
    });
  }
  // Tab registration finishes before fetches do. Hold the Slash loading UI until loads clear.
  await waitForHreportTabLoads(dispatch);
};

// Chart title, report model, and insight for the explored report. SQL and token usage stay in the chat.
// Insight is not the chart title.
export const buildSemanticDetails = ({
  vizDetails,
  reportModel,
  fullChatResponse,
  resolvedFullChatResponse,
  insight,
  chatId,
  chatSequenceId,
  userInput,
  agent,
} = {}) => {
  const response = resolvedFullChatResponse || fullChatResponse || {};
  const insightText = String(
    insight
    || response?.summary?.insight
    || response?.data_insight?.insight
    || ""
  ).trim();
  return {
    vizDetails: hasSemanticEntries(vizDetails) ? vizDetails : (response.viz || {}),
    reportModel: hasSemanticEntries(reportModel) ? reportModel : (response.report_model || {}),
    ...(insightText ? { insight: insightText } : {}),
    // Explain on the report canvas calls the insight API with these. They are omitted when the chat has none.
    ...(String(chatId || "").trim() ? { chatId: String(chatId).trim() } : {}),
    ...(String(chatSequenceId || "").trim() ? { chatSequenceId: String(chatSequenceId).trim() } : {}),
    ...(String(userInput || "").trim() ? { userInput: String(userInput).trim() } : {}),
    ...(hasSemanticEntries(agent) ? { agent } : {}),
  };
};

// Explore in a Helical Report draws the chart on the tab that is active at click time.
// reportId targets a specific tab (the JSON drawer). reportMetadata skips a refetch when the tab already has metadata.
export const applyReportModelToActiveHreport = ({
  dispatch,
  reportModel,
  semanticDetails = null,
  reportId = null,
  reportMetadata = null,
  reportName = null,
  undoGroup = null,
}) => {
  if (!reportModel || typeof reportModel !== "object" || Array.isArray(reportModel) || !Object.keys(reportModel).length) {
    return Promise.resolve();
  }
  let activeHreportId = reportId || null;
  if (!activeHreportId) {
    dispatch((_, getState) => {
      activeHreportId = getState().hreport?.present?.activeReportId || null;
    });
  }
  if (!activeHreportId) return Promise.resolve();
  return new Promise((resolve) => {
    const bridge = createHReportBridge({
      dispatch,
      reportId: activeHreportId,
      reuseActiveReport: true,
      reportModel,
      semanticDetails,
      // Bridge renames the active tab from reportName or semanticDetails.userInput.
      reportName: reportName || "",
      // Slash draws this chart on the open report, so the Visualization title is written with it.
      setChartTitle: true,
      reportMetadata: reportMetadata || getMetadataForHreport(dispatch),
      onComplete: () => resolve({ error: false }),
      onError: () => resolve({ error: true }),
      // Starts before the canvas reset, so undo restores the chart that was open.
      undoGroup: undoGroup || `hreport-explore:${activeHreportId}:${uuidv4()}`,
    });
    bridge.init().catch(() => resolve({ error: true }));
  });
};

/** Hydrate a think-step Preview from stored report_model (no /interactive LLM call). */
export const hydrateThinkStepFromReportModel = async ({
  stepItem = {},
  dispatch,
  activeReportId,
  chatSequenceId,
  userInput = "",
}) => {
  const chatResponse = stepItem.fullChatResponse
    || stepItem.chat_response
    || stepItem.chatResponse
    || {};
  const reportModel = stepItem.report_model
    || stepItem.reportModel
    || chatResponse.report_model
    || {};
  if (!reportModel || !Object.keys(reportModel).length) {
    return {
      error: true,
      botMessage: i18n.t("instantBi:NO_REPORT_MODEL_FOR_STEP"),
    };
  }
  const fullChatResponse = {
    ...chatResponse,
    report_model: reportModel,
  };
  const parsed = {
    ...parseInstantBIChatResponseBody(fullChatResponse),
    fullChatResponse,
    botMessage: chatResponse?.summary?.insight
      || stepItem.answer
      || stepItem.analysis
      || "",
  };
  return new Promise((resolve) => {
    deliverParsedChatViaBridge({
      parsedResponse: parsed,
      dispatch,
      activeReportId,
      userInput: userInput || stepItem.question || "",
      chatSequenceId: chatSequenceId
        || stepItem.chat_seq_id
        || stepItem.chatSeqId
        || "",
      onAIMessage: (payload) => resolve(payload),
    });
  });
};

const normalizeThinkQuestionHistory = (questionHistory = []) => {
  return (Array.isArray(questionHistory) ? questionHistory : []).map((item, index) => {
    const chatResponse = item?.fullChatResponse
      || item?.chat_response
      || item?.chatResponse
      || {};
    const reportModel = item?.report_model
      || item?.reportModel
      || chatResponse?.report_model
      || {};
    const fullChatResponse = {
      ...chatResponse,
      ...(reportModel && Object.keys(reportModel).length
        ? { report_model: reportModel }
        : {}),
    };
    return {
      ...item,
      index: item?.index || index + 1,
      fullChatResponse,
      chat_response: fullChatResponse,
      report_model: reportModel,
      chat_seq_id: item?.chat_seq_id || item?.chatSeqId || "",
    };
  });
}

const processThinkChatResponses = async ({
  chatResponses = [],
  dispatch,
  activeReportId,
  formData,
  chatSequenceId,
  onAIMessage,
  abortedRef,
  deferHreportToExplore = false,
}) => {
  try {
    for (let index = 0; index < chatResponses.length; index += 1) {
      if (abortedRef?.current) {
        break;
      }
      const step = chatResponses[index];
      const stepSeqId = step.stepChatSeqId || `${chatSequenceId}-${index + 1}`;
      await deliverParsedChatViaBridge({
        parsedResponse: step,
        dispatch,
        activeReportId,
        onAIMessage,
        userInput: step.subQuestion || formData.input,
        chatSequenceId: stepSeqId,
        deferHreportToExplore,
      });
    }
  } finally {
    dispatch(updateBIBotStatus({ status: false, reportId: activeReportId }));
  }
};

const deliverThinkPlanMessage = ({
  parsedResponse,
  dispatch,
  activeReportId,
  formData,
  chatSequenceId,
  onAIMessage,
}) => {
  dispatch(updateBIBotStatus({ status: false, reportId: activeReportId }));
  onAIMessage({
    mode: "think",
    phase: parsedResponse.phase || "plan",
    isThinkPlan: true,
    askedQuestions: parsedResponse.askedQuestions || [],
    questionHistory: normalizeThinkQuestionHistory(parsedResponse.questionHistory || []),
    citedQuestionIndexes: parsedResponse.citedQuestionIndexes || [],
    openingInsight: parsedResponse.openingInsight || "",
    finalAnswer: parsedResponse.finalAnswer || "",
    botMessage: parsedResponse.finalAnswer || "",
    text: parsedResponse.finalAnswer || "",
    createPreview: false,
    userInput: formData.input,
    chatSequenceId,
    plan: parsedResponse.plan || {},
    llmActivityDetails: parsedResponse.llmActivityDetails || null,
    dashboardModel: parsedResponse.dashboardModel || null,
    error: Boolean(parsedResponse.error),
  });
};

export const instantBiChatAPI = ({
  formData,
  dispatch,
  onAIMessage = () => { },
  onProgress,
  activeReportId,
  chatSequenceId,
  chatId,
  abortedRef,
  deferHreportToExplore = false,
}) => {
  dispatch(updateBIBotStatus({ status: true, reportId: activeReportId }))
  return instantBIInteractiveChatRequest({
    dispatch,
    uri: uriConfig.instantBIChat,
    input: formData.input,
    subject: formData.subject,
    chatId,
    chatSequenceId,
    mode: formData.mode,
    environment: formData.environment,
    onProgress,
    successCB: async (res) => {
      const parsedResponse = parseInstantBIChatResponse(res);
      const { error, mode, chatResponses = [], ...fastParsed } = parsedResponse;

      if (!error && !res.error && !deferHreportToExplore) {
        const hreportProps = {
          reportId: uuidv4(),
        };
        hreportProps.reportMetadata = getMetadataForHreport(dispatch);
        if (parsedResponse.fullChatResponse) {
          parsedResponse.fullChatResponse.hreportId = hreportProps.reportId;
        } else {
          parsedResponse.fullChatResponse = { hreportId: hreportProps.reportId };
        }
      }

      if (mode === "think") {
        if (error && !(parsedResponse.askedQuestions || []).length && !chatResponses.length) {
          dispatch(updateBIBotStatus({ status: false, reportId: activeReportId }))
          onAIMessage({
            botMessage: formatInstantBIChatErrorMessage(error) || formatInstantBIChatErrorMessage(res),
            error: true,
            abortedRequest: false,
            userInput: formData.input,
            chatSequenceId,
          });
          return;
        }
        // Think execute returns text findings (question_history.analysis + final_answer).
        // Empty chat_responses means no chart hydration — show the investigation panel.
        if (
          !(chatResponses || []).length &&
          ((parsedResponse.askedQuestions || []).length || parsedResponse.finalAnswer)
        ) {
          deliverThinkPlanMessage({
            parsedResponse,
            dispatch,
            activeReportId,
            formData,
            chatSequenceId,
            onAIMessage,
          });
          return;
        }
        // Helical Report Slash shows the written answer only.
        // Each chart model stays on the plan until Open reports in tabs is clicked.
        if (deferHreportToExplore && (chatResponses || []).length) {
          deliverThinkPlanMessage({
            parsedResponse: {
              ...parsedResponse,
              questionHistory: chatResponses.map((step, index) => ({
                index: index + 1,
                question: step.subQuestion || "",
                title: step.title || "",
                analysis: step.analysis || "",
                report_model: step.fullChatResponse?.report_model,
                fullChatResponse: step.fullChatResponse,
                chat_response: step.fullChatResponse,
                chat_seq_id: step.stepChatSeqId || "",
              })),
            },
            dispatch,
            activeReportId,
            formData,
            chatSequenceId,
            onAIMessage,
          });
          return;
        }
        await processThinkChatResponses({
          chatResponses,
          dispatch,
          activeReportId,
          formData,
          chatSequenceId,
          onAIMessage,
          abortedRef,
          deferHreportToExplore,
        });
        return;
      }

      if (!error) {
        await deliverParsedChatViaBridge({
          parsedResponse: { ...fastParsed, error },
          dispatch,
          activeReportId,
          onAIMessage: (payload) => {
            dispatch(updateBIBotStatus({ status: false, reportId: activeReportId }))
            onAIMessage(payload);
          },
          userInput: formData.input,
          chatSequenceId,
          deferHreportToExplore,
        });
      } else {
        dispatch(updateBIBotStatus({ status: false, reportId: activeReportId }))
        onAIMessage({
          ...fastParsed,
          botMessage: formatInstantBIChatErrorMessage(error) || formatInstantBIChatErrorMessage(res),
          error: true,
          abortedRequest: false,
          userInput: formData.input,
          chatSequenceId
        })
      }

    },
    errorCB: (e) => {
      dispatch(updateBIBotStatus({ status: false, reportId: activeReportId }))
      if (abortedRef?.current) {
        abortedRef.current = false;
        return
      }
      onAIMessage({
        vf: "",
        sql: "",
        error: true,
        botMessage: formatInstantBIChatErrorMessage(e),
        abortedRequest: false,
        userInput: formData.input,
        chatSequenceId,
      })
    },
  });
};

export const buildInstantBIInteractiveChatFormData = ({
  input,
  subject,
  chatId,
  chatSequenceId,
  requestId,
  nestedFormData,
  mode,
  environment,
  sql,
  chatResponseItem,
  insights,
}) => {
  const formData = {
    input,
    chatid: chatId,
    chat_sequence_id: chatSequenceId,
  };
  if (subject) {
    formData.subject = subject;
  }
  if (requestId) {
    formData.requestId = requestId;
  }
  if (nestedFormData) {
    formData.formData = nestedFormData;
  }
  if (mode) {
    formData.mode = mode;
  }
  if (environment) {
    formData.environment = environment;
  }
  // When mode is Slash, force mode "Slash" and default environment to hreport.
  Object.assign(formData, applySlashMode(formData));
  if (["think", "auto"].includes(String(mode || "").toLowerCase())) {
    formData.show_llm_activity_details = true;
  }
  if (sql) {
    formData.sql = sql;
  }
  if (chatResponseItem && typeof chatResponseItem === "object") {
    formData.chat_response_item = chatResponseItem;
  }
  if (insights != null) {
    formData.insights = typeof insights === "string" ? insights : JSON.stringify(insights);
  }
  return formData;
};

const instantBIInteractiveChatRequest = ({
  dispatch,
  uri,
  input,
  subject,
  chatId,
  chatSequenceId,
  requestId,
  nestedFormData,
  mode,
  environment,
  sql,
  chatResponseItem,
  insights,
  successCB = () => { },
  errorCB = () => { },
  onProgress,
}) =>
  requests.instantBI(dispatch).instantBIChatRequest({
    formData: buildInstantBIInteractiveChatFormData({
      input,
      subject,
      chatId,
      chatSequenceId,
      requestId,
      nestedFormData,
      mode,
      environment,
      sql,
      chatResponseItem,
      insights,
    }),
    uri,
    callback: successCB,
    errback: errorCB,
    onProgress,
  });

export const buildInstantBIChatRequestFormData = ({
  chatSequenceId,
  input,
  location,
  fileName,
  requestId,
  think = false,
}) => {
  const requestFormData = {
    chat_sequence_id: chatSequenceId,
    formData: {
      input,
      location,
      fileName,
      ...(think ? { think: true } : {}),
    },
  };
  if (requestId) {
    requestFormData.requestId = requestId;
  }
  return requestFormData;
};

const instantBIChatFormRequest = ({
  dispatch,
  uri,
  chatSequenceId,
  input,
  location,
  fileName,
  requestId,
  think = false,
  successCB = () => { },
  errorCB = () => { },
  onProgress,
}) =>
  requests.instantBI(dispatch).instantBILoadChatRequest({
    formData: buildInstantBIChatRequestFormData({
      chatSequenceId,
      input,
      location,
      fileName,
      requestId,
      think,
    }),
    uri,
    callback: successCB,
    errback: errorCB,
    onProgress,
  });

export const instantLoadChatAPI = (params) =>
  instantBIChatFormRequest({ ...params, uri: uriConfig.instantLoadChat });

export const shouldUseLoadChatPayload = ({
  isOpenMode = false,
  isEditMode = false,
  needsLoadChat = false,
  persistedInFile = false,
} = {}) => {
  if (isOpenMode) return true;
  if (isEditMode) return Boolean(persistedInFile || needsLoadChat);
  return false;
};

export const shouldUseLoadChatPayloadForInsight = shouldUseLoadChatPayload;

export const getChartFetchDataForm = (report, dispatch) => {
  if (!report?.metadata || typeof dispatch !== "function") {
    return Promise.resolve(null);
  }
  const built = generateReport(
    { ...cloneDeep(report), getFormData: true },
    dispatch,
  );
  if (!built || typeof built.then !== "function") {
    return Promise.resolve(null);
  }
  return built.then((formData) => (
    formData && typeof formData === "object" ? formData : null
  )).catch(() => null);
};

export const instantDataInsightAPI = ({
  dispatch,
  useLoadChatPayload = false,
  chatSequenceId,
  input,
  location,
  fileName,
  chatId,
  subject,
  agent,
  requestId,
  sql,
  chatResponseItem,
  insights,
  reportFormData,
  think = false,
  successCB = () => { },
  errorCB = () => { },
  onProgress,
}) => {
  const chartForm = reportFormData && typeof reportFormData === "object" ? reportFormData : null;
  if (useLoadChatPayload && !chartForm) {
    return instantBIChatFormRequest({
      dispatch,
      uri: uriConfig.instantDataInsight,
      chatSequenceId,
      input,
      location,
      fileName,
      requestId,
      think,
      successCB,
      errorCB,
      onProgress,
    });
  }

  return instantBIInteractiveChatRequest({
    dispatch,
    uri: uriConfig.instantDataInsight,
    input,
    subject: subject || (agent ? { model: agent } : undefined),
    chatId,
    chatSequenceId,
    requestId,
    sql,
    chatResponseItem,
    insights,
    nestedFormData: chartForm || undefined,
    successCB,
    errorCB,
    onProgress,
  });
};

export const loadInstantBIOpenChat = ({
  dispatch,
  reportId,
  chatSequenceId,
  userInput,
  location,
  fileName,
  source = "play-button",
  showSuccessNotification = true,
  time,
  Notify,
  onComplete = () => { },
  abortedRef,
}) => {
  if (!chatSequenceId || !userInput || !location || !fileName) {
    Notify?.error?.({
      type: "Frontend",
      message: i18n.t("instantBi:REQUIRED_LOAD_CHAT_DATA_MISSING"),
    });
    onComplete({ success: false });
    return;
  }

  return instantLoadChatAPI({
    dispatch,
    chatSequenceId,
    input: userInput,
    location,
    fileName,
    successCB: (response) => {
      const chatResponse = response?.chat_response;
      const hasChatResponse =
        chatResponse && Object.keys(chatResponse).length > 0;
      if (!hasChatResponse || !reportId) {
        onComplete({ success: false });
        return;
      }
      dispatch(
        loadIBOpenChatResponse({
          reportId,
          chatSequenceId,
          chatResponse,
          source,
          time,
        })
      );
      if (showSuccessNotification) {
        Notify?.success?.({
          type: "Frontend",
          message: response?.message || i18n.t("instantBi:CHAT_LOADED_SUCCESSFULLY"),
        });
      }
      onComplete({ success: true, response });
    },
    errorCB: () => {
      onComplete({ success: false, aborted: abortedRef?.current });
    },
  });
};

export const loadInstantBIDataInsight = ({
  dispatch,
  reportId,
  chatSequenceId,
  userInput,
  location,
  fileName,
  chatId,
  agent,
  useLoadChatPayload = false,
  existingChatResponse = {},
  insights,
  reportFormData,
  think = false,
  skipDispatch = false,
  suppressErrorNotify = false,
  Notify,
  abortedRef,
  onComplete = () => { },
  onProgress,
}) => {
  if (useLoadChatPayload) {
    if (!chatSequenceId || !userInput || !location || !fileName) {
      if (!suppressErrorNotify) {
        Notify?.error?.({
          type: "Frontend",
          message: i18n.t("instantBi:REQUIRED_LOAD_CHAT_DATA_MISSING"),
        });
      }
      onComplete({ success: false });
      return;
    }
  } else if (!chatSequenceId || !userInput || !chatId) {
    if (!suppressErrorNotify) {
      Notify?.error?.({
        type: "Frontend",
        message: i18n.t("instantBi:REQUIRED_CHAT_DATA_MISSING"),
      });
    }
    onComplete({ success: false });
    return;
  }

  return instantDataInsightAPI({
    dispatch,
    useLoadChatPayload,
    chatSequenceId,
    input: userInput,
    location,
    fileName,
    chatId,
    agent,
    insights,
    reportFormData,
    think,
    onProgress,
    successCB: (response) => {
      if (abortedRef?.current) {
        abortedRef.current = false;
        onComplete({ success: false, aborted: true });
        return;
      }
      if (response?.error) {
        if (!suppressErrorNotify) {
          Notify?.error?.({
            type: "Frontend",
            message: response?.error || i18n.t("instantBi:CHART_RENDER_ERROR"),
          });
        }
        onComplete({ success: false, response });
        return;
      }
      const insight = response?.insight;
      if (!insight || !reportId) {
        if (!suppressErrorNotify) {
          Notify?.error?.({
            type: "Frontend",
            message: i18n.t("instantBi:UNABLE_TO_GENERATE_EXPLANATION"),
          });
        }
        onComplete({ success: false, response });
        return;
      }
      const chatResponse = {
        ...existingChatResponse,
        data_insight: {
          insight,
          token_usage: response.token_usage || {},
        },
      };
      if (!skipDispatch) {
        dispatch(
          loadIBOpenChatResponse({
            reportId,
            chatSequenceId,
            chatResponse,
            source: "data-insight",
          })
        );
      }
      onComplete({ success: true, response, insight, data_insight: chatResponse.data_insight });
    },
    errorCB: (err) => {
      const aborted = Boolean(abortedRef?.current);
      if (abortedRef?.current) {
        abortedRef.current = false;
      } else if (!suppressErrorNotify) {
        Notify?.error?.({
          type: "Frontend",
          message: err?.message || i18n.t("instantBi:CHART_RENDER_ERROR"),
        });
      }
      onComplete({ success: false, aborted, error: err });
    },
  });
};

export const loadChartDataInsight = ({
  hreport,
  dispatch,
  Notify,
  onComplete = () => { },
  ...rest
}) => {
  let request = null;
  let cancelled = false;
  getChartFetchDataForm(hreport, dispatch).then((reportFormData) => {
    if (cancelled) {
      onComplete({ success: false, aborted: true });
      return;
    }
    if (!reportFormData) {
      Notify?.error?.({
        type: "Frontend",
        message: i18n.t("instantBi:UNABLE_TO_EXPLAIN_REPORT_NOT_READY"),
      });
      onComplete({ success: false });
      return;
    }
    request = loadInstantBIDataInsight({
      ...rest,
      dispatch,
      Notify,
      reportFormData,
      useLoadChatPayload: false,
      onComplete,
    });
  });
  return {
    abort: () => {
      cancelled = true;
      request?.abort?.();
    },
  };
};

export const buildInstantBIConvertChartFormData = ({
  vfTemplate,
  selectedChart,
  chatId,
  chatSequenceId,
}) => ({
  vf_template: vfTemplate,
  selected_chart: selectedChart,
  chat_id: chatId,
  chat_sequence_id: chatSequenceId,
});

export const instantConvertChartAPI = ({
  dispatch,
  vfTemplate,
  selectedChart,
  chatId,
  chatSequenceId,
  successCB = () => { },
  errorCB = () => { },
}) =>
  requests.instantBI(dispatch).instantBIConvertChartRequest({
    uri: uriConfig.instantConvertChart,
    formData: buildInstantBIConvertChartFormData({
      vfTemplate,
      selectedChart,
      chatId,
      chatSequenceId,
    }),
    callback: successCB,
    errback: errorCB,
  });

export const convertInstantBIChart = ({
  dispatch,
  reportId,
  chatSequenceId,
  chatId,
  vfTemplate,
  selectedChart,
  Notify,
  onComplete = () => { },
}) => {
  if (!chatSequenceId || !chatId || !vfTemplate || !selectedChart) {
    Notify?.error?.({
      type: "Frontend",
      message: i18n.t("instantBi:REQUIRED_CONVERT_CHART_DATA_MISSING"),
    });
    onComplete({ success: false });
    return;
  }

  const notifyError = (message) =>
    Notify?.error?.({ type: "Frontend", message });

  const applyConvertedViz = (payload = {}) => {
    const viz = payload?.chat_response?.viz || payload?.viz || {};
    const nextTemplate =
      viz.vf_template ||
      payload?.vf_template ||
      (payload?.vf ? btoa(payload.vf) : null);

    let nextVf = payload?.vf || null;
    if (!nextVf && nextTemplate) {
      try {
        nextVf = atob(nextTemplate);
      } catch {
        nextVf = null;
      }
    }
    if (!nextVf || !reportId) return null;

    dispatch(
      updateIBVizPreference({
        reportId,
        chatSequenceId,
        chart_name: viz.chart_name || payload?.chart_name || selectedChart,
        vf: nextVf,
        vf_template: nextTemplate || btoa(nextVf),
      })
    );
    return nextVf;
  };

  // Apply viz when present (even if error). Open VF editor on partial convert.
  const finish = (payload = {}, fallbackMessage) => {
    const errorMessage = payload?.error || fallbackMessage;
    const vfCode = applyConvertedViz(payload);

    if (vfCode) {
      if (errorMessage) notifyError(errorMessage);
      onComplete({
        success: true,
        openVfEditor: Boolean(errorMessage),
        vfCode,
      });
      return;
    }

    notifyError(errorMessage || payload?.message || i18n.t("instantBi:CHART_RENDER_ERROR"));
    onComplete({ success: false });
  };

  return instantConvertChartAPI({
    dispatch,
    vfTemplate,
    selectedChart,
    chatId,
    chatSequenceId,
    successCB: (response) => finish(response),
    errorCB: (err) => {
      finish(err, i18n.t("instantBi:CHART_RENDER_ERROR"));
    },
  });
};

export const parseInstantBIListChartsResponse = (response) => {
  const raw =
    response?.charts ||
    response?.chart_list ||
    response?.chartList ||
    response?.data ||
    response;
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      if (typeof item === "string") return item.trim();
      if (item && typeof item === "object") {
        return String(
          item.name || item.chart_name || item.chart || item.type || ""
        ).trim();
      }
      return "";
    })
    .filter(Boolean);
};

export const fetchInstantBIChartList = ({
  dispatch,
  successCB = () => { },
  errorCB = () => { },
}) =>
  requests.instantBI(dispatch).instantBIListChartsRequest({
    uri: uriConfig.instantListCharts,
    formData: {},
    callback: (response) => {
      const charts = parseInstantBIListChartsResponse(response);
      dispatch(setIBChartList(charts));
      successCB(charts);
    },
    errback: (err) => {
      dispatch(setIBChartList([]));
      errorCB(err);
    },
  });


export const agentGenerateAPI = ({ dir, file, dispatch, successCB, errorCB }) => {
  const formData = ({ dir: dir, file: file })
  return requests.instantBI(dispatch).postInstantBIRequest({
    uri: uriConfig.agentGenerate,
    formData,
    callback: successCB,
    errback: errorCB,
  });
};

export const agentSaveAPI = ({ dir, file, agentDir, modelName, description, uuid, content, dispatch, successCB, errorCB }) => {
  const parsedState =
    typeof content === "string" ? JSON.parse(content) : content;
  const formData = {
    metadata: { location: dir, metadataFileName: file },
    location: agentDir,
    state: parsedState,
    modelName: modelName,
    description: description ?? "",
  };
  if (uuid) {
    formData.uuid = uuid;
  }

  const encodedFormData = formData;

  return requests.instantBI(dispatch).postInstantBIRequest({
    uri: uriConfig.agentSave,
    formData: encodedFormData,
    callback: successCB,
    errback: errorCB,
  });
};

export const agentEditServiceAPI = ({ dir, file, dispatch, successCB, errorCB }) => {
  const formData = {
    dir: dir,
    file: file
  };

  return requests.instantBI(dispatch).postInstantBIRequest({
    uri: uriConfig.agentEdit,
    formData: formData,
    callback: successCB,
    errback: errorCB,
  });
};

export const fetchRecommendationsAPI = ({
  metadata,
  formData: originalFormData,
  dispatch,
  activeReportId,
  chatId,
  abortedRef,
}) => {
  abortRecommendationsRequest(activeReportId);

  dispatch(loadingIBRecommendations({ loading: true, reportId: activeReportId }));

  let activeRequest = null;
  const requestAbortedRef = abortedRef || { current: false };

  const abortController = {
    abort(prop = {}) {
      requestAbortedRef.current = true;
      activeRequest?.abort?.(prop);
      finishRecommendationsRequest({ dispatch, activeReportId, abortedRef: requestAbortedRef });
      activeRequest = null;
    },
  };

  recommendationsRequestsByReportId.set(activeReportId, abortController);

  const formData = {
    model: {
      file: originalFormData.metadataFileName,
      dir: originalFormData.location,
    },
    chatid: chatId,
  };

  activeRequest = requests.instantBI(dispatch).instantBIFetchDomain({
    formData,
    uri: uriConfig.instantBIDomain,
    callback: (res) => {
      if (requestAbortedRef.current) {
        finishRecommendationsRequest({ dispatch, activeReportId, abortedRef: requestAbortedRef });
        return;
      }

      const { domain = "" } = res || {};
      if (domain) {
        activeRequest = requests.instantBI(dispatch).instantBIFetchRecommendation({
          formData: {
            ...formData,
            domain,
          },
          uri: uriConfig.instantBIRecommendation,
          callback: (recommendationRes) => {
            if (requestAbortedRef.current) {
              finishRecommendationsRequest({ dispatch, activeReportId, abortedRef: requestAbortedRef });
              return;
            }

            const { questions = [] } = recommendationRes || {};
            dispatch(addIBRecommendations({ recommendations: questions, reportId: activeReportId }));
            dispatch(updateRecommendationsVisibility({ visible: true, reportId: activeReportId }));
            finishRecommendationsRequest({ dispatch, activeReportId, abortedRef: requestAbortedRef });
          },
          errback: () => {
            if (requestAbortedRef.current) {
              finishRecommendationsRequest({ dispatch, activeReportId, abortedRef: requestAbortedRef });
              return;
            }
            finishRecommendationsRequest({ dispatch, activeReportId, abortedRef: requestAbortedRef });
          },
        });
        return;
      }

      finishRecommendationsRequest({ dispatch, activeReportId, abortedRef: requestAbortedRef });
    },
    errback: () => {
      if (requestAbortedRef.current) {
        finishRecommendationsRequest({ dispatch, activeReportId, abortedRef: requestAbortedRef });
        return;
      }
      finishRecommendationsRequest({ dispatch, activeReportId, abortedRef: requestAbortedRef });
    },
  });

  return abortController;
};
