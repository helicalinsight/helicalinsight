import i18n from "../../../../i18n";

export const SEMANTIC_TOOLTIP_KEYS = {
  "Domain Information": "agent:TOOLTIP_DOMAIN_INFORMATION",
  "Business Domain(s)": "agent:TOOLTIP_BUSINESS_DOMAINS",
  Description: "agent:TOOLTIP_DESCRIPTION",
  "Metric Description": "agent:TOOLTIP_METRIC_DESCRIPTION",
  "Table Description": "agent:TOOLTIP_TABLE_DESCRIPTION",
  Overview: "agent:TOOLTIP_OVERVIEW",
  "Domain name": "agent:TOOLTIP_DOMAIN_NAME",
  Topics: "agent:TOOLTIP_TOPICS",
  "Database table": "agent:TOOLTIP_DATABASE_TABLE",
  "Unique identifier (PK)": "agent:TOOLTIP_UNIQUE_IDENTIFIER",
  "Refresh frequency": "agent:TOOLTIP_REFRESH_FREQUENCY",
  "Topic name(s)": "agent:TOOLTIP_TOPIC_NAMES",
  "Metric name": "agent:TOOLTIP_METRIC_NAME",
  Formula: "agent:TOOLTIP_FORMULA",
  "Filter (optional)": "agent:TOOLTIP_FILTER_OPTIONAL",
  "Source Tables": "agent:TOOLTIP_SOURCE_TABLES",
  "Topic - Components": "agent:TOOLTIP_TOPIC_COMPONENTS",
  Columns: "agent:TOOLTIP_COLUMNS",
  Synonyms: "agent:TOOLTIP_SYNONYMS",
  "Domains - Topics": "agent:TOOLTIP_DOMAINS_TOPICS",
  Topic: "agent:TOOLTIP_TOPIC",
  Components: "agent:TOOLTIP_COMPONENTS",
  Examples: "agent:TOOLTIP_EXAMPLES",
};

export const SEMANTIC_TOOLTIPS = SEMANTIC_TOOLTIP_KEYS;

export function getSemanticTooltipText(label, t) {
  if (!label) return "";
  const key = String(label);
  const translationKey = SEMANTIC_TOOLTIP_KEYS[key];
  if (!translationKey) return "";
  const translate = typeof t === "function" ? t : i18n.t.bind(i18n);
  return translate(translationKey);
}

