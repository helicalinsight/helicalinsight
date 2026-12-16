import yaml from "js-yaml";
import {
  extractYamlSchemaDirective,
  formatModelObject,
} from "./report-model-serializer";
import { extractSqlSelectOutputAliases } from "./sql-result-field-mapper";
import {
  GOG_ENCODING_CHANNELS,
  PROFILE_CAPABILITIES,
  HCR_MODEL_SCHEMA_URL,
  HIDDEN_MODEL_KEYS,
  REPORT_MODEL_SCHEMA_URL,
  REPORT_PROFILES,
  isPlainObject,
  isSqlQueryString,
  validateUnifiedReportModel,
} from "./unified-report-schema";

export const REPORT_MODEL_MD_PATH = "/schema/report-model.md";
export const HCR_MODEL_MD_PATH = `${HCR_MODEL_SCHEMA_URL}.md`;

const YAML_FENCE_ALL_REGEX = /```ya?ml\r?\n([\s\S]*?)\r?\n```/gi;

/** Parses YAML with the JSON-compatible schema (no implicit dates/timestamps); throws on invalid YAML. */
const loadYamlAsJson = (text) =>
  yaml.load(text, yaml.JSON_SCHEMA ? { schema: yaml.JSON_SCHEMA } : undefined);

/**
 * Extracts and merges the canonical Draft 2020-12 YAML schema blocks from `public/schema/report-model.md`.
 */
export const parseSchemaFromMarkdown = (mdText = "") => {
  const source = String(mdText || "");
  const blocks = [];
  let match;
  YAML_FENCE_ALL_REGEX.lastIndex = 0;
  while ((match = YAML_FENCE_ALL_REGEX.exec(source)) !== null) {
    blocks.push(match[1]);
  }
  if (!blocks.length && source.trim()) {
    blocks.push(source);
  }

  let rootSchema = null;
  const mergedDefs = {};
  let fallback = null;
  for (const block of blocks) {
    try {
      const parsed = loadYamlAsJson(block);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        if (!fallback) fallback = parsed;
        if (parsed.properties && (parsed.$schema || parsed.$id || parsed.$defs)) {
          rootSchema = parsed;
        }
        if (parsed.$defs && typeof parsed.$defs === "object" && !Array.isArray(parsed.$defs)) {
          Object.assign(mergedDefs, parsed.$defs);
        }
      }
    } catch {
      // Try next block
    }
  }

  if (rootSchema) {
    return Object.keys(mergedDefs).length
      ? { ...rootSchema, $defs: mergedDefs }
      : rootSchema;
  }
  if (Object.keys(mergedDefs).length) {
    return { $defs: mergedDefs };
  }
  return fallback;
};

const loadSyncInNode = () => {
  try {
    // Webpack browser builds shim `fs` to an empty object (`node: { fs: 'empty' }`).
    // eslint-disable-next-line global-require
    const fs = require("fs");
    // eslint-disable-next-line global-require
    const path = require("path");
    if (typeof fs?.readFileSync !== "function" || typeof path?.resolve !== "function") {
      return null;
    }
    const candidates = [
      path.resolve(process.cwd(), "public/schema/report-model.md"),
      path.resolve(__dirname, "../../../../../public/schema/report-model.md"),
    ];
    for (const filePath of candidates) {
      if (fs.existsSync(filePath)) {
        const parsed = parseSchemaFromMarkdown(fs.readFileSync(filePath, "utf8"));
        if (parsed) return parsed;
      }
    }
  } catch {
    // Browser environment; async fetch loads schema.
  }
  return null;
};

export const REPORT_MODEL_JSON_SCHEMA = loadSyncInNode() || {};

let schemaLoadPromise = null;

const withPublicUrl = (path) => {
  const publicUrl = String(
    (typeof process !== "undefined" && process.env?.PUBLIC_URL) || "",
  ).replace(/\/+$/, "");
  return `${publicUrl}${path}`;
};

export const getReportModelMdUrl = () => withPublicUrl(REPORT_MODEL_MD_PATH);

export const getHcrModelMdUrl = () => withPublicUrl(HCR_MODEL_MD_PATH);

export const loadReportModelSchema = () => {
  if (REPORT_MODEL_JSON_SCHEMA.$defs && REPORT_MODEL_JSON_SCHEMA.properties) {
    return Promise.resolve(REPORT_MODEL_JSON_SCHEMA);
  }
  if (schemaLoadPromise) return schemaLoadPromise;
  if (typeof fetch !== "function") {
    return Promise.resolve(REPORT_MODEL_JSON_SCHEMA);
  }

  schemaLoadPromise = fetch(getReportModelMdUrl())
    .then((res) => (res.ok ? res.text() : ""))
    .then((mdText) => {
      const parsed = parseSchemaFromMarkdown(mdText);
      if (parsed) {
        Object.assign(REPORT_MODEL_JSON_SCHEMA, parsed);
      }
      return REPORT_MODEL_JSON_SCHEMA;
    })
    .catch(() => REPORT_MODEL_JSON_SCHEMA);

  return schemaLoadPromise;
};

