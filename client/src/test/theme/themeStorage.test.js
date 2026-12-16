import { DARK_THEME } from "../../theme/presets";
import { THEME_TYPES } from "../../theme/themeConfig";
import { duplicateTheme, exportThemes } from "../../theme/themeIO";
import {
  THEME_SESSION_KEY,
  THEME_STORAGE_KEY,
  createLocalStorageThemeAdapter,
  readSessionIdentity,
  writeSessionIdentity,
} from "../../theme/themeStorage";
import { createThemeRepository, setThemeRepository } from "../../theme/themeRepository";
import * as service from "../../theme/themeService";
import { SOURCES } from "../../theme/themeResolver";
import {
  canAssignUserTheme,
  canEditTheme,
  canManageOrganization,
  normalizeThemeIdentity,
} from "../../theme/themeIdentity";

const { SYSTEM, CHART } = THEME_TYPES;

// Arbitrary test identities (session shape: user.name / user.organization / user.roles).
const superAdmin = normalizeThemeIdentity({ name: "root", organization: "", roles: ["ROLE_ADMIN"] });
const orgAAdmin = normalizeThemeIdentity({ name: "anna", organization: "OrgA", roles: ["ROLE_ADMIN", "ROLE_USER"] });
const orgBAdmin = normalizeThemeIdentity({ name: "bert", organization: "OrgB", roles: ["ROLE_ADMIN"] });
const alice = normalizeThemeIdentity({ name: "alice", organization: "OrgA", roles: ["ROLE_USER"] });

const stored = () => JSON.parse(window.localStorage.getItem(THEME_STORAGE_KEY));

/** Fresh localStorage + repository + signed-out service for every test. */
const resetAll = () => {
  window.localStorage.clear();
  service.initThemeService();
  setThemeRepository(createThemeRepository(createLocalStorageThemeAdapter()));
  service.setThemeIdentity(null, { persist: false });
};

const as = (identity) => service.setThemeIdentity(identity, { persist: false });

describe("theme identity", () => {
  test("built only from the session user; no user -> no identity", () => {
    expect(normalizeThemeIdentity({ name: "", organization: "OrgA" })).toBeNull();
    expect(normalizeThemeIdentity(undefined)).toBeNull();
    expect(superAdmin).toMatchObject({ userId: "root", organizationId: null, isAdmin: true, isSuperAdmin: true });
    expect(orgAAdmin).toMatchObject({ organizationId: "OrgA", isAdmin: true, isSuperAdmin: false });
    expect(alice).toMatchObject({ isAdmin: false, isSuperAdmin: false });
  });

  test("permission helpers follow the existing admin model", () => {
    expect(canManageOrganization(orgAAdmin, "OrgA")).toBe(true);
    expect(canManageOrganization(orgAAdmin, "OrgB")).toBe(false);
    expect(canManageOrganization(superAdmin, "OrgB")).toBe(true);
    expect(canManageOrganization(alice, "OrgA")).toBe(false);
    expect(canAssignUserTheme(orgAAdmin, "OrgB")).toBe(false);
    expect(canEditTheme(orgAAdmin, { id: "x", ownerOrganizationId: "OrgB" })).toBe(false);
    expect(canEditTheme(orgAAdmin, { id: "x", ownerOrganizationId: "OrgA" })).toBe(true);
    expect(canEditTheme(superAdmin, { id: "dark", builtIn: true })).toBe(false);
  });
});

describe("localStorage adapter and repository", () => {
  beforeEach(resetAll);

  test("persists versioned JSON and survives a refresh (new adapter reads it back)", async () => {
    const repo = createThemeRepository(createLocalStorageThemeAdapter());
    await repo.saveOrganizationTheme("OrgA", SYSTEM, "dark");
    expect(stored().schemaVersion).toBe(2);
    expect(stored().organizations.OrgA.defaultSystemThemeId).toBe("dark");
    const reloaded = createThemeRepository(createLocalStorageThemeAdapter());
    expect(await reloaded.getOrganizationTheme("OrgA")).toMatchObject({ defaultSystemThemeId: "dark" });
    expect(await reloaded.getUserThemeAssignment("OrgA", "alice")).toBeNull();
  });

  test("corrupted storage reads as defaults", () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, "{not json");
    expect(createLocalStorageThemeAdapter().getSnapshot().globalDefaults.systemThemeId).toBe("light");
  });

  test("never overwrites data written by a newer schema", async () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify({ schemaVersion: 99, future: true }));
    const repo = createThemeRepository(createLocalStorageThemeAdapter());
    await expect(repo.saveGlobalDefault(SYSTEM, "dark")).rejects.toThrow("THEME_CONFIG_NEWER_VERSION");
    expect(stored().future).toBe(true);
  });

  test("works without storage (privacy mode)", async () => {
    const repo = createThemeRepository(createLocalStorageThemeAdapter({ getStorage: () => null }));
    const config = await repo.saveGlobalDefault(SYSTEM, "dark");
    expect(config.globalDefaults.systemThemeId).toBe("dark");
  });

  test("reports cross-tab changes through subscribe", () => {
    const listener = jest.fn();
    const unsubscribe = createLocalStorageThemeAdapter().subscribe(listener);
    window.localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify({ schemaVersion: 2, globalDefaults: { systemThemeId: "dark" } }));
    window.dispatchEvent(new StorageEvent("storage", { key: THEME_STORAGE_KEY }));
    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener.mock.calls[0][0].globalDefaults.systemThemeId).toBe("dark");
    window.dispatchEvent(new StorageEvent("storage", { key: "unrelated" }));
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
  });

  test("a different repository can be installed (future API adapter)", async () => {
    let remote = null;
    const adapter = {
      kind: "api",
      shared: true,
      getSnapshot: () => remote || createLocalStorageThemeAdapter({ getStorage: () => null }).getSnapshot(),
      load: () => Promise.resolve(adapter.getSnapshot()),
      save: (config) => {
        remote = config;
        return Promise.resolve(config);
      },
    };
    setThemeRepository(createThemeRepository(adapter));
    expect(service.getThemeServiceState()).toMatchObject({ repositoryKind: "api", shared: true });
    as(superAdmin);
    await service.setGlobalDefault(SYSTEM, "dark");
    expect(remote.globalDefaults.systemThemeId).toBe("dark");
    // Nothing was written to localStorage by the API adapter.
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBeNull();
  });
});

