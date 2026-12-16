import InstantDashboardGridSpacing from "../../../components/bridges/dashboard/instant-dashboard-grid-spacing";
import InstantFilterLayoutCompactor from "../../../components/bridges/dashboard/instant-filter-layout-compactor";
import { DASHBOARD_CREATE_TILE } from "../../../components/bridges/dashboard/dashboard-bridge";
import actionTypes from "../../../redux/actions/actionTypes";

describe("InstantFilterLayoutCompactor", () => {
  it("shortens filter and apply-reset rows and shifts content below", () => {
    const config = InstantFilterLayoutCompactor.compact({
      gridItemsData: [
        { id: "text-1", compType: "html-component", initialPosition: { i: "text-1", x: 0, y: 0, w: 12, h: 2 } },
        { id: "filter-1", compType: "filter-component", initialPosition: { i: "filter-1", x: 0, y: 2, w: 3, h: 1 } },
        { id: "apply-1", compType: "apply-reset", initialPosition: { i: "apply-1", x: 3, y: 2, w: 2, h: 1 } },
        { id: "chart-1", compType: DASHBOARD_CREATE_TILE, initialPosition: { i: "chart-1", x: 0, y: 3, w: 6, h: 4 } },
      ],
      layout: [
        { i: "text-1", x: 0, y: 0, w: 12, h: 2 },
        { i: "filter-1", x: 0, y: 2, w: 3, h: 1 },
        { i: "apply-1", x: 3, y: 2, w: 2, h: 1 },
        { i: "chart-1", x: 0, y: 3, w: 6, h: 4 },
      ],
    });

    expect(InstantFilterLayoutCompactor.HEIGHT).toBe(1);
    expect(config.layout.find((entry) => entry.i === "filter-1")).toMatchObject({ h: 1, y: 2 });
    expect(config.layout.find((entry) => entry.i === "apply-1")).toMatchObject({ h: 1, y: 2 });
    expect(config.layout.find((entry) => entry.i === "chart-1")).toMatchObject({ y: 3 });
  });
});

describe("InstantDashboardGridSpacing", () => {
  it("exposes travel-style card gaps with visible canvas padding", () => {
    expect(InstantDashboardGridSpacing.DEFAULTS).toEqual({
      horizontalMargin: 10,
      verticalMargin: 10,
      containerMarginHorizontal: 50,
      containerMarginVertical: 20,
    });
  });

  it("dispatches updateGridSettings from apply()", () => {
    const dispatch = jest.fn();
    InstantDashboardGridSpacing.apply(dispatch);
    expect(dispatch).toHaveBeenCalledWith({
      type: actionTypes.UPDATE_GRID_SETTINGS,
      payload: InstantDashboardGridSpacing.settingUpdates(),
    });
  });

  it("withConfig patches margins and shortens filter rows", () => {
    const config = InstantDashboardGridSpacing.withConfig({
      gridItemsData: [
        { id: "filter-1", compType: "filter-component", initialPosition: { i: "filter-1", x: 0, y: 2, w: 3, h: 1 } },
        { id: "chart-1", compType: DASHBOARD_CREATE_TILE, initialPosition: { i: "chart-1", x: 0, y: 3, w: 6, h: 4 } },
      ],
      layout: [
        { i: "filter-1", x: 0, y: 2, w: 3, h: 1 },
        { i: "chart-1", x: 0, y: 3, w: 6, h: 4 },
      ],
      gridSettings: [
        { key: "grid", values: { horizontalMargin: 0 } },
        { key: "border", values: { enable: true } },
      ],
    });

    expect(config.gridSettings.find((entry) => entry.key === "grid").values).toMatchObject(
      InstantDashboardGridSpacing.DEFAULTS,
    );
    expect(config.gridSettings.find((entry) => entry.key === "border").values.enable).toBe(false);
    expect(config.layout.find((entry) => entry.i === "filter-1").h).toBe(1);
    expect(config.layout.find((entry) => entry.i === "chart-1").y).toBe(3);
  });

  it("leaves backend density dashboards untouched", () => {
    const dashboardConfig = {
      layoutMode: "backend",
      layout: [{ i: "filter-1", x: 0, y: 10, w: 4, h: 4 }],
      gridItemsData: [
        { id: "filter-1", compType: "filter-component", initialPosition: { i: "filter-1", x: 0, y: 10, w: 4, h: 4 } },
      ],
      gridSettings: [
        { key: "theme", values: { density: "compact" } },
        { key: "grid", values: { rowHeight: 10, horizontalMargin: 6, verticalMargin: 6 } },
      ],
    };

    expect(InstantDashboardGridSpacing.isBackendConfig(dashboardConfig)).toBe(true);
    expect(InstantDashboardGridSpacing.withConfig(dashboardConfig)).toBe(dashboardConfig);
    expect(dashboardConfig.layout[0]).toMatchObject({ y: 10, h: 4 });

    const dispatch = jest.fn();
    InstantDashboardGridSpacing.apply(dispatch, dashboardConfig);
    expect(dispatch).not.toHaveBeenCalled();
  });
});
