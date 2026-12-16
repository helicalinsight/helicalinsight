import { buildCssVariables, isDarkTheme } from "./themeTokens";
import { requiresThemeVariables } from "./presets";
import {
  DEFAULT_CHART_THEME,
  buildChartVariables,
  resolveChartPalette,
} from "./chartThemes";

/**
 * Runtime chart theme state (applied Chart Theme + System Theme context).
 *
 * Precedence (highest first), matching the existing chart pipeline:
 *   1. report palette / custom colors   -> chartTheme.colorPalette, 'custom-theme'
 *   2. dashboard theme                   -> writes into the same report palette
 *   3. active Chart Theme (this module)  -> G2 'default' theme colors + styles, and
 *      getAntChartTheme() returns its palette for reports without one (they
 *      then use 'custom-theme' like a report palette)
 *   4. library defaults                  -> Default Chart Theme with Light system
 *
 * Only charts WITHOUT a report palette use G2's 'default' theme, so changing
 * it can never recolor a report that has its own palette. The one exception
 * is explicit: with the application option "overrideReportPalettes" the
 * Data Theme palette also replaces report / dashboard palettes
 * (getReportPaletteOverride, used by getAntChartTheme).
 *
 * The Chart Theme only produces chart styling (palette, background, grid,
 * axes, labels, legend, tooltip). Its "automatic" colors take readable
 * values from a non-Light System Theme; nothing here changes any UI chrome.
 *
 * This module does not import G2 (keeps it out of the startup bundle); the
 * chart utilities call `syncG2DefaultTheme(G2)` with their G2 instance.
 */

const LIGHT_KEY = "light|default";

let state = {
  key: LIGHT_KEY,
  themed: false,
  systemThemed: false,
  dark: false,
  palette: null,
  styleSheet: null,
  vars: null,
  systemVars: null,
  chartThemeId: DEFAULT_CHART_THEME.id,
  overrideReportPalettes: false,
};

const listeners = new Set();

const compact = (obj) => {
  Object.keys(obj).forEach((key) => obj[key] === undefined && delete obj[key]);
  return obj;
};

function buildStyleSheet(vars) {
  const text = vars["--hi-chart-text"];
  const legend = vars["--hi-chart-legend-text"] || text;
  const axis = vars["--hi-chart-axis"];
  const grid = vars["--hi-chart-grid"];
  const background = vars["--hi-chart-background"];
  return compact({
    backgroundColor: background,
    axisLineBorderColor: axis,
    axisTickLineBorderColor: axis,
    axisSubTickLineBorderColor: axis,
    axisGridBorderColor: grid,
    axisLabelFillColor: text,
    axisTitleTextFillColor: text,
    axisDescriptionIconFillColor: text,
    legendTitleTextFillColor: legend,
    legendItemNameFillColor: legend,
    legendPageNavigatorTextFillColor: legend,
    legendPageNavigatorMarkerFillColor: legend,
    legendPageNavigatorMarkerInactiveFillColor: axis,
    sliderLabelTextFillColor: text,
    sliderRailFillColor: grid,
    sliderRailBorderColor: axis,
    cSliderTextFillColor: text,
    cSliderBackgroundFillColor: grid,
    annotationTextFillColor: text,
    annotationLineBorderColor: axis,
    labelFillColor: text,
    overflowLabelFillColor: text,
    labelLineBorderColor: axis,
    tooltipContainerFillColor: vars["--hi-chart-tooltip-bg"],
    tooltipTextFillColor: vars["--hi-chart-tooltip-text"],
    tooltipCrosshairsBorderColor: axis,
    pointBorderColor: background,
    hollowPointFillColor: background,
  });
}

/**
 * Called by applyTheme whenever the applied Chart Theme or System Theme
 * changes. `systemTheme` only provides automatic colors.
 */
