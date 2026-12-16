import {
  BAND_LABELS,
  FILTER_CONTROL_NAMES,
  HCR_MODEL_PROFILE,
  HCR_MODEL_SCHEMA_URL,
  HCR_MODEL_TYPE,
  HCR_MODEL_VERSION,
  MODEL_TO_CATEGORY,
  MODEL_TYPE_BY_CLASS,
  STANDARD_PAGE_SIZES,
} from "./constants";

const MODEL_TYPES = Object.values(MODEL_TYPE_BY_CLASS);
const ELEMENT_TYPES = Object.keys(MODEL_TO_CATEGORY);
const PAGE_SIZES = Object.keys(STANDARD_PAGE_SIZES);
const BAND_NAMES = Object.keys(BAND_LABELS);

const stringOrNumber = { type: ["string", "number"] };
const scalarValue = { type: ["string", "number", "boolean"] };
const stringArray = { type: "array", items: { type: "string" } };
const modelType = {
  type: "string",
  enum: MODEL_TYPES,
  description: "The field data type.",
};

const borderValue = {
  anyOf: [
    { type: "string", description: "Compact border value, e.g. 1px solid #000000." },
    {
      type: "object",
      properties: {
        stroke: { type: "number", description: "Border stroke width." },
        style: { type: "string", description: "Border line style." },
        color: { type: "string", description: "Border color." },
      },
      additionalProperties: true,
    },
  ],
};

const borderSides = {
  anyOf: [
    { type: "string", description: "Compact border value applied to all sides." },
    {
      type: "object",
      properties: {
        top: borderValue,
        right: borderValue,
        bottom: borderValue,
        left: borderValue,
        Top: borderValue,
        Right: borderValue,
        Bottom: borderValue,
        Left: borderValue,
      },
      additionalProperties: true,
    },
  ],
};

const paddingSides = {
  anyOf: [
    { type: "number", description: "Padding applied to all sides." },
    {
      type: "object",
      properties: {
        top: { type: "number" },
        right: { type: "number" },
        bottom: { type: "number" },
        left: { type: "number" },
        Top: { type: "number" },
        Right: { type: "number" },
        Bottom: { type: "number" },
        Left: { type: "number" },
      },
      additionalProperties: true,
    },
  ],
};

const lineStyles = {
  anyOf: [
    { type: "string", description: "Compact line style value." },
    {
      type: "object",
      properties: {
        stroke: { type: "number" },
        style: { type: "string" },
        color: { type: "string" },
      },
      additionalProperties: true,
    },
  ],
};

const dataSourceSchema = {
  type: "object",
  properties: {
    id: stringOrNumber,
    name: { type: "string" },
    type: { type: "string", description: "Datasource type, e.g. global.jdbc." },
  },
  additionalProperties: true,
};

const calculationSchema = {
  type: "object",
  properties: {
    name: { type: "string", description: "Calculation name." },
    type: modelType,
    calculation: { type: "string", description: "Calculation operation." },
    expression: { type: "string", description: "Calculation expression." },
    resetType: { type: "string", description: "Calculation reset scope." },
    resetGroup: { type: "string" },
    increment: stringOrNumber,
    incrementGroup: { type: "string" },
    initialValueExp: { type: "string" },
    incrementFactoryClassName: { type: "string" },
  },
  additionalProperties: true,
};

const fieldSchema = {
  type: "object",
  required: ["name"],
  properties: {
    name: { type: "string", description: "Dataset field name." },
    type: modelType,
  },
  additionalProperties: true,
};

const querySchema = {
  type: "object",
  properties: {
    id: { ...stringOrNumber, description: "Dataset identifier." },
    name: { type: "string", description: "Dataset name." },
    query: {
      anyOf: [
        { type: "string" },
        { type: "object", additionalProperties: true },
      ],
      description: "Query text or query configuration.",
    },
    datasource: dataSourceSchema,
    fields: {
      type: "array",
      items: fieldSchema,
      description: "Fields returned by the dataset.",
    },
    groups: {
      type: "array",
      items: {
        type: "object",
        properties: {
          name: { type: "string" },
          expression: { type: "string" },
        },
        additionalProperties: true,
      },
    },
    calculations: { type: "array", items: calculationSchema },
    parameters: {
      type: "array",
      items: {
        type: "object",
        properties: {
          name: { type: "string" },
          dataType: modelType,
          mappingExpression: { type: "string" },
        },
        additionalProperties: true,
      },
    },
    limit: { type: "boolean", description: "Whether the dataset query is limited." },
    mainDataset: { type: "boolean", description: "Marks the main report dataset." },
    subDataset: { type: "boolean", description: "Marks a reusable sub-dataset." },
  },
  additionalProperties: true,
};

