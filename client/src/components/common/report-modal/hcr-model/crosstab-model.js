import { isEmpty } from "lodash";

export const buildCrosstabElement = (node, element) => {
  if (node.selectedQueryID !== undefined && node.selectedQueryID !== null) {
    element.dataset = node.selectedQueryID;
  }
  if (node.selectedRowFields?.length) {
    element.rows = node.selectedRowFields.map((field) => ({ field }));
  }
  if (node.selectedColumnFields?.length) {
    element.columns = node.selectedColumnFields.map((field) => ({ field }));
  }
  if (node.selectedMeasures?.length) {
    element.measures = node.selectedMeasures.map((field) => ({
      field,
      aggregate: node.measuresAggregateMap?.[field] || "Sum",
    }));
  }
  if (node.measuresLayout && node.measuresLayout !== "vertical") {
    element.measuresLayout = node.measuresLayout;
  }
  const totals = {};
  if (node.enableGrandTotals !== true || node.grandTotalPosition !== "END") {
    totals.grand = {
      enabled: node.enableGrandTotals !== false,
      position: node.grandTotalPosition || "END",
    };
  }
  if (node.enableSubTotals !== true || node.subTotalPosition !== "END") {
    totals.sub = {
      enabled: node.enableSubTotals !== false,
      position: node.subTotalPosition || "END",
    };
  }
  if (node.enableMeasureHeaders) totals.measureHeaders = true;
  if (node.enableTotalsHeaders) totals.totalsHeaders = true;
  if (!isEmpty(totals)) element.totals = totals;
  if (node.repeatColumnHeaders === false) element.repeatColumnHeaders = false;
  if (node.repeatRowHeaders === false) element.repeatRowHeaders = false;
  if (node.columnBreakOffset !== undefined && node.columnBreakOffset !== 10) {
    element.columnBreakOffset = node.columnBreakOffset;
  }
  return element;
};
