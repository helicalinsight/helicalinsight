import { DARK_THEME, LIGHT_THEME, requiresThemeVariables } from "../../theme/presets";
import { DEFAULT_CHART_THEME, buildChartVariables, resolveChartPalette } from "../../theme/chartThemes";
import {
  ASSIGNMENT_SCOPES,
  FOLLOW_BRANDING,
  THEME_TYPES,
  createDefaultThemeConfig,
  normalizeThemeConfig,
  removeTheme,
  removeUserAssignment,
  setGlobalDefault,
  setOrganizationDefault,
  setOrganizationUserOverride,
  setUserAssignment,
  setUserPreference,
  upsertTheme,
} from "../../theme/themeConfig";
import {
  DEFAULT_RESOLUTION_STEPS,
  SOURCES,
  findAvailableTheme,
  globalStep,
  organizationStep,
  personalStep,
  resolveEffectiveTheme,
  resolveEffectiveThemes,
  roleAssignmentStep,
  userAssignmentStep,
} from "../../theme/themeResolver";
import { duplicateTheme } from "../../theme/themeIO";
import { normalizeThemeIdentity } from "../../theme/themeIdentity";

const { SYSTEM, CHART } = THEME_TYPES;

// Organization and user names are arbitrary test values, not real ids.
const user = (name, organization, roles = ["ROLE_USER"]) => normalizeThemeIdentity({ name, organization, roles });
const orgOnly = (organizationId) => ({ userId: null, organizationId, roles: [] });

const systemOf = (config, identity) => resolveEffectiveTheme(config, identity, SYSTEM);
const chartOf = (config, identity) => resolveEffectiveTheme(config, identity, CHART);

const customChart = (name, owner = null) => ({
  id: `chart-${name}`,
  name,
  type: "chart",
  ownerOrganizationId: owner,
  colors: { background: "#101010" },
  palette: { source: "custom", colors: ["#111111", "#222222"] },
});

describe("theme resolver: organization defaults", () => {
  let config;
  beforeEach(() => {
    config = createDefaultThemeConfig();
    config = setOrganizationDefault(config, "OrgA", SYSTEM, DARK_THEME.id);
    config = setOrganizationDefault(config, "OrgB", SYSTEM, LIGHT_THEME.id);
  });

  test("Organization A selects Dark -> Organization A sees Dark", () => {
    const resolved = systemOf(config, user("alice", "OrgA"));
    expect(resolved.themeId).toBe("dark");
    expect(resolved.source).toBe(SOURCES.ORGANIZATION);
  });

  test("Organization B selects Light -> Organization B sees Light (no leakage from A)", () => {
    const resolved = systemOf(config, user("bob", "OrgB"));
    expect(resolved.themeId).toBe("light");
    expect(resolved.source).toBe(SOURCES.ORGANIZATION);
  });

  test("Organization C has no setting -> global default", () => {
    expect(systemOf(config, user("carol", "OrgC"))).toMatchObject({ themeId: "light", source: SOURCES.GLOBAL });
    const darkGlobal = setGlobalDefault(config, SYSTEM, DARK_THEME.id);
    expect(systemOf(darkGlobal, user("carol", "OrgC"))).toMatchObject({ themeId: "dark", source: SOURCES.GLOBAL });
  });

  test("organization-only context: organization default, then global default", () => {
    expect(systemOf(config, orgOnly("OrgA"))).toMatchObject({ themeId: "dark", source: SOURCES.ORGANIZATION });
    expect(systemOf(config, orgOnly("OrgC")).source).toBe(SOURCES.GLOBAL);
    // A personal preference of some user in OrgC must not affect the org-only context.
    const withPref = setUserPreference(config, "OrgC", "carol", SYSTEM, DARK_THEME.id);
    expect(systemOf(withPref, orgOnly("OrgC")).themeId).toBe("light");
  });

  test("default organization (super administrator / no organization) uses the global default", () => {
    expect(systemOf(config, user("admin", "", ["ROLE_ADMIN"])).source).toBe(SOURCES.GLOBAL);
    expect(systemOf(config, null)).toMatchObject({ themeId: "light", source: SOURCES.GLOBAL });
  });

  test("switching organization resolves the new organization's theme", () => {
    expect(systemOf(config, user("sam", "OrgA")).themeId).toBe("dark");
    expect(systemOf(config, user("sam", "OrgB")).themeId).toBe("light");
  });
});

