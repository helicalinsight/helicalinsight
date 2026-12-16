import { isEqual } from "lodash";
import { v4 as uuidv4 } from "uuid";
import {
  getAdvancedTableConfig,
  getStyleNameReference,
  getTableDefaultStyles,
} from "../../../hi-canned-reports/hcrCanvas/hcrCanvasPaneHelperMethods";
import {
  HCR_TABLE_DATA_CELL_WIDTH,
  hcrTableBandOrder,
  hcrTableBandsTypes,
  hcrTableNodeInitialConfig,
} from "../../../hi-canned-reports/hcr-constants";
import { getQueryFields } from "./state-defaults";
import { createBaseNode, resolveDatasetId } from "./state-elements";
import { decodeStyleSpacing } from "./style-codec";
import { getTableColumnsFromNode } from "./table-model";

const buildStateTableConfig = (element = {}) => {
  const tableConfig = {
    ...hcrTableNodeInitialConfig,
    ...(element.tableConfig || {}),
  };
  if (element.bands) {
    tableConfig.addTableHeader = element.bands.tableHeader !== false;
    tableConfig.addTableFooter = element.bands.tableFooter !== false;
    tableConfig.addColumnHeader = element.bands.columnHeader !== false;
    tableConfig.addColumnFooter = element.bands.columnFooter !== false;
    tableConfig.addGroupHeader = element.bands.groupHeader !== false;
    tableConfig.addGroupFooter = element.bands.groupFooter !== false;
  }
  return tableConfig;
};

const buildTableModelStyles = (element, nodeId, context) => {
  const layoutStyles = context.layoutTableStyles;
  const ownedStyles = Array.isArray(layoutStyles)
    ? layoutStyles.filter((style) => style.tableId === nodeId)
    : [];
  const sourceStyles = ownedStyles.length
    ? ownedStyles
    : element.styles || [];
  return sourceStyles.map((style) => {
    const modelStyle = decodeStyleSpacing(style);
    return {
      ...modelStyle,
      id: modelStyle.id || uuidv4(),
      tableId: nodeId,
      ...(Array.isArray(layoutStyles) && ownedStyles.length
        ? {}
        : { isChanged: modelStyle.isChanged ?? true }),
    };
  });
};

const addCellTextNode = (nodes, cell, label, options = {}) => {
  const nodeId = `node-${uuidv4()}`;
  const textNode = {
    id: nodeId,
    name: options.name || "text",
    label,
    borders: {},
    padding: {},
    width: cell.width,
    height: cell.height,
    renderKey: "text",
    parentKey: "elements",
    isLeaf: true,
    repeat: options.repeat || "na",
    category: "text",
    zIndex: 10,
    type: options.type || "defaultNodes",
    fontSize: 10,
    band: cell.bandType,
    isTableCell: true,
    cellId: cell.id,
  };
  if (options.backendDataType) {
    textNode.backendDataType = options.backendDataType;
  }
  cell.nodeIds.push(nodeId);
  nodes[nodeId] = textNode;
};

export const buildTableNode = (element, existing, reportState, context) => {
  const nodeId = existing?.id || element.id || `node-${uuidv4()}`;
  const datasetId = resolveDatasetId(element.dataset, existing, context.idMap);
  const tableColumns = (element.columns || []).map((column) => ({
    field: column.field,
    label: column.label || column.field,
    width: column.width ?? HCR_TABLE_DATA_CELL_WIDTH,
  }));
  const groupBy = element.groupBy || [];
  const tableConfig = buildStateTableConfig(element);
  const existingColumns = getTableColumnsFromNode(existing);
  const columnsChanged =
    !existing ||
    !isEqual(
      existingColumns.map((column) => [
        column.field,
        column.label,
        column.width,
      ]),
      tableColumns.map((column) => [
        column.field,
        column.label,
        column.width,
      ])
    );
  const configChanged =
    existing && !isEqual(existing.tableConfig || {}, tableConfig);
  const groupChanged =
    existing && !isEqual(existing.selectedGroupFields || [], groupBy);
  const modelStyles = buildTableModelStyles(element, nodeId, context);
  const existingStyles = (context.tableStyles || []).filter(
    (style) => style.tableId === nodeId
  );
  const stylesChanged = !isEqual(existingStyles, modelStyles);

  if (
    existing &&
    !columnsChanged &&
    !configChanged &&
    !groupChanged &&
    !stylesChanged
  ) {
    return {
      ...existing,
      selectedQueryID: datasetId,
    };
  }

  const defaultStyles = modelStyles.length
    ? modelStyles
    : getTableDefaultStyles(
        nodeId,
        (context.tableStyles || []).filter((style) => style.tableId !== nodeId)
      );
  const config = getAdvancedTableConfig(
    tableColumns.length || 1,
    HCR_TABLE_DATA_CELL_WIDTH,
    tableConfig,
    [],
    groupBy,
    defaultStyles
  );
  tableColumns.forEach((column, index) => {
    const columnId = config.columnOrder[index];
    if (columnId && config.columns[columnId]) {
      config.columns[columnId].width = column.width;
    }
    Object.values(config.cells).forEach((cell) => {
      if (cell.columnId === columnId) {
        cell.width = column.width;
      }
    });
  });
  Object.values(config.cells).forEach((cell) => {
    cell.styleNameReference = getStyleNameReference(
      defaultStyles,
      cell.bandType
    );
  });
  const tableNodes = {};
  tableColumns.forEach((column, index) => {
    const columnId = config.columnOrder[index];
    if (!columnId) return;
    const headerCell =
      config.cells[
        `${columnId}-${hcrTableBandsTypes.COLUMN_HEADER}`
      ];
    if (headerCell && column.label) {
      addCellTextNode(tableNodes, headerCell, column.label);
    }
    const dataCell =
      config.cells[`${columnId}-${hcrTableBandsTypes.COLUMN_DATA}`];
    if (dataCell && column.field) {
      const queryField = getQueryFields(reportState, datasetId).find(
        (field) => field.name === column.field
      );
      addCellTextNode(
        tableNodes,
        dataCell,
        `$F{${column.field}}`,
        {
          name: column.field,
          repeat: "rd",
          type: "queryField",
          backendDataType: queryField?.clazz,
        }
      );
    }
  });
  context.tableStyles = [
    ...(context.tableStyles || []).filter((style) => style.tableId !== nodeId),
    ...defaultStyles,
  ];
  const fields = getQueryFields(reportState, datasetId);
  const bandHeight = hcrTableBandOrder.reduce(
    (total, band) => total + (config.bands?.[band]?.height || 0),
    0
  );
  return {
    ...(existing || createBaseNode(element, "advancedTable")),
    ...config,
    id: nodeId,
    name: "advancedTable",
    label: "advancedTable",
    renderKey: "advancedTable",
    category: "advancedTable",
    nodes: tableNodes,
    tableConfig,
    selectedQueryID: datasetId,
    selectedFields: fields.length
      ? fields.map((field) => field.name)
      : existing?.selectedFields || [],
    selectedColumnFields: tableColumns.map((column) => column.field),
    selectedGroupFields: groupBy,
    isTableConstructed: true,
    nodeWidth: existing?.nodeWidth || HCR_TABLE_DATA_CELL_WIDTH,
    nodeHeight: existing?.nodeHeight || 130,
    width:
      existing?.width ||
      tableColumns.reduce((total, column) => total + column.width, 0) ||
      550,
    height: existing?.height || bandHeight || 220,
    copiedConfig: existing?.copiedConfig || {},
    applyDefaultBorders:false
  };
};
