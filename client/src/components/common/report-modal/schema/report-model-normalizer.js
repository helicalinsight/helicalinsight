import { cloneDeep } from "lodash";
import {
  REPORT_MODEL_SCHEMA_VERSION,
  isPlainObject,
  isUnifiedReportModel,
} from "./unified-report-schema";

const normalizeChartEncodingsAxes = (encodings) => {
  if (!isPlainObject(encodings)) return encodings;
  const next = { ...encodings };
  if (next["x-axis"] === undefined && next.x !== undefined) {
    next["x-axis"] = next.x;
  }
  if (next["y-axis"] === undefined && next.y !== undefined) {
    next["y-axis"] = next.y;
  }
  delete next.x;
  delete next.y;
  return next;
};

const normalizeElementAxisEncodings = (el) => {
  if (!isPlainObject(el)) return el;
  const next = { ...el };

  const rawXAxis = next["x-axis"] !== undefined ? next["x-axis"] : next.x;
  const rawYAxis = next["y-axis"] !== undefined ? next["y-axis"] : next.y;
  delete next["x-axis"];
  delete next.x;
  delete next["y-axis"];
  delete next.y;

  if (isPlainObject(next.encodings)) {
    next.encodings = normalizeChartEncodingsAxes(next.encodings);
  } else if (next.encodings === undefined && (rawXAxis !== undefined || rawYAxis !== undefined)) {
    next.encodings = {};
  }

  if (isPlainObject(next.encodings)) {
    if (next.encodings["x-axis"] === undefined && rawXAxis !== undefined) {
      next.encodings["x-axis"] = rawXAxis;
    }
    if (next.encodings["y-axis"] === undefined && rawYAxis !== undefined) {
      next.encodings["y-axis"] = rawYAxis;
    }
  }

  if (Array.isArray(next.series)) {
    next.series = next.series.map((s) => {
      if (!isPlainObject(s) || !isPlainObject(s.encodings)) return s;
      return {
        ...s,
        encodings: normalizeChartEncodingsAxes(s.encodings),
      };
    });
  }

  return next;
};

/**
 * Recursively removes keys with `undefined` values while preserving nulls and arrays.
 */
export const stripUndefinedDeep = (value) => {
  if (value === undefined) return undefined;
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item));
  }
  if (isPlainObject(value)) {
    const out = {};
    Object.entries(value).forEach(([k, v]) => {
      const cleaned = stripUndefinedDeep(v);
      if (cleaned !== undefined) {
        out[k] = cleaned;
      }
    });
    return out;
  }
  return value;
};

/**
 * Normalizes any parsed Report Model input into either:
 * - `{ format: "unified", model: { model: ... } }`
 * - `{ format: "instant-bi" | "hreport-v2", raw: parsed }` for legacy inputs
 */
export const normalizeUnifiedModelInput = (rawParsed, defaultProfile = "minimal") => {
  if (!isPlainObject(rawParsed)) {
    return { format: "invalid", raw: rawParsed };
  }

  // Legacy Instant BI model (`viz_model` / `data_model`)
  if (isPlainObject(rawParsed.viz_model) || isPlainObject(rawParsed.data_model)) {
    return { format: "instant-bi", raw: cloneDeep(rawParsed) };
  }

  // Canonical Isomorphic model (`{ model: { ... } }` or unwrapped isomorphic shape)
  if (isUnifiedReportModel(rawParsed)) {
    const rawInner = isPlainObject(rawParsed.model) ? rawParsed.model : rawParsed;
    const inner = cloneDeep(rawInner);

    if (inner.version === undefined) inner.version = REPORT_MODEL_SCHEMA_VERSION;
    if (inner.type === undefined) inner.type = "report";
    if (inner.profile === undefined) inner.profile = defaultProfile;

    if (inner.advance === undefined && isPlainObject(inner.advanced)) {
      inner.advance = inner.advanced;
      delete inner.advanced;
    }

    if (isPlainObject(inner.data)) {
      // Keep `data.query` as-is when string (SQL or named query ref).
      // Only support legacy object form `data.query: { columns, rows }` as mql without injecting `data.mode`.
      if (isPlainObject(inner.data.query) && !isPlainObject(inner.data.mql)) {
        inner.data.mql = cloneDeep(inner.data.query);
        delete inner.data.query;
      }
    }

    if (Array.isArray(inner.filters)) {
      inner.filters = inner.filters.map((flt) => {
        if (!isPlainObject(flt)) return flt;
        const next = { ...flt };
        if (next.values === undefined && next.value !== undefined) {
          next.values = Array.isArray(next.value) ? next.value : [next.value];
          delete next.value;
        }
        return next;
      });
    }

    if (Array.isArray(inner.bands)) {
      inner.bands = inner.bands.map((band) => {
        if (!isPlainObject(band) || !Array.isArray(band.elements)) return band;
        return {
          ...band,
          elements: band.elements.map(normalizeElementAxisEncodings),
        };
      });
    }

    return {
      format: "unified",
      model: { model: stripUndefinedDeep(inner) },
    };
  }

  // Legacy unwrapped HReport v2 model (`data` + `columns`/`rows`/`visualization`/`filters`/`advanced`)
  return { format: "hreport-v2", raw: cloneDeep(rawParsed) };
};