const DIAGNOSTIC_SOURCE = "hi-report-model-schema";
const SCHEMA_URL_REGEX = /(https?:\/\/[^\s'"]+)/g;
const LOCAL_SCHEMA_LINE_REGEX = /^(\s*(?:"\$schema"|'\$schema'|\$schema)\s*:\s*['"]?)(\/[^\s'",}]+)/;

const monacoRegistryMap = new WeakMap();
const modelContextCallbacks = new WeakMap();

const getMonacoJsonSchemaUri = () => {
  const publicUrl = String(
    (typeof process !== "undefined" && process.env?.PUBLIC_URL) || "",
  ).replace(/\/+$/, "");
  if (typeof window !== "undefined" && window.location?.origin && window.location.origin !== "null") {
    return `${window.location.origin}${publicUrl}${REPORT_MODEL_SCHEMA_URL}`;
  }
  return `http://localhost${publicUrl}${REPORT_MODEL_SCHEMA_URL}`;
};

const applyJsonSchemaDefaults = (monaco) => {
  if (typeof monaco?.languages?.json?.jsonDefaults?.setDiagnosticsOptions !== "function") {
    return;
  }
  const schemaUri = getMonacoJsonSchemaUri();
  const existingOptions = monaco.languages.json.jsonDefaults.diagnosticsOptions || {};
  const existingSchemas = Array.isArray(existingOptions.schemas)
    ? existingOptions.schemas.filter(
      (s) => s?.uri !== schemaUri && s?.uri !== REPORT_MODEL_SCHEMA_URL,
    )
    : [];
  monaco.languages.json.jsonDefaults.setDiagnosticsOptions({
    ...existingOptions,
    validate: true,
    schemas: [
      ...existingSchemas,
      {
        uri: schemaUri,
        fileMatch: ["*"],
        schema: REPORT_MODEL_JSON_SCHEMA,
      },
    ],
  });
};

/**
 * Resolves the `$schema` URL so clicking `/schema/report-model` opens `ReportModelSchemaPage`
 * within the running React application without any external documentation server.
 */
export const resolveSchemaLinkUrl = (rawUrl = "", options = {}) => {
  const clean = String(rawUrl || "").trim();
  if (!clean) return clean;
  if (typeof options.resolveLinkUrl === "function") {
    return options.resolveLinkUrl(clean) || clean;
  }
  if (
    (clean === REPORT_MODEL_SCHEMA_URL ||
      clean === "/schema/report-model" ||
      clean === HCR_MODEL_SCHEMA_URL ||
      clean === "/schema/hcr-model") &&
    typeof window !== "undefined" &&
    window.location?.origin &&
    window.location.origin !== "null"
  ) {
    const publicUrl = String(
      (typeof process !== "undefined" && process.env?.PUBLIC_URL) || "",
    ).replace(/\/+$/, "");
    return `${window.location.origin}${publicUrl}/#${clean}`;
  }
  return clean;
};

const unquoteYamlScalar = (raw = "") => {
  const trimmed = String(raw || "").trim();
  if (!trimmed) return "";
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"') && trimmed.length >= 2) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'") && trimmed.length >= 2)
  ) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
};

const stripInlineYamlComment = (line = "") => {
  let quoteChar = "";
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (quoteChar) {
      if (ch === "\\" && quoteChar === '"') {
        i += 1;
        continue;
      }
      if (ch === quoteChar) {
        quoteChar = "";
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      quoteChar = ch;
      continue;
    }
    if (ch === "#" && (i === 0 || /\s/.test(line[i - 1]))) {
      return line.slice(0, i);
    }
  }
  return line;
};

const splitKeyValueLine = (content = "") => {
  let quoteChar = "";
  for (let i = 0; i < content.length; i += 1) {
    const ch = content[i];
    if (quoteChar) {
      if (ch === "\\" && quoteChar === '"') {
        i += 1;
        continue;
      }
      if (ch === quoteChar) {
        quoteChar = "";
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      quoteChar = ch;
      continue;
    }
    if (ch === ":" && (i === content.length - 1 || /\s/.test(content[i + 1]))) {
      const rawKey = content.slice(0, i);
      const rawValue = content.slice(i + 1);
      return {
        rawKey,
        key: unquoteYamlScalar(rawKey),
        colonIndex: i,
        rawValue,
      };
    }
  }
  return null;
};

/**
 * Resolves a local JSON pointer (`#/definitions/...`) inside the root schema.
 */
export const resolveSchemaNode = (node, rootSchema = REPORT_MODEL_JSON_SCHEMA, seen = new Set()) => {
  if (!isPlainObject(node)) return node;
  if (typeof node.$ref !== "string" || !node.$ref.startsWith("#/")) {
    return node;
  }
  if (seen.has(node.$ref)) return node;
  const nextSeen = new Set(seen);
  nextSeen.add(node.$ref);

  const pointerParts = node.$ref
    .slice(2)
    .split("/")
    .map((p) => p.replace(/~1/g, "/").replace(/~0/g, "~"));
  let target = rootSchema;
  for (const part of pointerParts) {
    if (!isPlainObject(target) || target[part] === undefined) {
      target = null;
      break;
    }
    target = target[part];
  }
  if (!isPlainObject(target)) return node;

  const resolvedTarget = resolveSchemaNode(target, rootSchema, nextSeen);
  const { $ref, ...localOverrides } = node;
  return {
    ...resolvedTarget,
    ...localOverrides,
  };
};

const hasStructuralSchemaKeywords = (branch = {}) =>
  Boolean(
    branch.$ref ||
    branch.type ||
    branch.properties ||
    branch.items ||
    branch.enum ||
    branch.const !== undefined ||
    branch.oneOf ||
    branch.anyOf,
  );

const collectCandidateSchemas = (node, rootSchema = REPORT_MODEL_JSON_SCHEMA) => {
  const resolved = resolveSchemaNode(node, rootSchema);
  if (!isPlainObject(resolved)) return [];
  const branches = resolved.oneOf || resolved.anyOf;
  if (Array.isArray(branches) && branches.length) {
    const structuralBranches = branches.filter(hasStructuralSchemaKeywords);
    if (structuralBranches.length && !resolved.properties && !resolved.type) {
      return structuralBranches.flatMap((b) => collectCandidateSchemas(b, rootSchema));
    }
  }
  return [resolved];
};

const mergeObjectPropertiesFromSchema = (node, rootSchema = REPORT_MODEL_JSON_SCHEMA) => {
  const resolved = resolveSchemaNode(node, rootSchema);
  const candidates = collectCandidateSchemas(resolved, rootSchema);
  const properties = {};
  const requiredSet = new Set();
  const patternProperties = {};
  let hasClosedAdditionalProps = false;
  let hasOpenAdditionalProps = false;
  let additionalPropsSchema = null;

  const absorb = (cand, includeRequired = true) => {
    if (!isPlainObject(cand)) return;
    if (isPlainObject(cand.properties)) {
      Object.entries(cand.properties).forEach(([k, v]) => {
        if (!properties[k]) {
          properties[k] = resolveSchemaNode(v, rootSchema);
        }
      });
    }
    if (includeRequired && Array.isArray(cand.required)) {
      cand.required.forEach((req) => requiredSet.add(req));
    }
    if (isPlainObject(cand.patternProperties)) {
      Object.entries(cand.patternProperties).forEach(([pat, v]) => {
        patternProperties[pat] = resolveSchemaNode(v, rootSchema);
      });
    }
    if (cand.additionalProperties === false) {
      hasClosedAdditionalProps = true;
    } else if (cand.additionalProperties === true || isPlainObject(cand.additionalProperties)) {
      hasOpenAdditionalProps = true;
      if (isPlainObject(cand.additionalProperties)) {
        additionalPropsSchema = resolveSchemaNode(cand.additionalProperties, rootSchema);
      }
    }
  };

  absorb(resolved, true);
  candidates.forEach((cand) => {
    if (cand !== resolved) {
      absorb(cand, candidates.length === 1);
    }
  });

  return {
    properties,
    required: Array.from(requiredSet),
    patternProperties,
    additionalProperties: hasOpenAdditionalProps
      ? (additionalPropsSchema || true)
      : hasClosedAdditionalProps
        ? false
        : true,
  };
};

const getArrayItemSchema = (node, rootSchema = REPORT_MODEL_JSON_SCHEMA) => {
  const candidates = collectCandidateSchemas(node, rootSchema);
  for (const cand of candidates) {
    if (cand.items) {
      return resolveSchemaNode(cand.items, rootSchema);
    }
  }
  return null;
};

/**
 * Resolves `{ schema, parentSchema, propertyName }` at a given path in the JSON Schema.
 */
export const resolveSchemaAtPath = (
  schema = REPORT_MODEL_JSON_SCHEMA,
  pathSegments = [],
) => {
  const rootSchema = schema || REPORT_MODEL_JSON_SCHEMA;
  let current = resolveSchemaNode(rootSchema, rootSchema);
  let parent = null;
  let lastProp = "";

  for (let i = 0; i < pathSegments.length; i += 1) {
    const seg = pathSegments[i];
    if (typeof seg === "number" || seg === "*") {
      const itemSchema = getArrayItemSchema(current, rootSchema);
      if (!itemSchema) {
        return { schema: null, parentSchema: current, propertyName: lastProp };
      }
      parent = current;
      current = itemSchema;
      continue;
    }

    const key = String(seg);
    const merged = mergeObjectPropertiesFromSchema(current, rootSchema);
    parent = current;
    lastProp = key;

    if (merged.properties[key]) {
      current = merged.properties[key];
      continue;
    }

    let matchedPattern = null;
    for (const [pat, patSchema] of Object.entries(merged.patternProperties)) {
      try {
        if (new RegExp(pat).test(key)) {
          matchedPattern = patSchema;
          break;
        }
      } catch {
        // Ignore invalid regex patterns
      }
    }
    if (matchedPattern) {
      current = matchedPattern;
      continue;
    }

    if (isPlainObject(merged.additionalProperties)) {
      current = merged.additionalProperties;
      continue;
    }

    return {
      schema: null,
      parentSchema: current,
      propertyName: key,
    };
  }

  return {
    schema: resolveSchemaNode(current, rootSchema),
    parentSchema: parent ? resolveSchemaNode(parent, rootSchema) : null,
    propertyName: lastProp,
  };
};

const collectSchemaTypes = (node, rootSchema = REPORT_MODEL_JSON_SCHEMA) => {
  const candidates = collectCandidateSchemas(node, rootSchema);
  const types = new Set();
  candidates.forEach((cand) => {
    if (Array.isArray(cand.type)) {
      cand.type.forEach((t) => types.add(t));
    } else if (typeof cand.type === "string") {
      types.add(cand.type);
    } else if (isPlainObject(cand.properties)) {
      types.add("object");
    } else if (cand.items) {
      types.add("array");
    }
  });
  return Array.from(types);
};

const collectSchemaEnums = (node, rootSchema = REPORT_MODEL_JSON_SCHEMA) => {
  const candidates = collectCandidateSchemas(node, rootSchema);
  const values = [];
  const seen = new Set();
  candidates.forEach((cand) => {
    if (Array.isArray(cand.enum)) {
      cand.enum.forEach((val) => {
        const key = String(val);
        if (!seen.has(key)) {
          seen.add(key);
          values.push(val);
        }
      });
    }
  });
  return values;
};

const formatExampleYamlValue = (propName, example) => {
  if (example === undefined) return "";
  try {
    const snippet = yaml.dump(
      propName ? { [propName]: example } : example,
      { noRefs: true, lineWidth: -1 },
    );
    return String(snippet || "").trimEnd();
  } catch {
    return JSON.stringify(example, null, 2);
  }
};

const isHcrSchema = (schema) => schema?.$id === HCR_MODEL_SCHEMA_URL;

const getSchemaDocumentationUrl = (schema = REPORT_MODEL_JSON_SCHEMA) =>
  isHcrSchema(schema) ? HCR_MODEL_SCHEMA_URL : REPORT_MODEL_SCHEMA_URL;

const getSchemaName = (schema = REPORT_MODEL_JSON_SCHEMA) =>
  isHcrSchema(schema) ? "HCR Model" : "Report Model";

const getSchemaDocumentationLabel = (schema = REPORT_MODEL_JSON_SCHEMA) =>
  `${getSchemaName(schema)} Schema Reference`;

/**
 * Formats JSON Schema metadata into clean Markdown hover documentation.
 */
export const formatPropertyHoverMarkdown = (
  propName,
  propSchema,
  parentSchema = null,
  rootSchema = REPORT_MODEL_JSON_SCHEMA,
) => {
  const resolved = resolveSchemaNode(propSchema, rootSchema);
  if (!isPlainObject(resolved)) return "";

  const parentMerged = parentSchema
    ? mergeObjectPropertiesFromSchema(parentSchema, rootSchema)
    : { required: [] };
  const isRequired = Boolean(propName && parentMerged.required.includes(propName));

  const lines = [];
  if (propName) {
    lines.push(`**\`${propName}\`**${isRequired ? " *(required)*" : " *(optional)*"}`);
  }
  if (resolved.description) {
    lines.push("");
    lines.push(resolved.description);
  }

  const types = collectSchemaTypes(resolved, rootSchema);
  if (types.length) {
    lines.push("");
    lines.push(`- **Type:** \`${types.join(" | ")}\``);
  }
  if (resolved.default !== undefined) {
    lines.push(`- **Default:** \`${JSON.stringify(resolved.default)}\``);
  }

  const enums = collectSchemaEnums(resolved, rootSchema);
  if (enums.length) {
    const preview = enums.slice(0, 20).map((v) => `\`${v}\``).join(", ");
    const suffix = enums.length > 20 ? `, ... (+${enums.length - 20} more)` : "";
    lines.push(`- **Allowed values:** ${preview}${suffix}`);
  }

  if (Array.isArray(resolved.examples) && resolved.examples.length) {
    const exampleYaml = formatExampleYamlValue(propName, resolved.examples[0]);
    if (exampleYaml) {
      lines.push("");
      lines.push("**Example:**");
      lines.push("```yaml");
      lines.push(exampleYaml);
      lines.push("```");
    }
  }

  lines.push("");
  lines.push(
    `[${getSchemaDocumentationLabel(rootSchema)}](${resolveSchemaLinkUrl(
      getSchemaDocumentationUrl(rootSchema),
    )})`,
  );
  return lines.join("\n");
};

const parseYamlLineContexts = (text = "") => {
  const lines = String(text || "").split(/\r?\n/);
  const contexts = [];
  const stack = []; // { indent, type: "object" | "array", key?: string, itemIndex?: number, isArrayEntry?: boolean }
  let blockScalarIndent = null;

  for (let i = 0; i < lines.length; i += 1) {
    const rawLine = lines[i];
    const lineNo = i + 1;
    const withoutComment = stripInlineYamlComment(rawLine);
    const trimmed = withoutComment.trim();

    if (blockScalarIndent !== null) {
      const currentIndent = rawLine.match(/^ */)?.[0]?.length || 0;
      if (trimmed.length === 0 || currentIndent > blockScalarIndent) {
        contexts.push({
          lineNumber: lineNo,
          rawLine,
          isInsideBlockScalar: true,
          isBlankOrComment: trimmed.length === 0,
          path: stack.map((s) => (s.type === "array" ? s.itemIndex : s.key)),
        });
        continue;
      }
      blockScalarIndent = null;
    }

    if (!trimmed) {
      contexts.push({
        lineNumber: lineNo,
        rawLine,
        isInsideBlockScalar: false,
        isBlankOrComment: true,
        indent: rawLine.match(/^ */)?.[0]?.length || 0,
        path: stack.map((s) => (s.type === "array" ? s.itemIndex : s.key)),
      });
      continue;
    }

    const indent = rawLine.match(/^ */)?.[0]?.length || 0;
    const isListDash = /^-(?:\s+|$)/.test(trimmed);

    // Pop scopes deeper than current indent
    while (stack.length) {
      const top = stack[stack.length - 1];
      if (isListDash && top.type === "array" && top.indent === indent) {
        break;
      }
      if (top.indent > indent || (top.indent === indent && top.type === "object" && !isListDash)) {
        stack.pop();
      } else if (top.indent === indent && top.type === "array" && !isListDash) {
        stack.pop();
      } else {
        break;
      }
    }

    let bodyContent = withoutComment.slice(indent);
    let bodyOffset = indent;

    if (isListDash) {
      const top = stack[stack.length - 1];
      if (top && top.type === "array" && top.indent === indent) {
        top.itemIndex += 1;
      } else {
        stack.push({ indent, type: "array", itemIndex: 0 });
      }
      const afterDash = bodyContent.slice(1);
      const afterDashSpaces = afterDash.match(/^ */)?.[0]?.length || 0;
      bodyOffset = indent + 1 + afterDashSpaces;
      bodyContent = bodyContent.slice(1 + afterDashSpaces);
    }

    const kv = splitKeyValueLine(bodyContent);
    const parentPath = stack.map((s) => (s.type === "array" ? s.itemIndex : s.key));

    if (kv) {
      const keyTrimmed = kv.rawKey.trim();
      const keyLeadingSpaces = kv.rawKey.match(/^ */)?.[0]?.length || 0;
      const keyStartCol = bodyOffset + keyLeadingSpaces + 1;
      const keyEndCol = keyStartCol + keyTrimmed.length;

      const valueAfterColon = kv.rawValue;
      const valueLeadingSpaces = valueAfterColon.match(/^ */)?.[0]?.length || 0;
      const valTrimmed = valueAfterColon.trim();
      const valueStartCol = bodyOffset + kv.colonIndex + 1 + valueLeadingSpaces + 1;
      const valueEndCol = valueStartCol + valTrimmed.length;

      const fullPath = [...parentPath, kv.key];
      const objectIndent = isListDash ? bodyOffset : indent;

      contexts.push({
        lineNumber: lineNo,
        rawLine,
        isInsideBlockScalar: false,
        isBlankOrComment: false,
        indent: objectIndent,
        isListItem: isListDash,
        parentPath,
        path: fullPath,
        keyName: kv.key,
        keyRange: {
          startLineNumber: lineNo,
          startColumn: keyStartCol,
          endLineNumber: lineNo,
          endColumn: keyEndCol,
        },
        valueText: unquoteYamlScalar(valTrimmed),
        rawValueText: valTrimmed,
        valueRange: {
          startLineNumber: lineNo,
          startColumn: valueStartCol,
          endLineNumber: lineNo,
          endColumn: Math.max(valueStartCol, valueEndCol),
        },
        colonColumn: bodyOffset + kv.colonIndex + 1,
      });

      if (/^[|>][+-]?\d*$/.test(valTrimmed) || /^[|>]\d*[+-]?$/.test(valTrimmed)) {
        blockScalarIndent = indent;
      } else if (!valTrimmed) {
        stack.push({ indent: objectIndent, type: "object", key: kv.key });
      }
    } else {
      const itemTrimmed = bodyContent.trim();
      const itemStartCol = bodyOffset + 1;
      contexts.push({
        lineNumber: lineNo,
        rawLine,
        isInsideBlockScalar: false,
        isBlankOrComment: false,
        indent: isListDash ? bodyOffset : indent,
        isListItem: isListDash,
        parentPath,
        path: parentPath,
        keyName: "",
        tokenText: unquoteYamlScalar(itemTrimmed),
        tokenRange: {
          startLineNumber: lineNo,
          startColumn: itemStartCol,
          endLineNumber: lineNo,
          endColumn: itemStartCol + itemTrimmed.length,
        },
      });
    }
  }

  return contexts;
};

/**
 * Computes YAML cursor context (object path, mode, active key/value, sibling keys) at `(lineNumber, column)`.
 */
export const getYamlContextAtPosition = (
  text = "",
  lineNumber = 1,
  column = 1,
  schema = REPORT_MODEL_JSON_SCHEMA,
) => {
  const lines = String(text || "").split(/\r?\n/);
  const targetIdx = Math.max(0, Math.min(lines.length - 1, lineNumber - 1));
  const rawLine = lines[targetIdx] || "";
  const contexts = parseYamlLineContexts(text);
  const currentCtx = contexts[targetIdx] || {};

  if (currentCtx.isInsideBlockScalar) {
    return {
      isInsideBlockScalar: true,
      mode: "block",
      path: currentCtx.path || [],
      keyName: "",
      prefix: "",
      existingSiblingKeys: new Set(),
    };
  }

  const beforeCursor = rawLine.slice(0, Math.max(0, column - 1));
  const beforeNoComment = stripInlineYamlComment(beforeCursor);
  const currentIndent = rawLine.match(/^ */)?.[0]?.length || 0;
  const trimmedFull = stripInlineYamlComment(rawLine).trim();
  const isListDash = /^-(?:\s+|$)/.test(trimmedFull) || /^\s*-\s*$/.test(beforeNoComment);

  // Determine parent path for the current cursor indentation when line is blank or incomplete
  let targetParentPath = currentCtx.parentPath || [];
  let effectiveIndent = currentIndent;

  if (currentCtx.isBlankOrComment || !currentCtx.keyName) {
    // Walk backwards to determine active container at cursor indent
    const priorLines = lines.slice(0, targetIdx);
    const activeContexts = parseYamlLineContexts(priorLines.join("\n"));
    const scopeStack = [];
    for (const ctx of activeContexts) {
      if (ctx.isBlankOrComment || ctx.isInsideBlockScalar) continue;
      if (ctx.isListItem) {
        const dashIndent = ctx.rawLine.match(/^ */)?.[0]?.length || 0;
        while (scopeStack.length && scopeStack[scopeStack.length - 1].indent > dashIndent) {
          scopeStack.pop();
        }
        const top = scopeStack[scopeStack.length - 1];
        if (!top || top.indent !== dashIndent || !top.isArray) {
          scopeStack.push({ indent: dashIndent, seg: 0, isArray: true });
        } else {
          top.seg += 1;
        }
      } else if (ctx.keyName) {
        while (scopeStack.length && scopeStack[scopeStack.length - 1].indent >= ctx.indent) {
          scopeStack.pop();
        }
      }
      if (ctx.keyName && !ctx.rawValueText) {
        scopeStack.push({ indent: ctx.indent, seg: ctx.keyName, isArray: false });
      }
    }

    while (scopeStack.length) {
      const top = scopeStack[scopeStack.length - 1];
      if (isListDash && top.isArray && top.indent === currentIndent) {
        break;
      }
      if (top.indent >= currentIndent) {
        scopeStack.pop();
      } else {
        break;
      }
    }
    targetParentPath = scopeStack.map((s) => s.seg);
    if (isListDash) {
      const last = targetParentPath[targetParentPath.length - 1];
      if (typeof last !== "number") {
        targetParentPath = [...targetParentPath, 0];
      }
      const afterDash = beforeNoComment.replace(/^\s*-\s*/, "");
      effectiveIndent = beforeNoComment.length - afterDash.length;
    }
  }

  // Collect sibling keys at the same parent path
  const existingSiblingKeys = new Set();
  const parentKeyStr = JSON.stringify(targetParentPath);
  contexts.forEach((ctx) => {
    if (
      ctx.lineNumber !== lineNumber &&
      ctx.keyName &&
      JSON.stringify(ctx.parentPath) === parentKeyStr
    ) {
      existingSiblingKeys.add(ctx.keyName);
    }
  });

  // Check if cursor is in key vs value position on current line
  if (currentCtx.keyName && currentCtx.colonColumn !== undefined) {
    if (column > currentCtx.colonColumn) {
      const valuePrefix = rawLine.slice(currentCtx.colonColumn, Math.max(currentCtx.colonColumn, column - 1)).trimStart();
      return {
        isInsideBlockScalar: false,
        mode: "value",
        path: currentCtx.path,
        parentPath: currentCtx.parentPath,
        keyName: currentCtx.keyName,
        keyRange: currentCtx.keyRange,
        valueText: currentCtx.valueText,
        valueRange: currentCtx.valueRange,
        prefix: unquoteYamlScalar(valuePrefix),
        existingSiblingKeys,
        replaceRange: {
          startLineNumber: lineNumber,
          startColumn: Math.max(currentCtx.colonColumn + 1, column - valuePrefix.length),
          endLineNumber: lineNumber,
          endColumn: column,
        },
      };
    }
    const keyPrefix = beforeNoComment.replace(/^\s*(?:-\s*)?/, "");
    return {
      isInsideBlockScalar: false,
      mode: "key",
      path: currentCtx.parentPath,
      keyName: currentCtx.keyName,
      keyRange: currentCtx.keyRange,
      prefix: unquoteYamlScalar(keyPrefix),
      existingSiblingKeys,
      replaceRange: currentCtx.keyRange,
    };
  }

  const rawFragment = beforeNoComment.replace(/^\s*(?:-\s*)?/, "");
  const cleanFragment = unquoteYamlScalar(rawFragment);
  const startCol = Math.max(1, column - rawFragment.length);

  // Support shorthand object-traversal typing like `model.` when editing a key line
  let resolvedPath = targetParentPath;
  let effectivePrefix = cleanFragment;
  let replaceStartCol = startCol;
  if (cleanFragment.includes(".") && !isListDash) {
    const dotParts = cleanFragment.split(".");
    const prefixPart = dotParts.pop() || "";
    const candidatePath = [...targetParentPath, ...dotParts.filter(Boolean)];
    const { schema: subSchema } = resolveSchemaAtPath(schema, candidatePath);
    if (subSchema && Object.keys(mergeObjectPropertiesFromSchema(subSchema).properties).length > 0) {
      resolvedPath = candidatePath;
      effectivePrefix = prefixPart;
      replaceStartCol = startCol;
      return {
        isInsideBlockScalar: false,
        mode: "key",
        dottedParentChain: dotParts.filter(Boolean),
        path: resolvedPath,
        keyName: "",
        prefix: effectivePrefix,
        existingSiblingKeys: new Set(),
        replaceRange: {
          startLineNumber: lineNumber,
          startColumn: replaceStartCol,
          endLineNumber: lineNumber,
          endColumn: column,
        },
      };
    }
  }

  const { schema: parentNodeSchema } = resolveSchemaAtPath(schema, targetParentPath);
  const isScalarArrayItem =
    isListDash &&
    parentNodeSchema &&
    collectSchemaTypes(parentNodeSchema).every((t) => t !== "object");

  return {
    isInsideBlockScalar: false,
    mode: isScalarArrayItem ? "array-item" : "key",
    path: resolvedPath,
    parentPath: targetParentPath,
    keyName: "",
    prefix: effectivePrefix,
    tokenText: currentCtx.tokenText || effectivePrefix,
    tokenRange: currentCtx.tokenRange,
    existingSiblingKeys,
    indent: effectiveIndent,
    replaceRange: {
      startLineNumber: lineNumber,
      startColumn: replaceStartCol,
      endLineNumber: lineNumber,
      endColumn: column,
    },
  };
};

const extractModelDeclaredContext = (text = "") => {
  const fieldNames = [];
  const groupIds = [];
  const seenFields = new Set();
  const seenGroups = new Set();

  const addField = (val) => {
    const clean = String(val || "").trim();
    if (clean && !seenFields.has(clean)) {
      seenFields.add(clean);
      fieldNames.push(clean);
    }
  };
  const addGroup = (val) => {
    const clean = String(val || "").trim();
    if (clean && !seenGroups.has(clean)) {
      seenGroups.add(clean);
      groupIds.push(clean);
    }
  };

  try {
    const parsed = loadYamlAsJson(text);
    const m = isPlainObject(parsed?.model) ? parsed.model : parsed;
    if (Array.isArray(m?.data?.fields)) {
      m.data.fields.forEach((f) => {
        if (isPlainObject(f) && f.name) addField(f.name);
      });
    }
    if (Array.isArray(m?.groups)) {
      m.groups.forEach((g) => {
        if (isPlainObject(g)) {
          if (g.id) addGroup(g.id);
          if (g.name) addGroup(g.name);
        }
      });
    }
  } catch {
    // Fallback regex scan while YAML is mid-edit
    const fieldSection = String(text || "").match(/fields:\s*\n((?:\s+-[^\n]*\n?(?:\s+[^\s-][^\n]*\n?)*)*)/);
    if (fieldSection) {
      const matches = fieldSection[1].matchAll(/\bname:\s*['"]?([^\s'"\n#]+)['"]?/g);
      for (const match of matches) {
        addField(match[1]);
      }
    }
  }

  return { fieldNames, groupIds };
};

const isFieldReferencePath = (path = []) => {
  const joined = path
    .filter((s) => typeof s === "string")
    .join(".");
  if (joined.includes(".encodings.")) return true;
  if (joined.endsWith(".series.field")) return true;
  if (joined.endsWith(".elements.field")) return true;
  if (joined.endsWith(".axes.fields.field")) return true;
  if (joined.endsWith(".axes.fields.data.applyRangeOn")) return true;
  if (joined.endsWith(".formatting.formatFields.field")) return true;
  if (joined.endsWith(".colors.conditional.field")) return true;
  if (joined.endsWith(".referenceLines.field")) return true;
  return false;
};

/**
 * Returns Monaco hover contents and highlight range at `(lineNumber, column)`.
 */
export const getYamlHoverAtPosition = (
  text = "",
  lineNumber = 1,
  column = 1,
  schema = REPORT_MODEL_JSON_SCHEMA,
) => {
  const ctx = getYamlContextAtPosition(text, lineNumber, column, schema);
  if (ctx.isInsideBlockScalar) return null;
  // Internal-only keys (e.g. `_preserve`) and anything nested under them never get hover docs.
  if ([...(ctx.path || []), ctx.keyName].some((seg) => HIDDEN_MODEL_KEYS.includes(seg))) {
    return null;
  }

  if (ctx.mode === "value" && ctx.keyName) {
    const { schema: propSchema, parentSchema } = resolveSchemaAtPath(schema, ctx.path);
    if (!propSchema) return null;
    const baseMd = formatPropertyHoverMarkdown(ctx.keyName, propSchema, parentSchema, schema);
    const valNote = ctx.valueText
      ? `\n\n---\n**Current value:** \`${ctx.valueText}\``
      : "";
    return {
      range: ctx.valueRange || ctx.keyRange,
      contents: [{ value: `${baseMd}${valNote}` }],
    };
  }

  if (ctx.keyName && ctx.keyRange) {
    const targetPath = [...(ctx.path || []), ctx.keyName];
    const { schema: propSchema, parentSchema } = resolveSchemaAtPath(schema, targetPath);
    if (!propSchema) return null;
    return {
      range: ctx.keyRange,
      contents: [
        { value: formatPropertyHoverMarkdown(ctx.keyName, propSchema, parentSchema, schema) },
      ],
    };
  }

  if (ctx.mode === "array-item") {
    const { schema: itemSchema, parentSchema } = resolveSchemaAtPath(schema, ctx.path);
    if (!itemSchema) return null;
    const propLabel = String(ctx.parentPath?.[ctx.parentPath.length - 1] || "");
    return {
      range: ctx.tokenRange,
      contents: [
        { value: formatPropertyHoverMarkdown(propLabel, itemSchema, parentSchema, schema) },
      ],
    };
  }

  return null;
};

const formatInsertTextForProperty = (propName, propSchema, rootSchema, dottedChain = [], baseIndent = 0) => {
  const resolved = resolveSchemaNode(propSchema, rootSchema);
  const types = collectSchemaTypes(resolved, rootSchema);
  const pad = " ".repeat(baseIndent + dottedChain.length * 2);

  const leafInsert = (() => {
    if (types.length === 1 && types[0] === "object") {
      return `${propName}:\n${pad}  `;
    }
    if (types.length === 1 && types[0] === "array") {
      return `${propName}:\n${pad}  - `;
    }
    return `${propName}: `;
  })();

  if (dottedChain.length) {
    let prefix = "";
    dottedChain.forEach((seg, idx) => {
      prefix += `${" ".repeat(baseIndent + idx * 2)}${seg}:\n`;
    });
    return `${prefix}${pad}${leafInsert}`;
  }
  return leafInsert;
};

/**
 * Returns context-aware Monaco completion items at `(lineNumber, column)`.
 */
export const getYamlCompletionsAtPosition = (
  text = "",
  lineNumber = 1,
  column = 1,
  schema = REPORT_MODEL_JSON_SCHEMA,
  options = {},
) => {
  const ctx = getYamlContextAtPosition(text, lineNumber, column, schema);
  if (ctx.isInsideBlockScalar) return [];

  const declared = extractModelDeclaredContext(text);

  if (ctx.mode === "value" || ctx.mode === "array-item") {
    const { schema: propSchema } = resolveSchemaAtPath(schema, ctx.path);
    if (!propSchema) return [];

    const suggestions = [];
    const seenValues = new Set();
    const pushSuggestion = (value, detail, documentation, sortPrefix = "1") => {
      const strVal = String(value);
      if (seenValues.has(strVal)) return;
      if (ctx.prefix && !strVal.toLowerCase().startsWith(ctx.prefix.toLowerCase())) {
        return;
      }
      seenValues.add(strVal);
      suggestions.push({
        label: strVal,
        kind: 12, // CompletionItemKind.Value / EnumMember
        detail,
        documentation: documentation ? { value: documentation } : undefined,
        insertText: strVal,
        range: ctx.replaceRange,
        sortText: `${sortPrefix}_${strVal}`,
      });
    };

    if (ctx.keyName === "$schema") {
      const schemaDocumentationUrl = getSchemaDocumentationUrl(schema);
      pushSuggestion(
        schemaDocumentationUrl,
        `Local ${getSchemaName(schema)} schema URL`,
        propSchema.description || "",
        "0",
      );
    }

    const enums = collectSchemaEnums(propSchema, schema);
    enums.forEach((val) => {
      pushSuggestion(
        val,
        `Allowed value (${ctx.keyName || "item"})`,
        propSchema.description || "",
        "1",
      );
    });

    const types = collectSchemaTypes(propSchema, schema);
    if (types.includes("boolean") && enums.length === 0) {
      pushSuggestion("true", "Boolean value", propSchema.description || "", "2");
      pushSuggestion("false", "Boolean value", propSchema.description || "", "2");
    }

    const stringPath = ctx.path.filter((s) => typeof s === "string").join(".");

    if (isFieldReferencePath(ctx.path)) {
      if (stringPath.endsWith("referenceLines.field")) {
        pushSuggestion("All", "All measure fields", "Apply reference line across all measures.", "0");
      }
      declared.fieldNames.forEach((fname) => {
        pushSuggestion(
          fname,
          "Field from model.data.fields",
          `References result field \`${fname}\` declared in \`model.data.fields\`.`,
          "0",
        );
      });
    }

    if (stringPath.endsWith("bands.groupRef")) {
      declared.groupIds.forEach((gid) => {
        pushSuggestion(
          gid,
          "Group from model.groups",
          `References group \`${gid}\` declared in \`model.groups\`.`,
          "0",
        );
      });
    }

    return suggestions;
  }

  const snippetItems =
    options.includeSnippets === false
      ? []
      : getReportModelSnippets(text, lineNumber, column, "yaml", ctx, options);

  // Key completion mode
  const { schema: containerSchema } = resolveSchemaAtPath(schema, ctx.path);
  if (!containerSchema) return snippetItems;

  const merged = mergeObjectPropertiesFromSchema(containerSchema, schema);
  const requiredSet = new Set(merged.required);
  const suggestions = [];

  Object.entries(merged.properties).forEach(([propName, propSchema]) => {
    if (ctx.existingSiblingKeys?.has(propName)) return;
    if (ctx.prefix && !propName.toLowerCase().startsWith(ctx.prefix.toLowerCase())) {
      return;
    }

    const isRequired = requiredSet.has(propName);
    const types = collectSchemaTypes(propSchema, schema);
    const typeLabel = types.length ? types.join(" | ") : "any";
    const docMarkdown = formatPropertyHoverMarkdown(propName, propSchema, containerSchema, schema);
    const insertText = formatInsertTextForProperty(
      propName,
      propSchema,
      schema,
      ctx.dottedParentChain || [],
      ctx.indent || 0,
    );

    suggestions.push({
      label: propName,
      kind: 9, // CompletionItemKind.Property
      detail: `${typeLabel}${isRequired ? " (required)" : ""}`,
      documentation: { value: docMarkdown },
      insertText,
      range: ctx.replaceRange,
      sortText: `${isRequired ? "0" : "1"}_${propName}`,
    });
  });

  return [...suggestions, ...snippetItems];
};

const indexYamlLocations = (text = "") => {
  const contexts = parseYamlLineContexts(text);
  const byPath = new Map();
  contexts.forEach((ctx) => {
    if (!ctx.keyName) return;
    const key = JSON.stringify(ctx.path);
    if (!byPath.has(key)) {
      byPath.set(key, ctx);
    }
  });
  return { contexts, byPath };
};

const locateRangeForPath = (locIndex, pathSegments = [], fallbackLine = 1) => {
  const exact = locIndex.byPath.get(JSON.stringify(pathSegments));
  if (exact) {
    return exact.valueRange && exact.rawValueText
      ? { ...exact.valueRange, keyRange: exact.keyRange }
      : exact.keyRange;
  }
  for (let len = pathSegments.length - 1; len >= 1; len -= 1) {
    const parentCtx = locIndex.byPath.get(JSON.stringify(pathSegments.slice(0, len)));
    if (parentCtx) {
      return parentCtx.keyRange;
    }
  }
  return {
    startLineNumber: fallbackLine,
    startColumn: 1,
    endLineNumber: fallbackLine,
    endColumn: 2,
  };
};

const matchesJsonSchemaType = (value, expectedTypes = []) => {
  if (!expectedTypes.length) return true;
  return expectedTypes.some((t) => {
    if (t === "null") return value === null;
    if (t === "array") return Array.isArray(value);
    if (t === "object") return isPlainObject(value);
    if (t === "string") return typeof value === "string";
    if (t === "number") return typeof value === "number" && !Number.isNaN(value);
    if (t === "integer") return typeof value === "number" && Number.isInteger(value);
    if (t === "boolean") return typeof value === "boolean";
    return true;
  });
};

/**
 * Validates YAML text against the JSON Schema and `validateUnifiedReportModel`,
 * returning Monaco-compatible diagnostic markers with line/column ranges.
 */
export const validateYamlWithSchema = (
  text = "",
  schema = REPORT_MODEL_JSON_SCHEMA,
  options = {},
) => {
  const trimmed = String(text || "").trim();
  if (!trimmed) return [];

  let parsed;
  try {
    parsed = loadYamlAsJson(text);
  } catch (err) {
    const line = typeof err?.mark?.line === "number" ? err.mark.line + 1 : 1;
    const col = typeof err?.mark?.column === "number" ? err.mark.column + 1 : 1;
    return [
      {
        severity: "error",
        message: `YAML syntax error: ${err?.reason || err?.message || "Invalid YAML"}`,
        startLineNumber: line,
        startColumn: col,
        endLineNumber: line,
        endColumn: col + 1,
        source: DIAGNOSTIC_SOURCE,
      },
    ];
  }

  if (!isPlainObject(parsed)) {
    return [
      {
        severity: "error",
        message: "Report model YAML must be a mapping/object.",
        startLineNumber: 1,
        startColumn: 1,
        endLineNumber: 1,
        endColumn: 2,
        source: DIAGNOSTIC_SOURCE,
      },
    ];
  }

  // Only enforce canonical schema diagnostics when the document uses canonical envelope (`model:`)
  // or canonical isomorphic shape (not legacy unwrapped v2 or Instant BI JSON).
  if (!isPlainObject(parsed.model) && !(parsed.version || parsed.profile || Array.isArray(parsed.bands))) {
    return [];
  }

  const locIndex = indexYamlLocations(text);
  const diagnostics = [];
  const seenMessages = new Set();

  const pushDiag = (severity, message, pathSegments = [], preferKeyRange = false) => {
    const dedup = `${severity}:${message}:${JSON.stringify(pathSegments)}`;
    if (seenMessages.has(dedup)) return;
    seenMessages.add(dedup);
    const loc = locateRangeForPath(locIndex, pathSegments);
    const range = preferKeyRange && loc.keyRange ? loc.keyRange : loc;
    diagnostics.push({
      severity,
      message,
      startLineNumber: range.startLineNumber || 1,
      startColumn: range.startColumn || 1,
      endLineNumber: range.endLineNumber || 1,
      endColumn: Math.max((range.startColumn || 1) + 1, range.endColumn || 2),
      source: DIAGNOSTIC_SOURCE,
    });
  };

  const validateNode = (value, nodeSchema, pathSegments) => {
    const resolved = resolveSchemaNode(nodeSchema, schema);
    if (!isPlainObject(resolved)) return;

    const candidates = collectCandidateSchemas(resolved, schema);
    const isUnion = candidates.length > 1;

    if (!isUnion) {
      const expectedTypes = collectSchemaTypes(resolved, schema);
      if (expectedTypes.length && !matchesJsonSchemaType(value, expectedTypes)) {
        const pathLabel = pathSegments.join(".") || "root";
        pushDiag(
          "error",
          `Property "${pathLabel}" must be of type ${expectedTypes.join(" or ")}.`,
          pathSegments,
        );
        return;
      }
    } else {
      const unionTypes = Array.from(
        new Set(candidates.flatMap((c) => collectSchemaTypes(c, schema))),
      );
      if (unionTypes.length && !matchesJsonSchemaType(value, unionTypes)) {
        const pathLabel = pathSegments.join(".") || "root";
        pushDiag(
          "error",
          `Property "${pathLabel}" must be of type ${unionTypes.join(" or ")}.`,
          pathSegments,
        );
        return;
      }
    }

    // Enum check
    const enums = collectSchemaEnums(resolved, schema);
    if (enums.length && typeof value !== "object") {
      // Case-insensitive match allowed for layout.page.orientation in unified-report-schema
      const isOrientation = pathSegments.join(".").endsWith("layout.page.orientation");
      const matched = isOrientation
        ? enums.some((e) => String(e).toLowerCase() === String(value).toLowerCase())
        : enums.includes(value);
      if (!matched) {
        const pathLabel = pathSegments.join(".");
        pushDiag(
          "error",
          `Invalid value "${value}" for "${pathLabel}". Allowed values: ${enums.slice(0, 15).join(", ")}${enums.length > 15 ? ", ..." : ""}.`,
          pathSegments,
        );
      }
    }

    if (Array.isArray(value)) {
      const itemSchema = getArrayItemSchema(resolved, schema);
      if (itemSchema) {
        value.forEach((item, idx) => {
          validateNode(item, itemSchema, [...pathSegments, idx]);
        });
      }
      return;
    }

    if (isPlainObject(value)) {
      const merged = mergeObjectPropertiesFromSchema(resolved, schema);

      // Required keys check
      merged.required.forEach((reqKey) => {
        if (value[reqKey] === undefined || value[reqKey] === null || value[reqKey] === "") {
          pushDiag(
            "error",
            `Missing required property "${reqKey}" in "${pathSegments.join(".") || "root"}".`,
            pathSegments,
            true,
          );
        }
      });

      // Unknown properties & nested properties check
      Object.entries(value).forEach(([k, v]) => {
        // Internal-only keys (e.g. `_preserve`) are never validated or reported.
        if (HIDDEN_MODEL_KEYS.includes(k)) return;
        const childPath = [...pathSegments, k];
        if (merged.properties[k]) {
          validateNode(v, merged.properties[k], childPath);
          return;
        }
        let matchedPattern = null;
        for (const [pat, patSchema] of Object.entries(merged.patternProperties)) {
          try {
            if (new RegExp(pat).test(k)) {
              matchedPattern = patSchema;
              break;
            }
          } catch {
            // Ignore
          }
        }
        if (matchedPattern) {
          validateNode(v, matchedPattern, childPath);
          return;
        }
        if (merged.additionalProperties === false) {
          pushDiag(
            "error",
            `Unknown property "${k}" in "${pathSegments.join(".") || "root"}".`,
            childPath,
            true,
          );
        } else if (isPlainObject(merged.additionalProperties)) {
          validateNode(v, merged.additionalProperties, childPath);
        }
      });
    }
  };

  if (isPlainObject(parsed.model)) {
    validateNode(parsed, schema, []);
  } else {
    validateNode(parsed, { $ref: "#/$defs/ReportModel" }, []);
  }

  if (options.includeReportModelContract === false) {
    return diagnostics;
  }

  // Semantic field-reference & schema contract parity checks
  const rootPrefix = isPlainObject(parsed.model) ? ["model"] : [];
  const m = isPlainObject(parsed.model) ? parsed.model : parsed;

  if (Array.isArray(m.data?.fields) && m.data.fields.length > 0) {
    const validFieldSet = new Set(
      m.data.fields
        .filter((f) => isPlainObject(f) && String(f.name || "").trim())
        .map((f) => String(f.name).trim()),
    );

    const checkFieldRef = (refVal, pathSegments, allowAll = false) => {
      if (typeof refVal !== "string") return;
      const clean = refVal.trim();
      if (!clean) return;
      if (allowAll && clean === "All") return;
      if (!validFieldSet.has(clean)) {
        pushDiag(
          "warning",
          `Field "${clean}" is not declared in model.data.fields.`,
          pathSegments,
        );
      }
    };

    if (Array.isArray(m.bands)) {
      m.bands.forEach((band, bIdx) => {
        if (!isPlainObject(band) || !Array.isArray(band.elements)) return;
        band.elements.forEach((el, eIdx) => {
          if (!isPlainObject(el)) return;
          const elPath = [...rootPrefix, "bands", bIdx, "elements", eIdx];
          if (el.type === "field") {
            checkFieldRef(el.field, [...elPath, "field"]);
          }
          if (isPlainObject(el.encodings)) {
            Object.entries(el.encodings).forEach(([ch, val]) => {
              if (!GOG_ENCODING_CHANNELS.includes(ch)) return;
              if (Array.isArray(val)) {
                val.forEach((item, idx) => checkFieldRef(item, [...elPath, "encodings", ch, idx]));
              } else {
                checkFieldRef(val, [...elPath, "encodings", ch]);
              }
            });
          }
          if (Array.isArray(el.series)) {
            el.series.forEach((s, sIdx) => {
              if (!isPlainObject(s)) return;
              checkFieldRef(s.field, [...elPath, "series", sIdx, "field"]);
              if (isPlainObject(s.encodings)) {
                Object.entries(s.encodings).forEach(([ch, val]) => {
                  if (!GOG_ENCODING_CHANNELS.includes(ch)) return;
                  if (Array.isArray(val)) {
                    val.forEach((item, idx) =>
                      checkFieldRef(item, [...elPath, "series", sIdx, "encodings", ch, idx]),
                    );
                  } else {
                    checkFieldRef(val, [...elPath, "series", sIdx, "encodings", ch]);
                  }
                });
              }
            });
          }
          if (Array.isArray(el.axes?.fields)) {
            el.axes.fields.forEach((af, aIdx) => {
              if (isPlainObject(af)) {
                checkFieldRef(af.field, [...elPath, "axes", "fields", aIdx, "field"]);
              }
            });
          }
          if (Array.isArray(el.formatting?.formatFields)) {
            el.formatting.formatFields.forEach((ff, fIdx) => {
              if (isPlainObject(ff)) {
                checkFieldRef(ff.field, [...elPath, "formatting", "formatFields", fIdx, "field"]);
              }
            });
          }
          if (el.colors?.conditional?.field) {
            checkFieldRef(el.colors.conditional.field, [...elPath, "colors", "conditional", "field"]);
          }
          if (Array.isArray(el.referenceLines)) {
            el.referenceLines.forEach((rl, rIdx) => {
              if (isPlainObject(rl)) {
                checkFieldRef(rl.field, [...elPath, "referenceLines", rIdx, "field"], true);
              }
            });
          }
        });
      });
    }
  }

  // Run validateUnifiedReportModel for full profile & groupRef parity
  const contractResult = validateUnifiedReportModel(parsed, {
    defaultProfile: options.defaultProfile || "minimal",
  });
  contractResult.errors.forEach((msg) => {
    const bandMatch = msg.match(/model\.bands\[(\d+)\]/);
    const elMatch = msg.match(/elements\[(\d+)\]/);
    const pathSegs = [...rootPrefix];
    if (bandMatch) {
      pathSegs.push("bands", Number(bandMatch[1]));
      if (elMatch) pathSegs.push("elements", Number(elMatch[1]));
    }
    pushDiag("error", msg, pathSegs);
  });
  contractResult.warnings.forEach((msg) => {
    const bandMatch = msg.match(/Band "([^"]+)"/);
    let pathSegs = [...rootPrefix];
    if (bandMatch && Array.isArray(m.bands)) {
      const idx = m.bands.findIndex((b) => b?.name === bandMatch[1]);
      if (idx >= 0) pathSegs = [...rootPrefix, "bands", idx, "name"];
    }
    pushDiag("warning", msg, pathSegs);
  });

  const semanticDiags = validateReportModelSemantics(text, "yaml");
  semanticDiags.forEach((sd) => {
    const dedup = `${sd.severity}:${sd.message}:${sd.startLineNumber}:${sd.startColumn}`;
    if (!seenMessages.has(dedup)) {
      seenMessages.add(dedup);
      diagnostics.push(sd);
    }
  });

  return diagnostics;
};

const getSchemaVisualizationTypes = () =>
  REPORT_MODEL_JSON_SCHEMA?.$defs?.BandElement?.properties?.type?.enum || [
    "table",
    "bar",
    "line",
    "pie",
    "card",
    "gridChart",
    "map",
  ];

const getSchemaBandNames = () =>
  REPORT_MODEL_JSON_SCHEMA?.$defs?.BandConfig?.properties?.name?.enum || [
    "Minimal",
    "header",
    "detail",
    "footer",
  ];

const getSchemaProfiles = () =>
  REPORT_MODEL_JSON_SCHEMA?.$defs?.ReportModel?.properties?.profile?.enum || REPORT_PROFILES;

const editDistance = (a = "", b = "") => {
  const s1 = String(a).toLowerCase();
  const s2 = String(b).toLowerCase();
  const dp = Array.from({ length: s1.length + 1 }, () =>
    Array(s2.length + 1).fill(0),
  );
  for (let i = 0; i <= s1.length; i += 1) dp[i][0] = i;
  for (let j = 0; j <= s2.length; j += 1) dp[0][j] = j;
  for (let i = 1; i <= s1.length; i += 1) {
    for (let j = 1; j <= s2.length; j += 1) {
      const cost = s1[i - 1] === s2[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost,
      );
    }
  }
  return dp[s1.length][s2.length];
};

const rankClosestMatches = (target = "", candidates = [], limit = 4) =>
  [...candidates]
    .sort((a, b) => {
      const scoreA =
        editDistance(target, a) -
        (String(a).toLowerCase().startsWith(String(target).slice(0, 2).toLowerCase()) ? 1 : 0);
      const scoreB =
        editDistance(target, b) -
        (String(b).toLowerCase().startsWith(String(target).slice(0, 2).toLowerCase()) ? 1 : 0);
      return scoreA - scoreB;
    })
    .slice(0, limit);

export const indexJsonLocations = (text = "") => {
  const str = String(text || "");
  const len = str.length;
  const lineOffsets = [0];
  for (let i = 0; i < len; i += 1) {
    if (str[i] === "\n") lineOffsets.push(i + 1);
  }

  const offsetToPos = (offset) => {
    let low = 0;
    let high = lineOffsets.length - 1;
    while (low <= high) {
      const mid = (low + high) >> 1;
      if (lineOffsets[mid] <= offset) low = mid + 1;
      else high = mid - 1;
    }
    const lineIdx = Math.max(0, high);
    return {
      lineNumber: lineIdx + 1,
      column: offset - lineOffsets[lineIdx] + 1,
    };
  };

  const makeRange = (startOffset, endOffset) => {
    const start = offsetToPos(startOffset);
    const end = offsetToPos(endOffset);
    return {
      startLineNumber: start.lineNumber,
      startColumn: start.column,
      endLineNumber: end.lineNumber,
      endColumn: end.column,
    };
  };

  let idx = 0;
  const byPath = new Map();
  const entries = [];

  const skipWs = () => {
    while (idx < len && /\s/.test(str[idx])) idx += 1;
  };

  const readString = () => {
    const start = idx;
    idx += 1;
    let out = "";
    while (idx < len) {
      const ch = str[idx];
      if (ch === "\\") {
        out += str.slice(idx, idx + 2);
        idx += 2;
        continue;
      }
      if (ch === '"') {
        idx += 1;
        return { raw: str.slice(start, idx), value: out, start, end: idx };
      }
      out += ch;
      idx += 1;
    }
    return { raw: str.slice(start, idx), value: out, start, end: idx };
  };

  const parseValue = (path, keyRange = null) => {
    skipWs();
    if (idx >= len) return;
    const ch = str[idx];

    if (ch === "{") {
      const objStart = idx;
      idx += 1;
      skipWs();
      if (str[idx] === "}") {
        idx += 1;
        byPath.set(JSON.stringify(path), {
          path,
          keyRange,
          valueRange: makeRange(objStart, idx),
          kind: "object",
        });
        return;
      }
      while (idx < len) {
        skipWs();
        if (str[idx] !== '"') break;
        const keyTok = readString();
        const kRange = makeRange(keyTok.start, keyTok.end);
        skipWs();
        if (str[idx] === ":") idx += 1;
        parseValue([...path, keyTok.value], kRange);
        skipWs();
        if (str[idx] === ",") {
          idx += 1;
          continue;
        }
        if (str[idx] === "}") {
          idx += 1;
          break;
        }
        break;
      }
      byPath.set(JSON.stringify(path), {
        path,
        keyRange,
        valueRange: makeRange(objStart, idx),
        kind: "object",
      });
      return;
    }

    if (ch === "[") {
      const arrStart = idx;
      idx += 1;
      skipWs();
      if (str[idx] === "]") {
        idx += 1;
        byPath.set(JSON.stringify(path), {
          path,
          keyRange,
          valueRange: makeRange(arrStart, idx),
          kind: "array",
        });
        return;
      }
      let itemIdx = 0;
      while (idx < len) {
        parseValue([...path, itemIdx], null);
        itemIdx += 1;
        skipWs();
        if (str[idx] === ",") {
          idx += 1;
          continue;
        }
        if (str[idx] === "]") {
          idx += 1;
          break;
        }
        break;
      }
      byPath.set(JSON.stringify(path), {
        path,
        keyRange,
        valueRange: makeRange(arrStart, idx),
        kind: "array",
      });
      return;
    }

    if (ch === '"') {
      const valTok = readString();
      const entry = {
        path,
        keyRange,
        valueRange: makeRange(valTok.start, valTok.end),
        valueText: valTok.value,
        rawValueText: valTok.raw,
        kind: "string",
      };
      byPath.set(JSON.stringify(path), entry);
      entries.push(entry);
      return;
    }

    const primStart = idx;
    while (idx < len && !/[\s,}\]]/.test(str[idx])) idx += 1;
    const raw = str.slice(primStart, idx);
    const entry = {
      path,
      keyRange,
      valueRange: makeRange(primStart, idx),
      valueText: raw,
      rawValueText: raw,
      kind: "primitive",
    };
    byPath.set(JSON.stringify(path), entry);
    entries.push(entry);
  };

  try {
    parseValue([]);
  } catch {
    // Return partial locations if JSON is mid-edit
  }
  return { byPath, entries };
};

