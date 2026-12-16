import hreportReducer from "../../../redux/reducers/hreport.reducer";
import actionTypes from "../../../redux/actions/actionTypes";

const themeAction = () => ({
  type: actionTypes.UPDATE_DASHBOARD_THEME_COLORS,
  payload: {
    properties: {
      chartTheme: { colorPalette: ["Modern Bold"] },
      filter: { filterHeaderBGColor: { r: 9, g: 8, b: 7, a: 1 } },
    },
  },
});

const baseState = () => ({
  reports: [
    {
      id: "report-1",
      properties: { chartTheme: { colorPalette: ["Old"] } },
      filters: [
        { uid: "filter-1", columnName: "region" },
        { uid: "filter-2", columnName: "year" },
      ],
      reportData: {
        dataId: "data-1",
        properties: { chartTheme: { colorPalette: ["Old"] } },
      },
    },
    {
      id: "report-2",
      properties: {
        filter: { filterListItemFontSize: 12, filterBGColor: { r: 1, g: 2, b: 3, a: 1 } },
      },
      reportData: { dataId: "data-2", properties: {} },
    },
  ],
});

describe("hreport dashboard theme colors", () => {
  it("updates chartTheme colorPalette on every built report", () => {
    const next = hreportReducer(baseState(), themeAction());

    expect(next.reports[0].properties.chartTheme.colorPalette).toEqual([
      "Modern Bold",
    ]);
    expect(next.reports[0].reportData.properties.chartTheme.colorPalette).toEqual([
      "Modern Bold",
    ]);
    expect(next.reports[1].properties.chartTheme.colorPalette).toEqual([
      "Modern Bold",
    ]);
    expect(next.reports[1].properties.filter).toEqual({
      filterListItemFontSize: 12,
      filterBGColor: { r: 1, g: 2, b: 3, a: 1 },
      filterHeaderBGColor: { r: 9, g: 8, b: 7, a: 1 },
    });
  });

  it("bumps dataId so the memoized charts re-render with the new palette", () => {
    const next = hreportReducer(baseState(), themeAction());

    // dataId is the existing render trigger used by the chart components.
    expect(next.reports[0].reportData.dataId).not.toBe("data-1");
    expect(next.reports[1].reportData.dataId).not.toBe("data-2");
  });

  it("keeps dataId stable when the same palette is dispatched again", () => {
    const first = hreportReducer(baseState(), themeAction());
    const second = hreportReducer(first, themeAction());

    // The designer effect watches dataId; a stable value stops the loop.
    expect(second.reports[0].reportData.dataId).toBe(
      first.reports[0].reportData.dataId
    );
    expect(second.reports[1].reportData.dataId).toBe(
      first.reports[1].reportData.dataId
    );
  });

  it("refreshes filter references so the memoized date filter re-renders", () => {
    const state = baseState();
    const first = hreportReducer(state, themeAction());
    const second = hreportReducer(first, themeAction());

    // New references on the first palette change, stable afterwards.
    expect(first.reports[0].filters[0]).not.toBe(state.reports[0].filters[0]);
    expect(first.reports[0].filters[1]).not.toBe(state.reports[0].filters[1]);
    expect(first.reports[0].filters[0]).toEqual(state.reports[0].filters[0]);
    expect(second.reports[0].filters[0]).toBe(first.reports[0].filters[0]);
  });

  it("removes the theme palette and filter chrome when clearing", () => {
    const themed = hreportReducer(baseState(), themeAction());
    const cleared = hreportReducer(themed, {
      type: actionTypes.UPDATE_DASHBOARD_THEME_COLORS,
      payload: { clear: true },
    });

    expect(cleared.reports[0].properties.chartTheme.colorPalette).toBeUndefined();
    expect(cleared.reports[0].reportData.properties.chartTheme.colorPalette).toBeUndefined();
    expect(cleared.reports[1].properties.filter).toEqual({
      filterListItemFontSize: 12,
    });
    expect(cleared.reports[1].properties.filter.filterHeaderBGColor).toBeUndefined();
  });
});
