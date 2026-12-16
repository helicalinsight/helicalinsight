import { breakpointsForColumns, gridForDensity } from "./density-presets";
import { readGrid, scaleGridItems, scaleLayout } from "./density-grid";

/**
 * Applies a density preset to the dashboard grid.
 *
 * Grid settings are written first from the target preset, while the tile
 * rectangles are converted from the grid that was active before the switch.
 * Filters and every other tile are treated the same way.
 */
export const applyDensity = ({
  gridSettings = [],
  layout = [],
  gridItemsData = [],
  density = "",
} = {}) => {
  const from = readGrid(gridSettings);
  const to = gridForDensity(density);
  const breakpoints = breakpointsForColumns(to.columns);

  const nextGridSettings = (Array.isArray(gridSettings) ? gridSettings : []).map(
    (entry) => {
      if (entry?.key === "grid") {
        return {
          ...entry,
          values: {
            ...entry.values,
            rowHeight: to.rowHeight,
            horizontalMargin: to.horizontalMargin,
            verticalMargin: to.verticalMargin,
          },
        };
      }
      if (entry?.key === "columns") {
        return {
          ...entry,
          values: (entry.values || []).map((value) => ({
            ...value,
            value: breakpoints[value?.key] ?? value?.value,
          })),
        };
      }
      return entry;
    }
  );

  return {
    gridSettings: nextGridSettings,
    layout: scaleLayout(layout, from, to),
    gridItemsData: scaleGridItems(gridItemsData, from, to),
    grid: to,
  };
};
