/**
 * Canonical Isomorphic Report Schema contract shared across HReport (minimal),
 * Canned Report / HCR (detailed), and future report types (e.g., dashboard).
 */

export const REPORT_MODEL_SCHEMA_VERSION = "1.0";

export const REPORT_MODEL_SCHEMA_URL = "/schema/report-model";

export const HCR_MODEL_SCHEMA_URL = "/schema/hcr-model";

export const REPORT_MODEL_YAML_SCHEMA_DIRECTIVE = `$schema: ${REPORT_MODEL_SCHEMA_URL}`;

const REPORT_TYPES = ["report", "dashboard"];

export const REPORT_PROFILES = ["minimal", "detailed", "dashboard"];

const ALLOWED_DATA_MODES = ["query", "sql", "mql"];

export const GOG_ENCODING_CHANNELS = [
  "x-axis",
  "y-axis",
  "color",
  "size",
  "label",
  "tooltip",
  "shape",
  "detail",
];

const ALLOWED_EXPORT_FORMATS = [
  "pdf",
  "csv",
  "xls",
  "xlsx",
  "png",
  "jpg",
  "jpeg",
  "svg",
  "html",
  "docx",
  "rtf",
  "xml",
];

/**
 * Backend aggregate keys mapped to their short canonical names (`sum`, `avg`, ...),
 * shared by the SQL result field mapper and HReport report-model utils.
 */
export const AGGREGATE_KEY_TO_SHORT = {
  "db.generic.aggregate.sum": "sum",
  "db.generic.aggregate.avg": "avg",
  "db.generic.aggregate.count": "count",
  "db.generic.aggregate.min": "min",
  "db.generic.aggregate.max": "max",
  "db.generic.aggregate.distinct": "distinct",
};

export const CANONICAL_MODEL_ROOT_KEYS = [
  "version",
  "name",
  "type",
  "profile",
  "theme",
  "dependency",
  "data",
  "filters",
  "filterExpression",
  "layout",
  "groups",
  "bands",
  "advance",
  "export",
  "extensions",
];

/**
 * Internal-only model keys. They round-trip through Copy/Apply but are never shown in the
 * editor, IntelliSense suggestions, hover, diagnostics, or the schema documentation.
 */
export const HIDDEN_MODEL_KEYS = ["_preserve"];

const ALLOWED_FILTER_TYPES = [
  "select",
  "multi-select",
  "single-select",
  "date",
  "date-time",
  "date-range",
  "date-time-range",
  "input",
  "range",
];

export const ALLOWED_BAND_NAMES = [
  "Minimal",
  "title",
  "pageHeader",
  "columnHeader",
  "header",
  "groupHeader",
  "detail",
  "groupFooter",
  "columnFooter",
  "pageFooter",
  "lastPageFooter",
  "footer",
  "summary",
  "noData",
  "floating",
];

export const DYNAMIC_GROUP_BAND_PATTERN = /^group_.+_(header|footer)$/;

export const isDynamicGroupBandName = (name) =>
  typeof name === "string" && DYNAMIC_GROUP_BAND_PATTERN.test(name);

export const PROFILE_CAPABILITIES = {
  minimal: {
    profile: "minimal",
    label: "Minimal",
    layoutMode: "flow",
    sections: ["identity", "theme", "dependency", "data", "filters", "layout", "bands", "advance", "export"],
    allowedDataModes: ["query", "sql", "mql"],
    allowedBands: ["header", "Minimal", "detail", "footer"],
    requirePageSetup: false,
    allowElementPositioning: false,
  },
  detailed: {
    profile: "detailed",
    label: "Detailed",
    layoutMode: "paginated",
    sections: ["data", "filters", "layout", "bands"],
    allowedDataModes: ["query", "sql", "mql"],
    allowedBands: [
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
    ],
    legacyBandAliases: ["header", "footer", "groupHeader", "groupFooter"],
    allowDataArray: true,
    allowDynamicGroupBands: true,
    requirePageSetup: true,
    allowElementPositioning: true,
  },
  dashboard: {
    profile: "dashboard",
    label: "Dashboard",
    layoutMode: "grid",
    sections: ["identity", "theme", "dependency", "data", "filters", "layout", "bands", "export", "extensions"],
    allowedDataModes: ["query", "sql", "mql"],
    allowedBands: ["header", "detail", "footer"],
    requirePageSetup: false,
    allowElementPositioning: true,
  },
};

