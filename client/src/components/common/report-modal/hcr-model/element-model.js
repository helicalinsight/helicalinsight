import { cloneDeep, isEmpty, isEqual } from "lodash";
import {
  CATEGORY_TO_MODEL,
  DEFAULT_ELEMENT_BORDERS,
  DEFAULT_ELEMENT_PADDING,
  ELEMENT_STYLE_DEFAULTS,
} from "./constants";
import { compact, round } from "./utils";
import { encodeStyleSpacing } from "./style-codec";
import { buildTableElement } from "./table-model";
import { buildCrosstabElement } from "./crosstab-model";

const BORDER_SIDES = ["Top", "Bottom", "Right", "Left"];

const normalizeBorderSides = (borders = {}) =>
  BORDER_SIDES.reduce((result, side) => {
    const value =
      borders[side] ??
      borders[side.toLowerCase()] ??
      borders[side.toUpperCase()];
    if (value !== undefined) result[side] = value;
    return result;
  }, {});

const normalizePadding = (padding = {}) => {
  if (typeof padding === "number") {
    return BORDER_SIDES.reduce((result, side) => {
      result[side] = padding;
      return result;
    }, {});
  }
  return BORDER_SIDES.reduce((result, side) => {
    const value =
      padding[side] ??
      padding[side.toLowerCase()] ??
      padding[side.toUpperCase()];
    if (value !== undefined) result[side] = value;
    return result;
  }, {});
};

const isDefaultBorder = (borders) =>
  !isEmpty(borders) &&
  isEqual(normalizeBorderSides(borders), DEFAULT_ELEMENT_BORDERS);

const isDefaultPadding = (padding) =>
  !isEmpty(padding) &&
  isEqual(normalizePadding(padding), DEFAULT_ELEMENT_PADDING);

export const buildElementStyle = (node = {}, type = "") => {
  const style = {};
  ELEMENT_STYLE_DEFAULTS.forEach(([modelKey, stateKey, defaultValue]) => {
    const value = node[stateKey];
    if (value !== undefined && !isEqual(value, defaultValue)) {
      style[modelKey] = cloneDeep(value);
    }
  });

  if (node.fill && String(node.fill).toLowerCase() !== "#ffffff") {
    style.fill = cloneDeep(node.fill);
  }
  if (!isEmpty(node.borders) && !isDefaultBorder(node.borders)) {
    style.borders = cloneDeep(node.borders);
  }
  if (!isEmpty(node.padding) && !isDefaultPadding(node.padding)) {
    style.padding = cloneDeep(node.padding);
  }
  if (!isEmpty(node.lineStyles)) {
    style.lineStyles = cloneDeep(node.lineStyles);
  }

  if (type === "line") {
    if (node.stroke !== undefined) style.stroke = node.stroke;
    if (node.style !== undefined) style.style = node.style;
    if (node.color !== undefined) style.color = node.color;
    if (node.direction !== undefined) style.direction = node.direction;
  }

  return encodeStyleSpacing(style);
};

const buildTextElement = (node, element) => {
  const label = node.label || "";
  if (node.type === "calculatedParams" || label.startsWith("$V{")) {
    element.expression = label;
  } else if (node.type === "queryField" || label.startsWith("$F{")) {
    element.expression = label;
  } else {
    element.value = label;
  }
  return element;
};

const buildChartElement = (node, element) => {
  if (node.selectedQueryID !== undefined && node.selectedQueryID !== null) {
    element.dataset = node.selectedQueryID;
  }
  if (node.chartType) element.chartType = node.chartType;
  ["xField", "yField", "colorField", "labelField"].forEach((field) => {
    if (node[field]) element[field] = node[field];
  });
  if (node.evaluationTime && node.evaluationTime !== "Report") {
    element.evaluationTime = node.evaluationTime;
  }
  if (node.renderType && node.renderType !== "svg") {
    element.renderType = node.renderType;
  }
  if (node.theme && node.theme !== "default") element.theme = node.theme;
  const style = {
    ...(element.style || {}),
  };
  if (node.chartTitle) style.title = cloneDeep(node.chartTitle);
  if (node.chartSubtitle) style.subTitle = cloneDeep(node.chartSubtitle);
  if (node.chartLegend) style.legend = cloneDeep(node.chartLegend);
  if (node.chartItemLabel) style.label = cloneDeep(node.chartItemLabel);
  if (node.chartColors) style.color = cloneDeep(node.chartColors);
  if (!isEmpty(style)) element.style = style;
  return element;
};

const buildImageElement = (node, element) => {
  if (node.imagePath !== undefined) element.imagePath = node.imagePath;
  if (node.imageResourceId !== undefined) {
    element.imageResourceId = node.imageResourceId;
  }
  return element;
};

export const buildElementModel = (node) => {
  const type = CATEGORY_TO_MODEL[node.category] || node.category || "text";
  const element = {
    id: node.id,
    type,
  };
  const position = {};
  if (node.x !== undefined) position.x = round(node.x);
  if (node.y !== undefined) position.y = round(node.y);
  if (node.width !== undefined) position.width = node.width;
  if (node.height !== undefined) position.height = node.height;
  if (!isEmpty(position)) element.position = position;

  const style = buildElementStyle(node, type);
  if (!isEmpty(style)) element.style = style;

  if (node.printRepeatedValues === false) element.printRepeatedValues = false;

  if (type === "text") {
    return compact(buildTextElement(node, element));
  }
  if (type === "table") {
    return compact(buildTableElement(node, element));
  }
  if (type === "crosstab") {
    return compact(buildCrosstabElement(node, element));
  }
  if (type === "chart") return compact(buildChartElement(node, element));
  if (type === "image") return compact(buildImageElement(node, element));
  return compact(element);
};
