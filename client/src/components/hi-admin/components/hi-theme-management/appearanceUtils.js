import { useCallback, useEffect, useRef, useState } from "react";
import { THEME_TYPES, allowsUserOverride } from "../../../../theme/themeConfig";
import { SOURCES, resolveEffectiveTheme } from "../../../../theme/themeResolver";
import { LIGHT_THEME_ID } from "../../../../theme/presets";

export const downloadJson = (fileName, text) => {
  const blob = new Blob([text], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 0);
};

export const fileSafe = (name) =>
  String(name || "theme").replace(/[^a-z0-9-_]+/gi, "-").replace(/^-+|-+$/g, "") || "theme";

export const themeDisplayName = (theme, t) => (theme?.nameKey ? t(theme.nameKey) : theme?.name);

/** Name of a Branding theme as the Branding section shows it. */
export const brandingThemeName = (theme, t) =>
  theme?.id === LIGHT_THEME_ID ? t("settings:THEME_LIGHT") : themeDisplayName(theme, t);

const ERROR_KEYS = {
  THEME_NOT_PERMITTED: "settings:THEME_NOT_PERMITTED",
  THEME_NOT_AVAILABLE: "settings:THEME_NOT_AVAILABLE",
  THEME_CONFIG_NEWER_VERSION: "settings:THEME_CONFIG_NEWER",
  THEME_INVALID: "settings:THEME_INVALID",
  THEME_BUILT_IN_READ_ONLY: "settings:THEME_NOT_PERMITTED",
  THEME_SIGN_IN_REQUIRED: "settings:THEME_NOT_PERMITTED",
};

export const errorMessageKey = (error) => ERROR_KEYS[error?.message] || "settings:THEME_ERROR";

export const SOURCE_LABEL_KEYS = {
  [SOURCES.USER_ASSIGNMENT]: "settings:THEME_SOURCE_USER_ASSIGNMENT",
  [SOURCES.PERSONAL]: "settings:THEME_SOURCE_PERSONAL",
  [SOURCES.ORGANIZATION]: "settings:THEME_SOURCE_ORGANIZATION",
  [SOURCES.GLOBAL]: "settings:THEME_SOURCE_GLOBAL",
  [SOURCES.FALLBACK]: "settings:THEME_SOURCE_FALLBACK",
  [SOURCES.ROLE_ASSIGNMENT]: "settings:THEME_SOURCE_GLOBAL",
};

const field = (themeType, kind) => {
  const chart = themeType === THEME_TYPES.CHART;
  if (kind === "global") return chart ? "chartThemeId" : "systemThemeId";
  if (kind === "org") return chart ? "defaultChartThemeId" : "defaultSystemThemeId";
  return chart ? "personalChartThemeId" : "personalSystemThemeId";
};

export const globalDefaultId = (config, themeType) => config?.globalDefaults?.[field(themeType, "global")] || null;

export const organizationDefaultId = (config, organizationId, themeType) =>
  (organizationId && config?.organizations?.[organizationId]?.[field(themeType, "org")]) || null;

export const personalThemeId = (config, entry, themeType) => (entry ? entry[field(themeType, "personal")] || null : null);

/**
 * The default an administrator manages from the theme libraries:
 * super administrators -> application default; organization administrators
 * -> their organization's default. Returns { kind, id, organizationId } or null.
 */
export function adminDefaultScope(ctx, themeType) {
  const identity = ctx?.identity;
  if (!identity?.isAdmin) return null;
  if (ctx.permissions.manageGlobal) return { kind: "global", id: globalDefaultId(ctx.config, themeType), organizationId: null };
  if (identity.organizationId && ctx.permissions.manageOrganization(identity.organizationId)) {
    return {
      kind: "organization",
      id: organizationDefaultId(ctx.config, identity.organizationId, themeType),
      organizationId: identity.organizationId,
    };
  }
  return null;
}

/**
 * What the Data section manages for the signed-in user: the default of an
 * administrator's scope, otherwise the user's own Data Theme.
 * { scope, resolved, brandingTheme, editable, choose(themeId | FOLLOW_BRANDING) }
 * brandingTheme is the Branding theme in effect there, which Data follows.
 */
export function dataThemeChoice(ctx) {
  const { CHART, SYSTEM } = THEME_TYPES;
  const { config, identity } = ctx;
  const scope = adminDefaultScope(ctx, CHART);
  const scopeIdentity = scope?.organizationId ? { organizationId: scope.organizationId } : null;
  const personal = Boolean(identity && !identity.isAdmin && allowsUserOverride(config, identity.organizationId));
  const scopeResolvedChart = scope ? resolveEffectiveTheme(config, scopeIdentity, CHART) : ctx.effective.chart;
  const scopeBrandingTheme = (scope ? resolveEffectiveTheme(config, scopeIdentity, SYSTEM) : ctx.effective.system).theme;
  // Reflect the single active Branding theme & mode from ThemeProvider so Data
  // stays synchronized with URL parameters, Back/Forward, and header mode toggles.
  const activeBrandingTheme = ctx.activeSystemTheme || ctx.appliedSystemTheme || scopeBrandingTheme;
  const brandingChanged =
    activeBrandingTheme.id !== scopeBrandingTheme.id || activeBrandingTheme.base !== scopeBrandingTheme.base;
  const resolved =
    scopeResolvedChart.followsBranding && brandingChanged && ctx.activeChartTheme
      ? { ...scopeResolvedChart, themeId: ctx.activeChartTheme.id, theme: ctx.activeChartTheme }
      : scopeResolvedChart;

  return {
    scope,
    editable: Boolean(scope) || personal,
    resolved,
    brandingTheme: activeBrandingTheme,
    choose: (themeId) => (scope ? setAdminDefault(ctx, CHART, themeId) : ctx.setPersonalTheme(CHART, themeId)),
  };
}

export function setAdminDefault(ctx, themeType, themeId) {
  const scope = adminDefaultScope(ctx, themeType);
  if (!scope) return Promise.reject(new Error("THEME_NOT_PERMITTED"));
  return scope.kind === "global"
    ? ctx.setGlobalDefault(themeType, themeId)
    : ctx.setOrganizationDefault(scope.organizationId, themeType, themeId);
}

/**
 * Shared auto-loading / refresh hook for Redux-backed admin directory lists
 * (organizations in ThemeDefaultsPanel, users in ThemeAssignmentsPanel).
 */
export function useDirectoryLoader(dispatch, fetchFn, data, enabled) {
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(() => Array.isArray(data) && data.length > 0);
  const fetchedRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => () => {
    mountedRef.current = false;
  }, []);

  const load = useCallback(
    (refresh = false) => {
      if (!enabled) return;
      setLoading(true);
      setLoadError(false);
      try {
        fetchFn(dispatch, refresh, () => {
          if (!mountedRef.current) return;
          setLoading(false);
          setHasLoaded(true);
        });
      } catch (e) {
        if (!mountedRef.current) return;
        setLoading(false);
        setLoadError(true);
      }
    },
    [enabled, dispatch, fetchFn]
  );

  useEffect(() => {
    if (Array.isArray(data) && data.length > 0) {
      setLoading(false);
      setHasLoaded(true);
    }
  }, [data]);

  useEffect(() => {
    if (!enabled || fetchedRef.current) return;
    fetchedRef.current = true;
    if (!Array.isArray(data) || data.length === 0) {
      load(false);
    }
  }, [enabled, data, load]);

  return { loading, loadError, hasLoaded, load };
}
