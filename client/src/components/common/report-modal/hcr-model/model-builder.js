import { cloneDeep, isEmpty, omitBy } from "lodash";
import {
  HCR_MODEL_PROFILE,
  HCR_MODEL_TYPE,
  HCR_MODEL_VERSION,
  STANDARD_PAGE_SIZES,
} from "./constants";
import {
  compact,
  isPlainObject,
  toModelControl,
  toModelDatasource,
  toModelType,
} from "./utils";
import { getBandLabel, getBandNameForNode, getOrderedBandNames } from "./bands";
import { buildElementModel } from "./element-model";
import { encodeStyleSpacing } from "./style-codec";
import { encodeTableStyle } from "./table-style-codec";

const getPane = (reportState, key) =>
  (reportState?.dsPaneTypes || []).find((pane) => pane.key === key);

const buildPageModel = (canvasLayout = {}, canvasMargin = {}) => {
  const { name, orientation, size } = canvasLayout || {};
  const page = omitBy(
    {
      size: name,
      orientation: orientation ? String(orientation).toLowerCase() : undefined,
    },
    (value) => value === undefined || value === null || value === ""
  );
  const standardSize = STANDARD_PAGE_SIZES[name];
  const isStandard =
    standardSize &&
    size?.width &&
    size?.height &&
    ((standardSize[0] === size.width && standardSize[1] === size.height) ||
      (standardSize[0] === size.height && standardSize[1] === size.width));
  if (size?.width && size?.height && !isStandard) {
    page.width = size.width;
    page.height = size.height;
  }
  const margin = buildMarginModel(canvasMargin);
  if (!isEmpty(margin)) page.margin = margin;
  return page;
};

const buildMarginModel = (margin = {}) => {
  const getValue = (key) => margin[key] ?? margin[key.toLowerCase()];
  return omitBy(
    {
      top: getValue("Top"),
      right: getValue("Right"),
      bottom: getValue("Bottom"),
      left: getValue("Left"),
    },
    (value) => value === undefined || value === null || value === 0
  );
};

const buildCalculationModel = (calculation = {}) => {
  const {
    name,
    className,
    calculation: calculationType,
    expression,
    resetType,
    resetGroup,
    increment,
    incrementGroup,
    initialValueExp,
    incrementFactoryClassName,
  } = calculation;
  return omitBy(
    {
      name,
      type: className ? toModelType(className) : undefined,
      calculation: calculationType,
      expression,
      resetType,
      resetGroup,
      increment,
      incrementGroup,
      initialValueExp,
      incrementFactoryClassName,
    },
    (value) => value === undefined || value === null || value === ""
  );
};

const buildPagePropertiesModel = (pageProperties = {}) => {
  const properties = cloneDeep(pageProperties || {});
  if (properties.columnCount === 1) delete properties.columnCount;
  return properties;
};

const buildPageStyleModel = (style = {}) => {
  const modelStyle = encodeStyleSpacing(style);
  if (modelStyle.styleName !== undefined) {
    modelStyle.name = modelStyle.styleName;
    delete modelStyle.styleName;
  }
  return modelStyle;
};

const getStyledNodeIds = (reportState = {}) =>
  new Set(
    (reportState.hcrDiagramNodesData || [])
      .filter(
        (node) =>
          node.category === "advancedTable" ||
          node.category === "crosstabv2"
      )
      .map((node) => String(node.id))
  );

const buildTableStyleModel = (reportState = {}) => {
  const nodeIds = getStyledNodeIds(reportState);
  return (reportState.tableStyles || [])
    .filter((style) => {
      const ownerId = style.tableId ?? style.crosstabId;
      return (
        ownerId !== undefined && ownerId !== null && nodeIds.has(String(ownerId))
      );
    })
    .map((style) => encodeTableStyle(style));
};

const buildLayoutModel = (reportState = {}) => {
  const canvasProperties = reportState.canvasProperties || {};
  const layout = {};
  if (reportState.title) layout.title = reportState.title;
  const page = buildPageModel(
    canvasProperties.layout,
    canvasProperties.margin
  );
  if (!isEmpty(page)) layout.page = page;
  const pageProperties = buildPagePropertiesModel(
    canvasProperties.pageProperties
  );
  if (!isEmpty(pageProperties)) layout.pageProperties = pageProperties;
  if (canvasProperties.calculations?.options?.length) {
    layout.calculations = canvasProperties.calculations.options.map(
      buildCalculationModel
    );
  }
  const pageStyles = canvasProperties.pageStyles?.options || [];
  const styles = pageStyles.map(buildPageStyleModel);
  if (pageStyles.length) {
    const selectedStyle = pageStyles.find(
      (style) => style.id === canvasProperties.pageStyles.selectStyles
    );
    if (
      canvasProperties.pageStyles.selectStyles &&
      selectedStyle &&
      !selectedStyle.defaultStyle
    ) {
      layout.selectStyle = canvasProperties.pageStyles.selectStyles;
    }
  }
  styles.push(...buildTableStyleModel(reportState));
  if (styles.length) layout.styles = styles;
  if (canvasProperties.previewParameters?.showParameters === false) {
    layout.previewParameters = { showParameters: false };
  }
  if (canvasProperties.groupProperties?.options?.length) {
    layout.groupProperties = {
      selectGroup: canvasProperties.groupProperties.selectGroup || "",
      options: cloneDeep(canvasProperties.groupProperties.options),
    };
  }
  return layout;
};

