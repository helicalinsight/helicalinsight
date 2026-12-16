import { cloneDeep } from "lodash";
import { v4 as uuidv4 } from "uuid";
import { CHART_STYLE_KEYS } from "./constants";
import { getRepeatForBand } from "./bands";
import { decodeStyleSpacing } from "./style-codec";

export const resolveDatasetId = (datasetId, existing, idMap) => {
  if (datasetId === undefined || datasetId === null) {
    return existing?.selectedQueryID ?? null;
  }
  return idMap.get(String(datasetId)) ?? datasetId;
};

export const createBaseNode = (element = {}, category = "text") => ({
  id: element.id || `node-${uuidv4()}`,
  name: category,
  label: category,
  renderKey: category,
  parentKey: "elements",
  isLeaf: true,
  repeat: "na",
  category,
  zIndex: 10,
  type: "defaultNodes",
  fontSize: 10,
  fontFamily: "Serif",
  borders: {},
  padding: {},
  width: element.position?.width ?? 100,
  height: element.position?.height ?? 30,
  x: element.position?.x ?? 0,
  y: element.position?.y ?? 0,
});

export const applyNodeStyle = (node, style = {}) => {
  const decodedStyle = decodeStyleSpacing(style || {});
  Object.keys(decodedStyle).forEach((key) => {
    if (CHART_STYLE_KEYS.includes(key)) return;
    node[key] = cloneDeep(decodedStyle[key]);
  });
};

export const applyNodePosition = (node, position = {}) => {
  if (position.x !== undefined) node.x = position.x;
  if (position.y !== undefined) node.y = position.y;
  if (position.width !== undefined) node.width = position.width;
  if (position.height !== undefined) node.height = position.height;
};

export const applyNodeBand = (node, bandName, groupRef) => {
  const band = getRepeatForBand(bandName, groupRef);
  node.repeat = band.repeat;
  if (band.rt) node.rt = band.rt;
  if (band.pg) node.pg = band.pg;
  if (band.cl) node.cl = band.cl;
  if (band.gp) node.gp = band.gp;
};

export const buildTextNode = (element, existing) => {
  const node = existing
    ? cloneDeep(existing)
    : createBaseNode(element, "text");
  node.category = "text";
  node.renderKey = "text";
  node.type = "defaultNodes";
  node.name = "text";
  delete node.isNewCalculation;
  const expression = element.expression;
  const value = element.value;
  if (expression) {
    node.label = expression;
    const match = String(expression).match(/^\$(?:V|F)\{(.+)\}$/);
    if (String(expression).startsWith("$V{")) {
      node.type = "calculatedParams";
      node.name = match?.[1] || node.name;
      node.isNewCalculation = true;
    } else if (String(expression).startsWith("$F{")) {
      node.type = "queryField";
      node.name = match?.[1] || node.name;
    }
  } else if (value !== undefined) {
    node.label = `"${value}"`;
  }
  return node;
};

export const buildChartNode = (element, existing, idMap) => {
  const node = existing
    ? cloneDeep(existing)
    : createBaseNode(element, "chart");
  node.category = "chart";
  node.renderKey = "chart";
  node.name = "chart";
  node.label = "Chart";
  node.selectedQueryID = resolveDatasetId(
    element.dataset,
    existing,
    idMap
  );
  node.chartType = element.chartType || existing?.chartType || "bar";
  ["xField", "yField", "colorField", "labelField"].forEach((field) => {
    if (element[field] !== undefined) node[field] = element[field];
  });
  node.evaluationTime = element.evaluationTime || "Report";
  node.renderType = element.renderType || "svg";
  node.theme = element.theme || "default";
  const style = element.style || {};
  if (style.title) node.chartTitle = cloneDeep(style.title);
  if (style.subTitle) node.chartSubtitle = cloneDeep(style.subTitle);
  if (style.legend) node.chartLegend = cloneDeep(style.legend);
  if (style.label) node.chartItemLabel = cloneDeep(style.label);
  if (style.color) node.chartColors = cloneDeep(style.color);
  node.nodeWidth = existing?.nodeWidth || node.width;
  node.nodeHeight = existing?.nodeHeight || node.height;
  return node;
};

export const buildImageNode = (element, existing) => {
  const node = existing
    ? cloneDeep(existing)
    : createBaseNode(element, "image");
  node.category = "image";
  node.renderKey = "image";
  node.name = "image";
  node.label = "Image";
  if (element.imagePath !== undefined) node.imagePath = element.imagePath;
  if (element.imageResourceId !== undefined) {
    node.imageResourceId = element.imageResourceId;
  }
  return node;
};

export const buildLineNode = (element, existing) => {
  const node = existing
    ? cloneDeep(existing)
    : createBaseNode(element, "line");
  node.category = "line";
  node.renderKey = "line";
  node.name = "line";
  node.label = "Line";
  return node;
};

export const buildPageBreakNode = (element, existing) => {
  const node = existing
    ? cloneDeep(existing)
    : createBaseNode(element, "pageBreak");
  node.category = "pageBreak";
  node.renderKey = "pageBreak";
  node.name = "pageBreak";
  node.label = "Page Break";
  return node;
};
