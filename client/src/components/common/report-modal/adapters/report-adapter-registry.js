/**
 * Central registry mapping logical report types (`hreport`, `canned`, future types)
 * to their schema/execution adapter so a single ReportModalDrawer serves all report types.
 */

const adapterRegistry = new Map();

/**
 * Registers a report adapter under a report type identifier.
 */
export const registerReportAdapter = (reportType, adapter) => {
  const key = String(reportType || "").trim();
  if (!key || !adapter || typeof adapter !== "object") {
    throw new Error("registerReportAdapter requires a non-empty reportType and adapter object.");
  }
  adapterRegistry.set(key, adapter);
  return adapter;
};

/**
 * Retrieves the registered adapter for a given report type.
 */
export const getReportAdapter = (reportType) => {
  const key = String(reportType || "").trim();
  return adapterRegistry.get(key) || null;
};