describe("theme resolver: user assignment > personal > organization > global", () => {
  let config;
  const alice = user("alice", "OrgA");
  beforeEach(() => {
    config = createDefaultThemeConfig();
    config = upsertTheme(config, SYSTEM, { ...duplicateTheme(DARK_THEME, "Ocean"), id: "ocean", ownerOrganizationId: "OrgA" });
    config = setGlobalDefault(config, SYSTEM, LIGHT_THEME.id);
    config = setOrganizationDefault(config, "OrgA", SYSTEM, DARK_THEME.id);
  });

  test("personal choice beats the organization default", () => {
    const next = setUserPreference(config, "OrgA", "alice", SYSTEM, LIGHT_THEME.id);
    expect(systemOf(next, alice)).toMatchObject({ themeId: "light", source: SOURCES.PERSONAL });
    // Another user of the same organization still gets the organization default.
    expect(systemOf(next, user("dave", "OrgA")).themeId).toBe("dark");
  });

  test("admin assignment beats the personal choice", () => {
    let next = setUserPreference(config, "OrgA", "alice", SYSTEM, LIGHT_THEME.id);
    next = setUserAssignment(next, { organizationId: "OrgA", userId: "alice", themeType: SYSTEM, themeId: "ocean" });
    expect(systemOf(next, alice)).toMatchObject({ themeId: "ocean", source: SOURCES.USER_ASSIGNMENT });
  });

  test("removing the assignment falls back to personal, then organization, then global", () => {
    let next = setUserPreference(config, "OrgA", "alice", SYSTEM, LIGHT_THEME.id);
    next = setUserAssignment(next, { organizationId: "OrgA", userId: "alice", themeType: SYSTEM, themeId: "ocean" });
    next = removeUserAssignment(next, { organizationId: "OrgA", userId: "alice", themeType: SYSTEM });
    expect(systemOf(next, alice).source).toBe(SOURCES.PERSONAL);
    next = setUserPreference(next, "OrgA", "alice", SYSTEM, null);
    expect(systemOf(next, alice)).toMatchObject({ themeId: "dark", source: SOURCES.ORGANIZATION });
    next = setOrganizationDefault(next, "OrgA", SYSTEM, null);
    expect(systemOf(next, alice)).toMatchObject({ themeId: "light", source: SOURCES.GLOBAL });
  });

  test("an assignment only matches the same user in the same organization", () => {
    const next = setUserAssignment(config, { organizationId: "OrgA", userId: "alice", themeType: SYSTEM, themeId: "ocean" });
    expect(systemOf(next, user("alice", "OrgB")).source).not.toBe(SOURCES.USER_ASSIGNMENT);
    expect(systemOf(next, user("alicia", "OrgA")).source).not.toBe(SOURCES.USER_ASSIGNMENT);
  });

  test("inactive assignments are ignored", () => {
    const next = setUserAssignment(config, { organizationId: "OrgA", userId: "alice", themeType: SYSTEM, themeId: "ocean" });
    next.assignments = next.assignments.map((a) => ({ ...a, isActive: false }));
    expect(systemOf(next, alice).source).toBe(SOURCES.ORGANIZATION);
  });

  test("a deleted theme can no longer apply anywhere", () => {
    let next = setUserAssignment(config, { organizationId: "OrgA", userId: "alice", themeType: SYSTEM, themeId: "ocean" });
    next = setOrganizationDefault(next, "OrgA", SYSTEM, "ocean");
    next = removeTheme(next, SYSTEM, "ocean");
    expect(next.assignments).toHaveLength(0);
    expect(next.organizations.OrgA.defaultSystemThemeId).toBeNull();
    expect(systemOf(next, alice)).toMatchObject({ themeId: "light", source: SOURCES.GLOBAL });
  });

  test("a theme owned by another organization never applies (falls through)", () => {
    // Stored data claims OrgB uses OrgA's theme: not available to OrgB.
    let next = setOrganizationDefault(config, "OrgB", SYSTEM, "ocean");
    next = setUserPreference(next, "OrgB", "bob", SYSTEM, "ocean");
    expect(systemOf(next, user("bob", "OrgB"))).toMatchObject({ themeId: "light", source: SOURCES.GLOBAL });
  });

  test("ids that point nowhere fall back to the built-in default", () => {
    const broken = { ...createDefaultThemeConfig(), globalDefaults: { systemThemeId: "gone", chartThemeId: "gone" } };
    expect(systemOf(broken, alice)).toMatchObject({ themeId: "light", source: SOURCES.FALLBACK });
    expect(chartOf(broken, alice)).toMatchObject({ themeId: "default", source: SOURCES.FALLBACK });
    expect(systemOf(undefined, undefined).themeId).toBe("light");
  });
});

