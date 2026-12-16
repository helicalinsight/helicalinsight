import { defaultColorPaletteSchemes } from "../components/hi-reports/hi-viz-area/ant-charts/constants";
import colorRoles from "./colorRoles";
import { DARK_THEME, HELICAL_INSIGHT_THEME_ID, HELICAL_INSIGHT_THEME_NAME } from "./presets";

const { mix, toCssColor } = colorRoles;

/**
 * Chart Theme model (independent of System Themes).
 *
 * A Chart Theme is plain JSON and only describes chart / data-visualization
 * styling:
 * {
 *   id, name, type: "chart", version, builtIn?,
 *   ownerOrganizationId?, createdAt?, updatedAt?,
 *   colors: {            // each optional; empty = "automatic"
 *     background, plotBackground, gridLine, axisLine,
 *     axisLabel, legendText, tooltipBg, tooltipText
 *   },
 *   palette: {
 *     source: "default" | "named" | "custom" | "gradient",
 *     name,              // for "named": one of the existing report palettes
 *     colors: [],        // for "custom"
 *     gradient: { from, to, steps }   // for "gradient"
 *   }
 * }
 *
 * "Automatic" colors follow the System Theme only to keep charts readable
 * (e.g. light axis labels on a dark surface). With the Light System Theme
 * and the built-in Default Chart Theme nothing is written, so charts render
 * with their library defaults exactly as before.
 */

export const CHART_THEME_TYPE = "chart";
export const CHART_THEME_VERSION = 1;
export const DEFAULT_CHART_THEME_ID = "default";

export const CHART_COLOR_TOKENS = [
  "background",
  "plotBackground",
  "gridLine",
  "axisLine",
  "axisLabel",
  "legendText",
  "tooltipBg",
  "tooltipText",
];

/** "plotBackground" -> "settings:THEME_CHART_TOKEN_PLOT_BACKGROUND" */
export const chartTokenLabelKey = (token) =>
  `settings:THEME_CHART_TOKEN_${String(token).replace(/([a-z])([A-Z])/g, "$1_$2").toUpperCase()}`;

export const PALETTE_SOURCES = ["default", "named", "custom", "gradient"];
export const MAX_PALETTE_COLORS = 20;
export const MIN_GRADIENT_STEPS = 2;
export const MAX_GRADIENT_STEPS = 20;

const DEFAULT_GRADIENT = Object.freeze({ from: "#bae7ff", to: "#0050b3", steps: 8 });

export const DEFAULT_CHART_THEME = Object.freeze({
  id: DEFAULT_CHART_THEME_ID,
  name: "Default",
  nameKey: "settings:THEME_CHART_DEFAULT",
  type: CHART_THEME_TYPE,
  version: CHART_THEME_VERSION,
  builtIn: true,
  colors: Object.freeze({}),
  palette: Object.freeze({ source: "default", name: null, colors: [], gradient: { ...DEFAULT_GRADIENT } }),
});

/**
 * Data Theme of the Dark System Theme: the same series colors (all readable on
 * dark) with the chart colors "automatic" gives on Dark, written out so that it
 * can also be chosen without it.
 */
export const DARK_CHART_THEME = Object.freeze({
  ...DEFAULT_CHART_THEME,
  id: "dark",
  name: "Dark",
  nameKey: "settings:THEME_DARK",
  colors: Object.freeze({
    background: DARK_THEME.colors.cardBg,
    gridLine: DARK_THEME.colors.mutedBg,
    axisLine: DARK_THEME.colors.borderStrong,
    axisLabel: DARK_THEME.colors.textSecondary,
    legendText: DARK_THEME.colors.textSecondary,
    tooltipBg: DARK_THEME.colors.popoverBg,
    tooltipText: DARK_THEME.colors.textPrimary,
  }),
});

/**
 * The original data visualization look: the colors charts have always used
 * (antdChartCategoryColors / the chart libraries' own defaults), in their
 * order. Like Default it overrides nothing, so it cannot differ from them.
 */
export const HELICAL_INSIGHT_CHART_THEME = Object.freeze({
  ...DEFAULT_CHART_THEME,
  id: HELICAL_INSIGHT_THEME_ID,
  name: HELICAL_INSIGHT_THEME_NAME,
  nameKey: undefined,
});

/** Stable id of the built-in Data Theme for an existing report palette. */
export const REPORT_PALETTE_THEME_PREFIX = "palette-";
export const reportPaletteThemeId = (name) =>
  `${REPORT_PALETTE_THEME_PREFIX}${String(name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "")}`;

