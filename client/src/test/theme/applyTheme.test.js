import {
  CHART_THEMED_CLASS,
  DARK_CLASS,
  THEMED_CLASS,
  applyTheme,
  applyThemes,
  setThemingEnabled,
} from "../../theme/applyTheme";
import { DARK_THEME, LIGHT_THEME } from "../../theme/presets";
import { DEFAULT_CHART_THEME, LIGHT_CHART_CSS_FALLBACKS } from "../../theme/chartThemes";
import { duplicateTheme } from "../../theme/themeIO";
import { buildCssVariables, isDarkTheme, COLOR_TOKENS } from "../../theme/themeTokens";
import { themeColor, themeStyle } from "../../theme/themeStyle";
import colorRoles from "../../theme/colorRoles";
import {
  getChartStyleSheet,
  getChartThemeKey,
  getGlobalChartPalette,
  getS2ThemeCfg,
  syncG2DefaultTheme,
} from "../../theme/chartTheme";

const root = () => document.documentElement;
const hiVars = () => Array.from(root().style).filter((name) => name.startsWith("--hi-"));
const chartVarNames = () => hiVars().filter((name) => name.startsWith("--hi-chart-"));

const chartTheme = (overrides = {}) => ({
  id: "chart-test",
  name: "Test",
  type: "chart",
  colors: {},
  palette: { source: "default", colors: [] },
  ...overrides,
});

const reset = () => applyThemes({ systemTheme: LIGHT_THEME, chartTheme: DEFAULT_CHART_THEME });

describe("applyThemes: System Theme", () => {
  beforeEach(() => {
    setThemingEnabled(true);
    reset();
  });

  test("Light + Default writes no variables or classes, so the static styles are untouched", () => {
    expect(hiVars()).toEqual([]);
    expect(root().classList.contains(THEMED_CLASS)).toBe(false);
    expect(root().classList.contains(CHART_THEMED_CLASS)).toBe(false);
    expect(root().hasAttribute("data-hi-theme")).toBe(false);
  });

  test("Dark sets every token, the themed/dark classes and color-scheme", () => {
    applyTheme(DARK_THEME);
    Object.entries(buildCssVariables(DARK_THEME)).forEach(([name, value]) => {
      expect(root().style.getPropertyValue(name)).toBe(String(value));
    });
    expect(root().classList.contains(THEMED_CLASS)).toBe(true);
    expect(root().classList.contains(DARK_CLASS)).toBe(true);
    expect(root().getAttribute("data-hi-theme")).toBe("dark");
    expect(root().style.getPropertyValue("color-scheme")).toBe("dark");
  });

  test("switching back to Light removes everything it added", () => {
    applyTheme(DARK_THEME);
    reset();
    expect(hiVars()).toEqual([]);
    expect(root().classList.contains(THEMED_CLASS)).toBe(false);
    expect(root().classList.contains(DARK_CLASS)).toBe(false);
  });

  test("a light-based custom theme is themed but not dark; secondary color and density apply", () => {
    const custom = duplicateTheme(LIGHT_THEME, "Brand");
    custom.colors.primary = "#722ed1";
    custom.colors.secondary = "#eb2f96";
    custom.appearance.density = "compact";
    applyTheme(custom);
    expect(root().style.getPropertyValue("--hi-primary-color")).toBe("#722ed1");
    expect(root().style.getPropertyValue("--hi-secondary-color")).toBe("#eb2f96");
    expect(root().classList.contains("hi-density-compact")).toBe(true);
    expect(root().style.getPropertyValue("--hi-space-2")).not.toBe("");
    expect(root().classList.contains(THEMED_CLASS)).toBe(true);
    expect(root().classList.contains(DARK_CLASS)).toBe(false);
    reset();
    expect(root().classList.contains("hi-density-compact")).toBe(false);
  });

  test("never touches dir, lang or the RTL classes", () => {
    root().setAttribute("dir", "rtl");
    root().setAttribute("lang", "ar");
    root().classList.add("hi-rtl");
    applyThemes({ systemTheme: DARK_THEME, chartTheme: chartTheme({ colors: { background: "#000000" } }) });
    reset();
    expect(root().getAttribute("dir")).toBe("rtl");
    expect(root().getAttribute("lang")).toBe("ar");
    expect(root().classList.contains("hi-rtl")).toBe(true);
    root().removeAttribute("dir");
    root().removeAttribute("lang");
    root().classList.remove("hi-rtl");
  });

  test("is a no-op on the page when theming is disabled (embed mode)", () => {
    setThemingEnabled(false);
    applyTheme(DARK_THEME);
    expect(hiVars()).toEqual([]);
    expect(root().classList.contains(THEMED_CLASS)).toBe(false);
    setThemingEnabled(true);
  });
});

