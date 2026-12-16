import {
  THEME_TYPES,
  normalizeId,
  removeTheme,
  removeUserAssignment,
  resetConfiguration,
  resetOrganization,
  setGlobalDefault,
  setOrganizationDefault,
  setOrganizationUserOverride,
  setReportPaletteOverride,
  setUserAssignment,
  setUserPreference,
  themeListKey,
  upsertTheme,
  userKey,
  ASSIGNMENT_SCOPES,
} from "./themeConfig";
import { createLocalStorageThemeAdapter } from "./themeStorage";

/**
 * Theme repository contract.
 *
 *   ThemeProvider / Appearance UI
 *            |
 *        themeService  (identity, permissions, resolution)
 *            |
 *     Theme Repository  <- this file (stable contract)
 *            |
 *   +--------+-----------------+
 *   | LocalStorage adapter     |  future API adapter
 *   | (themeStorage.js, now)   |  (implements the same 4 primitives,
 *   +--------------------------+   optionally overrides any operation)
 *
 * An adapter provides:
 *   getSnapshot(): config                last known config, synchronous
 *   load(): Promise<config>
 *   save(config): Promise<config>
 *   subscribe(listener): unsubscribe     external changes (other tab / server push)
 *   shared: boolean                      true when data is shared between users
 *
 * The repository adds the domain operations below. Every operation returns a
 * Promise of the whole (normalized) configuration, so callers never depend on
 * whether persistence is synchronous. An API adapter can pass `overrides`
 * to send a dedicated request instead of load + modify + save.
 *
 * Nothing here knows about React, the DOM or chart libraries.
 */

export function createThemeRepository(adapter, overrides = {}) {
  if (!adapter || typeof adapter.load !== "function" || typeof adapter.save !== "function") {
    throw new Error("A theme repository adapter needs load() and save().");
  }
  let mutationQueue = Promise.resolve();
  const mutate = (fn) => {
    const run = mutationQueue.then(() => adapter.load().then((config) => adapter.save(fn(config))));
    mutationQueue = run.catch(() => {});
    return run;
  };

  const repository = {
    kind: adapter.kind || "custom",
    shared: Boolean(adapter.shared),
    getSnapshot: () => adapter.getSnapshot(),
    subscribe: (listener) => (typeof adapter.subscribe === "function" ? adapter.subscribe(listener) : () => {}),

    // Reads
    getThemeConfiguration: () => adapter.load(),
    getSystemThemes: () => adapter.load().then((c) => c.systemThemes),
    getChartThemes: () => adapter.load().then((c) => c.chartThemes),
    getOrganizationTheme: (organizationId) =>
      adapter.load().then((c) => c.organizations[normalizeId(organizationId)] || null),
    getUserThemePreference: (organizationId, userId) =>
      adapter.load().then((c) => c.users[userKey(organizationId, userId)] || null),
    getUserThemeAssignment: (organizationId, userId, themeType = THEME_TYPES.SYSTEM) =>
      adapter
        .load()
        .then(
          (c) =>
            c.assignments.find(
              (a) =>
                a.scope === ASSIGNMENT_SCOPES.USER &&
                a.isActive &&
                a.themeType === themeType &&
                a.organizationId === normalizeId(organizationId) &&
                a.userId === normalizeId(userId)
            ) || null
        ),

    // Theme definitions
    saveTheme: (themeType, theme) => mutate((c) => upsertTheme(c, themeType, theme)),
    updateTheme: (themeType, theme) =>
      mutate((c) => {
        if (!c[themeListKey(themeType)].some((t) => t.id === theme?.id)) throw new Error("THEME_NOT_FOUND");
        return upsertTheme(c, themeType, theme);
      }),
    deleteTheme: (themeType, themeId) => mutate((c) => removeTheme(c, themeType, themeId)),

    // Defaults, preferences and assignments
    saveGlobalDefault: (themeType, themeId) => mutate((c) => setGlobalDefault(c, themeType, themeId)),
    saveReportPaletteOverride: (enabled) => mutate((c) => setReportPaletteOverride(c, enabled)),
    saveOrganizationTheme: (organizationId, themeType, themeId) =>
      mutate((c) => setOrganizationDefault(c, organizationId, themeType, themeId)),
    saveOrganizationUserOverride: (organizationId, allowed) =>
      mutate((c) => setOrganizationUserOverride(c, organizationId, allowed)),
    saveUserThemePreference: (organizationId, userId, themeType, themeId) =>
      mutate((c) => setUserPreference(c, organizationId, userId, themeType, themeId)),
    saveUserThemeAssignment: (assignment) => mutate((c) => setUserAssignment(c, assignment)),
    removeUserThemeAssignment: (assignment) => mutate((c) => removeUserAssignment(c, assignment)),

    // Bulk
    importThemes: ({ systemThemes = [], chartThemes = [] }) =>
      mutate((c) => {
        let next = c;
        systemThemes.forEach((t) => {
          next = upsertTheme(next, THEME_TYPES.SYSTEM, t);
        });
        chartThemes.forEach((t) => {
          next = upsertTheme(next, THEME_TYPES.CHART, t);
        });
        return next;
      }),
    resetThemeConfiguration: (options) => mutate((c) => resetConfiguration(c, options)),
    resetOrganizationThemes: (organizationId) => mutate((c) => resetOrganization(c, organizationId)),
  };
  return { ...repository, ...overrides };
}

let activeRepository = null;
const repositoryListeners = new Set();

/** The repository in use; the localStorage one unless another was installed. */
export function getThemeRepository() {
  if (!activeRepository) activeRepository = createThemeRepository(createLocalStorageThemeAdapter());
  return activeRepository;
}

/**
 * Install another repository (e.g. a future API-backed one, or a test
 * double). The theme service re-reads its configuration from it.
 */
export function setThemeRepository(repository) {
  activeRepository = repository || null;
  repositoryListeners.forEach((fn) => fn(getThemeRepository()));
}

export function onThemeRepositoryChange(fn) {
  repositoryListeners.add(fn);
  return () => repositoryListeners.delete(fn);
}
