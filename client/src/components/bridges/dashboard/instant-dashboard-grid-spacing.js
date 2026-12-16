import { updateGridSettings } from "../../../redux/actions/dashboard-designer.actions";
import InstantFilterLayoutCompactor from "./instant-filter-layout-compactor";

/**
 * Applies Instant BI explore/open card gaps and canvas padding through
 * designer gridSettings dispatches (not CSS classes).
 */
export class InstantDashboardGridSpacing {
  static DEFAULTS = {
    horizontalMargin: 10,
    verticalMargin: 10,
    containerMarginHorizontal: 50,
    containerMarginVertical: 20,
  };

  static BORDER_ENABLE = false;

  /**
   * Backend-authored density dashboards carry their own grid values. Applying
   * the legacy spacing or the filter compactor on top would change coordinates
   * the backend already resolved.
   */
  static isBackendConfig(dashboardConfig = {}) {
    if (dashboardConfig?.layoutMode === "backend") return true;
    const gridSettings = Array.isArray(dashboardConfig?.gridSettings)
      ? dashboardConfig.gridSettings
      : [];
    const theme = gridSettings.find((entry) => entry?.key === "theme")?.values || {};
    if (theme.density) return true;
    const grid = gridSettings.find((entry) => entry?.key === "grid")?.values || {};
    const columns = gridSettings.find((entry) => entry?.key === "columns")?.values || [];
    const lg = columns.find((entry) => entry?.key === "lg")?.value;
    if (grid.rowHeight != null && Number(grid.rowHeight) !== 100) return true;
    if (lg != null && Number(lg) !== 12) return true;
    return false;
  }

  static settingUpdates() {
    const spacing = InstantDashboardGridSpacing.DEFAULTS;
    return [
      { groupId: "grid", key: "horizontalMargin", value: spacing.horizontalMargin },
      { groupId: "grid", key: "verticalMargin", value: spacing.verticalMargin },
      { groupId: "grid", key: "containerMarginHorizontal", value: spacing.containerMarginHorizontal },
      { groupId: "grid", key: "containerMarginVertical", value: spacing.containerMarginVertical },
      { groupId: "border", key: "enable", value: InstantDashboardGridSpacing.BORDER_ENABLE },
    ];
  }

  static apply(dispatch, dashboardConfig = {}) {
    if (typeof dispatch !== "function") return;
    if (InstantDashboardGridSpacing.isBackendConfig(dashboardConfig)) return;
    dispatch(updateGridSettings(InstantDashboardGridSpacing.settingUpdates()));
  }

  static withConfig(dashboardConfig = {}) {
    if (InstantDashboardGridSpacing.isBackendConfig(dashboardConfig)) {
      return dashboardConfig;
    }
    const compacted = InstantFilterLayoutCompactor.compact(dashboardConfig);
    const gridSettings = Array.isArray(compacted.gridSettings)
      ? compacted.gridSettings.map((entry) => {
        if (entry?.key === "grid") {
          return {
            ...entry,
            values: {
              ...(entry.values || {}),
              ...InstantDashboardGridSpacing.DEFAULTS,
            },
          };
        }
        if (entry?.key === "border") {
          return {
            ...entry,
            values: {
              ...(entry.values || {}),
              enable: InstantDashboardGridSpacing.BORDER_ENABLE,
            },
          };
        }
        return entry;
      })
      : compacted.gridSettings;
    return { ...compacted, gridSettings };
  }
}

export default InstantDashboardGridSpacing;
