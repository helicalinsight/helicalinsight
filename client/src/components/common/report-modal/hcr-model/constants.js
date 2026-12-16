import {
  HCR_MODEL_SCHEMA_URL,
  REPORT_MODEL_SCHEMA_VERSION,
} from "../schema/unified-report-schema";

export { HCR_MODEL_SCHEMA_URL };

export const HCR_MODEL_VERSION = REPORT_MODEL_SCHEMA_VERSION;
export const HCR_MODEL_TYPE = "report";
export const HCR_MODEL_PROFILE = "detailed";

export const HCR_MODEL_ROOT_KEYS = [
  "version",
  "type",
  "profile",
  "data",
  "filters",
  "layout",
  "bands",
];

export const MODEL_TYPE_BY_CLASS = {
  "java.lang.Boolean": "Boolean",
  "java.lang.Byte": "Byte",
  "java.lang.Double": "Double",
  "java.lang.Float": "Float",
  "java.lang.Integer": "Integer",
  "java.lang.Long": "Long",
  "java.lang.Short": "Short",
  "java.lang.String": "String",
  "java.math.BigDecimal": "BigDecimal",
  "java.math.BigInteger": "BigInteger",
  "java.sql.Date": "Date",
  "java.sql.Time": "Time",
  "java.sql.Timestamp": "Timestamp",
  "java.util.Collection": "Collection",
  "java.util.Date": "UtilDate",
};

export const CLASS_BY_MODEL_TYPE = Object.keys(MODEL_TYPE_BY_CLASS).reduce(
  (result, className) => {
    result[MODEL_TYPE_BY_CLASS[className]] = className;
    return result;
  },
  {}
);

export const STANDARD_PAGE_SIZES = {
  A0: [2384, 3370],
  A1: [1684, 2384],
  A2: [1191, 1684],
  A3: [842, 1191],
  A4: [595, 842],
  A5: [420, 595],
  A6: [298, 420],
  A7: [210, 298],
  A8: [147, 210],
  A9: [105, 147],
  A10: [74, 105],
  Legal: [612, 1008],
  Letter: [612, 792],
  Note: [540, 720],
  B0: [2835, 4008],
  B1: [2004, 2835],
  B2: [1417, 2004],
  B3: [1001, 1417],
  B4: [709, 1001],
  B5: [499, 709],
};

export const BAND_LABELS = {
  columnFooter: "Column Footer",
  columnHeader: "Column Header",
  detail: "Detail",
  floating: "Floating",
  footer: "Report Footer",
  groupFooter: "Group Footer",
  groupHeader: "Group Header",
  header: "Report Header",
  lastPageFooter: "Last Page Footer",
  noData: "No Data",
  pageFooter: "Page Footer",
  pageHeader: "Page Header",
  summary: "Summary",
  title: "Title",
};

export const BAND_ORDER = [
  "title",
  "pageHeader",
  "columnHeader",
  "detail",
  "columnFooter",
  "summary",
  "lastPageFooter",
  "noData",
  "pageFooter",
  "floating",
];

export const TABLE_BAND_CONFIG_KEYS = [
  "addTableHeader",
  "addTableFooter",
  "addColumnHeader",
  "addColumnFooter",
  "addGroupHeader",
  "addGroupFooter",
];

export const MODEL_TO_CATEGORY = {
  chart: "chart",
  crosstab: "crosstabv2",
  image: "image",
  line: "line",
  pageBreak: "pageBreak",
  table: "advancedTable",
  text: "text",
};

export const CATEGORY_TO_MODEL = {
  advancedTable: "table",
  chart: "chart",
  crosstabv2: "crosstab",
  image: "image",
  line: "line",
  pageBreak: "pageBreak",
  text: "text",
};

export const CHART_STYLE_KEYS = [
  "title",
  "subTitle",
  "legend",
  "label",
  "color",
];

export const DEFAULT_ELEMENT_BORDERS = {
  Top: { stroke: 0, style: "SOLID", color: "#000000" },
  Bottom: { stroke: 0, style: "SOLID", color: "#000000" },
  Right: { stroke: 0, style: "SOLID", color: "#000000" },
  Left: { stroke: 0, style: "SOLID", color: "#000000" },
};

export const DEFAULT_ELEMENT_PADDING = {
  Top: 1,
  Bottom: 1,
  Right: 1,
  Left: 1,
};

export const ELEMENT_STYLE_DEFAULTS = [
  ["fontSize", "fontSize", 10],
  ["fontFamily", "fontFamily", "Serif"],
  ["bold", "bold", false],
  ["italic", "italic", false],
  ["strikeThrough", "strikeThrough", false],
  ["underline", "underline", false],
  ["underLine", "underLine", false],
  ["mode", "mode", "Opaque"],
  ["fontFill", "fontFill", "#000000"],
  ["horizontalAlign", "horizontalAlign", "left"],
  ["verticalAlign", "verticalAlign", "top"],
  ["rotation", "rotation", "None"],
  ["markUp", "markUp", "none"],
  ["blankWhenNull", "blankWhenNull", false],
  ["pattern", "pattern", ""],
  ["positionType", "positionType", "FixRelativeToTop"],
  ["stretchType", "stretchType", "ContainerBottom"],
  ["removeLineWhenBlank", "removeLineWhenBlank", false],
  ["printInFirstWholeBand", "printInFirstWholeBand", false],
  ["printWhenDetailOverflows", "printWhenDetailOverflows", false],
  ["stretchWithOverFlow", "stretchWithOverFlow", false],
  ["scaleImage", "scaleImage", "RetainShape"],
  ["onErrorType", "onErrorType", "Error"],
  ["horizontalImageAlign", "horizontalImageAlign", "left"],
  ["verticalImageAlign", "verticalImageAlign", "top"],
];

export const FILTER_CONTROL_NAMES = [
  "date",
  "date and time",
  "date and time range",
  "date range",
  "input",
  "select",
];

export const FILTER_CONTROL_LABELS = {
  date: "Date",
  "date and time": "Date and Time",
  "date and time range": "Date and Time Range",
  "date range": "Date Range",
  input: "Input",
  select: "Query Based Dropdown List",
};
