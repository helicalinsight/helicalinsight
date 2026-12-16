import { isEqual } from "lodash";
import { v4 as uuidv4 } from "uuid";
import { getCrosstabConfigV2 } from "../../../hi-canned-reports/hcrCanvas/hcrCanvasPaneHelperMethods";
import { getQueryFields } from "./state-defaults";
import { createBaseNode, resolveDatasetId } from "./state-elements";
import { decodeStyleSpacing } from "./style-codec";

const buildCrosstabModelStyles = (element, nodeId, context) => {
  const layoutStyles = context.layoutTableStyles;
  const ownedStyles = Array.isArray(layoutStyles)
    ? layoutStyles.filter((style) => style.crosstabId === nodeId)
    : [];
  const sourceStyles = ownedStyles.length
    ? ownedStyles
    : element.styles || [];
  return sourceStyles.map((style) => {
    const decodedStyle = decodeStyleSpacing(style);
    const modelStyle = {
      ...decodedStyle,
      id: decodedStyle.id || uuidv4(),
      crosstabId: nodeId,
    };
    if (modelStyle.styleName === undefined && modelStyle.name !== undefined) {
      modelStyle.styleName = modelStyle.name;
    }
    if (!(Array.isArray(layoutStyles) && ownedStyles.length)) {
      modelStyle.isChanged = decodedStyle.isChanged ?? true;
    }
    return modelStyle;
  });
};

const replaceStyleReferences = (value, styleIdMap) => {
  if (Array.isArray(value)) {
    return value.map((item) => replaceStyleReferences(item, styleIdMap));
  }
  if (value && typeof value === "object") {
    const result = {};
    Object.keys(value).forEach((key) => {
      if (key === "styleNameReference" && styleIdMap[value[key]]) {
        result[key] = styleIdMap[value[key]];
      } else {
        result[key] = replaceStyleReferences(value[key], styleIdMap);
      }
    });
    return result;
  }
  return value;
};

export const buildCrosstabNode = (element, existing, reportState, context) => {
  const nodeId = existing?.id || element.id || `node-${uuidv4()}`;
  const datasetId = resolveDatasetId(element.dataset, existing, context.idMap);
  const selectedRowFields = (element.rows || []).map((row) => row.field);
  const selectedColumnFields = (element.columns || []).map(
    (column) => column.field
  );
  const selectedMeasures = (element.measures || []).map(
    (measure) => measure.field
  );
  const measuresAggregateMap = (element.measures || []).reduce(
    (result, measure) => {
      result[measure.field] = measure.aggregate || "Sum";
      return result;
    },
    {}
  );
  const totals = element.totals || {};
  const flags = {
    measuresLayout: element.measuresLayout || "vertical",
    enableMeasureHeaders: totals.measureHeaders ?? false,
    enableTotalsHeaders: totals.totalsHeaders ?? false,
    enableGrandTotals: totals.grand?.enabled ?? true,
    enableSubTotals: totals.sub?.enabled ?? true,
    grandTotalPosition: totals.grand?.position || "END",
    subTotalPosition: totals.sub?.position || "END",
    repeatColumnHeaders: element.repeatColumnHeaders ?? true,
    repeatRowHeaders: element.repeatRowHeaders ?? true,
    columnBreakOffset: element.columnBreakOffset ?? 10,
  };
  const modelStyles = buildCrosstabModelStyles(element, nodeId, context);
  const existingStyles = (context.tableStyles || []).filter(
    (style) => style.crosstabId === nodeId
  );
  const stylesChanged = !isEqual(existingStyles, modelStyles);
  const changed =
    !existing ||
    stylesChanged ||
    !isEqual(existing.selectedRowFields || [], selectedRowFields) ||
    !isEqual(existing.selectedColumnFields || [], selectedColumnFields) ||
    !isEqual(existing.selectedMeasures || [], selectedMeasures) ||
    !isEqual(existing.measuresAggregateMap || {}, measuresAggregateMap) ||
    !isEqual(
      {
        measuresLayout: existing.measuresLayout,
        enableMeasureHeaders: existing.enableMeasureHeaders,
        enableTotalsHeaders: existing.enableTotalsHeaders,
        enableGrandTotals: existing.enableGrandTotals,
        enableSubTotals: existing.enableSubTotals,
        grandTotalPosition: existing.grandTotalPosition,
        subTotalPosition: existing.subTotalPosition,
        repeatColumnHeaders: existing.repeatColumnHeaders,
        repeatRowHeaders: existing.repeatRowHeaders,
        columnBreakOffset: existing.columnBreakOffset,
      },
      flags
    );

  if (existing && !changed) {
    return {
      ...existing,
      selectedQueryID: datasetId,
    };
  }

  const fields = getQueryFields(reportState, datasetId);
  const otherStyles = (context.tableStyles || []).filter(
    (style) => style.crosstabId !== nodeId
  );
  const config = getCrosstabConfigV2({
    columnFields: selectedColumnFields,
    rowFields: selectedRowFields,
    measures: selectedMeasures,
    nodeId,
    fields,
    measuresAggregateMap,
    tableStyles: otherStyles,
    ...flags,
  });
  const generatedStyles = config.styles || [];
  const styleIdMap = {};
  let matchedStyles = 0;
  if (modelStyles.length) {
    generatedStyles.forEach((style) => {
      const suffix = String(style.styleName || "").split("_").pop();
      const modelStyle = modelStyles.find(
        (item) =>
          String(item.styleName || "").split("_").pop() === suffix
      );
      if (modelStyle) {
        styleIdMap[style.id] = modelStyle.id;
        matchedStyles += 1;
      }
    });
  }
  const useModelStyles =
    modelStyles.length > 0 && matchedStyles === generatedStyles.length;
  const finalConfig = useModelStyles
    ? replaceStyleReferences(config, styleIdMap)
    : config;
  const styles = useModelStyles ? modelStyles : generatedStyles;
  context.tableStyles = [...otherStyles, ...styles];
  return {
    ...(existing || createBaseNode(element, "crosstabv2")),
    id: nodeId,
    name: "crossTabv2",
    label: "crossTabv2",
    renderKey: "crosstabv2",
    category: "crosstabv2",
    config: {
      columnGroups: finalConfig.columnGroups,
      rowGroups: finalConfig.rowGroups,
      measureCells: finalConfig.measureCells,
      measures: finalConfig.measures,
      nodes: finalConfig.nodes,
      crosstabHeader: finalConfig.crosstabHeaderCell,
      colWidths: finalConfig.colWidths,
      rowHeights: finalConfig.rowHeights,
    },
    selectedQueryID: datasetId,
    selectedFields: fields.length
      ? fields.map((field) => field.name)
      : existing?.selectedFields || [],
    selectedColumnFields,
    selectedRowFields,
    selectedMeasures,
    measuresAggregateMap,
    ...flags,
    isAppliedClicked: true,
    copiedConfig: {},
    isCTConstructed: true,
    nodeWidth: existing?.nodeWidth || 250,
    nodeHeight: existing?.nodeHeight || 75,
    width: Math.max(config.width || 0, existing?.width || 0) || 400,
    height: Math.max(config.height || 0, existing?.height || 0) || 300,
  };
};
