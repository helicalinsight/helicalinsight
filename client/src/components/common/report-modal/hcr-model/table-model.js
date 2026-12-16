import { isEmpty, isEqual, omitBy } from "lodash";
import {
  HCR_TABLE_DATA_CELL_WIDTH,
  hcrTableBandsTypes,
  hcrTableNodeInitialConfig,
} from "../../../hi-canned-reports/hcr-constants";
import { TABLE_BAND_CONFIG_KEYS } from "./constants";

export const getCellNode = (node, columnId, bandType) => {
  const cell = node?.cells?.[`${columnId}-${bandType}`];
  if (!cell?.nodeIds?.length) return undefined;
  return cell.nodeIds.map((nodeId) => node?.nodes?.[nodeId]).find(Boolean);
};

export const getTableColumnsFromNode = (node) => {
  if (!node?.columnOrder?.length) return [];
  return node.columnOrder.map((columnId) => {
    const column = node.columns?.[columnId] || {};
    const headerNode = getCellNode(
      node,
      columnId,
      hcrTableBandsTypes.COLUMN_HEADER
    );
    const field = headerNode?.label || column.name || "";
    return {
      field,
      label: headerNode?.label || field,
      width: column.width ?? HCR_TABLE_DATA_CELL_WIDTH,
    };
  });
};

export const getTableBandFlags = (tableConfig = {}) => ({
  tableHeader: tableConfig.addTableHeader !== false,
  tableFooter: tableConfig.addTableFooter !== false,
  columnHeader: tableConfig.addColumnHeader !== false,
  columnFooter: tableConfig.addColumnFooter !== false,
  groupHeader: tableConfig.addGroupHeader !== false,
  groupFooter: tableConfig.addGroupFooter !== false,
});

const getTableConfigOverrides = (tableConfig = {}) => {
  const config = omitBy(
    tableConfig || {},
    (value, key) => TABLE_BAND_CONFIG_KEYS.includes(key) || value === undefined
  );
  return Object.keys(config).reduce((changed, key) => {
    if (!isEqual(config[key], hcrTableNodeInitialConfig[key])) {
      changed[key] = config[key];
    }
    return changed;
  }, {});
};

export const buildTableElement = (node, element) => {
  if (node.selectedQueryID !== undefined && node.selectedQueryID !== null) {
    element.dataset = node.selectedQueryID;
  }
  const columns = getTableColumnsFromNode(node)
    .filter((column) => column.field)
    .map((column) => {
      const modelColumn = { field: column.field };
      if (column.label && column.label !== column.field) {
        modelColumn.label = column.label;
      }
      if (column.width !== HCR_TABLE_DATA_CELL_WIDTH) {
        modelColumn.width = column.width;
      }
      return modelColumn;
    });
  if (columns.length) element.columns = columns;
  if (node.selectedGroupFields?.length) {
    element.groupBy = [...node.selectedGroupFields];
  }
  const bands = getTableBandFlags(node.tableConfig);
  if (Object.values(bands).some((value) => value === false)) {
    element.bands = bands;
  }
  const tableConfig = getTableConfigOverrides(node.tableConfig);
  if (!isEmpty(tableConfig)) element.tableConfig = tableConfig;
  return element;
};
