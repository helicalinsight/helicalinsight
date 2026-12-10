import i18n from "../../../i18n";

const QUESTION_LIMIT = 80;

export function quoteUserQuestion(question) {
  const cleaned = String(question || "").replace(/\s+/g, " ").trim();
  if (!cleaned) {
    return i18n.t("instantBi:YOUR_QUESTION");
  }
  if (cleaned.length <= QUESTION_LIMIT) {
    return cleaned;
  }
  return `${cleaned.slice(0, QUESTION_LIMIT - 1)}…`;
}

export function buildChatActivityLines(question) {
  const quoted = quoteUserQuestion(question);
  return [
    i18n.t("instantBi:ACTIVITY_UNDERSTAND_QUESTION", { question: quoted }),
    i18n.t("instantBi:ACTIVITY_CAN_QUERY_DB"),
    i18n.t("instantBi:ACTIVITY_LOOKING_FOR_QUERY"),
    i18n.t("instantBi:ACTIVITY_EXECUTING_QUERY"),
    i18n.t("instantBi:ACTIVITY_GOT_DATA"),
    i18n.t("instantBi:ACTIVITY_FINDING_VISUALIZATION"),
  ];
}

export function buildChatActivityScript(question) {
  return buildChatActivityLines(question).join("\n\n");
}

export function resolveActivityLines(lines = [], question = "", fallback = "") {
  if (Array.isArray(lines) && lines.length) {
    return lines;
  }
  if (fallback) {
    return [fallback];
  }
  if (question) {
    return [buildChatActivityLines(question)[0]];
  }
  return [];
}

export function appendActivityLine(lines = [], message) {
  const next = String(message || "").trim();
  if (!next) {
    return lines;
  }
  if (lines[lines.length - 1] === next) {
    return lines;
  }
  return [...lines, next];
}