describe("theme service: permissions and isolation", () => {
  beforeEach(resetAll);

  test("signed-out users and regular users cannot change shared settings", async () => {
    await expect(service.setPersonalTheme(SYSTEM, "dark")).rejects.toThrow("THEME_SIGN_IN_REQUIRED");
    as(alice);
    // A theme saved by a regular user is their own, never the organization's.
    await service.saveTheme(SYSTEM, duplicateTheme(DARK_THEME, "x"));
    expect(service.getThemeServiceState().config.systemThemes[0]).toMatchObject({ ownerOrganizationId: "OrgA", ownerUserId: "alice" });
    await expect(service.setOrganizationDefault("OrgA", SYSTEM, "dark")).rejects.toThrow("THEME_NOT_PERMITTED");
    await expect(service.assignUserTheme({ organizationId: "OrgA", userId: "bob", themeType: SYSTEM, themeId: "dark" })).rejects.toThrow("THEME_NOT_PERMITTED");
    await expect(service.setGlobalDefault(SYSTEM, "dark")).rejects.toThrow("THEME_NOT_PERMITTED");
    await expect(service.resetThemes()).rejects.toThrow("THEME_NOT_PERMITTED");
    await service.setPersonalTheme(SYSTEM, "dark");
    expect(service.getEffectiveThemes().system).toMatchObject({ themeId: "dark", source: SOURCES.PERSONAL });
  });

  test("an organization admin's themes and defaults stay in that organization", async () => {
    as(orgAAdmin);
    const theme = duplicateTheme(DARK_THEME, "A brand");
    await service.saveTheme(SYSTEM, theme);
    expect(service.getThemeServiceState().config.systemThemes[0].ownerOrganizationId).toBe("OrgA");
    await service.setOrganizationDefault("OrgA", SYSTEM, theme.id);
    await expect(service.setOrganizationDefault("OrgB", SYSTEM, "dark")).rejects.toThrow("THEME_NOT_PERMITTED");
    await expect(service.setGlobalDefault(SYSTEM, "dark")).rejects.toThrow("THEME_NOT_PERMITTED");

    as(alice);
    expect(service.getEffectiveThemes().system).toMatchObject({ themeId: theme.id, source: SOURCES.ORGANIZATION });

    as(orgBAdmin);
    expect(service.getEffectiveThemes().system.themeId).toBe("light");
    await expect(service.setOrganizationDefault("OrgB", SYSTEM, theme.id)).rejects.toThrow("THEME_NOT_AVAILABLE");
    await expect(service.deleteTheme(SYSTEM, theme.id)).rejects.toThrow("THEME_NOT_PERMITTED");
    await expect(service.saveTheme(SYSTEM, { ...theme, name: "stolen" })).rejects.toThrow("THEME_NOT_PERMITTED");

    as(superAdmin);
    // An organization-owned theme cannot become the global default.
    await expect(service.setGlobalDefault(SYSTEM, theme.id)).rejects.toThrow("THEME_NOT_AVAILABLE");
  });

  test("assignment flow: assign, user cannot override, remove falls back", async () => {
    as(orgAAdmin);
    await service.assignUserTheme({ organizationId: "OrgA", userId: "alice", themeType: SYSTEM, themeId: "dark" });
    await expect(service.assignUserTheme({ organizationId: "OrgB", userId: "bob", themeType: SYSTEM, themeId: "dark" })).rejects.toThrow("THEME_NOT_PERMITTED");

    as(alice);
    await service.setPersonalTheme(SYSTEM, "light");
    expect(service.getEffectiveThemes().system).toMatchObject({ themeId: "dark", source: SOURCES.USER_ASSIGNMENT });

    as(orgAAdmin);
    await service.assignUserTheme({ organizationId: "OrgA", userId: "alice", themeType: SYSTEM, themeId: null });
    as(alice);
    expect(service.getEffectiveThemes().system).toMatchObject({ themeId: "light", source: SOURCES.PERSONAL });
  });

  test("clearing a user's personal choice follows the assignment permission", async () => {
    as(alice);
    await service.setPersonalTheme(SYSTEM, "dark");
    as(orgBAdmin);
    await expect(service.clearUserPreference({ organizationId: "OrgA", userId: "alice", themeType: SYSTEM })).rejects.toThrow("THEME_NOT_PERMITTED");
    as(orgAAdmin);
    await service.clearUserPreference({ organizationId: "OrgA", userId: "alice", themeType: SYSTEM });
    as(alice);
    expect(service.getEffectiveThemes().system).toMatchObject({ themeId: "light", source: SOURCES.GLOBAL });
  });

  test("reset: organization admin resets only their organization", async () => {
    as(superAdmin);
    await service.setGlobalDefault(SYSTEM, "dark");
    await service.setOrganizationDefault("OrgB", SYSTEM, "light");
    as(orgAAdmin);
    await service.setOrganizationDefault("OrgA", SYSTEM, "light");
    await service.resetThemes();
    const config = service.getThemeServiceState().config;
    expect(config.organizations.OrgA).toBeUndefined();
    expect(config.organizations.OrgB.defaultSystemThemeId).toBe("light");
    expect(config.globalDefaults.systemThemeId).toBe("dark");
    as(superAdmin);
    await service.resetThemes();
    expect(service.getThemeServiceState().config.globalDefaults.systemThemeId).toBe("light");
    expect(service.getThemeServiceState().config.organizations).toEqual({});
  });

  test("import creates new themes owned by the importer", async () => {
    as(orgAAdmin);
    const source = { ...duplicateTheme(DARK_THEME, "Shared"), ownerOrganizationId: "OrgB" };
    const result = await service.importThemes(exportThemes({ systemThemes: [source] }));
    expect(result).toEqual({ imported: 1, errors: [] });
    const [imported] = service.getThemeServiceState().config.systemThemes;
    expect(imported.id).not.toBe(source.id);
    expect(imported.ownerOrganizationId).toBe("OrgA");
    expect(await service.importThemes("nope")).toMatchObject({ imported: 0 });
  });

  test("chart themes are managed separately from system themes", async () => {
    as(superAdmin);
    const chart = { id: "c-1", name: "Warm", type: "chart", palette: { source: "custom", colors: ["#aa0000"] } };
    await service.saveTheme(CHART, chart);
    await service.setGlobalDefault(CHART, "c-1");
    const { system, chart: resolvedChart } = service.getEffectiveThemes();
    expect(system.themeId).toBe("light");
    expect(resolvedChart).toMatchObject({ themeId: "c-1", source: SOURCES.GLOBAL });
    expect(service.getThemeServiceState().config.systemThemes).toHaveLength(0);
  });
});