/**
 * One built-in Data Theme per existing HReports palette
 * (defaultColorPaletteSchemes, the registry the report palette picker uses).
 * They only reference the palette by name; the colors stay in the registry.
 */
export const REPORT_PALETTE_THEMES = Object.entries(defaultColorPaletteSchemes).flatMap(([group, palettes]) =>
  Object.keys(palettes).map((name) =>
    Object.freeze({
      id: reportPaletteThemeId(name),
      name,
      type: CHART_THEME_TYPE,
      version: CHART_THEME_VERSION,
      builtIn: true,
      reportPalette: true,
      paletteGroup: group,
      colors: Object.freeze({}),
      palette: Object.freeze({ source: "named", name, colors: [], gradient: { ...DEFAULT_GRADIENT } }),
    })
  )
);

export const BUILT_IN_CHART_THEMES = [DEFAULT_CHART_THEME, DARK_CHART_THEME, HELICAL_INSIGHT_CHART_THEME, ...REPORT_PALETTE_THEMES];

export const isBuiltInChartThemeId = (id) => BUILT_IN_CHART_THEMES.some((theme) => theme.id === id);

/** Existing report palettes, grouped like the report palette picker. */
export const listPaletteGroups = () =>
  Object.entries(defaultColorPaletteSchemes).map(([group, palettes]) => ({
    group,
    palettes: Object.entries(palettes).map(([name, colors]) => ({ name, colors })),
  }));

export function findNamedPalette(name) {
  if (!name) return null;
  for (const group of Object.values(defaultColorPaletteSchemes)) {
    if (Array.isArray(group?.[name]) && group[name].length) return [...group[name]];
  }
  return null;
}

/** Evenly spaced colors between two colors (inclusive). */
export function buildGradientColors({ from, to, steps } = {}) {
  const start = toCssColor(from);
  const end = toCssColor(to);
  const count = Math.min(MAX_GRADIENT_STEPS, Math.max(MIN_GRADIENT_STEPS, Math.round(Number(steps) || 0)));
  if (!start || !end) return null;
  return Array.from({ length: count }, (_, index) => mix(end, start, index / (count - 1)));
}

/**
 * Colors of a Chart Theme's palette, or null when the palette is "default"
 * (charts then keep their library / existing default colors).
 */
export function resolveChartPalette(chartTheme) {
  const palette = chartTheme?.palette || {};
  switch (palette.source) {
    case "named":
      return findNamedPalette(palette.name);
    case "custom":
      return Array.isArray(palette.colors) && palette.colors.length ? [...palette.colors] : null;
    case "gradient":
      return buildGradientColors(palette.gradient);
    default:
      return null;
  }
}

/**
 * Chart CSS variables for a Chart Theme. `systemVars` are the System
 * Theme's variables when a non-Light System Theme is applied (used for the
 * "automatic" colors), otherwise null. Only defined values are returned.
 */
export function buildChartVariables(chartTheme, systemVars = null) {
  const c = chartTheme?.colors || {};
  const auto = systemVars
    ? {
        background: systemVars["--hi-card-bg"] || systemVars["--hi-bg-surface"],
        gridLine: systemVars["--hi-bg-muted"],
        axisLine: systemVars["--hi-border-strong"],
        axisLabel: systemVars["--hi-text-secondary"],
        legendText: systemVars["--hi-text-secondary"],
        tooltipBg: systemVars["--hi-popover-bg"],
        tooltipText: systemVars["--hi-text-primary"],
      }
    : {};
  const value = (token, fallback) => toCssColor(c[token]) || fallback || undefined;
  const background = value("background", auto.background);
  const vars = {
    "--hi-chart-background": background,
    "--hi-chart-plot-bg": value("plotBackground", background),
    "--hi-chart-grid": value("gridLine", auto.gridLine),
    "--hi-chart-axis": value("axisLine", auto.axisLine),
    "--hi-chart-text": value("axisLabel", auto.axisLabel),
    "--hi-chart-legend-text": value("legendText", value("axisLabel", auto.legendText)),
    "--hi-chart-tooltip-bg": value("tooltipBg", auto.tooltipBg),
    "--hi-chart-tooltip-text": value("tooltipText", auto.tooltipText),
  };
  Object.keys(vars).forEach((key) => vars[key] === undefined && delete vars[key]);
  return vars;
}

