import { FOLLOW_BRANDING, THEME_TYPES, allowsUserOverride, normalizeId } from "./themeConfig";
import { getThemeRepository, onThemeRepositoryChange } from "./themeRepository";
import { resolveEffectiveThemes, findAvailableTheme } from "./themeResolver";
import {
  canAssignUserTheme,
  canEditTheme,
  canManageGlobalDefaults,
  canManageOrganization,
  canManageThemes,
  identityKey,
} from "./themeIdentity";
import { readSessionIdentity, writeSessionIdentity } from "./themeStorage";
import { duplicateTheme as duplicateThemeDefinition, exportThemes as serializeThemes, generateThemeId, importThemes as parseThemes } from "./themeIO";

/**
 * Theme service: the single entry point used by ThemeProvider and the
 * Appearance UI. It keeps
 *   - the configuration snapshot from the active repository, and
 *   - the signed-in identity (set by ThemeIdentitySync from the session),
 * resolves the effective themes, and checks the existing admin model before
 * calling the repository. It never touches storage, React or the DOM.
 */

let repository = null;
let config = null;
let identity = null;
let unsubscribeRepository = null;
const listeners = new Set();

const notify = () => {
  const state = getThemeServiceState();
  listeners.forEach((fn) => {
    try {
      fn(state);
    } catch (e) {
      console.warn("error in theme listener", e);
    }
  });
};

function attach(nextRepository) {
  if (unsubscribeRepository) unsubscribeRepository();
  repository = nextRepository;
  config = repository.getSnapshot();
  unsubscribeRepository = repository.subscribe((next) => {
    config = next;
    notify();
  });
}

/** Idempotent. Called by the bootstrap and by ThemeProvider. */
export function initThemeService() {
  if (!repository) {
    attach(getThemeRepository());
    onThemeRepositoryChange((next) => {
      attach(next);
      notify();
    });
  }
  return getThemeServiceState();
}

export function getThemeServiceState() {
  if (!repository) initThemeService();
  return { config, identity, repositoryKind: repository.kind, shared: repository.shared };
}