export function setChartThemeState(chartTheme = DEFAULT_CHART_THEME, systemTheme = null, { overrideReportPalettes = false } = {}) {
  const systemThemed = requiresThemeVariables(systemTheme);
  const systemVars = systemThemed ? buildCssVariables(systemTheme) : null;
  const vars = buildChartVariables(chartTheme || DEFAULT_CHART_THEME, systemVars);
  const themed = Object.keys(vars).length > 0;
  const palette = resolveChartPalette(chartTheme);
  const styleSheet = themed ? buildStyleSheet(vars) : null;
  const next = {
    themed,
    systemThemed,
    dark: systemThemed && isDarkTheme(systemTheme),
    palette,
    styleSheet,
    vars: themed ? vars : null,
    systemVars,
    chartThemeId: chartTheme?.id || DEFAULT_CHART_THEME.id,
    overrideReportPalettes: Boolean(overrideReportPalettes && palette),
  };
  next.key =
    themed || palette ? JSON.stringify([styleSheet, palette, next.dark, systemThemed, next.overrideReportPalettes]) : LIGHT_KEY;
  if (next.key === state.key) {
    state = { ...state, chartThemeId: next.chartThemeId };
    return state;
  }
  state = next;
  listeners.forEach((fn) => {
    try {
      fn(state);
    } catch (e) {
      console.warn("error in chart theme listener", e);
    }
  });
  return state;
}

/** Short stable key for remounting charts when chart styling changes. */
export const getChartThemeKey = () => {
  if (state.key === LIGHT_KEY) return LIGHT_KEY;
  let hash = 0;
  for (let i = 0; i < state.key.length; i += 1) hash = (hash * 31 + state.key.charCodeAt(i)) | 0;
  return `themed-${hash}`;
};

export const subscribeChartTheme = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

/** Global palette for charts without a report palette, or null. */
export const getGlobalChartPalette = () => (state.palette ? [...state.palette] : null);

/**
 * The Data Theme palette when the application option to override report
 * palettes is on (and a non-default palette is selected), otherwise null.
 */
export const getReportPaletteOverride = () =>
  state.overrideReportPalettes && state.palette ? [...state.palette] : null;

/** G2 style sheet overrides for the active Chart Theme, or null. */
export const getChartStyleSheet = () => (state.styleSheet ? { ...state.styleSheet } : null);

/**
 * Resolved colors for text that chart libraries draw on canvas / SVG (S2
 * cells, Muze text, G2 statistics), where CSS variables do not work.
 * Each returns `fallback` (the existing hard-coded default) with the Light
 * System Theme and the Default Data Theme, so Light renders exactly as before.
 */

/** Body text of tables: S2 / grid tables, report tables drawn by libraries. */
export function getTableTextColor(fallback) {
  const v = state.systemVars;
  const chartVars = state.themed ? state.vars || {} : {};
  return (v && (v["--hi-table-text"] || v["--hi-text-primary"])) || chartVars["--hi-chart-text"] || fallback;
}

/** Text drawn on the chart background (value labels, statistics). */
export function getChartTextColor(fallback) {
  const chartVars = state.themed ? state.vars || {} : {};
  return chartVars["--hi-chart-text"] || fallback;
}

/**
 * G2 theme object for the active Chart Theme (style sheet, background,
 * palette), or null with the Light System Theme and the Default Data Theme.
 */
export function getG2ThemeOverrides() {
  if (!state.styleSheet && !state.palette) return null;
  const cfg = {};
  if (state.styleSheet) cfg.styleSheet = { ...state.styleSheet };
  if (state.styleSheet?.backgroundColor) cfg.background = state.styleSheet.backgroundColor;
  if (state.palette) {
    cfg.colors10 = state.palette.slice(0, 10);
    cfg.colors20 = state.palette;
    cfg.defaultColor = state.palette[0];
    cfg.styleSheet = {
      ...(cfg.styleSheet || {}),
      brandColor: state.palette[0],
      paletteQualitative10: state.palette.slice(0, 10),
      paletteQualitative20: state.palette,
    };
  }
  return cfg;
}