export const isPlainObject = (val) =>
  Boolean(val) && typeof val === "object" && !Array.isArray(val);

// ---------------------------------------------------------------------------
// Base64 / hidden `_preserve` delta codec, shared by the Report Modal serializer
// and HReport report-model utils (this module has no imports, so both can use it).
// ---------------------------------------------------------------------------

/**
 * Encodes a UTF-8 string as base64 (browser `btoa`, falling back to Node `Buffer` in Jest).
 */
export const encodeBase64 = (value = "") => {
  const str = String(value || "");
  if (!str) return "";
  try {
    if (typeof btoa === "function") {
      return btoa(unescape(encodeURIComponent(str)));
    }
  } catch {
    // Fallback to Buffer in Node/Jest.
  }
  if (typeof Buffer !== "undefined") {
    return Buffer.from(str, "utf8").toString("base64");
  }
  return "";
};

/**
 * Decodes a base64 string back to UTF-8 (browser `atob`, falling back to Node `Buffer` in Jest).
 */
export const decodeBase64 = (value = "") => {
  const str = String(value || "");
  if (!str) return "";
  try {
    if (typeof atob === "function") {
      return decodeURIComponent(escape(atob(str)));
    }
  } catch {
    try {
      if (typeof atob === "function") return atob(str);
    } catch {
      // Fallback to Buffer.
    }
  }
  if (typeof Buffer !== "undefined") {
    return Buffer.from(str, "base64").toString("utf8");
  }
  return "";
};

/**
 * Encodes a sparse internal preservation delta object as base64 JSON.
 */
export const encodePreserveDelta = (obj) => {
  if (!isPlainObject(obj) || !Object.keys(obj).length) return "";
  return encodeBase64(JSON.stringify(obj));
};

/**
 * Decodes a base64 JSON preservation delta string back into a plain object.
 */
export const decodePreserveDelta = (raw) => {
  if (!raw) return null;
  if (isPlainObject(raw)) return raw;
  if (typeof raw !== "string" || !raw.trim()) return null;
  try {
    const decoded = decodeBase64(raw.trim());
    const parsed = JSON.parse(decoded);
    return isPlainObject(parsed) ? parsed : null;
  } catch {
    return null;
  }
};

/**
 * Validates an identity value (model.type / model.profile) against the supported values and,
 * when an adapter locks it via a non-empty `allowedValues` list, against that list too.
 */
const validateLockedIdentityValue = (errors, field, value, supportedValues, allowedValues) => {
  if (value === undefined) return;
  if (!supportedValues.includes(value)) {
    errors.push(`model.${field} "${value}" is invalid. Expected one of: ${supportedValues.join(", ")}.`);
  } else if (
    Array.isArray(allowedValues)
    && allowedValues.length
    && !allowedValues.includes(value)
  ) {
    errors.push(`model.${field} "${value}" cannot be changed. Expected: ${allowedValues.join(", ")}.`);
  }
};

export const hasMeaningfulConfigValue = (value) => {
  if (value === null || value === undefined) return false;
  if (typeof value === "string") return value.trim().length > 0;
  if (Array.isArray(value)) return value.length > 0;
  if (isPlainObject(value)) return Object.keys(value).length > 0;
  return false;
};

/**
 * Checks whether a parsed object follows the canonical Isomorphic Report Schema
 * (`{ model: { ... } }` or an unwrapped isomorphic model object with `bands`/`profile`).
 */
export const isUnifiedReportModel = (obj) => {
  if (!isPlainObject(obj)) return false;
  if (isPlainObject(obj.model)) return true;
  return Boolean(
    (obj.version || obj.profile)
    && (Array.isArray(obj.bands) || isPlainObject(obj.layout) || isPlainObject(obj.data)),
  );
};

/**
 * Extracts the inner model object from a wrapped `{ model: ... }` or unwrapped input.
 */
