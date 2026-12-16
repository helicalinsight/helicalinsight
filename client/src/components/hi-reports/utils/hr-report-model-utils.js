import { cloneDeep, isEqual } from "lodash-es";
import { v4 as uuidv4 } from "uuid";
import i18n from "../../../i18n";
import { resolveHreportSelectedType } from "../../bridges/hreport/viz-type-map";
import {
  METADATA_MISMATCH_MESSAGE,
  REPORT_JSON_PROTECTED_KEYS,
  fieldDatabaseMatchesMetadata,
  findMetadataColumn,
} from "./hr-json-utils";
import {
  AGGREGATE_KEY_TO_SHORT,
  CASE_SENSITIVE_SUB_VIZ_TYPES,
  VISUALIZATION_TYPE_TO_SPEC,
  decodeBase64,
  decodePreserveDelta,
  encodePreserveDelta,
  isCaseSensitiveSpecType,
  resolveVisualizationTypeFromSpec,
  toVisualizationLookupKey,
} from "../../common/report-modal/schema/unified-report-schema";

const MEASURE_NAME_COL = "frontend_custom_measure_name";
const MEASURE_VALUE_COL = "frontend_custom_measure_value";

const MARK_ENCODING_TYPES = [
  "color",
  "size",
  "label",
  "tooltip",
  "shape",
  "detail",
];

const DRILL_KEYS = [
  "drillDown",
  "drillThrough",
  "drillDownList",
  "currentDrillDown",
  "drillThroughList",
  "enableDrillthroughReportLink",
];

const UI_KEYS = [
  "interactiveMode",
  "toolbarConfig",
  "showAllVisualizations",
  "showHiddenColumns",
  "showHiddenRows",
  "tableRecordsPerPage",
  "measures",
];

const STYLE_KEYS = ["styles", "stylesId", "savedStyles", "customStyles"];

const DEFAULT_SCRIPTS = [
  { id: "pre-execution", value: "", title: "Pre Execution" },
  { id: "pre-fetch", value: "", title: "Pre Fetch" },
  { id: "post-fetch", value: "", title: "Post Fetch" },
  { id: "post-execution", value: "", title: "Post Execution" },
];

const DEFAULT_ANALYTICS = [
  { value: false, key: "subTotals", label: "Row Sub Totals" },
];

const DEFAULT_CUSTOM_CHART = {
  selected: false,
  drawer: false,
  code: "",
  applied: false,
};

const DEFAULT_MEASURES = {
  enable: false,
  fields: [
    {
      column: MEASURE_NAME_COL,
      alias: "Measure Name",
      genre: "custom-formula",
      custom_frontend_field: true,
      type: { dataType: "text" },
    },
    {
      column: MEASURE_VALUE_COL,
      alias: "Measure Value",
      genre: "custom-formula",
      custom_frontend_field: true,
      type: { dataType: "numeric" },
    },
  ],
};

const DEFAULT_CHART_COLOR_PALETTE = { "Custom Colors": {} };

const DEFAULT_OPTIONS = {
  limitBy: 1000,
  sample: "sample",
  prependTableNameToAlias: false,
};

const DEFAULT_UI_VALUES = {
  interactiveMode: false,
  toolbarConfig: { selectable: false },
  showAllVisualizations: true,
  showHiddenColumns: false,
  showHiddenRows: false,
  tableRecordsPerPage: 10,
};

const DEFAULT_REPORT_PROPERTIES = {
  title: {
    show: false,
    value: "",
    padding: 0,
    fontSize: 32,
    fontColor: { a: 1, b: 0, g: 0, r: 0 },
    alignment: "center",
    position: "top",
  },
  subTitle: {
    show: false,
    value: "",
    padding: 0,
    fontSize: 24,
    fontColor: { a: 1, b: 0, g: 0, r: 0 },
    alignment: "center",
    position: "top",
  },
  format: {
    formatFields: [],
    formatDatatype: "",
    activeFieldId: "",
    showAll: false,
  },
  axisRange: {
    fields: [],
    activeDatatype: "",
    activeId: "",
    gridLines: [],
    synchronize: false,
    showAxisName: false,
    showGridChartAxisName: true,
  },
  cache: {
    isCacheEnabled: false,
    interval: "00:00:01",
  },
  card: {
    showTitle: true,
    title: "",
    prefixType: "selectIcon",
    suffixType: "selectIcon",
    prefix: "",
    suffix: "",
    prefixColor: { a: 1, b: 0, g: 0, r: 0 },
    suffixColor: { a: 1, b: 0, g: 0, r: 0 },
    isTrend: false,
    displayTrend: ["trend", "value"],
    trendPagination: 2,
    trendPrefix: "vs.",
    trendPrefixPosition: "center",
    cardView: "entireView",
    cardWidth: 0,
    cardHeight: 0,
  },
  bar: {
    barType: "stacked",
    maxBarWidth: 180,
    autoFit: true,
  },
  radial: {
    showRadial: false,
    showRadialLabel: false,
    showRadialValue: false,
    showDoughnutTitle: false,
    doughnutTitle: "",
    doughnutPrefixType: "selectIcon",
    doughnutSuffixType: "selectIcon",
    doughnutPrefix: "",
    doughnutSuffix: "",
    chartType: "Arc",
  },
  legend: {
    legendPosition: "right",
  },
  formatColor: {
    defaultColor: { r: 84, g: 108, b: 230, a: 1 },
    showAll: false,
    dataColors: [],
    formatColorStyle: "",
    formatColorField: "",
    minimum: { r: 183, g: 192, b: 232, a: 1 },
    maximum: { r: 84, g: 108, b: 230, a: 1 },
    backgroundColor: false,
    enableSteps: false,
    steps: null,
    enableReverse: false,
    minValue: 0,
    maxValue: 0,
    centerValue: 0,
    enableAdvanceSteps: false,
  },
  labels: {
    rotateLabels: false,
    labelsColor: {},
    position: "middle",
    offsetX: 0,
    offsetY: 0,
    fontSize: 12,
  },
  crosstab: {
    showGrandTotals: false,
    showRowGrandTotals: false,
    showColumnGrandTotals: false,
    showSubTotals: false,
    showRowSubTotals: false,
    showColumnSubTotals: false,
    grandTotalsPosition: "Bottom",
    subTotalsPosition: "Auto",
    crosstabCollapse: "None",
  },
  table: {
    recordsPerPage: 10,
    horizontalScroll: false,
    fetchAllRecords: false,
    showHiddenFields: false,
    disableDefaultOptions: false,
  },
  map: {
    mapStyle: "normal",
    longitude: 0,
    latitude: 0,
    zoom: 2,
  },
  line: {
    smooth: false,
  },
  progress: {
    isStatic: true,
    target: 0,
    chartType: "ring",
    showTargetAndValue: false,
    statisticType: "percentage",
    "20%": { r: 84, g: 108, b: 230, a: 1 },
    "40%": { r: 84, g: 108, b: 230, a: 1 },
    "60%": { r: 84, g: 108, b: 230, a: 1 },
    "80%": { r: 84, g: 108, b: 230, a: 1 },
    "100%": { r: 84, g: 108, b: 230, a: 1 },
  },
  radar: {
    radarChartType: "area",
  },
  shape: {
    mapDefaultShape: "circle",
    mapShowAllShapes: false,
  },
  chartTheme: {
    colorPalette: [],
    customColors: [],
    enableCustomColors: false,
    paletteName: "",
  },
  charts: {
    enablePagination: false,
    starts: 0,
    ends: 10,
  },
  relationChart: {
    chartType: "treemap",
  },
  canvas: {
    width: 0,
    height: 0,
    view: "standard",
    align: "center",
  },
  filter: {
    filterHeaderBGColor: { r: 51, g: 122, b: 183, a: 1 },
    filterHeaderTitleColor: { r: 255, g: 255, b: 255, a: 1 },
    filterBGColor: { r: 255, g: 255, b: 255, a: 1 },
    filterListItemColor: { r: 55, g: 55, b: 55, a: 1 },
    filterListItemFontSize: 14,
    filterHeaderFontSize: 12,
  },
  tooltip: {
    showTooltip: true,
    tooltipTemplate: "",
    isTemplateEdited: false,
    enableTemplate: false,
  },
};

const AUTO_FORMAT_DEFAULTS = {
  numeric: {
    thousandSperator: true,
    decimalPlace: 0,
    prefix: "",
    suffix: "",
    displayUnits: "None",
    percentage: false,
    numberCustom: "",
    apply: ["pane", "tooltip", "label", "axis", "actions", "legend"],
    isApplyClicked: true,
    autoFormatting: true,
    enableCustomFormatting: false,
  },
  date: {
    day: "dayNumWithZero",
    week: "none",
    month: "monthNumWithZero",
    quarter: "none",
    year: "4digit",
    dateSeperator: "-",
    dateCustom: "",
    apply: ["pane", "tooltip", "label", "axis", "actions", "legend"],
    isApplyClicked: true,
    autoFormatting: true,
    enableCustomFormatting: false,
  },
  time: {
    hour: "24hr",
    minute: "mintuesNumber",
    second: "secondsNumber",
    milliSecond: "milliSecondsNumber",
    timeSeperator: ":",
    timeCustom: "",
    apply: ["pane", "tooltip", "label", "axis", "actions", "legend"],
    isApplyClicked: true,
    autoFormatting: true,
    enableCustomFormatting: false,
  },
};
AUTO_FORMAT_DEFAULTS.dateTime = {
  ...AUTO_FORMAT_DEFAULTS.date,
  ...AUTO_FORMAT_DEFAULTS.time,
};

const MANUAL_FORMAT_DEFAULTS = {
  numeric: {
    thousandSperator: false,
    decimalPlace: 2,
    prefix: "",
    suffix: "",
    displayUnits: "None",
    percentage: false,
    numberCustom: "",
    apply: ["pane"],
    isApplyClicked: false,
    enableCustomFormatting: false,
  },
  date: {
    day: "dayNumWithZero",
    week: "none",
    month: "monthNumWithZero",
    quarter: "none",
    year: "4digit",
    dateSeperator: "-",
    dateCustom: "",
    apply: ["pane"],
    isApplyClicked: false,
    enableCustomFormatting: false,
  },
  time: {
    hour: "24hr",
    minute: "mintuesNumber",
    second: "secondsNumber",
    milliSecond: "milliSecondsNumber",
    timeSeperator: ":",
    timeCustom: "",
    apply: ["pane"],
    isApplyClicked: false,
    enableCustomFormatting: false,
  },
};
MANUAL_FORMAT_DEFAULTS.dateTime = {
  ...MANUAL_FORMAT_DEFAULTS.date,
  ...MANUAL_FORMAT_DEFAULTS.time,
};

const AXIS_RANGE_DATA_DEFAULTS = {
  hide: false,
  minRange: "",
  maxRange: "",
  gridLines: [],
  synchronize: false,
  showAxisName: false,
  showGridChartAxisName: true,
};

const inferFormatFieldDataType = (field = {}, values = {}) => {
  if (field?.floatingType === "continous") return "numeric";
  const fieldDt = String(field?.type?.dataType || "").trim();
  if (["numeric", "date", "time", "dateTime"].includes(fieldDt)) {
    return fieldDt;
  }
  if (isPlainObject(values)) {
    if ("decimalPlace" in values || "thousandSperator" in values) return "numeric";
    if ("day" in values && "hour" in values) return "dateTime";
    if ("day" in values) return "date";
    if ("hour" in values) return "time";
  }
  return "";
};

const detectFormatPresetMatch = (values = {}, dataType = "") => {
  if (!isPlainObject(values) || !dataType) {
    return null;
  }
  const mode = values.autoFormatting === true ? "auto" : "manual";
  const basePreset =
    mode === "auto" ? AUTO_FORMAT_DEFAULTS[dataType] : MANUAL_FORMAT_DEFAULTS[dataType];
  if (!basePreset) {
    return null;
  }
  const preset = {};
  const omittedKeys = [];
  Object.keys(basePreset).forEach((k) => {
    if (k in values) {
      preset[k] = cloneDeep(basePreset[k]);
    } else {
      omittedKeys.push(k);
    }
  });
  let extraDefaults;
  if (mode === "manual" && values.autoFormatting === false) {
    preset.autoFormatting = false;
    extraDefaults = { autoFormatting: false };
  }
  return {
    preset,
    mode,
    ...(omittedKeys.length ? { omittedKeys } : {}),
    ...(extraDefaults ? { extraDefaults } : {}),
  };
};

const pruneEmptyUnknownValues = (value) => {
  if (value === undefined || value === null) return undefined;
  if (typeof value === "string") return value === "" ? undefined : value;
  if (Array.isArray(value)) return value.length ? cloneDeep(value) : undefined;
  if (isRgbaColor(value)) return cloneDeep(value);
  if (isPlainObject(value)) {
    const out = {};
    Object.entries(value).forEach(([k, v]) => {
      const cleaned = pruneEmptyUnknownValues(v);
      if (cleaned !== undefined) {
        out[k] = cleaned;
      }
    });
    return Object.keys(out).length ? out : undefined;
  }
  return cloneDeep(value);
};

const diffFlatObjectAgainstDefaults = (obj = {}, defaults = {}) => {
  const diff = {};
  Object.keys(obj).forEach((k) => {
    const val = obj[k];
    if (val === undefined) return;
    if (!(k in defaults)) {
      const pruned = pruneEmptyUnknownValues(val);
      if (pruned !== undefined) {
        diff[k] = pruned;
      }
      return;
    }
    if (!isEqual(val, defaults[k])) {
      diff[k] = cloneDeep(val);
    }
  });
  return diff;
};

const CONDITION_ALIASES = {
  "=": "EQUALS",
  EQ: "EQUALS",
  EQUAL: "EQUALS",
  EQUALS: "EQUALS",
  "!=": "NOT_EQUALS",
  "<>": "NOT_EQUALS",
  NE: "NOT_EQUALS",
  NEQ: "NOT_EQUALS",
  NOT_EQUAL: "NOT_EQUALS",
  NOT_EQUALS: "NOT_EQUALS",
  NOTEQUALS: "NOT_EQUALS",
  IN: "IS_ONE_OF",
  IS_ONE_OF: "IS_ONE_OF",
  ISONEOF: "IS_ONE_OF",
  NOT_IN: "IS_NOT_ONE_OF",
  NOTIN: "IS_NOT_ONE_OF",
  IS_NOT_ONE_OF: "IS_NOT_ONE_OF",
  ISNOTONEOF: "IS_NOT_ONE_OF",
  ">": "IS_GREATER_THAN",
  GT: "IS_GREATER_THAN",
  GREATER_THAN: "IS_GREATER_THAN",
  IS_GREATER_THAN: "IS_GREATER_THAN",
  ">=": "IS_GREATER_THAN_OR_EQUAL_TO",
  GTE: "IS_GREATER_THAN_OR_EQUAL_TO",
  GREATER_THAN_OR_EQUAL_TO: "IS_GREATER_THAN_OR_EQUAL_TO",
  IS_GREATER_THAN_OR_EQUAL_TO: "IS_GREATER_THAN_OR_EQUAL_TO",
  "<": "IS_LESS_THAN",
  LT: "IS_LESS_THAN",
  LESS_THAN: "IS_LESS_THAN",
  IS_LESS_THAN: "IS_LESS_THAN",
  "<=": "IS_LESS_THAN_OR_EQUAL_TO",
  LTE: "IS_LESS_THAN_OR_EQUAL_TO",
  LESS_THAN_OR_EQUAL_TO: "IS_LESS_THAN_OR_EQUAL_TO",
  IS_LESS_THAN_OR_EQUAL_TO: "IS_LESS_THAN_OR_EQUAL_TO",
  BETWEEN: "IS_BETWEEN",
  IS_BETWEEN: "IS_BETWEEN",
  NOT_BETWEEN: "IS_NOT_BETWEEN",
  NOTBETWEEN: "IS_NOT_BETWEEN",
  IS_NOT_BETWEEN: "IS_NOT_BETWEEN",
  IN_RANGE: "IN_RANGE",
  INRANGE: "IN_RANGE",
  NOT_IN_RANGE: "NOT_IN_RANGE",
  NOTINRANGE: "NOT_IN_RANGE",
  LIKE: "CONTAINS",
  CONTAINS: "CONTAINS",
  NOT_LIKE: "DOES_NOT_CONTAINS",
  NOT_CONTAINS: "DOES_NOT_CONTAINS",
  NOTCONTAINS: "DOES_NOT_CONTAINS",
  DOES_NOT_CONTAIN: "DOES_NOT_CONTAINS",
  DOES_NOT_CONTAINS: "DOES_NOT_CONTAINS",
  STARTS_WITH: "STARTS_WITH",
  STARTSWITH: "STARTS_WITH",
  NOT_STARTS_WITH: "DOES_NOT_STARTS_WITH",
  NOTSTARTSWITH: "DOES_NOT_STARTS_WITH",
  DOES_NOT_START_WITH: "DOES_NOT_STARTS_WITH",
  DOES_NOT_STARTS_WITH: "DOES_NOT_STARTS_WITH",
  ENDS_WITH: "ENDS_WITH",
  ENDSWITH: "ENDS_WITH",
  NOT_ENDS_WITH: "DOES_NOT_ENDS_WITH",
  NOTENDSWITH: "DOES_NOT_ENDS_WITH",
  DOES_NOT_END_WITH: "DOES_NOT_ENDS_WITH",
  DOES_NOT_ENDS_WITH: "DOES_NOT_ENDS_WITH",
  AFTER: "AFTER",
  BEFORE: "BEFORE",
  ON_OR_BEFORE: "IS_ON_OR_BEFORE",
  ONORBEFORE: "IS_ON_OR_BEFORE",
  IS_ON_OR_BEFORE: "IS_ON_OR_BEFORE",
  ON_OR_AFTER: "IS_ON_OR_AFTER",
  ONORAFTER: "IS_ON_OR_AFTER",
  IS_ON_OR_AFTER: "IS_ON_OR_AFTER",
  NULL: "IS_NULL",
  IS_NULL: "IS_NULL",
  ISNULL: "IS_NULL",
  NOT_NULL: "IS_NOT_NULL",
  NOTNULL: "IS_NOT_NULL",
  IS_NOT_NULL: "IS_NOT_NULL",
  ISNOTNULL: "IS_NOT_NULL",
  CUSTOM: "CUSTOM",
};

const CONDITION_TO_OPERATOR = {
  EQUALS: "equals",
  NOT_EQUALS: "notEquals",
  IS_ONE_OF: "in",
  IS_NOT_ONE_OF: "notIn",
  IS_GREATER_THAN: "gt",
  IS_GREATER_THAN_OR_EQUAL_TO: "gte",
  IS_LESS_THAN: "lt",
  IS_LESS_THAN_OR_EQUAL_TO: "lte",
  IS_BETWEEN: "between",
  IS_NOT_BETWEEN: "notBetween",
  IN_RANGE: "inRange",
  NOT_IN_RANGE: "notInRange",
  CONTAINS: "contains",
  DOES_NOT_CONTAINS: "notContains",
  STARTS_WITH: "startsWith",
  DOES_NOT_STARTS_WITH: "notStartsWith",
  ENDS_WITH: "endsWith",
  DOES_NOT_ENDS_WITH: "notEndsWith",
  AFTER: "after",
  BEFORE: "before",
  IS_ON_OR_BEFORE: "onOrBefore",
  IS_ON_OR_AFTER: "onOrAfter",
  IS_NULL: "isNull",
  IS_NOT_NULL: "isNotNull",
  CUSTOM: "custom",
};

const AGGREGATE_SHORT_TO_KEY = {
  sum: "db.generic.aggregate.sum",
  avg: "db.generic.aggregate.avg",
  average: "db.generic.aggregate.avg",
  mean: "db.generic.aggregate.avg",
  count: "db.generic.aggregate.count",
  min: "db.generic.aggregate.min",
  max: "db.generic.aggregate.max",
  distinct: "db.generic.aggregate.distinct",
  countdistinct: "db.generic.aggregate.distinct",
};

const DATE_PART_FROM_KEY = {
  todate: "date",
  totime: "time",
  todatetime: "individual",
  year: "year",
  quarter: "quarter",
  month: "month",
  monthname: "month",
  day: "day",
  hour: "hour",
  minute: "minute",
  second: "second",
  individual: "individual",
};

const DATE_KEY_FROM_PART = {
  date: "sql.typeConversion.todate",
  time: "sql.typeConversion.totime",
  year: "sql.dateTime.year",
  quarter: "sql.dateTime.quarter",
  month: "sql.dateTime.month",
  day: "sql.dateTime.day",
  hour: "sql.dateTime.hour",
  minute: "sql.dateTime.minute",
  second: "sql.dateTime.second",
};

const SQL_TYPE_TO_DATA_TYPE = {
  varchar: "text",
  char: "text",
  nvarchar: "text",
  nchar: "text",
  text: "text",
  clob: "text",
  string: "text",
  int: "numeric",
  integer: "numeric",
  bigint: "numeric",
  smallint: "numeric",
  tinyint: "numeric",
  decimal: "numeric",
  numeric: "numeric",
  float: "numeric",
  double: "numeric",
  real: "numeric",
  number: "numeric",
  date: "date",
  datetime: "dateTime",
  timestamp: "dateTime",
  time: "time",
  boolean: "boolean",
  bool: "boolean",
  bit: "boolean",
};

const DATA_TYPE_TO_BACKEND = {
  text: "java.lang.String",
  numeric: "java.lang.Integer",
  dateTime: "java.sql.Timestamp",
  date: "java.sql.Date",
  time: "java.sql.Time",
  boolean: "java.lang.Boolean",
  other: "java.lang.Object",
};

const PROTECTED_AND_RUNTIME_KEYS = new Set([
  ...REPORT_JSON_PROTECTED_KEYS,
  "metadata",
  "functions",
  "databaseFunctions",
  "dateFunctions",
  "database",
  "geoJsonData",
  "reportModal",
  "editingPaneSeq",
  "hrSidebar",
  "activeDrillthroughId",
  "fromDrillThrough",
  "drillThroughId",
  "childReportLoading",
]);

const HANDLED_TOP_LEVEL_SPEC_KEYS = new Set([
  "fields",
  "filters",
  "selectedType",
  "combine",
  "marksList",
  "activeMark",
  "properties",
  "chartColorPalette",
  "customChart",
  "scripts",
  "selectedScript",
  "customScripts",
  "analytics",
  "referenceLineList",
  "options",
  ...STYLE_KEYS,
  ...DRILL_KEYS,
  ...UI_KEYS,
  "version",
  "appliedDbfs",
  "customColumnData",
]);

const KNOWN_FIELD_KEYS = new Set([
  "id",
  "addedAs",
  "column",
  "columnID",
  "columnId",
  "label",
  "alias",
  "autogen_alias",
  "metaDataAlias",
  "tableAlias",
  "databaseName",
  "columnDatabase",
  "type",
  "floatingType",
  "functionsDefinition",
  "databaseFunction",
  "applyBeforeAggregate",
  "hidden",
  "hiddenIncludeInResultSet",
  "geographicType",
  "isView",
  "isNormalTable",
  "groupBy",
  "aggregate",
  "orderBy",
  "orderByColumn",
  "showOrderByColumn",
  "custom",
  "custom_frontend_field",
  "genre",
]);

const KNOWN_FILTER_KEYS = new Set([
  "uid",
  "alias",
  "label",
  "column",
  "columnID",
  "columnId",
  "metaDataAlias",
  "columnDatabase",
  "dataType",
  "backendDataType",
  "condition",
  "values",
  "valuesMode",
  "mode",
  "orderBy",
  "valuesRange",
  "rangeValuesType",
  "dateTimeToggle",
  "rangeSelectionToggole",
  "maxInput",
  "minInput",
  "valuesList",
  "drillDownId",
  "configId",
  "dataId",
  "active",
  "search",
  "showSearch",
  "aggregate",
  "groupBy",
  "displayAggregateForAdvanceFilters",
  "valueAggregateForAdvanceFilters",
  "ignore",
  "hideInViewMode",
  "cascade",
  "mapping",
  "functionsDefinition",
  "databaseFunction",
  "customCondition",
  "isCustomValue",
  "encloseInQuotes",
  "exclude",
  "filterType",
  "datePart",
  "dateValuesType",
  "currentDate",
  "format",
  "customDisplayDateFormats",
  "anchor",
  "isRelative",
  "relativeValues",
  "custom",
  "drillownFilter",
  "drillDownFilterValues",
  "filterLabel",
  "interactiveMode",
]);

const isPlainObject = (value) =>
  Object.prototype.toString.call(value) === "[object Object]";

const isRgbaColor = (value) =>
  isPlainObject(value)
  && "r" in value
  && "g" in value
  && "b" in value
  && "a" in value;

const camelToSnakeAwareKey = (val = "") =>
  String(val || "")
    .trim()
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[\s-]+/g, "_")
    .toUpperCase();

const normalizeFilterCondition = (condition = "") => {
  const raw = String(condition || "").trim();
  if (!raw) return "IS_ONE_OF";
  const upper = camelToSnakeAwareKey(raw);
  return CONDITION_ALIASES[upper] || CONDITION_ALIASES[raw.toUpperCase()] || raw;
};

const toModelOperator = (condition = "") => {
  const normalized = normalizeFilterCondition(condition);
  return CONDITION_TO_OPERATOR[normalized] || normalized;
};

const normalizeSubVizType = (subViz = "") => {
  const raw = String(subViz || "").trim();
  if (!raw) return "";
  if (CASE_SENSITIVE_SUB_VIZ_TYPES.includes(raw)) return raw;
  return raw.toLowerCase();
};

const normalizeAggregationToSpecList = (agg) => {
  if (agg === undefined || agg === null || agg === false || agg === "") {
    return [];
  }
  const items = Array.isArray(agg) ? agg : [agg];
  return items
    .map((item) => {
      const raw = String(item || "").trim();
      if (!raw) return "";
      if (raw.includes(".")) return raw;
      const mapped = AGGREGATE_SHORT_TO_KEY[raw.toLowerCase().replace(/[\s_-]+/g, "")];
      return mapped || raw;
    })
    .filter(Boolean);
};

const toModelAggregation = (aggregateList = []) => {
  if (!Array.isArray(aggregateList) || !aggregateList.length) return undefined;
  const shorts = aggregateList.map((item) => AGGREGATE_KEY_TO_SHORT[item] || item);
  return shorts.length === 1 ? shorts[0] : shorts;
};

const inferGeoRoleFromName = (name = "") => {
  const text = String(name || "").trim().toLowerCase();
  if (!text) return "";
  if (/\b(lat|latitude)\b/.test(text) || /(^|_)lat($|_)/.test(text)) return "lat";
  if (/\b(lon|lng|long|longitude)\b/.test(text) || /(^|_)lon(g)?($|_)/.test(text)) return "long";
  if (/\b(city|cities)\b/.test(text)) return "city";
  if (/\b(state|province|states|provinces)\b/.test(text)) return "state";
  if (/\b(country|countries)\b/.test(text)) return "country";
  if (/\bworld\b/.test(text)) return "world";
  return "";
};

const isFrontendCustomField = (field = {}) =>
  Boolean(
    field?.custom_frontend_field
    || field?.column === MEASURE_NAME_COL
    || field?.column === MEASURE_VALUE_COL,
  );

const getFrontendMeasureKind = (field = {}) => {
  if (field?.kind === "measureName" || field?.column === MEASURE_NAME_COL) {
    return "measureName";
  }
  if (field?.kind === "measureValue" || field?.column === MEASURE_VALUE_COL) {
    return "measureValue";
  }
  return "";
};

const getFieldAlias = (field = {}) =>
  String(
    field.alias
    || field.autogen_alias
    || field.label
    || field.column
    || field.metaDataAlias
    || "",
  ).trim();

/**
 * Returns the last dot-separated segment of a column reference (`table.col` -> `col`);
 * non-string or dot-free values are returned unchanged.
 */
const getShortColumnName = (value) =>
  (typeof value === "string" && value.includes(".") ? value.split(".").pop() : value);

const getMetadataLocation = (metadata = {}) =>
  String(
    metadata?.formData?.location
    || metadata?.metadataDir
    || metadata?.location
    || "",
  ).trim();

const getMetadataFileName = (metadata = {}) => {
  const explicit = String(
    metadata?.formData?.metadataFileName
    || metadata?.formData?.fileName
    || metadata?.metadataFileName
    || "",
  ).trim();
  if (explicit) return explicit;
  const metaName = String(metadata?.metadataName || "").trim();
  if (!metaName) return "";
  return metaName.endsWith(".metadata") ? metaName : `${metaName}.metadata`;
};

const stripUndefinedDeep = (value) => {
  if (value === undefined) return undefined;
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item));
  }
  if (isPlainObject(value)) {
    const out = {};
    Object.entries(value).forEach(([childKey, childVal]) => {
      const cleaned = stripUndefinedDeep(childVal);
      if (cleaned !== undefined) {
        out[childKey] = cleaned;
      }
    });
    return out;
  }
  return value;
};

const diffAgainstDefaults = (current, defaults) => {
  if (isEqual(current, defaults)) return undefined;
  if (isRgbaColor(current)) return cloneDeep(current);
  if (defaults === undefined) {
    return pruneEmptyUnknownValues(current);
  }
  if (isPlainObject(current) && isPlainObject(defaults)) {
    const out = {};
    Object.keys(current).forEach((key) => {
      const diff = diffAgainstDefaults(current[key], defaults[key]);
      if (diff !== undefined) {
        out[key] = diff;
      }
    });
    return Object.keys(out).length ? out : undefined;
  }
  return cloneDeep(current);
};

// Base64 / `_preserve` codec is shared with the Report Modal serializer (unified-report-schema.js).
// These wrappers keep this module's stricter `isPlainObject` (toString-based) guard on inputs.
const encodePreservePayload = (obj) =>
  (isPlainObject(obj) ? encodePreserveDelta(obj) : "");

const decodePreservePayload = (raw) => {
  if (raw && typeof raw === "object") {
    return isPlainObject(raw) ? cloneDeep(raw) : null;
  }
  return decodePreserveDelta(raw);
};

// ============================================================================
// Visualization Type Bijective Mapping (v2 <-> Report Spec)
// Type tables live in the Visualization Registry
// (common/report-modal/schema/unified-report-schema.js).
// ============================================================================

export const specTypeToV2 = (selectedType = "", subVizType = "", cardProps = {}) => {
  const keepCase = isCaseSensitiveSpecType(selectedType);
  const normSub = keepCase ? String(subVizType || "").trim() : normalizeSubVizType(subVizType);
  return resolveVisualizationTypeFromSpec(selectedType, normSub, cardProps);
};

