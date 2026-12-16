import yaml from "js-yaml";
import { formatModelObject } from "../schema/report-model-serializer";
import { HCR_MODEL_SCHEMA_URL } from "./constants";
import { isPlainObject } from "./utils";

export const detectHcrModelFormat = (text = "") => {
  const trimmed = String(text || "").trim();
  return trimmed.startsWith("{") || trimmed.startsWith("[") ? "json" : "yaml";
};

const STATIC_TEXT_KEYS = new Set(["label", "value", "title"]);
const STATIC_EXPRESSION_PATHS = new Set([
  "style.title.expression",
  "style.subTitle.expression",
]);
const NON_STRING_SCALAR_REGEX =
  /^(?:null|Null|NULL|~|true|True|TRUE|false|False|FALSE|-?(?:0|[1-9][\d_]*)(?:\.[\d_]*)?(?:[eE][+-]?\d+)?)$/;

const quoteYamlScalar = (value = "") => {
  const trimmed = value.trim();
  if (!trimmed || NON_STRING_SCALAR_REGEX.test(trimmed)) return value;
  const first = trimmed[0];
  if (
    first === "'"
    || first === '"'
    || first === "|"
    || first === ">"
    || first === "["
    || first === "{"
  ) {
    return value;
  }
  return `'${trimmed.replace(/'/g, "''")}'`;
};

const quoteStaticTextYaml = (text = "") => {
  const stack = [];

  return String(text || "")
    .split("\n")
    .map((line) => {
      const indent = line.match(/^ */)[0].length;
      const body = line.slice(indent);
      const listPrefix = body.startsWith("- ") ? "- " : "";
      const content = listPrefix ? body.slice(listPrefix.length) : body;
      const match = content.match(/^([^:\s][^:]*):(?:[ \t]+(.*))?$/);
      if (!match) return line;

      const [, key, rawValue] = match;
      while (stack.length && stack[stack.length - 1].indent >= indent) {
        stack.pop();
      }
      const path = [...stack.map((entry) => entry.key), key];
      const isStaticExpression = STATIC_EXPRESSION_PATHS.has(
        path.slice(-3).join("."),
      );

      let nextLine = line;
      if (rawValue && (STATIC_TEXT_KEYS.has(key) || isStaticExpression)) {
        const quoted = quoteYamlScalar(rawValue);
        if (quoted !== rawValue) {
          nextLine = `${line.slice(0, line.length - rawValue.length)}${quoted}`;
        }
      }
      if (!rawValue) {
        stack.push({ indent, key });
      }
      return nextLine;
    })
    .join("\n");
};

const getHcrModelBody = (model) =>
  isPlainObject(model?.model) ? model.model : model;

const stripFilterOptions = (modelBody) => {
  if (!Array.isArray(modelBody?.filters)) return modelBody;

  let changed = false;
  const filters = modelBody.filters.map((filter) => {
    if (!isPlainObject(filter) || !Object.prototype.hasOwnProperty.call(filter, "options")) {
      return filter;
    }
    changed = true;
    const rest = { ...filter };
    delete rest.options;
    return rest;
  });

  return changed ? { ...modelBody, filters } : modelBody;
};

export const serializeHcrModelText = (model, format = "yaml") => {
  const modelBody = getHcrModelBody(model);
  if (!isPlainObject(modelBody) || !Object.keys(modelBody).length) return "";
  const serializableModel = stripFilterOptions(modelBody);
  if (format === "json") {
    return formatModelObject(serializableModel, "json");
  }
  return quoteStaticTextYaml(
    formatModelObject({ model: serializableModel }, "yaml", {
      schemaUrl: HCR_MODEL_SCHEMA_URL,
    }),
  );
};

export const parseHcrModelText = (text = "", format = "yaml") => {
  let parsed;
  if (format === "json") {
    parsed = JSON.parse(text);
  } else {
    const loadFn = yaml.safeLoad || yaml.load;
    parsed = loadFn(
      String(text || ""),
      yaml.JSON_SCHEMA ? { schema: yaml.JSON_SCHEMA } : undefined,
    );
  }
  return isPlainObject(parsed?.model) ? parsed.model : parsed;
};