const buildBandsModel = (reportState = {}) => {
  const grouped = {};
  (reportState.hcrDiagramNodesData || []).forEach((node) => {
    const bandName = getBandNameForNode(node);
    if (!grouped[bandName]) grouped[bandName] = [];
    grouped[bandName].push(buildElementModel(node));
  });
  return getOrderedBandNames(grouped)
    .filter((name) => grouped[name]?.length)
    .map((name) => ({
      name,
      label: getBandLabel(name),
      elements: grouped[name].sort((first, second) => {
        const firstY = first.position?.y || 0;
        const secondY = second.position?.y || 0;
        if (firstY !== secondY) return firstY - secondY;
        return (first.position?.x || 0) - (second.position?.x || 0);
      }),
    }));
};

const buildQueryModel = (
  query = {},
  reportState = {},
  subDataSets = [],
  filters = []
) => {
  const subDataSet = subDataSets.find(
    (item) => !item.isEmpty && String(item.id) === String(query.id)
  );
  const fields = (
    subDataSet?.fields?.length
      ? subDataSet.fields
      : query.executeQueryData?.field || []
  ).map((field) => ({
    name: field.name,
    type: toModelType(field.clazz),
  }));
  const model = {
    id: query.id,
    name: query.name,
    query: query.config,
    datasource: toModelDatasource(query.connectionDetails),
  };
  if (fields.length) model.fields = fields;
  if (subDataSet?.groups?.length) {
    model.groups = subDataSet.groups.map((group) => ({
      name: group.name,
      expression: group.expression,
    }));
  }
  if (subDataSet?.calculations?.length) {
    model.calculations = subDataSet.calculations.map(buildCalculationModel);
  }
  const filterNames = new Set(filters.map((filter) => filter.name));
  const extraParameters = (subDataSet?.parameters || []).filter(
    (parameter) => !filterNames.has(parameter.name)
  );
  if (extraParameters.length) {
    model.parameters = extraParameters.map((parameter) => ({
      name: parameter.name,
      dataType: toModelType(parameter.type),
      mappingExpression: parameter.mappingExpression,
    }));
  }
  if (query.enableLimit === false) model.limit = false;
  if (String(query.id) === String(reportState.selectedQueryId)) {
    model.mainDataset = true;
  } else if (subDataSet) {
    model.subDataset = true;
  }
  return compact(model);
};

const buildFilterModel = (filter = {}, subDataSets = []) => {
  const canvasValues = filter.canvasValues || {};
  const model = {
    id: filter.id,
    name: filter.name,
    dataType: toModelType(filter.type),
  };
  if (canvasValues.filterType && canvasValues.filterType !== "Input") {
    model.control = toModelControl(canvasValues.filterType);
  }
  if (canvasValues.multipleType) model.multiple = true;
  if (canvasValues.disabled) model.disabled = true;
  if (canvasValues.defaultValue) {
    model.defaultValue = canvasValues.defaultValue;
  }
  if (
    (canvasValues.open && canvasValues.open !== "'") ||
    (canvasValues.close && canvasValues.close !== "'")
  ) {
    model.delimiters = {
      open: canvasValues.open,
      close: canvasValues.close,
    };
  }
  if (filter.config) model.query = filter.config;
  const datasource = toModelDatasource(filter.connectionDetails);
  if (datasource) model.datasource = datasource;
  const appliesTo = [];
  subDataSets
    .filter((subDataSet) => !subDataSet.isEmpty)
    .forEach((subDataSet) => {
      (subDataSet.parameters || []).forEach((parameter) => {
        if (parameter.name === filter.name) {
          appliesTo.push(
            omitBy(
              {
                queryId: subDataSet.id,
                mappingExpression: parameter.mappingExpression,
              },
              (value) => value === undefined || value === null || value === ""
            )
          );
        }
      });
    });
  if (appliesTo.length) model.appliesTo = appliesTo;
  return compact(model);
};

export const buildHcrModel = (reportState = {}) => {
  const queryPane = getPane(reportState, "query");
  const parameterPane = getPane(reportState, "parameter");
  const subDataSets = reportState.subDataSets || [];
  const queries = queryPane?.menu || [];
  const filters = parameterPane?.menu || [];
  return {
    version: HCR_MODEL_VERSION,
    type: HCR_MODEL_TYPE,
    profile: HCR_MODEL_PROFILE,
    data: queries.map((query) =>
      buildQueryModel(query, reportState, subDataSets, filters)
    ),
    filters: filters.map((filter) =>
      buildFilterModel(filter, subDataSets)
    ),
    layout: buildLayoutModel(reportState),
    bands: buildBandsModel(reportState),
  };
};

export const stateToHcrModel = buildHcrModel;

export const isHcrModelShape = (model) =>
  isPlainObject(model) &&
  Array.isArray(model.data) &&
  Array.isArray(model.filters) &&
  Array.isArray(model.bands) &&
  isPlainObject(model.layout);
