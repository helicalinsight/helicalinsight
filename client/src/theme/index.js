import "./styles/theme.scss";
import { applyThemes, setThemingEnabled } from "./applyTheme";
import { chartThemeForSystemTheme, themeForMode } from "./branding";
import { BUILT_IN_SYSTEM_THEMES } from "./presets";
import { getThemeParamFromWindowHash } from "./themeRouting";
import { getEffectiveThemes, getThemeServiceState, initThemeService, restoreSessionIdentity } from "./themeService";

/**
 * Theme bootstrap. Imported from src/index.js right after i18n and before the
 * first ReactDOM.render, so the resolved themes are on <html> before anything
 * is painted.
 *
 * The session is not loaded yet at this point, so the identity of the last
 * signed-in user of this browser (cleared on sign-out) is used to resolve the
 * System and Chart Themes; ThemeIdentitySync replaces it with the real
 * session identity as soon as it is available.
 *
 * Theming is only enabled for the standalone app (the page has #root). When
 * Helical Insight is embedded through window.embed() into another page, the
 * host page's <html> is left untouched.
 */
export function bootstrapTheme() {
  const standalone = typeof document !== "undefined" && Boolean(document.getElementById("root"));
  setThemingEnabled(standalone);
  if (!standalone) return null;
  try {
    initThemeService();
    restoreSessionIdentity();
    const state = getThemeServiceState();
    const { system, chart } = getEffectiveThemes(state);

    let systemTheme = system.theme;
    let chartTheme = chart.theme;

    const allSystemThemes = [...BUILT_IN_SYSTEM_THEMES, ...(state.config?.systemThemes || [])];
    const urlTheme = getThemeParamFromWindowHash(allSystemThemes);
    if (urlTheme.valid && urlTheme.themeId) {
      const matched = allSystemThemes.find((t) => t.id === urlTheme.themeId);
      if (matched) {
        systemTheme = urlTheme.mode ? themeForMode(matched, urlTheme.mode) : matched;
        if (chart.followsBranding) {
          chartTheme = chartThemeForSystemTheme(systemTheme, chartTheme);
        }
      }
    } else if (urlTheme.mode) {
      systemTheme = themeForMode(systemTheme, urlTheme.mode);
      if (chart.followsBranding) {
        chartTheme = chartThemeForSystemTheme(systemTheme, chartTheme);
      }
    }

    return applyThemes({
      systemTheme,
      chartTheme,
      overrideReportPalettes: state.config?.globalDefaults?.overrideReportPalettes === true,
    });
  } catch (e) {
    console.warn("error applying stored theme", e);
    return null;
  }
}

bootstrapTheme();

export { ThemeProvider, useThemeContext, useChartThemeKey } from "./ThemeProvider";
export { default as ThemeIdentitySync } from "./ThemeIdentitySync";
