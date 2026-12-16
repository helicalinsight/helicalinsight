import {
  buildGridScale,
  readGrid,
  scaleGridItems,
  scaleLayout,
  scaleRect,
} from "../../../components/hi-dashboard-designer/utils/density/density-grid";
import {
  gridForDensity,
  NONE_DENSITY_GRID,
} from "../../../components/hi-dashboard-designer/utils/density/density-presets";

const gridSettings = ({
  lg = 12,
  rowHeight = 100,
  horizontalMargin = 10,
  verticalMargin = 10,
} = {}) => [
  {
    key: "columns",
    values: [
      { key: "lg", value: lg },
      { key: "md", value: lg },
      { key: "sm", value: 6 },
      { key: "xs", value: 4 },
      { key: "xxs", value: 2 },
    ],
  },
  { key: "grid", values: { rowHeight, horizontalMargin, verticalMargin } },
];

const NONE = gridForDensity("none");
const ROOMY = gridForDensity("roomy");
const COZY = gridForDensity("cozy");
const COMPACT = gridForDensity("compact");

const layout = () => [
  { i: "a", x: 0, y: 0, w: 6, h: 4 },
  { i: "b", x: 6, y: 0, w: 6, h: 4 },
  { i: "c", x: 0, y: 4, w: 12, h: 3 },
];

describe("density grid", () => {
  test("reads the grid currently rendered by the designer", () => {
    expect(readGrid(gridSettings())).toMatchObject({
      columns: 12,
      rowHeight: 100,
      horizontalMargin: 10,
      verticalMargin: 10,
    });
    expect(readGrid([])).toMatchObject(NONE_DENSITY_GRID);
  });

  test("derives the preset grids from the catalog", () => {
    expect(NONE).toEqual({
      columns: 12,
      rowHeight: 100,
      horizontalMargin: 10,
      verticalMargin: 10,
    });
    expect(ROOMY).toMatchObject({ columns: 12, rowHeight: 20 });
    expect(COZY).toMatchObject({ columns: 24, rowHeight: 50 });
    expect(COMPACT).toMatchObject({ columns: 24, rowHeight: 10 });
  });

  test("builds the column and row scale between two grids", () => {
    expect(buildGridScale(NONE, COMPACT)).toEqual({
      columnScale: 2,
      rowScale: 10,
    });
    expect(buildGridScale(COMPACT, NONE)).toEqual({
      columnScale: 0.5,
      rowScale: 0.1,
    });
  });

  test("None -> Compact scales x/w by columns and y/h by row height", () => {
    expect(scaleLayout(layout(), NONE, COMPACT)).toEqual([
      { i: "a", x: 0, y: 0, w: 12, h: 40 },
      { i: "b", x: 12, y: 0, w: 12, h: 40 },
      { i: "c", x: 0, y: 40, w: 24, h: 30 },
    ]);
  });

  test("Compact -> None restores the original rectangles", () => {
    const compact = scaleLayout(layout(), NONE, COMPACT);
    expect(scaleLayout(compact, COMPACT, NONE)).toEqual(layout());
  });

  test("None -> Roomy only scales rows", () => {
    expect(scaleLayout(layout(), NONE, ROOMY)).toEqual([
      { i: "a", x: 0, y: 0, w: 6, h: 20 },
      { i: "b", x: 6, y: 0, w: 6, h: 20 },
      { i: "c", x: 0, y: 20, w: 12, h: 15 },
    ]);
  });

  test("None -> Cozy scales x/w x2 and y/h x2", () => {
    expect(scaleLayout(layout(), NONE, COZY)).toEqual([
      { i: "a", x: 0, y: 0, w: 12, h: 8 },
      { i: "b", x: 12, y: 0, w: 12, h: 8 },
      { i: "c", x: 0, y: 8, w: 24, h: 6 },
    ]);
  });

  test("Roomy -> Compact matches None -> Compact", () => {
    const roomy = scaleLayout(layout(), NONE, ROOMY);
    expect(scaleLayout(roomy, ROOMY, COMPACT)).toEqual(
      scaleLayout(layout(), NONE, COMPACT)
    );
  });

  test("keeps tiles inside the target column count", () => {
    expect(scaleRect({ i: "a", x: 9, y: 0, w: 3, h: 1 }, NONE, COMPACT)).toMatchObject({
      x: 18,
      w: 6,
    });
    expect(scaleRect({ i: "a", x: 6, y: 0, w: 8, h: 1 }, NONE, COMPACT)).toMatchObject({
      x: 8,
      w: 16,
    });
  });

  test("leaves rectangles of the same grid unchanged", () => {
    const rect = { i: "a", x: 3, y: 2, w: 4, h: 1 };
    expect(scaleRect(rect, NONE, NONE)).toBe(rect);
  });

  test("ignores rectangles without numeric geometry", () => {
    expect(scaleRect({ i: "a" }, NONE, COMPACT)).toEqual({ i: "a" });
    expect(scaleLayout(null, NONE, COMPACT)).toBeNull();
  });

  test("scales the tile initial positions too", () => {
    const items = [
      { id: "a", initialPosition: { i: "a", x: 6, y: 4, w: 6, h: 4 } },
      { id: "b" },
    ];

    expect(scaleGridItems(items, NONE, COMPACT)).toEqual([
      { id: "a", initialPosition: { i: "a", x: 12, y: 40, w: 12, h: 40 } },
      { id: "b" },
    ]);
  });
});
