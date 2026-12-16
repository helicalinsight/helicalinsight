import { updateGridSettings } from "../../../redux/actions/dashboard-designer.actions";
import {
  DEFAULT_DASHBOARD_THEME,
  getDashboardModelThemeRef,
  listDashboardThemeGroups,
  listDashboardThemes,
  resolveDashboardTheme,
} from "../../hi-dashboard-designer/utils/dashboard-template-catalog";
import { applyDashboardThemeToDesigner } from "../../hi-dashboard-designer/utils/dashboard-template-apply";
import {
  applyDashboardThemeToReportModel,
  getDashboardThemeReportProperties,
} from "../hreport/hreport-theme";

/**
 * Dashboard bridge entry point for themes.
 *
 * THEME-ONLY PORT NOTE:
 * `ch-9745-dashboard-themes-final` let other modules import the designer theme
 * helpers directly. Dashboard theme work now goes through this bridge (the
 * catalog itself still lives in the dashboard module, which is where the theme
 * listing belongs).
 */
export class InstantDashboardTheme {
  /** Theme names available in the designer Theme dropdown. */
  static list() {
    return listDashboardThemes();
  }

  /** Grouped options (same headings as the hreport palette picker). */
  static groups() {
    return listDashboardThemeGroups();
  }

  static resolve(themeRef) {
    return resolveDashboardTheme(themeRef);
  }

  static getModelThemeRef(dashboardModel) {
    return getDashboardModelThemeRef(dashboardModel);
  }

  static getReportProperties(themeRef) {
    return getDashboardThemeReportProperties(themeRef);
  }

  /**
   * Theme an hreport report model through the hreport bridge. Instant BI uses
   * this instead of writing chartTheme into report properties itself.
   */
  static withReportModel(reportModel, themeRef) {
    return applyDashboardThemeToReportModel(reportModel, themeRef);
  }

  /**
   * Pure transform used by the designer reducer: applies the theme to the
   * dashboard settings and tile configs.
   */
  static applyOnDesigner({ gridSettings, gridItemsData, themeRef } = {}) {
    return applyDashboardThemeToDesigner({ gridSettings, gridItemsData, themeRef });
  }

  /**
   * Select a theme (or pass "" for None) through the normal designer action so
   * the reducer applies or resets it in one place.
   */
  static apply(dispatch, themeRef = "") {
    if (typeof dispatch !== "function") return;
    dispatch(
      updateGridSettings([
        {
          groupId: "theme",
          key: "appliedTheme",
          value: themeRef || DEFAULT_DASHBOARD_THEME,
        },
      ])
    );
  }

  static fallback() {
    return DEFAULT_DASHBOARD_THEME;
  }
}

export default InstantDashboardTheme;
