import colorRoles from "./colorRoles";
import {
  COLOR_TOKENS,
  DEFAULT_BORDER_RADIUS,
  DEFAULT_DENSITY,
  DEFAULT_FONT_FAMILY,
  DEFAULT_FONT_SIZE,
  isValidDensity,
} from "./themeTokens";
import { DARK_THEME, LIGHT_THEME, SYSTEM_THEME_TYPE, THEME_DEFINITION_VERSION, isBuiltInThemeId } from "./presets";
import { CHART_THEME_TYPE, findNamedPalette, isBuiltInChartThemeId, validateChartTheme } from "./chartThemes";
import { slugifyThemeName } from "./themeRouting";

const { toCssColor } = colorRoles;

/**
 * Theme validation and JSON import / export.
 *
 * Every function here works on plain JSON only (no DOM, React or chart
 * library objects), so the same code can validate data coming from a future
 * backend API.
 */

/** Version of the export file format ("helical-insight-theme"). */
export const THEME_SCHEMA_VERSION = 2;
export const THEME_EXPORT_KIND = "helical-insight-theme";
export const MAX_IMPORTED_THEMES = 50;

const MAX_NAME_LENGTH = 60;
const MAX_FONT_FAMILY_LENGTH = 200;

export const generateThemeId = (prefix = "custom") =>
  `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

const clampNumber = (value, min, max, fallback) => {
  const n = Number(value);
  if (value === null || value === undefined || value === "" || !Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
};

const sanitizeFontFamily = (value) => {
  const text = String(value || "").trim();
  // Only characters that can appear in a font-family list; no url()/expressions.
  if (!text || text.length > MAX_FONT_FAMILY_LENGTH || !/^[\w\s,'"-]+$/.test(text)) {
    return DEFAULT_FONT_FAMILY;
  }
  return text;
};

const isoOrNull = (value) => (typeof value === "string" && !Number.isNaN(Date.parse(value)) ? value : null);

/**
 * Validate one System Theme. Returns { theme, errors }:
 * - errors: human-readable problems (empty when valid)
 * - theme: a normalized copy with only known keys and valid colors; missing
 *   colors are filled from the Light or Dark preset matching `base`.
 * Chart settings found on old (v1) themes are ignored here; see
 * `chartThemeFromLegacy`.
 */
export function validateTheme(input, { requireName = true } = {}) {
  const errors = [];
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { theme: null, errors: ["Theme must be an object."] };
  }
  const base = input.base === "dark" ? "dark" : "light";
  if (input.base != null && input.base !== "light" && input.base !== "dark") {
    errors.push(`Unknown base "${input.base}" (expected "light" or "dark").`);
  }
  const name = String(input.name || "").trim().slice(0, MAX_NAME_LENGTH);
  if (requireName && !name) errors.push("Theme name is required.");

  const seed = base === "dark" ? DARK_THEME.colors : LIGHT_THEME.colors;
  const rawColors = input.colors && typeof input.colors === "object" ? input.colors : {};
  if (input.colors != null && (typeof input.colors !== "object" || Array.isArray(input.colors))) {
    errors.push("colors must be an object.");
  }
  const colors = {};
  COLOR_TOKENS.forEach((token) => {
    if (rawColors[token] == null || rawColors[token] === "") {
      colors[token] = seed[token];
      return;
    }
    const css = toCssColor(rawColors[token]);
    if (!css) {
      errors.push(`Invalid color for "${token}": ${String(rawColors[token]).slice(0, 40)}`);
      colors[token] = seed[token];
    } else {
      colors[token] = css;
    }
  });

  // Themes saved before the tertiary token existed keep their primary as accent.
  if (rawColors.tertiary == null || rawColors.tertiary === "") colors.tertiary = colors.primary;

  const rawAppearance = input.appearance && typeof input.appearance === "object" ? input.appearance : {};
  const appearance = {
    fontFamily: sanitizeFontFamily(rawAppearance.fontFamily),
    fontSize: clampNumber(rawAppearance.fontSize, 12, 18, DEFAULT_FONT_SIZE),
    borderRadius: clampNumber(rawAppearance.borderRadius, 0, 16, DEFAULT_BORDER_RADIUS),
    density: isValidDensity(rawAppearance.density) ? rawAppearance.density : DEFAULT_DENSITY,
  };
  if (rawAppearance.fontFamily && appearance.fontFamily !== String(rawAppearance.fontFamily).trim()) {
    errors.push("fontFamily contains unsupported characters.");
  }
  if (rawAppearance.density != null && !isValidDensity(rawAppearance.density)) {
    errors.push("density must be compact, default or comfortable.");
  }

  const theme = {
    id: typeof input.id === "string" && input.id ? input.id.slice(0, 80) : generateThemeId(),
    name: name || "Untitled theme",
    type: SYSTEM_THEME_TYPE,
    version: THEME_DEFINITION_VERSION,
    base,
    ownerOrganizationId:
      typeof input.ownerOrganizationId === "string" && input.ownerOrganizationId ? input.ownerOrganizationId : null,
    createdAt: isoOrNull(input.createdAt),
    updatedAt: isoOrNull(input.updatedAt),
    colors,
    appearance,
  };
  // HReports palette the brand colors started from; dropped when unknown.
  if (typeof input.paletteId === "string" && findNamedPalette(input.paletteId)) theme.paletteId = input.paletteId;
  // URL-friendly slug derived from the theme name (uniqueness enforced in themeConfig).
  if (typeof input.slug === "string" && input.slug.trim()) theme.slug = slugifyThemeName(input.slug);
  // Data Theme used while Data follows Branding; set when the theme is saved.
  if (typeof input.dataThemeId === "string" && input.dataThemeId) theme.dataThemeId = input.dataThemeId.slice(0, 90);
  // Set on a theme one user created for themselves (see getAvailableThemes).
  if (typeof input.ownerUserId === "string" && input.ownerUserId) theme.ownerUserId = input.ownerUserId;
  return { theme, errors };
}

/**
 * v1 themes carried a chart palette (`chart: { palette, customColors }`).
 * Returns the equivalent Chart Theme, or null when it used the default.
 */
export function chartThemeFromLegacy(legacyTheme) {
  const chart = legacyTheme?.chart;
  if (!chart || typeof chart !== "object" || !chart.palette || chart.palette === "default") return null;
  const palette =
    chart.palette === "custom"
      ? { source: "custom", colors: chart.customColors }
      : { source: "named", name: chart.palette };
  const { theme, errors } = validateChartTheme(
    { name: legacyTheme.name ? `${legacyTheme.name}` : "Chart theme", palette },
    { requireName: false, generateId: () => generateThemeId("chart") }
  );
  return theme && !errors.length && theme.palette.source !== "default" ? theme : null;
}

/** Copy a System or Chart Theme as a new, editable custom theme. */
export function duplicateTheme(theme, name) {
  const nextName = name || `${theme?.name || "Theme"} copy`;
  if (theme?.type === CHART_THEME_TYPE) {
    const { theme: copy } = validateChartTheme({ ...theme, name: nextName }, { requireName: false });
    return { ...copy, id: generateThemeId("chart"), ownerOrganizationId: null, createdAt: null, updatedAt: null };
  }
  const { theme: copy } = validateTheme({ ...theme, slug: undefined, ownerUserId: null, dataThemeId: null, name: nextName }, { requireName: false });
  return { ...copy, id: generateThemeId(), ownerOrganizationId: null, createdAt: null, updatedAt: null };
}

const exportable = ({ builtIn, nameKey, ...rest }) => rest;

/**
 * Serialize themes for download. Accepts { systemThemes, chartThemes } or,
 * for backward compatibility, an array of System Themes.
 */
export function exportThemes(input = {}) {
  const { systemThemes = [], chartThemes = [] } = Array.isArray(input) ? { systemThemes: input } : input;
  return JSON.stringify(
    {
      kind: THEME_EXPORT_KIND,
      version: THEME_SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      systemThemes: systemThemes.map(exportable),
      chartThemes: chartThemes.map(exportable),
    },
    null,
    2
  );
}

/**
 * Parse an exported file (v2 or v1) or a single theme object. Built-in ids
 * are never overwritten: such entries get a fresh id. Owner metadata is
 * cleared (the importing organization becomes the owner).
 * Returns { systemThemes, chartThemes, errors }.
 */
export function importThemes(text) {
  let data;
  try {
    data = typeof text === "string" ? JSON.parse(text) : text;
  } catch (e) {
    return { systemThemes: [], chartThemes: [], errors: ["File is not valid JSON."] };
  }
  if (!data || typeof data !== "object") {
    return { systemThemes: [], chartThemes: [], errors: ["No themes found in the file."] };
  }
  if (data.version != null && Number(data.version) > THEME_SCHEMA_VERSION) {
    return { systemThemes: [], chartThemes: [], errors: [`Unsupported theme file version ${data.version}.`] };
  }

  let systemEntries = [];
  let chartEntries = [];
  let legacy = false;
  if (Array.isArray(data.systemThemes) || Array.isArray(data.chartThemes)) {
    systemEntries = Array.isArray(data.systemThemes) ? data.systemThemes : [];
    chartEntries = Array.isArray(data.chartThemes) ? data.chartThemes : [];
  } else if (Array.isArray(data.themes)) {
    systemEntries = data.themes;
    legacy = true;
  } else if (data.type === CHART_THEME_TYPE) {
    chartEntries = [data];
  } else if (data.colors) {
    systemEntries = [data];
    legacy = !data.type;
  } else {
    return { systemThemes: [], chartThemes: [], errors: ["No themes found in the file."] };
  }

  const errors = [];
  const systemThemes = [];
  const chartThemes = [];
  const clean = ({ ownerUserId, ...theme }) => ({ ...theme, ownerOrganizationId: null });

  systemEntries.slice(0, MAX_IMPORTED_THEMES).forEach((entry, index) => {
    const { theme, errors: entryErrors } = validateTheme(entry);
    if (!theme || entryErrors.length) {
      errors.push(...entryErrors.map((e) => `System theme ${index + 1}: ${e}`));
      return;
    }
    systemThemes.push(clean(isBuiltInThemeId(theme.id) ? { ...theme, id: generateThemeId() } : theme));
    if (legacy) {
      const chartTheme = chartThemeFromLegacy(entry);
      if (chartTheme) chartThemes.push(clean(chartTheme));
    }
  });
  chartEntries.slice(0, MAX_IMPORTED_THEMES).forEach((entry, index) => {
    const { theme, errors: entryErrors } = validateChartTheme(entry, { generateId: () => generateThemeId("chart") });
    if (!theme || entryErrors.length) {
      errors.push(...entryErrors.map((e) => `Chart theme ${index + 1}: ${e}`));
      return;
    }
    chartThemes.push(clean(isBuiltInChartThemeId(theme.id) ? { ...theme, id: generateThemeId("chart") } : theme));
  });
  return { systemThemes, chartThemes, errors };
}