const isPositionInRange = (lineNumber, column, range) => {
  if (!range) return false;
  if (lineNumber < range.startLineNumber || lineNumber > range.endLineNumber) return false;
  if (lineNumber === range.startLineNumber && column < range.startColumn) return false;
  if (lineNumber === range.endLineNumber && column > range.endColumn) return false;
  return true;
};

const parseDocumentSafely = (text = "", language = "yaml") => {
  const trimmed = String(text || "").trim();
  if (!trimmed) return null;
  try {
    if (language === "json") {
      const parsed = JSON.parse(trimmed);
      return isPlainObject(parsed) ? parsed : null;
    }
    const parsed = loadYamlAsJson(text);
    return isPlainObject(parsed) ? parsed : null;
  } catch {
    return null;
  }
};

export const formatReportModelDocument = (text = "", language = "yaml") => {
  const trimmed = String(text || "").trim();
  if (!trimmed) return null;
  const parsed = parseDocumentSafely(text, language);
  if (!parsed) return null;

  if (language === "json") {
    return `${JSON.stringify(parsed, null, 2)}\n`;
  }

  const schemaDirective = extractYamlSchemaDirective(text) || undefined;
  const hasCanonical = isPlainObject(parsed.model);
  return formatModelObject(parsed, "yaml", {
    includeSchemaDirective: hasCanonical || Boolean(schemaDirective),
    ...(schemaDirective ? { schemaDirective } : {}),
  });
};

