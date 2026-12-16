import {
  DEFAULT_DASHBOARD_DENSITY,
  getDashboardDensityPreset,
  listDashboardDensityOptions,
} from "../dashboard-template-catalog";

/**
 * Density preset catalog for the dashboard grid.
 *
 * The presets live in dashboard-themes.json. This module only reads them and
 * turns a preset into a grid contract (columns, row height, gaps). It never
 * touches a layout.
 */

export { DEFAULT_DASHBOARD_DENSITY, listDashboardDensityOptions };

export const NONE_DENSITY_GRID = Object.freeze({
  columns: 12,
  rowHeight: 100,
  horizontalMargin: 10,
  verticalMargin: 10,
});

const BREAKPOINT_KEYS = ["lg", "md", "sm", "xs", "xxs"];
const BASE_BREAKPOINTS = { lg: 12, md: 12, sm: 6, xs: 4, xxs: 2 };

const positiveNumber = (value, fallback) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const numberOr = (value, fallback) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

/** Column count per responsive breakpoint for a grid with `columns` columns. */
export const breakpointsForColumns = (columns) => {
  const scale = columns / NONE_DENSITY_GRID.columns;
  return BREAKPOINT_KEYS.reduce((breakpoints, key) => {
    breakpoints[key] = Math.max(2, Math.round(BASE_BREAKPOINTS[key] * scale));
    return breakpoints;
  }, {});
};

/** Turns a density selection ("", "none", "roomy", "cozy", "compact") into a grid. */
export const gridForDensity = (density = "") => {
  const preset = getDashboardDensityPreset(density);
  if (!preset) return { ...NONE_DENSITY_GRID };
  const columns = Math.round(
    positiveNumber(preset.columns, NONE_DENSITY_GRID.columns)
  );
  return {
    columns,
    rowHeight: Math.round(
      positiveNumber(preset.rowHeight, NONE_DENSITY_GRID.rowHeight)
    ),
    horizontalMargin: numberOr(
      preset.horizontalMargin,
      NONE_DENSITY_GRID.horizontalMargin
    ),
    verticalMargin: numberOr(
      preset.verticalMargin,
      NONE_DENSITY_GRID.verticalMargin
    ),
  };
};
