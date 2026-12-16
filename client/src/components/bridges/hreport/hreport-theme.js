import { updateDashboardThemeColors } from "../../../redux/actions/hreport.actions";
import { resolveDashboardTheme } from "../../hi-dashboard-designer/utils/dashboard-template-catalog";

/**
 * HReport side of the dashboard theme.
 *
 * THEME-ONLY PORT NOTE:
 * In `ch-9745-dashboard-themes-final` the dashboard designer imported the
 * hreport action and pushed theme colors straight into the hreport module.
 * The dashboard must only talk to hreport through its bridge, so the mapping
 * from a dashboard theme to hreport properties now lives here. Live recolors
 * go through `applyDashboardThemeToReports`; report models are themed with
 * `applyDashboardThemeToReportModel` when a tile is built.
 */

const isObject = (value) =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);

// Filter chrome keys owned by the dashboard theme. Everything else on
// `properties.filter` (font sizes, etc.) must survive a theme change.
const THEME_FILTER_KEYS = [
  "filterHeaderBGColor",
  "filterHeaderTitleColor",
  "filterBGColor",
  "filterListItemColor",
];

// Report filter colors use 0-1 alpha, while the dashboard theme stores 0-100.
const normalizeColor = (color) => {
  if (!isObject(color)) return undefined;
  return {
    r: Number(color.r) || 0,
    g: Number(color.g) || 0,
    b: Number(color.b) || 0,
    a: color.a > 1 ? color.a / 100 : color.a,
  };
};

// Filter list rows sit on the filter background, not on the header. Reuse the
// header text colour here and white rows become invisible on a white panel.
const readableFilterTextColor = (background) => {
  if (!background) {
    return { r: 55, g: 55, b: 55, a: 1 };
  }
  const luminance =
    (0.299 * background.r + 0.587 * background.g + 0.114 * background.b) / 255;
  return luminance > 0.6
    ? { r: 55, g: 55, b: 55, a: 1 }
    : { r: 255, g: 255, b: 255, a: 1 };
};

/**
 * Theme values that live on an hreport report (chart palette + filter chrome).
 *
 * The dashboard theme name doubles as an hreport palette name, so the chart
 * picks the exact palette from the hreport color-palette list.
 */
export const getDashboardThemeReportProperties = (themeRef) => {
  const theme = resolveDashboardTheme(themeRef);
  if (!theme) return null;
  const paletteName = theme.palette || theme.name || "";
  const properties = {};
  if (paletteName) {
    properties.chartTheme = { colorPalette: [paletteName] };
  }
  const filter = {};
  const headerBackground = normalizeColor(theme.header?.backgroundColor);
  const headerText = normalizeColor(theme.header?.customColor);
  const filterBackground = normalizeColor(theme.background?.backgroundColor);
  if (headerBackground) filter.filterHeaderBGColor = headerBackground;
  if (headerText) filter.filterHeaderTitleColor = headerText;
  if (filterBackground) filter.filterBGColor = filterBackground;
  filter.filterListItemColor = readableFilterTextColor(filterBackground);
  if (Object.keys(filter).length) properties.filter = filter;
  return properties;
};

/**
 * Merge dashboard theme properties into an hreport report's `properties`.
 *
 * Keeps existing font/filter settings and only overrides the themed keys. The
 * Instant BI report converter uses this so theme writes stay in the bridge.
 */
export const mergeReportThemeProperties = (reportProperties = {}, themeProperties = {}) => {
  const base = isObject(reportProperties) ? reportProperties : {};
  const incoming = isObject(themeProperties) ? themeProperties : {};
  const next = { ...base, ...incoming };
  if (incoming.chartTheme) {
    next.chartTheme = { ...(base.chartTheme || {}), ...incoming.chartTheme };
  }
  if (incoming.filter) {
    next.filter = { ...(base.filter || {}), ...incoming.filter };
  }
  return next;
};

/**
 * Write the theme onto an hreport report model (`viz_model.properties`).
 *
 * Used by Instant BI when it assembles or converts a dashboard tile, so the
 * report is born with the dashboard palette instead of the theme being patched
 * into hreport internals later.
 */
export const applyDashboardThemeToReportModel = (reportModel, themeRef) => {
  if (
    !isObject(reportModel) ||
    !isObject(reportModel.viz_model) ||
    !isObject(reportModel.viz_model.properties)
  ) {
    return reportModel;
  }
  const theme = resolveDashboardTheme(themeRef);
  const reportTheme = getDashboardThemeReportProperties(themeRef) || {};
  const paletteName = theme?.palette || theme?.name || "";
  if (!paletteName && !theme?.chartColor) return reportModel;

  const properties = { ...reportModel.viz_model.properties };
  if (theme.chartColor) {
    properties.color = theme.chartColor;
  }
  if (reportTheme.chartTheme) {
    properties.chartTheme = {
      ...(properties.chartTheme || {}),
      ...reportTheme.chartTheme,
    };
  }
  if (reportTheme.filter) {
    properties.filter = {
      ...(properties.filter || {}),
      ...reportTheme.filter,
    };
  }
  return {
    ...reportModel,
    viz_model: { ...reportModel.viz_model, properties },
  };
};

// Remove the palette/filter colors that a dashboard theme wrote onto a report
// model. Used when the dashboard selects the "None" theme.
export const clearDashboardThemeFromReportModel = (reportModel) => {
  if (
    !isObject(reportModel) ||
    !isObject(reportModel.viz_model) ||
    !isObject(reportModel.viz_model.properties)
  ) {
    return reportModel;
  }
  const properties = { ...reportModel.viz_model.properties };
  if (isObject(properties.chartTheme)) {
    const chartTheme = { ...properties.chartTheme };
    delete chartTheme.colorPalette;
    properties.chartTheme = chartTheme;
  }
  if (isObject(properties.filter)) {
    const filter = { ...properties.filter };
    THEME_FILTER_KEYS.forEach((key) => delete filter[key]);
    properties.filter = filter;
  }
  return {
    ...reportModel,
    viz_model: { ...reportModel.viz_model, properties },
  };
};

/**
 * Clear the dashboard theme from every report that is already in state.
 *
 * The dashboard "None" option dispatches this through the bridge so charts and
 * filter chrome return to the report defaults.
 */
export const clearDashboardThemeFromReports = ({ dispatch } = {}) => {
  if (typeof dispatch !== "function") return;
  dispatch(updateDashboardThemeColors({ clear: true }));
};

/**
 * "None" clears dashboard-applied colors only when the dashboard actually had
 * a theme. Adding or loading a report while the dashboard is already unthemed
 * must leave the report's own palette untouched.
 */
export const shouldClearDashboardThemeColors = ({
  previousTheme,
  nextTheme,
} = {}) => Boolean(previousTheme) && !nextTheme;

/**
 * Recolor every hreport report that is already in state.
 *
 * Called by the dashboard designer after the applied theme changes or a tile
 * report finishes loading, so charts recolor immediately without waiting for
 * the tile report to be rebuilt. The reducer keeps the merge logic; the
 * dashboard never imports the hreport action directly.
 */
export const applyDashboardThemeToReports = ({ dispatch, themeRef } = {}) => {
  if (typeof dispatch !== "function" || !themeRef) return null;
  const properties = getDashboardThemeReportProperties(themeRef);
  if (!properties) return null;
  dispatch(updateDashboardThemeColors({ properties }));
  return properties;
};