const filterSchema = {
  type: "object",
  properties: {
    id: { ...stringOrNumber, description: "Filter identifier." },
    name: { type: "string", description: "Filter parameter name." },
    dataType: modelType,
    control: {
      type: "string",
      enum: FILTER_CONTROL_NAMES,
      description: "Filter input control.",
    },
    multiple: { type: "boolean", description: "Allows multiple values." },
    disabled: { type: "boolean", description: "Disables the filter." },
    defaultValue: scalarValue,
    delimiters: {
      type: "object",
      properties: {
        open: { type: "string" },
        close: { type: "string" },
      },
      additionalProperties: true,
    },
    query: {
      anyOf: [
        { type: "string" },
        { type: "object", additionalProperties: true },
      ],
      description: "Query used by a select control.",
    },
    datasource: dataSourceSchema,
    appliesTo: {
      type: "array",
      items: {
        type: "object",
        properties: {
          queryId: stringOrNumber,
          mappingExpression: { type: "string" },
        },
        additionalProperties: true,
      },
    },
  },
  additionalProperties: true,
};

const styleSchema = {
  type: "object",
  properties: {
    name: { type: "string", description: "Named style identifier." },
    styleName: { type: "string", description: "Table or crosstab style name." },
    tableId: { type: "string" },
    crosstabId: { type: "string" },
    appliesTo: {
      anyOf: [stringArray, { type: "string" }],
      description: "Table bands the style applies to.",
    },
    isTD: { type: "boolean" },
    defaultStyle: { type: "boolean" },
    conditionalStyles: { type: "array", items: { type: "object", additionalProperties: true } },
    fontSize: { type: "number" },
    fontFamily: { type: "string" },
    bold: { type: "boolean" },
    italic: { type: "boolean" },
    strikeThrough: { type: "boolean" },
    underline: { type: "boolean" },
    underLine: { type: "boolean" },
    mode: { type: "string" },
    fontFill: { type: "string" },
    fill: { type: "string" },
    horizontalAlign: { type: "string" },
    verticalAlign: { type: "string" },
    rotation: { type: "string" },
    markUp: { type: "string" },
    blankWhenNull: { type: "boolean" },
    pattern: { type: "string" },
    positionType: { type: "string" },
    stretchType: { type: "string" },
    removeLineWhenBlank: { type: "boolean" },
    printInFirstWholeBand: { type: "boolean" },
    printWhenDetailOverflows: { type: "boolean" },
    stretchWithOverFlow: { type: "boolean" },
    scaleImage: { type: "string" },
    onErrorType: { type: "string" },
    horizontalImageAlign: { type: "string" },
    verticalImageAlign: { type: "string" },
    stroke: { type: "number" },
    style: { type: "string" },
    color: {
      anyOf: [{ type: "string" }, { type: "object", additionalProperties: true }],
      description: "Text or chart color configuration.",
    },
    direction: { type: "string" },
    title: { type: "object", additionalProperties: true },
    subTitle: { type: "object", additionalProperties: true },
    legend: { type: "object", additionalProperties: true },
    label: { type: "object", additionalProperties: true },
    borders: borderSides,
    padding: paddingSides,
    lineStyles,
  },
  additionalProperties: true,
};

const positionSchema = {
  type: "object",
  properties: {
    x: { type: "number" },
    y: { type: "number" },
    width: { type: "number" },
    height: { type: "number" },
  },
  additionalProperties: true,
};

const tableColumnSchema = {
  type: "object",
  required: ["field"],
  properties: {
    field: { type: "string", description: "Field shown in the table column." },
    label: { type: "string", description: "Optional column label." },
    width: { type: "number", description: "Optional column width." },
  },
  additionalProperties: true,
};

const crosstabFieldSchema = {
  type: "object",
  required: ["field"],
  properties: {
    field: { type: "string" },
  },
  additionalProperties: true,
};

const measureSchema = {
  type: "object",
  required: ["field"],
  properties: {
    field: { type: "string", description: "Measure field name." },
    aggregate: { type: "string", description: "Aggregate function." },
  },
  additionalProperties: true,
};

const totalsEntrySchema = {
  type: "object",
  properties: {
    enabled: { type: "boolean" },
    position: { type: "string" },
  },
  additionalProperties: true,
};

const tableBandsSchema = {
  type: "object",
  properties: {
    tableHeader: { type: "boolean" },
    tableFooter: { type: "boolean" },
    columnHeader: { type: "boolean" },
    columnFooter: { type: "boolean" },
    groupHeader: { type: "boolean" },
    groupFooter: { type: "boolean" },
  },
  additionalProperties: true,
};

const tableConfigSchema = {
  type: "object",
  properties: {
    addTableHeader: { type: "boolean" },
    addTableFooter: { type: "boolean" },
    addColumnHeader: { type: "boolean" },
    addColumnFooter: { type: "boolean" },
    addGroupHeader: { type: "boolean" },
    addGroupFooter: { type: "boolean" },
    bodyColor: { type: "string" },
    borderStyle: { type: "string" },
    bordersColor: { type: "string" },
    columnHeaderColor: { type: "string" },
    headerColor: { type: "string" },
  },
  additionalProperties: true,
};