export function subscribeThemeService(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Re-read the repository (e.g. after a backend reconnect). */
export function reloadThemeConfiguration() {
  initThemeService();
  return repository.getThemeConfiguration().then((next) => {
    config = next;
    notify();
    return next;
  });
}

/* ------------------------------------------------------------- identity -- */

export const getThemeIdentity = () => identity;

/**
 * Set the signed-in identity (null = signed out). Called whenever the
 * session user, organization or roles change; a different identity is
 * resolved from scratch, so nothing leaks between sessions/organizations.
 */
export function setThemeIdentity(next, { persist = true } = {}) {
  initThemeService();
  const changed = identityKey(next) !== identityKey(identity) || JSON.stringify(next?.roles) !== JSON.stringify(identity?.roles);
  identity = next || null;
  if (persist) writeSessionIdentity(identity);
  if (changed) notify();
}

/** Identity cached from the previous visit (bootstrap only; no roles, no admin rights). */
export function restoreSessionIdentity() {
  const cached = readSessionIdentity();
  if (cached) setThemeIdentity({ ...cached, roles: [], isAdmin: false, isSuperAdmin: false }, { persist: false });
  return cached;
}

/* ----------------------------------------------------------- resolution -- */

export const getEffectiveThemes = (state = getThemeServiceState()) => resolveEffectiveThemes(state.config, state.identity);

/* -------------------------------------------------------------- actions -- */

const deny = (code = "THEME_NOT_PERMITTED") => Promise.reject(new Error(code));

const apply = (promise) =>
  promise.then((next) => {
    config = next;
    notify();
    return next;
  });

const listFor = (themeType) => (themeType === THEME_TYPES.CHART ? config.chartThemes : config.systemThemes);

/** A theme the organization (or user) may use, or "Follow Branding Theme" for Data. */
const isAvailable = (themeType, organizationId, themeId, userId) =>
  (themeType === THEME_TYPES.CHART && themeId === FOLLOW_BRANDING) ||
  Boolean(findAvailableTheme(config, themeType, organizationId, themeId, userId));

/** Whether the signed-in user may use themes of their own. */
const canChooseTheme = () => Boolean(identity?.userId) && allowsUserOverride(config, identity.organizationId);

/**
 * Create or update a custom theme. Owner: the administrator's organization,
 * or (System Themes only) the user themselves when they are no administrator.
 */
export function saveTheme(themeType, theme) {
  initThemeService();
  const personal = !canManageThemes(identity);
  if (personal && (themeType !== THEME_TYPES.SYSTEM || !canChooseTheme())) return deny();
  const existing = listFor(themeType).find((t) => t.id === theme?.id);
  if (existing && !canEditTheme(identity, existing)) return deny();
  const ownerOrganizationId = existing ? existing.ownerOrganizationId || null : identity.organizationId || null;
  const ownerUserId = existing ? existing.ownerUserId || null : personal ? identity.userId : null;
  return apply(repository.saveTheme(themeType, { ...theme, ownerOrganizationId, ...(ownerUserId ? { ownerUserId } : {}) }));
}

export function deleteTheme(themeType, themeId) {
  initThemeService();
  const existing = listFor(themeType).find((t) => t.id === themeId);
  if (!existing || !canEditTheme(identity, existing)) return deny();
  return apply(repository.deleteTheme(themeType, themeId));
}

export function duplicateTheme(themeType, theme, name) {
  return saveTheme(themeType, duplicateThemeDefinition(theme, name));
}

export function importThemes(text) {
  initThemeService();
  if (!canManageThemes(identity)) return deny();
  const { systemThemes, chartThemes, errors } = parseThemes(text);
  const owner = identity.organizationId || null;
  // Imported themes always become new themes owned by the importer.
  const own = (theme) => ({ ...theme, id: generateThemeId(theme.type === "chart" ? "chart" : "custom"), ownerOrganizationId: owner });
  if (!systemThemes.length && !chartThemes.length) return Promise.resolve({ imported: 0, errors });
  return apply(
    repository.importThemes({ systemThemes: systemThemes.map(own), chartThemes: chartThemes.map(own) })
  ).then(() => ({ imported: systemThemes.length + chartThemes.length, errors }));
}

export const exportThemes = (selection) => serializeThemes(selection);

/** themeId must be available to everyone (built-in or global theme), or FOLLOW_BRANDING. */
export function setGlobalDefault(themeType, themeId) {
  initThemeService();
  if (!canManageGlobalDefaults(identity)) return deny();
  if (!isAvailable(themeType, null, themeId)) return deny("THEME_NOT_AVAILABLE");
  return apply(repository.saveGlobalDefault(themeType, themeId));
}

/** Application-wide: the Data Theme palette also replaces report / dashboard palettes. */
export function setReportPaletteOverride(enabled) {
  initThemeService();
  if (!canManageGlobalDefaults(identity)) return deny();
  return apply(repository.saveReportPaletteOverride(enabled === true));
}

/** themeId null clears the organization default (global default applies). */
export function setOrganizationDefault(organizationId, themeType, themeId) {
  initThemeService();
  if (!canManageOrganization(identity, organizationId)) return deny();
  if (themeId && !isAvailable(themeType, organizationId, themeId)) return deny("THEME_NOT_AVAILABLE");
  return apply(repository.saveOrganizationTheme(organizationId, themeType, themeId || null));
}

/** Whether the organization's users may use another System Theme than its default. */
export function setUserOverride(organizationId, allowed) {
  initThemeService();
  if (!canManageOrganization(identity, organizationId)) return deny();
  return apply(repository.saveOrganizationUserOverride(organizationId, allowed));
}

/** The signed-in user's own choice; themeId null = use the organization default. */
export function setPersonalTheme(themeType, themeId) {
  initThemeService();
  if (!identity?.userId) return deny("THEME_SIGN_IN_REQUIRED");
  if (themeId && !canChooseTheme()) return deny();
  if (themeId && !isAvailable(themeType, identity.organizationId, themeId, identity.userId)) return deny("THEME_NOT_AVAILABLE");
  return apply(repository.saveUserThemePreference(identity.organizationId, identity.userId, themeType, themeId || null));
}

/**
 * Clear another user's personal choice so the organization / application
 * default applies again (personal choices have no selector in the UI any
 * more; same permission as assignments).
 */
export function clearUserPreference({ organizationId, userId, themeType }) {
  initThemeService();
  const orgId = normalizeId(organizationId);
  if (!canAssignUserTheme(identity, orgId)) return deny();
  return apply(repository.saveUserThemePreference(orgId, userId, themeType, null));
}

/** Organization-admin assignment; themeId null removes it. */
export function assignUserTheme({ organizationId, userId, themeType, themeId }) {
  initThemeService();
  const orgId = normalizeId(organizationId);
  if (!canAssignUserTheme(identity, orgId)) return deny();
  if (!themeId) return apply(repository.removeUserThemeAssignment({ organizationId: orgId, userId, themeType }));
  if (!findAvailableTheme(config, themeType, orgId, themeId)) return deny("THEME_NOT_AVAILABLE");
  return apply(repository.saveUserThemeAssignment({ organizationId: orgId, userId, themeType, themeId }));
}

/**
 * Reset: super admins reset the whole configuration (custom themes kept
 * unless clearCustomThemes); organization admins reset only their
 * organization's defaults and assignments.
 */
export function resetThemes({ clearCustomThemes = false } = {}) {
  initThemeService();
  if (canManageGlobalDefaults(identity)) return apply(repository.resetThemeConfiguration({ clearCustomThemes }));
  if (identity?.organizationId && canManageOrganization(identity, identity.organizationId)) {
    return apply(repository.resetOrganizationThemes(identity.organizationId));
  }
  return deny();
}
