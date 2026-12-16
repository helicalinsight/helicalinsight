import { BRAND_COLOR_TOKENS, brandColorsOf, createCustomTheme, dataThemeOf, paletteBrandColors, withBase, withBrandColors, withPalette, withSurface } from "../../theme/branding";
import { DARK_THEME, LIGHT_THEME } from "../../theme/presets";
import { validateTheme } from "../../theme/themeIO";
import { buildCssVariables } from "../../theme/themeTokens";
import colorRoles from "../../theme/colorRoles";
import { defaultColorPaletteSchemes } from "../../components/hi-reports/hi-viz-area/ant-charts/constants";

const { contrastRatio, toHex } = colorRoles;
const registry = Object.values(defaultColorPaletteSchemes).flatMap((group) => Object.entries(group));

describe("brand colors of the HReports palettes", () => {
  test.each(["light", "dark"])("every palette gives three of its own colors (%s)", (base) => {
    const before = JSON.stringify(defaultColorPaletteSchemes);
    registry.forEach(([name, colors]) => {
      const brand = paletteBrandColors(name, base);
      const own = colors.map(toHex);
      expect(Object.keys(brand)).toEqual(BRAND_COLOR_TOKENS);
      Object.values(brand).forEach((color) => expect(own).toContain(color));
      if (new Set(own).size >= 3) expect(new Set(Object.values(brand)).size).toBe(3);
    });
    expect(JSON.stringify(defaultColorPaletteSchemes)).toBe(before);
  });

  test("an unknown palette gives nothing", () => {
    expect(paletteBrandColors("No such palette", "light")).toBeNull();
  });
});

const custom = (base, brandColors = {}) => {
  const theme = createCustomTheme("custom-1", base);
  return withBrandColors(theme, { ...brandColorsOf(theme), ...brandColors });
};

describe("custom theme colors", () => {
  test("a new theme looks like its preset, and the preset's brand colors bring it back", () => {
    expect(custom("light").colors).toEqual(LIGHT_THEME.colors);
    expect(custom("dark").colors).toEqual(DARK_THEME.colors);
    const changed = custom("light", { primary: "#aa0055", secondary: "#5500aa" });
    expect(withBrandColors(changed, brandColorsOf(LIGHT_THEME)).colors).toEqual(LIGHT_THEME.colors);
  });

  test("each brand color reaches its own CSS variables", () => {
    const base = buildCssVariables(custom("light"));
    const changed = (token) => {
      const vars = buildCssVariables(custom("light", { [token]: "#aa0055" }));
      return Object.keys(vars).filter((name) => vars[name] !== base[name]).sort();
    };
    expect(changed("primary")).toEqual(
      expect.arrayContaining(["--hi-primary-color", "--hi-link-color", "--hi-bg-selected", "--hi-header-bg", "--hi-sidebar-bg"])
    );
    expect(changed("primary")).not.toContain("--hi-secondary-color");
    expect(changed("secondary")).toEqual(["--hi-btn-border", "--hi-btn-text", "--hi-secondary-color"]);
    expect(changed("tertiary")).toEqual(["--hi-tertiary-color"]);
  });

  test.each(["light", "dark"])("text derived from any brand color stays readable (%s)", (base) => {
    ["#ffff00", "#000000", "#ffffff", "#112233", "#a6cee3"].forEach((color) => {
      const vars = buildCssVariables(custom(base, { primary: color, secondary: color, tertiary: color }));
      expect(contrastRatio(vars["--hi-btn-text"], vars["--hi-btn-bg"])).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(vars["--hi-link-color"], vars["--hi-bg-surface"])).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(vars["--hi-header-text"], vars["--hi-header-bg"])).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(vars["--hi-text-primary"], vars["--hi-bg-selected"])).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(vars["--hi-primary-text"], vars["--hi-primary-color"])).toBeGreaterThanOrEqual(3);
    });
  });

  test("built-in themes keep white text on primary", () => {
    [LIGHT_THEME, DARK_THEME].forEach((theme) => expect(buildCssVariables(theme)["--hi-primary-text"]).toBe("#ffffff"));
  });

  test("older custom themes keep the colors that do not follow a changed brand color", () => {
    const older = { ...custom("light"), colors: { ...LIGHT_THEME.colors, headerBg: "#ffd6e7", buttonBg: "#eeeeee" } };
    expect(withBrandColors(older, { tertiary: "#aa0055" }).colors.headerBg).toBe("#ffd6e7");
    expect(withBrandColors(older, { secondary: "#aa0055" }).colors).toMatchObject({ headerBg: "#ffd6e7", buttonBg: "#eeeeee" });
  });

  test("Light to Dark: palette colors are picked again, chosen colors kept, untouched ones follow the preset", () => {
    expect(brandColorsOf(withBase(withPalette(custom("light"), "Vivid"), "dark"))).toEqual(paletteBrandColors("Vivid", "dark"));
    expect(brandColorsOf(withBase(custom("light", { secondary: "#aa0055" }), "dark"))).toEqual({
      ...brandColorsOf(DARK_THEME),
      secondary: "#aa0055",
    });
  });
});