describe("theme resolver: System and Chart Themes are independent", () => {
  test("each type follows its own chain", () => {
    let config = createDefaultThemeConfig();
    config = upsertTheme(config, CHART, customChart("Warm", "OrgA"));
    config = setOrganizationDefault(config, "OrgA", SYSTEM, DARK_THEME.id);
    config = setUserPreference(config, "OrgA", "alice", CHART, "chart-Warm");
    const { system, chart } = resolveEffectiveThemes(config, user("alice", "OrgA"));
    expect(system).toMatchObject({ themeId: "dark", source: SOURCES.ORGANIZATION });
    expect(chart).toMatchObject({ themeId: "chart-Warm", source: SOURCES.PERSONAL });

    // Changing the System Theme does not change the Chart Theme, and vice versa.
    const sysChanged = setUserPreference(config, "OrgA", "alice", SYSTEM, LIGHT_THEME.id);
    expect(chartOf(sysChanged, user("alice", "OrgA")).themeId).toBe("chart-Warm");
    const chartAssigned = setUserAssignment(config, { organizationId: "OrgA", userId: "alice", themeType: CHART, themeId: DEFAULT_CHART_THEME.id });
    expect(systemOf(chartAssigned, user("alice", "OrgA")).source).toBe(SOURCES.ORGANIZATION);
  });
});

describe("theme resolver: role-based assignments and mandatory organization themes", () => {
  const config = {
    ...createDefaultThemeConfig(),
    assignments: [
      { assignmentId: "r1", scope: ASSIGNMENT_SCOPES.ROLE, organizationId: "OrgA", userId: null, roleId: "ROLE_VIEWER", themeType: SYSTEM, themeId: "dark", isActive: true },
    ],
  };
  const viewer = user("vera", "OrgA", ["ROLE_VIEWER"]);

  test("a role's theme beats the organization default; the user's own choice beats the role", () => {
    expect(DEFAULT_RESOLUTION_STEPS).toEqual([userAssignmentStep, personalStep, roleAssignmentStep, organizationStep, globalStep]);
    const next = setOrganizationDefault(config, "OrgA", SYSTEM, LIGHT_THEME.id);
    expect(systemOf(next, viewer)).toMatchObject({ themeId: "dark", source: SOURCES.ROLE_ASSIGNMENT });
    expect(systemOf(next, user("sam", "OrgA")).source).toBe(SOURCES.ORGANIZATION);
    expect(systemOf(next, user("vera", "OrgB", ["ROLE_VIEWER"])).source).toBe(SOURCES.GLOBAL);
    expect(systemOf(setUserPreference(next, "OrgA", "vera", SYSTEM, "light"), viewer).source).toBe(SOURCES.PERSONAL);
  });

  test("a mandatory organization theme beats roles, assignments and personal choices, in that organization only", () => {
    let next = setOrganizationDefault(config, "OrgA", SYSTEM, LIGHT_THEME.id);
    next = setUserPreference(next, "OrgA", "vera", SYSTEM, "dark");
    next = setUserPreference(next, "OrgB", "bob", SYSTEM, "dark");
    next = setUserAssignment(next, { organizationId: "OrgA", userId: "dave", themeType: SYSTEM, themeId: "dark" });
    next = setOrganizationUserOverride(next, "OrgA", false);
    expect(systemOf(next, viewer)).toMatchObject({ themeId: "light", source: SOURCES.ORGANIZATION });
    expect(systemOf(next, user("dave", "OrgA")).source).toBe(SOURCES.ORGANIZATION);
    expect(systemOf(next, user("bob", "OrgB")).source).toBe(SOURCES.PERSONAL);
    // Changing the default keeps the policy; the policy survives storage.
    next = setOrganizationDefault(next, "OrgA", SYSTEM, DARK_THEME.id);
    next = normalizeThemeConfig(JSON.parse(JSON.stringify(next))).config;
    expect(next.organizations.OrgA).toMatchObject({ allowUserOverride: false, defaultSystemThemeId: "dark" });
  });
});

