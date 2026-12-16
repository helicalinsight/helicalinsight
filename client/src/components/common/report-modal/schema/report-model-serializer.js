import yaml from "js-yaml";
import { unwrapStatePayload } from "../../json-editor";
import {
  REPORT_MODEL_SCHEMA_URL,
  decodePreserveDelta,
  encodePreserveDelta,
  isPlainObject,
} from "./unified-report-schema";

const YAML_SCHEMA_DIRECTIVE_REGEX = /^\s*(?:#\s*(?:yaml-language-server:\s*)?\$schema=\S+|\$schema\s*:\s*\S+)/i;

const extractSchemaUrlFromText = (text = "") => {
  const match = String(text || "").match(/\$schema\s*[:=]\s*['"]?([^\s'"]+)['"]?/i);
  return match ? match[1] : "";
};

/**
 * Extracts a leading `$schema: ...` (or legacy `# $schema=...` / `# yaml-language-server: $schema=...`)
 * directive from YAML text if present.
 */
export const extractYamlSchemaDirective = (rawText = "") => {
  const firstLine = String(rawText || "").replace(/^\uFEFF/, "").split(/\r?\n/, 1)[0] || "";
  return YAML_SCHEMA_DIRECTIVE_REGEX.test(firstLine) ? firstLine.trim() : "";
};

/**
 * Detects whether raw editor text is JSON or YAML.
 */
export const detectModelFormat = (rawText = "") => {
  const trimmed = String(rawText || "").trim();
  if (!trimmed) return "yaml";
  return trimmed.startsWith("{") || trimmed.startsWith("[") ? "json" : "yaml";
};

/**
 * Parses YAML or JSON text into a plain object, unwrapping `{ state }` payloads if present.
 */
export const parseModelText = (rawText) => {
  const trimmed = String(rawText || "").trim();
  if (!trimmed) {
    throw new Error("Report model must be a JSON or YAML object.");
  }

  let rawParsed;
  try {
    rawParsed = JSON.parse(trimmed);
  } catch (jsonErr) {
    const loadFn = yaml?.safeLoad || yaml?.load;
    if (typeof loadFn !== "function") {
      throw jsonErr;
    }
    rawParsed = loadFn(
      trimmed,
      yaml?.JSON_SCHEMA ? { schema: yaml.JSON_SCHEMA } : undefined,
    );
  }

  const parsed = typeof unwrapStatePayload === "function"
    ? unwrapStatePayload(rawParsed)
    : rawParsed;

  if (!isPlainObject(parsed) || !Object.keys(parsed).length) {
    throw new Error("Report model must be a JSON or YAML object.");
  }
  return parsed;
};

const hasUnsupportedLiteralBlockChars = (str) => {
  for (let i = 0; i < str.length; i += 1) {
    const code = str.charCodeAt(i);
    if (
      code === 13 || // \r
      (code < 32 && code !== 9 && code !== 10) ||
      code === 127 ||
      code === 133 ||
      code === 8232 ||
      code === 8233
    ) {
      return true;
    }
  }
  return false;
};

const canSerializeAsLiteralBlock = (str) =>
  typeof str === "string"
  && str.includes("\n")
  && str.includes("\t")
  && !hasUnsupportedLiteralBlockChars(str);

/**
 * js-yaml falls back to escaped single-line double-quoted strings whenever a multiline string
 * contains literal `\t`. Replace those strings with unique placeholders before dumping and
 * splice them back as valid YAML 1.2 literal block scalars (`|-`, `|`, `|+`) so multiline SQL
 * stays readable while preserving bit-for-bit exact string equality on parse.
 */
const dumpYamlPreservingTabBlocks = (modelObj, dumpFn) => {
  const placeholders = [];
  const walk = (val) => {
    if (Array.isArray(val)) return val.map(walk);
    if (isPlainObject(val)) {
      const out = {};
      Object.entries(val).forEach(([k, v]) => {
        out[k] = walk(v);
      });
      return out;
    }
    if (canSerializeAsLiteralBlock(val)) {
      const token = `__HI_YAML_BLOCK_SCALAR_${placeholders.length}_${Math.random().toString(36).slice(2, 8)}__`;
      placeholders.push({ token, value: val });
      return token;
    }
    return val;
  };

  const prepared = walk(modelObj);
  let dumped = dumpFn(prepared, {
    noRefs: true,
    lineWidth: -1,
    skipInvalid: true,
    ...(yaml?.JSON_SCHEMA ? { schema: yaml.JSON_SCHEMA } : {}),
  });

  if (!placeholders.length) {
    return dumped;
  }

  placeholders.forEach(({ token, value }) => {
    const escapedToken = token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const tokenLineRe = new RegExp(`^([ ]*)([^\\n]*?)(['"]?)${escapedToken}\\3$`, "m");
    dumped = dumped.replace(tokenLineRe, (_match, indent, prefix) => {
      let chomp = "-";
      let body = value;
      if (value.endsWith("\n\n")) {
        chomp = "+";
        body = value.slice(0, -1);
      } else if (value.endsWith("\n")) {
        chomp = "";
        body = value.slice(0, -1);
      }
      const lines = body.split("\n");
      const firstNonEmpty = lines.find((line) => line.length > 0) || "";
      const indentIndicator = firstNonEmpty.startsWith(" ") ? "2" : "";
      const header = `|${indentIndicator}${chomp}`;
      const blockIndent = `${indent}  `;
      const renderedLines = lines
        .map((line) => (line.length > 0 ? `${blockIndent}${line}` : ""))
        .join("\n");
      return `${indent}${prefix}${header}\n${renderedLines}`;
    });
  });

  return dumped;
};

/**
 * Formats a model object as YAML or pretty JSON. Returns "" when empty.
 */
export const formatModelObject = (modelObj, format = "yaml", options = {}) => {
  if (!isPlainObject(modelObj) || Object.keys(modelObj).length === 0) {
    return "";
  }
  if (format === "yaml") {
    const dumpFn = yaml?.safeDump || yaml?.dump;
    if (typeof dumpFn === "function") {
      if (isPlainObject(modelObj.model) && options?.includeSchemaDirective !== false) {
        const { $schema: existingSchema, ...restRoot } = modelObj;
        const resolvedSchemaUrl =
          (typeof existingSchema === "string" && existingSchema.trim())
          || (typeof options?.schemaUrl === "string" && options.schemaUrl.trim())
          || extractSchemaUrlFromText(options?.schemaDirective)
          || REPORT_MODEL_SCHEMA_URL;
        const dumpedRest = dumpYamlPreservingTabBlocks(restRoot, dumpFn);
        const canEmitUnquoted =
          !/[\s#'"\r\n]/.test(resolvedSchemaUrl) && !resolvedSchemaUrl.includes(": ");
        const schemaLine = canEmitUnquoted
          ? `$schema: ${resolvedSchemaUrl}`
          : dumpYamlPreservingTabBlocks({ $schema: resolvedSchemaUrl }, dumpFn).trimEnd();
        return `${schemaLine}\n${dumpedRest}`;
      }
      return dumpYamlPreservingTabBlocks(modelObj, dumpFn);
    }
  }
  return JSON.stringify(modelObj, null, 2);
};

// `_preserve` delta codec lives in ./unified-report-schema (shared with hr-report-model-utils).
export { encodePreserveDelta, decodePreserveDelta };

/**
 * Converts a display report name into a stable lowercase kebab-case identifier.
 */
export const slugifyReportId = (name = "") =>
  String(name || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

/**
 * Extracts `_preserve` metadata and canonical `{ model }` envelope flag from a parsed model object.
 */
export const extractPreserveFromModel = (parsedModel) => {
  if (!isPlainObject(parsedModel)) {
    return {
      hasCanonicalEnvelope: false,
      hasPreserve: false,
      preserve: undefined,
    };
  }
  if (isPlainObject(parsedModel.model)) {
    const hasPreserve = Object.prototype.hasOwnProperty.call(
      parsedModel.model,
      "_preserve"
    );
    return {
      hasCanonicalEnvelope: true,
      hasPreserve,
      preserve: hasPreserve ? parsedModel.model._preserve : undefined,
    };
  }
  const hasPreserve = Object.prototype.hasOwnProperty.call(
    parsedModel,
    "_preserve"
  );
  return {
    hasCanonicalEnvelope: false,
    hasPreserve,
    preserve: hasPreserve ? parsedModel._preserve : undefined,
  };
};

/**
 * Returns a copy of `parsedModel` with `_preserve` omitted so it stays hidden in the editor UI.
 */
export const stripPreserveForEditor = (parsedModel) => {
  if (!isPlainObject(parsedModel)) return parsedModel;
  if (isPlainObject(parsedModel.model)) {
    if (!Object.prototype.hasOwnProperty.call(parsedModel.model, "_preserve")) {
      return parsedModel;
    }
    const { _preserve, ...restModel } = parsedModel.model;
    return {
      ...parsedModel,
      model: restModel,
    };
  }
  if (!Object.prototype.hasOwnProperty.call(parsedModel, "_preserve")) {
    return parsedModel;
  }
  const { _preserve, ...restRoot } = parsedModel;
  return restRoot;
};

/**
 * Merges a hidden `_preserve` value back into `parsedModel` without overwriting an explicit `_preserve`.
 */
export const mergePreserveIntoModel = (
  parsedModel,
  hiddenPreserve,
  options = {}
) => {
  if (!isPlainObject(parsedModel) || hiddenPreserve === undefined) {
    return parsedModel;
  }
  const { canonicalOnly = true } = options;
  if (isPlainObject(parsedModel.model)) {
    if (Object.prototype.hasOwnProperty.call(parsedModel.model, "_preserve")) {
      return parsedModel;
    }
    return {
      ...parsedModel,
      model: {
        ...parsedModel.model,
        _preserve: hiddenPreserve,
      },
    };
  }
  if (canonicalOnly) {
    return parsedModel;
  }
  if (Object.prototype.hasOwnProperty.call(parsedModel, "_preserve")) {
    return parsedModel;
  }
  return {
    ...parsedModel,
    _preserve: hiddenPreserve,
  };
};

/**
 * Serializes the complete model (visible edits + hidden `_preserve`) for clipboard or apply flows.
 */
export const serializeCompleteModelText = ({
  rawText = "",
  parsedModel,
  hiddenPreserve,
  hiddenPreserveCanonical = true,
  format,
} = {}) => {
  const detected = detectModelFormat(rawText);
  const targetFormat = format || detected || "yaml";
  const schemaDirective = extractYamlSchemaDirective(rawText) || undefined;
  const formatOptions = targetFormat === "yaml" && schemaDirective ? { schemaDirective } : undefined;
  let targetModel = isPlainObject(parsedModel) ? parsedModel : null;

  if (!targetModel && typeof rawText === "string" && rawText.trim()) {
    try {
      const parsed = parseModelText(rawText);
      if (isPlainObject(parsed)) {
        targetModel = parsed;
      }
    } catch {
      // Fall back to returning rawText unchanged when unparseable.
    }
  }

  if (!targetModel) {
    return String(rawText || "");
  }

  const isCanonical = isPlainObject(targetModel.model);
  if (!isCanonical && (hiddenPreserve === undefined || hiddenPreserveCanonical)) {
    // Preserve raw legacy unwrapped YAML/JSON (including comments) when not injecting legacy _preserve.
    if (typeof rawText === "string" && rawText.trim() && (!format || detected === targetFormat)) {
      return rawText;
    }
    return formatModelObject(targetModel, targetFormat, formatOptions);
  }

  if (isCanonical && !hiddenPreserveCanonical) {
    return formatModelObject(targetModel, targetFormat, formatOptions);
  }

  const completeModel = mergePreserveIntoModel(targetModel, hiddenPreserve, {
    canonicalOnly: hiddenPreserveCanonical,
  });
  return formatModelObject(completeModel, targetFormat, formatOptions);
};

// Matches a `_preserve` key (YAML or JSON, optionally quoted) anywhere in raw editor text.
const PRESERVE_KEY_TEXT_REGEX = /['"]?_preserve['"]?\s*:/;
const PRESERVE_KEY_LINE_REGEX = /^(\s*)['"]?_preserve['"]?\s*:(.*)$/;
const INLINE_JSON_PRESERVE_REGEXES = [
  /,\s*"_preserve"\s*:\s*"(?:[^"\\]|\\.)*"/g,
  /"_preserve"\s*:\s*"(?:[^"\\]|\\.)*"\s*,?/g,
];

const getIndentWidth = (line = "") => (line.match(/^\s*/) || [""])[0].length;

/**
 * Removes `_preserve` key lines (plus any multi-line value under them) from raw YAML/JSON text,
 * keeping every other line, comment and the original formatting untouched.
 */
const removePreserveLines = (text, isJson) => {
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  const out = [];
  let skipDeeperThan = null;
  let skipJsonCloser = false;

  text.split(/\r?\n/).forEach((line) => {
    if (skipDeeperThan !== null) {
      const indent = getIndentWidth(line);
      if (!line.trim() || indent > skipDeeperThan) return;
      if (skipJsonCloser && /^\s*[}\]]/.test(line)) {
        skipDeeperThan = null;
        skipJsonCloser = false;
        if (!/,\s*$/.test(line)) {
          dropTrailingComma();
        }
        return;
      }
      skipDeeperThan = null;
      skipJsonCloser = false;
    }

    const match = line.match(PRESERVE_KEY_LINE_REGEX);
    if (!match) {
      out.push(line);
      return;
    }

    const rest = match[2].trim();
    const opensBlock = rest === "" || /^[|>]/.test(rest);
    const opensJsonValue = isJson && /^[{[]/.test(rest) && !/[}\]],?$/.test(rest);
    if (opensBlock || opensJsonValue) {
      skipDeeperThan = match[1].length;
      skipJsonCloser = opensJsonValue;
    }
    if (isJson && !opensJsonValue && !/,\s*$/.test(rest)) {
      dropTrailingComma();
    }
  });

  function dropTrailingComma() {
    for (let i = out.length - 1; i >= 0; i -= 1) {
      if (out[i].trim()) {
        out[i] = out[i].replace(/,(\s*)$/, "$1");
        return;
      }
    }
  }

  return out.join(eol);
};

