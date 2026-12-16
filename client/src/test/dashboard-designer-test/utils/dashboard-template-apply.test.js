import {
  applyDashboardThemeToDesigner,
  resetDashboardThemeInDesigner,
} from "../../../components/hi-dashboard-designer/utils/dashboard-template-apply";

describe("dashboard theme apply helpers", () => {
  it("applies a catalog theme to dashboard settings and every tile config", () => {
    const { gridSettings, gridItemsData } = applyDashboardThemeToDesigner({
      themeRef: "Midnight Slate",
      gridSettings: [
        { key: "theme", values: { appliedTheme: "Midnight Slate" } },
        {
          key: "border",
          values: { enable: false, borderWidth: 1, borderRadius: 0 },
        },
        {
          key: "background",
          values: { enable: false, image: "", opacity: 100 },
        },
      ],
      gridItemsData: [
        {
          id: "tile-1",
          gridItemConfig: [
            { key: "header", values: { enable: true, title: "Revenue" } },
            { key: "border", values: { enable: false, borderRadius: 0 } },
          ],
        },
      ],
    });

    expect(
      gridSettings.find((item) => item.key === "border").values
    ).toMatchObject({
      enable: true,
      borderWidth: 1,
      borderRadius: 1,
    });
    expect(
      gridSettings.find((item) => item.key === "background").values
    ).toMatchObject({
      enable: true,
      image: "",
      opacity: 100,
    });
    expect(gridSettings[0].values.appliedTheme).toBe("Midnight Slate");

    const config = gridItemsData[0].gridItemConfig;
    expect(config.find((item) => item.key === "header").values).toMatchObject({
      enable: true,
      title: "Revenue",
      backgroundColor: { r: 30, g: 41, b: 59, a: 100 },
      customColor: { r: 34, g: 211, b: 238, a: 100 },
    });
    expect(config.find((item) => item.key === "border").values).toMatchObject({
      enable: true,
      borderRadius: 1,
    });
  });

  it("returns the inputs untouched for an unknown theme", () => {
    const gridSettings = [{ key: "border", values: { enable: false } }];
    const gridItemsData = [{ id: "tile-1" }];

    const next = applyDashboardThemeToDesigner({
      themeRef: "Not A Real Theme",
      gridSettings,
      gridItemsData,
    });

    expect(next.gridSettings).toBe(gridSettings);
    expect(next.gridItemsData).toBe(gridItemsData);
  });

  it("restores the unthemed chrome defaults for None", () => {
    const { gridSettings, gridItemsData } = resetDashboardThemeInDesigner({
      gridSettings: [
        { key: "border", values: { enable: true, borderRadius: 10 } },
        { key: "header", values: { enable: true, backgroundColor: { r: 1, g: 2, b: 3, a: 100 } } },
      ],
      gridItemsData: [
        {
          id: "tile-1",
          gridItemConfig: [{ key: "border", values: { enable: true, borderRadius: 10 } }],
          reportInfo: {
            file: {
              report_model: {
                viz_model: {
                  properties: {
                    chartTheme: { colorPalette: ["Neon Spectrum"] },
                    filter: { filterBGColor: { r: 1, g: 2, b: 3, a: 1 } },
                  },
                },
              },
            },
          },
        },
      ],
    });

    expect(gridSettings.find((item) => item.key === "border").values).toMatchObject({
      enable: false,
      borderRadius: 0,
    });
    expect(gridSettings.find((item) => item.key === "header").values.enable).toBe(false);
    expect(
      gridItemsData[0].gridItemConfig.find((item) => item.key === "border").values
    ).toMatchObject({ enable: false });
    const properties =
      gridItemsData[0].reportInfo.file.report_model.viz_model.properties;
    expect(properties.chartTheme.colorPalette).toBeUndefined();
    expect(properties.filter.filterBGColor).toBeUndefined();
  });

  it("does not theme tile headers on filter and summary tiles", () => {
    const { gridItemsData } = applyDashboardThemeToDesigner({
      themeRef: "Corporate Pro",
      gridSettings: [],
      gridItemsData: [
        {
          id: "filter-1",
          compType: "filter-component",
          gridItemConfig: [{ key: "header", values: { enable: true, title: "Meeting Date" } }],
        },
        {
          id: "summary-1",
          compType: "html-component",
          dashboardKind: "summary",
          gridItemConfig: [{ key: "header", values: { enable: true, title: "Summary" } }],
        },
        {
          id: "chart-1",
          compType: "dashboard-create-component",
          gridItemConfig: [{ key: "header", values: { enable: false } }],
        },
      ],
    });

    const headerOf = (id) =>
      gridItemsData
        .find((item) => item.id === id)
        .gridItemConfig.find((entry) => entry.key === "header").values;

    expect(headerOf("filter-1")).toMatchObject({ enable: false, title: "" });
    expect(headerOf("summary-1")).toMatchObject({ enable: false, title: "" });
    // Normal tiles still receive the theme header.
    expect(headerOf("chart-1").enable).toBe(true);
  });
});
