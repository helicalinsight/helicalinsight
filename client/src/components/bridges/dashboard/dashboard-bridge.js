import { isEmpty } from "lodash";
import {
  setFilterCounter,
  setPreviewMode,
  storeDashboardConfig,
  storeFiltersList,
  updateDashboardInstantSubject,
  updateGridSettings,
} from "../../../redux/actions/dashboard-designer.actions";
import { getReportModelInteractions } from "../../hi-instant-bi/utils/report-model-interactions";
import createHReportBridge from "../hreport/hreport-bridge";
import { getReportById } from "../hreport/utils";
import InstantDashboardGridSpacing from "./instant-dashboard-grid-spacing";
import InstantFilterLayoutCompactor from "./instant-filter-layout-compactor";
import InstantDashboardTheme from "./dashboard-theme";

export const DASHBOARD_CREATE_TILE = "dashboard-create-component";

export { InstantDashboardGridSpacing, InstantFilterLayoutCompactor, InstantDashboardTheme };

// Dashboard themes are applied through this bridge so Instant BI and other
// modules never reach into the designer theme helpers directly.
export const listDashboardThemeOptions = () => InstantDashboardTheme.list();
export const listDashboardThemeOptionGroups = () => InstantDashboardTheme.groups();
export const getDashboardModelThemeRef = (dashboardModel) =>
  InstantDashboardTheme.getModelThemeRef(dashboardModel);
export const resolveDashboardTheme = (themeRef) =>
  InstantDashboardTheme.resolve(themeRef);
// Report-model theming goes through the hreport bridge underneath.
export const applyDashboardThemeToReportModel = (reportModel, themeRef) =>
  InstantDashboardTheme.withReportModel(reportModel, themeRef);

export const INSTANT_DASHBOARD_GRID_SPACING = InstantDashboardGridSpacing.DEFAULTS;
export const INSTANT_DASHBOARD_GRID_SPACING_UPDATES = InstantDashboardGridSpacing.settingUpdates();
export const INSTANT_FILTER_LAYOUT_HEIGHT = InstantFilterLayoutCompactor.HEIGHT;
export const compactInstantFilterHeights = (dashboardConfig) =>
  InstantDashboardGridSpacing.isBackendConfig(dashboardConfig)
    ? dashboardConfig
    : InstantFilterLayoutCompactor.compact(dashboardConfig);
export const applyInstantDashboardGridSpacing = (dispatch, dashboardConfig) =>
  InstantDashboardGridSpacing.apply(dispatch, dashboardConfig);
export const withInstantDashboardGridSpacing = (dashboardConfig) =>
  InstantDashboardGridSpacing.withConfig(dashboardConfig);

/** Push the resolved theme and density modes into the designer property pane. */
export const applyDashboardThemeMode = (dispatch, dashboardConfig = {}) => {
  if (typeof dispatch !== "function") return;
  const themeValues = (Array.isArray(dashboardConfig?.gridSettings)
    ? dashboardConfig.gridSettings
    : []
  ).find((entry) => entry?.key === "theme")?.values || {};
  const updates = [];
  if (themeValues.appliedTheme !== undefined) {
    updates.push({ groupId: "theme", key: "appliedTheme", value: themeValues.appliedTheme });
  }
  if (themeValues.density !== undefined) {
    updates.push({ groupId: "theme", key: "density", value: themeValues.density });
  }
  if (updates.length) {
    dispatch(updateGridSettings(updates));
  }
};

const hasReportModel = (reportModel = {}) =>
  Boolean(reportModel && typeof reportModel === "object" && Object.keys(reportModel).length);

const stepReportModel = (step = {}) =>
  step?.report_model
  || step?.reportModel
  || step?.fullChatResponse?.report_model
  || step?.chat_response?.report_model
  || {};

export const hasDashboardTileModel = (step = {}) => hasReportModel(stepReportModel(step));

const modeledSteps = (steps = []) =>
  (Array.isArray(steps) ? steps : [])
    .map((step, arrayIndex) => ({ step, arrayIndex }))
    .filter(({ step }) => hasDashboardTileModel(step));

export const matchStepReportModel = ({ item = {}, steps = [], cursor = 0 } = {}) => {
  const modeled = modeledSteps(steps);
  let match = null;
  const suffix = String(item?.id || "").match(/-(\d+)$/);
  if (suffix) {
    const wanted = Number(suffix[1]);
    match = modeled.find(({ step }) => Number(step.index) === wanted)
      || modeled.find(({ step, arrayIndex }) => (Number(step.index) || arrayIndex + 1) === wanted)
      || null;
  }
  if (!match) {
    match = modeled[cursor] || null;
  }
  const reportModel = match
    ? stepReportModel(match.step)
    : (item?.report_model || {});
  return { reportModel, stepIndex: match ? match.arrayIndex : -1 };
};

