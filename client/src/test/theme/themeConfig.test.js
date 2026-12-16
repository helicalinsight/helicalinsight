import { DARK_THEME, LIGHT_THEME } from "../../theme/presets";
import {
  THEME_CONFIG_SCHEMA_VERSION,
  THEME_TYPES,
  createDefaultThemeConfig,
  normalizeId,
  normalizeThemeConfig,
  resetConfiguration,
  resetOrganization,
  setOrganizationDefault,
  setReportPaletteOverride,
  setUserAssignment,
  upsertTheme,
  userKey,
} from "../../theme/themeConfig";
import { duplicateTheme, exportThemes, importThemes, validateTheme } from "../../theme/themeIO";
import {
  BUILT_IN_CHART_THEMES,
  REPORT_PALETTE_THEMES,
  reportPaletteThemeId,
  buildGradientColors,
  resolveChartPalette,
  validateChartTheme,
  MAX_PALETTE_COLORS,
} from "../../theme/chartThemes";

const { SYSTEM, CHART } = THEME_TYPES;

describe("theme configuration (schema v2)", () => {
  test("defaults: Light System Theme and Default Chart Theme globally, nothing else", () => {
    const config = createDefaultThemeConfig();
    expect(config.schemaVersion).toBe(THEME_CONFIG_SCHEMA_VERSION);
    expect(config.globalDefaults).toEqual({ systemThemeId: "light", chartThemeId: "default", followBrandingTheme: true, overrideReportPalettes: false });
    expect(config.organizations).toEqual({});
    expect(config.users).toEqual({});
    expect(config.assignments).toEqual([]);
    expect(JSON.parse(JSON.stringify(config))).toEqual(config);
  });

  test("normalizeId treats empty and 'Null' organizations as none", () => {
    ["", "  ", "Null", "null", "undefined", null, undefined].forEach((value) => expect(normalizeId(value)).toBeNull());
    expect(normalizeId(" OrgA ")).toBe("OrgA");
    expect(userKey("Org A", "a::b")).not.toBe(userKey("Org", "A::a::b"));
  });

  test("invalid or corrupted data falls back to safe defaults", () => {
    expect(normalizeThemeConfig("garbage").status).toBe("reset");
    expect(normalizeThemeConfig([1, 2]).config).toEqual(createDefaultThemeConfig());
    const { config, status } = normalizeThemeConfig({
      schemaVersion: 2,
      globalDefaults: { systemThemeId: 42 },
      systemThemes: [null, 42, { id: "light", name: "shadow" }, { id: "x", name: "Ok", colors: { primary: "nope" } }],
      chartThemes: [{ id: "c1", name: "C", palette: { source: "custom", colors: ["#123456", ["javascript", "alert(1)"].join(":")] } }],
      organizations: { a: { organizationId: "" }, b: { organizationId: "OrgB", defaultSystemThemeId: "dark" } },
      users: { bad: { userId: "" }, ok: { userId: "u", organizationId: "Null", personalSystemThemeId: "dark" } },
      assignments: [{ scope: "USER", themeType: "SYSTEM", themeId: "dark" }, { scope: "NOPE" }, null],
    });
    expect(status).toBe("ok");
    expect(config.globalDefaults.systemThemeId).toBe("light");
    // Built-in ids cannot be shadowed; invalid colors fall back to the preset.
    expect(config.systemThemes.map((t) => t.id)).toEqual(["x"]);
    expect(config.systemThemes[0].colors.primary).toBe(LIGHT_THEME.colors.primary);
    expect(config.chartThemes[0].palette.colors).toEqual(["#123456"]);
    expect(Object.keys(config.organizations)).toEqual(["OrgB"]);
    expect(Object.values(config.users)).toEqual([
      { userId: "u", organizationId: null, personalSystemThemeId: "dark", personalChartThemeId: null, followBrandingTheme: null },
    ]);
    // A USER assignment without a user is dropped.
    expect(config.assignments).toEqual([]);
  });

  test("a newer schema is reported as unsupported, never guessed", () => {
    const { config, status } = normalizeThemeConfig({ schemaVersion: 99, globalDefaults: { systemThemeId: "dark" } });
    expect(status).toBe("unsupported");
    expect(config.globalDefaults.systemThemeId).toBe("light");
  });

  test("migrates v1 (single active theme, palettes inside themes)", () => {
    const legacy = { ...duplicateTheme(DARK_THEME, "Legacy"), id: "custom-legacy" };
    delete legacy.type;
    legacy.chart = { palette: "custom", customColors: ["#111111", "#222222"] };
    const { config, status } = normalizeThemeConfig({ version: 1, activeThemeId: "custom-legacy", customThemes: [legacy] });
    expect(status).toBe("migrated");
    expect(config.systemThemes.map((t) => t.id)).toEqual(["custom-legacy"]);
    expect(config.globalDefaults.systemThemeId).toBe("custom-legacy");
    expect(config.chartThemes).toHaveLength(1);
    expect(config.chartThemes[0].palette.colors).toEqual(["#111111", "#222222"]);
    expect(config.globalDefaults.chartThemeId).toBe(config.chartThemes[0].id);
    expect(normalizeThemeConfig({ version: 1, activeThemeId: "dark", customThemes: [] }).config.globalDefaults.systemThemeId).toBe("dark");
  });

  test("built-in themes are protected", () => {
    const config = createDefaultThemeConfig();
    expect(() => upsertTheme(config, SYSTEM, { ...LIGHT_THEME, name: "Hacked" })).toThrow("THEME_BUILT_IN_READ_ONLY");
    expect(() => upsertTheme(config, CHART, { id: "default", name: "Hacked", type: "chart" })).toThrow("THEME_BUILT_IN_READ_ONLY");
  });

  test("invalid themes are rejected with details", () => {
    let error = null;
    try {
      upsertTheme(createDefaultThemeConfig(), SYSTEM, { id: "x", name: " " });
    } catch (e) {
      error = e;
    }
    expect(error?.message).toBe("THEME_INVALID");
    expect(error?.details).toContain("Theme name is required.");
  });

  test("organization assignments and defaults are kept separate from theme definitions", () => {
    let config = upsertTheme(createDefaultThemeConfig(), SYSTEM, { ...duplicateTheme(DARK_THEME, "Brand"), id: "brand" });
    config = setOrganizationDefault(config, "OrgA", SYSTEM, "brand");
    config = setUserAssignment(config, { organizationId: "OrgA", userId: "alice", themeType: SYSTEM, themeId: "brand" });
    config = setUserAssignment(config, { organizationId: "OrgA", userId: "alice", themeType: SYSTEM, themeId: "dark" });
    expect(config.assignments).toHaveLength(1);
    expect(config.assignments[0]).toMatchObject({ scope: "USER", organizationId: "OrgA", userId: "alice", themeId: "dark", isActive: true });
    expect(config.systemThemes[0]).not.toHaveProperty("assignments");

    const orgReset = resetOrganization(config, "OrgA");
    expect(orgReset.organizations).toEqual({});
    expect(orgReset.assignments).toEqual([]);
    expect(orgReset.systemThemes).toHaveLength(1);

    expect(resetConfiguration(config).systemThemes).toHaveLength(1);
    expect(resetConfiguration(config, { clearCustomThemes: true }).systemThemes).toHaveLength(0);
  });
});

