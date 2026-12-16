import {
  applyDashboardOnDesigner,
  getDashboardModelThemeRef,
  withInstantDashboardGridSpacing,
} from "../../bridges/dashboard/dashboard-bridge";
import { updateDashboardInstantDashboard } from "../../../redux/actions/dashboard-designer.actions";
import { toEditableDashboardModel } from "../../hi-dashboard-designer/components/json-editor/dashboard-json-utils";
import {
  assembleInstantDashboardCreateConfig,
  getGridItemsFiltersSettings,
} from "./assemble-instant-dashboard";
import { getInstantBIMetadataForReport } from "./common-utils";
import { persistConvertDashboardSeed } from "./convert-sql-to-hr-save";
import { INSTANT_EDIT_MODE } from "./save-instant-dashboard";

const hasDashboardItems = (dashboardModel = {}) =>
  Array.isArray(dashboardModel?.items) && dashboardModel.items.length > 0;

const resolveDashboardModel = (dashboardModel = {}) =>
  toEditableDashboardModel(dashboardModel);

// Keep the Instant BI model in redux so Dashboard Spec can toggle to it and
// re-apply edits without re-fetching the chat response.
const storeInstantDashboardContext = ({
  dispatch,
  dashboardModel = {},
  steps = [],
  questionsHistory = [],
} = {}) => {
  if (typeof dispatch !== "function" || !hasDashboardItems(dashboardModel)) return;
  dispatch(updateDashboardInstantDashboard({
    dashboardModel: resolveDashboardModel(dashboardModel),
    steps: Array.isArray(steps) ? steps : [],
    questionsHistory: Array.isArray(questionsHistory) ? questionsHistory : [],
  }));
};

export const exploreInstantDashboard = ({
  dashboardModel = {},
  steps = [],
  questionsHistory = [],
  reports = [],
  activeReport = {},
} = {}) => {
  const editableModel = resolveDashboardModel(dashboardModel);
  const items = Array.isArray(editableModel?.items) ? editableModel.items : [];
  if (!items.length) return false;

  const dashboardConfig = withInstantDashboardGridSpacing(
    assembleInstantDashboardCreateConfig({
      dashboardModel: editableModel,
      steps,
      theme: getDashboardModelThemeRef(editableModel),
      questionsHistory,
      isStatic: false,
      reports,
      activeReport,
    }),
  );
  const gridItemsFiltersInfo = getGridItemsFiltersSettings(dashboardConfig.gridItemsData, reports);
  const subject = getInstantBIMetadataForReport(activeReport) || {};
  persistConvertDashboardSeed(
    { ...dashboardConfig, designerMode: INSTANT_EDIT_MODE },
    {
      subject,
      // Keep the Instant BI model so Dashboard Spec can toggle and re-apply it.
      dashboardModel: editableModel,
      steps,
      questionsHistory,
    },
    reports,
    gridItemsFiltersInfo,
  );
  window.open(`${window.baseURL}#/dashboard-designer`);
  return true;
};

// View Dashboard on designer Slash builds the model here. The bridge paints the canvas.
export const applyInstantDashboardToCanvas = ({
  dispatch,
  dashboardModel = {},
  steps = [],
  questionsHistory = [],
  reports = [],
  activeReport = {},
  rebuildReports = false,
} = {}) => {
  if (typeof dispatch !== "function") return false;
  const editableModel = resolveDashboardModel(dashboardModel);
  const items = Array.isArray(editableModel?.items) ? editableModel.items : [];
  // Nothing to draw when the answer has no dashboard items.
  if (!items.length) return false;

  const dashboardConfig = assembleInstantDashboardCreateConfig({
    dashboardModel: editableModel,
    steps,
    theme: getDashboardModelThemeRef(editableModel),
    questionsHistory,
    isStatic: false,
    reports,
    activeReport,
  });
  storeInstantDashboardContext({
    dispatch,
    dashboardModel: editableModel,
    steps,
    questionsHistory,
  });
  // Keep the designer editable. The compact chat does not mount a second designer.
  const bridge = applyDashboardOnDesigner({
    dispatch,
    dashboardConfig: { ...dashboardConfig, designerMode: INSTANT_EDIT_MODE },
    reports,
    subject: getInstantBIMetadataForReport(activeReport) || {},
    preview: false,
    rebuildReports,
  });
  return Boolean(bridge);
};