describe("applyThemes: System and Chart Themes are independent", () => {
  beforeEach(() => {
    setThemingEnabled(true);
    reset();
  });
  afterAll(reset);

  test("a Chart Theme on Light does not theme the application", () => {
    applyThemes({ systemTheme: LIGHT_THEME, chartTheme: chartTheme({ colors: { background: "#101010" } }) });
    expect(root().classList.contains(THEMED_CLASS)).toBe(false);
    expect(root().classList.contains(CHART_THEMED_CLASS)).toBe(true);
    expect(root().getAttribute("data-hi-chart-theme")).toBe("chart-test");
    expect(root().style.getPropertyValue("--hi-chart-background")).toBe("#101010");
    // Unset chart colors keep today's light look.
    expect(root().style.getPropertyValue("--hi-chart-grid")).toBe(LIGHT_CHART_CSS_FALLBACKS["--hi-chart-grid"]);
    expect(hiVars().every((name) => name.startsWith("--hi-chart-"))).toBe(true);
  });

  test("a palette-only Chart Theme writes no chart CSS variables", () => {
    applyThemes({ systemTheme: LIGHT_THEME, chartTheme: chartTheme({ palette: { source: "custom", colors: ["#111111", "#222222"] } }) });
    expect(chartVarNames()).toEqual([]);
    expect(getGlobalChartPalette()).toEqual(["#111111", "#222222"]);
    expect(getChartThemeKey()).not.toBe("light|default");
  });

  test("Dark System Theme with the Default Chart Theme: charts follow automatically", () => {
    applyThemes({ systemTheme: DARK_THEME, chartTheme: DEFAULT_CHART_THEME });
    const vars = buildCssVariables(DARK_THEME);
    expect(root().style.getPropertyValue("--hi-chart-text")).toBe(vars["--hi-text-secondary"]);
    expect(getGlobalChartPalette()).toBeNull();
  });

  test("changing the Chart Theme leaves System variables untouched", () => {
    applyThemes({ systemTheme: DARK_THEME, chartTheme: DEFAULT_CHART_THEME });
    const before = root().style.getPropertyValue("--hi-bg-surface");
    applyThemes({ systemTheme: DARK_THEME, chartTheme: chartTheme({ colors: { background: "#123456" } }) });
    expect(root().style.getPropertyValue("--hi-bg-surface")).toBe(before);
    expect(root().style.getPropertyValue("--hi-chart-background")).toBe("#123456");
  });
});

describe("built-in presets", () => {
  test("define every color token with a valid color", () => {
    [LIGHT_THEME, DARK_THEME].forEach((theme) => {
      COLOR_TOKENS.forEach((token) => {
        expect(colorRoles.parseColor(theme.colors[token])).not.toBeNull();
      });
    });
    expect(isDarkTheme(DARK_THEME)).toBe(true);
    expect(isDarkTheme(LIGHT_THEME)).toBe(false);
    expect(DARK_THEME.type).toBe("system");
  });

  test("Dark meets WCAG AA for primary text pairs", () => {
    const c = DARK_THEME.colors;
    const pairs = [
      [c.textPrimary, c.appBg],
      [c.textPrimary, c.surfaceBg],
      [c.textSecondary, c.surfaceBg],
      [c.textPrimary, c.subtleBg],
      [c.headerText, c.headerBg],
      [c.sidebarText, c.sidebarBg],
      [c.tableHeaderText, c.tableHeaderBg],
      [c.inputText, c.inputBg],
      [c.buttonText, c.buttonBg],
      [c.tooltipText, c.tooltipBg],
      [c.editorText, c.editorBg],
      [c.linkColor, c.surfaceBg],
    ];
    pairs.forEach(([fg, bg]) => {
      expect(fg).toBeTruthy();
      expect(bg).toBeTruthy();
      expect(colorRoles.contrastRatio(fg, bg)).toBeGreaterThanOrEqual(4.5);
    });
  });
});

