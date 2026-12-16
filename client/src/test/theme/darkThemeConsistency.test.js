import { applyThemes, setThemingEnabled } from "../../theme/applyTheme";
import { BUILT_IN_THEMES, DARK_THEME, LIGHT_THEME } from "../../theme/presets";
import { DEFAULT_CHART_THEME, reportPaletteThemeId, REPORT_PALETTE_THEMES } from "../../theme/chartThemes";
import { buildCssVariables, COLOR_TOKENS } from "../../theme/themeTokens";
import { tableTextColor, themeColor, themeStyle } from "../../theme/themeStyle";
import colorRoles from "../../theme/colorRoles";
import {
  getChartTextColor,
  getG2ThemeOverrides,
  getS2ThemeCfg,
  getTableTextColor,
  withChartTheme,
} from "../../theme/chartTheme";
import { applyIbCompactPlotTheme } from "../../components/hi-instant-bi/utils/ib-plot-theme";

// What G2's View#theme(object) does with an object theme (G2 4.x).
const { createTheme } = require("@antv/g2/lib/theme/util/create-theme");

const { contrastRatio } = colorRoles;
const root = () => document.documentElement;
const dark = buildCssVariables(DARK_THEME);
const v = (name) => dark[`--hi-${name}`];

const useLight = () => applyThemes({ systemTheme: LIGHT_THEME, chartTheme: DEFAULT_CHART_THEME });
const useDark = (chartTheme = DEFAULT_CHART_THEME) => applyThemes({ systemTheme: DARK_THEME, chartTheme });

beforeEach(() => setThemingEnabled(true));
afterAll(useLight);

describe("Dark theme: WCAG AA contrast of semantic tokens", () => {
  // [text token, background token]; normal-size text needs 4.5:1.
  const TEXT_PAIRS = [
    ["text-primary", "bg-app"],
    ["text-primary", "bg-surface"],
    ["text-primary", "bg-subtle"],
    ["text-primary", "bg-muted"],
    ["text-primary", "bg-hover"],
    ["text-primary", "bg-selected"],
    ["text-secondary", "bg-app"],
    ["text-secondary", "bg-surface"],
    ["text-secondary", "bg-subtle"],
    ["text-secondary", "bg-muted"],
    ["link-color", "bg-surface"],
    ["header-text", "header-bg"],
    ["sidebar-text", "sidebar-bg"],
    ["sidebar-text", "sidebar-active-bg"],
    ["table-text", "table-bg"],
    ["table-text", "table-row-hover"],
    ["table-text", "bg-selected"],
    ["table-header-text", "table-header-bg"],
    ["btn-text", "btn-bg"],
    ["input-text", "input-bg"],
    ["input-placeholder", "input-bg"],
    ["text-primary", "modal-bg"],
    ["text-primary", "drawer-bg"],
    ["text-primary", "dropdown-bg"],
    ["text-primary", "popover-bg"],
    ["tooltip-text", "tooltip-bg"],
    ["editor-text", "editor-bg"],
    ["primary-color", "bg-surface"],
    ["success-color", "bg-surface"],
    ["warning-color", "bg-surface"],
  ];

  test.each(TEXT_PAIRS)("%s on %s >= 4.5:1", (fg, bg) => {
    expect(v(fg)).toBeTruthy();
    expect(v(bg)).toBeTruthy();
    expect(contrastRatio(v(fg), v(bg))).toBeGreaterThanOrEqual(4.5);
  });

  test("error color keeps at least the 3:1 needed for icons and large text (it is also the danger-button background)", () => {
    expect(contrastRatio(v("error-color"), v("bg-surface"))).toBeGreaterThanOrEqual(3);
  });

  test("chart text, legend and tooltip colors derived for the Default Data Theme are readable", () => {
    useDark();
    const style = root().style;
    const chart = (name) => style.getPropertyValue(`--hi-chart-${name}`);
    expect(contrastRatio(chart("text"), chart("background"))).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(chart("legend-text"), chart("background"))).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(chart("tooltip-text"), chart("tooltip-bg"))).toBeGreaterThanOrEqual(4.5);
  });
});

describe("Table text token", () => {
  test("is a theme token on every built-in theme and becomes --hi-table-text", () => {
    expect(COLOR_TOKENS).toContain("tableText");
    BUILT_IN_THEMES.forEach((theme) => {
      expect(theme.colors.tableText).toBeTruthy();
      expect(buildCssVariables(theme)["--hi-table-text"]).toBe(theme.colors.tableText);
    });
  });

  test("themes saved before the token existed fall back to their primary text color", () => {
    const { tableText, ...older } = DARK_THEME.colors;
    const vars = buildCssVariables({ ...DARK_THEME, colors: older });
    expect(vars["--hi-table-text"]).toBe(DARK_THEME.colors.textPrimary);
  });

  test("inline helpers keep the Light color as the fallback", () => {
    expect(tableTextColor("#000000")).toBe("var(--hi-table-text, #000000)");
    expect(tableTextColor()).toBe("var(--hi-table-text, #000000)");
    expect(themeColor("fg", "#000")).toBe("var(--hi-text-primary, #000)");
    expect(themeStyle({ background: "#fff", color: "#333" })).toEqual({
      background: "var(--hi-bg-surface, #fff)",
      color: "var(--hi-text-primary, #333)",
    });
  });
});