describe("theme resolver: acceptance tables", () => {
  const blue = { ...duplicateTheme(LIGHT_THEME, "Custom Blue"), id: "custom-blue" };
  const green = { ...duplicateTheme(LIGHT_THEME, "Custom Green"), id: "custom-green" };
  let config;
  beforeEach(() => {
    config = createDefaultThemeConfig();
    config = upsertTheme(config, SYSTEM, blue);
    config = upsertTheme(config, SYSTEM, green);
  });

  test("organization defaults: A Dark, B Light, C Custom Blue, D global default", () => {
    config = setOrganizationDefault(config, "OrgA", SYSTEM, "dark");
    config = setOrganizationDefault(config, "OrgB", SYSTEM, "light");
    config = setOrganizationDefault(config, "OrgC", SYSTEM, "custom-blue");
    expect(systemOf(config, user("u", "OrgA")).themeId).toBe("dark");
    expect(systemOf(config, user("u", "OrgB")).themeId).toBe("light");
    expect(systemOf(config, user("u", "OrgC")).themeId).toBe("custom-blue");
    expect(systemOf(config, user("u", "OrgD"))).toMatchObject({ themeId: "light", source: SOURCES.GLOBAL });
    // Switching A -> B -> A re-resolves each time.
    expect(systemOf(config, user("u", "OrgB")).themeId).toBe("light");
    expect(systemOf(config, user("u", "OrgA")).themeId).toBe("dark");
  });

  test("users of Organization A (default Dark)", () => {
    config = setOrganizationDefault(config, "OrgA", SYSTEM, "dark");
    config = setUserAssignment(config, { organizationId: "OrgA", userId: "user1", themeType: SYSTEM, themeId: "custom-blue" });
    config = setUserPreference(config, "OrgA", "user1", SYSTEM, "light");
    config = setUserPreference(config, "OrgA", "user2", SYSTEM, "light");
    config = setUserAssignment(config, { organizationId: "OrgA", userId: "user4", themeType: SYSTEM, themeId: "custom-green" });
    expect(systemOf(config, user("user1", "OrgA")).themeId).toBe("custom-blue");
    expect(systemOf(config, user("user2", "OrgA")).themeId).toBe("light");
    expect(systemOf(config, user("user3", "OrgA")).themeId).toBe("dark");
    expect(systemOf(config, user("user4", "OrgA")).themeId).toBe("custom-green");

    // Admin changes, then removes, user 1's assignment.
    config = setUserAssignment(config, { organizationId: "OrgA", userId: "user1", themeType: SYSTEM, themeId: "custom-green" });
    expect(systemOf(config, user("user1", "OrgA")).themeId).toBe("custom-green");
    config = removeUserAssignment(config, { organizationId: "OrgA", userId: "user1", themeType: SYSTEM });
    expect(systemOf(config, user("user1", "OrgA"))).toMatchObject({ themeId: "light", source: SOURCES.PERSONAL });
    // System assignments never affect the Chart Theme.
    expect(chartOf(config, user("user1", "OrgA")).themeId).toBe("default");
  });
});