/**
 * Values used for the chart CSS rules (Muze etc.) when a Chart Theme sets
 * only some colors on the Light System Theme: the current light defaults,
 * so the unset parts look as before. G2 does not use these (it keeps its own
 * defaults for anything the Chart Theme leaves automatic).
 */
export const LIGHT_CHART_CSS_FALLBACKS = Object.freeze({
  "--hi-chart-background": "#ffffff",
  "--hi-chart-plot-bg": "#ffffff",
  "--hi-chart-grid": "#f0f0f0",
  "--hi-chart-axis": "#bfbfbf",
  "--hi-chart-text": "#595959",
  "--hi-chart-legend-text": "#595959",
  "--hi-chart-tooltip-bg": "#ffffff",
  "--hi-chart-tooltip-text": "#262626",
});

const sanitizeColorList = (list) =>
  (Array.isArray(list) ? list : []).map((color) => toCssColor(color)).filter(Boolean).slice(0, MAX_PALETTE_COLORS);

const isoOrNull = (value) => (typeof value === "string" && !Number.isNaN(Date.parse(value)) ? value : null);

/**
 * Validate one Chart Theme. Returns { theme, errors }; `theme` keeps only
 * known keys with valid values ("automatic" for invalid colors).
 */
export function validateChartTheme(input, { requireName = true, generateId } = {}) {
  const errors = [];
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { theme: null, errors: ["Chart theme must be an object."] };
  }
  const name = String(input.name || "").trim().slice(0, 60);
  if (requireName && !name) errors.push("Theme name is required.");

  const rawColors = input.colors && typeof input.colors === "object" && !Array.isArray(input.colors) ? input.colors : {};
  const colors = {};
  CHART_COLOR_TOKENS.forEach((token) => {
    const raw = rawColors[token];
    if (raw == null || raw === "") return;
    const css = toCssColor(raw);
    if (css) colors[token] = css;
    else errors.push(`Invalid color for "${token}": ${String(raw).slice(0, 40)}`);
  });

  const rawPalette = input.palette && typeof input.palette === "object" ? input.palette : {};
  let source = PALETTE_SOURCES.includes(rawPalette.source) ? rawPalette.source : "default";
  if (rawPalette.source && !PALETTE_SOURCES.includes(rawPalette.source)) {
    errors.push(`Unknown palette source "${String(rawPalette.source).slice(0, 20)}".`);
  }
  const paletteColors = sanitizeColorList(rawPalette.colors);
  if (Array.isArray(rawPalette.colors) && paletteColors.length !== Math.min(rawPalette.colors.length, MAX_PALETTE_COLORS)) {
    errors.push("palette.colors contains invalid colors.");
  }
  const rawGradient = rawPalette.gradient && typeof rawPalette.gradient === "object" ? rawPalette.gradient : {};
  const gradient = {
    from: toCssColor(rawGradient.from) || DEFAULT_GRADIENT.from,
    to: toCssColor(rawGradient.to) || DEFAULT_GRADIENT.to,
    steps: Math.min(MAX_GRADIENT_STEPS, Math.max(MIN_GRADIENT_STEPS, Math.round(Number(rawGradient.steps) || DEFAULT_GRADIENT.steps))),
  };
  if (source === "gradient" && ((rawGradient.from && !toCssColor(rawGradient.from)) || (rawGradient.to && !toCssColor(rawGradient.to)))) {
    errors.push("palette.gradient contains invalid colors.");
  }
  const paletteName = typeof rawPalette.name === "string" ? rawPalette.name.trim().slice(0, 80) : null;
  if (source === "named" && !findNamedPalette(paletteName)) {
    errors.push(`Unknown palette "${String(paletteName || "").slice(0, 40)}".`);
    source = "default";
  }
  if (source === "custom" && !paletteColors.length) {
    errors.push("A custom palette needs at least one color.");
    source = "default";
  }

  const id =
    typeof input.id === "string" && input.id
      ? input.id.slice(0, 80)
      : generateId
      ? generateId()
      : `chart-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

  return {
    theme: {
      id,
      name: name || "Untitled chart theme",
      type: CHART_THEME_TYPE,
      version: CHART_THEME_VERSION,
      ownerOrganizationId: typeof input.ownerOrganizationId === "string" && input.ownerOrganizationId ? input.ownerOrganizationId : null,
      createdAt: isoOrNull(input.createdAt),
      updatedAt: isoOrNull(input.updatedAt),
      colors,
      palette: { source, name: source === "named" ? paletteName : null, colors: paletteColors, gradient },
    },
    errors,
  };
}