const unwrapModelEnvelope = (input) => {
  if (!isPlainObject(input)) return {};
  return isPlainObject(input.model) ? input.model : input;
};

/**
 * Checks whether a query string is an inline SQL statement (`SELECT ...` or `WITH ...`).
 */
export const isSqlQueryString = (value) =>
  typeof value === "string" && /^\s*(SELECT|WITH)\b/i.test(value);

/**
 * Infers the data query strategy (`mql`, `sql`, or `query`) from a `model.data` block.
 */
const inferDataMode = (data = {}) => {
  if (!isPlainObject(data)) return "query";
  if (typeof data.mode === "string" && ALLOWED_DATA_MODES.includes(data.mode)) {
    return data.mode;
  }
  if (isPlainObject(data.mql)) return "mql";
  if (typeof data.sql === "string" && data.sql.trim()) return "sql";
  if (isSqlQueryString(data.query)) {
    return "sql";
  }
  return "query";
};

/**
 * Returns capability configuration for a given profile name.
 */
const getProfileCapabilities = (profile = "minimal") =>
  PROFILE_CAPABILITIES[profile] || PROFILE_CAPABILITIES.minimal;

/**
 * Validates an Isomorphic Report Model against the shared contract and active profile rules.
 */
export const validateUnifiedReportModel = (input, options = {}) => {
  const errors = [];
  const warnings = [];

  if (!isPlainObject(input)) {
    return {
      valid: false,
      errors: ["Report model must be an object."],
      warnings,
      profile: options.defaultProfile || "minimal",
    };
  }

  const m = unwrapModelEnvelope(input);
  if (!Object.keys(m).length) {
    return {
      valid: false,
      errors: ["Report model cannot be empty."],
      warnings,
      profile: options.defaultProfile || "minimal",
    };
  }

  if (m.version !== undefined && typeof m.version !== "string" && typeof m.version !== "number") {
    errors.push("model.version must be a string.");
  }

  validateLockedIdentityValue(errors, "type", m.type, REPORT_TYPES, options.allowedTypes);

  const profile = m.profile || options.defaultProfile || "minimal";
  validateLockedIdentityValue(errors, "profile", m.profile, REPORT_PROFILES, options.allowedProfiles);

  const capabilities = getProfileCapabilities(profile);

  // Optional root-level theme, dependency, and export validation
  if (
    m.theme !== undefined
    && m.theme !== null
    && !isPlainObject(m.theme)
    && typeof m.theme !== "string"
  ) {
    errors.push("model.theme must be an object, string, or null.");
  }
  if (m.dependency !== undefined && !isPlainObject(m.dependency)) {
    errors.push("model.dependency must be an object.");
  }
  if (
    m.export !== undefined
    && m.export !== null
    && !isPlainObject(m.export)
    && !Array.isArray(m.export)
    && typeof m.export !== "string"
  ) {
    errors.push("model.export must be an object, array, string, or null.");
  } else if (isPlainObject(m.export) && typeof m.export.format === "string" && m.export.format.trim()) {
    const fmt = m.export.format.trim().toLowerCase();
    if (!ALLOWED_EXPORT_FORMATS.includes(fmt)) {
      warnings.push(`model.export.format "${m.export.format}" is outside standard export formats.`);
    }
  }

  const validateDataFields = (fields, prefix) => {
    if (fields === undefined) return;
    if (!Array.isArray(fields)) {
      errors.push(`${prefix}.fields must be an array.`);
      return;
    }
    fields.forEach((f, idx) => {
      if (!isPlainObject(f) || !String(f.name || "").trim()) {
        errors.push(`${prefix}.fields[${idx}].name is required.`);
      }
    });
  };

  // Data validation (detailed/HCR models may use an array of datasets).
  if (m.data !== undefined && !Array.isArray(m.data) && !isPlainObject(m.data)) {
    errors.push("model.data must be an object or an array.");
  } else if (Array.isArray(m.data)) {
    if (!capabilities.allowDataArray) {
      errors.push(`model.data must be an object for profile "${profile}".`);
    }
    m.data.forEach((dataset, idx) => {
      if (!isPlainObject(dataset)) {
        errors.push(`model.data[${idx}] must be an object.`);
        return;
      }
      if (!String(dataset.id || dataset.name || "").trim()) {
        errors.push(`model.data[${idx}] must specify id or name.`);
      }
      if (
        dataset.query !== undefined
        && typeof dataset.query !== "string"
        && !isPlainObject(dataset.query)
      ) {
        errors.push(`model.data[${idx}].query must be a string or object.`);
      }
      validateDataFields(dataset.fields, `model.data[${idx}]`);
      if (dataset.calculations !== undefined && !Array.isArray(dataset.calculations)) {
        errors.push(`model.data[${idx}].calculations must be an array.`);
      }
    });
  } else if (isPlainObject(m.data)) {
    if (
      m.data.query !== undefined
      && typeof m.data.query !== "string"
      && !isPlainObject(m.data.query)
    ) {
      errors.push("model.data.query must be a string or object.");
    }
    if (m.data.mode !== undefined) {
      const mode = inferDataMode(m.data);
      if (!capabilities.allowedDataModes.includes(mode)) {
        warnings.push(`Data mode "${mode}" is outside recommended modes for profile "${profile}".`);
      }
    }
    validateDataFields(m.data.fields, "model.data");
    if (m.data.calculations !== undefined && !Array.isArray(m.data.calculations)) {
      errors.push("model.data.calculations must be an array.");
    }
    if (m.data.datasets !== undefined && !Array.isArray(m.data.datasets)) {
      errors.push("model.data.datasets must be an array.");
    }
  }

  // Filters validation
  if (m.filters !== undefined) {
    if (!Array.isArray(m.filters)) {
      errors.push("model.filters must be an array.");
    } else {
      m.filters.forEach((flt, idx) => {
        if (!isPlainObject(flt)) {
          errors.push(`model.filters[${idx}] must be an object.`);
          return;
        }
        const hasIdentifier = Boolean(
          String(flt.id || flt.field || flt.name || flt.label || "").trim(),
        );
        if (!hasIdentifier) {
          errors.push(`model.filters[${idx}] must specify id, field, or label.`);
        }
        if (flt.type !== undefined && !ALLOWED_FILTER_TYPES.includes(flt.type)) {
          warnings.push(`model.filters[${idx}].type "${flt.type}" is non-standard.`);
        }
      });
    }
  }

  // Groups validation
  const groupIds = new Set();
  if (m.groups !== undefined) {
    if (!Array.isArray(m.groups)) {
      errors.push("model.groups must be an array.");
    } else {
      m.groups.forEach((grp, idx) => {
        if (!isPlainObject(grp) || !String(grp.id || grp.name || "").trim()) {
          errors.push(`model.groups[${idx}] must specify id or name.`);
        } else {
          if (grp.id) groupIds.add(String(grp.id));
          if (grp.name) groupIds.add(String(grp.name));
        }
      });
    }
  }

  // Layout validation
  if (m.layout !== undefined) {
    if (!isPlainObject(m.layout)) {
      errors.push("model.layout must be an object.");
    } else if (isPlainObject(m.layout.page)) {
      const { orientation, margins } = m.layout.page;
      if (
        orientation !== undefined
        && !["portrait", "landscape"].includes(String(orientation).toLowerCase())
      ) {
        errors.push(`model.layout.page.orientation "${orientation}" must be portrait or landscape.`);
      }
      if (margins !== undefined && !isPlainObject(margins)) {
        errors.push("model.layout.page.margins must be an object.");
      }
    }
  }

  // Bands & elements validation
  if (m.bands !== undefined) {
    if (!Array.isArray(m.bands)) {
      errors.push("model.bands must be an array.");
    } else {
      m.bands.forEach((band, bIdx) => {
        if (!isPlainObject(band) || !String(band.name || "").trim()) {
          errors.push(`model.bands[${bIdx}].name is required.`);
          return;
        }
        const dynamicGroupBand = isDynamicGroupBandName(band.name);
        const allowedByProfile =
          capabilities.allowedBands.includes(band.name)
          || capabilities.legacyBandAliases?.includes(band.name)
          || (dynamicGroupBand && capabilities.allowDynamicGroupBands);
        if (!ALLOWED_BAND_NAMES.includes(band.name) && !dynamicGroupBand) {
          errors.push(`model.bands[${bIdx}].name "${band.name}" is not a recognized band.`);
        } else if (!allowedByProfile) {
          warnings.push(`Band "${band.name}" is outside standard bands for profile "${profile}".`);
        }
        if (band.groupRef && groupIds.size > 0 && !groupIds.has(String(band.groupRef))) {
          errors.push(`model.bands[${bIdx}].groupRef "${band.groupRef}" does not match any group.`);
        }
        if (band.elements !== undefined) {
          if (!Array.isArray(band.elements)) {
            errors.push(`model.bands[${bIdx}].elements must be an array.`);
          } else {
            band.elements.forEach((el, eIdx) => {
              if (!isPlainObject(el) || !String(el.type || "").trim()) {
                errors.push(`model.bands[${bIdx}].elements[${eIdx}].type is required.`);
                return;
              }
              if (el.type === "field" && !String(el.field || "").trim()) {
                errors.push(`model.bands[${bIdx}].elements[${eIdx}].field is required for type "field".`);
              }
              if (el.encodings !== undefined && !isPlainObject(el.encodings)) {
                errors.push(`model.bands[${bIdx}].elements[${eIdx}].encodings must be an object.`);
              }
              if (el.series !== undefined) {
                if (!Array.isArray(el.series)) {
                  errors.push(`model.bands[${bIdx}].elements[${eIdx}].series must be an array.`);
                } else {
                  el.series.forEach((s, sIdx) => {
                    if (isPlainObject(s) && s.encodings !== undefined && !isPlainObject(s.encodings)) {
                      errors.push(
                        `model.bands[${bIdx}].elements[${eIdx}].series[${sIdx}].encodings must be an object.`,
                      );
                    }
                  });
                }
              }
            });
          }
        }
      });
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    profile,
  };
};

// ---------------------------------------------------------------------------
// Visualization Registry: single source of truth for canonical visualization
// types (`bands[].elements[].type`), their HReport `selectedType` /
// `subVizType` mapping, HReport families and adapter type groups.
// Adding a visualization type normally needs one entry in VISUALIZATION_TYPES,
// a sub-type entry in its family's `subVizToType` (when the reverse mapping
// differs from the default), and the type in the schema enum
// (`public/schema/report-model.md`).
// ---------------------------------------------------------------------------

/**
 * Canonical visualization types, in schema order.
 * - `type`: canonical name used in the Report Model (case-insensitive lookup,
 *   ignoring spaces, `_` and `-`).
 * - `specType` / `subVizType`: HReport `selectedType` and default `subVizType`.
 * - `isTrend`: HReport Card rendered as a trend card.
 * - `tableLike`: rendered as a table, so it carries no x/y GoG encodings.
 */
export const VISUALIZATION_TYPES = [
  { type: "table", specType: "Table", subVizType: "", tableLike: true },
  { type: "gridTable", specType: "S2Chart", subVizType: "", tableLike: true },
  { type: "s2", specType: "S2Chart", subVizType: "" },
  { type: "s2Chart", specType: "S2Chart", subVizType: "" },
  { type: "bar", specType: "Antcharts", subVizType: "bar" },
  { type: "line", specType: "Antcharts", subVizType: "line" },
  { type: "area", specType: "Antcharts", subVizType: "area" },
  { type: "point", specType: "Antcharts", subVizType: "point" },
  { type: "scatter", specType: "Antcharts", subVizType: "point" },
  { type: "pie", specType: "Antcharts", subVizType: "arc" },
  { type: "arc", specType: "Antcharts", subVizType: "arc" },
  { type: "doughnut", specType: "Antcharts", subVizType: "doughnut" },
  { type: "donut", specType: "Antcharts", subVizType: "doughnut" },
  { type: "waterfall", specType: "Antcharts", subVizType: "waterfall" },
  { type: "radar", specType: "Antcharts", subVizType: "radar" },
  { type: "progress", specType: "Antcharts", subVizType: "progress" },
  { type: "relation", specType: "Antcharts", subVizType: "relation" },
  { type: "treemap", specType: "Antcharts", subVizType: "relation" },
  { type: "calendar", specType: "Antcharts", subVizType: "calendar" },
  { type: "wordCloud", specType: "Antcharts", subVizType: "text" },
  { type: "chart", specType: "Antcharts", subVizType: "bar" },
  { type: "antcharts", specType: "Antcharts", subVizType: "bar" },
  { type: "gridChart", specType: "GridChart", subVizType: "" },
  { type: "gridBar", specType: "GridChart", subVizType: "bar" },
  { type: "gridLine", specType: "GridChart", subVizType: "line" },
  { type: "gridArea", specType: "GridChart", subVizType: "area" },
  { type: "gridPoint", specType: "GridChart", subVizType: "point" },
  { type: "gridTick", specType: "GridChart", subVizType: "tick" },
  { type: "gridPie", specType: "GridChart", subVizType: "arc" },
  { type: "gridArc", specType: "GridChart", subVizType: "arc" },
  { type: "gridDoughnut", specType: "GridChart", subVizType: "doughnut" },
  { type: "gridHeatmap", specType: "GridChart", subVizType: "heatmap" },
  { type: "gridText", specType: "GridChart", subVizType: "text" },
  { type: "card", specType: "Card", subVizType: "bar" },
  { type: "kpi", specType: "Card", subVizType: "bar" },
  { type: "trendCard", specType: "Card", subVizType: "table", isTrend: true },
  { type: "map", specType: "MapChart", subVizType: "point" },
  { type: "mapChart", specType: "MapChart", subVizType: "point" },
  { type: "mapPoint", specType: "MapChart", subVizType: "point" },
  { type: "mapLine", specType: "MapChart", subVizType: "line" },
  { type: "mapHeatmap", specType: "MapChart", subVizType: "heatmap" },
  { type: "vf", specType: "VF", subVizType: "point" },
  { type: "pivot", specType: "SyncChart", subVizType: "", tableLike: true },
  { type: "syncChart", specType: "SyncChart", subVizType: "" },
  { type: "antCard", specType: "Ant_Card", subVizType: "" },
];

/**
 * Non-visual band element types allowed by the schema next to visualizations.
 */
export const STRUCTURAL_ELEMENT_TYPES = ["text", "field", "image", "pageBreak"];

/**
 * Element types skipped when the adapter picks the primary visualization of a
 * band. Kept exactly as the adapter has always used it.
 * Known issue: `line` is also a chart type, so a line chart that follows a
 * text element is not chosen as the primary element.
 */
export const PRIMARY_ELEMENT_SKIP_TYPES = ["text", "line", "image", "pageBreak"];

/**
 * HReport visualization families keyed by `selectedType` (spec -> canonical).
 * - `defaultType`: canonical type when `subVizType` has no own mapping.
 * - `subVizToType`: lower-cased `subVizType` -> canonical type, or null when the
 *   family has no per-sub-type mapping.
 * - `omitSubTypes`: lower-cased sub-types not echoed as `subType`.
 * - `caseSensitiveSubViz`: keep the `subVizType` text as typed (trimmed only).
 * - `resolveType`: optional family-specific override; return a result or null.
 */
export const VISUALIZATION_FAMILIES = {
  Table: {
    defaultType: "table",
    subVizToType: null,
    omitSubTypes: ["table"],
    caseSensitiveSubViz: true,
  },
  S2Chart: {
    defaultType: "gridTable",
    subVizToType: null,
    omitSubTypes: [],
    caseSensitiveSubViz: true,
  },
  Antcharts: {
    defaultType: "chart",
    subVizToType: {
      "": "bar",
      bar: "bar",
      line: "line",
      area: "area",
      point: "point",
      arc: "pie",
      pie: "pie",
      doughnut: "doughnut",
      waterfall: "waterfall",
      radar: "radar",
      progress: "progress",
      relation: "relation",
      calendar: "calendar",
      text: "wordCloud",
    },
    omitSubTypes: [],
  },
  GridChart: {
    defaultType: "gridChart",
    subVizToType: {
      "": "gridChart",
      bar: "gridBar",
      line: "gridLine",
      area: "gridArea",
      point: "gridPoint",
      tick: "gridTick",
      arc: "gridPie",
      pie: "gridPie",
      doughnut: "gridDoughnut",
      heatmap: "gridHeatmap",
      text: "gridText",
    },
    omitSubTypes: [],
  },
  Card: {
    defaultType: "card",
    subVizToType: null,
    omitSubTypes: ["bar"],
    resolveType: (normSub, lowerSub, cardProps) => {
      if (lowerSub === "table" || lowerSub === "trend" || cardProps?.isTrend) {
        return {
          type: "trendCard",
          ...(lowerSub === "trend" ? { subType: "trend" } : {}),
        };
      }
      return null;
    },
  },
  MapChart: {
    defaultType: "map",
    subVizToType: {
      "": "map",
      point: "map",
      line: "mapLine",
      heatmap: "mapHeatmap",
    },
    omitSubTypes: [],
  },
  VF: {
    defaultType: "vf",
    subVizToType: null,
    omitSubTypes: ["point"],
  },
  SyncChart: {
    defaultType: "pivot",
    subVizToType: null,
    omitSubTypes: [],
    caseSensitiveSubViz: true,
  },
  Ant_Card: {
    defaultType: "antCard",
    subVizToType: null,
    omitSubTypes: [],
  },
};

/**
 * `subVizType` values that keep their case wherever a sub-type is normalized.
 */
export const CASE_SENSITIVE_SUB_VIZ_TYPES = ["Table", "S2Chart", "VF"];

/**
 * Canonical types that are rendered as tables.
 */
export const TABLE_LIKE_VISUALIZATION_TYPES = VISUALIZATION_TYPES
  .filter((entry) => entry.tableLike)
  .map((entry) => entry.type);

/**
 * Lookup key for a canonical type: lower case without spaces, `_` or `-`.
 */
export const toVisualizationLookupKey = (type = "") =>
  String(type || "").trim().toLowerCase().replace(/[\s_-]+/g, "");

/**
 * Compact type key -> `{ selectedType, subVizType, isTrend? }`.
 */
export const VISUALIZATION_TYPE_TO_SPEC = VISUALIZATION_TYPES.reduce((acc, entry) => {
  acc[toVisualizationLookupKey(entry.type)] = {
    selectedType: entry.specType,
    subVizType: entry.subVizType,
    ...(entry.isTrend ? { isTrend: true } : {}),
  };
  return acc;
}, {});

const hasOwn = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);