describe("surface color", () => {
  test("pages, cards, panels and inputs follow; the preset's surface brings the preset back", () => {
    const theme = withSurface(custom("light"), "#fdf6e3");
    const vars = buildCssVariables(theme);
    ["--hi-bg-app", "--hi-bg-surface", "--hi-card-bg", "--hi-modal-bg", "--hi-input-bg", "--hi-table-bg"].forEach((name) =>
      expect(vars[name]).toBe("#fdf6e3")
    );
    expect(vars["--hi-bg-panel"]).not.toBe(LIGHT_THEME.colors.sidebarBg);
    expect(theme.colors).toMatchObject({ primary: LIGHT_THEME.colors.primary, tooltipBg: LIGHT_THEME.colors.tooltipBg });
    expect(withSurface(theme, "#ffffff").colors).toEqual(LIGHT_THEME.colors);
    expect(withSurface(withSurface(custom("dark"), "#102030"), DARK_THEME.colors.surfaceBg).colors).toEqual(DARK_THEME.colors);
  });

  test("a dark surface makes a dark theme and back; brand colors are kept", () => {
    const dark = withSurface(custom("light", { secondary: "#aa0055" }), "#102030");
    expect(dark).toMatchObject({ base: "dark", colors: { surfaceBg: "#102030", secondary: "#aa0055" } });
    expect(withSurface(dark, "#ffffff")).toMatchObject({ base: "light", colors: { surfaceBg: "#ffffff", secondary: "#aa0055" } });
  });

  test.each(["#fdf6e3", "#102030", "#000000", "#777777", "#8a8a8a", "#ff0000", "#ffff00"])("text stays readable on %s", (surface) => {
    const vars = buildCssVariables(withSurface(custom("light"), surface));
    [["--hi-text-primary", "--hi-bg-surface"], ["--hi-btn-text", "--hi-btn-bg"], ["--hi-link-color", "--hi-bg-surface"]].forEach(([text, background]) =>
      expect(contrastRatio(vars[text], vars[background])).toBeGreaterThanOrEqual(4)
    );
  });
});

describe("Data Theme of a custom theme", () => {
  const series = (theme) => dataThemeOf(theme).palette.colors;

  test("brand colors first, then more series; same name and a stable id", () => {
    const theme = { ...custom("light", { primary: "#aa0055", secondary: "#5500aa", tertiary: "#0055aa" }), name: "Corporate" };
    expect(dataThemeOf(theme)).toMatchObject({ id: "data-custom-1", name: "Corporate", brandingThemeId: "custom-1", type: "chart" });
    expect(series(theme).slice(0, 3)).toEqual(["#aa0055", "#5500aa", "#0055aa"]);
    expect(series(theme).length).toBeGreaterThanOrEqual(8);
    expect(dataThemeOf(theme)).toBe(dataThemeOf(theme));
  });

  test("an unchanged HReports palette is used as it is, in its order", () => {
    expect(series(withPalette(custom("light"), "Vivid"))).toEqual(defaultColorPaletteSchemes.Qualitative.Vivid);
  });

  test("every palette stays visible on a dark surface", () => {
    registry.forEach(([name]) =>
      series(withPalette(custom("dark"), name)).forEach((color) =>
        expect(contrastRatio(color, DARK_THEME.colors.surfaceBg)).toBeGreaterThanOrEqual(3)
      )
    );
  });
});

describe("stored custom themes", () => {
  test("name, palette, colors and owner survive validation; an unknown palette is dropped", () => {
    const theme = { ...withPalette(custom("light"), "Vivid"), name: "Blue Ocean", ownerOrganizationId: "OrgA", ownerUserId: "alice" };
    const { theme: valid, errors } = validateTheme(theme);
    expect(errors).toEqual([]);
    expect(valid).toMatchObject({ name: "Blue Ocean", paletteId: "Vivid", ownerOrganizationId: "OrgA", ownerUserId: "alice", colors: theme.colors });
    expect(validateTheme({ ...theme, paletteId: "gone" }).theme).not.toHaveProperty("paletteId");
  });

  test("custom themes saved before the tertiary color use their primary for it", () => {
    const { tertiary, ...older } = LIGHT_THEME.colors;
    expect(validateTheme({ name: "Old", colors: { ...older, primary: "#cc0000" } }).theme.colors.tertiary).toBe("#cc0000");
  });
});
