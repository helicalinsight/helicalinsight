import "regenerator-runtime/runtime";
import {
  assembleInstantDashboardConfig,
  assembleInstantDashboardCreateConfig,
  createDashboardCreateItem,
  sanitizeDashboardSvg,
} from "../../components/hi-instant-bi/utils/assemble-instant-dashboard";

describe("assembleInstantDashboardConfig", () => {
  test("builds skeletal text tiles from layout, not reports", () => {
    const config = assembleInstantDashboardConfig({
      payload: {
        items: [
          {
            id: "seq-3",
            viz: { chart_name: "bar", viz_model: { properties: { title: "Cost by platform" } } },
            // NOTE: tileTitle only reads report_model?.viz_model / viz_model
            // (not viz.viz_model), so mirror the title in a supported key.
            viz_model: { properties: { title: "Cost by platform" } },
          },
        ],
        theme: { color: "#1677ff", background: "#ffffff" },
        summary: { text: "Travel spend", x: 0, y: 0, w: 12, h: 1 },
        layout: [{ itemId: "seq-3", x: 0, y: 3, w: 6, h: 4 }],
      },
    });

    expect(config.designerMode).toBe("instant-edit");
    expect(config.gridItemsData.every((item) => item.compType === "text")).toBe(true);
    expect(config.gridItemsData.some((item) => item.compType === "dashboard-designer-component")).toBe(false);
    const titles = config.gridItemsData.map(
      (item) => item.gridItemConfig.find((entry) => entry.key === "header")?.values?.title
    );
    expect(titles).toContain("Summary");
    expect(titles).toContain("Cost by platform");
    const chart = config.gridItemsData.find(
      (item) => item.gridItemConfig.find((entry) => entry.key === "header")?.values?.title === "Cost by platform"
    );
    expect(config.layout.find((entry) => entry.i === chart.id)).toMatchObject({
      x: 0,
      y: 3,
      w: 6,
      h: 4,
    });
  });

  test("assembles skeletal tiles from dashboard_model width and height", () => {
    const config = assembleInstantDashboardConfig({
      payload: {
        items: [
          {
            chat_sequence_id: "seq-3",
            component_id: "ab12CD34",
            report_model: {
              viz_model: { properties: { title: "Bookings" } },
            },
            dashboard_model: {
              kind: "viz",
              title: "Bookings",
              layout: { x: 0, y: 2, w: 6, h: 4, width: 6, height: 4 },
            },
          },
          {
            component_id: "summ0001",
            dashboard_model: {
              kind: "summary",
              title: "Summary",
              layout: { x: 0, y: 0, width: 12, height: 1 },
              html: "Spend is rising",
            },
          },
          {
            component_id: "kpi0001",
            dashboard_model: {
              kind: "kpi",
              title: "Travel Cost",
              layout: { x: 0, y: 1, w: 3, h: 2 },
            },
          },
          {
            component_id: "flt0001",
            dashboard_model: {
              kind: "filter",
              title: "Travel Type",
              column: "travel_type",
              layout: { x: 3, y: 1, w: 3, h: 1 },
            },
          },
          {
            component_id: "svg0001",
            dashboard_model: {
              kind: "svg",
              layout: { x: 0, y: 5, w: 12, h: 1 },
              html: '<svg viewBox="0 0 120 8"><rect width="120" height="2" y="3"/></svg>',
            },
          },
        ],
      },
    });
    const titles = config.gridItemsData.map(
      (item) => item.gridItemConfig.find((entry) => entry.key === "header")?.values?.title
    );
    expect(titles).toEqual(expect.arrayContaining(["Bookings", "Summary"]));
    expect(titles).not.toEqual(expect.arrayContaining(["Travel Cost", "Travel Type", "Image", "divider"]));
    const kpi = config.gridItemsData.find((item) =>
      item.gridItemConfig.find((entry) => entry.key === "edit")?.values?.text?.includes("Travel Cost")
    );
    expect(kpi.gridItemConfig.find((entry) => entry.key === "header")?.values?.enable).toBe(false);
    expect(kpi.gridItemConfig.find((entry) => entry.key === "header")?.values?.title).toBe("");
    const filter = config.gridItemsData.find((item) =>
      item.gridItemConfig.find((entry) => entry.key === "edit")?.values?.text?.includes("Filter")
    );
    expect(filter.gridItemConfig.find((entry) => entry.key === "header")?.values?.enable).toBe(false);
    const divider = config.gridItemsData.find((item) =>
      item.gridItemConfig.find((entry) => entry.key === "edit")?.values?.text?.includes("<svg")
    );
    expect(divider.gridItemConfig.find((entry) => entry.key === "header")?.values?.enable).toBe(false);
    expect(divider.gridItemConfig.find((entry) => entry.key === "header")?.values?.title).toBe("");
    const summary = config.gridItemsData.find(
      (item) => item.gridItemConfig.find((entry) => entry.key === "header")?.values?.title === "Summary"
    );
    expect(summary.gridItemConfig.find((entry) => entry.key === "edit")?.values?.text).toContain("Spend is rising");
    const bookings = config.gridItemsData.find(
      (item) => item.gridItemConfig.find((entry) => entry.key === "header")?.values?.title === "Bookings"
    );
    expect(config.layout.find((entry) => entry.i === bookings.id)).toMatchObject({
      x: 0,
      y: 2,
      w: 6,
      h: 4,
    });
  });

  test("drops unsafe LLM svg scripts", () => {
    expect(sanitizeDashboardSvg('<svg onload="alert(1)"></svg>')).toBe("");
    expect(sanitizeDashboardSvg('<svg viewBox="0 0 8 8"><rect width="8" height="8"/></svg>')).toContain("<svg");
  });

  test("stores the instant BI agent subject in every inline instant item", () => {
    const reportModel = {
      viz_model: { properties: { title: "Bookings" } },
    };
    const subject = { file: "sales.metadata", dir: "agents" };
    const config = assembleInstantDashboardCreateConfig({
      dashboardModel: {
        items: [
          {
            kind: "instant",
            chat_sequence_id: 1,
            component_id: "tile-1",
            title: "Bookings",
            layout: { x: 0, y: 0, w: 6, h: 4 },
          },
          {
            kind: "instant.filter",
            chat_sequence_id: 1,
            component_id: "filter-1",
            sourceItemId: "tile-1",
            layout: { x: 6, y: 0, w: 3, h: 1 },
          },
        ],
      },
      steps: [
        {
          index: 1,
          chat_seq_id: "1_1",
          report_model: reportModel,
        },
      ],
      questionsHistory: [
        {
          chat_seq_id: 1,
          hreportId: "hr-1",
          chat_response: { report_model: reportModel },
        },
      ],
      activeReport: {
        subject: { model: subject },
      },
    });
    const chart = config.gridItemsData.find(
      (item) => item.compType === "dashboard-create-component"
    );
    const filter = config.gridItemsData.find(
      (item) => item.compType === "filter-component"
    );
    expect(chart.reportInfo.file.instant_item.subject).toEqual(subject);
    expect(filter.reportInfo.file.instant_item.subject).toEqual(subject);
  });

  test("embeds report model interactions in the inline dashboard file", () => {
    const reportModel = {
      viz_model: { id: "m1" },
      interactions: {
        selectedType: "Chart",
        filters: [{ uid: "f1", field: "sales" }],
      },
    };
    const { gridItem } = createDashboardCreateItem({
      dashboardItem: { kind: "instant", component_id: "tile-1" },
      reportModel,
      theme: {},
    });
    expect(gridItem.compType).toBe("dashboard-create-component");
    expect(gridItem.reportInfo.file.report_model).toEqual(reportModel);
  });

  describe("shared dashboard date filters", () => {
    const dateFilter = (alias, overrides = {}) => ({
      column: {
        id: "23779",
        name: "sampletraveldata.public.travel_details.travel_date",
      },
      alias,
      label: alias,
      condition: "IS_BETWEEN",
      values: ["year", "year"],
      encloseInQuotes: false,
      isRelative: true,
      ...overrides,
    });

    const buildDashboard = () => {
      const sourceModel = {
        data_model: {
          filters: [dateFilter("Year")],
          customFilterExpression: " ${0} ",
        },
      };
      const plainModel = {
        data_model: {
          filters: [dateFilter("travel_date")],
          customFilterExpression: " ${0} ",
        },
      };
      const yoyModel = {
        data_model: {
          filters: [
            dateFilter("travel_date", { condition: "IS_ONE_OF", values: ["year", "year-1"] }),
            dateFilter("travel_date", {
              condition: "IS_BETWEEN",
              values: ["DATE_TRUNC('YEAR', CURRENT_DATE)", "DATE_TRUNC('YEAR', CURRENT_DATE)"],
              isRelative: false,
              isCustomValue: true,
            }),
          ],
          customFilterExpression: " ${0} OR ${1} ",
        },
      };
      return {
        items: [
          {
            component_id: "filter-a",
            itemId: "2-2",
            kind: "instant.filter",
            title: "Year",
            column: "travel_date",
            table: "travel_details",
            sourceItemId: "tile-source",
            alias: "Year",
            label: "Year",
            layout: { x: 0, y: 0, w: 3, h: 1 },
          },
          {
            // Duplicate of the same column; must not draw a second filter tile.
            component_id: "filter-b",
            itemId: "2-3",
            kind: "instant.filter",
            title: "Year",
            column: "travel_details.travel_date",
            sourceItemId: "tile-source",
            alias: "Year",
            label: "Year",
            layout: { x: 3, y: 0, w: 3, h: 1 },
          },
          {
            component_id: "tile-source",
            itemId: "2-2",
            kind: "instant",
            title: "Source",
            report_model: sourceModel,
          },
          {
            component_id: "tile-plain",
            itemId: "2-3",
            kind: "instant",
            title: "Plain",
            report_model: plainModel,
          },
          {
            component_id: "tile-yoy",
            itemId: "2-1",
            kind: "instant",
            title: "YoY",
            report_model: yoyModel,
          },
        ],
      };
    };

    test("dedupes duplicate dashboard filters and binds plain tiles", () => {
      const config = assembleInstantDashboardCreateConfig({
        dashboardModel: buildDashboard(),
        steps: [],
      });

      const filterComponents = config.gridItemsData.filter(
        (item) => item.compType === "filter-component"
      );
      expect(filterComponents).toHaveLength(1);
      expect(filterComponents[0].parameter.dashboardFilter).toMatchObject({
        columnName: "Year",
      });
      expect(filterComponents[0].listeners).toEqual(["Year"]);

      const tile = (componentId) =>
        config.gridItemsData.find(
          (item) => item.reportInfo?.component_id === componentId
        );

      expect(tile("tile-source").reportInfo.sharedFilter).toEqual({
        column: "travel_date",
        name: "Year",
      });
      expect(tile("tile-plain").reportInfo.sharedFilter).toEqual({
        column: "travel_date",
        name: "Year",
      });
      // A YoY tile keeps its own pair of clauses; it must not be overwritten.
      expect(tile("tile-yoy").reportInfo.sharedFilter).toBeUndefined();
    });
  });
});