/**
 * Returns the family config for an HReport `selectedType`, or null.
 */
export const getVisualizationFamily = (selectedType = "") =>
  (hasOwn(VISUALIZATION_FAMILIES, selectedType) ? VISUALIZATION_FAMILIES[selectedType] : null);

/**
 * Whether a family keeps its `subVizType` text as typed.
 */
export const isCaseSensitiveSpecType = (selectedType = "") =>
  Boolean(getVisualizationFamily(selectedType)?.caseSensitiveSubViz);

/**
 * Whether a canonical type is rendered as a table.
 */
export const isTableLikeVisualizationType = (type) =>
  TABLE_LIKE_VISUALIZATION_TYPES.includes(type);

/**
 * Resolves the canonical `{ type, subType? }` for an HReport `selectedType` and
 * an already-normalized `subVizType`. Unknown families pass through unchanged.
 */
export const resolveVisualizationTypeFromSpec = (selectedType = "", normSub = "", cardProps = {}) => {
  const lowerSub = normSub.toLowerCase();
  const family = getVisualizationFamily(selectedType);
  if (!family) {
    return selectedType ? { type: selectedType, ...(normSub ? { subType: normSub } : {}) } : {};
  }
  const override = family.resolveType ? family.resolveType(normSub, lowerSub, cardProps) : null;
  if (override) return override;
  if (family.subVizToType && lowerSub in family.subVizToType) {
    return { type: family.subVizToType[lowerSub] };
  }
  return {
    type: family.defaultType,
    ...(normSub && !family.omitSubTypes.includes(lowerSub) ? { subType: normSub } : {}),
  };
};
