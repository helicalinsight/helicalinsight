import designerReducer from "../../../redux/reducers/dashboard-designer.reducer";
import actionTypes from "../../../redux/actions/actionTypes";
import {
  designerSettingsConstants,
  gridSettingsConstants,
} from "../../../components/hi-dashboard-designer/utils/config-dashboard-gridSettings";

const baseState = () => ({
  gridSettings: JSON.parse(JSON.stringify(gridSettingsConstants)),
  designerSettings: JSON.parse(JSON.stringify(designerSettingsConstants)),
  gridItemsData: [
    {
      id: "tile-1",
      compType: "text",
      gridItemConfig: [
        { key: "header", values: { enable: true, title: "Revenue" } },
        { key: "border", values: { enable: false } },
        { key: "background", values: { enable: false } },
        { key: "shadow", values: { enable: false } },
      ],
    },
  ],
  layout: [],
});

const selectTheme = (state, theme) =>
  designerReducer(state, {
    type: actionTypes.UPDATE_GRID_SETTINGS,
    payload: [{ groupId: "theme", key: "appliedTheme", value: theme }],
  });

describe("dashboard designer theme reducer", () => {
  it("applies a selected catalog theme to settings and tiles", () => {
    const next = selectTheme(baseState(), "Twilight Blues");

    expect(
      next.gridSettings.find((item) => item.key === "theme").values.appliedTheme
    ).toBe("Twilight Blues");
    expect(
      next.gridSettings.find((item) => item.key === "background").values
        .backgroundColor
    ).toEqual({ r: 30, g: 41, b: 59, a: 100 });
    expect(
      next.gridItemsData[0].gridItemConfig.find(
        (entry) => entry.key === "background"
      ).values.backgroundColor
    ).toEqual({ r: 30, g: 41, b: 59, a: 100 });
  });

  it("does not apply density spacing for an empty density value", () => {
    const state = baseState();
    const before = state.gridSettings.find((item) => item.key === "grid").values;
    const next = designerReducer(state, {
      type: actionTypes.UPDATE_GRID_SETTINGS,
      payload: [{ groupId: "theme", key: "density", value: "" }],
    });
    const after = next.gridSettings.find((item) => item.key === "grid").values;

    expect(after.rowHeight).toBe(before.rowHeight);
    expect(after.horizontalMargin).toBe(before.horizontalMargin);
    expect(after.verticalMargin).toBe(before.verticalMargin);
  });

  it("does not change old dashboards without a density selection", () => {
    const state = baseState();
    const theme = state.gridSettings.find((item) => item.key === "theme");
    delete theme.values.density;
    const before = state.gridSettings.find((item) => item.key === "grid").values;
    const next = designerReducer(state, {
      type: actionTypes.UPDATE_GRID_SETTINGS,
      payload: [
        { groupId: "theme", key: "appliedTheme", value: "" },
        { groupId: "theme", key: "density", value: "" },
      ],
    });
    const after = next.gridSettings.find((item) => item.key === "grid").values;

    expect(after.rowHeight).toBe(before.rowHeight);
    expect(after.horizontalMargin).toBe(before.horizontalMargin);
    expect(after.verticalMargin).toBe(before.verticalMargin);
  });

  it("applies a density preset to the grid and layout", () => {
    const state = baseState();
    state.layout = [{ i: "tile-1", x: 3, y: 2, w: 6, h: 4 }];
    const next = designerReducer(state, {
      type: actionTypes.UPDATE_GRID_SETTINGS,
      payload: [{ groupId: "theme", key: "density", value: "roomy" }],
    });
    const grid = next.gridSettings.find((item) => item.key === "grid").values;
    const columns = next.gridSettings.find((item) => item.key === "columns").values;
    const theme = next.gridSettings.find((item) => item.key === "theme").values;

    expect(theme.density).toBe("roomy");
    expect(grid.rowHeight).toBe(20);
    expect(grid.horizontalMargin).toBe(16);
    expect(grid.verticalMargin).toBe(16);
    expect(columns.find((entry) => entry.key === "lg").value).toBe(12);
    // Rows scale by 100/20 = 5, columns stay 12.
    expect(next.layout).toEqual([{ i: "tile-1", x: 3, y: 10, w: 6, h: 20 }]);
  });

  it("restores the 12 column / 100px grid for None", () => {
    const state = baseState();
    state.gridSettings = state.gridSettings.map((item) => {
      if (item.key === "theme") {
        return { ...item, values: { ...item.values, density: "compact" } };
      }
      if (item.key === "grid") {
        return {
          ...item,
          values: { ...item.values, rowHeight: 10, horizontalMargin: 6, verticalMargin: 6 },
        };
      }
      if (item.key === "columns") {
        const scaled = { lg: 24, md: 24, sm: 12, xs: 8, xxs: 4 };
        return {
          ...item,
          values: item.values.map((entry) => ({
            ...entry,
            value: scaled[entry.key] ?? entry.value,
          })),
        };
      }
      return item;
    });
    state.layout = [{ i: "tile-1", x: 12, y: 40, w: 12, h: 40 }];
    state.gridItemsData[0].initialPosition = { i: "tile-1", x: 12, y: 40, w: 12, h: 40 };

    const next = designerReducer(state, {
      type: actionTypes.UPDATE_GRID_SETTINGS,
      payload: [{ groupId: "theme", key: "density", value: "" }],
    });
    const grid = next.gridSettings.find((item) => item.key === "grid").values;
    const columns = next.gridSettings.find((item) => item.key === "columns").values;

    expect(grid.rowHeight).toBe(100);
    expect(grid.horizontalMargin).toBe(10);
    expect(grid.verticalMargin).toBe(10);
    expect(columns.find((entry) => entry.key === "lg").value).toBe(12);
    expect(columns.find((entry) => entry.key === "sm").value).toBe(6);
    expect(next.layout).toEqual([{ i: "tile-1", x: 6, y: 4, w: 6, h: 4 }]);
    expect(next.gridItemsData[0].initialPosition).toMatchObject({
      x: 6,
      y: 4,
      w: 6,
      h: 4,
    });
  });

  it("applies a palette-derived theme", () => {
    const next = selectTheme(baseState(), "Neon Spectrum");

    expect(
      next.gridSettings.find((item) => item.key === "theme").values.appliedTheme
    ).toBe("Neon Spectrum");
    expect(
      next.gridSettings.find((item) => item.key === "border").values.color
    ).toEqual({ r: 88, g: 10, b: 255, a: 100 });
    expect(
      next.gridSettings.find((item) => item.key === "background").values
        .backgroundColor
    ).toEqual({ r: 255, g: 255, b: 255, a: 100 });
  });

  it("applies the selected palette to inline tile report models", () => {
    const state = baseState();
    state.gridItemsData[0].reportInfo = {
      file: { report_model: { viz_model: { properties: {} } } },
    };

    const next = selectTheme(state, "Neon Spectrum");
    const properties =
      next.gridItemsData[0].reportInfo.file.report_model.viz_model.properties;

    expect(properties.color).toBe("#ff0000");
    expect(properties.chartTheme.colorPalette).toEqual(["Neon Spectrum"]);
  });

  it("gives different palette themes different visible chrome", () => {
    const neon = selectTheme(baseState(), "Neon Spectrum");
    const blue = selectTheme(baseState(), "Blue Scale");

    const headerColor = (state) =>
      state.gridSettings.find((item) => item.key === "header").values
        .backgroundColor;

    expect(headerColor(neon)).not.toEqual(headerColor(blue));
  });

  it("applies the Corporate Pro header and border chrome", () => {
    const state = baseState();
    state.gridSettings = state.gridSettings.map((item) =>
      item.key === "theme"
        ? { ...item, values: { appliedTheme: "Neon Spectrum" } }
        : item
    );

    const next = selectTheme(state, "Corporate Pro");

    expect(
      next.gridSettings.find((item) => item.key === "header").values
    ).toMatchObject({
      enable: true,
      backgroundColor: { r: 24, g: 144, b: 255, a: 100 },
      customColor: { r: 255, g: 255, b: 255, a: 100 },
    });
    expect(
      next.gridSettings.find((item) => item.key === "border").values
    ).toMatchObject({
      enable: true,
      borderWidth: 1,
      borderRadius: 2,
      color: { r: 24, g: 144, b: 255, a: 100 },
    });
    expect(
      next.gridItemsData[0].gridItemConfig.find(
        (entry) => entry.key === "border"
      ).values
    ).toMatchObject({ enable: true, borderWidth: 1 });
  });

  it("restores the unthemed defaults when None is selected", () => {
    const themed = selectTheme(baseState(), "Neon Spectrum");
    const cleared = selectTheme(themed, "");

    expect(
      cleared.gridSettings.find((item) => item.key === "theme").values.appliedTheme
    ).toBe("");
    expect(
      cleared.gridSettings.find((item) => item.key === "border").values.enable
    ).toBe(false);
    expect(
      cleared.gridSettings.find((item) => item.key === "header").values.enable
    ).toBe(false);
  });

  it("adds the theme group when a saved dashboard does not have one", () => {
    const state = baseState();
    state.gridSettings = state.gridSettings.filter(
      (item) => item.key !== "theme"
    );

    const next = selectTheme(state, "Vibrant Spectrum");

    expect(
      next.gridSettings.find((item) => item.key === "theme").values.appliedTheme
    ).toBe("Vibrant Spectrum");
    expect(
      next.gridSettings.find((item) => item.key === "border").values
        .borderRadius
    ).toBe(0);
  });

  it("keeps the responsive columns and breakpoints groups", () => {
    const next = selectTheme(baseState(), "Neon Spectrum");

    expect(
      next.gridSettings.find((item) => item.key === "columns")?.values.length
    ).toBeGreaterThan(0);
    expect(
      next.gridSettings.find((item) => item.key === "breakpoints")?.values.length
    ).toBeGreaterThan(0);
  });
});
