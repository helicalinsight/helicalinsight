import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { applyThemes, isThemingEnabled } from "./applyTheme";
import { getChartThemeKey, subscribeChartTheme } from "./chartTheme";
import { BUILT_IN_CHART_THEMES } from "./chartThemes";
import { chartThemeForSystemTheme, dataThemeOf, themeForMode } from "./branding";
import { BUILT_IN_SYSTEM_THEMES, DARK_THEME_ID, LIGHT_THEME_ID } from "./presets";
import { THEME_TYPES } from "./themeConfig";
import { getAvailableThemes, resolveEffectiveThemes } from "./themeResolver";
import {
  areThemeUrlStatesEqual,
  formatThemeUrlState,
  getThemeParamFromWindowHash,
  parseThemeUrlParams,
} from "./themeRouting";
import {
  canAssignUserTheme,
  canEditTheme,
  canManageGlobalDefaults,
  canManageOrganization,
  canManageThemes,
} from "./themeIdentity";
import * as themeService from "./themeService";

export const COLOR_MODE_STORAGE_KEY = "hi-theme-color-mode";

const readStoredColorMode = () => {
  try {
    const stored = window.localStorage.getItem(COLOR_MODE_STORAGE_KEY);
    return stored === "light" || stored === "dark" ? stored : null;
  } catch (e) {
    return null;
  }
};

const writeStoredColorMode = (mode) => {
  try {
    if (mode === "light" || mode === "dark") window.localStorage.setItem(COLOR_MODE_STORAGE_KEY, mode);
    else window.localStorage.removeItem(COLOR_MODE_STORAGE_KEY);
  } catch (e) {
    // Ignore storage errors (private mode / quota)
  }
};

/**
 * React access to the theme service.
 *
 * Mounted outside I18nProvider and the Redux Provider in src/app/app.js. The
 * signed-in identity reaches the service through ThemeIdentitySync (inside
 * the Redux Provider). Switching themes re-renders only context consumers
 * (theme UI, chart containers, editors); the rest of the app follows CSS
 * variables.
 */

const ThemeContext = createContext(null);

const useServiceState = () => {
  const [state, setState] = useState(() => themeService.initThemeService());
  useEffect(() => {
    const unsubscribe = themeService.subscribeThemeService(setState);
    setState(themeService.getThemeServiceState());
    return unsubscribe;
  }, []);
  return state;
};

