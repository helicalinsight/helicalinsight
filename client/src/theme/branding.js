import colorRoles from "./colorRoles";
import { antdChartCategoryColors } from "../components/hi-reports/hi-viz-area/ant-charts/constants";
import {
  CHART_THEME_TYPE,
  CHART_THEME_VERSION,
  DARK_CHART_THEME,
  DEFAULT_CHART_THEME,
  HELICAL_INSIGHT_CHART_THEME,
  MAX_PALETTE_COLORS,
  findNamedPalette,
} from "./chartThemes";
import {
  DARK_THEME,
  DARK_THEME_ID,
  HELICAL_INSIGHT_THEME_ID,
  LIGHT_THEME,
  LIGHT_THEME_ID,
  SYSTEM_THEME_TYPE,
} from "./presets";
import { isDarkColor } from "./themeTokens";

const { contrastRatio, mix, parseColor, toHex } = colorRoles;

/**
 * Brand colors of custom System Themes (Admin -> Appearance -> Branding).
 *
 * A custom theme is edited through three brand colors (primary, secondary,
 * tertiary) and a surface color on top of the Light or Dark preset; the
 * remaining tokens and the theme's Data Theme follow.
 * Palettes come from the HReports registry (findNamedPalette); a theme only
 * remembers the name of the palette it started from (`paletteId`).
 * Pure functions: no storage, React or DOM.
 */

export const BRAND_COLOR_TOKENS = ["primary", "secondary", "tertiary"];

const TEXT_CONTRAST = 4.5;
const UI_CONTRAST = 3;

const presetFor = (base) => (base === "dark" ? DARK_THEME : LIGHT_THEME);

/** The same hue, moved towards black/white until it stands out on `background` (by default as text). */
function readableOn(color, background, contrast = TEXT_CONTRAST) {
  const target = isDarkColor(background) ? "#ffffff" : "#000000";
  for (let share = 1; share > 0; share -= 0.1) {
    const candidate = mix(color, target, share);
    if (contrastRatio(candidate, background) >= contrast) return candidate;
  }
  return target;
}

/**
 * Primary, secondary and tertiary of a report palette: its first three
 * distinct colors, in palette order, that stay visible on the base's surface
 * and under white text. Palettes with fewer such colors are completed with
 * their most visible remaining ones. Null for an unknown palette.
 */
export function paletteBrandColors(name, base) {
  const colors = [...new Set((findNamedPalette(name) || []).map(toHex).filter(Boolean))];
  if (!colors.length) return null;
  const surface = presetFor(base).colors.surfaceBg;
  const visibility = (color) => Math.min(contrastRatio(color, surface), contrastRatio(color, "#ffffff"));
  const visible = colors.filter((color) => visibility(color) >= UI_CONTRAST);
  const others = colors.filter((color) => !visible.includes(color)).sort((a, b) => visibility(b) - visibility(a));
  const picked = [...visible, ...others];
  return Object.fromEntries(BRAND_COLOR_TOKENS.map((token, index) => [token, picked[index % picked.length]]));
}

/** Brand colors of any System Theme (themes saved without a tertiary use their primary). */
export const brandColorsOf = (theme) => ({
  primary: theme?.colors?.primary,
  secondary: theme?.colors?.secondary,
  tertiary: theme?.colors?.tertiary || theme?.colors?.primary,
});

/** A new, unsaved custom theme that looks like the Light or Dark preset. */
export const createCustomTheme = (id, base = "light") => ({
  id,
  name: "",
  type: SYSTEM_THEME_TYPE,
  base,
  colors: { ...presetFor(base).colors },
  appearance: { ...presetFor(base).appearance },
});

/**
 * The preset's greys on another surface: each keeps its place between the
 * preset's surface and text color (or black, for backgrounds darker than the
 * surface). Tooltips keep their own colors.
 */