const SNIPPET_TEMPLATES = [
  {
    id: "minimal-report",
    label: "Minimal Report",
    detail: "Complete Minimal Report template with SQL data, fields, and bar chart",
    scopes: ["root", "model"],
    profiles: ["minimal"],
    yamlLines: (indent) => {
      const p = " ".repeat(indent);
      return [
        `${p}$schema: ${REPORT_MODEL_SCHEMA_URL}`,
        `${p}model:`,
        `${p}  version: "1.0"`,
        `${p}  name: Sample Report`,
        `${p}  type: report`,
        `${p}  profile: minimal`,
        `${p}  dependency:`,
        `${p}    source: sample.metadata`,
        `${p}    location: /Sample`,
        `${p}  data:`,
        `${p}    query: |-`,
        `${p}      SELECT category, SUM(amount) AS total_amount`,
        `${p}      FROM sample_table`,
        `${p}      GROUP BY category`,
        `${p}    fields:`,
        `${p}      - name: category`,
        `${p}        type: string`,
        `${p}      - name: total_amount`,
        `${p}        type: decimal`,
        `${p}  bands:`,
        `${p}    - name: Minimal`,
        `${p}      label: Analysis Body`,
        `${p}      elements:`,
        `${p}        - id: primary-viz`,
        `${p}          type: bar`,
        `${p}          encodings:`,
        `${p}            x-axis: category`,
        `${p}            y-axis: total_amount`,
      ].join("\n");
    },
    jsonValue: {
      model: {
        version: "1.0",
        name: "Sample Report",
        type: "report",
        profile: "minimal",
        dependency: { source: "sample.metadata", location: "/Sample" },
        data: {
          query: "SELECT category, SUM(amount) AS total_amount FROM sample_table GROUP BY category",
          fields: [
            { name: "category", type: "string" },
            { name: "total_amount", type: "decimal" },
          ],
        },
        bands: [
          {
            name: "Minimal",
            label: "Analysis Body",
            elements: [
              {
                id: "primary-viz",
                type: "bar",
                encodings: { "x-axis": "category", "y-axis": "total_amount" },
              },
            ],
          },
        ],
      },
    },
  },
  {
    id: "table-element",
    label: "Table",
    detail: "Table visualization element snippet",
    scopes: ["element"],
    yamlLines: (indent) => {
      const p = " ".repeat(indent);
      return [
        `${p}id: primary-table`,
        `${p}type: table`,
        `${p}columns:`,
        `${p}  - category`,
        `${p}  - total_amount`,
        `${p}options:`,
        `${p}  table:`,
        `${p}    recordsPerPage: 10`,
        `${p}    horizontalScroll: false`,
      ].join("\n");
    },
    jsonValue: {
      id: "primary-table",
      type: "table",
      columns: ["category", "total_amount"],
      options: { table: { recordsPerPage: 10, horizontalScroll: false } },
    },
  },
  {
    id: "bar-chart",
    label: "Bar Chart",
    detail: "Bar chart element snippet with encodings and bar options",
    scopes: ["element"],
    yamlLines: (indent) => {
      const p = " ".repeat(indent);
      return [
        `${p}id: bar-chart`,
        `${p}type: bar`,
        `${p}encodings:`,
        `${p}  x-axis: category`,
        `${p}  y-axis: total_amount`,
        `${p}legend:`,
        `${p}  show: true`,
        `${p}  legendPosition: right`,
        `${p}options:`,
        `${p}  bar:`,
        `${p}    barType: stacked`,
        `${p}    autoFit: true`,
      ].join("\n");
    },
    jsonValue: {
      id: "bar-chart",
      type: "bar",
      encodings: { "x-axis": "category", "y-axis": "total_amount" },
      legend: { show: true, legendPosition: "right" },
      options: { bar: { barType: "stacked", autoFit: true } },
    },
  },
  {
    id: "line-chart",
    label: "Line Chart",
    detail: "Line chart element snippet with smooth line options",
    scopes: ["element"],
    yamlLines: (indent) => {
      const p = " ".repeat(indent);
      return [
        `${p}id: line-chart`,
        `${p}type: line`,
        `${p}encodings:`,
        `${p}  x-axis: order_date`,
        `${p}  y-axis: total_amount`,
        `${p}options:`,
        `${p}  line:`,
        `${p}    smooth: true`,
      ].join("\n");
    },
    jsonValue: {
      id: "line-chart",
      type: "line",
      encodings: { "x-axis": "order_date", "y-axis": "total_amount" },
      options: { line: { smooth: true } },
    },
  },
  {
    id: "pie-chart",
    label: "Pie Chart",
    detail: "Pie chart element snippet with color and radial options",
    scopes: ["element"],
    yamlLines: (indent) => {
      const p = " ".repeat(indent);
      return [
        `${p}id: pie-chart`,
        `${p}type: pie`,
        `${p}encodings:`,
        `${p}  x-axis: category`,
        `${p}  y-axis: total_amount`,
        `${p}  color: category`,
        `${p}options:`,
        `${p}  radial:`,
        `${p}    showRadialLabel: true`,
        `${p}    showRadialValue: true`,
      ].join("\n");
    },
    jsonValue: {
      id: "pie-chart",
      type: "pie",
      encodings: { "x-axis": "category", "y-axis": "total_amount", color: "category" },
      options: { radial: { showRadialLabel: true, showRadialValue: true } },
    },
  },
  {
    id: "kpi-card",
    label: "KPI",
    detail: "KPI Card element snippet with card options",
    scopes: ["element"],
    yamlLines: (indent) => {
      const p = " ".repeat(indent);
      return [
        `${p}id: kpi-card`,
        `${p}type: card`,
        `${p}encodings:`,
        `${p}  y-axis: total_amount`,
        `${p}options:`,
        `${p}  card:`,
        `${p}    showTitle: true`,
        `${p}    title: Total Amount`,
        `${p}    prefix: "$"`,
      ].join("\n");
    },
    jsonValue: {
      id: "kpi-card",
      type: "card",
      encodings: { "y-axis": "total_amount" },
      options: { card: { showTitle: true, title: "Total Amount", prefix: "$" } },
    },
  },
  {
    id: "filters-block",
    label: "Filters",
    detail: "Report filters snippet (multi-select and date-range)",
    scopes: ["model", "filter"],
    yamlLines: (indent, scope) => {
      const p = " ".repeat(indent);
      if (scope === "filter") {
        return [
          `${p}id: category_filter`,
          `${p}field: sample_table.category`,
          `${p}label: Category`,
          `${p}type: multi-select`,
          `${p}operator: in`,
          `${p}values: []`,
        ].join("\n");
      }
      return [
        `${p}filters:`,
        `${p}  - id: category_filter`,
        `${p}    field: sample_table.category`,
        `${p}    label: Category`,
        `${p}    type: multi-select`,
        `${p}    operator: in`,
        `${p}    values: []`,
      ].join("\n");
    },
    jsonValue: [
      {
        id: "category_filter",
        field: "sample_table.category",
        label: "Category",
        type: "multi-select",
        operator: "in",
        values: [],
      },
    ],
  },
  {
    id: "dashboard-widgets",
    label: "Dashboard Widgets",
    detail: "Dashboard model or positioned widget snippet",
    scopes: ["root", "element"],
    profiles: ["dashboard"],
    yamlLines: (indent, scope) => {
      const p = " ".repeat(indent);
      if (scope === "element") {
        return [
          `${p}id: dashboard-widget`,
          `${p}type: bar`,
          `${p}position:`,
          `${p}  x: 0`,
          `${p}  y: 0`,
          `${p}  width: 6`,
          `${p}  height: 4`,
          `${p}encodings:`,
          `${p}  x-axis: category`,
          `${p}  y-axis: total_amount`,
        ].join("\n");
      }
      return [
        `${p}$schema: ${REPORT_MODEL_SCHEMA_URL}`,
        `${p}model:`,
        `${p}  version: "1.0"`,
        `${p}  name: Sales Dashboard`,
        `${p}  type: dashboard`,
        `${p}  profile: dashboard`,
        `${p}  bands:`,
        `${p}    - name: detail`,
        `${p}      elements:`,
        `${p}        - id: kpi-widget`,
        `${p}          type: card`,
        `${p}          position:`,
        `${p}            x: 0`,
        `${p}            y: 0`,
        `${p}            width: 4`,
        `${p}            height: 2`,
        `${p}          encodings:`,
        `${p}            y-axis: total_amount`,
        `${p}        - id: chart-widget`,
        `${p}          type: bar`,
        `${p}          position:`,
        `${p}            x: 4`,
        `${p}            y: 0`,
        `${p}            width: 8`,
        `${p}            height: 4`,
        `${p}          encodings:`,
        `${p}            x-axis: category`,
        `${p}            y-axis: total_amount`,
      ].join("\n");
    },
    jsonValue: {
      id: "dashboard-widget",
      type: "bar",
      position: { x: 0, y: 0, width: 6, height: 4 },
      encodings: { "x-axis": "category", "y-axis": "total_amount" },
    },
  },
];