const itemReportModel = (item = {}) =>
  item?.reportInfo?.file?.report_model || item?.reportInfo?.file?.instant_item?.chat_response?.report_model || item?.report_model || {};

const needsHydration = (item = {}) =>
  item?.compType === DASHBOARD_CREATE_TILE
  && hasReportModel(itemReportModel(item));

const itemHreportId = (item = {}) => {
  return item?.reportInfo?.hreportId || item?.reportInfo?.file?.instant_item?.hreportId || "";
}

function createIBDashboardBridge({
  dispatch,
  gridItemsData = [],
  reportMetadata = null,
  interactionsById = {},
  rebuildReports = false,
  onItemUpdate = () => { },
  onComplete = () => { },
  onError = () => { },
  eventUpdater = () => { },
} = {}) {
  const pending = (Array.isArray(gridItemsData) ? gridItemsData : []).filter(needsHydration);

  const processNext = (index) => new Promise((resolve) => {
    if (index >= pending.length) {
      resolve();
      return;
    }
    const item = pending[index];
    const hreportId = itemHreportId(item);
    const isReportPresent = getReportById(dispatch, hreportId);
    // First Instant BI paint and Dashboard Model Apply both skip tiles that
    // already have a report so HI is not re-hit for every chart.
    if (!rebuildReports && !isEmpty(isReportPresent)) {
      resolve(processNext(index + 1));
      return;
    }
    const reportModel = itemReportModel(item);
    const bridge = createHReportBridge({
      dispatch,
      reportModel,
      reportId: hreportId,
      reuseActiveReport: Boolean(rebuildReports && !isEmpty(isReportPresent)),
      reportMetadata,
      interactions: getReportModelInteractions(
        reportModel,
        interactionsById[item.reportInfo?.dashboardItemId]
        || interactionsById[item.reportInfo?.component_id]
        || interactionsById[hreportId]
      ),
      onComplete: (status, report) => {
        onItemUpdate(report);
        resolve(processNext(index + 1));
      },
      onError: (error) => {
        resolve(processNext(index + 1));
      },
      eventUpdater: (event) => {
        eventUpdater({ ...event, dashboardItemId: item.id });
      },
    });
    bridge.init().catch(() => {
      resolve(processNext(index + 1));
    });
  });

  return {
    items: pending,
    init: async () => {
      try {
        await processNext(0);
        onComplete(pending);
      } catch (error) {
        onError(error);
      }
    },
  };
}

// Instant BI builds the dashboard. This is the only place that writes it onto the designer.
export const applyDashboardOnDesigner = ({
  dispatch,
  dashboardConfig = {},
  reports = [],
  subject = {},
  preview = false,
  rebuildReports = false,
} = {}) => {
  if (typeof dispatch !== "function") return null;
  const gridItemsData = Array.isArray(dashboardConfig.gridItemsData) ? dashboardConfig.gridItemsData : [];
  // An empty config must not clear the canvas the user is already editing.
  if (!gridItemsData.length) return null;

  // Replace the open designer canvas with this dashboard.
  const backendLayout = InstantDashboardGridSpacing.isBackendConfig(dashboardConfig);
  dispatch(storeDashboardConfig(
    backendLayout ? dashboardConfig : withInstantDashboardGridSpacing(dashboardConfig)
  ));
  // Apply card spacing via designer settings (not CSS classes) so text/filter gaps match.
  // Backend density dashboards already carry their grid; never override it.
  if (!backendLayout) {
    applyInstantDashboardGridSpacing(dispatch, dashboardConfig);
  }
  // Make the resolved theme/density visible in the property pane even when the
  // dashboard was assembled from a model instead of a designer edit.
  applyDashboardThemeMode(dispatch, dashboardConfig);
  // The designer page stays editable. Preview is only for an embedded viewer.
  dispatch(setPreviewMode(Boolean(preview)));
  gridItemsData.forEach((gridItem) => {
    if (gridItem.compType === DASHBOARD_CREATE_TILE) {
      const hreportId = gridItem?.reportInfo?.hreportId || "";
      const report = reports.find((item) => item.id === hreportId);
      if (report?.filters?.length) {
        // Tile filters belong to the report. Copy them onto the designer item.
        dispatch(storeFiltersList({
          filtersList: report.filters,
          designerItemId: gridItem.id,
          reportId: hreportId,
        }));
      }
    }
    if (gridItem.compType === "filter-component") {
      // A filter tile needs the designer filter shelf.
      dispatch(setFilterCounter(true));
    }
  });
  if (subject && Object.keys(subject).length) {
    // Canvas charts query through the same semantic model as the chat.
    dispatch(updateDashboardInstantSubject(subject));
  }

  // Build tile reports that are not already in state (same as first Instant BI paint).
  const bridge = createIBDashboardBridge({ dispatch, gridItemsData, rebuildReports });
  bridge.init();
  return bridge;
};

export default createIBDashboardBridge;
