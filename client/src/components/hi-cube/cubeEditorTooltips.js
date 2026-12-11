import i18n from "../../i18n";

export const CUBE_EDITOR_TOOLTIP_KEYS = {
  Domain: "cube:TOOLTIP_DOMAIN",
  "Cube Description": "cube:TOOLTIP_CUBE_DESCRIPTION",
  "Semantic Model Description": "cube:TOOLTIP_SEMANTIC_MODEL_DESCRIPTION",
  Fields: "cube:TOOLTIP_FIELDS",
  Sort: "cube:TOOLTIP_SORT",
  Aggregation: "cube:TOOLTIP_AGGREGATION",
  Format: "cube:TOOLTIP_FORMAT",
  Grain: "cube:TOOLTIP_GRAIN",
  "Measurement Grain": "cube:TOOLTIP_GRAIN",
  Partition: "cube:TOOLTIP_PARTITION",
  Dimension: "cube:TOOLTIP_DIMENSION",
  Measure: "cube:TOOLTIP_MEASURE",
  "Semantic Type": "cube:TOOLTIP_SEMANTIC_TYPE",
  Synonyms: "cube:TOOLTIP_SYNONYMS",
  Instructions: "cube:TOOLTIP_INSTRUCTIONS",
  Examples: "cube:TOOLTIP_EXAMPLES",
  "AI Context": "cube:TOOLTIP_AI_CONTEXT",
  Topic: "cube:TOOLTIP_TOPIC",
  "Semantic Model Topic": "cube:TOOLTIP_SEMANTIC_MODEL_TOPIC",
  Formula: "cube:TOOLTIP_FORMULA",
  "Filter (optional)": "cube:TOOLTIP_FILTER_OPTIONAL",
  Example: "cube:TOOLTIP_EXAMPLES",
  "Dimension/Measure": "cube:TOOLTIP_DIMENSION_MEASURE",
  "Clear field values": "cube:TOOLTIP_CLEAR_FIELD_VALUES",
  "Remove field": "cube:TOOLTIP_REMOVE_FIELD",
  "Remove from hierarchy": "cube:TOOLTIP_REMOVE_FROM_HIERARCHY",
  "Add to an existing Hierarchy": "cube:TOOLTIP_ADD_TO_EXISTING_HIERARCHY",
};

export const AGENT_EDITOR_TOOLTIP_KEYS = {
  Domain: "cube:AGENT_TOOLTIP_DOMAIN",
  "Domain Description": "cube:AGENT_TOOLTIP_DOMAIN_DESCRIPTION",
  "Topic Description": "cube:AGENT_TOOLTIP_TOPIC_DESCRIPTION",
  "Delete Domain": "cube:AGENT_TOOLTIP_DELETE_DOMAIN",
  "Delete Topic": "cube:AGENT_TOOLTIP_DELETE_TOPIC",
  "Remove field from topic": "cube:AGENT_TOOLTIP_REMOVE_FIELD_FROM_TOPIC",
  Fields: "cube:AGENT_TOOLTIP_FIELDS",
  "Sort fields": "cube:AGENT_TOOLTIP_SORT_FIELDS",
  Sort: "cube:AGENT_TOOLTIP_SORT",
  Aggregation: "cube:AGENT_TOOLTIP_AGGREGATION",
  Format: "cube:AGENT_TOOLTIP_FORMAT",
  Grain: "cube:TOOLTIP_GRAIN",
  "Measurement Grain": "cube:TOOLTIP_GRAIN",
  "Semantic Type": "cube:AGENT_TOOLTIP_SEMANTIC_TYPE",
  Formula: "cube:AGENT_TOOLTIP_FORMULA",
  Instructions: "cube:TOOLTIP_INSTRUCTIONS",
  Synonyms: "cube:TOOLTIP_SYNONYMS",
  Examples: "cube:AGENT_TOOLTIP_EXAMPLES",
  "AI Context": "cube:TOOLTIP_AI_CONTEXT",
  "Dimension/Measure": "cube:TOOLTIP_DIMENSION_MEASURE",
  "Semantic Model Topic": "cube:TOOLTIP_SEMANTIC_MODEL_TOPIC",
  Topic: "cube:AGENT_TOOLTIP_TOPIC",
  "Business Domain": "cube:AGENT_TOOLTIP_BUSINESS_DOMAIN",
  "Business Topic": "cube:AGENT_TOOLTIP_BUSINESS_TOPIC",
  "Semantic Model": "cube:AGENT_TOOLTIP_SEMANTIC_MODEL",
  "Delete Description": "cube:AGENT_TOOLTIP_DELETE_DESCRIPTION",
  "Clear Description": "cube:AGENT_TOOLTIP_CLEAR_DESCRIPTION",
  "Clear field values": "cube:AGENT_TOOLTIP_CLEAR_FIELD_VALUES",
  "Remove field": "cube:AGENT_TOOLTIP_REMOVE_FIELD",
  "Remove from hierarchy": "cube:TOOLTIP_REMOVE_FROM_HIERARCHY",
  "Add to an existing Hierarchy": "cube:TOOLTIP_ADD_TO_EXISTING_HIERARCHY",
  "Convert to Measure": "cube:AGENT_TOOLTIP_CONVERT_TO_MEASURE",
  "Convert to Dimension": "cube:AGENT_TOOLTIP_CONVERT_TO_DIMENSION",
};

export const CUBE_EDITOR_TOOLTIPS = CUBE_EDITOR_TOOLTIP_KEYS;
export const AGENT_EDITOR_TOOLTIPS = AGENT_EDITOR_TOOLTIP_KEYS;

export function getCubeEditorTooltipText(label, variant = "cube", t) {
  if (!label) return "";
  const key = String(label);
  const translationKey =
    variant === "agent"
      ? AGENT_EDITOR_TOOLTIP_KEYS[key] || CUBE_EDITOR_TOOLTIP_KEYS[key]
      : CUBE_EDITOR_TOOLTIP_KEYS[key];
  if (!translationKey) return "";
  const translate = typeof t === "function" ? t : i18n.t.bind(i18n);
  return translate(translationKey);
}