/**
 * For plots configured with an object `theme` ({ styleSheet: {...} }): G2
 * builds object themes from its built-in LIGHT style sheet (@antv/g2
 * createTheme), which would bring back dark axis / legend / label text and
 * the library palette on a dark surface. This puts the active Chart Theme
 * underneath the given theme; the plot's own settings still win.
 * Returns `theme` unchanged with Light + Default.
 */
export function withChartTheme(theme) {
  const base = getG2ThemeOverrides();
  if (!base || (theme != null && (typeof theme !== "object" || Array.isArray(theme)))) return theme;
  const own = theme || {};
  return { ...base, ...own, styleSheet: { ...(base.styleSheet || {}), ...(own.styleSheet || {}) } };
}

let originalDefaultTheme = null;
let appliedG2Key = LIGHT_KEY;

/**
 * Point G2's 'default' theme (used by every chart without `theme`) at the
 * Chart Theme's palette and styles. Restores G2's original default when the
 * Default Chart Theme is applied with the Light System Theme.
 */
export function syncG2DefaultTheme(G2) {
  if (!G2 || typeof G2.registerTheme !== "function" || typeof G2.getTheme !== "function") return;
  if (!originalDefaultTheme) originalDefaultTheme = G2.getTheme("default");
  if (appliedG2Key === state.key) return;
  appliedG2Key = state.key;
  const cfg = getG2ThemeOverrides();
  G2.registerTheme("default", cfg || originalDefaultTheme);
}

/**
 * S2 (pivot) theme config. Keeps the existing theme name. With a non-Light
 * System Theme the headers/cells follow its table tokens (S2 1.x has no dark
 * theme); a Chart Theme with an explicit background/label color styles the
 * data cells.
 */
export function getS2ThemeCfg(baseCfg = {}) {
  const chartVars = state.themed ? state.vars || {} : {};
  const v = state.systemVars;
  if (!v && !chartVars["--hi-chart-background"] && !chartVars["--hi-chart-text"]) return baseCfg;
  const dataBg = chartVars["--hi-chart-background"] || (v && v["--hi-table-bg"]);
  const dataText = getTableTextColor(undefined);
  const theme = { ...(baseCfg.theme || {}) };
  if (dataBg) theme.background = { color: dataBg };
  if (v) {
    const headerCell = {
      cell: {
        backgroundColor: v["--hi-table-header-bg"],
        horizontalBorderColor: v["--hi-table-border"],
        verticalBorderColor: v["--hi-table-border"],
      },
      text: { fill: v["--hi-table-header-text"] },
      bolderText: { fill: v["--hi-table-header-text"] },
      measureText: { fill: v["--hi-table-header-text"] },
      icon: { fill: v["--hi-text-secondary"] },
    };
    theme.cornerCell = headerCell;
    theme.rowCell = headerCell;
    theme.colCell = headerCell;
    theme.splitLine = {
      horizontalBorderColor: v["--hi-border-color"],
      verticalBorderColor: v["--hi-border-color"],
    };
    theme.scrollBar = {
      trackColor: v["--hi-bg-subtle"],
      thumbColor: v["--hi-border-strong"],
      thumbHoverColor: v["--hi-text-secondary"],
    };
  }
  theme.dataCell = compact({
    cell: compact({
      backgroundColor: dataBg,
      crossBackgroundColor: v ? v["--hi-bg-subtle"] : undefined,
      horizontalBorderColor: v ? v["--hi-table-border"] : undefined,
      verticalBorderColor: v ? v["--hi-table-border"] : undefined,
    }),
    text: dataText ? { fill: dataText } : undefined,
    bolderText: dataText ? { fill: dataText } : undefined,
    measureText: dataText ? { fill: dataText } : undefined,
  });
  return { ...baseCfg, theme };
}
