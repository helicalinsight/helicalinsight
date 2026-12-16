import { ConfigProvider } from "antd";
import { buildCssVariables, isDarkTheme, DEFAULT_DENSITY } from "./themeTokens";
import { LIGHT_THEME, requiresThemeVariables } from "./presets";
import { DEFAULT_CHART_THEME, LIGHT_CHART_CSS_FALLBACKS, buildChartVariables } from "./chartThemes";
import { setChartThemeState } from "./chartTheme";

/**
 * Runtime theme application (the only place that writes theme state to the
 * page). System and Chart Themes are applied independently:
 *
 * System Theme
 * - Light: removes every --hi-* UI variable and the `hi-themed` class, and
 *   drops antd's dynamic primary-color style, so the app renders exactly as
 *   the static stylesheets describe.
 * - Dark / custom: writes the --hi-* variables on <html> (antd portals such
 *   as modals, dropdowns and tooltips rendered into <body> inherit them),
 *   adds `html.hi-themed` (activates src/theme/styles/theme.scss) and sets
 *   antd's primary/status colors through the antd 4 `ConfigProvider.config`.
 *
 * Chart Theme
 * - writes only --hi-chart-* variables and `html.hi-chart-themed` (chart
 *   chrome rules in theme.scss) and updates the G2/S2 state in chartTheme.js.
 *   It never adds `hi-themed`, so it cannot restyle navbar, forms, tables...
 *
 * Nothing here touches `dir`, `lang`, `hi-rtl`/`hi-ltr` or the i18n state.
 */

export const THEMED_CLASS = "hi-themed";
export const DARK_CLASS = "hi-theme-dark";
export const CHART_THEMED_CLASS = "hi-chart-themed";
export const DENSITY_CLASS_PREFIX = "hi-density-";

let enabled = true;
let appliedVarNames = [];

/** Embedded mode (window.embed) disables theming so the host page is untouched. */
export const setThemingEnabled = (value) => {
  enabled = Boolean(value);
};
export const isThemingEnabled = () => enabled;

const getRoot = () =>
  typeof document !== "undefined" && document.documentElement ? document.documentElement : null;

function removeAntdDynamicTheme() {
  if (typeof document === "undefined") return;
  document
    .querySelectorAll('style[rc-util-key$="-dynamic-theme"]')
    .forEach((node) => node.parentNode && node.parentNode.removeChild(node));
}

function applyAntdColors(theme) {
  const c = theme.colors || {};
  try {
    ConfigProvider.config({
      theme: {
        primaryColor: c.primary,
        successColor: c.success,
        warningColor: c.warning,
        errorColor: c.error,
        infoColor: c.info || c.primary,
      },
    });
  } catch (e) {
    // Headless/test environments without CSS support.
  }
}

function clearDensityClasses(root) {
  Array.from(root.classList)
    .filter((name) => name.startsWith(DENSITY_CLASS_PREFIX))
    .forEach((name) => root.classList.remove(name));
}

/**
 * Apply a System Theme and a Chart Theme. Safe to call repeatedly; the
 * previously written variables are replaced.
 */
export function applyThemes({ systemTheme, chartTheme, overrideReportPalettes = false } = {}) {
  const system = systemTheme || LIGHT_THEME;
  const chart = chartTheme || DEFAULT_CHART_THEME;
  const root = getRoot();
  setChartThemeState(enabled ? chart : DEFAULT_CHART_THEME, enabled ? system : LIGHT_THEME, {
    overrideReportPalettes: enabled && overrideReportPalettes,
  });
  if (!root || !enabled) return { systemTheme: system, chartTheme: chart };

  appliedVarNames.forEach((name) => root.style.removeProperty(name));
  appliedVarNames = [];
  const setVar = (name, value) => {
    if (value == null || value === "") return;
    root.style.setProperty(name, String(value));
    appliedVarNames.push(name);
  };

  const systemThemed = requiresThemeVariables(system);
  const systemVars = systemThemed ? buildCssVariables(system) : null;

  if (systemThemed) {
    Object.entries(systemVars).forEach(([name, value]) => setVar(name, value));
    const dark = isDarkTheme(system);
    root.classList.add(THEMED_CLASS);
    root.classList.toggle(DARK_CLASS, dark);
    root.setAttribute("data-hi-theme", system.id);
    root.style.setProperty("color-scheme", dark ? "dark" : "light");
    clearDensityClasses(root);
    const density = system.appearance?.density;
    if (density && density !== DEFAULT_DENSITY) root.classList.add(`${DENSITY_CLASS_PREFIX}${density}`);
    applyAntdColors(system);
  } else {
    root.classList.remove(THEMED_CLASS, DARK_CLASS);
    clearDensityClasses(root);
    root.removeAttribute("data-hi-theme");
    root.style.removeProperty("color-scheme");
    removeAntdDynamicTheme();
  }

  const chartVars = buildChartVariables(chart, systemVars);
  const chartThemed = Object.keys(chartVars).length > 0;
  if (chartThemed) {
    Object.entries({ ...LIGHT_CHART_CSS_FALLBACKS, ...chartVars }).forEach(([name, value]) => setVar(name, value));
  }
  root.classList.toggle(CHART_THEMED_CLASS, chartThemed);
  if (chartThemed) root.setAttribute("data-hi-chart-theme", chart.id);
  else root.removeAttribute("data-hi-chart-theme");

  return { systemTheme: system, chartTheme: chart };
}

/** System Theme only, with the Default Chart Theme (kept for existing callers). */
export function applyTheme(theme, chartTheme = DEFAULT_CHART_THEME) {
  return applyThemes({ systemTheme: theme, chartTheme }).systemTheme;
}