export const getReportModelSnippets = (
  text = "",
  lineNumber = 1,
  column = 1,
  language = "yaml",
  yamlCtx = null,
  options = {},
) => {
  const docProfileMatch = String(text || "").match(
    /(?:"profile"|'profile'|\bprofile)\s*:\s*['"]?(minimal|detailed|dashboard)\b/i,
  );
  const rawProfile = options?.profile || docProfileMatch?.[1] || "";
  const activeProfile = rawProfile ? String(rawProfile).trim().toLowerCase() : "";

  let scope = "root";
  let indent = 0;
  let replaceRange = {
    startLineNumber: lineNumber,
    startColumn: column,
    endLineNumber: lineNumber,
    endColumn: column,
  };
  let prefix = "";

  if (language === "yaml" && yamlCtx) {
    if (yamlCtx.isInsideBlockScalar || yamlCtx.mode === "value") {
      return [];
    }
    const strPath = (yamlCtx.path || []).filter((s) => typeof s === "string").join(".");
    if (strPath === "model.bands.elements") scope = "element";
    else if (strPath === "model.filters") scope = "filter";
    else if (strPath === "model") scope = "model";
    else if (strPath === "") scope = "root";
    else return [];

    indent = yamlCtx.indent || 0;
    prefix = yamlCtx.prefix || "";
    replaceRange = yamlCtx.replaceRange || replaceRange;
  } else if (language === "json") {
    const lines = String(text || "").split(/\r?\n/);
    const currentLine = lines[Math.max(0, lineNumber - 1)] || "";
    prefix = currentLine.slice(0, Math.max(0, column - 1)).trim().replace(/^"/, "");
    if (!String(text || "").trim()) {
      scope = "root";
    } else if (/elements/i.test(lines.slice(Math.max(0, lineNumber - 6), lineNumber).join("\n"))) {
      scope = "element";
    } else if (/filters/i.test(lines.slice(Math.max(0, lineNumber - 6), lineNumber).join("\n"))) {
      scope = "filter";
    } else {
      scope = "model";
    }
  }

  return SNIPPET_TEMPLATES.filter(
    (tpl) =>
      tpl.scopes.includes(scope) &&
      (!activeProfile || !Array.isArray(tpl.profiles) || tpl.profiles.includes(activeProfile)) &&
      (!prefix || tpl.label.toLowerCase().includes(prefix.toLowerCase())),
  ).map((tpl) => {
    const rawInsert =
      language === "json"
        ? JSON.stringify(tpl.jsonValue, null, 2)
        : tpl.yamlLines(0, scope)
          .split("\n")
          .map((ln, idx) => (idx === 0 ? ln.trimStart() : `${" ".repeat(indent)}${ln}`))
          .join("\n");

    return {
      label: tpl.label,
      kind: 15,
      detail: `${tpl.detail} (${language.toUpperCase()} snippet)`,
      documentation: {
        value: `**${tpl.label}**\n\n\`\`\`${language}\n${language === "json" ? rawInsert : tpl.yamlLines(0, scope)
          }\n\`\`\``,
      },
      insertText: rawInsert,
      range: replaceRange,
      sortText: `2_snippet_${tpl.id}`,
    };
  });
};

export const validateReportModelSemantics = (text = "", language = "yaml") => {
  const parsed = parseDocumentSafely(text, language);
  if (!parsed) return [];

  if (
    !isPlainObject(parsed.model) &&
    !(parsed.version || parsed.profile || Array.isArray(parsed.bands))
  ) {
    return [];
  }

  const rootPrefix = isPlainObject(parsed.model) ? ["model"] : [];
  const m = isPlainObject(parsed.model) ? parsed.model : parsed;
  const profile = m.profile || "minimal";

  const jsonIndex = language === "json" ? indexJsonLocations(text) : null;
  const yamlIndex = language === "yaml" ? indexYamlLocations(text) : null;

  const locate = (pathSegments = [], preferKey = false) => {
    if (jsonIndex) {
      const exact = jsonIndex.byPath.get(JSON.stringify(pathSegments));
      if (exact) return (preferKey && exact.keyRange) || exact.valueRange || exact.keyRange;
      for (let len = pathSegments.length - 1; len >= 1; len -= 1) {
        const p = jsonIndex.byPath.get(JSON.stringify(pathSegments.slice(0, len)));
        if (p) return p.keyRange || p.valueRange;
      }
    } else if (yamlIndex) {
      const range = locateRangeForPath(yamlIndex, pathSegments);
      return preferKey && range.keyRange ? range.keyRange : range;
    }
    return { startLineNumber: 1, startColumn: 1, endLineNumber: 1, endColumn: 2 };
  };

  const diagnostics = [];
  const seen = new Set();
  const pushSemantic = (severity, message, pathSegments = [], preferKey = false) => {
    const key = `${severity}:${message}:${JSON.stringify(pathSegments)}`;
    if (seen.has(key)) return;
    seen.add(key);
    const r = locate(pathSegments, preferKey);
    diagnostics.push({
      severity,
      message,
      startLineNumber: r.startLineNumber || 1,
      startColumn: r.startColumn || 1,
      endLineNumber: r.endLineNumber || 1,
      endColumn: Math.max((r.startColumn || 1) + 1, r.endColumn || 2),
      source: DIAGNOSTIC_SOURCE,
    });
  };

  if (isPlainObject(m.dependency)) {
    const depPath = [...rootPrefix, "dependency"];
    const depKeys = Object.keys(m.dependency);
    if (!depKeys.length) {
      pushSemantic(
        "warning",
        "model.dependency is empty; specify source and location.",
        depPath,
        true,
      );
    } else {
      const src = typeof m.dependency.source === "string" ? m.dependency.source.trim() : "";
      const loc = typeof m.dependency.location === "string" ? m.dependency.location.trim() : "";
      if (src && !loc && m.dependency.location !== "") {
        pushSemantic(
          "warning",
          `Dependency source "${src}" has no location directory specified.`,
          [...depPath, "source"],
        );
      }
      if (loc && loc.includes("\\")) {
        pushSemantic(
          "warning",
          `Dependency location "${loc}" should use forward slashes (e.g. "/Folder").`,
          [...depPath, "location"],
        );
      }
      if (m.dependency.type === "cube" && src.toLowerCase().endsWith(".metadata")) {
        pushSemantic(
          "warning",
          `Dependency type is "cube" but source "${src}" references a .metadata file.`,
          [...depPath, "type"],
        );
      } else if (src.toLowerCase().endsWith(".cube") && m.dependency.type !== "cube") {
        pushSemantic(
          "warning",
          `Dependency source "${src}" references a .cube file; set dependency.type to "cube".`,
          [...depPath, "source"],
        );
      } else if (
        src &&
        src.includes(".") &&
        !src.toLowerCase().endsWith(".metadata") &&
        !src.toLowerCase().endsWith(".cube")
      ) {
        pushSemantic(
          "warning",
          `Dependency source "${src}" uses an unrecognized extension (expected .metadata or .cube).`,
          [...depPath, "source"],
        );
      }
    }
  }

  const capabilities = PROFILE_CAPABILITIES[profile] || PROFILE_CAPABILITIES.minimal;
  if (profile === "minimal") {
    if (Array.isArray(m.groups) && m.groups.length > 0) {
      pushSemantic(
        "warning",
        `Profile "minimal" ignores model.groups; use profile "detailed" for grouped paginated reports.`,
        [...rootPrefix, "groups"],
        true,
      );
    }
  } else if (profile === "detailed") {
    if (capabilities.requirePageSetup && !isPlainObject(m.layout?.page)) {
      pushSemantic(
        "warning",
        `Profile "detailed" requires layout.page configuration (size, orientation, margins).`,
        isPlainObject(m.layout) ? [...rootPrefix, "layout"] : [...rootPrefix, "profile"],
        true,
      );
    }
  } else if (profile === "dashboard") {
    if (m.type && m.type !== "dashboard") {
      pushSemantic(
        "warning",
        `Profile "dashboard" expects model.type to be "dashboard" instead of "${m.type}".`,
        [...rootPrefix, "type"],
      );
    }
    if (Array.isArray(m.groups) && m.groups.length > 0) {
      pushSemantic(
        "warning",
        `Profile "dashboard" does not support model.groups.`,
        [...rootPrefix, "groups"],
        true,
      );
    }
  }

  const declaredFields = Array.isArray(m.data?.fields)
    ? m.data.fields
      .filter((f) => isPlainObject(f) && String(f.name || "").trim())
      .map((f) => String(f.name).trim())
    : [];
  const declaredFieldSet = new Set(declaredFields);

  const rawSql =
    typeof m.data?.query === "string" && isSqlQueryString(m.data.query)
      ? m.data.query
      : typeof m.data?.sql === "string" && isSqlQueryString(m.data.sql)
        ? m.data.sql
        : "";
  const sqlAliases = rawSql
    ? extractSqlSelectOutputAliases(rawSql).filter(Boolean)
    : [];
  const concreteSqlAliases = sqlAliases.includes("*") ? [] : sqlAliases;
  const sqlAliasSet = new Set(concreteSqlAliases);

  if (concreteSqlAliases.length > 0 && declaredFields.length > 0) {
    const missingInDataFields = concreteSqlAliases.filter(
      (alias) => !declaredFieldSet.has(alias),
    );
    if (missingInDataFields.length > 0) {
      pushSemantic(
        "warning",
        `SQL output alias "${missingInDataFields[0]}" is missing from model.data.fields.`,
        [...rootPrefix, "data", "fields"],
        true,
      );
    }
  }

  const seenElementIds = new Map();
  let sawEncodingFieldRefWithoutDataFields = false;

  const validateFieldBinding = (fieldRef, refPath, allowAll = false) => {
    if (typeof fieldRef !== "string") return;
    const clean = fieldRef.trim();
    if (!clean || (allowAll && clean === "All")) return;

    if (declaredFieldSet.size === 0) {
      sawEncodingFieldRefWithoutDataFields = true;
    } else if (language === "json" && !declaredFieldSet.has(clean)) {
      pushSemantic(
        "warning",
        `Field "${clean}" is not declared in model.data.fields.`,
        refPath,
      );
    }

    if (sqlAliasSet.size > 0 && !sqlAliasSet.has(clean)) {
      pushSemantic(
        "warning",
        `Field "${clean}" does not match any SQL SELECT output alias in model.data.query (${concreteSqlAliases.join(", ")}).`,
        refPath,
      );
    }
  };

  if (Array.isArray(m.bands)) {
    m.bands.forEach((band, bIdx) => {
      if (!isPlainObject(band) || !Array.isArray(band.elements)) return;
      band.elements.forEach((el, eIdx) => {
        if (!isPlainObject(el)) return;
        const elPath = [...rootPrefix, "bands", bIdx, "elements", eIdx];

        if (typeof el.id === "string" && el.id.trim()) {
          const idClean = el.id.trim();
          if (seenElementIds.has(idClean)) {
            pushSemantic(
              "error",
              `Duplicate element id "${idClean}" detected across report bands.`,
              [...elPath, "id"],
            );
          } else {
            seenElementIds.set(idClean, elPath);
          }
        }

        if (!capabilities.allowElementPositioning && isPlainObject(el.position)) {
          pushSemantic(
            "warning",
            `Element position is ignored in "${profile}" profile (supported in "detailed" and "dashboard").`,
            [...elPath, "position"],
            true,
          );
        }

        if (el.type === "field") {
          validateFieldBinding(el.field, [...elPath, "field"]);
        }

        if (isPlainObject(el.encodings)) {
          Object.entries(el.encodings).forEach(([ch, val]) => {
            if (!GOG_ENCODING_CHANNELS.includes(ch)) return;
            if (Array.isArray(val)) {
              val.forEach((item, idx) =>
                validateFieldBinding(item, [...elPath, "encodings", ch, idx]),
              );
            } else {
              validateFieldBinding(val, [...elPath, "encodings", ch]);
            }
          });
        }

        if (Array.isArray(el.series)) {
          el.series.forEach((s, sIdx) => {
            if (!isPlainObject(s)) return;
            validateFieldBinding(s.field, [...elPath, "series", sIdx, "field"]);
            if (isPlainObject(s.encodings)) {
              Object.entries(s.encodings).forEach(([ch, val]) => {
                if (!GOG_ENCODING_CHANNELS.includes(ch)) return;
                if (Array.isArray(val)) {
                  val.forEach((item, idx) =>
                    validateFieldBinding(
                      item,
                      [...elPath, "series", sIdx, "encodings", ch, idx],
                    ),
                  );
                } else {
                  validateFieldBinding(
                    val,
                    [...elPath, "series", sIdx, "encodings", ch],
                  );
                }
              });
            }
          });
        }

        if (Array.isArray(el.axes?.fields)) {
          el.axes.fields.forEach((af, aIdx) => {
            if (isPlainObject(af)) {
              validateFieldBinding(af.field, [...elPath, "axes", "fields", aIdx, "field"]);
            }
          });
        }
        if (Array.isArray(el.formatting?.formatFields)) {
          el.formatting.formatFields.forEach((ff, fIdx) => {
            if (isPlainObject(ff)) {
              validateFieldBinding(
                ff.field,
                [...elPath, "formatting", "formatFields", fIdx, "field"],
              );
            }
          });
        }
        if (el.colors?.conditional?.field) {
          validateFieldBinding(
            el.colors.conditional.field,
            [...elPath, "colors", "conditional", "field"],
          );
        }
        if (Array.isArray(el.referenceLines)) {
          el.referenceLines.forEach((rl, rIdx) => {
            if (isPlainObject(rl)) {
              validateFieldBinding(
                rl.field,
                [...elPath, "referenceLines", rIdx, "field"],
                true,
              );
            }
          });
        }
      });
    });
  }

  if (
    sawEncodingFieldRefWithoutDataFields &&
    isPlainObject(m.data) &&
    (!Array.isArray(m.data.fields) || m.data.fields.length === 0)
  ) {
    pushSemantic(
      "warning",
      "Chart encodings reference fields, but model.data.fields is missing or empty.",
      [...rootPrefix, "data"],
      true,
    );
  }

  return diagnostics;
};

export const getReportModelCodeActions = (
  text = "",
  markers = [],
  language = "yaml",
  resourceUri = null,
) => {
  if (!Array.isArray(markers) || !markers.length) return [];

  const parsed = parseDocumentSafely(text, language);
  const m = isPlainObject(parsed?.model) ? parsed.model : parsed || {};
  const activeProfile = m?.profile || "minimal";
  const firstField =
    Array.isArray(m?.data?.fields) && m.data.fields[0]?.name
      ? String(m.data.fields[0].name)
      : "field_name";
  const lines = String(text || "").split(/\r?\n/);

  const actions = [];
  const makeEdit = (range, newText, title, marker, isPreferred = false) => ({
    title,
    kind: "quickfix",
    diagnostics: [marker],
    isPreferred,
    edit: {
      edits: [
        {
          resource: resourceUri,
          edit: { range, text: newText },
        },
      ],
    },
  });

  const getLineIndent = (lineNo) => {
    const ln = lines[Math.max(0, lineNo - 1)] || "";
    const dashMatch = ln.match(/^(\s*-\s+)/);
    if (dashMatch) return dashMatch[1].length;
    return ln.match(/^ */)?.[0]?.length || 0;
  };

  markers.forEach((marker) => {
    const msg = String(marker?.message || "");
    const lineNo = marker.startLineNumber || 1;
    const markerRange = {
      startLineNumber: marker.startLineNumber || 1,
      startColumn: marker.startColumn || 1,
      endLineNumber: marker.endLineNumber || 1,
      endColumn: marker.endColumn || 2,
    };

    const missingMatch = msg.match(/Missing required property "([^"]+)" in "([^"]*)"/);
    if (missingMatch) {
      const [, reqKey, parentPath] = missingMatch;
      const sampleVal =
        reqKey === "name"
          ? parentPath.includes("bands")
            ? "Minimal"
            : "field_name"
          : reqKey === "type"
            ? "bar"
            : reqKey === "field"
              ? firstField
              : "";

      const lineText = lines[lineNo - 1] || "";
      if (language === "yaml") {
        const indent = getLineIndent(lineNo);
        const eolCol = lineText.length + 1;
        actions.push(
          makeEdit(
            { startLineNumber: lineNo, startColumn: eolCol, endLineNumber: lineNo, endColumn: eolCol },
            `\n${" ".repeat(indent)}${reqKey}: ${sampleVal}`,
            `Insert required property "${reqKey}: ${sampleVal}"`,
            marker,
            true,
          ),
        );
      } else {
        const insertCol = lineText.indexOf("{") >= 0 ? lineText.indexOf("{") + 2 : lineText.length + 1;
        actions.push(
          makeEdit(
            { startLineNumber: lineNo, startColumn: insertCol, endLineNumber: lineNo, endColumn: insertCol },
            `"${reqKey}": ${JSON.stringify(sampleVal)}, `,
            `Insert required property "${reqKey}"`,
            marker,
            true,
          ),
        );
      }
      return;
    }

    if (msg.includes('is required for type "field"') && language === "yaml") {
      const lineText = lines[lineNo - 1] || "";
      const indent = getLineIndent(lineNo);
      const eolCol = lineText.length + 1;
      actions.push(
        makeEdit(
          { startLineNumber: lineNo, startColumn: eolCol, endLineNumber: lineNo, endColumn: eolCol },
          `\n${" ".repeat(indent)}field: ${firstField}`,
          `Insert required property "field: ${firstField}"`,
          marker,
          true,
        ),
      );
      return;
    }

    const invalidBandMatch =
      msg.match(/Invalid value "([^"]+)" for "[^"]*bands\.\d+\.name"/) ||
      msg.match(/model\.bands\[\d+\]\.name "([^"]+)" is not a recognized band/) ||
      msg.match(/Band "([^"]+)" is outside standard bands for profile "([^"]+)"/);
    if (invalidBandMatch) {
      const badBand = invalidBandMatch[1];
      const allowedForProfile =
        PROFILE_CAPABILITIES[activeProfile]?.allowedBands || getSchemaBandNames();
      rankClosestMatches(badBand, allowedForProfile, 3).forEach((cand, idx) => {
        actions.push(
          makeEdit(
            markerRange,
            language === "json" ? JSON.stringify(cand) : cand,
            `Replace band name with "${cand}"`,
            marker,
            idx === 0,
          ),
        );
      });
      if (msg.includes("outside standard bands") && getSchemaBandNames().includes(badBand)) {
        const profileLoc = lines.findIndex((l) => /\bprofile\s*:/.test(l));
        if (profileLoc >= 0) {
          const lineTxt = lines[profileLoc];
          const valIdx = lineTxt.indexOf(activeProfile);
          if (valIdx >= 0) {
            actions.push(
              makeEdit(
                {
                  startLineNumber: profileLoc + 1,
                  startColumn: valIdx + 1,
                  endLineNumber: profileLoc + 1,
                  endColumn: valIdx + 1 + activeProfile.length,
                },
                "detailed",
                `Switch model.profile to "detailed" to allow "${badBand}"`,
                marker,
                false,
              ),
            );
          }
        }
      }
      return;
    }

    const vizMatch = msg.match(/Invalid value "([^"]+)" for "[^"]*elements\.\d+\.type"/);
    if (vizMatch) {
      rankClosestMatches(vizMatch[1], getSchemaVisualizationTypes(), 4).forEach((cand, idx) => {
        actions.push(
          makeEdit(
            markerRange,
            language === "json" ? JSON.stringify(cand) : cand,
            `Replace visualization type with "${cand}"`,
            marker,
            idx === 0,
          ),
        );
      });
      return;
    }

    const encMatch = msg.match(/Unknown property "([^"]+)" in "[^"]*encodings"/);
    if (encMatch) {
      rankClosestMatches(encMatch[1], GOG_ENCODING_CHANNELS, 3).forEach((cand, idx) => {
        actions.push(
          makeEdit(
            markerRange,
            language === "json" ? JSON.stringify(cand) : cand,
            `Replace encoding channel with "${cand}"`,
            marker,
            idx === 0,
          ),
        );
      });
      return;
    }

    const profMatch =
      msg.match(/Invalid value "([^"]+)" for "[^"]*profile"/) ||
      msg.match(/model\.profile "([^"]+)" is invalid/);
    if (profMatch) {
      rankClosestMatches(profMatch[1], getSchemaProfiles(), 3).forEach((cand, idx) => {
        actions.push(
          makeEdit(
            markerRange,
            language === "json" ? JSON.stringify(cand) : cand,
            `Change profile to "${cand}"`,
            marker,
            idx === 0,
          ),
        );
      });
      return;
    }

    if (msg.includes('expects model.type to be "dashboard"')) {
      actions.push(
        makeEdit(
          markerRange,
          language === "json" ? '"dashboard"' : "dashboard",
          'Set model.type to "dashboard"',
          marker,
          true,
        ),
      );
      return;
    }

    if (msg.includes("requires layout.page") && language === "yaml") {
      const lineText = lines[lineNo - 1] || "";
      const indent = getLineIndent(lineNo);
      const pad = " ".repeat(indent);
      const snippet = /^\s*layout\s*:/.test(lineText)
        ? `\n${pad}  page:\n${pad}    size: A4\n${pad}    orientation: portrait`
        : `\n${pad}layout:\n${pad}  page:\n${pad}    size: A4\n${pad}    orientation: portrait`;
      actions.push(
        makeEdit(
          {
            startLineNumber: lineNo,
            startColumn: lineText.length + 1,
            endLineNumber: lineNo,
            endColumn: lineText.length + 1,
          },
          snippet,
          "Insert layout.page setup (A4 portrait)",
          marker,
          true,
        ),
      );
    }
  });

  return actions;
};

