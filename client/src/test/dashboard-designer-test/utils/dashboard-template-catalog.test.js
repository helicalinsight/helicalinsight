import {
    DEFAULT_DASHBOARD_THEME,
    getDashboardModelThemeRef,
    listDashboardThemeGroups,
    listDashboardThemes,
    resolveDashboardTheme,
    resolveDashboardThemeName,
} from "../../../components/hi-dashboard-designer/utils/dashboard-template-catalog";
import { defaultColorPaletteSchemes } from "../../../components/hi-reports/hi-viz-area/ant-charts/constants";

describe("dashboard theme catalog", () => {
    it("has no default theme selected", () => {
        expect(DEFAULT_DASHBOARD_THEME).toBe("");
    });

    it("resolves theme names to designer theme values", () => {
        const theme = resolveDashboardTheme("Corporate Pro");

        expect(theme).toMatchObject({
            name: "Corporate Pro",
            chartColor: "#2C3E50",
        });
        expect(theme.border).toMatchObject({ enable: true });
        expect(theme.background).toMatchObject({ enable: true });
        expect(theme.header).toMatchObject({
            enable: true,
            backgroundColor: { r: 24, g: 144, b: 255, a: 100 },
        });
    });

    it("lets appliedTheme win over color properties stored in the model", () => {
        const theme = resolveDashboardTheme({
            appliedTheme: "Minimal Mono",
            background: "#000000",
            chartColor: "#ff0000",
        });

        expect(theme.chartColor).toBe("#666666");
        expect(theme.background.backgroundColor).toEqual({ r: 255, g: 255, b: 255, a: 100 });
    });

    it("lists every hreport palette as the only dashboard theme", () => {
        const paletteNames = Object.values(defaultColorPaletteSchemes).flatMap(
            (group) => Object.keys(group)
        );
        const themeNames = listDashboardThemes().map(({ name }) => name);

        expect(themeNames).toEqual(paletteNames);
        expect(resolveDashboardTheme("Neon Spectrum")).toMatchObject({
            id: "neon-spectrum",
            name: "Neon Spectrum",
            chartColor: "#ff0000",
        });
    });

    it("groups themes like the hreport palette picker", () => {
        const groups = listDashboardThemeGroups();

        expect(groups.map((group) => group.label)).toEqual([
            "Palettes",
            "Rainbow",
            "Bright",
            "Dark",
            "Qualitative",
        ]);
        const labels = groups.flatMap((group) =>
            group.options.map((option) => option.label)
        );
        expect(labels).toContain("Corporate pro");
        expect(labels).toContain("Neon spectrum");
        expect(labels).toContain("Volcano");
    });

    it("keeps every theme border radius between 0 and 4", () => {
        const radii = listDashboardThemes().map(
            ({ name }) => resolveDashboardTheme(name).border.borderRadius
        );

        expect(Math.min(...radii)).toBeGreaterThanOrEqual(0);
        expect(Math.max(...radii)).toBeLessThanOrEqual(4);
        // Some themes are sharp, others have a small rounding.
        expect(radii).toContain(0);
        expect(radii.some((radius) => radius > 0)).toBe(true);
    });

    it("clamps a legacy/model border radius to 4", () => {
        const theme = resolveDashboardTheme({
            chartColor: "#111111",
            border: { enable: true, borderRadius: 12 },
        });

        expect(theme.border.borderRadius).toBe(4);
    });

    it("accepts ids and aliases for themes", () => {
        expect(resolveDashboardThemeName("default")).toBe("Corporate Pro");
        expect(resolveDashboardThemeName("corporate-blue")).toBe("Corporate Pro");
    });

    it("reads appliedTheme from the theme section", () => {
        const model = {
            theme: { appliedTheme: "Midnight Slate" },
        };

        expect(getDashboardModelThemeRef(model)).toBe("Midnight Slate");
    });
});
