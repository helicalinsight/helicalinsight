import {
  applyDashboardThemeToReports,
  applyDashboardThemeToReportModel,
  clearDashboardThemeFromReports,
  clearDashboardThemeFromReportModel,
  getDashboardThemeReportProperties,
  mergeReportThemeProperties,
  shouldClearDashboardThemeColors,
} from "../../../components/bridges/hreport/hreport-theme";
import actionTypes from "../../../redux/actions/actionTypes";

describe("hreport theme bridge", () => {
  it("maps theme colors to report filter properties", () => {
    const properties = getDashboardThemeReportProperties("Twilight Blues");

    expect(properties.chartTheme.colorPalette).toEqual(["Twilight Blues"]);
    expect(properties.filter.filterHeaderBGColor).toEqual({
      r: 30,
      g: 41,
      b: 59,
      a: 1,
    });
    expect(properties.filter.filterHeaderTitleColor).toEqual({
      r: 34,
      g: 211,
      b: 238,
      a: 1,
    });
    expect(properties.filter.filterBGColor).toEqual({
      r: 30,
      g: 41,
      b: 59,
      a: 1,
    });
    expect(properties.filter.filterListItemColor).toEqual({
      r: 255,
      g: 255,
      b: 255,
      a: 1,
    });
  });

  it("keeps filter values readable on a light filter panel", () => {
    const properties = getDashboardThemeReportProperties("Default Blue");

    expect(properties.filter.filterListItemColor).toEqual({
      r: 55,
      g: 55,
      b: 55,
      a: 1,
    });
  });

  it("writes the palette onto a report model through the bridge", () => {
    const reportModel = {
      viz_model: {
        properties: {
          title: { value: "Revenue" },
          chartTheme: { customColors: ["#000000"] },
        },
      },
    };

    const next = applyDashboardThemeToReportModel(reportModel, "Neon Spectrum");

    expect(next.viz_model.properties.title).toEqual({ value: "Revenue" });
    expect(next.viz_model.properties.color).toBe("#ff0000");
    expect(next.viz_model.properties.chartTheme).toMatchObject({
      customColors: ["#000000"],
      colorPalette: ["Neon Spectrum"],
    });
    // The original model is not mutated.
    expect(reportModel.viz_model.properties.color).toBeUndefined();
  });

  it("merges theme properties without dropping existing font settings", () => {
    const next = mergeReportThemeProperties(
      {
        filter: { filterListItemFontSize: 12 },
        chartTheme: { customColors: ["#000000"] },
      },
      {
        filter: { filterBGColor: { r: 1, g: 2, b: 3, a: 1 } },
        chartTheme: { colorPalette: ["Neon Spectrum"] },
      }
    );

    expect(next.filter).toEqual({
      filterListItemFontSize: 12,
      filterBGColor: { r: 1, g: 2, b: 3, a: 1 },
    });
    expect(next.chartTheme).toEqual({
      customColors: ["#000000"],
      colorPalette: ["Neon Spectrum"],
    });
  });

  it("clears the theme palette and filter chrome from a report model", () => {
    const reportModel = {
      viz_model: {
        properties: {
          chartTheme: { colorPalette: ["Neon Spectrum"], customColors: ["#000000"] },
          filter: { filterBGColor: { r: 1, g: 2, b: 3, a: 1 }, filterListItemFontSize: 12 },
        },
      },
    };

    const next = clearDashboardThemeFromReportModel(reportModel);

    expect(next.viz_model.properties.chartTheme).toEqual({
      customColors: ["#000000"],
    });
    expect(next.viz_model.properties.filter).toEqual({
      filterListItemFontSize: 12,
    });
  });

  it("clears theme colors on every report through the bridge", () => {
    const dispatch = jest.fn();

    clearDashboardThemeFromReports({ dispatch });

    expect(dispatch).toHaveBeenCalledWith({
      type: actionTypes.UPDATE_DASHBOARD_THEME_COLORS,
      payload: { clear: true },
    });
  });

  it("clears only when an applied theme is removed", () => {
    // Adding a report while the dashboard is already unthemed must not touch
    // the report's own palette.
    expect(
      shouldClearDashboardThemeColors({ previousTheme: "", nextTheme: "" })
    ).toBe(false);
    expect(shouldClearDashboardThemeColors({ nextTheme: "" })).toBe(false);
    // Selecting "None" after a theme still restores report defaults.
    expect(
      shouldClearDashboardThemeColors({
        previousTheme: "Neon Spectrum",
        nextTheme: "",
      })
    ).toBe(true);
    expect(
      shouldClearDashboardThemeColors({
        previousTheme: "Neon Spectrum",
        nextTheme: "Twilight Blues",
      })
    ).toBe(false);
  });

  it("dispatches the theme colors action instead of dashboard code doing it", () => {
    const dispatch = jest.fn();

    applyDashboardThemeToReports({ dispatch, themeRef: "Neon Spectrum" });

    expect(dispatch).toHaveBeenCalledTimes(1);
    expect(dispatch.mock.calls[0][0]).toMatchObject({
      type: actionTypes.UPDATE_DASHBOARD_THEME_COLORS,
      payload: {
        properties: {
          chartTheme: { colorPalette: ["Neon Spectrum"] },
        },
      },
    });
  });

  it("does nothing without a dispatch or theme", () => {
    expect(applyDashboardThemeToReports({})).toBeNull();
    expect(applyDashboardThemeToReports({ dispatch: jest.fn() })).toBeNull();
  });
});