export function ThemeProvider({ children }) {
  const { config, identity } = useServiceState();
  const [preview, setPreview] = useState(null);
  const [chartKey, setChartKey] = useState(() => getChartThemeKey());
  const [colorModeOverride, setColorModeOverride] = useState(() => readStoredColorMode());
  const [urlThemeOverride, setUrlThemeOverride] = useState(() => {
    const initialState = themeService.getThemeServiceState();
    const initialThemes = [
      ...BUILT_IN_SYSTEM_THEMES,
      ...(initialState.config?.systemThemes || []),
    ];
    const parsed = getThemeParamFromWindowHash(initialThemes);
    if (parsed.valid && parsed.themeId) {
      return { themeId: parsed.themeId, mode: parsed.mode || null };
    }
    if (parsed.mode) {
      const initialEffective = resolveEffectiveThemes(initialState.config, initialState.identity);
      const baseId = initialEffective.system.theme?.id || LIGHT_THEME_ID;
      if (baseId === LIGHT_THEME_ID || baseId === DARK_THEME_ID) {
        return { themeId: parsed.mode === "dark" ? DARK_THEME_ID : LIGHT_THEME_ID, mode: parsed.mode };
      }
      return { themeId: baseId, mode: parsed.mode };
    }
    return null;
  });

  useEffect(() => {
    const onStorage = (event) => {
      if (event.key === COLOR_MODE_STORAGE_KEY) {
        setColorModeOverride(readStoredColorMode());
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const effective = useMemo(() => resolveEffectiveThemes(config, identity), [config, identity]);
  const organizationId = identity?.organizationId || null;
  const availableSystemThemes = useMemo(
    () => getAvailableThemes(config, THEME_TYPES.SYSTEM, organizationId, identity?.userId),
    [config, organizationId, identity?.userId]
  );
  const allSystemThemes = useMemo(
    () => [...BUILT_IN_SYSTEM_THEMES, ...(config?.systemThemes || [])],
    [config]
  );

  const resolvedUrlBaseTheme = useMemo(() => {
    if (!urlThemeOverride?.themeId) return null;
    const pool = identity ? availableSystemThemes : allSystemThemes;
    return pool.find((t) => t.id === urlThemeOverride.themeId) || null;
  }, [urlThemeOverride, identity, availableSystemThemes, allSystemThemes]);

  const baseSystemTheme = resolvedUrlBaseTheme || effective.system.theme;

  const committedSystemTheme = useMemo(() => {
    if (resolvedUrlBaseTheme) {
      return urlThemeOverride.mode
        ? themeForMode(resolvedUrlBaseTheme, urlThemeOverride.mode)
        : resolvedUrlBaseTheme;
    }
    return colorModeOverride ? themeForMode(effective.system.theme, colorModeOverride) : effective.system.theme;
  }, [resolvedUrlBaseTheme, urlThemeOverride, effective.system.theme, colorModeOverride]);

  const colorMode = committedSystemTheme?.base === "dark" ? "dark" : "light";

  const setColorMode = useCallback((nextMode) => {
    const normalized = nextMode === "dark" || nextMode === "light" ? nextMode : null;
    writeStoredColorMode(normalized);
    setColorModeOverride(normalized);
    setUrlThemeOverride((prev) => {
      if (!prev) return null;
      if (!normalized) return null;
      if (prev.themeId === LIGHT_THEME_ID || prev.themeId === DARK_THEME_ID) {
        return { themeId: normalized === "dark" ? DARK_THEME_ID : LIGHT_THEME_ID, mode: null };
      }
      return { themeId: prev.themeId, mode: normalized };
    });
  }, []);

  const toggleColorMode = useCallback(() => {
    const next = colorMode === "dark" ? "light" : "dark";
    setColorMode(next);
  }, [colorMode, setColorMode]);

  const appliedSystemTheme = useMemo(() => {
    if (preview?.systemTheme) return preview.systemTheme;
    return committedSystemTheme;
  }, [preview, committedSystemTheme]);

  const committedChartTheme = useMemo(() => {
    if ((resolvedUrlBaseTheme || colorModeOverride) && effective.chart.followsBranding) {
      return chartThemeForSystemTheme(committedSystemTheme, effective.chart.theme);
    }
    return effective.chart.theme;
  }, [effective.chart, resolvedUrlBaseTheme, colorModeOverride, committedSystemTheme]);

  const appliedChartTheme = useMemo(() => {
    if (preview?.chartTheme) return preview.chartTheme;
    return committedChartTheme;
  }, [preview, committedChartTheme]);

  const activeThemeUrlState = useMemo(
    () => formatThemeUrlState(baseSystemTheme, committedSystemTheme),
    [baseSystemTheme, committedSystemTheme]
  );

  const urlSyncListenersRef = useRef(new Set());
  const activeThemeUrlStateRef = useRef(activeThemeUrlState);
  activeThemeUrlStateRef.current = activeThemeUrlState;

  const availableThemesForUrlRef = useRef(allSystemThemes);
  availableThemesForUrlRef.current = identity ? availableSystemThemes : allSystemThemes;

  const prevNotifiedThemeUrlRef = useRef(activeThemeUrlState);
  useEffect(() => {
    if (areThemeUrlStatesEqual(prevNotifiedThemeUrlRef.current, activeThemeUrlState)) return;
    prevNotifiedThemeUrlRef.current = activeThemeUrlState;
    urlSyncListenersRef.current.forEach((listener) => {
      try {
        listener(activeThemeUrlState);
      } catch (e) {
        // Ignore individual listener errors
      }
    });
  }, [activeThemeUrlState]);

  const themeUrlSync = useMemo(
    () => ({
      getActiveTheme: () => activeThemeUrlStateRef.current,
      parseThemeParams: (rawTheme, rawMode) =>
        parseThemeUrlParams(rawTheme, rawMode, availableThemesForUrlRef.current),
      applyThemeFromUrl: (parsed) => {
        if (!parsed || !parsed.valid || !parsed.themeId) return;
        const nextMode = parsed.mode || null;
        setUrlThemeOverride((prev) => {
          if (prev && prev.themeId === parsed.themeId && prev.mode === nextMode) {
            return prev;
          }
          return { themeId: parsed.themeId, mode: nextMode };
        });
      },
      subscribe: (listener) => {
        urlSyncListenersRef.current.add(listener);
        return () => {
          urlSyncListenersRef.current.delete(listener);
        };
      },
    }),
    []
  );

  const clearUrlOverrideWhen = useCallback(
    (action, shouldClear) =>
      (...args) => {
        const result = action(...args);
        if (!shouldClear(...args)) return result;
        if (result && typeof result.then === "function") {
          return result.then((res) => {
            setUrlThemeOverride(null);
            return res;
          });
        }
        setUrlThemeOverride(null);
        return result;
      },
    []
  );

  const isSystemType = useCallback((themeType) => themeType === THEME_TYPES.SYSTEM, []);
  const setGlobalDefault = useMemo(
    () => clearUrlOverrideWhen(themeService.setGlobalDefault, (themeType) => isSystemType(themeType)),
    [clearUrlOverrideWhen, isSystemType]
  );
  const setOrganizationDefault = useMemo(
    () => clearUrlOverrideWhen(themeService.setOrganizationDefault, (_orgId, themeType) => isSystemType(themeType)),
    [clearUrlOverrideWhen, isSystemType]
  );
  const setPersonalTheme = useMemo(
    () => clearUrlOverrideWhen(themeService.setPersonalTheme, (themeType) => isSystemType(themeType)),
    [clearUrlOverrideWhen, isSystemType]
  );
  const deleteTheme = useMemo(
    () => clearUrlOverrideWhen(themeService.deleteTheme, (themeType) => isSystemType(themeType)),
    [clearUrlOverrideWhen, isSystemType]
  );
  const resetThemes = useMemo(
    () => clearUrlOverrideWhen(themeService.resetThemes, () => true),
    [clearUrlOverrideWhen]
  );

  useEffect(() => subscribeChartTheme(() => setChartKey(getChartThemeKey())), []);

  // Layout effect: the new theme is on <html> before the browser paints.
  const overrideReportPalettes = config.globalDefaults?.overrideReportPalettes === true;
  useLayoutEffect(() => {
    applyThemes({ systemTheme: appliedSystemTheme, chartTheme: appliedChartTheme, overrideReportPalettes });
    setChartKey(getChartThemeKey());
  }, [appliedSystemTheme, appliedChartTheme, overrideReportPalettes]);

  const startPreview = useCallback((next) => {
    setPreview(next && (next.systemTheme || next.chartTheme) ? { ...next } : null);
  }, []);
  const stopPreview = useCallback(() => setPreview(null), []);

  const value = useMemo(() => {
    const superAdmin = canManageGlobalDefaults(identity);
    return {
      enabled: isThemingEnabled(),
      config,
      identity,
      effective,
      // What the signed-in user can choose from (their organization's, the global and their own themes).
      systemThemes: availableSystemThemes,
      // Super administrators manage every Data Theme; others only what their organization may use.
      chartThemes: superAdmin
        ? [...BUILT_IN_CHART_THEMES, ...config.chartThemes, ...config.systemThemes.map(dataThemeOf)]
        : getAvailableThemes(config, THEME_TYPES.CHART, organizationId, identity?.userId),
      activeSystemTheme: committedSystemTheme,
      activeChartTheme: committedChartTheme,
      appliedSystemTheme,
      appliedChartTheme,
      colorMode,
      setColorMode,
      toggleColorMode,
      themeUrlSync,
      chartKey,
      permissions: {
        manageThemes: canManageThemes(identity),
        manageGlobal: superAdmin,
        manageOrganization: (orgId) => canManageOrganization(identity, orgId),
        assignUsers: (orgId) => canAssignUserTheme(identity, orgId),
        editTheme: (theme) => canEditTheme(identity, theme),
      },
      saveTheme: themeService.saveTheme,
      deleteTheme,
      duplicateTheme: themeService.duplicateTheme,
      importThemes: themeService.importThemes,
      exportThemes: themeService.exportThemes,
      setGlobalDefault,
      setOrganizationDefault,
      setUserOverride: themeService.setUserOverride,
      setReportPaletteOverride: themeService.setReportPaletteOverride,
      setPersonalTheme,
      assignUserTheme: themeService.assignUserTheme,
      clearUserPreference: themeService.clearUserPreference,
      resetThemes,
      startPreview,
      stopPreview,
    };
  }, [
    config,
    identity,
    organizationId,
    availableSystemThemes,
    effective,
    committedSystemTheme,
    committedChartTheme,
    appliedSystemTheme,
    appliedChartTheme,
    colorMode,
    setColorMode,
    toggleColorMode,
    themeUrlSync,
    chartKey,
    deleteTheme,
    setGlobalDefault,
    setOrganizationDefault,
    setPersonalTheme,
    resetThemes,
    startPreview,
    stopPreview,
  ]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/** Full theme context; null when rendered outside ThemeProvider (tests, embeds). */
export const useThemeContext = () => useContext(ThemeContext);

/**
 * Key that changes when chart styling (palette, axis colors) changes. Used as
 * a React key so memoized charts (AntChart only re-renders on dataId) remount
 * with the new G2 theme. Constant with the Light + Default themes.
 */
export function useChartThemeKey() {
  const ctx = useContext(ThemeContext);
  const [key, setKey] = useState(() => getChartThemeKey());
  useEffect(() => {
    if (ctx) return undefined;
    return subscribeChartTheme(() => setKey(getChartThemeKey()));
  }, [ctx]);
  return ctx ? ctx.chartKey : key;
}

export default ThemeProvider;