export const resolveV2TypeToSpec = (type = "", subType = "") => {
  const raw = String(type || "").trim();
  if (!raw) return { selectedType: "", subVizType: "" };
  const mapped = VISUALIZATION_TYPE_TO_SPEC[toVisualizationLookupKey(raw)];
  if (mapped) {
    const keepCase = isCaseSensitiveSpecType(mapped.selectedType);
    return {
      selectedType: mapped.selectedType,
      subVizType: subType
        ? (keepCase ? String(subType).trim() : normalizeSubVizType(subType))
        : mapped.subVizType,
      isTrend: Boolean(mapped.isTrend),
    };
  }
  const bridgeResolved = resolveHreportSelectedType(raw);
  const selectedType = bridgeResolved || raw;
  const keepCase = isCaseSensitiveSpecType(selectedType);
  return {
    selectedType,
    subVizType: subType ? (keepCase ? String(subType).trim() : normalizeSubVizType(subType)) : "",
    isTrend: false,
  };
};

// ============================================================================
// Database Function Expression Parser (handles nested calls, whitespace, literals)
// ============================================================================

const splitTopLevelArgs = (argString = "") => {
  const args = [];
  let current = "";
  let parenDepth = 0;
  let bracketDepth = 0;
  let braceDepth = 0;
  let quoteChar = "";

  for (let i = 0; i < argString.length; i += 1) {
    const ch = argString[i];
    const prev = i > 0 ? argString[i - 1] : "";
    if (quoteChar) {
      current += ch;
      if (ch === quoteChar && prev !== "\\") {
        quoteChar = "";
      }
      continue;
    }
    if (ch === "'" || ch === '"') {
      quoteChar = ch;
      current += ch;
      continue;
    }
    if (ch === "(") parenDepth += 1;
    else if (ch === ")" && parenDepth > 0) parenDepth -= 1;
    else if (ch === "[") bracketDepth += 1;
    else if (ch === "]" && bracketDepth > 0) bracketDepth -= 1;
    else if (ch === "{") braceDepth += 1;
    else if (ch === "}" && braceDepth > 0) braceDepth -= 1;

    if (
      ch === ","
      && parenDepth === 0
      && bracketDepth === 0
      && braceDepth === 0
    ) {
      args.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  if (current.trim() || args.length > 0) {
    args.push(current.trim());
  }
  return args;
};

const isQuotedLiteral = (str = "") =>
  (str.startsWith("'") && str.endsWith("'"))
  || (str.startsWith('"') && str.endsWith('"'));

const resolveColumnArgForDbFunc = (rawArg = "", fields = [], metadata = {}) => {
  const trimmed = String(rawArg || "").trim();
  if (!trimmed || isQuotedLiteral(trimmed) || /^[+-]?\d+(\.\d+)?$/.test(trimmed)) {
    return null;
  }

  const matchedField = (Array.isArray(fields) ? fields : []).find(
    (col) =>
      col
      && (getFieldAlias(col) === trimmed
        || col.label === trimmed
        || col.autogen_alias === trimmed
        || col.metaDataAlias === trimmed
        || col.column === trimmed
        || (typeof col.column === "string" && col.column.split(".").pop() === trimmed)),
  );
  if (matchedField && !matchedField.custom) {
    const prefix =
      matchedField.databaseName && !matchedField.isView
        ? `${matchedField.databaseName}.`
        : "";
    return `${prefix}${matchedField.column}`;
  }

  const tables = metadata?.tables;
  if (isPlainObject(tables)) {
    const parts = trimmed.split(".");
    const inferredDb = parts.length === 3 ? parts[0] : "";
    const matchedMeta = findModelColumnInMetadata(metadata, {
      column: trimmed,
      databaseName: inferredDb,
    });
    if (matchedMeta?.table && matchedMeta?.column) {
      const { table, column, columnKey } = matchedMeta;
      const dbName = table.dataSourceName || table.databaseName || metadata.name || "";
      const isView = table.type === "view";
      const physical =
        column.fullyQualifiedColumn
        || `${table.name || table.alias}.${column.name || columnKey || column.alias}`;
      const prefix = dbName && !isView ? `${dbName}.` : "";
      return `${prefix}${physical}`;
    }
  }

  return null;
};

export const parseDbFunctionExpression = ({
  expression = "",
  databaseFunctions = {},
  fields = [],
  metadata = {},
} = {}) => {
  const expr = String(expression || "").trim();
  if (!expr) return null;

  const allFuncsList = [];
  if (isPlainObject(databaseFunctions)) {
    Object.values(databaseFunctions).forEach((group) => {
      if (Array.isArray(group)) {
        group.forEach((fn) => {
          if (fn) allFuncsList.push(fn);
        });
      }
    });
  }
  if (!allFuncsList.length) return null;

  const parseRecursive = (subExpr) => {
    const text = String(subExpr || "").trim();
    const openIdx = text.indexOf("(");
    const closeIdx = text.lastIndexOf(")");
    if (openIdx <= 0 || closeIdx <= openIdx) {
      return text;
    }

    const funcName = text.slice(0, openIdx).trim();
    const funcUpper = funcName.toUpperCase();
    let selectedFunc =
      allFuncsList.find((fn) => fn.value === funcName)
      || allFuncsList.find((fn) => String(fn.value || "").toUpperCase() === funcUpper);

    if (!selectedFunc) {
      return text;
    }

    const inner = text.slice(openIdx + 1, closeIdx);
    if (funcUpper === "RAW") {
      const rawParams = (selectedFunc.parameters || []).map((param, idx) =>
        idx === 0 ? { ...param, column: false, value: inner } : { ...param },
      );
      return {
        ...cloneDeep(selectedFunc),
        parameters: rawParams.length ? rawParams : [{ column: false, value: inner }],
      };
    }

    const args = splitTopLevelArgs(inner);
    const baseParams = Array.isArray(selectedFunc.parameters) ? selectedFunc.parameters : [];
    const parameters = args.map((arg, idx) => {
      const param = { ...(baseParams[idx] ? cloneDeep(baseParams[idx]) : { name: `arg${idx + 1}` }) };
      param.column = false;
      const argOpen = arg.indexOf("(");
      const argClose = arg.lastIndexOf(")");
      if (argOpen > 0 && argClose > argOpen && !isQuotedLiteral(arg)) {
        param.value = parseRecursive(arg);
      } else {
        const resolvedCol = resolveColumnArgForDbFunc(arg, fields, metadata);
        if (resolvedCol) {
          param.column = true;
          param.value = resolvedCol;
        } else {
          param.value = arg;
        }
      }
      return param;
    });

    return {
      ...cloneDeep(selectedFunc),
      parameters,
    };
  };

  const parsed = parseRecursive(expr);
  return isPlainObject(parsed) ? parsed : null;
};

// ============================================================================
// Metadata Lookup Helpers
// ============================================================================

const metadataHasColumns = (metadata = {}) => {
  const tables = metadata?.tables;
  if (!tables || typeof tables !== "object") return false;
  return Object.values(tables).some(
    (table) => table?.columns && Object.keys(table.columns).length > 0,
  );
};

const tableMatchesDbName = (table = {}, metadata = {}, dbName = "") => {
  if (!dbName) return true;
  if (table?.dataSourceName) return String(table.dataSourceName) === dbName;
  if (table?.databaseName) return String(table.databaseName) === dbName;
  return String(metadata?.name || "") === dbName;
};

const findModelColumnInMetadata = (metadata, detailedCol = {}) => {
  const tables = metadata?.tables;
  if (!tables || typeof tables !== "object") {
    return null;
  }

  const colObj = isPlainObject(detailedCol.column) ? detailedCol.column : {};
  const colId = String(
    colObj.id ?? colObj.columnId ?? detailedCol.columnID ?? detailedCol.columnId ?? "",
  ).trim();
  const rawColName =
    typeof detailedCol.column === "string"
      ? detailedCol.column.trim()
      : String(colObj.name || detailedCol.field || "").trim();

  const parts = rawColName ? rawColName.split(".") : [];
  const inferredDb = parts.length === 3 ? parts[0] : "";
  const qualifiedColName = parts.length === 3 ? `${parts[1]}.${parts[2]}` : rawColName;
  const effectiveDb = String(detailedCol.databaseName || inferredDb || "").trim();

  const tableEntries = Object.values(tables).filter(Boolean);
  const prioritizedTables = effectiveDb
    ? [
        ...tableEntries.filter((t) => tableMatchesDbName(t, metadata, effectiveDb)),
        ...tableEntries.filter((t) => !tableMatchesDbName(t, metadata, effectiveDb)),
      ]
    : tableEntries;

  if (colId) {
    for (const table of prioritizedTables) {
      for (const [columnKey, column] of Object.entries(table?.columns || {})) {
        if (String(column?.id ?? column?.columnId ?? "") === colId) {
          return { table, column, columnKey };
        }
      }
    }
  }

  const probe = {
    columnID: colId,
    column: qualifiedColName,
    alias: detailedCol.alias,
    databaseName: effectiveDb,
  };
  const direct = findMetadataColumn(metadata, probe);
  if (direct && (!effectiveDb || tableMatchesDbName(direct.table, metadata, effectiveDb))) {
    const columnKey =
      Object.keys(direct.table?.columns || {}).find(
        (k) => direct.table.columns[k] === direct.column,
      ) || "";
    return { ...direct, columnKey };
  }

  if (rawColName) {
    for (const table of prioritizedTables) {
      for (const [columnKey, column] of Object.entries(table?.columns || {})) {
        if (
          column?.fullyQualifiedColumn === rawColName
          || column?.fullyQualifiedColumn === qualifiedColName
          || `${table?.name}.${columnKey}` === qualifiedColName
          || `${table?.name}.${column?.name}` === qualifiedColName
          || `${table?.alias}.${columnKey}` === qualifiedColName
          || `${table?.alias}.${column?.alias}` === qualifiedColName
        ) {
          return { table, column, columnKey };
        }
      }
    }
  }

  if (direct) {
    const columnKey =
      Object.keys(direct.table?.columns || {}).find(
        (k) => direct.table.columns[k] === direct.column,
      ) || "";
    return { ...direct, columnKey };
  }

  const unqualified = String(rawColName || detailedCol.alias || "").trim();
  if (!unqualified) return null;
  if (rawColName && rawColName.includes(".")) return null;

  for (const table of prioritizedTables) {
    for (const [columnKey, column] of Object.entries(table?.columns || {})) {
      if (
        columnKey === unqualified
        || column?.alias === unqualified
        || column?.name === unqualified
      ) {
        return { table, column, columnKey };
      }
    }
  }
  return null;
};

/**
 * Ensures positional `preservedMeta` (e.g. `fieldMeta["col:0"]` / `filterMeta["0"]`)
 * still belongs to the edited field/filter column before reusing its `columnID` or aliases.
 * If the user replaced `created_date` with `created_time`, returns `false` so metadata
 * lookup resolves the new column cleanly instead of reverting to the stale column.
 */
const isPreservedMetaConsistentWithColumn = (
  metadata,
  rawColName = "",
  preservedMeta = {},
) => {
  if (!isPlainObject(preservedMeta) || !Object.keys(preservedMeta).length) {
    return false;
  }
  const cleanRaw = String(rawColName || "").trim();
  const preservedColId = String(preservedMeta.columnID || "").trim();
  if (!cleanRaw || !preservedColId) {
    return true;
  }
  const byId = findModelColumnInMetadata(metadata, {
    columnID: preservedColId,
    databaseName: preservedMeta.databaseName || preservedMeta.columnDatabase || "",
  });
  if (!byId?.column) {
    return true;
  }
  const parts = cleanRaw.split(".");
  const rawColPart = parts.length > 1 ? parts[parts.length - 1] : cleanRaw;
  const rawTablePart = parts.length >= 2 ? parts[parts.length - 2] : "";
  if (rawTablePart) {
    const tblNames = [byId.table?.name, byId.table?.alias].filter(Boolean);
    if (tblNames.length && !tblNames.includes(rawTablePart)) {
      return false;
    }
  }
  const knownNames = [
    byId.column.fullyQualifiedColumn,
    byId.columnKey,
    byId.column.name,
    byId.column.alias,
    preservedMeta.metaDataAlias,
  ].filter(Boolean);
  return knownNames.includes(cleanRaw) || knownNames.includes(rawColPart);
};

const getMetadataColumnRefInfo = (field = {}, metadata = {}) => {
  const matched = findModelColumnInMetadata(metadata, {
    columnID: field.columnID || field.columnId || "",
    column: field.column || "",
    alias: field.metaDataAlias || field.alias || "",
    databaseName: field.databaseName || "",
  });

  if (!matched) {
    const fallback = String(field.column || field.metaDataAlias || getFieldAlias(field) || "").trim();
    return {
      matched: null,
      refName: fallback,
      defaultMetaAlias: String(field.metaDataAlias || fallback).trim(),
      isAmbiguousTable: false,
    };
  }

  const { table, column, columnKey } = matched;
  const shortName = String(column?.name || columnKey || column?.alias || "").trim();
  const defaultMetaAlias = String(column?.alias || column?.name || shortName || "").trim();
  if (!shortName) {
    const fallback = String(field.column || "").trim();
    return { matched, refName: fallback, defaultMetaAlias: defaultMetaAlias || fallback, isAmbiguousTable: false };
  }

  // Check if shortName is ambiguous across multiple tables or if table.name collides across connections.
  let matchCount = 0;
  let sameTableNameCount = 0;
  Object.values(metadata?.tables || {}).forEach((t) => {
    if (table?.name && t?.name === table.name) {
      sameTableNameCount += 1;
    }
    Object.entries(t?.columns || {}).forEach(([k, c]) => {
      if (k === shortName || c?.name === shortName || c?.alias === shortName) {
        matchCount += 1;
      }
    });
  });

  const refName = matchCount > 1 && table?.name ? `${table.name}.${shortName}` : shortName;
  const isAmbiguousTable = sameTableNameCount > 1 || Boolean(table?.isMultiConnection);
  return { matched, refName, defaultMetaAlias, isAmbiguousTable };
};

const normalizeMetadataType = (colType) => {
  if (typeof colType === "string" && colType.trim()) {
    const raw = colType.trim();
    const mapped = SQL_TYPE_TO_DATA_TYPE[raw.toLowerCase()];
    if (mapped) {
      return {
        backendDataType: raw.toLowerCase() === mapped.toLowerCase() ? "" : raw,
        dataType: mapped,
      };
    }
    return { backendDataType: "", dataType: raw };
  }
  if (!isPlainObject(colType)) {
    return { backendDataType: "", dataType: "" };
  }
  if ("backendDataType" in colType || "dataType" in colType) {
    return {
      backendDataType: colType.backendDataType || "",
      dataType: colType.dataType || "",
    };
  }
  const entries = Object.entries(colType);
  if (!entries.length) {
    return { backendDataType: "", dataType: "" };
  }
  const [backendDataType, dataType] = entries[0];
  return { backendDataType, dataType };
};

// ============================================================================
// Script & Filter Expression Helpers
// ============================================================================

const extractFilterExpressionFromScripts = (scripts = []) => {
  if (!Array.isArray(scripts)) return [];
  const preFetch = scripts.find((item) => item?.id === "pre-fetch");
  const code = String(preFetch?.value || "");
  const match = code.match(/setFilterExpression\s*\(([\s\S]*?)\)/);
  if (!match) return [];
  const args = [];
  const argPattern = /(["'])(.*?)\1/g;
  let token = argPattern.exec(match[1]);
  while (token) {
    args.push(token[2]);
    token = argPattern.exec(match[1]);
  }
  return args;
};

const stripStandaloneSetFilterExpression = (code = "") => {
  const trimmed = String(code || "").trim();
  if (!trimmed) return "";
  const stripped = trimmed
    .replace(/setFilterExpression\s*\([\s\S]*?\)\s*;?/g, "")
    .trim();
  return stripped;
};

const injectFilterExpressionIntoScript = (existingCode = "", filterExpr = []) => {
  if (!Array.isArray(filterExpr) || !filterExpr.length) {
    return String(existingCode || "");
  }
  const call = `setFilterExpression(${filterExpr
    .map((item) => JSON.stringify(String(item)))
    .join(", ")})`;
  const raw = String(existingCode || "").trim();
  if (!raw) return call;
  if (/setFilterExpression\s*\([\s\S]*?\)/.test(raw)) {
    return raw.replace(/setFilterExpression\s*\([\s\S]*?\)/, call);
  }
  return `${raw}\n${call}`;
};

// ============================================================================
// Field Serialization (Spec -> v2 Readable + Sparse Meta)
// ============================================================================

const collectExtraObjectKeys = (obj = {}, knownSet) => {
  if (!isPlainObject(obj)) return undefined;
  const extra = {};
  Object.entries(obj).forEach(([k, v]) => {
    if (!knownSet.has(k) && v !== undefined) {
      extra[k] = cloneDeep(v);
    }
  });
  return Object.keys(extra).length ? extra : undefined;
};

const serializeFieldToV2 = (field = {}, metadata = {}) => {
  const alias = getFieldAlias(field);
  const frontendKind = getFrontendMeasureKind(field);
  const isCustomFormula =
    Boolean(field.custom || field.genre === "custom-formula") && !frontendKind;

  const hasAgg = Array.isArray(field.aggregate) && field.aggregate.length > 0;
  const hasGroupBy = Array.isArray(field.groupBy) && field.groupBy.length > 0;
  const orderDirection = Array.isArray(field.orderBy)
    ? field.orderBy[0]
    : typeof field.orderBy === "string"
      ? field.orderBy
      : "";
  const dbFuncDef = String(field.functionsDefinition || "").trim();
  const hasDbFuncObj =
    isPlainObject(field.databaseFunction) && Object.keys(field.databaseFunction).length > 0;

  // Build sparse internal preservation metadata only when not derivable from metadata.
  const { matched: matchedColInfo, refName: fieldRef, defaultMetaAlias, isAmbiguousTable } =
    !frontendKind && !isCustomFormula
      ? getMetadataColumnRefInfo(field, metadata)
      : { matched: null, refName: "", defaultMetaAlias: "", isAmbiguousTable: false };
  const resolvedMetaColId = String(
    matchedColInfo?.column?.id || matchedColInfo?.column?.columnId || "",
  ).trim();
  const fieldColId = String(field.columnID || field.columnId || "").trim();

  const meta = {};
  if (fieldColId && (fieldColId !== resolvedMetaColId || isAmbiguousTable)) {
    meta.columnID = fieldColId;
  }
  if (field.label && field.label !== alias && field.label !== "Custom Column") {
    meta.label = field.label;
  }
  if (field.autogen_alias && field.autogen_alias !== alias) {
    meta.autogen_alias = field.autogen_alias;
  }
  if (
    field.metaDataAlias
    && field.metaDataAlias !== alias
    && field.metaDataAlias !== defaultMetaAlias
  ) {
    meta.metaDataAlias = field.metaDataAlias;
  }
  if (field.tableAlias && field.tableAlias !== (matchedColInfo?.table?.alias || matchedColInfo?.table?.name)) {
    meta.tableAlias = field.tableAlias;
  }
  const matchedDbName =
    matchedColInfo?.table?.dataSourceName
    || matchedColInfo?.table?.databaseName
    || metadata?.name
    || "";
  if (field.databaseName && (field.databaseName !== matchedDbName || isAmbiguousTable)) {
    meta.databaseName = field.databaseName;
  }
  if (field.columnDatabase && (field.columnDatabase !== matchedColInfo?.table?.databaseName || isAmbiguousTable)) {
    meta.columnDatabase = field.columnDatabase;
  }
  if (field.isView === true && matchedColInfo?.table?.type !== "view") meta.isView = true;
  if (field.isNormalTable === false && matchedColInfo?.table?.type === undefined) {
    meta.isNormalTable = false;
  }
  if (field.floatingType === "continous") {
    meta.floatingType = "continous";
  }
  if (field.showOrderByColumn === true && !field.orderByColumn) {
    meta.showOrderByColumn = true;
  }
  if (field.type?.backendDataType && isCustomFormula) {
    meta.backendDataType = field.type.backendDataType;
  }
  if (hasDbFuncObj) {
    meta.dbFunc = {
      def: dbFuncDef,
      ast: cloneDeep(field.databaseFunction),
    };
  }
  const extraKeys = collectExtraObjectKeys(field, KNOWN_FIELD_KEYS);
  if (extraKeys) meta.extra = extraKeys;

  // 1. Frontend Measure Name / Measure Value
  if (frontendKind) {
    const out = {
      name: alias || (frontendKind === "measureName" ? "Measure Name" : "Measure Value"),
      kind: frontendKind,
    };
    if (orderDirection) out.sort = orderDirection;
    if (field.hiddenIncludeInResultSet) {
      out.hidden = true;
      out.includeInResult = true;
    } else if (field.hidden) {
      out.hidden = true;
    }
    return { item: out, meta: Object.keys(meta).length ? meta : undefined };
  }

  // 2. Custom SQL Formula Field
  if (isCustomFormula) {
    const out = {
      name: alias,
      expression: field.column || "",
    };
    if (field.type?.dataType) {
      out.dataType = field.type.dataType;
    }
    if (hasAgg) {
      out.aggregation = toModelAggregation(field.aggregate);
    }
    if (hasGroupBy) {
      out.groupBy = true;
    }
    if (dbFuncDef) out.function = dbFuncDef;
    else if (hasDbFuncObj && field.databaseFunction?.value) {
      out.function = field.databaseFunction.value;
    }
    if (field.applyBeforeAggregate) out.applyBeforeAggregate = true;
    if (orderDirection) out.sort = orderDirection;
    if (field.orderByColumn === true) out.orderByColumn = true;
    if (field.showOrderByColumn === true && field.orderByColumn === true) {
      out.showOrderByColumn = true;
    }
    if (field.hiddenIncludeInResultSet) {
      out.hidden = true;
      out.includeInResult = true;
    } else if (field.hidden) {
      out.hidden = true;
    }
    if (field.floatingType === "" || field.floatingType === "continous") {
      if (!hasAgg && field.type?.dataType !== "numeric") {
        out.continuous = true;
      }
    } else if (field.floatingType === "discrete" && (hasAgg || field.type?.dataType === "numeric")) {
      out.discrete = true;
    }
    if (field.geographicType) out.geo = field.geographicType;
    return { item: out, meta: Object.keys(meta).length ? meta : undefined };
  }

  // 3. Standard Metadata Column
  const shortColName = getShortColumnName(fieldRef);
  const hasModifiers = Boolean(
    hasAgg
    || dbFuncDef
    || hasDbFuncObj
    || field.applyBeforeAggregate
    || orderDirection
    || field.orderByColumn
    || field.hidden
    || field.hiddenIncludeInResultSet
    || field.geographicType
    || (field.floatingType !== undefined && field.floatingType !== "discrete"),
  );

  // Determine if `as` can be omitted (when alias matches what buildSpecFieldFromV2 will derive).
  const aliasMatchesRef =
    !alias
    || (!hasAgg && (alias === defaultMetaAlias || alias === fieldRef || alias === shortColName));

  if (!hasModifiers && aliasMatchesRef) {
    // Plain dimension -> bare string! (explicit groupBy override is handled by caller)
    return {
      item: fieldRef || alias,
      meta: Object.keys(meta).length ? meta : undefined,
    };
  }

  const out = { field: fieldRef || alias };
  if (!aliasMatchesRef && alias) {
    out.as = alias;
  }
  if (hasAgg) {
    out.aggregation = toModelAggregation(field.aggregate);
  }
  if (dbFuncDef) {
    out.function = dbFuncDef;
  } else if (hasDbFuncObj && field.databaseFunction?.value) {
    out.function = field.databaseFunction.value;
  }
  if (field.applyBeforeAggregate) out.applyBeforeAggregate = true;
  if (orderDirection) out.sort = orderDirection;
  if (field.orderByColumn === true) out.orderByColumn = true;
  if (field.showOrderByColumn === true && field.orderByColumn === true) {
    out.showOrderByColumn = true;
  }
  if (field.hiddenIncludeInResultSet) {
    out.hidden = true;
    out.includeInResult = true;
  } else if (field.hidden) {
    out.hidden = true;
  }
  const expectedDefaultFloating = hasAgg ? "" : "discrete";
  if (field.floatingType !== undefined && field.floatingType !== expectedDefaultFloating) {
    if (field.floatingType === "" || field.floatingType === "continous") {
      out.continuous = true;
    } else if (field.floatingType === "discrete") {
      out.discrete = true;
    } else {
      out.floatingType = field.floatingType;
    }
  }
  if (field.geographicType) {
    out.geo = field.geographicType;
  }

  if (Object.keys(out).length === 1 && out.field) {
    return { item: out.field, meta: Object.keys(meta).length ? meta : undefined };
  }

  return { item: out, meta: Object.keys(meta).length ? meta : undefined };
};

// ============================================================================
// Filter Serialization (Spec -> v2 Readable + Sparse Meta)
// ============================================================================

const isCustomizedAnchor = (anchor) => {
  if (!isPlainObject(anchor)) return false;
  return Boolean(
    anchor.isAnchor === true
    || (typeof anchor.relativePart === "string" && anchor.relativePart.trim())
    || (typeof anchor.direction === "string" && anchor.direction.trim())
    || (typeof anchor.active === "number" && anchor.active > 1),
  );
};

const extractCustomFilterMapping = (filter = {}) => {
  const mapping = filter.mapping;
  if (!isPlainObject(mapping)) return null;
  const out = {};
  if (mapping.isEnabled === false) out.isEnabled = false;
  if (mapping.unique === false) out.unique = false;
  if (mapping.isDefaultFunction === false) out.isDefaultFunction = false;
  if (typeof mapping.valueAliasName === "string" && mapping.valueAliasName && mapping.valueAliasName !== "random") {
    out.valueAliasName = mapping.valueAliasName;
  }
  if (Array.isArray(mapping.valueDisplayMap) && mapping.valueDisplayMap.length) {
    out.valueDisplayMap = cloneDeep(mapping.valueDisplayMap);
  }
  if (isPlainObject(mapping.valueDBFuntionInfo) && Object.keys(mapping.valueDBFuntionInfo).length) {
    out.valueDBFuntionInfo = cloneDeep(mapping.valueDBFuntionInfo);
  }
  if (
    isPlainObject(mapping.orderBy)
    && (mapping.orderBy.display !== "asc" || mapping.orderBy.value !== "none")
  ) {
    out.orderBy = cloneDeep(mapping.orderBy);
  }
  if (
    isPlainObject(mapping.displayColumn)
    && mapping.displayColumn.fullyQualifiedColumn
    && mapping.displayColumn.fullyQualifiedColumn !== filter.column
  ) {
    out.displayColumn = cloneDeep(mapping.displayColumn);
  }
  if (
    isPlainObject(mapping.valueColumn)
    && mapping.valueColumn.fullyQualifiedColumn
    && mapping.valueColumn.fullyQualifiedColumn !== filter.column
  ) {
    out.valueColumn = cloneDeep(mapping.valueColumn);
  }
  if (
    typeof mapping.displayDBfunctionsDefinition === "string"
    && mapping.displayDBfunctionsDefinition.trim()
    && mapping.displayDBfunctionsDefinition !== filter.functionsDefinition
  ) {
    out.displayDBfunctionsDefinition = mapping.displayDBfunctionsDefinition;
  }
  if (
    typeof mapping.valueDBfunctionsDefinition === "string"
    && mapping.valueDBfunctionsDefinition.trim()
    && mapping.valueDBfunctionsDefinition !== filter.functionsDefinition
  ) {
    out.valueDBfunctionsDefinition = mapping.valueDBfunctionsDefinition;
  }
  if (
    isPlainObject(mapping.DisplayDBFunction)
    && Object.keys(mapping.DisplayDBFunction).length
    && !isEqual(mapping.DisplayDBFunction, filter.databaseFunction)
  ) {
    out.DisplayDBFunction = cloneDeep(mapping.DisplayDBFunction);
  }
  if (
    isPlainObject(mapping.valueDBFunction)
    && Object.keys(mapping.valueDBFunction).length
    && !isEqual(mapping.valueDBFunction, filter.databaseFunction)
  ) {
    out.valueDBFunction = cloneDeep(mapping.valueDBFunction);
  }
  return Object.keys(out).length ? out : null;
};

const serializeFilterToV2 = (filter = {}, allFilters = [], metadata = {}) => {
  const alias = String(
    filter.alias || filter.label || filter.metaDataAlias || "",
  ).trim();
  const values =
    filter.isRelative && Array.isArray(filter.relativeValues)
      ? [...filter.relativeValues]
      : Array.isArray(filter.values)
        ? [...filter.values]
        : Array.isArray(filter.value)
          ? [...filter.value]
          : filter.value !== undefined && filter.value !== null && filter.value !== ""
            ? [filter.value]
            : [];

  const isCustom = Boolean(filter.custom);
  const { matched: matchedMeta, refName: fieldRef } = !isCustom
    ? getMetadataColumnRefInfo(
        {
          columnID: filter.columnID || filter.columnId || "",
          column: filter.column || "",
          alias: filter.metaDataAlias || alias,
          databaseName: filter.columnDatabase || "",
        },
        metadata,
      )
    : { matched: null, refName: "" };
  const shortColName = getShortColumnName(fieldRef);

  const entry = {};
  if (isCustom) {
    entry.name = alias || "Custom Filter";
    entry.expression = filter.column || "";
  } else {
    entry.field = fieldRef || alias;
    if (alias && alias !== fieldRef && alias !== shortColName) {
      entry.as = alias;
    }
  }

  entry.operator = toModelOperator(filter.condition || "IS_ONE_OF");
  if (values.length) {
    entry.values = values;
  }

  if (filter.customCondition) entry.customCondition = filter.customCondition;
  if (filter.isRelative) entry.relative = true;
  if (filter.datePart && filter.datePart !== "individual") {
    entry.datePart = filter.datePart;
  }
  if (filter.functionsDefinition) {
    entry.function = filter.functionsDefinition;
  }
  if (Array.isArray(filter.aggregate) && filter.aggregate.length) {
    entry.aggregation = toModelAggregation(filter.aggregate);
  }
  if (Array.isArray(filter.groupBy) && filter.groupBy.length) {
    entry.groupBy = true;
  }
  if (filter.isCustomValue === true) entry.customValue = true;
  if (filter.encloseInQuotes === false) entry.encloseInQuotes = false;
  if (filter.exclude === true) entry.exclude = true;
  if (filter.ignore === true) entry.ignore = true;
  if (filter.hideInViewMode === true) entry.hideInViewMode = true;
  if (filter.filterType !== undefined && filter.filterType !== "") {
    entry.filterType = filter.filterType;
  }
  if (
    typeof filter.valuesMode === "string"
    && filter.valuesMode
    && filter.valuesMode !== "custom"
  ) {
    entry.valuesMode = filter.valuesMode;
  }
  if (typeof filter.format === "string" && filter.format.trim()) {
    const defaultFmt =
      filter.dataType === "date"
        ? "YYYY-MM-DD"
        : filter.dataType === "time"
          ? "HH:mm:ss"
          : "YYYY-MM-DD HH:mm:ss";
    if (filter.format !== defaultFmt) {
      entry.format = filter.format;
    }
  }
  if (isPlainObject(filter.cascade) && filter.cascade.isEnabled === true) {
    entry.cascade = (Array.isArray(filter.cascade.filters) ? filter.cascade.filters : []).map(
      (cf) => {
        const target = allFilters.find((f) => f?.uid && f.uid === cf?.uid);
        const targetLabel = target
          ? String(target.alias || target.label || target.metaDataAlias || target.column || "").trim()
          : cf?.uid || "";
        return {
          filter: targetLabel,
          operator: cf?.condition || "AND",
        };
      },
    );
  }

  // Sparse internal filter preservation (omit anything derivable from metadata)
  const resolvedFilterColId = String(
    matchedMeta?.column?.id || matchedMeta?.column?.columnId || "",
  ).trim();
  const filterColId = String(filter.columnID || filter.columnId || "").trim();
  const resolvedMetaType = matchedMeta?.column?.type
    ? normalizeMetadataType(matchedMeta.column.type)
    : null;
  const matchedColDb =
    matchedMeta?.table?.databaseName
    || matchedMeta?.table?.dataSourceName
    || metadata?.name
    || "";

  const fMeta = {};
  if (filterColId && filterColId !== resolvedFilterColId) fMeta.columnID = filterColId;
  if (filter.dataType && filter.dataType !== (resolvedMetaType?.dataType || "text")) {
    fMeta.dataType = filter.dataType;
  }
  if (filter.backendDataType && filter.backendDataType !== (resolvedMetaType?.backendDataType || "")) {
    fMeta.backendDataType = filter.backendDataType;
  }
  if (filter.columnDatabase && filter.columnDatabase !== matchedColDb) {
    fMeta.columnDatabase = filter.columnDatabase;
  }
  if (
    filter.metaDataAlias
    && filter.metaDataAlias !== alias
    && filter.metaDataAlias !== (matchedMeta?.column?.alias || "")
  ) {
    fMeta.metaDataAlias = filter.metaDataAlias;
  }
  if (filter.label && filter.label !== alias) fMeta.label = filter.label;
  if (isPlainObject(filter.databaseFunction) && Object.keys(filter.databaseFunction).length) {
    fMeta.dbFunc = {
      def: String(filter.functionsDefinition || "").trim(),
      ast: cloneDeep(filter.databaseFunction),
    };
  }
  const customMapping = extractCustomFilterMapping(filter);
  if (customMapping) fMeta.mapping = customMapping;
  if (isCustomizedAnchor(filter.anchor)) fMeta.anchor = cloneDeep(filter.anchor);
  if (filter.isRelative && Array.isArray(filter.relativeValues) && filter.relativeValues.length) {
    fMeta.relativeValues = [...filter.relativeValues];
    if (Array.isArray(filter.values) && filter.values.length) {
      fMeta.concreteValues = [...filter.values];
    }
  }
  if (filter.dateValuesType) fMeta.dateValuesType = filter.dateValuesType;
  if (Array.isArray(filter.customDisplayDateFormats) && filter.customDisplayDateFormats.length) {
    fMeta.customDisplayDateFormats = cloneDeep(filter.customDisplayDateFormats);
  }
  [
    "rangeValuesType",
    "dateTimeToggle",
    "rangeSelectionToggole",
    "maxInput",
    "minInput",
    "valuesRange",
    "orderBy",
    "mode",
    "drillDownId",
    "drillownFilter",
    "drillDownFilterValues",
    "filterLabel",
    "displayAggregateForAdvanceFilters",
    "valueAggregateForAdvanceFilters",
    "interactiveMode",
  ].forEach((k) => {
    const v = filter[k];
    if (k === "rangeSelectionToggole") {
      if (v === false) fMeta[k] = false;
      return;
    }
    if (k === "mode" && v === "auto") return;
    if (k === "valuesRange" && isPlainObject(v) && !Object.keys(v).length) return;
    if (
      (k === "displayAggregateForAdvanceFilters" || k === "valueAggregateForAdvanceFilters")
      && isEqual(v, filter.aggregate)
    ) {
      return;
    }
    if (v !== undefined && v !== null && v !== "" && v !== false) {
      fMeta[k] = cloneDeep(v);
    }
  });
  const extraKeys = collectExtraObjectKeys(filter, KNOWN_FILTER_KEYS);
  if (extraKeys) fMeta.extra = extraKeys;

  return { item: entry, meta: Object.keys(fMeta).length ? fMeta : undefined };
};

const serializeDrillFilterToV2 = (
  param,
  { slotByFieldId, recordPropSlot, slotKey, metadata = {} } = {},
) => {
  if (!isPlainObject(param)) return cloneDeep(param);
  const { mappedColumnId, saveData: _ignoredSaveData, ...rest } = param;
  const out = {};

  const isFullFilter = Boolean(
    param.column
    || param.field
    || param.label
    || isPlainObject(param.mapping)
    || isPlainObject(param.cascade)
    || param.valuesMode
    || param.condition,
  );

  if (!isFullFilter) {
    Object.entries(rest).forEach(([k, v]) => {
      if (v !== undefined) out[k] = cloneDeep(v);
    });
    if (mappedColumnId && slotByFieldId?.has(mappedColumnId)) {
      const found = slotByFieldId.get(mappedColumnId);
      if (typeof recordPropSlot === "function" && slotKey) {
        recordPropSlot(slotKey, found);
      }
      out.mappedFieldAlias = getFieldAlias(found.field);
    } else if (mappedColumnId) {
      out.mappedColumnId = mappedColumnId;
    }
    return out;
  }

  const colRef = String(param.column || param.field || "").trim();
  const shortColName = getShortColumnName(colRef);
  const matchedMeta = colRef
    ? findModelColumnInMetadata(metadata, {
        columnID: param.columnID || param.columnId || "",
        column: colRef,
        alias: param.metaDataAlias || param.alias || param.label || "",
        databaseName: param.columnDatabase || "",
      })
    : null;
  const resolvedMetaColId = String(
    matchedMeta?.column?.id || matchedMeta?.column?.columnId || "",
  ).trim();
  const resolvedMetaType = matchedMeta?.column?.type
    ? normalizeMetadataType(matchedMeta.column.type)
    : null;
  const matchedColDb =
    matchedMeta?.table?.databaseName
    || matchedMeta?.table?.dataSourceName
    || metadata?.name
    || "";
  const hasAgg = Array.isArray(param.aggregate) && param.aggregate.length > 0;
  const customMapping = extractCustomFilterMapping(param);

  Object.entries(rest).forEach(([k, v]) => {
    if (v === undefined) return;
    if (k === "configId" || k === "dataId" || k === "uid") return;
    if (k === "active" && v === false) return;
    if (k === "loading" && v === false) return;
    if (k === "search" && v === "") return;
    if (k === "valuesList" && Array.isArray(v) && v.length === 0) return;
    if (k === "valuesRange" && isPlainObject(v) && Object.keys(v).length === 0) return;
    if (
      ["rangeValuesType", "maxInput", "minInput", "orderBy", "drillDownId"].includes(k)
      && v === ""
    ) {
      return;
    }
    if (k === "dateTimeToggle" && v === false) return;
    if (k === "rangeSelectionToggole" && v === true) return;
    if (k === "mode" && v === "auto") return;
    if (k === "valuesMode" && v === "custom") return;
    if (k === "condition" && v === "IS_ONE_OF") return;
    if (k === "values" && Array.isArray(v) && v.length === 0) return;
    if (k === "aggregate" && Array.isArray(v) && v.length === 0) return;
    if (k === "groupBy") {
      if (!hasAgg && !param.custom && isEqual(v, ["db.generic.groupBy.group"])) return;
      if (hasAgg && Array.isArray(v) && v.length === 0) return;
    }
    if (k === "label" && v === shortColName) return;
    if (k === "alias" && v === (param.label || shortColName)) return;
    if ((k === "columnID" || k === "columnId") && matchedMeta && String(v).trim() === resolvedMetaColId) {
      return;
    }
    if (k === "dataType" && matchedMeta && v === (resolvedMetaType?.dataType || "text")) return;
    if (k === "backendDataType" && matchedMeta && v === (resolvedMetaType?.backendDataType || "")) {
      return;
    }
    if (k === "columnDatabase" && matchedMeta && v === matchedColDb) return;
    if (k === "cascade") {
      if (!isPlainObject(v) || (v.isEnabled !== true && !(Array.isArray(v.filters) && v.filters.length))) {
        return;
      }
      out.cascade = cloneDeep(v);
      return;
    }
    if (k === "mapping") {
      if (customMapping) out.mapping = customMapping;
      return;
    }
    out[k] = cloneDeep(v);
  });

  if (mappedColumnId && slotByFieldId?.has(mappedColumnId)) {
    const found = slotByFieldId.get(mappedColumnId);
    if (typeof recordPropSlot === "function" && slotKey) {
      recordPropSlot(slotKey, found);
    }
    out.mappedFieldAlias = getFieldAlias(found.field);
  } else if (mappedColumnId) {
    out.mappedColumnId = mappedColumnId;
  }

  return out;
};

// ============================================================================
// Build Clean v2 User-Facing Report Model from Report Spec
// ============================================================================

const buildLogicalSlotMaps = (fields = []) => {
  const slotByFieldId = new Map();
  const slotCounters = {
    col: 0,
    row: 0,
    measure: 0,
    trend: 0,
    drillthrough: 0,
    mark: {},
  };
  const slotList = [];

  (Array.isArray(fields) ? fields : []).forEach((field) => {
    if (!field) return;
    let slotKey = "";
    if (field.addedAs === "column") {
      slotKey = `col:${slotCounters.col}`;
      slotCounters.col += 1;
    } else if (field.addedAs === "row") {
      slotKey = `row:${slotCounters.row}`;
      slotCounters.row += 1;
    } else if (field.addedAs === "measure_field") {
      slotKey = `measure:${slotCounters.measure}`;
      slotCounters.measure += 1;
    } else if (MARK_ENCODING_TYPES.includes(field.addedAs)) {
      const mType = field.addedAs;
      slotCounters.mark[mType] = slotCounters.mark[mType] || 0;
      slotKey = `mark:${mType}:${slotCounters.mark[mType]}`;
      slotCounters.mark[mType] += 1;
    } else if (field.addedAs === "trend_field") {
      slotKey = `trend:${slotCounters.trend}`;
      slotCounters.trend += 1;
    } else if (field.addedAs === "drillthrough_field") {
      slotKey = `drillthrough:${slotCounters.drillthrough}`;
      slotCounters.drillthrough += 1;
    } else {
      slotKey = `other:${slotList.length}`;
    }
    slotList.push({ field, slotKey });
    if (field.id) {
      slotByFieldId.set(field.id, { field, slotKey });
    }
  });

  return { slotByFieldId, slotList };
};

const isCanonicalFieldOrder = (slotList = []) => {
  const rank = ({ field, slotKey }) => {
    if (slotKey.startsWith("col:")) return field?.hiddenIncludeInResultSet ? 2 : 0;
    if (slotKey.startsWith("row:")) return field?.hiddenIncludeInResultSet ? 3 : 1;
    if (slotKey.startsWith("measure:")) return 4;
    if (slotKey.startsWith("mark:")) return 5;
    if (slotKey.startsWith("trend:")) return 6;
    if (slotKey.startsWith("drillthrough:")) return 7;
    return 8;
  };
  let prev = -1;
  for (const item of slotList) {
    const r = rank(item);
    if (r < prev) return false;
    prev = r;
  }
  return true;
};

const serializeTitleBlock = (titleObj = {}, defaultProps = {}) => {
  if (!isPlainObject(titleObj)) return undefined;
  const diff = diffAgainstDefaults(titleObj, defaultProps);
  if (!diff) return undefined;
  if (
    diff.show === true
    && typeof diff.value === "string"
    && diff.value.trim()
    && Object.keys(diff).length === 2
  ) {
    return diff.value.trim();
  }
  return diff;
};

const isSqlSelectedField = (f = {}) =>
  Boolean(
    ["column", "row", "measure_field", "trend_field", ...MARK_ENCODING_TYPES].includes(f?.addedAs)
    && (!f.hidden || Boolean(f.hiddenIncludeInResultSet))
    && !isFrontendCustomField(f),
  );

const applyExplicitGroupByToSerializedItem = (serialized, field, anySelectedAggregate) => {
  if (!field || isFrontendCustomField(field)) return;
  const hasAgg = Array.isArray(field.aggregate) && field.aggregate.length > 0;
  const hasGroupBy = Array.isArray(field.groupBy) && field.groupBy.length > 0;
  const isSqlVisible = !field.hidden || Boolean(field.hiddenIncludeInResultSet);
  if (hasAgg && hasGroupBy) {
    serialized.item = typeof serialized.item === "string"
      ? { field: serialized.item, groupBy: true }
      : { ...serialized.item, groupBy: true };
  } else if (!hasAgg && !hasGroupBy && anySelectedAggregate && isSqlVisible) {
    // Explicit opt-out of auto-groupBy
    serialized.item = typeof serialized.item === "string"
      ? { field: serialized.item, groupBy: false }
      : { ...serialized.item, groupBy: false };
  } else if (!hasAgg && hasGroupBy && (!anySelectedAggregate || !isSqlVisible)) {
    // Explicit groupBy even without any aggregated measures (or on hidden field)
    serialized.item = typeof serialized.item === "string"
      ? { field: serialized.item, groupBy: true }
      : { ...serialized.item, groupBy: true };
  }
};

export const buildReportModelFromReport = (activeReport = {}, baseModel = null) => {
  const report = isPlainObject(activeReport) ? activeReport : {};
  const metadata = isPlainObject(report.metadata) ? report.metadata : {};
  const fields = Array.isArray(report.fields) ? report.fields.filter(Boolean) : [];
  const filters = Array.isArray(report.filters) ? report.filters.filter(Boolean) : [];
  const marksList = Array.isArray(report.marksList) ? report.marksList.filter(Boolean) : [];
  const scripts = Array.isArray(report.scripts) ? report.scripts.filter(Boolean) : [];
  const props = isPlainObject(report.properties) ? report.properties : {};
  const options = isPlainObject(report.options) ? report.options : {};

  const preserve = {};
  const { slotByFieldId, slotList } = buildLogicalSlotMaps(fields);
  const fieldMeta = {};
  const aliasCounts = new Map();
  const shelfAliases = new Set();
  fields.forEach((f) => {
    const a = getFieldAlias(f);
    if (a) {
      aliasCounts.set(a, (aliasCounts.get(a) || 0) + 1);
      if (["column", "row", "measure_field"].includes(f.addedAs)) {
        shelfAliases.add(a);
      }
    }
  });
  const propSlots = {};
  const recordPropSlot = (propKey, found) => {
    if (!found) return;
    const a = getFieldAlias(found.field);
    if ((aliasCounts.get(a) || 0) > 1) {
      propSlots[propKey] = found.slotKey;
    }
  };

  if (slotList.length && !isCanonicalFieldOrder(slotList)) {
    preserve.fieldOrder = slotList.map((s) => s.slotKey);
  }

  const anySelectedAggregate = fields.some(
    (f) =>
      isSqlSelectedField(f)
      && Array.isArray(f.aggregate)
      && f.aggregate.length > 0,
  );

  const columnsOut = [];
  const rowsOut = [];
  const measureItemsOut = [];
  const trendFieldsOut = [];
  const drillthroughFieldsOut = [];

  slotList.forEach(({ field, slotKey }) => {
    const serialized = serializeFieldToV2(field, metadata);

    // Emit explicit groupBy on object entries when it's non-implied
    if (["column", "row", "measure_field", "trend_field"].includes(field.addedAs)) {
      applyExplicitGroupByToSerializedItem(serialized, field, anySelectedAggregate);
    }

    if (serialized.meta) {
      fieldMeta[slotKey] = serialized.meta;
    }

    if (field.addedAs === "column") {
      columnsOut.push(serialized.item);
    } else if (field.addedAs === "row") {
      rowsOut.push(serialized.item);
    } else if (field.addedAs === "measure_field") {
      measureItemsOut.push(serialized.item);
    } else if (field.addedAs === "trend_field") {
      trendFieldsOut.push({ slotKey, item: serialized.item });
    } else if (field.addedAs === "drillthrough_field") {
      drillthroughFieldsOut.push({ slotKey, item: serialized.item });
    }
  });

  if (trendFieldsOut.length) preserve.trendFields = trendFieldsOut;
  if (drillthroughFieldsOut.length) preserve.drillthroughFields = drillthroughFieldsOut;

  // Data block
  const location = getMetadataLocation(metadata);
  const metadataFileName = getMetadataFileName(metadata);
  const isCube = Boolean(report.isCube && isPlainObject(report.cube));
  const dataBlock = {};
  if (isCube) {
    if (report.cube.fileName) dataBlock.source = report.cube.fileName;
    if (report.cube.location) dataBlock.location = report.cube.location;
    dataBlock.type = "cube";
    const extraCube = {};
    Object.entries(report.cube).forEach(([k, v]) => {
      if (!["fileName", "location"].includes(k) && v !== undefined) {
        extraCube[k] = cloneDeep(v);
      }
    });
    if (Object.keys(extraCube).length) preserve.cubeExtras = extraCube;
  } else {
    if (metadataFileName) dataBlock.source = metadataFileName;
    if (location) dataBlock.location = location;
  }

  if (options.sample === "full") {
    dataBlock.limit = "full";
    if (options.limitBy !== undefined && options.limitBy !== 1000) {
      preserve.fullSampleLimitBy = options.limitBy;
    }
  } else if (options.limitBy !== undefined && options.limitBy !== 1000) {
    dataBlock.limit = options.limitBy;
  }

  const extraOptions = {};
  Object.entries(options).forEach(([k, v]) => {
    if (k === "limitBy" || k === "sample") return;
    if (k === "prependTableNameToAlias" && v === false) return;
    if (v !== undefined && v !== null && v !== "" && v !== false) {
      extraOptions[k] = cloneDeep(v);
    }
  });
  if (Object.keys(extraOptions).length) {
    dataBlock.options = extraOptions;
  }

  // Filters
  const filtersOut = [];
  const filterMeta = {};
  filters.forEach((flt, idx) => {
    const serialized = serializeFilterToV2(flt, filters, metadata);
    filtersOut.push(serialized.item);
    if (serialized.meta) {
      filterMeta[idx] = serialized.meta;
    }
  });
  if (Object.keys(filterMeta).length) {
    preserve.filterMeta = filterMeta;
  }

  const filterExpression = extractFilterExpressionFromScripts(scripts);

  // Visualization block
  const allMark = marksList.find((m) => m?.value === "_all_") || null;
  const dualAxis = Boolean(report.combine);
  const selectedType = typeof report.selectedType === "string" ? report.selectedType : "";
  const allSubViz = allMark?.subVizType || "";

  const vizBlock = {};
  const typeInfo = specTypeToV2(selectedType, allSubViz, props.card);
  if (typeInfo.type) vizBlock.type = typeInfo.type;
  if (typeInfo.subType) vizBlock.subType = typeInfo.subType;
  if (dualAxis) vizBlock.dualAxis = true;

  const titleVal = serializeTitleBlock(props.title, DEFAULT_REPORT_PROPERTIES.title);
  if (titleVal !== undefined) vizBlock.title = titleVal;
  const subTitleVal = serializeTitleBlock(props.subTitle, DEFAULT_REPORT_PROPERTIES.subTitle);
  if (subTitleVal !== undefined) vizBlock.subtitle = subTitleVal;

  const dedicatedMarkSlots = [];
  const serializeEncodingBucket = (markEntry) => {
    if (!isPlainObject(markEntry)) return undefined;
    const encodings = {};
    MARK_ENCODING_TYPES.forEach((markType) => {
      const bucket = markEntry[markType];
      if (!isPlainObject(bucket)) return;
      const entries = Array.isArray(bucket.fields) ? bucket.fields : [];
      if (!entries.length) return;
      const outEntries = [];
      entries.forEach((entry) => {
        const fid = typeof entry === "string" ? entry : entry?.id;
        if (!fid) return;
        const found = slotByFieldId.get(fid);
        if (!found) return;
        const { field: mf, slotKey } = found;
        if (mf.addedAs === markType) {
          const ser = serializeFieldToV2(mf, metadata);
          applyExplicitGroupByToSerializedItem(ser, mf, anySelectedAggregate);
          if (ser.meta) fieldMeta[slotKey] = ser.meta;
          if (typeof ser.item === "string" && shelfAliases.has(ser.item.trim())) {
            dedicatedMarkSlots.push(slotKey);
          }
          outEntries.push(ser.item);
        } else {
          // Shelf field referenced by alias
          outEntries.push(getFieldAlias(mf));
        }
      });
      if (outEntries.length) {
        encodings[markType] = outEntries.length === 1 ? outEntries[0] : outEntries;
      }
    });
    return Object.keys(encodings).length ? encodings : undefined;
  };

  const allEncodings = serializeEncodingBucket(allMark);
  if (allEncodings) {
    vizBlock.encodings = allEncodings;
  }

  // Preserve extra mark metadata (e.g. non-default activeMark or extra bucket properties)
  if (report.activeMark && allMark?.id && report.activeMark !== allMark.id) {
    const activeMarkObj = marksList.find((m) => m?.id === report.activeMark);
    if (activeMarkObj?.value) {
      preserve.activeMark = activeMarkObj.value;
    }
  }
  const markExtras = {};
  marksList.forEach((m) => {
    const mKey = m.value || "_all_";
    const mExtra = {};
    Object.entries(m).forEach(([k, v]) => {
      if (["id", "value", "subVizType", "seriesColor", ...MARK_ENCODING_TYPES].includes(k)) {
        return;
      }
      if (v !== undefined) mExtra[k] = cloneDeep(v);
    });
    MARK_ENCODING_TYPES.forEach((mt) => {
      const bucket = m?.[mt];
      if (!isPlainObject(bucket)) return;
      Object.entries(bucket).forEach(([bk, bv]) => {
        if (bk !== "fields" && bv !== undefined && bv !== "" && bv !== null) {
          mExtra[mt] = mExtra[mt] || {};
          mExtra[mt][bk] = cloneDeep(bv);
        }
      });
    });
    if (Object.keys(mExtra).length) {
      markExtras[mKey] = mExtra;
    }
  });
  if (Object.keys(markExtras).length) {
    preserve.markExtras = markExtras;
  }

  // Per-measure series overrides (dual-axis, customized per-measure mark, or non-aggregated mark)
  const measureMarks = marksList.filter((m) => m && m.value && m.value !== "_all_");
  const seriesOut = [];
  measureMarks.forEach((m) => {
    const enc = serializeEncodingBucket(m);
    const hasDistinctSubViz =
      m.subVizType
      && normalizeSubVizType(m.subVizType) !== normalizeSubVizType(allSubViz);
    const matchedField = (m.id && slotByFieldId.get(m.id)?.field)
      || fields.find((f) => ["column", "row"].includes(f.addedAs) && getFieldAlias(f) === m.value);
    const isNonAggregatedMark = !(
      matchedField
      && Array.isArray(matchedField.aggregate)
      && matchedField.aggregate.length > 0
    );
    if (dualAxis || hasDistinctSubViz || m.seriesColor || enc || isNonAggregatedMark || markExtras[m.value]) {
      const item = { field: m.value };
      if (m.subVizType) item.type = normalizeSubVizType(m.subVizType);
      if (m.seriesColor) item.color = m.seriesColor;
      if (enc) item.encodings = enc;
      seriesOut.push(item);
    }
  });
  if (seriesOut.length) {
    vizBlock.series = seriesOut;
  }
  if (dedicatedMarkSlots.length) {
    preserve.dedicatedMarkSlots = dedicatedMarkSlots;
  }

  // Diff properties against defaults
  const changedProps = diffAgainstDefaults(props, DEFAULT_REPORT_PROPERTIES) || {};
  const unknownProps = {};
  Object.keys(changedProps).forEach((k) => {
    if (!(k in DEFAULT_REPORT_PROPERTIES)) {
      unknownProps[k] = changedProps[k];
    }
  });
  if (Object.keys(unknownProps).length) {
    preserve.unknownProperties = unknownProps;
  }

  // Colors (theme + conditional + palette)
  const colorsBlock = {};
  if (changedProps.chartTheme) colorsBlock.theme = changedProps.chartTheme;
  if (changedProps.formatColor) {
    const fc = cloneDeep(changedProps.formatColor);
    if (fc.formatColorField) {
      const found = slotByFieldId.get(fc.formatColorField);
      if (found) {
        fc.field = getFieldAlias(found.field);
        recordPropSlot("formatColorField", found);
        delete fc.formatColorField;
      }
    }
    if (Array.isArray(fc.dataColors)) {
      fc.dataColors = fc.dataColors.map((entry) => {
        if (
          Array.isArray(entry)
          && entry[0] === "formatColorField"
          && typeof entry[1] === "string"
          && slotByFieldId.has(entry[1])
        ) {
          const found = slotByFieldId.get(entry[1]);
          recordPropSlot("dataColorsField", found);
          return ["formatColorField", getFieldAlias(found.field)];
        }
        return entry;
      });
    }
    const cleanedFc = pruneEmptyUnknownValues(fc) || {};
    if (
      props.formatColor?.enableSteps !== true
      && Object.keys(cleanedFc).length === 1
      && cleanedFc.steps !== undefined
    ) {
      preserve.formatColorSteps = cleanedFc.steps;
    } else if (Object.keys(cleanedFc).length) {
      colorsBlock.conditional = cleanedFc;
    }
  }
  if (isPlainObject(report.chartColorPalette)) {
    const cleanedPalette = {};
    Object.entries(report.chartColorPalette).forEach(([k, v]) => {
      if (k === "Custom Colors") {
        if (isPlainObject(v) && Object.keys(v).length > 0) {
          cleanedPalette[k] = cloneDeep(v);
        }
      } else if (v !== undefined && v !== null && v !== "" && !isEqual(v, {})) {
        cleanedPalette[k] = cloneDeep(v);
      }
    });
    if (Object.keys(cleanedPalette).length) {
      colorsBlock.palette = cleanedPalette;
    }
  }
  if (Object.keys(colorsBlock).length) {
    vizBlock.colors = colorsBlock;
  }

  // Axes
  if (changedProps.axisRange) {
    const ar = cloneDeep(changedProps.axisRange);
    if (ar.activeId) {
      const found = slotByFieldId.get(ar.activeId);
      if (found) {
        ar.activeField = getFieldAlias(found.field);
        recordPropSlot("axisRangeActive", found);
        delete ar.activeId;
      } else if (typeof ar.activeId === "string" && ar.activeId.trim()) {
        preserve.axisRangeUiState = {
          ...(isPlainObject(preserve.axisRangeUiState) ? preserve.axisRangeUiState : {}),
          rawActiveId: ar.activeId,
        };
        delete ar.activeId;
      }
    }
    if (Array.isArray(ar.fields)) {
      const axisRangeApplyOnIndices = [];
      const axisRangeStripped = {};
      const emptyAxisRangeFields = [];
      const emittedAxisFields = [];
      ar.fields.forEach((item, idx) => {
        if (!isPlainObject(item) || !item.id) {
          const cleanedItem = pruneEmptyUnknownValues(item);
          if (cleanedItem) emittedAxisFields.push(cleanedItem);
          return;
        }
        const found = slotByFieldId.get(item.id);
        if (!found) {
          const cleanedItem = pruneEmptyUnknownValues(item);
          if (cleanedItem) emittedAxisFields.push(cleanedItem);
          return;
        }
        const { id: _old, ...rest } = item;
        const fieldAlias = getFieldAlias(found.field);
        const inferredAxisDt =
          found.field?.floatingType === "continous"
            ? "numeric"
            : String(found.field?.type?.dataType || "").trim();
        let selfApplyOn = false;
        let strippedKeys = [];
        let applyOnSlotFound = null;
        if (isPlainObject(rest.data)) {
          const nextData = {};
          Object.entries(rest.data).forEach(([dk, dv]) => {
            if (dk === "applyRangeOn") {
              if (dv === item.id) {
                selfApplyOn = true;
                return;
              }
              if (slotByFieldId.has(dv)) {
                const valFound = slotByFieldId.get(dv);
                nextData.applyRangeOn = getFieldAlias(valFound.field);
                applyOnSlotFound = valFound;
                return;
              }
            }
            if (dk === "name" && dv === fieldAlias) {
              strippedKeys.push("name");
              return;
            }
            if (dk === "dataType" && inferredAxisDt && dv === inferredAxisDt) {
              strippedKeys.push("dataType");
              return;
            }
            if (dk in AXIS_RANGE_DATA_DEFAULTS && isEqual(dv, AXIS_RANGE_DATA_DEFAULTS[dk])) {
              strippedKeys.push(dk);
              return;
            }
            const prunedDv = pruneEmptyUnknownValues(dv);
            if (prunedDv !== undefined) {
              nextData[dk] = prunedDv;
            }
          });
          if (Object.keys(nextData).length) {
            rest.data = nextData;
          } else {
            delete rest.data;
          }
        }
        const cleanedRest = pruneEmptyUnknownValues(rest) || {};
        if (!Object.keys(cleanedRest).length) {
          emptyAxisRangeFields.push({
            origIdx: idx,
            slotKey: found.slotKey,
            ...(strippedKeys.length ? { strippedKeys } : {}),
            ...(selfApplyOn ? { selfApplyOn: true } : {}),
          });
          return;
        }
        const outIdx = emittedAxisFields.length;
        recordPropSlot(`axisRangeField:${outIdx}`, found);
        if (selfApplyOn) axisRangeApplyOnIndices.push(outIdx);
        if (applyOnSlotFound) recordPropSlot(`axisRangeApplyOn:${outIdx}`, applyOnSlotFound);
        if (strippedKeys.length) axisRangeStripped[outIdx] = strippedKeys;
        emittedAxisFields.push({ field: fieldAlias, ...cleanedRest });
      });
      if (emittedAxisFields.length) {
        ar.fields = emittedAxisFields;
      } else {
        delete ar.fields;
      }
      if (axisRangeApplyOnIndices.length) {
        preserve.axisRangeApplyOnIndices = axisRangeApplyOnIndices;
      }
      if (Object.keys(axisRangeStripped).length) {
        preserve.axisRangeStripped = axisRangeStripped;
      }
      if (emptyAxisRangeFields.length) {
        preserve.emptyAxisRangeFields = emptyAxisRangeFields;
      }
    }
    const axisUi = isPlainObject(preserve.axisRangeUiState) ? { ...preserve.axisRangeUiState } : {};
    if (ar.activeField !== undefined) {
      axisUi.activeField = ar.activeField;
      delete ar.activeField;
    }
    if (ar.activeDatatype !== undefined) {
      axisUi.activeDatatype = ar.activeDatatype;
      delete ar.activeDatatype;
    }
    if (Object.keys(axisUi).length) {
      preserve.axisRangeUiState = axisUi;
    }
    const cleanedAr = pruneEmptyUnknownValues(ar);
    if (cleanedAr && Object.keys(cleanedAr).length) {
      vizBlock.axes = cleanedAr;
    }
  }

  if (changedProps.labels && Object.keys(changedProps.labels).length) {
    vizBlock.labels = changedProps.labels;
  }
  if (changedProps.legend && Object.keys(changedProps.legend).length) {
    vizBlock.legend = changedProps.legend;
  }

  // Formatting
  if (changedProps.format) {
    const fmt = cloneDeep(changedProps.format);
    if (fmt.activeFieldId) {
      const found = slotByFieldId.get(fmt.activeFieldId);
      if (found) {
        fmt.activeField = getFieldAlias(found.field);
        recordPropSlot("formatActive", found);
        delete fmt.activeFieldId;
      } else if (typeof fmt.activeFieldId === "string" && fmt.activeFieldId.trim()) {
        preserve.formatUiState = {
          ...(isPlainObject(preserve.formatUiState) ? preserve.formatUiState : {}),
          rawActiveFieldId: fmt.activeFieldId,
        };
        delete fmt.activeFieldId;
      }
    }
    if (Array.isArray(fmt.formatFields)) {
      const formatValueFieldIndices = [];
      const autoFormatFields = [];
      const orphanFormatFields = [];
      const formatPresets = {};
      const emittedFormatFields = [];

      fmt.formatFields.forEach((item, origIdx) => {
        if (!isPlainObject(item)) {
          emittedFormatFields.push(item);
          return;
        }
        const found = item.id ? slotByFieldId.get(item.id) : null;
        if (!found) {
          const orphanValues = isPlainObject(item.values) ? item.values : null;
          const orphanDt = orphanValues ? inferFormatFieldDataType({}, orphanValues) : "";
          const orphanPreset = orphanValues && orphanDt
            ? detectFormatPresetMatch(orphanValues, orphanDt)
            : null;
          const diffedValues = orphanValues
            ? (orphanPreset
                ? diffFlatObjectAgainstDefaults(orphanValues, orphanPreset.preset)
                : pruneEmptyUnknownValues(orphanValues) || {})
            : undefined;
          const hasCustomizedValues = Boolean(
            diffedValues && Object.keys(diffedValues).length > 0,
          );
          const extraKeys = Object.keys(item).filter((k) => k !== "id" && k !== "values");
          if (!hasCustomizedValues && extraKeys.length === 0) {
            orphanFormatFields.push({ origIdx, item: cloneDeep(item) });
            return;
          }
          const outItem = {
            ...(item.id ? { id: item.id } : {}),
            ...cloneDeep(
              extraKeys.reduce((acc, k) => {
                acc[k] = item[k];
                return acc;
              }, {}),
            ),
            ...(hasCustomizedValues ? { values: diffedValues } : {}),
          };
          emittedFormatFields.push(outItem);
          return;
        }
        const { id: _old, ...rest } = item;
        let hadSelfValuesField = false;
        let valFoundForOtherField = null;
        let nextValues;
        if (isPlainObject(rest.values)) {
          nextValues = { ...rest.values };
          if (nextValues.field === item.id) {
            delete nextValues.field;
            hadSelfValuesField = true;
          } else if (nextValues.field !== undefined && slotByFieldId.has(nextValues.field)) {
            valFoundForOtherField = slotByFieldId.get(nextValues.field);
            nextValues.field = getFieldAlias(valFoundForOtherField.field);
          }
        }

        const dt = inferFormatFieldDataType(found.field, nextValues);
        const presetMatch = isPlainObject(nextValues) ? detectFormatPresetMatch(nextValues, dt) : null;
        const hasExtraItemKeys = Object.keys(rest).some((k) => k !== "values");

        if (
          presetMatch
          && !hasExtraItemKeys
          && !valFoundForOtherField
          && isEqual(nextValues, presetMatch.preset)
        ) {
          autoFormatFields.push({
            origIdx,
            slotKey: found.slotKey,
            dataType: dt,
            mode: presetMatch.mode,
            ...(hadSelfValuesField ? { hasField: true } : {}),
            ...(presetMatch.omittedKeys ? { omittedKeys: presetMatch.omittedKeys } : {}),
            ...(presetMatch.extraDefaults ? { extraDefaults: presetMatch.extraDefaults } : {}),
          });
          return;
        }

        const outIdx = emittedFormatFields.length;
        if (isPlainObject(rest.values)) {
          if (presetMatch) {
            rest.values = diffFlatObjectAgainstDefaults(nextValues, presetMatch.preset);
            if (!Object.keys(rest.values).length && !hasExtraItemKeys && !valFoundForOtherField) {
              autoFormatFields.push({
                origIdx,
                slotKey: found.slotKey,
                dataType: dt,
                mode: presetMatch.mode,
                ...(hadSelfValuesField ? { hasField: true } : {}),
                ...(presetMatch.omittedKeys ? { omittedKeys: presetMatch.omittedKeys } : {}),
                ...(presetMatch.extraDefaults ? { extraDefaults: presetMatch.extraDefaults } : {}),
              });
              return;
            }
            formatPresets[outIdx] = {
              dataType: dt,
              mode: presetMatch.mode,
              ...(presetMatch.omittedKeys ? { omittedKeys: presetMatch.omittedKeys } : {}),
              ...(presetMatch.extraDefaults ? { extraDefaults: presetMatch.extraDefaults } : {}),
            };
          } else {
            const cleanedValues = pruneEmptyUnknownValues(nextValues);
            if (!cleanedValues && !hasExtraItemKeys && !valFoundForOtherField) {
              autoFormatFields.push({
                origIdx,
                slotKey: found.slotKey,
                ...(hadSelfValuesField ? { hasField: true } : {}),
                rawValues: cloneDeep(nextValues),
              });
              return;
            }
            if (cleanedValues && Object.keys(cleanedValues).length) {
              rest.values = cleanedValues;
            } else {
              delete rest.values;
            }
          }
        }

        recordPropSlot(`formatField:${outIdx}`, found);
        if (hadSelfValuesField) {
          formatValueFieldIndices.push(outIdx);
        }
        if (valFoundForOtherField) {
          recordPropSlot(`formatFieldValue:${outIdx}`, valFoundForOtherField);
        }
        emittedFormatFields.push({ field: getFieldAlias(found.field), ...rest });
      });

      if (emittedFormatFields.length) {
        fmt.formatFields = emittedFormatFields;
      } else {
        delete fmt.formatFields;
      }
      if (formatValueFieldIndices.length) {
        preserve.formatValueFieldIndices = formatValueFieldIndices;
      }
      if (Object.keys(formatPresets).length) {
        preserve.formatPresets = formatPresets;
      }
      if (autoFormatFields.length) {
        preserve.autoFormatFields = autoFormatFields;
      }
      if (orphanFormatFields.length) {
        preserve.orphanFormatFields = orphanFormatFields;
      }
    }

    const uiState = isPlainObject(preserve.formatUiState) ? { ...preserve.formatUiState } : {};
    if (fmt.activeField !== undefined) {
      uiState.activeField = fmt.activeField;
      delete fmt.activeField;
    }
    if (fmt.formatDatatype !== undefined) {
      uiState.formatDatatype = fmt.formatDatatype;
      delete fmt.formatDatatype;
    }
    if (Object.keys(uiState).length) {
      preserve.formatUiState = uiState;
    }

    const cleanedFmt = pruneEmptyUnknownValues(fmt);
    if (cleanedFmt && Object.keys(cleanedFmt).length) {
      vizBlock.formatting = cleanedFmt;
    }
  }

  // Reference lines
  if (Array.isArray(report.referenceLineList)) {
    const activeRefs = report.referenceLineList
      .filter(
        (item) =>
          item
          && (item.enabled === true
            || String(item.value ?? "").trim() !== ""
            || (item.referenceType && item.referenceType !== "Line")
            || item.isStatic === false),
      )
      .map((item, idx) => {
        const { id, display, referenceType, isStatic, enabled, ...rest } = item;
        const found = id && display !== "All" ? slotByFieldId.get(id) : null;
        if (found) recordPropSlot(`refLine:${idx}`, found);
        const fieldName = display === "All"
          ? "All"
          : found
            ? getFieldAlias(found.field)
            : display || "";
        const outRef = { field: fieldName };
        if (display && display !== fieldName) outRef.display = display;
        if (referenceType && referenceType !== "Line") outRef.referenceType = referenceType;
        if (isStatic === false) outRef.isStatic = false;
        if (enabled === false) outRef.enabled = false;
        return { ...outRef, ...rest };
      });
    if (activeRefs.length) {
      vizBlock.referenceLines = activeRefs;
    }
  }

  // Chart-specific options
  const OPTION_PROP_GROUPS = [
    "bar",
    "line",
    "radial",
    "card",
    "table",
    "crosstab",
    "map",
    "progress",
    "radar",
    "shape",
    "charts",
    "relationChart",
    "canvas",
    "tooltip",
    "filter",
    "cache",
  ];
  const vizOptions = {};
  OPTION_PROP_GROUPS.forEach((group) => {
    if (changedProps[group] !== undefined) {
      if (group === "progress" && isPlainObject(changedProps[group])) {
        const prog = cloneDeep(changedProps[group]);
        if (typeof prog.target === "string" && slotByFieldId.has(prog.target)) {
          const found = slotByFieldId.get(prog.target);
          prog.target = getFieldAlias(found.field);
          preserve.progressTargetIsField = true;
          recordPropSlot("progressTarget", found);
        }
        if (Object.keys(prog).length) {
          vizOptions[group] = prog;
        }
      } else if (!isPlainObject(changedProps[group]) || Object.keys(changedProps[group]).length) {
        vizOptions[group] = changedProps[group];
      }
    }
  });
  if (Object.keys(vizOptions).length) {
    vizBlock.options = vizOptions;
  }

  // Custom chart / VF template
  if (isPlainObject(report.customChart)) {
    const cc = report.customChart;
    if (cc.selected || cc.applied || cc.drawer || String(cc.code || "").trim()) {
      vizBlock.customChart = {
        ...(cc.selected ? { selected: true } : {}),
        ...(cc.applied ? { applied: true } : {}),
        ...(cc.drawer ? { drawer: true } : {}),
        ...(String(cc.code || "").trim() ? { code: cc.code } : {}),
      };
    }
  }

  // Advanced block (styles, scripts, analytics, drill, ui)
  const advancedBlock = {};

  const css = typeof report.styles === "string" ? report.styles : "";
  const savedCss = typeof report.savedStyles === "string" ? report.savedStyles : "";
  const customCss = typeof report.customStyles === "string" ? report.customStyles : "";
  if (css.trim() || savedCss.trim() || customCss.trim()) {
    if (css && (!savedCss || savedCss === css) && !customCss) {
      advancedBlock.styles = css;
    } else {
      advancedBlock.styles = {
        ...(css ? { css } : {}),
        ...(savedCss ? { saved: savedCss } : {}),
        ...(customCss ? { custom: customCss } : {}),
      };
    }
  }
  const hasNonEmptyStyles = Boolean(css.trim() || savedCss.trim() || customCss.trim());
  if (hasNonEmptyStyles && typeof report.stylesId === "string" && report.stylesId.trim()) {
    preserve.stylesId = report.stylesId.trim();
  }

  const scriptsBlock = {};
  const customHookScripts = [];
  scripts.forEach((s) => {
    if (!s || typeof s.value !== "string" || !s.value.trim()) return;
    if (s.id === "pre-execution") scriptsBlock.preExecution = s.value;
    else if (s.id === "pre-fetch") {
      const stripped = stripStandaloneSetFilterExpression(s.value);
      if (stripped) {
        scriptsBlock.preFetch = s.value;
      }
    } else if (s.id === "post-fetch") scriptsBlock.postFetch = s.value;
    else if (s.id === "post-execution") scriptsBlock.postExecution = s.value;
    else customHookScripts.push(cloneDeep(s));
  });
  if (customHookScripts.length) scriptsBlock.custom = customHookScripts;
  if (Array.isArray(report.customScripts) && report.customScripts.filter(Boolean).length) {
    preserve.customScripts = cloneDeep(report.customScripts.filter(Boolean));
  }
  if (report.selectedScript && report.selectedScript !== DEFAULT_SCRIPTS[0].id) {
    preserve.selectedScript = report.selectedScript;
  }
  if (Object.keys(scriptsBlock).length) {
    advancedBlock.scripts = scriptsBlock;
  }

  if (Array.isArray(report.analytics)) {
    const enabledAnalytics = report.analytics.filter(
      (item) => item && (item.value === true || item.enabled === true),
    );
    if (enabledAnalytics.length) {
      const canCompact = enabledAnalytics.every((a) => a.key && a.value === true && !a.enabled);
      if (canCompact) {
        const compactAnalytics = {};
        enabledAnalytics.forEach((a) => {
          compactAnalytics[a.key] = true;
        });
        advancedBlock.analytics = compactAnalytics;
      } else {
        advancedBlock.analytics = cloneDeep(enabledAnalytics);
      }
    }
  }

  const drillBlock = {};
  DRILL_KEYS.forEach((key) => {
    const val = report[key];
    if (val === true || (Array.isArray(val) && val.length > 0) || (typeof val === "string" && val.trim())) {
      if (key === "drillThroughList" && Array.isArray(val)) {
        drillBlock[key] = val.map((item, listIdx) => {
          if (!isPlainObject(item)) return cloneDeep(item);
          const {
            saveData: _ignoredSaveData,
            drillData: _ignoredDrillData,
            drillThroughId,
            active,
            root,
            parameters,
            ...restItem
          } = item;
          const outItem = {};
          if (root === true) {
            outItem.root = true;
            if (drillThroughId && drillThroughId !== report.id) {
              outItem.drillThroughId = drillThroughId;
            }
            if (active !== undefined && active !== true) {
              outItem.active = Boolean(active);
            }
          } else {
            if (drillThroughId) outItem.drillThroughId = drillThroughId;
            if (active === true) outItem.active = true;
          }
          Object.entries(restItem).forEach(([rk, rv]) => {
            if (rv !== undefined) outItem[rk] = cloneDeep(rv);
          });
          if (Array.isArray(parameters) && parameters.length > 0) {
            outItem.parameters = parameters.map((param, paramIdx) =>
              serializeDrillFilterToV2(param, {
                slotByFieldId,
                recordPropSlot,
                slotKey: `drillParam:${listIdx}:${paramIdx}`,
                metadata,
              }),
            );
          }
          return outItem;
        });
      } else if (key === "drillDownList" && Array.isArray(val)) {
        drillBlock[key] = val.map((df) => serializeDrillFilterToV2(df, { metadata }));
      } else {
        drillBlock[key] = cloneDeep(val);
      }
    }
  });
  if (Object.keys(drillBlock).length) {
    advancedBlock.drill = drillBlock;
  }

  const uiBlock = {};
  UI_KEYS.forEach((key) => {
    if (key === "measures") return;
    const val = report[key];
    if (key === "interactiveMode" && val === true && (drillBlock.drillDown || drillBlock.drillThrough)) {
      return;
    }
    if (val !== undefined && !isEqual(val, DEFAULT_UI_VALUES[key])) {
      uiBlock[key] = cloneDeep(val);
    }
  });
  if (Object.keys(uiBlock).length) {
    advancedBlock.ui = uiBlock;
  }

  // Measures (Measure Names & Values feature)
  const hasMeasuresFeature = Boolean(
    report.measures?.enable === true
    || measureItemsOut.length > 0
    || fields.some((f) => isFrontendCustomField(f)),
  );
  if (
    isPlainObject(report.measures)
    && Array.isArray(report.measures.fields)
    && !isEqual(report.measures.fields, DEFAULT_MEASURES.fields)
  ) {
    preserve.measuresFields = cloneDeep(report.measures.fields);
  }

  // Report name
  const customReportName =
    typeof report?.reportInfo?.reportName === "string"
    && report.reportInfo.reportName.trim()
    && !/^Untitled(\s+\d+)?$/i.test(report.reportInfo.reportName.trim())
      ? report.reportInfo.reportName.trim()
      : "";

  // Misc Spec keys + Unknown top-level Spec keys
  if (report.version !== undefined) preserve.version = report.version;
  if (report.customColumnData) preserve.customColumnData = cloneDeep(report.customColumnData);
  if (
    report.appliedDbfs
    && ((Array.isArray(report.appliedDbfs) && report.appliedDbfs.length)
      || (isPlainObject(report.appliedDbfs) && Object.keys(report.appliedDbfs).length))
  ) {
    preserve.appliedDbfs = cloneDeep(report.appliedDbfs);
  }
  const unknownTopLevel = {};
  Object.entries(report).forEach(([k, v]) => {
    if (
      PROTECTED_AND_RUNTIME_KEYS.has(k)
      || HANDLED_TOP_LEVEL_SPEC_KEYS.has(k)
      || v === undefined
    ) {
      return;
    }
    unknownTopLevel[k] = cloneDeep(v);
  });
  if (Object.keys(unknownTopLevel).length) {
    preserve.unknownTopLevel = unknownTopLevel;
  }
  if (Object.keys(fieldMeta).length) {
    preserve.fieldMeta = fieldMeta;
  }
  if (Object.keys(propSlots).length) {
    preserve.propSlots = propSlots;
  }

  // Also carry forward non-v2 extra keys from baseModel (for Instant BI models if attached).
  // `interactions` is Instant BI chat state (already reflected in bands/filters), so it stays out of the Report Model.
  const baseExtra = {};
  if (isPlainObject(baseModel)) {
    Object.entries(baseModel).forEach(([k, v]) => {
      if (!["viz", "viz_model", "data_model", "report", "data", "columns", "rows", "measures", "filters", "filterExpression", "visualization", "advanced", "_preserve", "interactions"].includes(k)) {
        baseExtra[k] = cloneDeep(v);
      }
    });
  }

  const hasMeaningfulContent = Boolean(
    customReportName
    || columnsOut.length
    || rowsOut.length
    || measureItemsOut.length
    || filtersOut.length
    || filterExpression.length
    || Object.keys(vizBlock).length
    || Object.keys(advancedBlock).length
    || hasMeasuresFeature
    || dataBlock.limit === "full"
    || Object.keys(dataBlock).some((k) => !["source", "location", "type", "limit"].includes(k))
    || Object.keys(preserve).length
    || Object.keys(baseExtra).length,
  );

  if (!hasMeaningfulContent) {
    return {};
  }

  const result = {};
  if (customReportName) {
    result.report = { name: customReportName };
  }
  if (Object.keys(dataBlock).length) {
    result.data = dataBlock;
  }
  if (columnsOut.length) {
    result.columns = columnsOut;
  }
  if (rowsOut.length) {
    result.rows = rowsOut;
  }
  if (hasMeasuresFeature) {
    result.measures = {
      enabled: Boolean(report.measures?.enable ?? true),
      ...(measureItemsOut.length ? { items: measureItemsOut } : {}),
    };
  }
  if (filtersOut.length) {
    result.filters = filtersOut;
  }
  if (filterExpression.length) {
    result.filterExpression = filterExpression;
  }
  if (Object.keys(vizBlock).length) {
    result.visualization = vizBlock;
  }
  if (Object.keys(advancedBlock).length) {
    result.advanced = advancedBlock;
  }
  Object.assign(result, baseExtra);

  const encodedPreserve = encodePreservePayload(preserve);
  if (encodedPreserve) {
    result._preserve = encodedPreserve;
  }

  return stripUndefinedDeep(result) || {};
};

// ============================================================================
// Normalization: Legacy (viz_model/data_model) & Shorthand -> Canonical v2 Internal
// ============================================================================

export const isLegacyReportModel = (model = {}) =>
  isPlainObject(model) && (isPlainObject(model.viz_model) || isPlainObject(model.data_model));

const normalizeLegacyFieldFromDetailed = (detailedCol = {}, model = {}) => {
  const alias = String(detailedCol.alias || "").trim();
  const isCustom = Boolean(detailedCol.custom);
  const colObj = isPlainObject(detailedCol.column) ? detailedCol.column : {};
  const colName = typeof detailedCol.column === "string" ? detailedCol.column : colObj.name || "";
  const frontendKind =
    colName === MEASURE_NAME_COL
      ? "measureName"
      : colName === MEASURE_VALUE_COL
        ? "measureValue"
        : "";

  const aggList =
    Array.isArray(detailedCol.aggregateList) && detailedCol.aggregateList.length
      ? detailedCol.aggregateList
      : Array.isArray(detailedCol.aggregate) && detailedCol.aggregate.length
        ? detailedCol.aggregate
        : (model?.data_model?.functions?.aggregate || []).find((a) => a?.column === alias)?.aggregate
          || [];
  const isGrouped = (model?.data_model?.functions?.groupBy || []).some(
    (g) => g?.column === alias,
  );
  const geoRoles = isPlainObject(model?.viz_model?.properties?.geographicRoles)
    ? model.viz_model.properties.geographicRoles
    : {};
  const geo = detailedCol.geographicType || geoRoles[alias] || "";

  if (frontendKind) {
    return {
      name: alias || (frontendKind === "measureName" ? "Measure Name" : "Measure Value"),
      kind: frontendKind,
      ...(detailedCol.order ? { sort: detailedCol.order } : {}),
      ...(detailedCol.hiddenIncludeInResultSet || (detailedCol.hidden && detailedCol.includeInResultset)
        ? { hidden: true, includeInResult: true }
        : detailedCol.hidden
          ? { hidden: true }
          : {}),
    };
  }

  const out = isCustom
    ? {
        name: alias,
        expression: colName,
        ...(detailedCol.type?.dataType ? { dataType: detailedCol.type.dataType } : {}),
      }
    : {
        field: colName || alias,
        ...(alias && alias !== colName ? { as: alias } : {}),
      };

  if (aggList.length) out.aggregation = toModelAggregation(aggList);
  if (isGrouped) out.groupBy = true;
  if (typeof detailedCol.databaseFunction === "string" && detailedCol.databaseFunction.trim()) {
    out.function = detailedCol.databaseFunction.trim();
  } else if (isPlainObject(detailedCol.databaseFunction) && Object.keys(detailedCol.databaseFunction).length) {
    out._databaseFunctionObj = cloneDeep(detailedCol.databaseFunction);
  }
  if (detailedCol.applyBeforeAggregate) out.applyBeforeAggregate = true;
  if (detailedCol.order) out.sort = detailedCol.order;
  if (detailedCol.orderByColumn === true) out.orderByColumn = true;
  if (detailedCol.showOrderByColumn === true) out.showOrderByColumn = true;
  if (detailedCol.hiddenIncludeInResultSet || (detailedCol.hidden && detailedCol.includeInResultset)) {
    out.hidden = true;
    out.includeInResult = true;
  } else if (detailedCol.hidden) {
    out.hidden = true;
  }
  if (detailedCol.floatingType !== undefined) {
    out.floatingType = detailedCol.floatingType;
  }
  if (geo) out.geo = geo;
  if (colObj.id || colObj.columnId) out._columnID = colObj.id || colObj.columnId;
  if (detailedCol.databaseName) out._databaseName = detailedCol.databaseName;
  if (detailedCol.type?.backendDataType) out._backendDataType = detailedCol.type.backendDataType;
  return out;
};

const convertLegacyToV2 = (legacy = {}) => {
  const dataModel = isPlainObject(legacy.data_model) ? legacy.data_model : {};
  const vizModel = isPlainObject(legacy.viz_model) ? legacy.viz_model : {};
  const viz = isPlainObject(legacy.viz) ? legacy.viz : {};
  const vizData = isPlainObject(vizModel.data) ? vizModel.data : {};
  const chart = isPlainObject(vizModel.chart) ? vizModel.chart : {};

  const v2 = {
    _isLegacyInput: true,
    _legacyShelfFieldIds: isPlainObject(vizModel.marks?.shelfFieldIds)
      ? cloneDeep(vizModel.marks.shelfFieldIds)
      : undefined,
    _legacyShelfFieldEntries: Array.isArray(vizModel.marks?.shelfFieldEntries)
      ? cloneDeep(vizModel.marks.shelfFieldEntries)
      : undefined,
  };

  if (typeof legacy.reportName === "string" && legacy.reportName.trim()) {
    v2.report = { name: legacy.reportName.trim() };
  }

  const dataBlock = {};
  if (isPlainObject(dataModel.cube) && (dataModel.cube.fileName || dataModel.cube.location)) {
    dataBlock.source = dataModel.cube.fileName || "";
    dataBlock.location = dataModel.cube.location || "";
    dataBlock.type = "cube";
  } else {
    if (dataModel.metadataFileName) dataBlock.source = dataModel.metadataFileName;
    if (dataModel.location) dataBlock.location = dataModel.location;
  }
  if (dataModel.limitBy === -1 || dataModel.limitBy === "full") dataBlock.limit = "full";
  else if (dataModel.limitBy !== undefined && dataModel.limitBy !== null) {
    dataBlock.limit = dataModel.limitBy;
  }
  if (isPlainObject(dataModel.options) && Object.keys(dataModel.options).length) {
    dataBlock.options = cloneDeep(dataModel.options);
  }
  if (Object.keys(dataBlock).length) v2.data = dataBlock;

  const vizCols = Array.isArray(vizData.columns) ? vizData.columns : [];
  const vizRows = Array.isArray(vizData.rows) ? vizData.rows : [];
  const detailedCols = Array.isArray(dataModel.columns) ? dataModel.columns : [];
  const usedDetailed = new Set();
  const takeDetailed = (alias) => {
    const idx = detailedCols.findIndex(
      (c, i) => !usedDetailed.has(i) && isPlainObject(c) && c.alias === alias,
    );
    if (idx >= 0) {
      usedDetailed.add(idx);
      return detailedCols[idx];
    }
    return { alias, column: { name: alias } };
  };

  const columns = vizCols.map((alias) => normalizeLegacyFieldFromDetailed(takeDetailed(alias), legacy));
  const rows = vizRows.map((alias) => normalizeLegacyFieldFromDetailed(takeDetailed(alias), legacy));
  detailedCols.forEach((col, idx) => {
    if (usedDetailed.has(idx) || !isPlainObject(col)) return;
    usedDetailed.add(idx);
    columns.push(normalizeLegacyFieldFromDetailed(col, legacy));
  });
  if (columns.length) v2.columns = columns;
  if (rows.length) v2.rows = rows;

  if (Array.isArray(dataModel.filters) && dataModel.filters.length) {
    v2.filters = dataModel.filters.map((f) => {
      if (!isPlainObject(f)) return f;
      const colObj = isPlainObject(f.column) ? f.column : {};
      const out = {
        ...cloneDeep(f),
        field: typeof f.column === "string" ? f.column : colObj.name || f.alias || "",
        as: f.alias || "",
        operator: f.condition || "IS_ONE_OF",
        relative: Boolean(f.isRelative),
        function: typeof f.databaseFunction === "string" ? f.databaseFunction : "",
        _legacyColumnId: colObj.id || colObj.columnId || "",
        _legacyUid: f.uid || "",
        _databaseFunctionObj: isPlainObject(f.databaseFunction) ? cloneDeep(f.databaseFunction) : undefined,
      };
      return out;
    });
  }

  if (Array.isArray(dataModel.filterExpression) && dataModel.filterExpression.length) {
    v2.filterExpression = [...dataModel.filterExpression];
  }

  // Visualization
  const vizBlock = {};
  const isDualAxis = Boolean(chart.dualaxis && Array.isArray(chart.measures) && chart.measures.length);
  const specType = isDualAxis
    ? "GridChart"
    : resolveHreportSelectedType(chart.mark) || (chart.mark ? chart.mark : "");
  if (specType) {
    const mapped = specTypeToV2(specType, chart.viz || "", vizModel.properties?.card);
    if (mapped.type) vizBlock.type = mapped.type;
    if (mapped.subType) vizBlock.subType = mapped.subType;
  } else if (chart.viz) {
    vizBlock.subType = chart.viz;
  }
  if (isDualAxis) {
    vizBlock.dualAxis = true;
    vizBlock.series = chart.measures.map((m) => ({
      field: m.field,
      ...(m.viz ? { type: m.viz } : {}),
      ...(m.color ? { color: m.color } : {}),
    }));
  }

  const rawProps = isPlainObject(vizModel.properties) ? cloneDeep(vizModel.properties) : {};
  if (rawProps.title !== undefined) vizBlock.title = rawProps.title;
  if (rawProps.subTitle !== undefined) vizBlock.subtitle = rawProps.subTitle;
  if (rawProps.labels) vizBlock.labels = rawProps.labels;
  if (rawProps.legend) vizBlock.legend = rawProps.legend;
  if (rawProps.format) vizBlock.formatting = rawProps.format;
  if (rawProps.axisRange) vizBlock.axes = rawProps.axisRange;
  const colors = {};
  if (rawProps.chartTheme) colors.theme = rawProps.chartTheme;
  if (rawProps.formatColor) colors.conditional = rawProps.formatColor;
  if (isPlainObject(vizModel.chartColorPalette)) colors.palette = vizModel.chartColorPalette;
  if (Object.keys(colors).length) vizBlock.colors = colors;

  const vizOpts = {};
  [
    "bar", "line", "radial", "card", "table", "crosstab", "map",
    "progress", "radar", "shape", "charts", "relationChart",
    "canvas", "tooltip", "filter", "cache",
  ].forEach((k) => {
    if (rawProps[k] !== undefined) vizOpts[k] = rawProps[k];
  });
  if (Object.keys(vizOpts).length) vizBlock.options = vizOpts;

  if (Array.isArray(vizModel.referenceLineList)) {
    vizBlock.referenceLines = cloneDeep(vizModel.referenceLineList);
  }
  if (isPlainObject(vizModel.marks)) {
    vizBlock._legacyMarks = cloneDeep(vizModel.marks);
  }
  const customChartSource = isPlainObject(viz.customChart)
    ? viz.customChart
    : isPlainObject(vizModel.customChart)
      ? vizModel.customChart
      : null;
  const vfRaw = viz.vf_template || vizModel.vf_template || "";
  if (customChartSource || vfRaw) {
    const decoded = typeof vfRaw === "string" && vfRaw.trim() ? decodeBase64(vfRaw) : "";
    vizBlock.customChart = {
      ...(customChartSource ? cloneDeep(customChartSource) : { selected: true, drawer: false, applied: true }),
      ...(decoded ? { code: decoded } : {}),
    };
  }
  if (Object.keys(vizBlock).length) v2.visualization = vizBlock;

  // Advanced
  const adv = {};
  if (isPlainObject(vizModel.styles)) {
    adv.styles = {
      ...(vizModel.styles.styles !== undefined ? { css: vizModel.styles.styles } : {}),
      ...(vizModel.styles.savedStyles !== undefined ? { saved: vizModel.styles.savedStyles } : {}),
      ...(vizModel.styles.customStyles !== undefined ? { custom: vizModel.styles.customStyles } : {}),
    };
  }
  if (Array.isArray(vizModel.scripts) || isPlainObject(vizModel.scripts)) {
    adv._legacyScripts = cloneDeep(vizModel.scripts);
  }
  if (Array.isArray(vizModel.analytics)) adv.analytics = cloneDeep(vizModel.analytics);
  if (isPlainObject(vizModel.drill)) adv.drill = cloneDeep(vizModel.drill);
  if (isPlainObject(vizModel.ui)) {
    adv.ui = cloneDeep(vizModel.ui);
    if (isPlainObject(vizModel.ui.measures) && vizModel.ui.measures.enable) {
      v2.measures = { enabled: true, _legacyMeasures: cloneDeep(vizModel.ui.measures) };
    }
  }
  if (Object.keys(adv).length) v2.advanced = adv;

  return v2;
};

const normalizeIncomingModel = (parsedModel = {}) => {
  if (!isPlainObject(parsedModel)) return {};
  if (isLegacyReportModel(parsedModel)) {
    return convertLegacyToV2(parsedModel);
  }

  const normalized = cloneDeep(parsedModel);

  // Shorthand support: `dimensions` -> `columns`, array `measures` -> `rows`
  const cols = Array.isArray(normalized.columns) ? [...normalized.columns] : [];
  const rows = Array.isArray(normalized.rows) ? [...normalized.rows] : [];

  if (Array.isArray(normalized.dimensions)) {
    normalized.dimensions.forEach((d) => cols.push(d));
    delete normalized.dimensions;
  }

  if (Array.isArray(normalized.measures)) {
    // BI shorthand `measures: [{ field: travel_cost, aggregation: sum }]`
    normalized.measures.forEach((m) => rows.push(m));
    delete normalized.measures;
  }

  if (cols.length) normalized.columns = cols;
  if (rows.length) normalized.rows = rows;

  // Shorthand `filters: { field, operator, value }` -> array
  if (isPlainObject(normalized.filters)) {
    normalized.filters = [normalized.filters];
  }

  return normalized;
};

// ============================================================================
// Dependency Extraction & Metadata Validation
// ============================================================================

const normalizeMetaFileName = (name = "") => {
  const trimmed = String(name || "").trim();
  if (!trimmed) return "";
  return trimmed.endsWith(".metadata") ? trimmed : `${trimmed}.metadata`;
};

const collectEncodingFieldEntries = (viz = {}) => {
  if (!isPlainObject(viz)) return [];
  const entries = [];
  const pushBucket = (enc) => {
    if (!isPlainObject(enc)) return;
    MARK_ENCODING_TYPES.forEach((mt) => {
      const val = enc[mt];
      if (Array.isArray(val)) entries.push(...val);
      else if (val !== undefined && val !== null) entries.push(val);
    });
  };
  pushBucket(viz.encodings);
  if (Array.isArray(viz.series)) {
    viz.series.forEach((s) => {
      if (isPlainObject(s)) pushBucket(s.encodings);
    });
  }
  return entries;
};

export const getModelDataSourceRef = (parsedModel = {}) => {
  const norm = normalizeIncomingModel(parsedModel);
  const data = isPlainObject(norm.data) ? norm.data : {};
  const rawSource = String(data.source || "").trim();
  const hasLocationProp = Object.prototype.hasOwnProperty.call(data, "location");
  const location = String(data.location ?? "").trim();
  const hasExplicitLocation = Boolean(
    location || (hasLocationProp && data.location === ""),
  );
  const isCube =
    data.type === "cube"
    || rawSource.toLowerCase().endsWith(".cube");

  if (isCube) {
    const fileName = rawSource.endsWith(".cube") || !rawSource ? rawSource : `${rawSource}.cube`;
    return {
      isCube: true,
      location,
      hasExplicitLocation,
      fileName,
      metadataFileName: "",
      source: rawSource,
    };
  }

  return {
    isCube: false,
    location,
    hasExplicitLocation,
    fileName: "",
    metadataFileName: rawSource,
    source: rawSource,
  };
};

const getMetadataDifferenceFlags = (parsedModel = {}, activeReport = {}) => {
  const ref = getModelDataSourceRef(parsedModel);
  const currentMetaFile = normalizeMetaFileName(getMetadataFileName(activeReport?.metadata));
  const currentMetaName = String(activeReport?.metadata?.metadataName || "").trim();
  const currentDbName = String(activeReport?.metadata?.name || "").trim();
  const currentLocation = getMetadataLocation(activeReport?.metadata);
  const currentCubeFile = String(activeReport?.cube?.fileName || "").trim();
  const currentCubeLocation = String(activeReport?.cube?.location || "").trim();

  const refMetaFile = normalizeMetaFileName(ref.metadataFileName);
  const modelSourceBase = ref.source.replace(/\.(metadata|cube)$/i, "");
  const matchesCurrentMeta = Boolean(
    ref.source
    && !ref.isCube
    && (refMetaFile === currentMetaFile
      || modelSourceBase === currentMetaName
      || modelSourceBase === currentDbName),
  );

  const isDifferentCube = Boolean(
    ref.isCube
    && ref.fileName
    && (!activeReport?.isCube
      || (currentCubeFile && currentCubeFile !== ref.fileName)
      || (ref.hasExplicitLocation && currentCubeLocation && ref.location !== currentCubeLocation)),
  );
  const isSwitchingFromCubeToMeta = Boolean(
    !ref.isCube && activeReport?.isCube && ref.hasExplicitLocation && ref.metadataFileName,
  );
  const isDifferentLocation = Boolean(
    !ref.isCube
    && ref.hasExplicitLocation
    && currentLocation
    && ref.location !== currentLocation
    && ref.metadataFileName,
  );
  const isDifferentMetaFile = Boolean(
    !ref.isCube
    && ref.metadataFileName
    && currentMetaFile
    && !matchesCurrentMeta,
  );

  return {
    isDifferentCube,
    isDifferentMetadata: Boolean(
      isDifferentCube
      || isSwitchingFromCubeToMeta
      || isDifferentLocation
      || isDifferentMetaFile,
    ),
  };
};

const normalizeFieldInputEntry = (entry) => {
  if (typeof entry === "string") {
    return { field: entry.trim() };
  }
  return isPlainObject(entry) ? entry : null;
};

export const validateReportModelAgainstMetadata = (
  parsedModel = {},
  activeReport = {},
) => {
  const model = normalizeIncomingModel(parsedModel);
  const ref = getModelDataSourceRef(model);

  const hasConnectedMetadata = Boolean(activeReport?.metadata);
  const hasModelMetadataRef = Boolean(
    (ref.hasExplicitLocation && (ref.metadataFileName || ref.fileName)),
  );

  if (!hasConnectedMetadata && !hasModelMetadataRef) {
    return {
      shouldFetch: false,
      reason: "no-metadata",
      message: i18n.t("reportTranslation:METADATA_NOT_FOUND"),
      mismatchedFields: [],
    };
  }

  // If model names a different data source without `location` while connected metadata exists,
  // check if `data.source` matches the connected metadata name/fileName.
  if (hasConnectedMetadata && !ref.hasExplicitLocation && ref.source) {
    const currentMetaFile = getMetadataFileName(activeReport?.metadata);
    const currentMetaName = String(activeReport?.metadata?.metadataName || "").trim();
    const currentDbName = String(activeReport?.metadata?.name || "").trim();
    const currentCubeFile = String(activeReport?.cube?.fileName || "").trim();
    const sourceBase = ref.source.replace(/\.(metadata|cube)$/i, "");
    const matchesCurrent =
      ref.source === currentMetaFile
      || `${ref.source}.metadata` === currentMetaFile
      || ref.source === currentMetaName
      || sourceBase === currentMetaName
      || ref.source === currentDbName
      || (currentCubeFile && (ref.source === currentCubeFile || `${ref.source}.cube` === currentCubeFile));

    if (!matchesCurrent) {
      return {
        shouldFetch: false,
        reason: "metadata-mismatch",
        message: METADATA_MISMATCH_MESSAGE,
        mismatchedFields: [ref.source],
      };
    }
  }

  const cols = Array.isArray(model.columns) ? model.columns : [];
  const rows = Array.isArray(model.rows) ? model.rows : [];
  const measureItems = Array.isArray(model.measures?.items) ? model.measures.items : [];
  const allEntries = [...cols, ...rows, ...measureItems]
    .map(normalizeFieldInputEntry)
    .filter(Boolean);

  if (!allEntries.length) {
    return {
      shouldFetch: false,
      reason: "no-fields",
      message: i18n.t("reportTranslation:JSON_APPLIED_GENERATE_DATA"),
      mismatchedFields: [],
    };
  }

  const { isDifferentMetadata } = getMetadataDifferenceFlags(model, activeReport);

  if (
    hasConnectedMetadata
    && !isDifferentMetadata
    && metadataHasColumns(activeReport.metadata)
  ) {
    const mismatchedFields = [];
    allEntries.forEach((entry) => {
      if (entry.custom || entry.expression || entry.kind || entry.custom_frontend_field) {
        return;
      }
      const probe = {
        column: entry.field || entry.column,
        columnID: entry._columnID || entry.columnID || "",
        alias: entry.as || entry.alias || entry.field,
        databaseName: entry._databaseName || entry.databaseName || "",
      };
      const matched = findModelColumnInMetadata(activeReport.metadata, probe);
      if (!matched) {
        mismatchedFields.push(entry.as || entry.alias || entry.field || "field");
        return;
      }
      if (
        probe.databaseName
        && !fieldDatabaseMatchesMetadata(
          { databaseName: probe.databaseName },
          activeReport.metadata,
          matched,
        )
      ) {
        mismatchedFields.push(entry.as || entry.alias || entry.field || "field");
      }
    });

    if (mismatchedFields.length) {
      return {
        shouldFetch: false,
        reason: "metadata-mismatch",
        message: METADATA_MISMATCH_MESSAGE,
        mismatchedFields,
      };
    }
  }

  return {
    shouldFetch: true,
    reason: "matched",
    message: "",
    mismatchedFields: [],
  };
};

// ============================================================================
// Backward-Compatible Preservation Helpers (kept for Instant BI bridge tests)
// ============================================================================

// ============================================================================
// ID Remapping, Mark Hydration, Filter Hydration, and Spec Reconstruction
// ============================================================================

const createDefaultReferenceLine = (id = null, display = "All") => ({
  display,
  id: id || uuidv4(),
  referenceType: "Line",
  value: "",
  enabled: false,
  isStatic: true,
});

const EMPTY_MARK_BUCKETS = {
  color: { fields: [] },
  size: { fields: [] },
  label: { fields: [] },
  tooltip: { fields: [] },
  shape: { fields: [] },
  detail: { fields: [] },
};

const hydrateMarkEntry = (mark = {}, fallbackMark = null) => {
  const base = {
    ...cloneDeep(EMPTY_MARK_BUCKETS),
    ...(isPlainObject(fallbackMark) ? cloneDeep(fallbackMark) : {}),
  };
  const hydrated = { ...base, ...cloneDeep(mark) };
  MARK_ENCODING_TYPES.forEach((markType) => {
    if (!isPlainObject(hydrated[markType])) {
      hydrated[markType] = { fields: [] };
    } else if (!Array.isArray(hydrated[markType].fields)) {
      hydrated[markType] = { ...hydrated[markType], fields: [] };
    } else {
      hydrated[markType].fields = hydrated[markType].fields.map((entry) =>
        typeof entry === "string" ? { id: entry } : cloneDeep(entry),
      );
    }
  });
  return hydrated;
};

const hydrateReportProperties = (props = {}) => {
  const hydrated = cloneDeep(DEFAULT_REPORT_PROPERTIES);
  if (!isPlainObject(props)) return hydrated;
  Object.entries(props).forEach(([groupKey, groupVal]) => {
    if (groupKey === "geographicRoles") return;
    if (groupKey === "title" && typeof groupVal === "string") {
      if (groupVal.trim()) {
        hydrated.title = {
          ...hydrated.title,
          show: true,
          value: groupVal.trim(),
        };
      }
      return;
    }
    if (groupKey === "subTitle" && typeof groupVal === "string") {
      if (groupVal.trim()) {
        hydrated.subTitle = {
          ...hydrated.subTitle,
          show: true,
          value: groupVal.trim(),
        };
      }
      return;
    }
    if (isPlainObject(groupVal) && isPlainObject(hydrated[groupKey])) {
      hydrated[groupKey] = {
        ...hydrated[groupKey],
        ...cloneDeep(groupVal),
      };
    } else if (groupVal !== undefined) {
      hydrated[groupKey] = cloneDeep(groupVal);
    }
  });
  return hydrated;
};

const buildShelfFieldIdMap = (
  shelfFieldIds = {},
  rebuiltFields = [],
  shelfFieldEntries = [],
) => {
  const idMap = {};
  if (!Array.isArray(rebuiltFields)) return idMap;
  const rebuiltShelfFields = rebuiltFields.filter((f) =>
    ["column", "row"].includes(f?.addedAs),
  );
  const usedIndices = new Set();

  const findUnusedIndex = (predicate) => {
    for (let idx = 0; idx < rebuiltShelfFields.length; idx += 1) {
      if (!usedIndices.has(idx) && predicate(rebuiltShelfFields[idx])) {
        return idx;
      }
    }
    return -1;
  };

  if (Array.isArray(shelfFieldEntries) && shelfFieldEntries.length) {
    shelfFieldEntries.forEach((entry) => {
      if (!entry?.id) return;
      const alias = entry.alias || "";
      let idx = -1;
      if (entry.addedAs && entry.columnID) {
        idx = findUnusedIndex(
          (f) =>
            f?.addedAs === entry.addedAs
            && (f?.columnID === entry.columnID || f?.columnId === entry.columnID)
            && (getFieldAlias(f) === alias || f?.alias === alias || f?.label === alias),
        );
      }
      if (idx < 0 && entry.addedAs) {
        idx = findUnusedIndex(
          (f) =>
            f?.addedAs === entry.addedAs
            && (getFieldAlias(f) === alias || f?.alias === alias || f?.label === alias),
        );
      }
      if (idx < 0) {
        idx = findUnusedIndex(
          (f) => getFieldAlias(f) === alias || f?.alias === alias || f?.label === alias,
        );
      }
      if (idx >= 0 && rebuiltShelfFields[idx]?.id) {
        usedIndices.add(idx);
        idMap[entry.id] = rebuiltShelfFields[idx].id;
      }
    });
  }

  if (isPlainObject(shelfFieldIds)) {
    Object.entries(shelfFieldIds).forEach(([alias, oldId]) => {
      if (!oldId || idMap[oldId]) return;
      const idx = findUnusedIndex(
        (f) => getFieldAlias(f) === alias || f?.alias === alias || f?.label === alias,
      );
      if (idx >= 0 && rebuiltShelfFields[idx]?.id) {
        usedIndices.add(idx);
        idMap[oldId] = rebuiltShelfFields[idx].id;
      }
    });
  }
  return idMap;
};

const remapId = (id, idMap) => (id && idMap[id] ? idMap[id] : id);

const remapMarkListIds = (marksList = [], idMap = {}) =>
  marksList.map((mark) => {
    if (!isPlainObject(mark)) return mark;
    const nextMark = cloneDeep(mark);
    if (nextMark.value !== "_all_") {
      nextMark.id = remapId(nextMark.id, idMap);
    }
    MARK_ENCODING_TYPES.forEach((markType) => {
      if (Array.isArray(nextMark?.[markType]?.fields)) {
        nextMark[markType].fields = nextMark[markType].fields.map((entry) => {
          if (typeof entry === "string") {
            return { id: remapId(entry, idMap) };
          }
          if (isPlainObject(entry) && entry.id) {
            return { ...entry, id: remapId(entry.id, idMap) };
          }
          return entry;
        });
      }
    });
    return nextMark;
  });

const remapPropertiesFieldIds = (properties = {}, idMap = {}) => {
  if (!isPlainObject(properties) || !Object.keys(idMap).length) {
    return properties;
  }
  const next = cloneDeep(properties);
  if (isPlainObject(next.format)) {
    if (next.format.activeFieldId) {
      next.format.activeFieldId = remapId(next.format.activeFieldId, idMap);
    }
    if (Array.isArray(next.format.formatFields)) {
      next.format.formatFields = next.format.formatFields.map((item) =>
        isPlainObject(item) && item.id
          ? { ...item, id: remapId(item.id, idMap) }
          : item,
      );
    }
  }
  if (isPlainObject(next.axisRange)) {
    if (next.axisRange.activeId) {
      next.axisRange.activeId = remapId(next.axisRange.activeId, idMap);
    }
    if (Array.isArray(next.axisRange.fields)) {
      next.axisRange.fields = next.axisRange.fields.map((item) =>
        isPlainObject(item) && item.id
          ? { ...item, id: remapId(item.id, idMap) }
          : item,
      );
    }
  }
  if (isPlainObject(next.formatColor) && next.formatColor.formatColorField) {
    next.formatColor.formatColorField = remapId(
      next.formatColor.formatColorField,
      idMap,
    );
  }
  return next;
};

const pad2 = (n) => String(n).padStart(2, "0");

const formatNowTimestamp = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
};

const createDefaultAnchor = () => ({
  anchorDate: formatNowTimestamp(),
  isAnchor: false,
  active: 1,
  relativePart: "",
  part: "",
  value: 0,
  direction: "",
  lastInput: 3,
  nextInput: 3,
});

const createDefaultCascade = (cascadeModel = null) => {
  if (!isPlainObject(cascadeModel)) {
    return { isEnabled: false, filters: [], filtersCount: 0 };
  }
  const filters = Array.isArray(cascadeModel.filters)
    ? cloneDeep(cascadeModel.filters)
    : [];
  return {
    isEnabled: Boolean(cascadeModel.isEnabled),
    filters,
    filtersCount: cascadeModel.filtersCount ?? filters.length,
  };
};

const getDatePartFromKey = (key = "") => {
  const leaf = String(key || "").split(".").pop().toLowerCase();
  return DATE_PART_FROM_KEY[leaf] || "";
};

const resolveDatePartDbFunc = ({
  datePart,
  databaseFunctions = {},
  dateFunctions = {},
  qualifiedColumn = "",
}) => {
  if (!datePart || datePart === "individual") return null;
  const dateTimeList = Array.isArray(dateFunctions?.dateTime) ? dateFunctions.dateTime : [];
  const targetKey =
    dateTimeList.find((item) => item?.part === datePart)?.key
    || DATE_KEY_FROM_PART[datePart]
    || "";
  if (!targetKey) return null;

  let matchedFunc = null;
  if (isPlainObject(databaseFunctions)) {
    Object.values(databaseFunctions).forEach((group) => {
      if (Array.isArray(group)) {
        const found = group.find((item) => item?.key === targetKey);
        if (found) matchedFunc = cloneDeep(found);
      }
    });
  }
  if (!matchedFunc) return null;
  if (Array.isArray(matchedFunc.parameters)) {
    matchedFunc.parameters = matchedFunc.parameters.map((param) => ({
      ...param,
      value: qualifiedColumn,
    }));
  }
  return matchedFunc;
};

const createFilterMapping = ({
  filter = {},
  metaCol = null,
  aggregateList = [],
  groupByList = [],
  modelMapping = null,
}) => {
  const defaultAggregate = groupByList.length
    ? groupByList[0]
    : aggregateList.length
      ? aggregateList[0]
      : "none";
  const baseColumnObj = {
    ...(isPlainObject(metaCol) ? cloneDeep(metaCol) : {}),
    alias: filter.alias || metaCol?.alias || metaCol?.name || "",
    columnId: filter.columnID || metaCol?.id || metaCol?.columnId || "",
    defaultFunction: defaultAggregate,
    fullyQualifiedColumn: filter.column || metaCol?.fullyQualifiedColumn || "",
  };
  const dbFunc = isPlainObject(filter.databaseFunction)
    ? cloneDeep(filter.databaseFunction)
    : undefined;
  const fnDef = typeof filter.functionsDefinition === "string" ? filter.functionsDefinition : "";

  const defaultMapping = {
    isEnabled: true,
    unique: true,
    valueDBFunction: dbFunc ? cloneDeep(dbFunc) : undefined,
    DisplayDBFunction: dbFunc ? cloneDeep(dbFunc) : undefined,
    isDefaultFunction: true,
    valueDisplayMap: [],
    valueAliasName: "random",
    orderBy: { display: "asc", value: "none" },
    valueDBFuntionInfo: {},
    valueColumn: cloneDeep(baseColumnObj),
    displayColumn: cloneDeep(baseColumnObj),
    displayDBfunctionsDefinition: fnDef,
    valueDBfunctionsDefinition: fnDef,
  };

  if (!isPlainObject(modelMapping)) {
    return defaultMapping;
  }

  return {
    ...defaultMapping,
    ...cloneDeep(modelMapping),
    isEnabled: modelMapping.isEnabled !== undefined ? Boolean(modelMapping.isEnabled) : true,
    unique: modelMapping.unique !== undefined ? Boolean(modelMapping.unique) : true,
    orderBy: {
      ...defaultMapping.orderBy,
      ...(isPlainObject(modelMapping.orderBy) ? modelMapping.orderBy : {}),
    },
    valueColumn: isPlainObject(modelMapping.valueColumn)
      ? { ...defaultMapping.valueColumn, ...cloneDeep(modelMapping.valueColumn) }
      : defaultMapping.valueColumn,
    displayColumn: isPlainObject(modelMapping.displayColumn)
      ? { ...defaultMapping.displayColumn, ...cloneDeep(modelMapping.displayColumn) }
      : defaultMapping.displayColumn,
  };
};

const reconstructDrillFilterFromV2 = (
  param,
  { resolveFieldByAliasOrSlot, slotKey, metadata = {} } = {},
) => {
  if (!isPlainObject(param)) return cloneDeep(param);
  const { mappedFieldAlias, saveData: _ignoredSaveData, ...restParam } = param;
  let resolvedMappedId = restParam.mappedColumnId;
  if (mappedFieldAlias && typeof resolveFieldByAliasOrSlot === "function") {
    const matched = resolveFieldByAliasOrSlot(mappedFieldAlias, slotKey);
    if (matched?.id) resolvedMappedId = matched.id;
  }

  const hasFilterFields = Boolean(
    restParam.column
    || restParam.field
    || restParam.label
    || restParam.valuesMode
    || restParam.condition
    || isPlainObject(restParam.mapping)
    || isPlainObject(restParam.cascade),
  );

  if (!hasFilterFields) {
    const out = cloneDeep(restParam);
    if (resolvedMappedId) out.mappedColumnId = resolvedMappedId;
    return out;
  }

  const colRef = String(restParam.column || restParam.field || "").trim();
  const shortName = getShortColumnName(colRef);
  const matchedMeta = colRef
    ? findModelColumnInMetadata(metadata, {
        columnID: restParam.columnID || restParam.columnId || "",
        column: colRef,
        alias: restParam.alias || restParam.label || "",
        databaseName: restParam.columnDatabase || "",
      })
    : null;
  const resolvedMetaColId = String(
    matchedMeta?.column?.id || matchedMeta?.column?.columnId || "",
  ).trim();
  const resolvedMetaType = matchedMeta?.column?.type
    ? normalizeMetadataType(matchedMeta.column.type)
    : null;

  const aggregateList = Array.isArray(restParam.aggregate) ? cloneDeep(restParam.aggregate) : [];
  const groupByList = Array.isArray(restParam.groupBy)
    ? cloneDeep(restParam.groupBy)
    : aggregateList.length || restParam.custom
      ? []
      : ["db.generic.groupBy.group"];

  const hydratedBase = {
    ...cloneDeep(restParam),
    column: colRef,
    label: restParam.label || shortName,
    columnID: restParam.columnID ?? resolvedMetaColId,
    dataType: restParam.dataType || resolvedMetaType?.dataType || "text",
    backendDataType: restParam.backendDataType ?? (resolvedMetaType?.backendDataType || ""),
    condition: restParam.condition || "IS_ONE_OF",
    values: Array.isArray(restParam.values) ? cloneDeep(restParam.values) : [],
    valuesMode: restParam.valuesMode || "custom",
    mode: restParam.mode || "auto",
    groupBy: groupByList,
    orderBy: restParam.orderBy ?? "",
    valuesRange: isPlainObject(restParam.valuesRange) ? cloneDeep(restParam.valuesRange) : {},
    rangeValuesType: restParam.rangeValuesType ?? "",
    dateTimeToggle: Boolean(restParam.dateTimeToggle),
    rangeSelectionToggole:
      restParam.rangeSelectionToggole !== undefined
        ? Boolean(restParam.rangeSelectionToggole)
        : true,
    maxInput: restParam.maxInput ?? "",
    minInput: restParam.minInput ?? "",
    valuesList: Array.isArray(restParam.valuesList) ? cloneDeep(restParam.valuesList) : [],
    drillDownId: restParam.drillDownId ?? "",
    uid: restParam.uid || uuidv4(),
    configId: uuidv4(),
    dataId: uuidv4(),
    active: Boolean(restParam.active),
    loading: false,
    search: typeof restParam.search === "string" ? restParam.search : "",
  };
  delete hydratedBase.field;
  if (resolvedMappedId) {
    hydratedBase.mappedColumnId = resolvedMappedId;
  }

  hydratedBase.mapping = createFilterMapping({
    filter: hydratedBase,
    metaCol: matchedMeta?.column || null,
    aggregateList,
    groupByList,
    modelMapping: restParam.mapping,
  });
  hydratedBase.cascade = createDefaultCascade(restParam.cascade);
  return hydratedBase;
};

const mergeAnchorData = (base, extra) => {
  const merged = { ...(base || {}) };
  if (!isPlainObject(extra)) return merged;
  Object.keys(extra).forEach((key) => {
    if (isPlainObject(extra[key])) {
      merged[key] = { ...(isPlainObject(merged[key]) ? merged[key] : {}), ...extra[key] };
    } else {
      merged[key] = extra[key];
    }
  });
  return merged;
};

const recomputeRelativeFilterDates = (filter, tokens, relativeDateHelpers) => {
  const {
    defaultAnchor,
    getDateFromValue,
    getRelativeAnchor,
    compareObjects,
    getRelativeDateFromValue,
  } = relativeDateHelpers || {};
  if (
    typeof defaultAnchor !== "function"
    || typeof getDateFromValue !== "function"
    || typeof getRelativeAnchor !== "function"
    || typeof getRelativeDateFromValue !== "function"
  ) {
    return null;
  }
  const list = Array.isArray(tokens) ? tokens : [tokens];
  const isRange = list.length > 1;
  let anchorDateData = mergeAnchorData(defaultAnchor(), filter?.anchor);
  if (isRange && list[1] === "to_date") {
    const parts = getDateFromValue(list[0], filter, 1, true);
    if (isPlainObject(parts)) {
      anchorDateData = mergeAnchorData(anchorDateData, { ...getRelativeAnchor(parts), active: 6 });
    }
  } else if (isRange) {
    const first = getDateFromValue(list[0], filter, 1, true);
    const second = getDateFromValue(list[1], filter, 2, true);
    const anchorA = isPlainObject(first) ? getRelativeAnchor(first) : null;
    const anchorB = isPlainObject(second) ? getRelativeAnchor(second) : null;
    if (anchorA && anchorB && typeof compareObjects === "function") {
      anchorDateData = mergeAnchorData(anchorDateData, compareObjects(anchorA, anchorB));
    } else if (anchorA) {
      anchorDateData = mergeAnchorData(anchorDateData, anchorA);
    }
  } else {
    const parts = getDateFromValue(list[0], filter, 1, true);
    if (isPlainObject(parts)) {
      anchorDateData = mergeAnchorData(anchorDateData, getRelativeAnchor(parts));
    }
  }
  const concrete = getRelativeDateFromValue(list, { ...filter, anchor: anchorDateData });
  return {
    anchor: anchorDateData,
    values: Array.isArray(concrete) ? concrete : filter.values,
    relativeValues: [...list],
  };
};

// ============================================================================
// Staged Dependency Resolution (`dep`)
// ============================================================================

export const resolveReportModelDependencies = async ({
  parsedModel = {},
  activeReport = {},
  dispatch = null,
  reportId = null,
  loaders = {},
} = {}) => {
  const model = normalizeIncomingModel(parsedModel);
  const ref = getModelDataSourceRef(model);

  const readReportFromStore = () => {
    let current = null;
    if (typeof dispatch === "function") {
      try {
        dispatch((_, getState) => {
          const reports = getState?.()?.hreport?.present?.reports;
          if (Array.isArray(reports)) {
            current = reports.find((item) => item.id === (reportId || activeReport?.id)) || null;
          }
        });
      } catch {
        current = null;
      }
    }
    return current || activeReport;
  };

  let resolvedReport = activeReport;
  const hasLoadedCols = metadataHasColumns(activeReport?.metadata);
  const currentMetaFile = normalizeMetaFileName(getMetadataFileName(activeReport?.metadata));
  const currentLocation = getMetadataLocation(activeReport?.metadata);
  const currentCubeFile = String(activeReport?.cube?.fileName || "").trim();
  const currentCubeLocation = String(activeReport?.cube?.location || "").trim();

  const modelCube =
    ref.isCube && ref.hasExplicitLocation && ref.fileName
      ? {
          ...(isPlainObject(model.data?.cube) ? model.data.cube : {}),
          location: ref.location,
          fileName: ref.fileName,
          dir: ref.location,
          file: ref.fileName,
        }
      : null;

  const needsCubeLoad = Boolean(
    modelCube
    && (!hasLoadedCols
      || !activeReport?.isCube
      || (currentCubeFile && currentCubeFile !== modelCube.fileName)
      || (currentCubeLocation && modelCube.location !== currentCubeLocation)),
  );
  const normalizedRefMetaFile = normalizeMetaFileName(ref.metadataFileName);
  const needsMetaLoad = Boolean(
    !needsCubeLoad
    && !ref.isCube
    && ref.hasExplicitLocation
    && normalizedRefMetaFile
    && (!hasLoadedCols
      || activeReport?.isCube
      || (currentMetaFile && currentMetaFile !== normalizedRefMetaFile)
      || (currentLocation && currentLocation !== ref.location)),
  );

  if (needsCubeLoad) {
    const openCubeFn =
      typeof loaders.openCube === "function"
        ? loaders.openCube
        : (await import("./base")).openCube;
    if (typeof openCubeFn !== "function") {
      return {
        error: true,
        errorMessage: "Unable to load Cube loader.",
        report: activeReport,
      };
    }
    await openCubeFn(modelCube, dispatch);
    let latest = readReportFromStore();
    if (!metadataHasColumns(latest?.metadata) || latest?.cube?.fileName !== modelCube.fileName) {
      latest = await new Promise((resolve) => {
        let elapsed = 0;
        const interval = setInterval(() => {
          elapsed += 100;
          const current = readReportFromStore();
          if (
            metadataHasColumns(current?.metadata)
            && (!current?.cube?.fileName || current.cube.fileName === modelCube.fileName)
          ) {
            clearInterval(interval);
            resolve(current);
          } else if (elapsed >= 10000) {
            clearInterval(interval);
            resolve(null);
          }
        }, 100);
      });
    }
    if (!latest || !metadataHasColumns(latest?.metadata)) {
      return {
        error: true,
        errorMessage: `Failed to load Cube "${modelCube.fileName}" from "${modelCube.location}".`,
        report: activeReport,
      };
    }
    resolvedReport = {
      ...latest,
      isCube: true,
      cube: latest.cube || cloneDeep(modelCube),
      database: latest.database || latest.metadata?.name || "",
    };
  } else if (needsMetaLoad) {
    const openMetadataFn =
      typeof loaders.openMetadata === "function"
        ? loaders.openMetadata
        : (await import("./base")).openMetadata;
    if (typeof openMetadataFn !== "function") {
      return {
        error: true,
        errorMessage: "Unable to load Metadata loader.",
        report: activeReport,
      };
    }
    const metaFile = normalizedRefMetaFile;
    const res = await openMetadataFn(
      { location: ref.location, metadataFileName: metaFile },
      dispatch,
    );
    if (!res || res.error || !res.metadata) {
      return {
        error: true,
        errorMessage: `Failed to load Metadata "${metaFile}" from "${ref.location}".`,
        report: activeReport,
      };
    }
    const storeReport = readReportFromStore();
    const storeMetaFile = normalizeMetaFileName(getMetadataFileName(storeReport?.metadata));
    const storeLocation = getMetadataLocation(storeReport?.metadata);
    if (
      metadataHasColumns(storeReport?.metadata)
      && storeMetaFile === metaFile
      && (!storeLocation || storeLocation === ref.location)
    ) {
      resolvedReport = {
        ...storeReport,
        database: storeReport.database || storeReport.metadata?.name || "",
      };
    } else {
      const nextMetadata = cloneDeep(res.metadata);
      if (!nextMetadata.uid) nextMetadata.uid = uuidv4();
      if (isPlainObject(nextMetadata.tables)) {
        Object.values(nextMetadata.tables).forEach((tbl) => {
          if (isPlainObject(tbl) && !tbl.key) tbl.key = uuidv4();
        });
      }
      resolvedReport = {
        ...(storeReport || activeReport),
        metadata: nextMetadata,
        database: nextMetadata?.name || storeReport?.database || activeReport?.database || "",
        functions: res.funcs?.functions ?? storeReport?.functions ?? activeReport?.functions,
        databaseFunctions:
          res.funcs?.databaseFunctions
          ?? storeReport?.databaseFunctions
          ?? activeReport?.databaseFunctions,
        dateFunctions:
          res.dateFunctions ?? storeReport?.dateFunctions ?? activeReport?.dateFunctions,
        isCube: false,
        cube: null,
      };
    }
  } else if (!hasLoadedCols) {
    return {
      error: true,
      errorMessage: i18n.t("reportTranslation:METADATA_NOT_FOUND"),
      report: activeReport,
    };
  }

  let parseDbFunc = typeof loaders.parseDbFunc === "function" ? loaders.parseDbFunc : null;
  const allFieldEntries = [
    ...(Array.isArray(model.columns) ? model.columns : []),
    ...(Array.isArray(model.rows) ? model.rows : []),
    ...(Array.isArray(model.measures?.items) ? model.measures.items : []),
    ...collectEncodingFieldEntries(model.visualization),
  ];
  const hasDbFuncCol = allFieldEntries.some(
    (col) => isPlainObject(col) && typeof col.function === "string" && col.function.trim(),
  );
  const hasDbFuncFilter =
    Array.isArray(model.filters)
    && model.filters.some(
      (flt) => isPlainObject(flt) && typeof flt.function === "string" && flt.function.trim(),
    );
  if (!parseDbFunc && (hasDbFuncCol || hasDbFuncFilter)) {
    try {
      const mod = await import("../hi-fields-area/utils/parse-db-func");
      parseDbFunc = mod?.parseDbFuncString || null;
    } catch {
      parseDbFunc = null;
    }
  }

  let relativeDateHelpers = loaders.relativeDateHelpers || null;
  const hasUnresolvedRelativeFilter =
    Array.isArray(model.filters)
    && model.filters.some(
      (f) =>
        isPlainObject(f)
        && (f.relative || f.isRelative)
        && Array.isArray(f.values)
        && f.values.length,
    );
  if (!relativeDateHelpers && hasUnresolvedRelativeFilter) {
    try {
      relativeDateHelpers = await import("../../../utils/filter-utils");
    } catch {
      relativeDateHelpers = null;
    }
  }

  // Load geoJsonData when MapChart uses city/state/country/world geographic roles.
  const vizTypeInfo = resolveV2TypeToSpec(model.visualization?.type, model.visualization?.subType);
  if (vizTypeInfo.selectedType === "MapChart" && typeof dispatch === "function") {
    const geoRoles = isPlainObject(model.visualization?.options?.map?.geographicRoles)
      ? Object.values(model.visualization.options.map.geographicRoles)
      : [];
    const colRoles = allFieldEntries
      .map(normalizeFieldInputEntry)
      .filter(Boolean)
      .map((col) => col.geo || inferGeoRoleFromName(col.as || col.name || col.field))
      .filter(Boolean);
    const neededGeoRoles = [...new Set([...geoRoles, ...colRoles])].filter((r) =>
      ["city", "state", "country", "world"].includes(r),
    );
    if (neededGeoRoles.length) {
      let existingGeoJson = {};
      try {
        dispatch((_, getState) => {
          existingGeoJson = getState?.()?.hreport?.present?.geoJsonData || {};
        });
      } catch {
        existingGeoJson = {};
      }
      const getGeoJsonFn =
        typeof loaders.getGeoJsonData === "function"
          ? loaders.getGeoJsonData
          : (await import("./base")).getGeoJsonData;
      if (typeof getGeoJsonFn === "function") {
        const fileMap = {
          city: "world_cities.json",
          state: "world_states.json",
          country: "world_countries.json",
          world: "world_countries.json",
        };
        await Promise.all(
          neededGeoRoles.map((role) => {
            if (Array.isArray(existingGeoJson[role]) && existingGeoJson[role].length > 0) {
              return Promise.resolve();
            }
            return getGeoJsonFn({ value: fileMap[role], type: role }, dispatch).catch(() => null);
          }),
        );
      }
    }
  }

  const metadataSwitched = Boolean(needsCubeLoad || needsMetaLoad);
  return {
    error: false,
    report: resolvedReport,
    parseDbFunc,
    relativeDateHelpers,
    metadataSwitched,
    switchedFromDifferentMetadata: Boolean(metadataSwitched && hasLoadedCols),
  };
};

// ============================================================================
// Model -> Canonical Report Spec Transformation (`data` -> `viz` -> `sem`)
// ============================================================================

const resolveFieldDbFunction = ({
  expression = "",
  preservedDbFunc = null,
  databaseFunctions = {},
  fields = [],
  metadata = {},
  customParseDbFunc = null,
  switchedFromDifferentMetadata = false,
}) => {
  const expr = String(expression || "").trim();
  if (!expr) return null;

  const hasMatchingDbFuncKey = (key) => {
    if (!key || !isPlainObject(databaseFunctions) || !Object.keys(databaseFunctions).length) {
      return false;
    }
    return Object.values(databaseFunctions).some(
      (group) => Array.isArray(group) && group.some((fn) => fn?.key === key),
    );
  };

  const preservedAst = preservedDbFunc?.ast;
  const preservedDef = String(preservedDbFunc?.def || "").trim();
  const exprMatchesPreserved =
    preservedDef === expr
    || (!preservedDef && preservedAst?.value && String(preservedAst.value).trim() === expr);

  // Reuse preserved AST when expression hasn't been edited and we didn't switch from another metadata
  // (or the new metadata has the same DB function key).
  if (
    isPlainObject(preservedAst)
    && Object.keys(preservedAst).length
    && exprMatchesPreserved
    && (!switchedFromDifferentMetadata || hasMatchingDbFuncKey(preservedAst.key))
  ) {
    return cloneDeep(preservedAst);
  }

  // Prefer our built-in parenthesis/quote-safe parser when databaseFunctions are available.
  if (isPlainObject(databaseFunctions) && Object.keys(databaseFunctions).length > 0) {
    const parsed = parseDbFunctionExpression({
      expression: expr,
      databaseFunctions,
      fields,
      metadata,
    });
    if (isPlainObject(parsed) && Object.keys(parsed).length) {
      return parsed;
    }
    if (typeof customParseDbFunc === "function") {
      try {
        const res = customParseDbFunc({
          databaseFunctions,
          fields,
          editingField: { functionsDefinition: expr },
        });
        if (isPlainObject(res?.databaseFunction) && Object.keys(res.databaseFunction).length) {
          return res.databaseFunction;
        }
      } catch {
        // Leave functionsDefinition intact if parsing fails.
      }
    }
  }
  return null;
};

const buildSpecFieldFromV2 = ({
  entry,
  addedAs,
  slotKey,
  metadata = {},
  existingField = null,
  preservedMeta = {},
  isMapTarget = false,
  metadataSwitched = false,
}) => {
  const safeExisting = !metadataSwitched && isPlainObject(existingField) ? existingField : null;
  const obj = normalizeFieldInputEntry(entry) || {};
  const frontendKind = getFrontendMeasureKind(obj);

  // 1. Frontend Measure Name / Measure Value
  if (frontendKind) {
    const physicalCol =
      frontendKind === "measureName" ? MEASURE_NAME_COL : MEASURE_VALUE_COL;
    const alias = String(
      obj.name || obj.as || obj.alias || (frontendKind === "measureName" ? "Measure Name" : "Measure Value"),
    ).trim();
    const field = {
      id: safeExisting?.id || uuidv4(),
      addedAs,
      custom: true,
      custom_frontend_field: true,
      genre: "custom-formula",
      column: physicalCol,
      columnID: "",
      label: preservedMeta.label || "Custom Column",
      alias,
      autogen_alias: preservedMeta.autogen_alias || alias,
      type: { dataType: frontendKind === "measureName" ? "text" : "numeric" },
      floatingType: frontendKind === "measureName" ? "discrete" : "",
      functionsDefinition: "",
      orderByColumn: Boolean(obj.orderByColumn),
      showOrderByColumn: Boolean(obj.showOrderByColumn || preservedMeta.showOrderByColumn),
      hidden: Boolean(obj.hidden && !obj.includeInResult),
      hiddenIncludeInResultSet: Boolean(obj.hidden && obj.includeInResult),
      groupBy: [],
      aggregate: [],
      ...(preservedMeta.databaseName ? { databaseName: preservedMeta.databaseName } : {}),
      ...(isPlainObject(preservedMeta.extra) ? cloneDeep(preservedMeta.extra) : {}),
    };
    if (obj.sort) field.orderBy = [obj.sort];
    return { field, slotKey };
  }

  // 2. Custom SQL Formula Field
  const isCustomFormula = Boolean(obj.expression !== undefined || obj.custom);
  if (isCustomFormula) {
    const alias = String(obj.name || obj.as || obj.alias || "Custom Column").trim();
    const aggregateList = normalizeAggregationToSpecList(obj.aggregation);
    const hasAgg = aggregateList.length > 0;
    const dataType = String(obj.dataType || obj.type?.dataType || "").trim();
    const backendDataType =
      preservedMeta.backendDataType
      || obj._backendDataType
      || obj.type?.backendDataType
      || (dataType ? DATA_TYPE_TO_BACKEND[dataType] || "" : "");

    let floatingType = obj.floatingType;
    if (floatingType === undefined) {
      if (obj.continuous) floatingType = preservedMeta.floatingType || "";
      else if (obj.discrete) floatingType = "discrete";
      else if (hasAgg || dataType === "numeric") floatingType = preservedMeta.floatingType ?? "";
      else floatingType = "discrete";
    }

    const isHiddenInclude = Boolean(obj.hiddenIncludeInResultSet || (obj.hidden && obj.includeInResult));
    const hidden = isHiddenInclude ? false : Boolean(obj.hidden);

    const field = {
      id: safeExisting?.id || uuidv4(),
      addedAs,
      custom: true,
      genre: "custom-formula",
      column: String(obj.expression ?? obj.column ?? ""),
      columnID: preservedMeta.columnID || obj._columnID || "",
      label: preservedMeta.label || "Custom Column",
      alias,
      autogen_alias: preservedMeta.autogen_alias || alias,
      functionsDefinition: String(obj.function || "").trim(),
      applyBeforeAggregate: Boolean(obj.applyBeforeAggregate),
      hidden,
      hiddenIncludeInResultSet: isHiddenInclude,
      floatingType,
      geographicType: obj.geo || obj.geographicType || "",
      orderByColumn: Boolean(obj.orderByColumn),
      showOrderByColumn: Boolean(obj.showOrderByColumn || preservedMeta.showOrderByColumn),
      groupBy: obj.groupBy === true ? ["db.generic.groupBy.group"] : [],
      aggregate: hasAgg ? aggregateList : [],
      ...(dataType || backendDataType ? { type: { backendDataType, dataType } } : {}),
      ...(preservedMeta.databaseName || obj._databaseName
        ? { databaseName: preservedMeta.databaseName || obj._databaseName }
        : {}),
      ...(isPlainObject(preservedMeta.extra) ? cloneDeep(preservedMeta.extra) : {}),
    };
    if (obj.sort) field.orderBy = [obj.sort];
    if (obj._databaseFunctionObj && !field.functionsDefinition) {
      field.databaseFunction = cloneDeep(obj._databaseFunctionObj);
    }
    return { field, slotKey };
  }

  // 3. Standard Metadata Column
  const rawFieldName = String(obj.field || obj.column || "").trim();
  const effectivePreservedMeta = isPreservedMetaConsistentWithColumn(
    metadata,
    rawFieldName,
    preservedMeta,
  )
    ? preservedMeta
    : {};
  const probe = {
    column: rawFieldName,
    columnID: effectivePreservedMeta.columnID || obj._columnID || obj.columnID || "",
    alias: obj.as || obj.alias || rawFieldName,
    databaseName: effectivePreservedMeta.databaseName || obj._databaseName || "",
  };
  const matched = findModelColumnInMetadata(metadata, probe);
  const table = matched?.table || null;
  const metaCol = matched?.column || null;
  const columnKey = matched?.columnKey || "";

  const aggregateList = normalizeAggregationToSpecList(obj.aggregation);
  const hasAgg = aggregateList.length > 0;

  const shortFallback = getShortColumnName(rawFieldName);
  const defaultMetaAlias = String(metaCol?.alias || metaCol?.name || shortFallback || "").trim();
  let alias = String(obj.as || obj.alias || "").trim();
  if (!alias) {
    if (hasAgg) {
      const shortAgg = AGGREGATE_KEY_TO_SHORT[aggregateList[0]] || aggregateList[0].split(".").pop();
      alias = `${shortAgg}_${defaultMetaAlias || "field"}`;
    } else {
      alias = defaultMetaAlias || safeExisting?.alias || "";
    }
  }

  const physicalTableName = table?.name || table?.alias || "";
  const physicalColName = metaCol?.name || columnKey || metaCol?.alias || "";
  const qualifiedColumn = metaCol?.fullyQualifiedColumn
    ? metaCol.fullyQualifiedColumn
    : physicalTableName && physicalColName
      ? `${physicalTableName}.${physicalColName}`
      : rawFieldName || safeExisting?.column || alias;

  const columnID =
    metaCol?.id
    || metaCol?.columnId
    || effectivePreservedMeta.columnID
    || obj._columnID
    || safeExisting?.columnID
    || "";

  const isHiddenInclude = Boolean(obj.hiddenIncludeInResultSet || (obj.hidden && obj.includeInResult));
  const hidden = isHiddenInclude ? false : Boolean(obj.hidden);

  let floatingType = obj.floatingType;
  if (floatingType === undefined) {
    if (obj.continuous) floatingType = effectivePreservedMeta.floatingType || "";
    else if (obj.discrete) floatingType = "discrete";
    else floatingType = hasAgg ? (effectivePreservedMeta.floatingType ?? "") : "discrete";
  }

  const databaseName =
    table?.dataSourceName
    || table?.databaseName
    || metadata?.name
    || effectivePreservedMeta.databaseName
    || safeExisting?.databaseName
    || "";

  const resolvedType = metaCol?.type
    ? normalizeMetadataType(metaCol.type)
    : safeExisting?.type || { backendDataType: "", dataType: "" };

  const inferredGeo =
    !obj.geo && !obj.geographicType && isMapTarget
      ? inferGeoRoleFromName(alias || shortFallback)
      : "";

  const field = {
    id: safeExisting?.id || uuidv4(),
    addedAs,
    column: qualifiedColumn,
    columnID,
    label: effectivePreservedMeta.label || alias,
    alias,
    autogen_alias: effectivePreservedMeta.autogen_alias || alias,
    metaDataAlias: effectivePreservedMeta.metaDataAlias || metaCol?.alias || safeExisting?.metaDataAlias || alias,
    tableAlias: effectivePreservedMeta.tableAlias || table?.alias || table?.name || safeExisting?.tableAlias || "",
    databaseName,
    type: resolvedType,
    floatingType,
    functionsDefinition: String(obj.function || "").trim(),
    applyBeforeAggregate: Boolean(obj.applyBeforeAggregate),
    hidden,
    hiddenIncludeInResultSet: isHiddenInclude,
    geographicType: obj.geo || obj.geographicType || inferredGeo || "",
    isView: table ? table.type === "view" : Boolean(effectivePreservedMeta.isView ?? safeExisting?.isView),
    isNormalTable: table
      ? table.type === undefined
      : (effectivePreservedMeta.isNormalTable ?? safeExisting?.isNormalTable ?? true),
    orderByColumn: Boolean(obj.orderByColumn),
    showOrderByColumn: Boolean(obj.showOrderByColumn || effectivePreservedMeta.showOrderByColumn),
    groupBy: obj.groupBy === true ? ["db.generic.groupBy.group"] : [],
    aggregate: hasAgg ? aggregateList : [],
    ...(isPlainObject(effectivePreservedMeta.extra) ? cloneDeep(effectivePreservedMeta.extra) : {}),
  };

  if (table?.databaseName || effectivePreservedMeta.columnDatabase) {
    field.columnDatabase = table?.databaseName || effectivePreservedMeta.columnDatabase;
  }
  if (obj.sort) field.orderBy = [obj.sort];

  if (obj._databaseFunctionObj && !field.functionsDefinition) {
    field.databaseFunction = cloneDeep(obj._databaseFunctionObj);
  }

  return { field, slotKey };
};

const buildSpecFilterFromV2 = ({
  modelFilter,
  filterIndex,
  preservedMeta = {},
  metadata = {},
  existingFilters = [],
  usedExistingFilterIndices = new Set(),
  relativeDateHelpers = null,
  parseDbFunc = null,
  databaseFunctions = {},
  dateFunctions = {},
  fields = [],
  metadataSwitched = false,
  switchedFromDifferentMetadata = false,
}) => {
  if (!isPlainObject(modelFilter)) return null;
  const isCustom = Boolean(modelFilter.custom || modelFilter.expression !== undefined);
  const safeExistingFilters = metadataSwitched ? [] : existingFilters;

  if (isCustom) {
    const baseCustom = isPlainObject(modelFilter.customFilter)
      ? cloneDeep(modelFilter.customFilter)
      : {
          alias: String(modelFilter.name || modelFilter.as || modelFilter.alias || "").trim(),
          label: String(preservedMeta.label || modelFilter.name || modelFilter.as || modelFilter.alias || "").trim(),
          column: String(modelFilter.expression ?? modelFilter.column ?? ""),
          columnID: preservedMeta.columnID || "",
          custom: true,
        };
    const normalizedCond = normalizeFilterCondition(
      modelFilter.operator || modelFilter.condition || baseCustom.condition || "IS_ONE_OF",
    );
    const values = Array.isArray(modelFilter.values)
      ? [...modelFilter.values]
      : modelFilter.value !== undefined && modelFilter.value !== null && modelFilter.value !== ""
        ? [modelFilter.value]
        : Array.isArray(baseCustom.values)
          ? [...baseCustom.values]
          : [];
    const existingCustomIdx = safeExistingFilters.findIndex(
      (f, i) => !usedExistingFilterIndices.has(i) && f?.custom && baseCustom.alias && f?.alias === baseCustom.alias,
    );
    const existingCustom = existingCustomIdx >= 0 ? safeExistingFilters[existingCustomIdx] : null;
    if (existingCustomIdx >= 0) usedExistingFilterIndices.add(existingCustomIdx);
    const flt = {
      valuesList: [],
      valuesRange: preservedMeta.valuesRange || {},
      rangeValuesType: preservedMeta.rangeValuesType || "",
      dateTimeToggle: Boolean(preservedMeta.dateTimeToggle),
      rangeSelectionToggole: preservedMeta.rangeSelectionToggole ?? true,
      maxInput: preservedMeta.maxInput ?? "",
      minInput: preservedMeta.minInput ?? "",
      drillDownId: preservedMeta.drillDownId || "",
      orderBy: preservedMeta.orderBy || "",
      mode: preservedMeta.mode || "auto",
      valuesMode: modelFilter.valuesMode || baseCustom.valuesMode || "custom",
      dataType: preservedMeta.dataType || baseCustom.dataType || "text",
      backendDataType: preservedMeta.backendDataType || baseCustom.backendDataType || "",
      active: false,
      search: "",
      showSearch: false,
      ...baseCustom,
      uid: existingCustom?.uid || modelFilter._legacyUid || baseCustom.uid || uuidv4(),
      condition: normalizedCond,
      values,
      configId: existingCustom?.configId || baseCustom.configId || uuidv4(),
      dataId: uuidv4(),
      ignore: Boolean(modelFilter.ignore ?? baseCustom.ignore),
      hideInViewMode: Boolean(modelFilter.hideInViewMode ?? baseCustom.hideInViewMode),
      cascade: createDefaultCascade(baseCustom.cascade || modelFilter.cascade),
      mapping: createFilterMapping({
        filter: { ...baseCustom, condition: normalizedCond },
        modelMapping: preservedMeta.mapping || baseCustom.mapping || modelFilter.mapping,
      }),
      ...(isPlainObject(preservedMeta.extra) ? cloneDeep(preservedMeta.extra) : {}),
    };
    if (modelFilter.customCondition) flt.customCondition = modelFilter.customCondition;
    if (modelFilter.customValue !== undefined || modelFilter.isCustomValue !== undefined) {
      flt.isCustomValue = Boolean(modelFilter.customValue ?? modelFilter.isCustomValue);
    }
    if (modelFilter.encloseInQuotes !== undefined) {
      flt.encloseInQuotes = modelFilter.encloseInQuotes;
    }
    return flt;
  }

  const rawFilterCol = String(modelFilter.field || modelFilter.column || "").trim();
  const effectivePreservedMeta = isPreservedMetaConsistentWithColumn(
    metadata,
    rawFilterCol,
    preservedMeta,
  )
    ? preservedMeta
    : {};

  const probe = {
    column: rawFilterCol,
    columnID: effectivePreservedMeta.columnID || modelFilter._legacyColumnId || "",
    alias: modelFilter.as || modelFilter.alias || rawFilterCol,
    databaseName: effectivePreservedMeta.columnDatabase || "",
  };
  const matched = findModelColumnInMetadata(metadata, probe);
  const table = matched?.table || null;
  const metaCol = matched?.column || null;
  const columnKey = matched?.columnKey || "";

  const alias = String(
    modelFilter.as
    || modelFilter.alias
    || metaCol?.alias
    || metaCol?.name
    || (typeof probe.column === "string" ? probe.column.split(".").pop() : "")
    || "",
  ).trim();

  let existingIdx = alias
    ? safeExistingFilters.findIndex(
        (f, i) => !usedExistingFilterIndices.has(i) && !f?.custom && f?.alias === alias,
      )
    : -1;
  if (existingIdx < 0 && probe.columnID) {
    existingIdx = safeExistingFilters.findIndex(
      (f, i) => !usedExistingFilterIndices.has(i) && !f?.custom && f?.columnID === probe.columnID,
    );
  }
  const existing = existingIdx >= 0 ? safeExistingFilters[existingIdx] : null;
  if (existingIdx >= 0) usedExistingFilterIndices.add(existingIdx);

  const physicalTableName = table?.name || table?.alias || "";
  const physicalColName = metaCol?.name || columnKey || metaCol?.alias || "";
  const qualifiedColumn = metaCol?.fullyQualifiedColumn
    ? metaCol.fullyQualifiedColumn
    : physicalTableName && physicalColName
      ? `${physicalTableName}.${physicalColName}`
      : (typeof probe.column === "string" ? probe.column : "") || existing?.column || alias;

  const columnID =
    metaCol?.id
    || metaCol?.columnId
    || probe.columnID
    || existing?.columnID
    || "";

  const normalizedCondition = normalizeFilterCondition(
    modelFilter.operator || modelFilter.condition || "IS_ONE_OF",
  );
  const values = Array.isArray(modelFilter.values)
    ? [...modelFilter.values]
    : modelFilter.value !== undefined && modelFilter.value !== null && modelFilter.value !== ""
      ? [modelFilter.value]
      : [];

  const normalizedMetaType = metaCol?.type ? normalizeMetadataType(metaCol.type) : null;
  const filterAgg = normalizeAggregationToSpecList(
    modelFilter.aggregation ?? modelFilter.aggregate,
  );
  const filterGroupBy =
    modelFilter.groupBy === true
      ? ["db.generic.groupBy.group"]
      : Array.isArray(modelFilter.groupBy)
        ? [...modelFilter.groupBy]
        : undefined;

  const functionsDefinition = String(modelFilter.function || modelFilter.functionsDefinition || "").trim();
  let parsedDbFunction = null;
  if (functionsDefinition) {
    parsedDbFunction = resolveFieldDbFunction({
      expression: functionsDefinition,
      preservedDbFunc: effectivePreservedMeta.dbFunc,
      databaseFunctions,
      fields: [
        ...fields,
        {
          column: qualifiedColumn,
          alias,
          label: alias,
          databaseName: table?.dataSourceName || table?.databaseName || metadata?.name || "",
          isView: table ? table.type === "view" : false,
        },
      ],
      metadata,
      customParseDbFunc: parseDbFunc,
      switchedFromDifferentMetadata,
    });
  } else if (isPlainObject(modelFilter._databaseFunctionObj) && Object.keys(modelFilter._databaseFunctionObj).length) {
    parsedDbFunction = cloneDeep(modelFilter._databaseFunctionObj);
  } else if (
    !switchedFromDifferentMetadata
    && isPlainObject(effectivePreservedMeta.dbFunc?.ast)
    && Object.keys(effectivePreservedMeta.dbFunc.ast).length
    && (!modelFilter.datePart
      || getDatePartFromKey(effectivePreservedMeta.dbFunc.ast.key) === modelFilter.datePart
      || !getDatePartFromKey(effectivePreservedMeta.dbFunc.ast.key))
  ) {
    parsedDbFunction = cloneDeep(effectivePreservedMeta.dbFunc.ast);
  } else if (modelFilter.datePart && modelFilter.datePart !== "individual") {
    parsedDbFunction = resolveDatePartDbFunc({
      datePart: modelFilter.datePart,
      databaseFunctions,
      dateFunctions,
      qualifiedColumn,
    });
  }

  const baseDataType =
    parsedDbFunction?.returns
    || normalizedMetaType?.dataType
    || effectivePreservedMeta.dataType
    || existing?.dataType
    || "text";
  const baseBackendType =
    normalizedMetaType?.backendDataType
    || effectivePreservedMeta.backendDataType
    || existing?.backendDataType
    || "";

  const isRelative = Boolean(modelFilter.relative || modelFilter.isRelative);
  const isDateType =
    ["date", "dateTime", "time"].includes(baseDataType)
    || Boolean(modelFilter.datePart)
    || isRelative;

  const resolvedDatePart = isDateType
    ? modelFilter.datePart
      || (parsedDbFunction?.key ? getDatePartFromKey(parsedDbFunction.key) : "")
      || "individual"
    : undefined;

  const resolvedDateValuesType = isDateType
    ? effectivePreservedMeta.dateValuesType
      || modelFilter.dateValuesType
      || (isRelative
        ? "datePicker"
        : ["IS_ONE_OF", "IS_NOT_ONE_OF"].includes(normalizedCondition)
          ? "select"
          : "datePicker")
    : undefined;

  const defaultDateFormat =
    baseDataType === "date"
      ? "YYYY-MM-DD"
      : baseDataType === "time"
        ? "HH:mm:ss"
        : "YYYY-MM-DD HH:mm:ss";

  const columnDatabase =
    table?.databaseName
    || table?.dataSourceName
    || metadata?.name
    || effectivePreservedMeta.columnDatabase
    || existing?.columnDatabase
    || "";

  const nextFilter = {
    uid: existing?.uid || modelFilter._legacyUid || modelFilter.uid || uuidv4(),
    alias,
    label: effectivePreservedMeta.label || alias,
    column: qualifiedColumn,
    columnID,
    metaDataAlias: effectivePreservedMeta.metaDataAlias || metaCol?.alias || existing?.metaDataAlias || alias,
    ...(columnDatabase ? { columnDatabase } : {}),
    dataType: baseDataType,
    backendDataType: baseBackendType,
    condition: normalizedCondition,
    values,
    valuesMode: modelFilter.valuesMode || existing?.valuesMode || "custom",
    mode: effectivePreservedMeta.mode || "auto",
    orderBy: effectivePreservedMeta.orderBy || "",
    valuesRange: effectivePreservedMeta.valuesRange ? cloneDeep(effectivePreservedMeta.valuesRange) : {},
    rangeValuesType: effectivePreservedMeta.rangeValuesType || "",
    dateTimeToggle: Boolean(effectivePreservedMeta.dateTimeToggle),
    rangeSelectionToggole: effectivePreservedMeta.rangeSelectionToggole ?? true,
    maxInput: effectivePreservedMeta.maxInput ?? "",
    minInput: effectivePreservedMeta.minInput ?? "",
    valuesList: [],
    drillDownId: effectivePreservedMeta.drillDownId || "",
    configId: existing?.configId || uuidv4(),
    dataId: uuidv4(),
    active: false,
    search: "",
    showSearch: false,
    aggregate: filterAgg.length ? filterAgg : undefined,
    groupBy: filterGroupBy,
    displayAggregateForAdvanceFilters:
      effectivePreservedMeta.displayAggregateForAdvanceFilters ?? (filterAgg.length ? filterAgg : undefined),
    valueAggregateForAdvanceFilters:
      effectivePreservedMeta.valueAggregateForAdvanceFilters ?? (filterAgg.length ? filterAgg : undefined),
    ignore: Boolean(modelFilter.ignore),
    hideInViewMode: Boolean(modelFilter.hideInViewMode),
    cascade: createDefaultCascade(
      isPlainObject(modelFilter.cascade) ? modelFilter.cascade : null,
    ),
    ...(isPlainObject(effectivePreservedMeta.extra) ? cloneDeep(effectivePreservedMeta.extra) : {}),
  };

  if (functionsDefinition) nextFilter.functionsDefinition = functionsDefinition;
  if (parsedDbFunction) nextFilter.databaseFunction = parsedDbFunction;
  if (modelFilter.customCondition) nextFilter.customCondition = modelFilter.customCondition;
  if (modelFilter.customValue !== undefined || modelFilter.isCustomValue !== undefined) {
    nextFilter.isCustomValue = Boolean(modelFilter.customValue ?? modelFilter.isCustomValue);
  }
  if (modelFilter.encloseInQuotes !== undefined) {
    nextFilter.encloseInQuotes = modelFilter.encloseInQuotes;
  }
  if (modelFilter.exclude !== undefined) nextFilter.exclude = Boolean(modelFilter.exclude);
  if (modelFilter.filterType !== undefined) nextFilter.filterType = modelFilter.filterType;
  if (effectivePreservedMeta.drillownFilter !== undefined) nextFilter.drillownFilter = effectivePreservedMeta.drillownFilter;
  if (effectivePreservedMeta.drillDownFilterValues !== undefined) {
    nextFilter.drillDownFilterValues = cloneDeep(effectivePreservedMeta.drillDownFilterValues);
  }
  if (effectivePreservedMeta.filterLabel !== undefined) nextFilter.filterLabel = effectivePreservedMeta.filterLabel;
  if (effectivePreservedMeta.interactiveMode !== undefined) nextFilter.interactiveMode = effectivePreservedMeta.interactiveMode;

  if (isDateType) {
    nextFilter.datePart = resolvedDatePart;
    nextFilter.dateValuesType = resolvedDateValuesType;
    nextFilter.currentDate = existing?.currentDate || new Date().toString();
    nextFilter.format = modelFilter.format || defaultDateFormat;
    nextFilter.customDisplayDateFormats = Array.isArray(effectivePreservedMeta.customDisplayDateFormats)
      ? cloneDeep(effectivePreservedMeta.customDisplayDateFormats)
      : Array.isArray(modelFilter.customDisplayDateFormats)
        ? cloneDeep(modelFilter.customDisplayDateFormats)
        : [];
    const anchorSource = isPlainObject(effectivePreservedMeta.anchor)
      ? effectivePreservedMeta.anchor
      : isPlainObject(modelFilter.anchor)
        ? modelFilter.anchor
        : null;
    nextFilter.anchor = anchorSource
      ? mergeAnchorData(createDefaultAnchor(), anchorSource)
      : createDefaultAnchor();
  }

  if (isRelative) {
    nextFilter.isRelative = true;
    nextFilter.relativeValues = Array.isArray(modelFilter.relativeValues)
      ? [...modelFilter.relativeValues]
      : [...values];
  }

  const rawMapping = effectivePreservedMeta.mapping || modelFilter.mapping || null;
  nextFilter.mapping = createFilterMapping({
    filter: nextFilter,
    metaCol,
    aggregateList: filterAgg,
    groupByList: filterGroupBy || [],
    modelMapping: rawMapping,
  });

  // Resolve mapping DB function strings if customized
  if (
    typeof nextFilter.mapping.displayDBfunctionsDefinition === "string"
    && nextFilter.mapping.displayDBfunctionsDefinition.trim()
    && !isPlainObject(nextFilter.mapping.DisplayDBFunction)
  ) {
    const parsedDisp = resolveFieldDbFunction({
      expression: nextFilter.mapping.displayDBfunctionsDefinition,
      databaseFunctions,
      fields,
      metadata,
      customParseDbFunc: parseDbFunc,
      switchedFromDifferentMetadata,
    });
    if (parsedDisp) nextFilter.mapping.DisplayDBFunction = parsedDisp;
  }
  if (
    typeof nextFilter.mapping.valueDBfunctionsDefinition === "string"
    && nextFilter.mapping.valueDBfunctionsDefinition.trim()
    && !isPlainObject(nextFilter.mapping.valueDBFunction)
  ) {
    const parsedVal = resolveFieldDbFunction({
      expression: nextFilter.mapping.valueDBfunctionsDefinition,
      databaseFunctions,
      fields,
      metadata,
      customParseDbFunc: parseDbFunc,
      switchedFromDifferentMetadata,
    });
    if (parsedVal) nextFilter.mapping.valueDBFunction = parsedVal;
  }

  if (
    nextFilter.isRelative
    && Array.isArray(nextFilter.relativeValues)
    && nextFilter.relativeValues.length
  ) {
    const hasExplicitAnchor = isPlainObject(effectivePreservedMeta.anchor) || isPlainObject(modelFilter.anchor);
    const baselineTokens = existing?.relativeValues || effectivePreservedMeta.relativeValues;
    const tokensChanged = !isEqual(nextFilter.relativeValues, baselineTokens);
    if (relativeDateHelpers) {
      if (!hasExplicitAnchor || tokensChanged) {
        const recomputed = recomputeRelativeFilterDates(
          {
            ...nextFilter,
            anchor: hasExplicitAnchor && !tokensChanged ? nextFilter.anchor : undefined,
          },
          nextFilter.relativeValues,
          relativeDateHelpers,
        );
        if (recomputed) {
          nextFilter.anchor = recomputed.anchor;
          nextFilter.values = recomputed.values;
          nextFilter.relativeValues = recomputed.relativeValues;
        }
      } else if (typeof relativeDateHelpers.getRelativeDateFromValue === "function") {
        const concrete = relativeDateHelpers.getRelativeDateFromValue(
          nextFilter.relativeValues,
          nextFilter,
        );
        if (Array.isArray(concrete) && concrete.length) {
          nextFilter.values = concrete;
        } else if (Array.isArray(effectivePreservedMeta.concreteValues) && effectivePreservedMeta.concreteValues.length) {
          nextFilter.values = [...effectivePreservedMeta.concreteValues];
        }
      }
    } else if (
      hasExplicitAnchor
      && !tokensChanged
      && Array.isArray(effectivePreservedMeta.concreteValues)
      && effectivePreservedMeta.concreteValues.length
    ) {
      nextFilter.values = [...effectivePreservedMeta.concreteValues];
    }
  }

  nextFilter._rawCascadeModel = modelFilter.cascade;
  nextFilter._filterIndex = filterIndex;
  return nextFilter;
};

const resolveCascadeReferences = (specFilters = []) => {
  const byAlias = new Map();
  const byUid = new Map();
  specFilters.forEach((f) => {
    if (f?.alias) byAlias.set(f.alias, f.uid);
    if (f?.label) byAlias.set(f.label, f.uid);
    if (f?.uid) byUid.set(f.uid, f.uid);
  });

  return specFilters.map((f) => {
    const rawCascade = f._rawCascadeModel;
    const cleanFilter = { ...f };
    delete cleanFilter._rawCascadeModel;
    delete cleanFilter._filterIndex;

    if (Array.isArray(rawCascade)) {
      const mappedFilters = rawCascade
        .map((c) => {
          if (!isPlainObject(c)) return null;
          const targetRef = String(c.filter || c.uid || "").trim();
          const targetUid = byUid.get(targetRef) || byAlias.get(targetRef) || targetRef;
          if (!targetUid) return null;
          return {
            uid: targetUid,
            condition: c.operator || c.condition || "AND",
          };
        })
        .filter(Boolean);
      cleanFilter.cascade = {
        isEnabled: mappedFilters.length > 0,
        filters: mappedFilters,
        filtersCount: mappedFilters.length,
      };
    } else if (isPlainObject(rawCascade) && Array.isArray(rawCascade.filters)) {
      const mappedFilters = rawCascade.filters.map((c) => {
        const targetUid = byUid.get(c?.uid) || byAlias.get(c?.filter) || c?.uid;
        return { ...c, uid: targetUid };
      });
      cleanFilter.cascade = {
        isEnabled: Boolean(rawCascade.isEnabled),
        filters: mappedFilters,
        filtersCount: mappedFilters.length,
      };
    }
    return cleanFilter;
  });
};

const rewriteStylesId = (stylesText, oldId, newId) => {
  if (typeof stylesText !== "string" || !stylesText || !oldId || !newId || oldId === newId) {
    return stylesText;
  }
  const escaped = oldId.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return stylesText.replace(new RegExp(escaped, "g"), newId);
};

export const transformReportModelToSpec = (
  parsedModel = {},
  activeReport = {},
  helpers = {},
) => {
  const model = normalizeIncomingModel(parsedModel);
  const preserve = decodePreservePayload(model._preserve) || {};
  const metadataSwitched = Boolean(helpers?.metadataSwitched);
  const switchedFromDifferentMetadata = Boolean(helpers?.switchedFromDifferentMetadata);
  const metadata = activeReport?.metadata || {};
  const dataBlock = isPlainObject(model.data) ? model.data : {};
  const vizBlock = isPlainObject(model.visualization) ? model.visualization : {};
  const advBlock = isPlainObject(model.advanced) ? model.advanced : {};
  const fieldMetaMap = isPlainObject(preserve.fieldMeta) ? preserve.fieldMeta : {};
  const filterMetaMap = isPlainObject(preserve.filterMeta) ? preserve.filterMeta : {};
  const propSlots = isPlainObject(preserve.propSlots) ? preserve.propSlots : {};
  const dedicatedMarkSlotsSet = new Set(
    Array.isArray(preserve.dedicatedMarkSlots) ? preserve.dedicatedMarkSlots : [],
  );

  // Stage 3 chart resolution early so field geo inference knows if target is MapChart
  const isDualAxis = Boolean(vizBlock.dualAxis);
  const typeInfo = resolveV2TypeToSpec(vizBlock.type, vizBlock.subType);
  const resolvedType = isDualAxis
    ? "GridChart"
    : typeInfo.selectedType || "Table";
  const normalizedViz = typeInfo.subVizType || "";
  const isMapTarget = resolvedType === "MapChart";

  // Match existing shelf fields only on same-tab update (when metadata didn't switch)
  const existingFields = !metadataSwitched && Array.isArray(activeReport?.fields)
    ? activeReport.fields
    : [];
  const usedExistingIndices = new Set();

  const findExistingField = (entry, addedAs) => {
    const obj = normalizeFieldInputEntry(entry) || {};
    const frontendKind = getFrontendMeasureKind(obj);
    const alias = String(obj.name || obj.as || obj.alias || "").trim();
    const rawField = String(obj.field || obj.column || "").trim();
    const colId = obj._columnID || obj.columnID || "";

    let idx = -1;
    if (frontendKind) {
      const targetCol = frontendKind === "measureName" ? MEASURE_NAME_COL : MEASURE_VALUE_COL;
      idx = existingFields.findIndex(
        (f, i) => !usedExistingIndices.has(i) && f.addedAs === addedAs && f.column === targetCol,
      );
    }
    if (idx < 0 && alias) {
      idx = existingFields.findIndex(
        (f, i) => !usedExistingIndices.has(i) && f.addedAs === addedAs && getFieldAlias(f) === alias,
      );
    }
    if (idx < 0 && colId) {
      idx = existingFields.findIndex(
        (f, i) =>
          !usedExistingIndices.has(i)
          && f.addedAs === addedAs
          && (f.columnID === colId || f.columnId === colId),
      );
    }
    if (idx < 0 && rawField) {
      const shortRaw = getShortColumnName(rawField);
      idx = existingFields.findIndex(
        (f, i) =>
          !usedExistingIndices.has(i)
          && f.addedAs === addedAs
          && !obj.as
          && (f.metaDataAlias === shortRaw || f.column === rawField),
      );
    }
    if (idx >= 0) {
      usedExistingIndices.add(idx);
      return existingFields[idx];
    }
    return null;
  };

  // Build shelf columns, rows, and measure_field items
  const rawCols = Array.isArray(model.columns) ? model.columns : [];
  const rawRows = Array.isArray(model.rows) ? model.rows : [];
  const rawMeasureItems = Array.isArray(model.measures?.items) ? model.measures.items : [];

  const builtEntries = [];
  rawCols.forEach((entry, idx) => {
    const slotKey = `col:${idx}`;
    builtEntries.push(
      buildSpecFieldFromV2({
        entry,
        addedAs: "column",
        slotKey,
        metadata,
        existingField: findExistingField(entry, "column"),
        preservedMeta: fieldMetaMap[slotKey] || {},
        isMapTarget,
        metadataSwitched,
      }),
    );
  });
  rawRows.forEach((entry, idx) => {
    const slotKey = `row:${idx}`;
    builtEntries.push(
      buildSpecFieldFromV2({
        entry,
        addedAs: "row",
        slotKey,
        metadata,
        existingField: findExistingField(entry, "row"),
        preservedMeta: fieldMetaMap[slotKey] || {},
        isMapTarget,
        metadataSwitched,
      }),
    );
  });
  rawMeasureItems.forEach((entry, idx) => {
    const slotKey = `measure:${idx}`;
    builtEntries.push(
      buildSpecFieldFromV2({
        entry,
        addedAs: "measure_field",
        slotKey,
        metadata,
        existingField: findExistingField(entry, "measure_field"),
        preservedMeta: fieldMetaMap[slotKey] || {},
        isMapTarget,
        metadataSwitched,
      }),
    );
  });

  // Restore trend_field & drillthrough_field if preserved
  if (Array.isArray(preserve.trendFields)) {
    preserve.trendFields.forEach(({ slotKey, item }) => {
      builtEntries.push(
        buildSpecFieldFromV2({
          entry: item,
          addedAs: "trend_field",
          slotKey,
          metadata,
          existingField: findExistingField(item, "trend_field"),
          preservedMeta: fieldMetaMap[slotKey] || {},
          isMapTarget,
          metadataSwitched,
        }),
      );
    });
  }
  if (Array.isArray(preserve.drillthroughFields)) {
    preserve.drillthroughFields.forEach(({ slotKey, item }) => {
      builtEntries.push(
        buildSpecFieldFromV2({
          entry: item,
          addedAs: "drillthrough_field",
          slotKey,
          metadata,
          existingField: findExistingField(item, "drillthrough_field"),
          preservedMeta: fieldMetaMap[slotKey] || {},
          isMapTarget,
          metadataSwitched,
        }),
      );
    });
  }

  // Legacy extra non-shelf fields (from legacy Instant BI `viz_model.marks.fields`)
  if (model._isLegacyInput && Array.isArray(vizBlock._legacyMarks?.fields)) {
    vizBlock._legacyMarks.fields.forEach((lf, idx) => {
      if (!isPlainObject(lf)) return;
      const cloned = cloneDeep(lf);
      if (metadataSwitched || !existingFields.some((ef) => ef.id === cloned.id)) {
        cloned._legacyOldId = cloned.id;
        cloned.id = uuidv4();
      }
      builtEntries.push({ field: cloned, slotKey: `legacyMark:${idx}` });
    });
  }

  const allSpecFields = builtEntries.map((e) => e.field);
  const rawBySlot = new Map();
  rawCols.forEach((entry, idx) => rawBySlot.set(`col:${idx}`, normalizeFieldInputEntry(entry)));
  rawRows.forEach((entry, idx) => rawBySlot.set(`row:${idx}`, normalizeFieldInputEntry(entry)));
  rawMeasureItems.forEach((entry, idx) => rawBySlot.set(`measure:${idx}`, normalizeFieldInputEntry(entry)));
  if (Array.isArray(preserve.trendFields)) {
    preserve.trendFields.forEach(({ slotKey, item }) => {
      if (slotKey) rawBySlot.set(slotKey, normalizeFieldInputEntry(item));
    });
  }

  // Build mark encodings & resolve dedicated mark fields vs shelf references
  const findFieldByRef = (refEntry, markType) => {
    const markCount = builtEntries.filter((e) => e.slotKey.startsWith(`mark:${markType}:`)).length;
    const slotKey = `mark:${markType}:${markCount}`;
    if (typeof refEntry === "string") {
      const target = refEntry.trim();
      if (!dedicatedMarkSlotsSet.has(slotKey)) {
        const shelfMatch = allSpecFields.find(
          (f) => ["column", "row", "measure_field"].includes(f.addedAs) && getFieldAlias(f) === target,
        );
        if (shelfMatch) return shelfMatch;
        const anyMatch = allSpecFields.find((f) => getFieldAlias(f) === target);
        if (anyMatch) return anyMatch;
      }
      // Instantiate as dedicated mark field from metadata
      const built = buildSpecFieldFromV2({
        entry: { field: target },
        addedAs: markType,
        slotKey,
        metadata,
        existingField: findExistingField({ field: target }, markType),
        preservedMeta: fieldMetaMap[slotKey] || {},
        isMapTarget,
        metadataSwitched,
      });
      rawBySlot.set(slotKey, normalizeFieldInputEntry(refEntry));
      allSpecFields.push(built.field);
      builtEntries.push(built);
      return built.field;
    }
    if (isPlainObject(refEntry)) {
      const built = buildSpecFieldFromV2({
        entry: refEntry,
        addedAs: markType,
        slotKey,
        metadata,
        existingField: findExistingField(refEntry, markType),
        preservedMeta: fieldMetaMap[slotKey] || {},
        isMapTarget,
        metadataSwitched,
      });
      rawBySlot.set(slotKey, normalizeFieldInputEntry(refEntry));
      allSpecFields.push(built.field);
      builtEntries.push(built);
      return built.field;
    }
    return null;
  };

  // MarksList reconstruction (populates dedicated mark fields before ordering/groupBy/DB func resolution)
  const existingAllMark = !metadataSwitched && Array.isArray(activeReport?.marksList)
    ? activeReport.marksList.find((m) => m?.value === "_all_")
    : null;
  const markExtras = isPlainObject(preserve.markExtras) ? preserve.markExtras : {};

  const applyEncodingsToMark = (markObj, encodingsObj) => {
    if (!isPlainObject(encodingsObj)) return markObj;
    MARK_ENCODING_TYPES.forEach((markType) => {
      const rawVal = encodingsObj[markType];
      if (rawVal === undefined || rawVal === null) return;
      const list = Array.isArray(rawVal) ? rawVal : [rawVal];
      const resolvedIds = list
        .map((item) => findFieldByRef(item, markType))
        .filter((f) => f && f.id)
        .map((f) => ({ id: f.id }));
      if (resolvedIds.length) {
        markObj[markType] = { ...markObj[markType], fields: resolvedIds };
      }
    });
    return markObj;
  };

  const applyMarkExtra = (markObj, mKey) => {
    const extra = markExtras[mKey];
    if (!isPlainObject(extra)) return markObj;
    Object.entries(extra).forEach(([k, v]) => {
      if (MARK_ENCODING_TYPES.includes(k) && isPlainObject(v)) {
        markObj[k] = { ...markObj[k], ...cloneDeep(v) };
      } else {
        markObj[k] = cloneDeep(v);
      }
    });
    return markObj;
  };

  const baseAllMark = applyMarkExtra(
    applyEncodingsToMark(
      hydrateMarkEntry({
        id: existingAllMark?.id || uuidv4(),
        value: "_all_",
        subVizType: normalizedViz,
      }),
      vizBlock.encodings,
    ),
    "_all_",
  );

  const baseMarksList = [baseAllMark];
  const seriesList = Array.isArray(vizBlock.series) ? vizBlock.series : [];

  if (isDualAxis) {
    seriesList.forEach((s) => {
      if (!s?.field) return;
      const matchedField = allSpecFields.find((f) => getFieldAlias(f) === s.field);
      const mEntry = hydrateMarkEntry({
        id: matchedField?.id || uuidv4(),
        value: s.field,
        subVizType: normalizeSubVizType(s.type || s.viz || "line"),
        ...(s.color ? { seriesColor: s.color } : {}),
      });
      applyEncodingsToMark(mEntry, s.encodings);
      applyMarkExtra(mEntry, s.field);
      baseMarksList.push(mEntry);
    });
  } else {
    [...allSpecFields].forEach((f) => {
      if (!["column", "row"].includes(f.addedAs)) return;
      if (Array.isArray(f.aggregate) && f.aggregate.length > 0) {
        const alias = getFieldAlias(f);
        const seriesOverride = seriesList.find((s) => s?.field === alias) || null;
        const mEntry = hydrateMarkEntry({
          id: f.id,
          value: alias,
          subVizType: seriesOverride?.type
            ? normalizeSubVizType(seriesOverride.type)
            : normalizedViz,
          ...(seriesOverride?.color ? { seriesColor: seriesOverride.color } : {}),
        });
        if (seriesOverride?.encodings) {
          applyEncodingsToMark(mEntry, seriesOverride.encodings);
        }
        applyMarkExtra(mEntry, alias);
        baseMarksList.push(mEntry);
      }
    });
    // Also add any explicit series overrides for non-aggregated shelf fields
    seriesList.forEach((s) => {
      if (!s?.field || baseMarksList.some((m) => m.value === s.field)) return;
      const matchedField = allSpecFields.find((f) => getFieldAlias(f) === s.field);
      const mEntry = hydrateMarkEntry({
        id: matchedField?.id || uuidv4(),
        value: s.field,
        subVizType: normalizeSubVizType(s.type || normalizedViz),
        ...(s.color ? { seriesColor: s.color } : {}),
      });
      applyEncodingsToMark(mEntry, s.encodings);
      applyMarkExtra(mEntry, s.field);
      baseMarksList.push(mEntry);
    });
  }

  // Restore exact field ordering across ALL built fields (shelf + measure + mark + trend + drillthrough)
  const bySlot = new Map(builtEntries.map((e) => [e.slotKey, e.field]));
  const slotMapByField = new Map(builtEntries.map((e) => [e.field, e.slotKey]));
  let finalFields = allSpecFields;
  if (Array.isArray(preserve.fieldOrder) && preserve.fieldOrder.length) {
    const ordered = [];
    const seen = new Set();
    preserve.fieldOrder.forEach((sk) => {
      const f = bySlot.get(sk);
      if (f) {
        ordered.push(f);
        seen.add(f);
      }
    });
    allSpecFields.forEach((f) => {
      if (!seen.has(f)) ordered.push(f);
    });
    finalFields = ordered;
  } else {
    const shelfVisible = [];
    const shelfHiddenInclude = [];
    const nonShelf = [];
    allSpecFields.forEach((f) => {
      if (["column", "row"].includes(f.addedAs)) {
        if (f.hiddenIncludeInResultSet) shelfHiddenInclude.push(f);
        else shelfVisible.push(f);
      } else {
        nonShelf.push(f);
      }
    });
    finalFields = [...shelfVisible, ...shelfHiddenInclude, ...nonShelf];
  }

  // Automatic groupBy consistency across ALL SQL-selected fields (shelf, measure, mark, trend):
  // When any SQL-selected field has an aggregate, every non-aggregated SQL-selected field
  // (excluding custom_frontend_field and explicit groupBy: false) gets grouped.
  const hasAnySelectedAggregate = finalFields.some(
    (f) => isSqlSelectedField(f) && Array.isArray(f.aggregate) && f.aggregate.length > 0,
  );

  if (hasAnySelectedAggregate) {
    finalFields.forEach((field) => {
      if (!isSqlSelectedField(field)) return;
      const slotKey = slotMapByField.get(field) || "";
      const rawObj = rawBySlot.get(slotKey);
      if (rawObj && rawObj.groupBy === false) return;
      const hasAgg = Array.isArray(field.aggregate) && field.aggregate.length > 0;
      if (!hasAgg && (!Array.isArray(field.groupBy) || !field.groupBy.length)) {
        field.groupBy = ["db.generic.groupBy.group"];
      }
    });
  }

  // Resolve DB functions on ALL built fields (including mark fields from _all_ and series)
  finalFields.forEach((field) => {
    const slotKey = slotMapByField.get(field) || "";
    const pMeta = fieldMetaMap[slotKey] || {};
    if (
      typeof field?.functionsDefinition === "string"
      && field.functionsDefinition.trim()
      && (!isPlainObject(field.databaseFunction) || !Object.keys(field.databaseFunction).length)
    ) {
      const parsedDbFunc = resolveFieldDbFunction({
        expression: field.functionsDefinition,
        preservedDbFunc: pMeta.dbFunc,
        databaseFunctions: activeReport?.databaseFunctions || {},
        fields: finalFields,
        metadata,
        customParseDbFunc: helpers?.parseDbFunc || null,
        switchedFromDifferentMetadata,
      });
      if (parsedDbFunc) {
        field.databaseFunction = parsedDbFunc;
      }
    }
  });

  // If legacy input had raw marksList, overlay legacy encodings with ID remapping
  if (model._isLegacyInput && Array.isArray(vizBlock._legacyMarks?.marksList)) {
    const legacyIdMap = buildShelfFieldIdMap(
      model._legacyShelfFieldIds,
      finalFields,
      model._legacyShelfFieldEntries,
    );
    finalFields.forEach((f) => {
      if (f._legacyOldId) {
        legacyIdMap[f._legacyOldId] = f.id;
        delete f._legacyOldId;
      }
    });
    const remappedLegacyMarks = remapMarkListIds(vizBlock._legacyMarks.marksList, legacyIdMap);
    remappedLegacyMarks.forEach((lm) => {
      if (!isPlainObject(lm)) return;
      if (lm.value === "_all_") {
        const idx = baseMarksList.findIndex((m) => m.value === "_all_");
        if (idx >= 0) {
          baseMarksList[idx] = hydrateMarkEntry(
            { ...lm, id: baseMarksList[idx].id, subVizType: baseMarksList[idx].subVizType },
            baseMarksList[idx],
          );
        }
      } else {
        const idx = baseMarksList.findIndex(
          (m) => m.value !== "_all_" && (m.value === lm.value || m.id === lm.id),
        );
        if (idx >= 0) {
          baseMarksList[idx] = hydrateMarkEntry(
            { ...lm, id: baseMarksList[idx].id },
            baseMarksList[idx],
          );
        } else {
          baseMarksList.push(hydrateMarkEntry(lm));
        }
      }
    });
  }

  // Prune any dangling mark field IDs
  const validFieldIds = new Set(finalFields.map((f) => f?.id).filter(Boolean));
  baseMarksList.forEach((m) => {
    MARK_ENCODING_TYPES.forEach((mt) => {
      m[mt].fields = (m[mt]?.fields || []).filter((e) => e?.id && validFieldIds.has(e.id));
    });
  });

  // Resolve activeMark
  let activeMarkId = baseAllMark.id;
  if (preserve.activeMark) {
    const matchedMark = baseMarksList.find((m) => m?.value === preserve.activeMark);
    if (matchedMark?.id) activeMarkId = matchedMark.id;
  } else if (model._isLegacyInput && vizBlock._legacyMarks?.activeMark) {
    const legacyAll = (vizBlock._legacyMarks.marksList || []).find((m) => m?.value === "_all_");
    if (legacyAll && vizBlock._legacyMarks.activeMark !== legacyAll.id) {
      const matched = baseMarksList.find((m) => m?.id === vizBlock._legacyMarks.activeMark);
      if (matched?.id) activeMarkId = matched.id;
    }
  }

  const resolveFieldByAliasOrSlot = (alias, propSlotKey = "") => {
    if (propSlotKey && propSlots[propSlotKey]) {
      const slotField = bySlot.get(propSlots[propSlotKey]);
      if (slotField) return slotField;
    }
    return alias ? finalFields.find((f) => getFieldAlias(f) === alias) || null : null;
  };

  // Filters reconstruction + cascade UID resolution
  const usedExistingFilterIndices = new Set();
  const rawSpecFilters = Array.isArray(model.filters)
    ? model.filters
        .map((f, idx) =>
          buildSpecFilterFromV2({
            modelFilter: f,
            filterIndex: idx,
            preservedMeta: filterMetaMap[idx] || {},
            metadata,
            existingFilters: activeReport?.filters || [],
            usedExistingFilterIndices,
            relativeDateHelpers: helpers?.relativeDateHelpers || null,
            parseDbFunc: helpers?.parseDbFunc || null,
            databaseFunctions: activeReport?.databaseFunctions || {},
            dateFunctions: activeReport?.dateFunctions || {},
            fields: finalFields,
            metadataSwitched,
            switchedFromDifferentMetadata,
          }),
        )
        .filter(Boolean)
    : [];
  const specFilters = resolveCascadeReferences(rawSpecFilters);

  // Reference lines
  const existingAllRef = !metadataSwitched && Array.isArray(activeReport?.referenceLineList)
    ? activeReport.referenceLineList.find((r) => r?.display === "All")
    : null;
  const baseReferenceLines = [
    createDefaultReferenceLine(existingAllRef?.id || null, "All"),
    ...finalFields
      .filter((f) => ["column", "row"].includes(f.addedAs) && Array.isArray(f.aggregate) && f.aggregate.length > 0)
      .map((f) => createDefaultReferenceLine(f.id, getFieldAlias(f))),
  ];
  if (Array.isArray(vizBlock.referenceLines)) {
    vizBlock.referenceLines.forEach((refItem, refIdx) => {
      if (!isPlainObject(refItem)) return;
      const targetName = String(refItem.field || refItem.display || "").trim();
      const matchedField =
        targetName && targetName !== "All"
          ? resolveFieldByAliasOrSlot(targetName, `refLine:${refIdx}`)
          : null;
      const { field: _f, ...rest } = refItem;
      const normalizedItem = {
        referenceType: rest.referenceType || "Line",
        isStatic: rest.isStatic !== undefined ? Boolean(rest.isStatic) : true,
        enabled: rest.enabled !== undefined ? Boolean(rest.enabled) : true,
        ...rest,
        display: targetName === "All" ? "All" : refItem.display || targetName,
        id: targetName === "All" ? baseReferenceLines[0].id : matchedField?.id || refItem.id || uuidv4(),
      };
      const idx = baseReferenceLines.findIndex((r) =>
        normalizedItem.display === "All"
          ? r.display === "All"
          : (normalizedItem.id && r.id === normalizedItem.id) || (normalizedItem.display && r.display === normalizedItem.display),
      );
      if (idx >= 0) {
        baseReferenceLines[idx] = { ...baseReferenceLines[idx], ...normalizedItem, id: baseReferenceLines[idx].id };
      } else {
        baseReferenceLines.push(normalizedItem);
      }
    });
  }

  // Properties reconstruction + alias->ID hydration
  const propsInput = {};
  if (vizBlock.title !== undefined) propsInput.title = vizBlock.title;
  if (vizBlock.subtitle !== undefined) propsInput.subTitle = vizBlock.subtitle;
  if (isPlainObject(vizBlock.labels)) propsInput.labels = cloneDeep(vizBlock.labels);
  if (isPlainObject(vizBlock.legend)) propsInput.legend = cloneDeep(vizBlock.legend);
  if (isPlainObject(vizBlock.colors?.theme)) propsInput.chartTheme = cloneDeep(vizBlock.colors.theme);
  if (isPlainObject(vizBlock.colors?.conditional) || preserve.formatColorSteps !== undefined) {
    const fc = isPlainObject(vizBlock.colors?.conditional)
      ? cloneDeep(vizBlock.colors.conditional)
      : {};
    if (preserve.formatColorSteps !== undefined && fc.steps === undefined) {
      fc.steps = preserve.formatColorSteps;
    }
    if (fc.field && !fc.formatColorField) {
      const matched = resolveFieldByAliasOrSlot(fc.field, "formatColorField");
      if (matched?.id) fc.formatColorField = matched.id;
      delete fc.field;
    }
    if (Array.isArray(fc.dataColors)) {
      fc.dataColors = fc.dataColors.map((entry) => {
        if (
          Array.isArray(entry)
          && entry[0] === "formatColorField"
          && typeof entry[1] === "string"
          && entry[1]
        ) {
          const matched = resolveFieldByAliasOrSlot(entry[1], "dataColorsField");
          if (matched?.id) return ["formatColorField", matched.id];
        }
        return entry;
      });
    }
    propsInput.formatColor = fc;
  }
  const emptyAxisRangeFields = Array.isArray(preserve.emptyAxisRangeFields)
    ? preserve.emptyAxisRangeFields
    : [];
  const axisRangeUi = isPlainObject(preserve.axisRangeUiState) ? preserve.axisRangeUiState : null;
  if (isPlainObject(vizBlock.axes) || emptyAxisRangeFields.length || axisRangeUi) {
    const ar = isPlainObject(vizBlock.axes) ? cloneDeep(vizBlock.axes) : {};
    if (axisRangeUi) {
      if (axisRangeUi.activeField && !ar.activeField && !ar.activeId) {
        ar.activeField = axisRangeUi.activeField;
      } else if (axisRangeUi.rawActiveId && !ar.activeId) {
        ar.activeId = axisRangeUi.rawActiveId;
      }
      if (axisRangeUi.activeDatatype !== undefined && ar.activeDatatype === undefined) {
        ar.activeDatatype = axisRangeUi.activeDatatype;
      }
    }
    if (ar.activeField && !ar.activeId) {
      const matched = resolveFieldByAliasOrSlot(ar.activeField, "axisRangeActive");
      if (matched?.id) ar.activeId = matched.id;
      delete ar.activeField;
    }
    const axisRangeApplyOnSet = new Set(
      Array.isArray(preserve.axisRangeApplyOnIndices) ? preserve.axisRangeApplyOnIndices : [],
    );
    const axisRangeStrippedMap = isPlainObject(preserve.axisRangeStripped)
      ? preserve.axisRangeStripped
      : {};
    const explicitAxisFields = Array.isArray(ar.fields)
      ? ar.fields.map((item, idx) => {
          if (!isPlainObject(item) || !item.field) return item;
          const matched = resolveFieldByAliasOrSlot(item.field, `axisRangeField:${idx}`);
          const { field: _f, ...rest } = item;
          const resolvedId = matched?.id || item.id || "";
          const strippedKeys = Array.isArray(axisRangeStrippedMap[idx])
            ? axisRangeStrippedMap[idx]
            : [];
          const hasApplyOn = Boolean(
            resolvedId
            && (axisRangeApplyOnSet.has(idx) || isPlainObject(rest.data)),
          );
          if (isPlainObject(rest.data) || (strippedKeys.length && resolvedId)) {
            const nextData = isPlainObject(rest.data) ? { ...rest.data } : {};
            const inferredAxisDt =
              matched?.floatingType === "continous"
                ? "numeric"
                : String(matched?.type?.dataType || "").trim();
            strippedKeys.forEach((sk) => {
              if (sk in nextData) return;
              if (sk === "name") {
                nextData.name = matched ? getFieldAlias(matched) : item.field;
              } else if (sk === "dataType" && inferredAxisDt) {
                nextData.dataType = inferredAxisDt;
              } else if (sk in AXIS_RANGE_DATA_DEFAULTS) {
                nextData[sk] = cloneDeep(AXIS_RANGE_DATA_DEFAULTS[sk]);
              }
            });
            if (hasApplyOn && resolvedId) {
              if (axisRangeApplyOnSet.has(idx) || nextData.applyRangeOn === item.field) {
                nextData.applyRangeOn = resolvedId;
              } else if (typeof nextData.applyRangeOn === "string" && nextData.applyRangeOn) {
                const valMatched = resolveFieldByAliasOrSlot(
                  nextData.applyRangeOn,
                  `axisRangeApplyOn:${idx}`,
                );
                if (valMatched?.id) {
                  nextData.applyRangeOn = valMatched.id;
                }
              }
            }
            rest.data = nextData;
          }
          return { id: resolvedId, ...rest };
        })
      : [];
    if (emptyAxisRangeFields.length) {
      const slotPlaced = new Map();
      emptyAxisRangeFields.forEach((ef) => {
        if (!isPlainObject(ef)) return;
        const matched = ef.slotKey ? bySlot.get(ef.slotKey) : null;
        const resolvedId = matched?.id || "";
        if (!resolvedId) return;
        const strippedKeys = Array.isArray(ef.strippedKeys) ? ef.strippedKeys : [];
        const nextData = {};
        const inferredAxisDt =
          matched?.floatingType === "continous"
            ? "numeric"
            : String(matched?.type?.dataType || "").trim();
        strippedKeys.forEach((sk) => {
          if (sk === "name") {
            nextData.name = matched ? getFieldAlias(matched) : "";
          } else if (sk === "dataType" && inferredAxisDt) {
            nextData.dataType = inferredAxisDt;
          } else if (sk in AXIS_RANGE_DATA_DEFAULTS) {
            nextData[sk] = cloneDeep(AXIS_RANGE_DATA_DEFAULTS[sk]);
          }
        });
        if (ef.selfApplyOn) {
          nextData.applyRangeOn = resolvedId;
        }
        slotPlaced.set(ef.origIdx, {
          id: resolvedId,
          ...(Object.keys(nextData).length ? { data: nextData } : {}),
        });
      });
      const totalCount = explicitAxisFields.length + slotPlaced.size;
      const mergedAxisFields = [];
      let expCursor = 0;
      for (let i = 0; i < totalCount || slotPlaced.size > 0; i += 1) {
        if (slotPlaced.has(i)) {
          mergedAxisFields.push(slotPlaced.get(i));
          slotPlaced.delete(i);
        } else if (expCursor < explicitAxisFields.length) {
          mergedAxisFields.push(explicitAxisFields[expCursor]);
          expCursor += 1;
        } else {
          break;
        }
      }
      while (expCursor < explicitAxisFields.length) {
        mergedAxisFields.push(explicitAxisFields[expCursor]);
        expCursor += 1;
      }
      ar.fields = mergedAxisFields;
    } else if (Array.isArray(ar.fields)) {
      ar.fields = explicitAxisFields;
    }
    propsInput.axisRange = ar;
  }
  const preservedAutoFormats = Array.isArray(preserve.autoFormatFields)
    ? preserve.autoFormatFields
    : [];
  const preservedOrphanFormats = Array.isArray(preserve.orphanFormatFields)
    ? preserve.orphanFormatFields
    : [];
  const formatUi = isPlainObject(preserve.formatUiState) ? preserve.formatUiState : null;
  const formatPresetsMap = isPlainObject(preserve.formatPresets) ? preserve.formatPresets : {};
  if (
    isPlainObject(vizBlock.formatting)
    || preservedAutoFormats.length
    || preservedOrphanFormats.length
    || formatUi
  ) {
    const fmt = isPlainObject(vizBlock.formatting) ? cloneDeep(vizBlock.formatting) : {};
    if (formatUi) {
      if (formatUi.activeField && !fmt.activeField && !fmt.activeFieldId) {
        fmt.activeField = formatUi.activeField;
      } else if (formatUi.rawActiveFieldId && !fmt.activeFieldId) {
        fmt.activeFieldId = formatUi.rawActiveFieldId;
      }
      if (formatUi.formatDatatype !== undefined && fmt.formatDatatype === undefined) {
        fmt.formatDatatype = formatUi.formatDatatype;
      }
    }
    if (fmt.activeField && !fmt.activeFieldId) {
      const matched = resolveFieldByAliasOrSlot(fmt.activeField, "formatActive");
      if (matched?.id) fmt.activeFieldId = matched.id;
      delete fmt.activeField;
    }
    const formatValueFieldSet = new Set(
      Array.isArray(preserve.formatValueFieldIndices) ? preserve.formatValueFieldIndices : [],
    );
    const explicitFields = Array.isArray(fmt.formatFields)
      ? fmt.formatFields.map((item, idx) => {
          if (!isPlainObject(item) || !item.field) return item;
          const matched = resolveFieldByAliasOrSlot(item.field, `formatField:${idx}`);
          const { field: _f, ...rest } = item;
          const resolvedId = matched?.id || item.id || "";
          const presetMeta = formatPresetsMap[idx];
          if (isPlainObject(rest.values) || presetMeta) {
            let mergedValues = isPlainObject(rest.values) ? { ...rest.values } : {};
            if (presetMeta?.dataType) {
              const baseline =
                presetMeta.mode === "manual"
                  ? MANUAL_FORMAT_DEFAULTS[presetMeta.dataType]
                  : AUTO_FORMAT_DEFAULTS[presetMeta.dataType];
              if (baseline) {
                const effectiveBaseline = cloneDeep(baseline);
                if (Array.isArray(presetMeta.omittedKeys)) {
                  presetMeta.omittedKeys.forEach((ok) => {
                    delete effectiveBaseline[ok];
                  });
                }
                if (isPlainObject(presetMeta.extraDefaults)) {
                  Object.assign(effectiveBaseline, cloneDeep(presetMeta.extraDefaults));
                }
                mergedValues = { ...effectiveBaseline, ...mergedValues };
              }
            }
            if (resolvedId) {
              if (formatValueFieldSet.has(idx) || mergedValues.field === item.field) {
                mergedValues.field = resolvedId;
              } else if (typeof mergedValues.field === "string" && mergedValues.field) {
                const valMatched = resolveFieldByAliasOrSlot(
                  mergedValues.field,
                  `formatFieldValue:${idx}`,
                );
                if (valMatched?.id) {
                  mergedValues.field = valMatched.id;
                }
              }
            }
            rest.values = mergedValues;
          }
          return { id: resolvedId, ...rest };
        })
      : [];

    if (preservedAutoFormats.length || preservedOrphanFormats.length) {
      const explicitIds = new Set(explicitFields.map((f) => f?.id).filter(Boolean));
      const slotPlaced = new Map();
      preservedAutoFormats.forEach((af) => {
        if (!isPlainObject(af)) return;
        const matched = af.slotKey ? bySlot.get(af.slotKey) : null;
        const resolvedId = matched?.id || "";
        if (!resolvedId || explicitIds.has(resolvedId)) return;
        let values;
        if (isPlainObject(af.rawValues)) {
          values = cloneDeep(af.rawValues);
        } else {
          const baseline =
            af.mode === "manual"
              ? MANUAL_FORMAT_DEFAULTS[af.dataType]
              : AUTO_FORMAT_DEFAULTS[af.dataType];
          if (!baseline) return;
          values = cloneDeep(baseline);
          if (Array.isArray(af.omittedKeys)) {
            af.omittedKeys.forEach((ok) => {
              delete values[ok];
            });
          }
          if (isPlainObject(af.extraDefaults)) {
            Object.assign(values, cloneDeep(af.extraDefaults));
          }
        }
        if (af.hasField) values.field = resolvedId;
        slotPlaced.set(af.origIdx, { id: resolvedId, values });
        explicitIds.add(resolvedId);
      });
      preservedOrphanFormats.forEach((ofItem) => {
        if (!isPlainObject(ofItem) || !isPlainObject(ofItem.item)) return;
        slotPlaced.set(ofItem.origIdx, cloneDeep(ofItem.item));
      });
      const totalCount = explicitFields.length + slotPlaced.size;
      const mergedList = [];
      let expCursor = 0;
      for (let i = 0; i < totalCount || slotPlaced.size > 0; i += 1) {
        if (slotPlaced.has(i)) {
          mergedList.push(slotPlaced.get(i));
          slotPlaced.delete(i);
        } else if (expCursor < explicitFields.length) {
          mergedList.push(explicitFields[expCursor]);
          expCursor += 1;
        } else {
          break;
        }
      }
      while (expCursor < explicitFields.length) {
        mergedList.push(explicitFields[expCursor]);
        expCursor += 1;
      }
      fmt.formatFields = mergedList;
    } else if (explicitFields.length) {
      fmt.formatFields = explicitFields;
    }
    propsInput.format = fmt;
  }
  if (isPlainObject(vizBlock.options)) {
    Object.entries(vizBlock.options).forEach(([groupKey, groupVal]) => {
      if (groupKey === "geographicRoles") return;
      if (isPlainObject(groupVal)) propsInput[groupKey] = cloneDeep(groupVal);
    });
    if (
      isPlainObject(propsInput.progress)
      && (preserve.progressTargetIsField || propsInput.progress.isStatic === false)
      && typeof propsInput.progress.target === "string"
      && propsInput.progress.target
    ) {
      const matched = resolveFieldByAliasOrSlot(propsInput.progress.target, "progressTarget");
      if (matched?.id) {
        propsInput.progress.target = matched.id;
      }
    }
  }
  if (isPlainObject(preserve.unknownProperties)) {
    Object.entries(preserve.unknownProperties).forEach(([k, v]) => {
      propsInput[k] = cloneDeep(v);
    });
  }

  const baseProperties = hydrateReportProperties(propsInput);
  if (
    resolvedType === "Card"
    && (typeInfo.isTrend || ["table", "trend"].includes(String(normalizedViz || "").toLowerCase()))
    && propsInput.card?.isTrend === undefined
  ) {
    baseProperties.card.isTrend = true;
  }

  // Legacy property field ID remapping if legacy model had raw IDs
  if (model._isLegacyInput && isPlainObject(model._legacyShelfFieldIds)) {
    const legacyIdMap = buildShelfFieldIdMap(
      model._legacyShelfFieldIds,
      finalFields,
      model._legacyShelfFieldEntries,
    );
    Object.assign(baseProperties, remapPropertiesFieldIds(baseProperties, legacyIdMap));
  }

  // Scripts reconstruction
  const baseScripts = cloneDeep(DEFAULT_SCRIPTS).map((script) => ({
    ...script,
    editingValue: "",
  }));

  if (Array.isArray(advBlock._legacyScripts) || isPlainObject(advBlock._legacyScripts)) {
    const legacyArr = Array.isArray(advBlock._legacyScripts)
      ? advBlock._legacyScripts
      : Array.isArray(advBlock._legacyScripts.scripts)
        ? advBlock._legacyScripts.scripts
        : [];
    const byId = new Map(legacyArr.filter((s) => s?.id).map((s) => [s.id, s]));
    baseScripts.forEach((s, idx) => {
      if (byId.has(s.id)) {
        const ls = byId.get(s.id);
        baseScripts[idx] = {
          ...s,
          ...cloneDeep(ls),
          editingValue: ls.editingValue !== undefined ? ls.editingValue : (ls.value ?? ""),
        };
      }
    });
    byId.forEach((ls, id) => {
      if (!baseScripts.some((s) => s.id === id)) {
        baseScripts.push({
          ...cloneDeep(ls),
          editingValue: ls.editingValue !== undefined ? ls.editingValue : (ls.value ?? ""),
        });
      }
    });
  } else if (isPlainObject(advBlock.scripts)) {
    const sMap = {
      preExecution: "pre-execution",
      preFetch: "pre-fetch",
      postFetch: "post-fetch",
      postExecution: "post-execution",
    };
    Object.entries(sMap).forEach(([modelKey, specId]) => {
      if (typeof advBlock.scripts[modelKey] === "string" && advBlock.scripts[modelKey].trim()) {
        const idx = baseScripts.findIndex((s) => s.id === specId);
        if (idx >= 0) {
          baseScripts[idx].value = advBlock.scripts[modelKey];
          baseScripts[idx].editingValue = advBlock.scripts[modelKey];
        }
      }
    });
    if (Array.isArray(advBlock.scripts.custom)) {
      advBlock.scripts.custom.forEach((cs) => {
        if (cs && cs.id) {
          baseScripts.push({
            ...cloneDeep(cs),
            editingValue: cs.editingValue !== undefined ? cs.editingValue : (cs.value ?? ""),
          });
        }
      });
    }
  }

  if (Array.isArray(model.filterExpression) && model.filterExpression.length) {
    const preIdx = baseScripts.findIndex((s) => s?.id === "pre-fetch");
    if (preIdx >= 0) {
      const mergedCode = injectFilterExpressionIntoScript(baseScripts[preIdx].value, model.filterExpression);
      baseScripts[preIdx].value = mergedCode;
      baseScripts[preIdx].editingValue = mergedCode;
    }
  }

  // Styles & cross-tab stylesId remapping
  let styles = "";
  let savedStyles = "";
  let customStyles = "";
  if (typeof advBlock.styles === "string") {
    styles = advBlock.styles;
    savedStyles = advBlock.styles;
  } else if (isPlainObject(advBlock.styles)) {
    styles = typeof advBlock.styles.css === "string" ? advBlock.styles.css : "";
    savedStyles = typeof advBlock.styles.saved === "string" ? advBlock.styles.saved : (styles || "");
    customStyles = typeof advBlock.styles.custom === "string" ? advBlock.styles.custom : "";
  }

  const incomingStylesId = String(preserve.stylesId || "").trim();
  const currentTabStylesId = String(activeReport?.stylesId || "").trim();
  let resolvedStylesId = currentTabStylesId;
  if (incomingStylesId) {
    const isSameTab = currentTabStylesId === incomingStylesId;
    if (isSameTab) {
      resolvedStylesId = incomingStylesId;
    } else if (!currentTabStylesId && !activeReport?.fields?.length && activeReport?.id) {
      // Cross-tab paste into a new empty tab: assign tab-scoped stylesId and rewrite CSS selectors!
      const candidate = `hi-report-${String(activeReport.id).split("-")[0]}`;
      resolvedStylesId = candidate === incomingStylesId ? `hi-report-${uuidv4().slice(0, 8)}` : candidate;
      styles = rewriteStylesId(styles, incomingStylesId, resolvedStylesId);
      savedStyles = rewriteStylesId(savedStyles, incomingStylesId, resolvedStylesId);
      customStyles = rewriteStylesId(customStyles, incomingStylesId, resolvedStylesId);
    } else {
      resolvedStylesId = currentTabStylesId || incomingStylesId;
      if (resolvedStylesId !== incomingStylesId) {
        styles = rewriteStylesId(styles, incomingStylesId, resolvedStylesId);
        savedStyles = rewriteStylesId(savedStyles, incomingStylesId, resolvedStylesId);
        customStyles = rewriteStylesId(customStyles, incomingStylesId, resolvedStylesId);
      }
    }
  }

  // Analytics reconstruction
  const baseAnalytics = cloneDeep(DEFAULT_ANALYTICS);
  if (Array.isArray(advBlock.analytics)) {
    advBlock.analytics.forEach((item) => {
      if (!isPlainObject(item)) return;
      const idx = baseAnalytics.findIndex((a) => a?.key && item.key && a.key === item.key);
      if (idx >= 0) baseAnalytics[idx] = { ...baseAnalytics[idx], ...cloneDeep(item) };
      else baseAnalytics.push(cloneDeep(item));
    });
  } else if (isPlainObject(advBlock.analytics)) {
    Object.entries(advBlock.analytics).forEach(([k, v]) => {
      const idx = baseAnalytics.findIndex((a) => a?.key === k);
      if (idx >= 0) baseAnalytics[idx].value = Boolean(v);
      else baseAnalytics.push({ key: k, value: Boolean(v), label: k });
    });
  }

  const resolvedReportId = activeReport?.id || uuidv4();

  // Drill reconstruction (including parameter mappedColumnId & drillDownList hydration)
  const drillSpec = {
    drillDown: false,
    drillThrough: false,
    drillDownList: [],
    currentDrillDown: "",
    drillThroughList: [],
    enableDrillthroughReportLink: false,
  };
  if (isPlainObject(advBlock.drill)) {
    DRILL_KEYS.forEach((key) => {
      if (advBlock.drill[key] === undefined) return;
      if (key === "drillThroughList" && Array.isArray(advBlock.drill[key])) {
        const hasRootItem = advBlock.drill[key].some((x) => isPlainObject(x) && x.root === true);
        drillSpec.drillThroughList = advBlock.drill[key].map((item, listIdx) => {
          if (!isPlainObject(item)) return cloneDeep(item);
          const {
            saveData: _ignoredSaveData,
            drillData: _ignoredDrillData,
            parameters: itemParams,
            root,
            drillThroughId,
            active,
            ...restItem
          } = item;
          const outItem = { ...cloneDeep(restItem) };
          if (root === true) {
            outItem.root = true;
            outItem.drillThroughId = resolvedReportId;
            outItem.active = active !== undefined ? Boolean(active) : true;
          } else {
            if (drillThroughId) {
              outItem.drillThroughId = drillThroughId;
            }
            if (active !== undefined) {
              outItem.active = Boolean(active);
            } else if (hasRootItem) {
              outItem.active = false;
            }
          }
          if (Array.isArray(itemParams)) {
            outItem.parameters = itemParams.map((param, paramIdx) =>
              reconstructDrillFilterFromV2(param, {
                resolveFieldByAliasOrSlot,
                slotKey: `drillParam:${listIdx}:${paramIdx}`,
                metadata,
              }),
            );
          } else if (hasRootItem || root === true) {
            outItem.parameters = [];
          }
          return outItem;
        });
      } else if (key === "drillDownList" && Array.isArray(advBlock.drill[key])) {
        drillSpec.drillDownList = advBlock.drill[key].map((df) =>
          reconstructDrillFilterFromV2(df, { metadata }),
        );
      } else {
        drillSpec[key] = cloneDeep(advBlock.drill[key]);
      }
    });
  }

  // UI & Measures reconstruction
  const uiSpec = {
    interactiveMode: Boolean(drillSpec.drillDown || drillSpec.drillThrough),
    toolbarConfig: { selectable: false },
    showAllVisualizations: activeReport?.showAllVisualizations ?? true,
    showHiddenColumns: false,
    showHiddenRows: false,
    tableRecordsPerPage: 10,
  };
  if (isPlainObject(advBlock.ui)) {
    UI_KEYS.forEach((key) => {
      if (key !== "measures" && advBlock.ui[key] !== undefined) {
        uiSpec[key] = cloneDeep(advBlock.ui[key]);
      }
    });
  }

  const hasFrontendOrMeasureFields = finalFields.some(
    (f) => f?.addedAs === "measure_field" || isFrontendCustomField(f),
  );
  const measuresSpec = cloneDeep(DEFAULT_MEASURES);
  if (Array.isArray(preserve.measuresFields)) {
    measuresSpec.fields = cloneDeep(preserve.measuresFields);
  } else if (Array.isArray(model.measures?._legacyMeasures?.fields)) {
    measuresSpec.fields = cloneDeep(model.measures._legacyMeasures.fields);
  }
  measuresSpec.enable = Boolean(
    model.measures?.enabled ?? model.measures?._legacyMeasures?.enable ?? hasFrontendOrMeasureFields,
  );

  // Options reconstruction
  const baseOptions = cloneDeep(DEFAULT_OPTIONS);
  if (isPlainObject(dataBlock.options)) {
    Object.assign(baseOptions, cloneDeep(dataBlock.options));
  }
  if (dataBlock.limit === -1 || dataBlock.limit === "full") {
    baseOptions.sample = "full";
    baseOptions.limitBy = preserve.fullSampleLimitBy ?? dataBlock.options?.limitBy ?? 50;
  } else if (typeof dataBlock.limit === "number") {
    baseOptions.sample = "sample";
    baseOptions.limitBy = dataBlock.limit;
  }

  // Custom chart
  const baseCustomChart = cloneDeep(DEFAULT_CUSTOM_CHART);
  if (isPlainObject(vizBlock.customChart)) {
    Object.assign(baseCustomChart, cloneDeep(vizBlock.customChart));
  }

  // Report name (only on unsaved reports, same rule as Report Spec)
  const nextReportInfo = cloneDeep(activeReport?.reportInfo) || {
    location: "",
    uuid: "",
    reportName: "Untitled 1",
  };
  if (typeof model.report?.name === "string" && model.report.name.trim() && !nextReportInfo.uuid) {
    nextReportInfo.reportName = model.report.name.trim();
  }

  const transformedSpec = {
    ...(isPlainObject(preserve.unknownTopLevel) ? cloneDeep(preserve.unknownTopLevel) : {}),
    id: resolvedReportId,
    mode: activeReport?.mode || "create",
    active: activeReport?.active !== undefined ? activeReport.active : true,
    metadata: activeReport?.metadata ?? null,
    metadataLoading: Boolean(activeReport?.metadataLoading),
    hreportLoading: Boolean(activeReport?.hreportLoading),
    functions: activeReport?.functions || {},
    databaseFunctions: activeReport?.databaseFunctions || {},
    dateFunctions: activeReport?.dateFunctions || {},
    database: activeReport?.database || activeReport?.metadata?.name || "",
    isCube: Boolean(activeReport?.isCube),
    cube: activeReport?.cube ?? null,
    reportInfo: nextReportInfo,
    defaultValueDisplayMap: activeReport?.defaultValueDisplayMap || {},
    editingField: null,
    sqlString: "",
    activeTool: activeReport?.activeTool || "1",
    geoJsonData: activeReport?.geoJsonData || {},
    isAborted: false,
    reportModal: false,
    isDrillthroughActive: false,
    tableFilters: {},
    styles,
    stylesId: resolvedStylesId,
    savedStyles,
    customStyles,
    customScripts: Array.isArray(preserve.customScripts)
      ? cloneDeep(preserve.customScripts)
      : Array.isArray(advBlock._legacyScripts?.customScripts)
        ? cloneDeep(advBlock._legacyScripts.customScripts)
        : [],
    selectedScript:
      preserve.selectedScript
      || advBlock._legacyScripts?.selectedScript
      || DEFAULT_SCRIPTS[0].id,
    analytics: baseAnalytics,
    referenceLineList: baseReferenceLines,
    ...drillSpec,
    ...uiSpec,
    measures: measuresSpec,
    chartColorPalette: isPlainObject(vizBlock.colors?.palette)
      ? { ...cloneDeep(DEFAULT_CHART_COLOR_PALETTE), ...cloneDeep(vizBlock.colors.palette) }
      : cloneDeep(DEFAULT_CHART_COLOR_PALETTE),
    customChart: baseCustomChart,
    options: baseOptions,
    fields: finalFields,
    filters: specFilters,
    selectedType: resolvedType,
    combine: isDualAxis,
    marksList: baseMarksList,
    activeMark: activeMarkId,
    scripts: baseScripts,
    properties: baseProperties,
    reportData: {},
    cellMenuData: null,
    ...(preserve.version !== undefined ? { version: preserve.version } : {}),
    ...(preserve.customColumnData ? { customColumnData: cloneDeep(preserve.customColumnData) } : {}),
    ...(preserve.appliedDbfs ? { appliedDbfs: cloneDeep(preserve.appliedDbfs) } : {}),
  };

  if (activeReport?.instantSemantic) {
    transformedSpec.instantSemantic = {
      ...activeReport.instantSemantic,
      reportModel: parsedModel,
    };
  }

  return transformedSpec;
};

export const hasModelRemappedReferences = (parsedModel = {}, transformedSpec = {}) => {
  if (!isPlainObject(parsedModel) || !isPlainObject(transformedSpec)) return false;
  const legacyShelfIds = parsedModel?.viz_model?.marks?.shelfFieldIds;
  if (isPlainObject(legacyShelfIds)) {
    const transformedIds = new Set(
      (Array.isArray(transformedSpec.fields) ? transformedSpec.fields : [])
        .map((f) => f?.id)
        .filter(Boolean),
    );
    if (Object.values(legacyShelfIds).some((id) => id && !transformedIds.has(id))) {
      return true;
    }
  }
  const preserve = decodePreservePayload(parsedModel._preserve);
  if (
    preserve?.stylesId
    && transformedSpec.stylesId
    && preserve.stylesId !== transformedSpec.stylesId
  ) {
    return true;
  }
  return false;
};

export const applyModelToEmptyReport = (activeReport = {}, parsedModel = {}) => {
  const transformed = transformReportModelToSpec(parsedModel, activeReport, {});
  const model = normalizeIncomingModel(parsedModel);
  if (!model.visualization?.type && !isPlainObject(parsedModel?.viz_model?.chart)) {
    transformed.selectedType = "";
  }
  return transformed;
};