const getJsonTokenAtPosition = (text = "", lineNumber = 1, column = 1) => {
  const jsonIndex = indexJsonLocations(text);
  for (const entry of jsonIndex.entries) {
    if (entry.valueRange && isPositionInRange(lineNumber, column, entry.valueRange)) {
      return {
        mode: "value",
        path: entry.path,
        keyName: String(entry.path[entry.path.length - 1] || ""),
        valueText: entry.valueText,
        valueRange: entry.valueRange,
        keyRange: entry.keyRange,
      };
    }
    if (entry.keyRange && isPositionInRange(lineNumber, column, entry.keyRange)) {
      return {
        mode: "key",
        path: entry.path.slice(0, -1),
        keyName: String(entry.path[entry.path.length - 1] || ""),
        keyRange: entry.keyRange,
      };
    }
  }
  return null;
};

export const getReportModelDefinition = (
  text = "",
  lineNumber = 1,
  column = 1,
  language = "yaml",
  resourceUri = null,
  options = {},
) => {
  const parsed = parseDocumentSafely(text, language);
  if (!parsed) return null;

  const rootPrefix = isPlainObject(parsed.model) ? ["model"] : [];
  const m = isPlainObject(parsed.model) ? parsed.model : parsed;
  const ctx =
    language === "json"
      ? getJsonTokenAtPosition(text, lineNumber, column)
      : getYamlContextAtPosition(text, lineNumber, column);

  if (!ctx || ctx.isInsideBlockScalar) return null;

  if (ctx.mode === "value" && ctx.keyName === "$schema" && ctx.valueText) {
    return {
      uri: resolveSchemaLinkUrl(ctx.valueText, options),
      range: { startLineNumber: 1, startColumn: 1, endLineNumber: 1, endColumn: 1 },
      originSelectionRange: ctx.valueRange,
    };
  }

  const jsonLocIndex = language === "json" ? indexJsonLocations(text) : null;
  const yamlLocIndex = language === "yaml" ? indexYamlLocations(text) : null;
  const locateRange = (pathSegments = []) => {
    if (jsonLocIndex) {
      const hit = jsonLocIndex.byPath.get(JSON.stringify(pathSegments));
      return hit?.valueRange || hit?.keyRange || null;
    }
    return yamlLocIndex ? locateRangeForPath(yamlLocIndex, pathSegments) : null;
  };

  if (ctx.mode === "value" && isFieldReferencePath(ctx.path) && ctx.valueText) {
    const targetName = String(ctx.valueText).trim();
    if (Array.isArray(m.data?.fields)) {
      const fieldIdx = m.data.fields.findIndex(
        (f) => isPlainObject(f) && String(f.name || "").trim() === targetName,
      );
      if (fieldIdx >= 0) {
        const range = locateRange([...rootPrefix, "data", "fields", fieldIdx, "name"]);
        if (range) {
          return { uri: resourceUri, range, originSelectionRange: ctx.valueRange };
        }
      }
    }
  }

  const stringPath = (ctx.path || []).filter((s) => typeof s === "string").join(".");
  if (ctx.mode === "value" && stringPath.endsWith("bands.groupRef") && ctx.valueText) {
    const targetGroup = String(ctx.valueText).trim();
    if (Array.isArray(m.groups)) {
      const grpIdx = m.groups.findIndex(
        (g) =>
          isPlainObject(g) &&
          (String(g.id || "").trim() === targetGroup ||
            String(g.name || "").trim() === targetGroup),
      );
      if (grpIdx >= 0) {
        const keyField =
          String(m.groups[grpIdx].id || "").trim() === targetGroup ? "id" : "name";
        const range = locateRange([...rootPrefix, "groups", grpIdx, keyField]);
        if (range) {
          return { uri: resourceUri, range, originSelectionRange: ctx.valueRange };
        }
      }
    }
  }

  if (ctx.mode === "key" && ctx.keyName) {
    const targetPath = [...(ctx.path || []), ctx.keyName];
    const { schema: propSchema } = resolveSchemaAtPath(REPORT_MODEL_JSON_SCHEMA, targetPath);
    if (propSchema) {
      return {
        uri: resolveSchemaLinkUrl(REPORT_MODEL_SCHEMA_URL, options),
        range: { startLineNumber: 1, startColumn: 1, endLineNumber: 1, endColumn: 1 },
        originSelectionRange: ctx.keyRange,
        schemaProperty: ctx.keyName,
      };
    }
  }

  return null;
};

