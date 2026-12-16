import { cloneDeep, omit } from "lodash";
import {
    DEFAULT_DASHBOARD_THEME,
    resolveDashboardThemeName,
} from "../../utils/dashboard-template-catalog";

const DASHBOARD_STATE_PROTECTED_KEYS = [
    "filterCounter",
    "previewMode",
    "designerMode",
    "dashboardVariables",
    "dashboardUUID",
    "variables",
    "dashboardConfig",
    "script",
    "printOptions",
    "toggleIframes",
    "dashboardDrawerStatus",
    "gridItemDrawerStatus",
    "currentGroupId",
    "groupId",
    "gridItemId",
    "drawerPositions",
    "currentDrawerPosition",
    "gridIndex",
    "isLoading",
    "reportId",
    "applyDashboardFilters",
    "isSaving",
    "hasUnsavedData",
    "savedReportName",
    "replaceReportId",
    "filterItemsData",
    "maximizedGridItem",
    "css",
    "itemAddedStatus",
    "maximizingStatus",
    // Instant BI model context is edited on the Dashboard Model toggle, not the Spec JSON.
    "instantDashboard",
    "instantSubject",
]

const getDashboardEditableReportState = (dashboard) =>
    cloneDeep(omit(dashboard, [...DASHBOARD_STATE_PROTECTED_KEYS, "dashboardTitle"]));

const getDashboardForViewer = (dashboard) => {
    const editableState = getDashboardEditableReportState(dashboard);
    if (typeof dashboard?.savedReportName === "string" && dashboard.savedReportName) {
        editableState.dashboardTitle = dashboard.savedReportName;
    }
    return JSON.stringify(editableState, null, 4);
};

const mergeJSONIntoDashboard = (
    activeReport = {},
    parsedDashboardState = {},
) => {
    const mergedDashboard = {
        ...cloneDeep(activeReport),
        ...getDashboardEditableReportState(cloneDeep(parsedDashboardState)),
    };
    if (typeof parsedDashboardState.dashboardTitle === "string" && parsedDashboardState.dashboardTitle) {
        mergedDashboard.savedReportName = parsedDashboardState.dashboardTitle;
    }
    return mergedDashboard;
};

// Chat envelope fields that make the Dashboard Model look like a raw/error payload.
const DASHBOARD_MODEL_ENVELOPE_KEYS = [
    "dashboardid",
    "dashboardId",
    "chatid",
    "chatId",
    "token_usage",
    "tokenUsage",
    "templateId",
];

const getDashboardModelTheme = (dashboardModel = {}) => {
    if (dashboardModel?.theme && typeof dashboardModel.theme === "object") {
        return dashboardModel.theme;
    }
    const fromConfig = dashboardModel?.dashboard_config?.theme;
    if (fromConfig && typeof fromConfig === "object") {
        return fromConfig;
    }
    return {};
};

// Keep only the editable Instant BI dashboard shape for the Dashboard Model toggle.
// The theme object is preserved; appliedTheme shows which catalog entry drives
// the dashboard, and editing it is enough to restyle it.
const toEditableDashboardModel = (dashboardModel = {}) => {
    if (
        !dashboardModel
        || typeof dashboardModel !== "object"
        || Array.isArray(dashboardModel)
        || !Object.keys(dashboardModel).length
    ) {
        return {};
    }
    const cleaned = omit(cloneDeep(dashboardModel), DASHBOARD_MODEL_ENVELOPE_KEYS);
    const theme = getDashboardModelTheme(cleaned);
    const hasTheme = theme && Object.keys(theme).length;
    const appliedTheme = resolveDashboardThemeName(
        (hasTheme && (theme.appliedTheme || theme.name || theme.id)) || "",
        DEFAULT_DASHBOARD_THEME,
    );
    const normalizedTheme = {
        ...(hasTheme ? omit(theme, ["appliedLayout", "layoutType", "templateId"]) : {}),
        appliedTheme,
    };

    cleaned.theme = normalizedTheme;
    if (cleaned.dashboard_config && typeof cleaned.dashboard_config === "object") {
        cleaned.dashboard_config.theme = normalizedTheme;
    }
    return cleaned;
};


export {
    DASHBOARD_STATE_PROTECTED_KEYS,
    DASHBOARD_MODEL_ENVELOPE_KEYS,
    getDashboardEditableReportState,
    getDashboardForViewer,
    getDashboardModelTheme,
    mergeJSONIntoDashboard,
    toEditableDashboardModel,
}