const elementSchema = {
  type: "object",
  required: ["id", "type"],
  properties: {
    id: { type: "string", description: "Unique element identifier." },
    type: {
      type: "string",
      enum: ELEMENT_TYPES,
      description: "HCR element type.",
    },
    position: positionSchema,
    style: { $ref: "#/$defs/Style" },
    printRepeatedValues: { type: "boolean" },
    value: { type: "string", description: "Static text value." },
    expression: { type: "string", description: "Text expression." },
    imagePath: { type: "string", description: "Image path." },
    imageResourceId: { type: "string", description: "Image resource identifier." },
    dataset: stringOrNumber,
    chartType: { type: "string" },
    xField: { type: "string" },
    yField: { type: "string" },
    colorField: { type: "string" },
    labelField: { type: "string" },
    evaluationTime: { type: "string" },
    renderType: { type: "string" },
    theme: { type: "string" },
    columns: {
      anyOf: [
        { type: "array", items: tableColumnSchema },
        { type: "array", items: crosstabFieldSchema },
      ],
    },
    groupBy: stringArray,
    bands: tableBandsSchema,
    tableConfig: tableConfigSchema,
    rows: { type: "array", items: crosstabFieldSchema },
    measures: { type: "array", items: measureSchema },
    measuresLayout: { type: "string" },
    totals: {
      type: "object",
      properties: {
        grand: totalsEntrySchema,
        sub: totalsEntrySchema,
        measureHeaders: { type: "boolean" },
        totalsHeaders: { type: "boolean" },
      },
      additionalProperties: true,
    },
    repeatColumnHeaders: { type: "boolean" },
    repeatRowHeaders: { type: "boolean" },
    columnBreakOffset: { type: "number" },
  },
  additionalProperties: true,
};

const bandSchema = {
  type: "object",
  required: ["name", "elements"],
  properties: {
    name: {
      type: "string",
      description: `Band name, such as ${BAND_NAMES.slice(0, 5).join(", ")}.`,
    },
    label: { type: "string", description: "Display label for the band." },
    elements: {
      type: "array",
      items: { $ref: "#/$defs/Element" },
      description: "Elements placed in the band.",
    },
  },
  additionalProperties: true,
};

const layoutSchema = {
  type: "object",
  properties: {
    title: { type: "string", description: "Report title." },
    page: {
      type: "object",
      properties: {
        size: {
          type: "string",
          enum: PAGE_SIZES,
          description: "Standard page size.",
        },
        orientation: {
          type: "string",
          enum: ["portrait", "landscape"],
          description: "Page orientation.",
        },
        width: { type: "number" },
        height: { type: "number" },
        margin: {
          type: "object",
          properties: {
            top: { type: "number" },
            right: { type: "number" },
            bottom: { type: "number" },
            left: { type: "number" },
          },
          additionalProperties: true,
        },
      },
      additionalProperties: true,
    },
    pageProperties: { type: "object", additionalProperties: true },
    calculations: { type: "array", items: calculationSchema },
    styles: { type: "array", items: { $ref: "#/$defs/Style" } },
    selectStyle: { type: "string" },
    previewParameters: {
      type: "object",
      properties: {
        showParameters: { type: "boolean" },
      },
      additionalProperties: true,
    },
    groupProperties: {
      type: "object",
      properties: {
        selectGroup: { type: "string" },
        options: { type: "array", items: {} },
      },
      additionalProperties: true,
    },
  },
  additionalProperties: true,
};

const reportModelProperties = {
  version: {
    type: "string",
    const: HCR_MODEL_VERSION,
    enum: [HCR_MODEL_VERSION],
    description: "HCR model schema version.",
  },
  type: {
    type: "string",
    const: HCR_MODEL_TYPE,
    enum: [HCR_MODEL_TYPE],
    description: "Document type.",
  },
  profile: {
    type: "string",
    const: HCR_MODEL_PROFILE,
    enum: [HCR_MODEL_PROFILE],
    description: "HCR models must use the detailed profile.",
  },
  data: {
    type: "array",
    items: { $ref: "#/$defs/Query" },
    description: "Datasets used by the report.",
  },
  filters: {
    type: "array",
    items: { $ref: "#/$defs/Filter" },
    description: "Report parameters and filters.",
  },
  layout: { $ref: "#/$defs/Layout" },
  bands: {
    type: "array",
    items: { $ref: "#/$defs/Band" },
    description: "Report bands and their elements.",
  },
};

const reportModelSchema = {
  type: "object",
  required: ["version", "type", "profile", "data", "filters", "layout", "bands"],
  properties: reportModelProperties,
  additionalProperties: false,
};

export const HCR_MODEL_JSON_SCHEMA = {
  $schema: "https://json-schema.org/draft/2020-12/schema",
  $id: HCR_MODEL_SCHEMA_URL,
  title: "HCR Model Document",
  type: "object",
  required: ["model"],
  properties: {
    $schema: {
      type: "string",
      const: HCR_MODEL_SCHEMA_URL,
      enum: [HCR_MODEL_SCHEMA_URL],
      description: "HCR model schema documentation URL.",
    },
    model: { $ref: "#/$defs/ReportModel" },
  },
  additionalProperties: false,
  $defs: {
    ReportModel: reportModelSchema,
    Query: querySchema,
    Filter: filterSchema,
    Layout: layoutSchema,
    Band: bandSchema,
    Element: elementSchema,
    Style: styleSchema,
    Calculation: calculationSchema,
  },
};