const isRenameableFieldLocation = (ctx) => {
  if (!ctx || ctx.isInsideBlockScalar) return false;
  if (ctx.mode !== "value" && ctx.mode !== "array-item") return false;
  const value = String(ctx.valueText || ctx.tokenText || "").trim();
  if (!value) return false;
  const stringPath = (ctx.path || []).filter((s) => typeof s === "string").join(".");
  if (stringPath.endsWith("data.fields.name")) return true;
  if (isFieldReferencePath(ctx.path)) {
    if (stringPath.endsWith("referenceLines.field") && value === "All") return false;
    return true;
  }
  return false;
};

export const prepareReportModelRename = (
  text = "",
  lineNumber = 1,
  column = 1,
  language = "yaml",
) => {
  const ctx =
    language === "json"
      ? getJsonTokenAtPosition(text, lineNumber, column)
      : getYamlContextAtPosition(text, lineNumber, column);
  if (!isRenameableFieldLocation(ctx)) return null;
  const textVal = String(ctx.valueText || ctx.tokenText || "").trim();
  const range = ctx.valueRange || ctx.tokenRange;
  return range ? { range, text: textVal } : null;
};

export const getReportModelRenameEdits = (
  text = "",
  lineNumber = 1,
  column = 1,
  newName = "",
  language = "yaml",
  resourceUri = null,
) => {
  const cleanNewName = String(newName || "").trim();
  if (!cleanNewName) return [];

  const prepared = prepareReportModelRename(text, lineNumber, column, language);
  if (!prepared || prepared.text === cleanNewName) return [];

  const oldName = prepared.text;
  const edits = [];
  const seenRanges = new Set();

  const pushEditRange = (range, isQuotedJson = false) => {
    if (!range) return;
    const key = `${range.startLineNumber}:${range.startColumn}:${range.endLineNumber}:${range.endColumn}`;
    if (seenRanges.has(key)) return;
    seenRanges.add(key);

    const lines = String(text || "").split(/\r?\n/);
    const ln = lines[range.startLineNumber - 1] || "";
    const existingSlice = ln.slice(range.startColumn - 1, range.endColumn - 1);
    let replacementText = cleanNewName;
    if (isQuotedJson || (existingSlice.startsWith('"') && existingSlice.endsWith('"'))) {
      replacementText = JSON.stringify(cleanNewName);
    } else if (existingSlice.startsWith("'") && existingSlice.endsWith("'")) {
      replacementText = `'${cleanNewName.replace(/'/g, "''")}'`;
    }
    edits.push({
      resource: resourceUri,
      edit: { range, text: replacementText },
    });
  };

  if (language === "json") {
    const jsonIndex = indexJsonLocations(text);
    jsonIndex.entries.forEach((entry) => {
      if (entry.valueText !== oldName || !entry.valueRange) return;
      const stringPath = entry.path.filter((s) => typeof s === "string").join(".");
      const isFieldName = stringPath.endsWith("data.fields.name");
      const isRef =
        isFieldReferencePath(entry.path) &&
        !(stringPath.endsWith("referenceLines.field") && oldName === "All");
      if (isFieldName || isRef) pushEditRange(entry.valueRange, true);
    });
    return edits;
  }

  const contexts = parseYamlLineContexts(text);
  contexts.forEach((ctx) => {
    if (ctx.isInsideBlockScalar || ctx.isBlankOrComment) return;
    const val = String(ctx.valueText || ctx.tokenText || "").trim();
    if (val !== oldName) return;
    const pathSegs = ctx.path || [];
    const stringPath = pathSegs.filter((s) => typeof s === "string").join(".");
    const isFieldName = stringPath.endsWith("data.fields.name");
    const isRef =
      isFieldReferencePath(pathSegs) &&
      !(stringPath.endsWith("referenceLines.field") && oldName === "All");
    if (isFieldName || isRef) pushEditRange(ctx.valueRange || ctx.tokenRange, false);
  });

  return edits;
};

