import { cloneDeep, omit } from "lodash-es";
import { unwrapStatePayload } from "../../common/json-editor";
import i18n from "../../../i18n";

// Runtime / session key that must not be overwritten from raw JSON
export const REPORT_JSON_PROTECTED_KEYS = [
  "id",
  "active",
  "mode",
  // "metadata",
  "metadataLoading",
  "hreportLoading",
  // "functions",
  // "databaseFunctions",
  // "dateFunctions",
  "reportData",
  "defaultValueDisplayMap",
  "editingField",
  "sqlString",
  "cellMenuData",
  "reportInfo",
  "saveAs",
  "cube",
  "isDrillthroughActive",
  "tableFilters",
  "activeTool",
  "isCube",
  "message",
  "user",
  "requestId",
  "isAborted",
  "generateQuery",
  "getFormData",
  "refresh",
  "printFormat",
  "isPrintMode",
  "loadState",
  "undoRedoAction",
];

export const METADATA_MISMATCH_MESSAGE =
  "Columns/rows do not match the connected metadata (column IDs or database).";

const getEditableReportState = (reportState = {}) =>
  cloneDeep(omit(reportState, REPORT_JSON_PROTECTED_KEYS));

export const buildReportJsonDocument = (reportState = {}) => {
  const reportJson = getEditableReportState(reportState);
  if (typeof reportState?.reportInfo?.reportName === "string") {
    reportJson.reportName = reportState.reportInfo.reportName;
  }
  return reportJson;
};

export const serializeReportJson = (activeReport) =>
  JSON.stringify(buildReportJsonDocument(activeReport), null, 2);

export const parseReportJsonText = (rawJsonText) => {
  if (!rawJsonText?.trim()) {
    return {};
  }
  const reportState = unwrapStatePayload(JSON.parse(rawJsonText));
  if (
    !reportState ||
    typeof reportState !== "object" ||
    Array.isArray(reportState)
  ) {
    throw new Error("JSON must be an object");
  }
  return reportState;
};

export const mergeReportJsonIntoReport = (
  activeReport,
  parsedReportState = {},
) => {
  const { reportName, ...editableReportState } =
    getEditableReportState(parsedReportState);
  const mergedReport = {
    ...activeReport,
    ...editableReportState,
    reportData: {},
    cellMenuData: null,
  };

  if (
    Object.prototype.hasOwnProperty.call(parsedReportState, "reportName") &&
    typeof reportName === "string" &&
    !activeReport?.reportInfo?.uuid
  ) {
    mergedReport.reportInfo = {
      ...(activeReport?.reportInfo || {}),
      reportName,
    };
  }

  return mergedReport;
};

const DEFAULT_REPORT_OPTIONS = {
  sample: "sample",
  limitBy: 50,
  prependTableNameToAlias: false,
};

export const normalizeReportForFetch = (report = {}, user = {}) => ({
  ...report,
  user,
  fields: Array.isArray(report.fields) ? report.fields : [],
  filters: Array.isArray(report.filters) ? report.filters : [],
  marksList: Array.isArray(report.marksList) ? report.marksList : [],
  scripts: Array.isArray(report.scripts) ? report.scripts : [],
  analytics: Array.isArray(report.analytics) ? report.analytics : [],
  options: {
    ...DEFAULT_REPORT_OPTIONS,
    ...(report.options && typeof report.options === "object"
      ? report.options
      : {}),
  },
  selectedType: report.selectedType || "Table",
});

const shouldSkipMetadataMatch = (field = {}) =>
  Boolean(
    field.custom ||
      field.custom_frontend_field ||
      field.genre === "custom-formula" ||
      field.addedAs === "measure_field" ||
      field.addedAs === "drillthrough_field",
  );

const getFieldLabel = (field = {}) =>
  field.label || field.alias || field.column || field.columnName || "field";

const getConnectedDatabaseNames = (metadata = {}) => {
  const names = new Set();
  if (metadata.name) {
    names.add(String(metadata.name));
  }
  Object.values(metadata.tables || {}).forEach((table) => {
    if (table?.dataSourceName) {
      names.add(String(table.dataSourceName));
    }
    if (table?.databaseName) {
      names.add(String(table.databaseName));
    }
  });
  return names;
};