describe("Data Theme follows Branding", () => {
  const blue = { ...duplicateTheme(LIGHT_THEME, "Corporate Blue"), id: "blue", ownerOrganizationId: "OrgA" };
  const alice = user("alice", "OrgA");
  const base = setOrganizationDefault(upsertTheme(createDefaultThemeConfig(), SYSTEM, blue), "OrgA", SYSTEM, "blue");

  test("Light, Dark, Helical Insight Theme and custom themes bring their own Data Theme", () => {
    const pairs = { light: "default", dark: "dark", "helical-insight": "helical-insight" };
    Object.entries(pairs).forEach(([system, chart]) =>
      expect(chartOf(setUserPreference(base, "OrgA", "alice", SYSTEM, system), alice)).toMatchObject({ themeId: chart, followsBranding: true })
    );
    expect(chartOf(base, alice)).toMatchObject({ themeId: "data-blue", theme: { name: "Corporate Blue" }, followsBranding: true });
    expect(base.systemThemes[0].dataThemeId).toBe("data-blue");
    expect(chartOf(base, user("bob", "OrgB")).themeId).toBe("default");
  });

  test("both original themes have the exact name, change nothing and share one relationship", () => {
    const { system, chart } = resolveEffectiveThemes(setGlobalDefault(base, SYSTEM, "helical-insight"), null);
    expect([system.theme.name, chart.theme.name]).toEqual(["Helical Insight Theme", "Helical Insight Theme"]);
    expect(requiresThemeVariables(system.theme)).toBe(false);
    expect(resolveChartPalette(chart.theme)).toBeNull();
    expect(buildChartVariables(chart.theme)).toEqual({});
  });

  test("a manual Data Theme survives Branding changes, storage and is undone by following again", () => {
    let next = setOrganizationDefault(base, "OrgA", CHART, "helical-insight");
    next = setOrganizationDefault(next, "OrgA", SYSTEM, "dark");
    next = normalizeThemeConfig(JSON.parse(JSON.stringify(next))).config;
    expect(chartOf(next, alice)).toMatchObject({ themeId: "helical-insight", followsBranding: false });
    expect(systemOf(next, alice).themeId).toBe("dark");
    next = normalizeThemeConfig(setOrganizationDefault(next, "OrgA", CHART, FOLLOW_BRANDING)).config;
    expect(chartOf(next, alice)).toMatchObject({ themeId: "dark", followsBranding: true });
  });

  test("configurations saved before the option keep a chosen Data Theme, others follow", () => {
    const load = (chartThemeId) =>
      normalizeThemeConfig({ schemaVersion: 2, globalDefaults: { systemThemeId: "dark", chartThemeId } }).config.globalDefaults.followBrandingTheme;
    expect([load("palette-vivid"), load("default")]).toEqual([false, true]);
  });

  test("a Data Theme belongs to the owner of its Branding theme and goes with it", () => {
    expect(findAvailableTheme(base, CHART, "OrgA", "data-blue").name).toBe("Corporate Blue");
    expect(findAvailableTheme(base, CHART, "OrgB", "data-blue")).toBeNull();
    const manual = setOrganizationDefault(base, "OrgA", CHART, "data-blue");
    expect(removeTheme(manual, SYSTEM, "blue").organizations.OrgA).toMatchObject({ defaultChartThemeId: null, followBrandingTheme: null });
  });

  test("mandatory Branding: a user's own Data Theme does not apply, an administrator's assignment does", () => {
    let next = setUserPreference(base, "OrgA", "alice", CHART, "palette-vivid");
    expect(chartOf(next, alice).themeId).toBe("palette-vivid");
    next = setOrganizationUserOverride(next, "OrgA", false);
    expect(chartOf(next, alice).themeId).toBe("data-blue");
    next = setUserAssignment(next, { organizationId: "OrgA", userId: "alice", themeType: CHART, themeId: "palette-paired" });
    expect(chartOf(next, alice).themeId).toBe("palette-paired");
  });
});
