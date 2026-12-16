import { applyDensity } from "../../../components/hi-dashboard-designer/utils/density/density-apply";

const gridSettings = () => [
  {
    key: "columns",
    values: [
      { key: "lg", name: "Large Screens", value: 12 },
      { key: "md", name: "Medium Screens", value: 12 },
      { key: "sm", name: "Small Screens", value: 6 },
      { key: "xs", name: "Extra Small Screens", value: 4 },
      { key: "xxs", name: "Extra Extra Small Screens", value: 2 },
    ],
  },
  {
    key: "grid",
    values: { rowHeight: 100, horizontalMargin: 10, verticalMargin: 10, compactType: null },
  },
  { key: "border", values: { enable: false } },
];

const layout = () => [
  { i: "a", x: 0, y: 0, w: 6, h: 4 },
  { i: "b", x: 6, y: 0, w: 6, h: 4 },
];

const gridItemsData = () => [
  {
    id: "a",
    initialPosition: { i: "a", x: 0, y: 0, w: 6, h: 4 },
    layout: [],
  },
  {
    id: "group-1",
    initialPosition: { i: "group-1", x: 0, y: 4, w: 12, h: 3 },
    layout: [{ i: "child-1", x: 0, y: 0, w: 3, h: 2 }],
    children: [
      { id: "child-1", layout: [{ i: "child-1", x: 0, y: 0, w: 3, h: 2 }] },
    ],
  },
];

describe("density apply", () => {
  test("writes the target grid and scales the top-level layout", () => {
    const next = applyDensity({
      gridSettings: gridSettings(),
      layout: layout(),
      gridItemsData: gridItemsData(),
      density: "compact",
    });

    expect(next.gridSettings.find((entry) => entry.key === "grid").values).toMatchObject({
      rowHeight: 10,
      horizontalMargin: 6,
      verticalMargin: 6,
    });
    const columns = next.gridSettings.find((entry) => entry.key === "columns").values;
    expect(columns.find((entry) => entry.key === "lg").value).toBe(24);
    expect(columns.find((entry) => entry.key === "sm").value).toBe(12);
    expect(next.layout).toEqual([
      { i: "a", x: 0, y: 0, w: 12, h: 40 },
      { i: "b", x: 12, y: 0, w: 12, h: 40 },
    ]);
    expect(next.gridItemsData[0].initialPosition).toMatchObject({
      x: 0,
      y: 0,
      w: 12,
      h: 40,
    });
  });

  test("leaves nested grouped/tab layouts untouched", () => {
    const next = applyDensity({
      gridSettings: gridSettings(),
      layout: layout(),
      gridItemsData: gridItemsData(),
      density: "compact",
    });
    const grouped = next.gridItemsData[1];

    // The outer tile scales, the contents inside the group keep their grid.
    expect(grouped.initialPosition).toMatchObject({ w: 24, h: 30 });
    expect(grouped.layout).toEqual([{ i: "child-1", x: 0, y: 0, w: 3, h: 2 }]);
    expect(grouped.children[0].layout).toEqual([
      { i: "child-1", x: 0, y: 0, w: 3, h: 2 },
    ]);
  });

  test("None restores the normal 12 column / 100px grid", () => {
    const compact = applyDensity({
      gridSettings: gridSettings(),
      layout: layout(),
      gridItemsData: gridItemsData(),
      density: "compact",
    });
    const next = applyDensity({ ...compact, density: "" });

    expect(next.gridSettings.find((entry) => entry.key === "grid").values).toMatchObject({
      rowHeight: 100,
      horizontalMargin: 10,
      verticalMargin: 10,
    });
    const columns = next.gridSettings.find((entry) => entry.key === "columns").values;
    expect(columns.find((entry) => entry.key === "lg").value).toBe(12);
    expect(columns.find((entry) => entry.key === "sm").value).toBe(6);
    expect(next.layout).toEqual(layout());
  });
});