const toMonacoMarkers = (diagnostics, monaco) =>
  diagnostics.map((d) => ({
    severity:
      d.severity === "warning"
        ? monaco?.MarkerSeverity?.Warning ?? 4
        : monaco?.MarkerSeverity?.Error ?? 8,
    message: d.message,
    startLineNumber: d.startLineNumber,
    startColumn: d.startColumn,
    endLineNumber: d.endLineNumber,
    endColumn: d.endColumn,
    source: d.source || DIAGNOSTIC_SOURCE,
  }));

const getOrCreateMonacoRegistry = (monaco, providerOptions = {}) => {
  if (!monaco) return null;
  const existing = monacoRegistryMap.get(monaco);
  if (existing) return existing;

  const disposables = [];
  const registry = {
    activeModels: new Set(),
    disposables,
  };
  monacoRegistryMap.set(monaco, registry);

  // Configure JSON language service with the local Report Model schema (no external network fetch)
  applyJsonSchemaDefaults(monaco);

  const isModelActive = (model) => {
    const isActiveFn = modelContextCallbacks.get(model)?.isReportModelActive;
    if (typeof isActiveFn === "function") return Boolean(isActiveFn());
    return registry.activeModels.has(model);
  };

  const getModelProfile = (model) => {
    const getProfileFn = modelContextCallbacks.get(model)?.getProfile;
    return typeof getProfileFn === "function" ? getProfileFn() : undefined;
  };

  if (typeof monaco?.languages?.registerHoverProvider === "function") {
    disposables.push(
      monaco.languages.registerHoverProvider("yaml", {
        provideHover: (model, position) => {
          if (!isModelActive(model)) return null;
          return getYamlHoverAtPosition(
            model.getValue(),
            position.lineNumber,
            position.column,
            REPORT_MODEL_JSON_SCHEMA,
          );
        },
      }),
    );
  }

  if (typeof monaco?.languages?.registerCompletionItemProvider === "function") {
    const kindMap = {
      9: monaco?.languages?.CompletionItemKind?.Property ?? 9,
      12: monaco?.languages?.CompletionItemKind?.Value ?? 12,
      15: monaco?.languages?.CompletionItemKind?.Snippet ?? 15,
    };

    disposables.push(
      monaco.languages.registerCompletionItemProvider("yaml", {
        triggerCharacters: [":", " ", "-", "."],
        provideCompletionItems: (model, position) => {
          if (!isModelActive(model)) {
            return { suggestions: [] };
          }
          const items = getYamlCompletionsAtPosition(
            model.getValue(),
            position.lineNumber,
            position.column,
            REPORT_MODEL_JSON_SCHEMA,
            { profile: getModelProfile(model) },
          );
          return {
            suggestions: items.map((item) => ({
              ...item,
              kind: kindMap[item.kind] ?? item.kind,
            })),
          };
        },
      }),
    );

    disposables.push(
      monaco.languages.registerCompletionItemProvider("json", {
        triggerCharacters: ['"', "{", "["],
        provideCompletionItems: (model, position) => {
          if (!isModelActive(model)) {
            return { suggestions: [] };
          }
          const items = getReportModelSnippets(
            model.getValue(),
            position.lineNumber,
            position.column,
            "json",
            null,
            { profile: getModelProfile(model) },
          );
          return {
            suggestions: items.map((item) => ({
              ...item,
              kind: kindMap[item.kind] ?? item.kind,
            })),
          };
        },
      }),
    );
  }

  const registerLinkLang = (lang) => {
    if (typeof monaco?.languages?.registerLinkProvider !== "function") return;
    disposables.push(
      monaco.languages.registerLinkProvider(lang, {
        provideLinks: (model) => {
          if (!isModelActive(model)) {
            return { links: [] };
          }
          const links = [];
          const lineCount = typeof model?.getLineCount === "function" ? model.getLineCount() : 0;
          for (let lineNo = 1; lineNo <= lineCount; lineNo += 1) {
            const lineText = model.getLineContent(lineNo);
            let match;
            SCHEMA_URL_REGEX.lastIndex = 0;
            while ((match = SCHEMA_URL_REGEX.exec(lineText)) !== null) {
              const targetUrl = resolveSchemaLinkUrl(match[1], providerOptions);
              links.push({
                range: {
                  startLineNumber: lineNo,
                  startColumn: match.index + 1,
                  endLineNumber: lineNo,
                  endColumn: match.index + match[1].length + 1,
                },
                url: targetUrl,
                tooltip:
                  match[1] === REPORT_MODEL_SCHEMA_URL
                    ? "Open Report Model Schema Documentation"
                    : "Open Schema URL",
              });
            }
            const localMatch = LOCAL_SCHEMA_LINE_REGEX.exec(lineText);
            if (localMatch) {
              const startCol = localMatch[1].length + 1;
              links.push({
                range: {
                  startLineNumber: lineNo,
                  startColumn: startCol,
                  endLineNumber: lineNo,
                  endColumn: startCol + localMatch[2].length,
                },
                url: resolveSchemaLinkUrl(localMatch[2], providerOptions),
                tooltip: "Open Report Model Schema Documentation",
              });
            }
          }
          return { links };
        },
      }),
    );
  };
  registerLinkLang("yaml");
  registerLinkLang("json");

  const registerFormattingLang = (lang) => {
    if (typeof monaco?.languages?.registerDocumentFormattingEditProvider !== "function") return;
    disposables.push(
      monaco.languages.registerDocumentFormattingEditProvider(lang, {
        provideDocumentFormattingEdits: (model) => {
          if (!isModelActive(model)) return [];
          const raw = model.getValue();
          const formatted = formatReportModelDocument(raw, lang);
          if (!formatted || formatted === raw) return [];
          const fullRange =
            typeof model.getFullModelRange === "function"
              ? model.getFullModelRange()
              : {
                startLineNumber: 1,
                startColumn: 1,
                endLineNumber: raw.split(/\r?\n/).length,
                endColumn: (raw.split(/\r?\n/).pop()?.length || 0) + 1,
              };
          return [{ range: fullRange, text: formatted }];
        },
      }),
    );
  };
  registerFormattingLang("yaml");
  registerFormattingLang("json");

  const registerCodeActionLang = (lang) => {
    if (typeof monaco?.languages?.registerCodeActionProvider !== "function") return;
    disposables.push(
      monaco.languages.registerCodeActionProvider(lang, {
        provideCodeActions: (model, _range, context) => {
          if (!isModelActive(model)) return { actions: [], dispose: () => { } };
          const markers = Array.isArray(context?.markers) ? context.markers : [];
          const actions = getReportModelCodeActions(
            model.getValue(),
            markers,
            lang,
            model.uri || null,
          );
          return {
            actions,
            dispose: () => { },
          };
        },
      }),
    );
  };
  registerCodeActionLang("yaml");
  registerCodeActionLang("json");

  const registerDefinitionLang = (lang) => {
    if (typeof monaco?.languages?.registerDefinitionProvider !== "function") return;
    disposables.push(
      monaco.languages.registerDefinitionProvider(lang, {
        provideDefinition: (model, position) => {
          if (!isModelActive(model)) return null;
          const def = getReportModelDefinition(
            model.getValue(),
            position.lineNumber,
            position.column,
            lang,
            model.uri || null,
            providerOptions,
          );
          if (!def) return null;
          return {
            uri: def.uri,
            range: def.range,
          };
        },
      }),
    );
  };
  registerDefinitionLang("yaml");
  registerDefinitionLang("json");

  const registerRenameLang = (lang) => {
    if (typeof monaco?.languages?.registerRenameProvider !== "function") return;
    disposables.push(
      monaco.languages.registerRenameProvider(lang, {
        resolveRenameLocation: (model, position) => {
          if (!isModelActive(model)) {
            return { rejectReason: "Rename is only active in Report Model view." };
          }
          const prep = prepareReportModelRename(
            model.getValue(),
            position.lineNumber,
            position.column,
            lang,
          );
          if (!prep) {
            return { rejectReason: "Only field aliases in data.fields and chart encodings can be renamed." };
          }
          return prep;
        },
        provideRenameEdits: (model, position, newName) => {
          if (!isModelActive(model)) return { edits: [] };
          const edits = getReportModelRenameEdits(
            model.getValue(),
            position.lineNumber,
            position.column,
            newName,
            lang,
            model.uri || null,
          );
          return { edits };
        },
      }),
    );
  };
  registerRenameLang("yaml");
  registerRenameLang("json");

  return registry;
};

/**
 * Attaches schema-driven YAML & JSON IntelliSense (hover, autocomplete, snippets,
 * auto-formatting, quick-fix code actions, semantic validation, go-to-definition,
 * safe field rename, clickable `$schema` link, and ref-counted provider disposal).
 */
export const registerReportModelYamlIntelliSense = (
  editor,
  monaco,
  options = {},
) => {
  if (!editor || !monaco) {
    return {
      refreshMarkers: () => { },
      dispose: () => { },
    };
  }

  const registry = getOrCreateMonacoRegistry(monaco, options);
  const isReportModelActive = options.isReportModelActive || (() => true);
  const getProfile = options.getProfile || (() => "minimal");
  const model = typeof editor.getModel === "function" ? editor.getModel() : null;

  if (model) {
    modelContextCallbacks.set(model, { isReportModelActive, getProfile });
    registry?.activeModels.add(model);
  }

  let debounceTimer = null;
  let disposed = false;

  const refreshMarkers = () => {
    const activeModel = typeof editor.getModel === "function" ? editor.getModel() : model;
    if (!activeModel || typeof monaco?.editor?.setModelMarkers !== "function") return;
    modelContextCallbacks.set(activeModel, { isReportModelActive, getProfile });
    registry?.activeModels.add(activeModel);

    const lang =
      typeof activeModel.getLanguageId === "function"
        ? activeModel.getLanguageId()
        : typeof activeModel.getModeId === "function"
          ? activeModel.getModeId()
          : "yaml";

    if (!isReportModelActive() || (lang !== "yaml" && lang !== "json")) {
      monaco.editor.setModelMarkers(activeModel, DIAGNOSTIC_SOURCE, []);
      return;
    }

    const diagnostics =
      lang === "yaml"
        ? validateYamlWithSchema(activeModel.getValue(), REPORT_MODEL_JSON_SCHEMA, {
          defaultProfile: getProfile(),
        })
        : validateReportModelSemantics(activeModel.getValue(), "json");

    monaco.editor.setModelMarkers(
      activeModel,
      DIAGNOSTIC_SOURCE,
      toMonacoMarkers(diagnostics, monaco),
    );
  };

  const scheduleRefresh = () => {
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(refreshMarkers, 120);
  };

  const disposables = [];
  if (typeof editor.onDidChangeModelContent === "function") {
    disposables.push(editor.onDidChangeModelContent(scheduleRefresh));
  }
  if (typeof editor.onDidChangeModelLanguage === "function") {
    disposables.push(editor.onDidChangeModelLanguage(refreshMarkers));
  }
  if (typeof editor.onDidChangeModel === "function") {
    disposables.push(editor.onDidChangeModel(refreshMarkers));
  }

  refreshMarkers();
  loadReportModelSchema().then(() => {
    if (disposed) return;
    if (REPORT_MODEL_JSON_SCHEMA.$defs) {
      applyJsonSchemaDefaults(monaco);
    }
    refreshMarkers();
  });

  return {
    refreshMarkers,
    dispose: () => {
      disposed = true;
      if (debounceTimer) clearTimeout(debounceTimer);
      disposables.forEach((d) => d?.dispose?.());
      const activeModel = typeof editor.getModel === "function" ? editor.getModel() : model;
      if (activeModel) {
        modelContextCallbacks.delete(activeModel);
        registry?.activeModels.delete(activeModel);
        if (typeof monaco?.editor?.setModelMarkers === "function") {
          monaco.editor.setModelMarkers(activeModel, DIAGNOSTIC_SOURCE, []);
        }
      }
      if (registry && registry.activeModels.size === 0) {
        registry.disposables.forEach((d) => d?.dispose?.());
        monacoRegistryMap.delete(monaco);
      }
    },
  };
};
