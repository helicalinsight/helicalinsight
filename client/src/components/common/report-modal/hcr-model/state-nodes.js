import { cloneDeep } from "lodash";
import { MODEL_TO_CATEGORY } from "./constants";
import { buildTableNode } from "./state-table";
import { buildCrosstabNode } from "./state-crosstab";
import {
  applyNodeBand,
  applyNodePosition,
  applyNodeStyle,
  buildChartNode,
  buildImageNode,
  buildLineNode,
  buildPageBreakNode,
  buildTextNode,
  createBaseNode,
} from "./state-elements";

const buildNodeFromElement = (
  element,
  bandName,
  groupRef,
  existingNodes,
  reportState,
  context
) => {
  const existing = existingNodes.find(
    (node) => String(node.id) === String(element.id)
  );
  const category =
    MODEL_TO_CATEGORY[element.type] || existing?.category || "text";
  let node;
  if (category === "advancedTable") {
    node = buildTableNode(element, existing, reportState, context);
  } else if (category === "crosstabv2") {
    node = buildCrosstabNode(element, existing, reportState, context);
  } else if (category === "chart") {
    node = buildChartNode(element, existing, context.idMap);
  } else if (category === "text") {
    node = buildTextNode(element, existing);
  } else if (category === "image") {
    node = buildImageNode(element, existing);
  } else if (category === "line") {
    node = buildLineNode(element, existing);
  } else if (category === "pageBreak") {
    node = buildPageBreakNode(element, existing);
  } else {
    node = existing
      ? cloneDeep(existing)
      : createBaseNode(element, category);
  }

  node.id = existing?.id || element.id || node.id;
  applyNodeBand(node, bandName, groupRef);
  applyNodePosition(node, element.position);
  applyNodeStyle(node, element.style);
  if (element.printRepeatedValues === false) {
    node.printRepeatedValues = false;
  } else if (element.printRepeatedValues === true) {
    node.printRepeatedValues = true;
  }
  return node;
};

export const buildNodes = (
  model,
  reportState,
  idMap = new Map(),
  layoutTableStyles
) => {
  const existingNodes = reportState.hcrDiagramNodesData || [];
  const context = {
    idMap,
    tableStyles: cloneDeep(reportState.tableStyles || []),
    layoutTableStyles:
      layoutTableStyles === undefined
        ? undefined
        : cloneDeep(layoutTableStyles),
  };
  const nodes = [];
  (model.bands || []).forEach((band) => {
    (band.elements || []).forEach((element) => {
      const node = buildNodeFromElement(
        element,
        band.name,
        band.groupRef,
        existingNodes,
        reportState,
        context
      );
      if (node) nodes.push(node);
    });
  });
  reportState.tableStyles = context.tableStyles;
  return nodes;
};