/**
 * Strips every `_preserve` key from raw editor text (pasted, undone/redone, or typed) so it is never
 * shown to the user. When the full text is a parseable model, the hidden `_preserve` value is
 * returned in `extracted` so callers can keep it internally.
 *
 * @returns {{ text: string, removed: boolean, extracted: null | { hasCanonicalEnvelope: boolean, hasPreserve: boolean, preserve: * } }}
 */
export const stripPreserveFromText = (rawText = "") => {
  const text = String(rawText ?? "");
  if (!PRESERVE_KEY_TEXT_REGEX.test(text)) {
    return { text, removed: false, extracted: null };
  }

  const format = detectModelFormat(text);
  let parsed = null;
  let extracted = null;
  try {
    parsed = parseModelText(text);
    const found = extractPreserveFromModel(parsed);
    if (found.hasPreserve) extracted = found;
  } catch {
    // Partial or mid-edit text: still hide `_preserve` lines below.
  }

  const sanitizeText = (input) => {
    let next = removePreserveLines(input, format === "json");
    if (format === "json") {
      INLINE_JSON_PRESERVE_REGEXES.forEach((regex) => {
        next = next.replace(regex, "");
      });
    }
    return next;
  };

  let sanitized = sanitizeText(text);
  if (parsed) {
    let sanitizedParses = true;
    try {
      parseModelText(sanitized);
    } catch {
      sanitizedParses = false;
    }
    if (!sanitizedParses) {
      const schemaDirective = extractYamlSchemaDirective(text) || undefined;
      sanitized = sanitizeText(
        formatModelObject(stripPreserveForEditor(parsed), format, { schemaDirective }),
      );
    }
  }

  return { text: sanitized, removed: sanitized !== text, extracted };
};
