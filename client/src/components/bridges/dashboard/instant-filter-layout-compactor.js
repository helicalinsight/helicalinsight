/**
 * Shortens Instant BI filter / apply-reset rows and pulls content below up.
 * Uses fractional grid units so Year/Apply sit closer without CSS class edits.
 */
export class InstantFilterLayoutCompactor {
  // Whole number so dashboard specs/models keep integer heights and y values.
  static HEIGHT = 1;

  static TYPES = new Set(["filter-component", "apply-reset"]);

  static compact(dashboardConfig = {}) {
    const gridItemsData = (Array.isArray(dashboardConfig.gridItemsData)
      ? dashboardConfig.gridItemsData
      : []
    ).map((item) => ({
      ...item,
      initialPosition: item?.initialPosition
        ? { ...item.initialPosition }
        : item?.initialPosition,
    }));
    const layout = (Array.isArray(dashboardConfig.layout) ? dashboardConfig.layout : [])
      .map((entry) => ({ ...entry }));
    const typeById = new Map(gridItemsData.map((item) => [item.id, item.compType]));

    const bands = new Map();
    layout.forEach((entry) => {
      if (!InstantFilterLayoutCompactor.TYPES.has(typeById.get(entry.i))) return;
      const y = Number(entry.y) || 0;
      const h = Number(entry.h) || 1;
      if (!bands.has(y)) bands.set(y, { ids: [], h: 0 });
      const band = bands.get(y);
      band.ids.push(entry.i);
      band.h = Math.max(band.h, h);
    });

    const shifts = [...bands.entries()]
      .map(([y, band]) => ({
        y,
        ids: band.ids,
        delta: Math.max(0, band.h - InstantFilterLayoutCompactor.HEIGHT),
      }))
      .filter((band) => band.delta > 0)
      .sort((left, right) => right.y - left.y);

    bands.forEach((band) => {
      layout.forEach((entry) => {
        if (band.ids.includes(entry.i)) {
          entry.h = InstantFilterLayoutCompactor.HEIGHT;
        }
      });
      gridItemsData.forEach((item) => {
        if (band.ids.includes(item.id) && item.initialPosition) {
          item.initialPosition.h = InstantFilterLayoutCompactor.HEIGHT;
        }
      });
    });

    shifts.forEach(({ y, delta }) => {
      layout.forEach((entry) => {
        if ((Number(entry.y) || 0) > y) {
          entry.y = (Number(entry.y) || 0) - delta;
        }
      });
      gridItemsData.forEach((item) => {
        if (!item.initialPosition) return;
        if ((Number(item.initialPosition.y) || 0) > y) {
          item.initialPosition.y = (Number(item.initialPosition.y) || 0) - delta;
        }
      });
    });

    return {
      ...dashboardConfig,
      gridItemsData,
      layout,
      designerLayout: layout,
    };
  }
}

export default InstantFilterLayoutCompactor;
