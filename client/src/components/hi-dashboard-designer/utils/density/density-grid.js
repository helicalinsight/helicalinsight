import { NONE_DENSITY_GRID } from "./density-presets";

/**
 * Pure grid calibration maths for the dashboard density presets.
 *
 * Only the grid dimensions drive the conversion:
 *   colScale = target.columns / current.columns
 *   rowScale = current.rowHeight / target.rowHeight   (smaller rows => bigger h)
 *
 * Margins are left to React Grid Layout; they are not part of the maths.
 */

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

const positiveNumber = (value, fallback) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

/** Reads the grid the designer is currently rendering from gridSettings. */
export const readGrid = (gridSettings = []) => {
  const entries = Array.isArray(gridSettings) ? gridSettings : [];
  const gridValues =
    entries.find((entry) => entry?.key === "grid")?.values || {};
  const columnValues =
    entries.find((entry) => entry?.key === "columns")?.values || [];
  const columns = Math.round(
    positiveNumber(
      columnValues.find((entry) => entry?.key === "lg")?.value,
      NONE_DENSITY_GRID.columns
    )
  );
  return {
    columns,
    rowHeight: Math.round(
      positiveNumber(gridValues.rowHeight, NONE_DENSITY_GRID.rowHeight)
    ),
    horizontalMargin: Number.isFinite(Number(gridValues.horizontalMargin))
      ? Number(gridValues.horizontalMargin)
      : NONE_DENSITY_GRID.horizontalMargin,
    verticalMargin: Number.isFinite(Number(gridValues.verticalMargin))
      ? Number(gridValues.verticalMargin)
      : NONE_DENSITY_GRID.verticalMargin,
  };
};

export const buildGridScale = (from = {}, to = {}) => ({
  columnScale: to.columns / from.columns,
  rowScale: from.rowHeight / to.rowHeight,
});

/**
 * Scales one tile rectangle from grid `from` to grid `to`.
 * x/w follow the column scale, y/h follow the row-height scale.
 */
export const scaleRect = (rect, from, to) => {
  if (!rect || typeof rect !== "object") return rect;
  const [x, y, w, h] = [rect.x, rect.y, rect.w, rect.h].map(Number);
  if ([x, y, w, h].some((value) => !Number.isFinite(value))) return rect;

  const { columnScale, rowScale } = buildGridScale(from, to);
  if (columnScale === 1 && rowScale === 1) return rect;

  const targetColumns = to.columns;
  const startColumn = Math.round(x * columnScale);
  const endColumn = Math.round((x + w) * columnScale);
  let width = Math.max(1, Math.min(targetColumns, endColumn - startColumn));
  const nextX = clamp(startColumn, 0, Math.max(0, targetColumns - width));
  width = Math.max(1, Math.min(width, targetColumns - nextX));

  return {
    ...rect,
    x: nextX,
    y: Math.max(0, Math.round(y * rowScale)),
    w: width,
    h: Math.max(1, Math.round(h * rowScale)),
  };
};

export const scaleLayout = (layout, from, to) =>
  Array.isArray(layout)
    ? layout.map((rect) => scaleRect(rect, from, to))
    : layout;

export const scaleGridItems = (gridItemsData, from, to) =>
  Array.isArray(gridItemsData)
    ? gridItemsData.map((item) =>
      item?.initialPosition
        ? {
          ...item,
          initialPosition: scaleRect(item.initialPosition, from, to),
        }
        : item
    )
    : gridItemsData;