describe("theme import / export / validation", () => {
  test("round-trips System and Chart Themes", () => {
    const system = duplicateTheme(DARK_THEME, "Exported");
    const { theme: chart } = validateChartTheme({ name: "Bars", palette: { source: "custom", colors: ["#111111"] } });
    const result = importThemes(exportThemes({ systemThemes: [system], chartThemes: [chart] }));
    expect(result.errors).toEqual([]);
    expect(result.systemThemes[0].colors).toEqual(system.colors);
    expect(result.chartThemes[0].palette.colors).toEqual(["#111111"]);
  });

  test("rejects invalid files and reports invalid colors", () => {
    expect(importThemes("not json").errors[0]).toMatch(/JSON/);
    expect(importThemes(JSON.stringify({ hello: 1 })).errors[0]).toMatch(/No themes/);
    const bad = importThemes(JSON.stringify({ themes: [{ name: "Bad", colors: { primary: ["javascript", "alert(1)"].join(":") } }] }));
    expect(bad.systemThemes).toHaveLength(0);
    expect(bad.errors[0]).toMatch(/Invalid color/);
    expect(importThemes(JSON.stringify({ version: 99, systemThemes: [] })).errors[0]).toMatch(/version/);
  });

  test("imported built-in ids get a new id and owner metadata is cleared", () => {
    const { systemThemes } = importThemes(JSON.stringify({ themes: [{ ...DARK_THEME, ownerOrganizationId: "OrgX" }] }));
    expect(systemThemes[0].id).not.toBe("dark");
    expect(systemThemes[0].ownerOrganizationId).toBeNull();
  });

  test("sanitizes appearance values, including density", () => {
    const { theme, errors } = validateTheme({
      name: "x",
      appearance: { fontFamily: "url(evil)", fontSize: 99, borderRadius: -5, density: "huge" },
    });
    expect(theme.appearance).toEqual({ fontFamily: "questrialregular", fontSize: 18, borderRadius: 0, density: "default" });
    expect(errors.length).toBeGreaterThan(0);
    expect(validateTheme({ name: "y", appearance: { density: "compact" } }).theme.appearance.density).toBe("compact");
  });

  test("chart palettes: custom, named, gradient and limits", () => {
    const tooMany = Array.from({ length: 30 }, () => "#123456");
    expect(validateChartTheme({ name: "x", palette: { source: "custom", colors: tooMany } }).theme.palette.colors).toHaveLength(MAX_PALETTE_COLORS);
    expect(validateChartTheme({ name: "x", palette: { source: "named", name: "nope" } }).theme.palette.source).toBe("default");
    const gradient = buildGradientColors({ from: "#000000", to: "#ffffff", steps: 3 });
    expect(gradient).toHaveLength(3);
    expect(gradient[0].toLowerCase()).toMatch(/#000000|rgb\(0, 0, 0\)/);
    expect(resolveChartPalette({ palette: { source: "default" } })).toBeNull();
    expect(resolveChartPalette({ palette: { source: "gradient", gradient: { from: "#000", to: "#fff", steps: 5 } } })).toHaveLength(5);
  });
});

describe("Data Themes from the existing HReports palettes", () => {
  const { defaultColorPaletteSchemes } = require("../../components/hi-reports/hi-viz-area/ant-charts/constants");
  const registry = Object.entries(defaultColorPaletteSchemes).flatMap(([group, palettes]) =>
    Object.entries(palettes).map(([name, colors]) => ({ group, name, colors }))
  );

  test("one built-in Data Theme per registry palette, referencing it by name (no copied colors)", () => {
    expect(REPORT_PALETTE_THEMES).toHaveLength(registry.length);
    expect(new Set(REPORT_PALETTE_THEMES.map((theme) => theme.id)).size).toBe(registry.length);
    registry.forEach(({ group, name, colors }) => {
      const theme = REPORT_PALETTE_THEMES.find((x) => x.id === reportPaletteThemeId(name));
      expect(theme).toMatchObject({ name, paletteGroup: group, builtIn: true, reportPalette: true, type: "chart" });
      expect(theme.palette).toMatchObject({ source: "named", name, colors: [] });
      expect(resolveChartPalette(theme)).toEqual(colors);
    });
    expect(BUILT_IN_CHART_THEMES[0].id).toBe("default");
  });

  test("palette themes are protected and can be defaults; stored ids survive normalization", () => {
    const id = reportPaletteThemeId("Paired");
    expect(() => upsertTheme(createDefaultThemeConfig(), CHART, { id, name: "x", type: "chart" })).toThrow("THEME_BUILT_IN_READ_ONLY");
    const { config } = normalizeThemeConfig({ schemaVersion: 2, globalDefaults: { systemThemeId: "dark", chartThemeId: id } });
    expect(config.globalDefaults).toEqual({ systemThemeId: "dark", chartThemeId: id, followBrandingTheme: false, overrideReportPalettes: false });
  });

  test("the report palette override is optional, boolean and off by default", () => {
    expect(normalizeThemeConfig({ schemaVersion: 2, globalDefaults: { overrideReportPalettes: "yes" } }).config.globalDefaults.overrideReportPalettes).toBe(false);
    expect(normalizeThemeConfig({ schemaVersion: 2, globalDefaults: { overrideReportPalettes: true } }).config.globalDefaults.overrideReportPalettes).toBe(true);
    const on = setReportPaletteOverride(createDefaultThemeConfig(), true);
    expect(on.globalDefaults).toMatchObject({ overrideReportPalettes: true, chartThemeId: "default", systemThemeId: "light" });
    expect(setReportPaletteOverride(on, false).globalDefaults.overrideReportPalettes).toBe(false);
  });
});
