import { isEmpty, omitBy } from "lodash";
import {
  CLASS_BY_MODEL_TYPE,
  FILTER_CONTROL_LABELS,
  FILTER_CONTROL_NAMES,
  MODEL_TYPE_BY_CLASS,
} from "./constants";

export const isPlainObject = (value) =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);

export const compact = (value) => {
  if (Array.isArray(value)) {
    return value
      .map(compact)
      .filter(
        (item) =>
          item !== undefined &&
          item !== null &&
          !(isPlainObject(item) && isEmpty(item))
      );
  }
  if (isPlainObject(value)) {
    const result = {};
    Object.keys(value).forEach((key) => {
      const compacted = compact(value[key]);
      if (
        compacted !== undefined &&
        compacted !== null &&
        !(isPlainObject(compacted) && isEmpty(compacted))
      ) {
        result[key] = compacted;
      }
    });
    return result;
  }
  return value;
};

export const round = (value) => Math.round(Number(value) * 100) / 100;

export const toModelType = (className) =>
  MODEL_TYPE_BY_CLASS[className] || className || "String";

export const toJavaType = (type) => {
  if (!type) return "java.lang.String";
  return CLASS_BY_MODEL_TYPE[type] || type;
};

export const isControlName = (value) =>
  FILTER_CONTROL_NAMES.includes(String(value || "").toLowerCase());

export const toModelControl = (filterType) => {
  const normalized = String(filterType || "").toLowerCase();
  if (normalized === "select" || normalized === "query based dropdown list") {
    return "select";
  }
  return filterType;
};

export const fromModelControl = (control) => {
  const normalized = String(control || "").toLowerCase();
  if (normalized === "select" || normalized === "query based dropdown list") {
    return FILTER_CONTROL_LABELS.select;
  }
  return FILTER_CONTROL_LABELS[normalized] || control;
};

export const toModelDatasource = (connectionDetails = {}) => {
  const { id, name, baseType, type } = connectionDetails || {};
  const datasource = omitBy(
    {
      id,
      name,
      type: baseType || type,
    },
    (value) => value === undefined || value === null || value === ""
  );
  return isEmpty(datasource) ? undefined : datasource;
};

export const fromModelDatasource = (datasource = {}, existing = {}) => {
  const connectionDetails = { ...(existing || {}) };
  if (datasource.id !== undefined) connectionDetails.id = datasource.id;
  if (datasource.name !== undefined) connectionDetails.name = datasource.name;
  if (datasource.type !== undefined) {
    connectionDetails.baseType = datasource.type;
  }
  if (!connectionDetails.dataSourceType) {
    connectionDetails.dataSourceType = "Managed DataSource";
  }
  if (!connectionDetails.type) connectionDetails.type = "dynamicDataSource";
  return connectionDetails;
};

export const limitEnabled = (limit, fallback = true) => {
  if (limit === false) return false;
  if (isPlainObject(limit) && limit.enabled === false) return false;
  if (limit === undefined || limit === null) return fallback;
  return true;
};