function neutralColors(preset, surface) {
  const channel = (color) => parseColor(color).r;
  const from = channel(preset.surfaceBg);
  const text =
    contrastRatio(preset.textPrimary, surface) >= TEXT_CONTRAST ? preset.textPrimary : readableOn(preset.textPrimary, surface);
  const colors = {};
  Object.entries(preset).forEach(([token, color]) => {
    const { r, g, b } = parseColor(color);
    if (r !== g || g !== b || token.startsWith("tooltip")) return;
    const share = (r - from) / (channel(preset.textPrimary) - from);
    colors[token] = share >= 0 ? mix(text, surface, share) : mix("#000000", surface, 1 - r / from);
  });
  return { ...colors, surfaceBg: surface };
}

/**
 * The theme with other brand colors. Only tokens that follow a color that
 * really changed are derived again, so other colors of older custom themes
 * are kept; the preset's own brand colors give the preset's values back.
 */
export function withBrandColors(theme, brandColors) {
  const dark = theme.base === "dark";
  const preset = presetFor(theme.base).colors;
  const colors = { ...theme.colors, ...brandColors };
  const { primary, secondary, surfaceBg: surface } = colors;
  const surfaceChanged = surface !== theme.colors.surfaceBg;

  if (surfaceChanged) Object.assign(colors, neutralColors(preset, surface));
  if (primary !== theme.colors.primary || surfaceChanged) {
    const own = primary === preset.primary && surface === preset.surfaceBg;
    const tint = mix(primary, surface, 0.12);
    colors.linkColor = own ? preset.linkColor : readableOn(primary, surface);
    colors.selectedBg = own ? preset.selectedBg : mix(primary, surface, dark ? 0.2 : 0.1);
    if (!dark) {
      colors.headerBg = own ? preset.headerBg : tint;
      colors.sidebarBg = own ? preset.sidebarBg : tint;
    }
  }
  if (secondary !== theme.colors.secondary || surfaceChanged) {
    const own = secondary === preset.secondary;
    colors.buttonText = own ? colors.textPrimary : readableOn(secondary, colors.buttonBg);
    colors.buttonBorder = own ? colors.borderColor : mix(secondary, surface, 0.6);
  }
  return { ...theme, colors };
}

/**
 * The theme on another surface color (pages, cards and panels). A dark color
 * turns a light theme into a dark one and the other way round, so that text
 * and controls stay readable.
 */
export function withSurface(theme, surfaceBg) {
  const base = isDarkColor(surfaceBg) ? "dark" : "light";
  return withBrandColors(base === theme.base ? theme : withBase(theme, base), { surfaceBg });
}

/** Use an HReports palette as the starting point of a theme. */
export function withPalette(theme, paletteId) {
  const brandColors = paletteBrandColors(paletteId, theme.base);
  return brandColors ? { ...withBrandColors(theme, brandColors), paletteId } : { ...theme, paletteId: null };
}

/**
 * The same theme on the other preset (Light <-> Dark). Unchanged palette
 * colors are taken again from the palette; chosen colors are kept; colors
 * still equal to the old preset's become the new preset's.
 */
export function withBase(theme, base) {
  const next = { ...theme, base, colors: { ...presetFor(base).colors } };
  const current = brandColorsOf(theme);
  const fromPalette = theme.paletteId ? paletteBrandColors(theme.paletteId, theme.base) : null;
  if (fromPalette && BRAND_COLOR_TOKENS.every((token) => fromPalette[token] === current[token])) {
    return withPalette(next, theme.paletteId);
  }
  const from = presetFor(theme.base).colors;
  return withBrandColors(
    next,
    Object.fromEntries(
      BRAND_COLOR_TOKENS.map((token) => [token, current[token] === from[token] ? next.colors[token] : current[token]])
    )
  );
}

/**
 * Returns the Light or Dark variation of any System Theme while preserving its
 * branding identity (primary, secondary, tertiary, typography, and appearance).
 */
