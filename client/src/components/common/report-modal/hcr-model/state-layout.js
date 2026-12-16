import { cloneDeep } from "lodash";
import { v4 as uuidv4 } from "uuid";
import { STANDARD_PAGE_SIZES } from "./constants";
import { buildStateCalculation } from "./state-defaults";
import { decodeStyleSpacing } from "./style-codec";
import { decodeTableStyle } from "./table-style-codec";

const isTableStyle = (style = {}) =>
  (style.tableId !== undefined && style.tableId !== null) ||
  (style.crosstabId !== undefined && style.crosstabId !== null);

export const splitLayoutStyles = (styles = []) => {
  const pageStyles = [];
  const tableStyles = [];
  (styles || []).forEach((style) => {
    if (isTableStyle(style)) {
      tableStyles.push(decodeTableStyle(style));
    } else {
      pageStyles.push(style);
    }
  });
  return { pageStyles, tableStyles };
};

export const buildLayoutState = (model, reportState) => {
  const layout = model.layout || {};
  if (typeof layout.title === "string") reportState.title = layout.title;
  const canvasProperties = cloneDeep(reportState.canvasProperties || {});
  if (layout.page) {
    canvasProperties.layout = canvasProperties.layout || {};
    if (layout.page.size) {
      canvasProperties.layout.name = layout.page.size;
      const standardSize = STANDARD_PAGE_SIZES[layout.page.size];
      if (standardSize) {
        canvasProperties.layout.size = {
          width: standardSize[0],
          height: standardSize[1],
        };
      }
    }
    if (layout.page.orientation) {
      const orientation = String(layout.page.orientation);
      canvasProperties.layout.orientation =
        orientation.charAt(0).toUpperCase() +
        orientation.slice(1).toLowerCase();
    }
    canvasProperties.layout.size = {
      ...(canvasProperties.layout.size || {}),
      ...(layout.page.width !== undefined ? { width: layout.page.width } : {}),
      ...(layout.page.height !== undefined
        ? { height: layout.page.height }
        : {}),
    };
    if (layout.page.margin) {
      canvasProperties.margin = {
        Top: layout.page.margin.top || 0,
        Bottom: layout.page.margin.bottom || 0,
        Left: layout.page.margin.left || 0,
        Right: layout.page.margin.right || 0,
      };
    }
  }
  if (layout.pageProperties) {
    canvasProperties.pageProperties = {
      ...(canvasProperties.pageProperties || {}),
      ...cloneDeep(layout.pageProperties),
    };
  }
  if (layout.calculations) {
    canvasProperties.calculations = canvasProperties.calculations || {
      selectCalculation: "",
      options: [],
      keyValuePairs: {},
    };
    canvasProperties.calculations.options = layout.calculations.map(
      (calculation) =>
        buildStateCalculation(
          calculation,
          canvasProperties.calculations.options || []
        )
    );
  }
  const hasLayoutStyles = Array.isArray(layout.styles);
  const layoutStyles = hasLayoutStyles ? layout.styles : [];
  const { pageStyles, tableStyles } = splitLayoutStyles(layoutStyles);
  if (hasLayoutStyles) {
    canvasProperties.pageStyles = canvasProperties.pageStyles || {
      selectStyles: "",
      options: [],
      keyValuePairs: {},
    };
    canvasProperties.pageStyles.options = pageStyles.map((style) => {
      const modelStyle = decodeStyleSpacing(style);
      if (modelStyle.name !== undefined) {
        modelStyle.styleName = modelStyle.name;
        delete modelStyle.name;
      }
      return {
        ...modelStyle,
        id: modelStyle.id || uuidv4(),
      };
    });
    const selectStyles = layout.selectStyle
      ? layout.selectStyle
      : canvasProperties.pageStyles.selectStyles;
    if (
      layout.selectStyle &&
      canvasProperties.pageStyles.options.some(
        (style) => style.id === layout.selectStyle
      )
    ) {
      canvasProperties.pageStyles.selectStyles = layout.selectStyle;
    } else if (
      !canvasProperties.pageStyles.options.some(
        (style) => style.id === selectStyles
      )
    ) {
      const defaultStyle =
        canvasProperties.pageStyles.options.find(
          (style) => style.defaultStyle
        ) || canvasProperties.pageStyles.options[0];
      canvasProperties.pageStyles.selectStyles = defaultStyle?.id || "";
    }
  }
  if (layout.previewParameters) {
    canvasProperties.previewParameters = {
      ...(canvasProperties.previewParameters || {}),
      ...cloneDeep(layout.previewParameters),
    };
  }
  if (layout.groupProperties) {
    canvasProperties.groupProperties = {
      ...(canvasProperties.groupProperties || {}),
      ...cloneDeep(layout.groupProperties),
    };
  }
  reportState.canvasProperties = canvasProperties;
  return hasLayoutStyles ? tableStyles : undefined;
};