describe("chart library integration (report colors keep precedence)", () => {
  beforeEach(() => {
    setThemingEnabled(true);
    reset();
  });
  afterAll(reset);

  test("Light + Default keeps library defaults: no palette, no style sheet, S2 config unchanged", () => {
    expect(getGlobalChartPalette()).toBeNull();
    expect(getChartStyleSheet()).toBeNull();
    const cfg = { name: "gray" };
    expect(getS2ThemeCfg(cfg)).toBe(cfg);
    expect(getChartThemeKey()).toBe("light|default");
  });

  test("dark System Theme adds S2 cell overrides while keeping the original theme name", () => {
    applyTheme(DARK_THEME);
    const cfg = getS2ThemeCfg({ name: "gray" });
    expect(cfg.name).toBe("gray");
    expect(cfg.theme.dataCell.cell.backgroundColor).toBe(buildCssVariables(DARK_THEME)["--hi-card-bg"] || buildCssVariables(DARK_THEME)["--hi-bg-surface"]);
    expect(cfg.theme.colCell.cell.backgroundColor).toBe(buildCssVariables(DARK_THEME)["--hi-table-header-bg"]);
  });

  test("a Chart Theme on Light styles only S2 data cells", () => {
    applyThemes({ systemTheme: LIGHT_THEME, chartTheme: chartTheme({ colors: { background: "#fafafa", axisLabel: "#333333" } }) });
    const cfg = getS2ThemeCfg({ name: "default" });
    expect(cfg.theme.dataCell.cell.backgroundColor).toBe("#fafafa");
    expect(cfg.theme.dataCell.text.fill).toBe("#333333");
    expect(cfg.theme.colCell).toBeUndefined();
  });

  test("syncG2DefaultTheme only changes G2's 'default' theme and restores the original", () => {
    const original = { name: "original" };
    const custom = { name: "report-custom-theme" };
    const registry = { default: original, "custom-theme": custom };
    const G2 = {
      getTheme: (name) => registry[name],
      registerTheme: jest.fn((name, cfg) => {
        registry[name] = cfg;
      }),
    };
    syncG2DefaultTheme(G2);
    expect(registry.default).toBe(original);

    applyThemes({ systemTheme: LIGHT_THEME, chartTheme: chartTheme({ palette: { source: "gradient", gradient: { from: "#000000", to: "#ffffff", steps: 4 } } }) });
    syncG2DefaultTheme(G2);
    expect(registry.default.colors10).toHaveLength(4);
    expect(registry["custom-theme"]).toBe(custom);
    expect(G2.registerTheme.mock.calls.every(([name]) => name === "default")).toBe(true);

    applyTheme(DARK_THEME);
    syncG2DefaultTheme(G2);
    expect(registry.default.styleSheet).toBeDefined();
    expect(registry.default.colors10).toBeUndefined();

    reset();
    syncG2DefaultTheme(G2);
    expect(registry.default).toBe(original);
  });
});

describe("themeStyle helpers (inline styles)", () => {
  test("wrap known colors and keep the original as fallback", () => {
    expect(themeColor("bg", "white")).toBe("var(--hi-bg-surface, white)");
    expect(themeColor("fg", "#f5222d")).toBe("#f5222d");
    expect(themeStyle({ background: "#fafafa", border: "1px solid #d9d9d9", width: 10, color: "#fff" })).toEqual({
      background: "var(--hi-bg-subtle, #fafafa)",
      border: "1px solid var(--hi-border-color, #d9d9d9)",
      width: 10,
      color: "#fff",
    });
    expect(themeStyle(null)).toBeNull();
  });
});