describe("session identity cache (no leakage between sessions)", () => {
  beforeEach(resetAll);

  test("stores only organization and user, and is cleared on sign-out", () => {
    service.setThemeIdentity(orgAAdmin);
    expect(JSON.parse(window.localStorage.getItem(THEME_SESSION_KEY))).toEqual({ userId: "anna", organizationId: "OrgA" });
    service.setThemeIdentity(null);
    expect(window.localStorage.getItem(THEME_SESSION_KEY)).toBeNull();
    expect(readSessionIdentity()).toBeNull();
  });

  test("restored identity has no admin rights and is replaced by the real session", async () => {
    writeSessionIdentity(orgAAdmin);
    service.restoreSessionIdentity();
    expect(service.getThemeIdentity()).toMatchObject({ userId: "anna", organizationId: "OrgA", isAdmin: false, roles: [] });
    await expect(service.setOrganizationDefault("OrgA", SYSTEM, "dark")).rejects.toThrow("THEME_NOT_PERMITTED");
  });

  test("ignores a malformed cache", () => {
    window.localStorage.setItem(THEME_SESSION_KEY, "{bad");
    expect(readSessionIdentity()).toBeNull();
    window.localStorage.setItem(THEME_SESSION_KEY, JSON.stringify({ userId: 5 }));
    expect(readSessionIdentity()).toBeNull();
  });

  test("logout: the previous user's theme does not apply to the next session", async () => {
    as(alice);
    await service.setPersonalTheme(SYSTEM, "dark");
    expect(service.getEffectiveThemes().system.themeId).toBe("dark");
    service.setThemeIdentity(null);
    expect(service.getEffectiveThemes().system).toMatchObject({ themeId: "light", source: SOURCES.GLOBAL });
    as(normalizeThemeIdentity({ name: "bob", organization: "OrgA", roles: [] }));
    expect(service.getEffectiveThemes().system.themeId).toBe("light");
  });

  test("subscribers are notified when the identity changes", () => {
    const listener = jest.fn();
    const unsubscribe = service.subscribeThemeService(listener);
    as(alice);
    as(alice);
    expect(listener).toHaveBeenCalledTimes(1);
    as(orgAAdmin);
    expect(listener).toHaveBeenCalledTimes(2);
    unsubscribe();
  });
});