export function themeForMode(theme, mode) {
  if (!theme || (mode !== "light" && mode !== "dark")) return theme;
  if (theme.id === LIGHT_THEME_ID) return mode === "dark" ? DARK_THEME : LIGHT_THEME;
  if (theme.id === DARK_THEME_ID) return mode === "light" ? LIGHT_THEME : DARK_THEME;
  if (theme.base === mode) return theme;
  return withBase(theme, mode);
}

/** Both automatically generated Light and Dark variations of a System Theme. */
export function themeVariantsOf(theme) {
  return {
    light: themeForMode(theme, "light"),
    dark: themeForMode(theme, "dark"),
  };
}

/* ------------------------------------------------------- Data Themes -- */

const MIN_SERIES = 8;
/** Pale series are usual on white; on a dark surface dark ones disappear. */
const SERIES_CONTRAST = { light: 1.5, dark: UI_CONTRAST };

/** Id of the Data Theme that belongs to a custom System Theme. */
export const dataThemeIdFor = (systemThemeId) => `data-${systemThemeId}`;

const looksLike = (a, b) => {
  const [x, y] = [parseColor(a), parseColor(b)];
  return Math.abs(x.r - y.r) + Math.abs(x.g - y.g) + Math.abs(x.b - y.b) < 48;
};

/**
 * Series colors for a custom System Theme. A theme that still has its HReports
 * palette's colors uses that palette; otherwise its brand colors come first,
 * then the palette it started from. Short lists are completed with the default
 * chart colors. Colors that would vanish on the theme's surface are adjusted.
 */
function seriesColors(theme) {
  const brand = Object.values(brandColorsOf(theme));
  const palette = findNamedPalette(theme.paletteId) || [];
  const fromPalette = theme.paletteId && paletteBrandColors(theme.paletteId, theme.base);
  const unchanged = fromPalette && Object.values(fromPalette).every((color, index) => color === brand[index]);
  const dark = isDarkColor(theme.colors.surfaceBg);
  const visible = (color) => readableOn(color, theme.colors.surfaceBg, SERIES_CONTRAST[dark ? "dark" : "light"]);

  const series = unchanged ? palette.map(visible) : [];
  const add = (color) => !series.some((other) => looksLike(other, color)) && series.push(color);
  if (!unchanged) [...brand, ...palette].map(visible).forEach(add);
  antdChartCategoryColors.map(visible).forEach((color) => series.length < MIN_SERIES && add(color));
  return series.slice(0, MAX_PALETTE_COLORS);
}

const dataThemes = new WeakMap();

/**
 * The Data Theme that belongs to a custom System Theme: same name, series
 * colors derived from it, chart background and text "automatic" (they follow
 * the surface color). Derived on demand, never stored, so it cannot get out
 * of step with its System Theme.
 */
export function dataThemeOf(theme) {
  if (!dataThemes.has(theme)) {
    dataThemes.set(
      theme,
      Object.freeze({
        id: dataThemeIdFor(theme.id),
        name: theme.name,
        type: CHART_THEME_TYPE,
        version: CHART_THEME_VERSION,
        builtIn: true,
        brandingThemeId: theme.id,
        colors: {},
        palette: { source: "custom", name: null, colors: seriesColors(theme) },
      })
    );
  }
  return dataThemes.get(theme);
}

/**
 * Resolves the linked Data Theme for any System Theme (built-in or custom),
 * including Light/Dark mode variations of Helical Insight and custom themes.
 */
export function chartThemeForSystemTheme(systemTheme, fallback = DEFAULT_CHART_THEME) {
  if (!systemTheme) return fallback;
  if (systemTheme.id === DARK_THEME_ID) return DARK_CHART_THEME;
  if (systemTheme.id === LIGHT_THEME_ID) return DEFAULT_CHART_THEME;
  if (systemTheme.id === HELICAL_INSIGHT_THEME_ID) {
    return systemTheme.base === "dark" ? DARK_CHART_THEME : HELICAL_INSIGHT_CHART_THEME;
  }
  if (!systemTheme.builtIn) return dataThemeOf(systemTheme);
  return fallback;
}