const findMetadataColumn = (metadata, field = {}) => {
  const tables = metadata?.tables;
  if (!tables || typeof tables !== "object") {
    return null;
  }

  const columnId = String(field.columnID ?? field.columnId ?? "").trim();
  if (columnId) {
    for (const table of Object.values(tables)) {
      for (const column of Object.values(table?.columns || {})) {
        if (String(column?.id ?? "") === columnId) {
          return { table, column };
        }
      }
    }
  }

  const qualified = String(
    field.column || field.fullyQualifiedColumn || "",
  ).trim();
  if (!qualified.includes(".")) {
    return null;
  }
  const [tableName, ...columnParts] = qualified.split(".");
  const columnName = columnParts.join(".");
  const table =
    tables[tableName] ||
    Object.values(tables).find(
      (entry) => entry?.name === tableName || entry?.alias === tableName,
    );
  if (!table?.columns) {
    return null;
  }
  if (table.columns[columnName]) {
    return { table, column: table.columns[columnName] };
  }
  const column = Object.values(table.columns).find(
    (entry) =>
      entry?.name === columnName ||
      entry?.alias === columnName ||
      `${table.name}.${entry?.name}` === qualified ||
      `${table.name}.${entry?.alias}` === qualified,
  );
  return column ? { table, column } : null;
};

const getFieldTableName = (field = {}) => {
  const columnValue = field.column || field.fullyQualifiedColumn || "";
  const qualified = typeof columnValue === "string" ? columnValue.trim() : "";
  if (qualified.includes(".")) {
    return qualified.split(".")[0];
  }
  return String(field.tableName || field.table || "").trim();
};

const isTableInMetadata = (metadata, tableName) => {
  if (!tableName) return false;
  const tables = metadata?.tables || {};
  if (tables[tableName]) return true;
  return Object.values(tables).some(
    (table) => table?.name === tableName || table?.alias === tableName,
  );
};

const fieldDatabaseMatchesMetadata = (field, metadata, matched) => {
  const fieldDatabase = String(
    field.databaseName || field.columnDatabase || "",
  ).trim();
  if (!fieldDatabase) {
    return true;
  }
  const connectedNames = getConnectedDatabaseNames(metadata);
  if (connectedNames.has(fieldDatabase)) {
    return true;
  }
  const matchedTableDb = String(
    matched?.table?.dataSourceName ||
      matched?.table?.databaseName ||
      metadata?.name ||
      "",
  ).trim();
  return matchedTableDb === fieldDatabase;
};

// Validate column/row fields against the connected metadatas/// fetchData should run or a canvas/toast mismatch message
export const getReportJsonFetchDecision = (report = {}) => {
  if (!report?.metadata) {
    return {
      shouldFetch: false,
      reason: "no-metadata",
      message: i18n.t("reportTranslation:METADATA_NOT_FOUND"),
      mismatchedFields: [],
      restrictedFields: [],
    };
  }

  const fields = Array.isArray(report.fields) ? report.fields : [];
  const columnAndRowFields = fields.filter((field) =>
    ["column", "row"].includes(field?.addedAs),
  );

  if (!columnAndRowFields.length) {
    return {
      shouldFetch: false,
      reason: "no-fields",
      message:
        i18n.t("reportTranslation:JSON_APPLIED_GENERATE_DATA"),
      mismatchedFields: [],
      restrictedFields: [],
    };
  }

  const mismatchedFields = [];
  const restrictedFields = [];
  columnAndRowFields.forEach((field) => {
    if (shouldSkipMetadataMatch(field)) {
      return;
    }
    const matched = findMetadataColumn(report.metadata, field);
    if (!matched) {
      // Metadata is user-scoped under security. A missing table means the
      // field is not visible to this user, not that the report JSON is broken.
      const tableName = getFieldTableName(field);
      if (tableName && !isTableInMetadata(report.metadata, tableName)) {
        restrictedFields.push(getFieldLabel(field));
      } else {
        mismatchedFields.push(getFieldLabel(field));
      }
      return;
    }
    if (!fieldDatabaseMatchesMetadata(field, report.metadata, matched)) {
      mismatchedFields.push(getFieldLabel(field));
    }
  });

  if (mismatchedFields.length) {
    return {
      shouldFetch: false,
      reason: "metadata-mismatch",
      message: METADATA_MISMATCH_MESSAGE,
      mismatchedFields,
      restrictedFields: [],
    };
  }

  if (restrictedFields.length) {
    const names = [...new Set(restrictedFields)];
    return {
      shouldFetch: false,
      reason: "restricted-table",
      message: i18n.t("reportTranslation:TABLE_COLUMN_NOT_AVAILABLE"),
      mismatchedFields: [],
      restrictedFields: names,
    };
  }

  return {
    shouldFetch: true,
    reason: "matched",
    message: "",
    mismatchedFields: [],
    restrictedFields: [],
  };
};

export const canFetchReportFromJson = (report = {}) =>
  getReportJsonFetchDecision(report).shouldFetch;

export const buildInvalidReportData = (message = METADATA_MISMATCH_MESSAGE) => ({
  invalid: true,
  message,
  data: [],
  loading: false,
});

export const buildMetadataMismatchReportData = (message = METADATA_MISMATCH_MESSAGE) =>
  buildInvalidReportData(message);