describe("Library-drawn text (S2 / Muze / G2) follows the theme", () => {
  test("Light + Default: every helper returns the original color, so Light renders as before", () => {
    useLight();
    expect(getTableTextColor("#000000")).toBe("#000000");
    expect(getChartTextColor("#000")).toBe("#000");
    expect(getG2ThemeOverrides()).toBeNull();
    const theme = { styleSheet: { axisLabelFontSize: 10 } };
    expect(withChartTheme(theme)).toBe(theme);
    expect(withChartTheme(undefined)).toBeUndefined();
  });

  test("Dark: table body text (S2 data cells, grid text) uses the Table text token, not black", () => {
    useDark();
    expect(getTableTextColor("#000000")).toBe(v("table-text"));
    expect(contrastRatio(getTableTextColor("#000000"), v("table-bg"))).toBeGreaterThanOrEqual(4.5);
    const cfg = getS2ThemeCfg({ name: "gray" });
    expect(cfg.theme.dataCell.text.fill).toBe(v("table-text"));
    expect(cfg.theme.colCell.text.fill).toBe(v("table-header-text"));
  });

  test("Dark: chart value labels use the chart text color", () => {
    useDark();
    expect(getChartTextColor("#000")).toBe(root().style.getPropertyValue("--hi-chart-text"));
    expect(getChartTextColor("#000")).not.toBe("#000");
  });

  test("an object G2 theme would otherwise fall back to G2's light text colors", () => {
    useDark();
    // Root cause of dark text in Instant BI charts: G2 builds object themes
    // from its LIGHT style sheet.
    const plain = createTheme({ styleSheet: { axisLabelFontSize: 10 } });
    const themed = createTheme(withChartTheme({ styleSheet: { axisLabelFontSize: 10 } }));
    const darkLabel = getG2ThemeOverrides().styleSheet.axisLabelFillColor;
    expect(darkLabel).toBe(root().style.getPropertyValue("--hi-chart-text"));
    expect(plain.components.axis.common.label.style.fill).not.toBe(darkLabel);
    expect(themed.components.axis.common.label.style.fill).toBe(darkLabel);
    expect(themed.components.axis.common.label.style.fontSize).toBe(10);
  });

  test("Instant BI plots keep their compact font sizes and get the dark chart text and Data Theme palette", () => {
    const palette = REPORT_PALETTE_THEMES.find((theme) => theme.id === reportPaletteThemeId("Paired"));
    useDark(palette);
    const config = applyIbCompactPlotTheme({ theme: { styleSheet: { labelFontSize: 14 } } }, { plotName: "Column" });
    const sheet = config.theme.styleSheet;
    expect(sheet.axisLabelFontSize).toBe(10);
    expect(sheet.axisLabelFillColor).toBe(root().style.getPropertyValue("--hi-chart-text"));
    expect(sheet.legendItemNameFillColor).toBeTruthy();
    expect(config.theme.colors10).toEqual(getG2ThemeOverrides().colors10);
    expect(config.theme.colors10.length).toBeGreaterThan(0);
  });

  test("Instant BI plots in Light keep exactly their previous theme object", () => {
    useLight();
    const config = applyIbCompactPlotTheme({}, { plotName: "Column" });
    expect(Object.keys(config.theme)).toEqual(["styleSheet"]);
    expect(config.theme.styleSheet.axisLabelFillColor).toBeUndefined();
  });
});

describe("Switching Light <-> Dark leaves nothing stale", () => {
  test("Dark -> Light removes every --hi-* variable and restores library defaults", () => {
    useDark();
    expect(root().style.getPropertyValue("--hi-table-text")).toBe(v("table-text"));
    expect(getTableTextColor("#000000")).not.toBe("#000000");
    useLight();
    expect(Array.from(root().style).filter((name) => name.startsWith("--hi-"))).toEqual([]);
    expect(getTableTextColor("#000000")).toBe("#000000");
    expect(getChartTextColor("#000")).toBe("#000");
    expect(getS2ThemeCfg({ name: "gray" })).toEqual({ name: "gray" });
  });

  test("Light -> Dark -> Dark with another Data Theme updates chart colors, table text stays themed", () => {
    useLight();
    useDark();
    const before = getG2ThemeOverrides();
    const palette = REPORT_PALETTE_THEMES.find((theme) => theme.id === reportPaletteThemeId("Vivid"));
    useDark(palette);
    const after = getG2ThemeOverrides();
    expect(after.colors10).toBeTruthy();
    expect(before.colors10).toBeUndefined();
    expect(getTableTextColor("#000000")).toBe(v("table-text"));
  });
});
