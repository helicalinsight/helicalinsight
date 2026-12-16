import { DEFAULT_BORDER_RADIUS, DEFAULT_DENSITY, DEFAULT_FONT_FAMILY, DEFAULT_FONT_SIZE } from "./themeTokens";

/**
 * Built-in themes.
 *
 * LIGHT is the application exactly as it looks today. When it is active no
 * --hi-* variables are written, so every stylesheet keeps its original colors.
 * Its color values mirror the current UI (antd 4 defaults + app.scss/navbar)
 * and are used as the starting point when a custom theme is created from it.
 */

export const LIGHT_THEME_ID = "light";
export const DARK_THEME_ID = "dark";
/** Id of the original look, in Branding as well as in the Data Theme library. */
export const HELICAL_INSIGHT_THEME_ID = "helical-insight";
export const HELICAL_INSIGHT_THEME_NAME = "Helical Insight Theme";
export const DEFAULT_SYSTEM_THEME_ID = LIGHT_THEME_ID;

/** Built-in themes are the "system" kind; chart themes live in chartThemes.js. */
export const SYSTEM_THEME_TYPE = "system";
export const THEME_DEFINITION_VERSION = 1;

const DEFAULT_APPEARANCE = {
  fontFamily: DEFAULT_FONT_FAMILY,
  fontSize: DEFAULT_FONT_SIZE,
  borderRadius: DEFAULT_BORDER_RADIUS,
  density: DEFAULT_DENSITY,
};

export const LIGHT_THEME = Object.freeze({
  id: LIGHT_THEME_ID,
  name: "Default",
  nameKey: "settings:THEME_SYSTEM_DEFAULT",
  type: SYSTEM_THEME_TYPE,
  version: THEME_DEFINITION_VERSION,
  base: "light",
  builtIn: true,
  // Data Theme used while Data follows Branding (see chartThemes.js).
  dataThemeId: "default",
  colors: {
    primary: "#1890ff",
    secondary: "#13c2c2",
    tertiary: "#1890ff",
    success: "#52c41a",
    warning: "#faad14",
    error: "#ff4d4f",
    info: "#1890ff",
    appBg: "#ffffff",
    surfaceBg: "#ffffff",
    subtleBg: "#fafafa",
    mutedBg: "#f0f0f0",
    hoverBg: "#f5f5f5",
    selectedBg: "#e6f7ff",
    headerBg: "#e2f2fb",
    headerText: "#333333",
    sidebarBg: "#e2f2fb",
    sidebarText: "#262626",
    sidebarActiveBg: "#ffffff",
    textPrimary: "#262626",
    textSecondary: "#8c8c8c",
    textDisabled: "#bfbfbf",
    linkColor: "#1890ff",
    borderColor: "#d9d9d9",
    borderStrong: "#bfbfbf",
    dividerColor: "#f0f0f0",
    buttonBg: "#ffffff",
    buttonText: "#262626",
    buttonBorder: "#d9d9d9",
    inputBg: "#ffffff",
    inputText: "#262626",
    inputBorder: "#d9d9d9",
    inputPlaceholder: "#bfbfbf",
    inputDisabledBg: "#f5f5f5",
    tableBg: "#ffffff",
    tableText: "#262626",
    tableHeaderBg: "#fafafa",
    tableHeaderText: "#262626",
    tableRowHover: "#fafafa",
    tableBorder: "#f0f0f0",
    cardBg: "#ffffff",
    cardHeaderBg: "#ffffff",
    modalBg: "#ffffff",
    drawerBg: "#ffffff",
    dropdownBg: "#ffffff",
    popoverBg: "#ffffff",
    tooltipBg: "#404040",
    tooltipText: "#ffffff",
    editorBg: "#ffffff",
    editorText: "#262626",
  },
  appearance: { ...DEFAULT_APPEARANCE },
});

export const DARK_THEME = Object.freeze({
  id: DARK_THEME_ID,
  name: "Dark",
  nameKey: "settings:THEME_DARK",
  type: SYSTEM_THEME_TYPE,
  version: THEME_DEFINITION_VERSION,
  base: "dark",
  builtIn: true,
  dataThemeId: "dark",
  colors: {
    primary: "#1f8ceb",
    secondary: "#13a8a8",
    tertiary: "#1f8ceb",
    success: "#49aa19",
    warning: "#d89614",
    error: "#e84749",
    info: "#1f8ceb",
    appBg: "#141414",
    surfaceBg: "#1f1f1f",
    subtleBg: "#262626",
    mutedBg: "#303030",
    hoverBg: "#2a2a2a",
    selectedBg: "#112a45",
    headerBg: "#1f1f1f",
    headerText: "#e8e8e8",
    sidebarBg: "#181818",
    sidebarText: "#d9d9d9",
    sidebarActiveBg: "#2b2b2b",
    textPrimary: "#e8e8e8",
    textSecondary: "#a6a6a6",
    textDisabled: "#6b6b6b",
    linkColor: "#4aa3f0",
    borderColor: "#434343",
    borderStrong: "#5a5a5a",
    dividerColor: "#303030",
    buttonBg: "#262626",
    buttonText: "#e8e8e8",
    buttonBorder: "#434343",
    inputBg: "#141414",
    inputText: "#e8e8e8",
    inputBorder: "#434343",
    inputPlaceholder: "#8c8c8c",
    inputDisabledBg: "#262626",
    tableBg: "#1f1f1f",
    tableText: "#e8e8e8",
    tableHeaderBg: "#262626",
    tableHeaderText: "#e8e8e8",
    tableRowHover: "#2a2a2a",
    tableBorder: "#303030",
    cardBg: "#1f1f1f",
    cardHeaderBg: "#1f1f1f",
    modalBg: "#1f1f1f",
    drawerBg: "#1f1f1f",
    dropdownBg: "#262626",
    popoverBg: "#262626",
    tooltipBg: "#434343",
    tooltipText: "#ffffff",
    editorBg: "#1e1e1e",
    editorText: "#d4d4d4",
  },
  appearance: { ...DEFAULT_APPEARANCE },
});

/**
 * The application as it looked before theme management existed, as an entry of
 * the custom theme library. That look is the original colors written in the
 * stylesheets (kept there as the fallback of every --hi-* variable), so this
 * theme writes no variables: nothing is copied or approximated. The colors
 * listed here only feed swatches and previews.
 */
export const HELICAL_INSIGHT_THEME = Object.freeze({
  ...LIGHT_THEME,
  id: HELICAL_INSIGHT_THEME_ID,
  name: HELICAL_INSIGHT_THEME_NAME,
  nameKey: undefined,
  dataThemeId: HELICAL_INSIGHT_THEME_ID,
});

export const BUILT_IN_THEMES = [LIGHT_THEME, DARK_THEME, HELICAL_INSIGHT_THEME];
/** Same list, named for the System Theme catalog. */
export const BUILT_IN_SYSTEM_THEMES = BUILT_IN_THEMES;

export const isBuiltInThemeId = (id) => BUILT_IN_THEMES.some((t) => t.id === id);

/** Light and the original light look render without variables; dark mode and custom themes are "themed". */
export const requiresThemeVariables = (theme) =>
  Boolean(theme) &&
  (theme.base === "dark" || (theme.id !== LIGHT_THEME_ID && theme.id !== HELICAL_INSIGHT_THEME_ID));
