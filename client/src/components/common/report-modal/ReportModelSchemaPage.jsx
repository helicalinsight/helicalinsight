import React, { useEffect, useRef, useState } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import hljs from "highlight.js";
import i18n from "../../../i18n";
import { copyToClipboard } from "../json-editor";
import { getReportModelMdUrl } from "./schema/yaml-schema-intellisense";
import { REPORT_MODEL_SCHEMA_URL } from "./schema/unified-report-schema";
import "./report-model-schema-page.scss";
import { Button } from "antd";

/**
 * True when the current location targets the standalone schema documentation page,
 * via hash routing (`#/schema/report-model`) or a path ending in `/schema/report-model`.
 */
export const isReportModelSchemaRoute = (location = typeof window !== "undefined" ? window.location : null) =>
  Boolean(location)
  && (String(location.hash || "").startsWith(`#${REPORT_MODEL_SCHEMA_URL}`)
    || String(location.pathname || "").endsWith(REPORT_MODEL_SCHEMA_URL));

const getCodeLanguage = (className) => /language-([\w-]+)/.exec(className || "")?.[1] || null;

function extractPlainText(node) {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(extractPlainText).join("");
  if (React.isValidElement(node)) return extractPlainText(node.props?.children);
  return "";
}

function HighlightedCode({ inline, className, children, ...props }) {
  const codeText = extractPlainText(children).replace(/\n$/, "");
  const language = getCodeLanguage(className);

  if (inline || !language) {
    return (
      <code className={className} {...props}>
        {children}
      </code>
    );
  }

  let highlightedHtml = "";
  try {
    const lang = hljs.getLanguage(language) ? language : "plaintext";
    highlightedHtml = hljs.highlight(codeText, { language: lang }).value;
  } catch {
    highlightedHtml = "";
  }

  if (!highlightedHtml) {
    return (
      <code className={className} {...props}>
        {children}
      </code>
    );
  }

  return (
    <code
      className={`${className || ""} hljs`}
      dangerouslySetInnerHTML={{ __html: highlightedHtml }}
    />
  );
}

function CodeBlockPre({ children, ...props }) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  const childArray = React.Children.toArray(children);
  const codeChild = childArray.find((child) => React.isValidElement(child));
  const rawText = (
    codeChild ? extractPlainText(codeChild.props?.children) : extractPlainText(children)
  ).replace(/\n$/, "");
  const language = codeChild ? getCodeLanguage(codeChild.props?.className) : null;
  const languageLabel = language ? language.toUpperCase() : "CODE";

  const handleCopyBlock = () => {
    if (!rawText) return;
    copyToClipboard(rawText)
      .then(() => {
        setCopied(true);
        if (timerRef.current) {
          clearTimeout(timerRef.current);
        }
        timerRef.current = setTimeout(() => {
          setCopied(false);
        }, 1800);
      })
      .catch(() => {});
  };

  return (
    <div className="hi-schema-code-block">
      <div className="hi-schema-code-header">
        <span className="hi-schema-code-lang">{languageLabel}</span>
        <Button size="small" onClick={handleCopyBlock}>
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>
      <pre {...props}>{children}</pre>
    </div>
  );
}

const defaultSchemaLoadingMessage = () => i18n.t("reportTranslation:REPORT_MODEL_SCHEMA_LOADING");
const defaultSchemaLoadFailedMessage = () => i18n.t("reportTranslation:REPORT_MODEL_SCHEMA_LOAD_FAILED");
const defaultSchemaLoadFailedStatusMessage = (status) => i18n.t(
  "reportTranslation:REPORT_MODEL_SCHEMA_LOAD_FAILED_STATUS",
  { status },
);

/**
 * Renders a schema documentation Markdown file with per-block copy buttons.
 */
export function SchemaDocumentationPage({
  markdownUrl,
  loadingMessage = defaultSchemaLoadingMessage(),
  loadFailedMessage = defaultSchemaLoadFailedMessage(),
  loadFailedStatusMessage = defaultSchemaLoadFailedStatusMessage,
}) {
  const [markdownText, setMarkdownText] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch(markdownUrl)
      .then((res) => {
        if (!res.ok) {
          throw new Error(loadFailedStatusMessage(res.status));
        }
        return res.text();
      })
      .then((txt) => {
        if (active) setMarkdownText(txt);
      })
      .catch((err) => {
        if (active) setError(err?.message || loadFailedMessage);
      });
    return () => {
      active = false;
    };
  }, [markdownUrl, loadFailedMessage, loadFailedStatusMessage]);

  return (
    <div className="hi-schema-doc-page">
      <div className="hi-schema-doc-container">
        {error && <p>{error}</p>}
        {!error && !markdownText && <p>{i18n.t("reportTranslation:REPORT_MODEL_SCHEMA_LOADING")}</p>}
        {markdownText && (
          <div className="hi-schema-doc-body">
            <Markdown
              remarkPlugins={[remarkGfm]}
              components={{ pre: CodeBlockPre, code: HighlightedCode }}
            >
              {markdownText}
            </Markdown>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Renders `public/schema/report-model.md` as formatted documentation.
 */
export function ReportModelSchemaPage() {
  return <SchemaDocumentationPage markdownUrl={getReportModelMdUrl()} />;
}

export default ReportModelSchemaPage;
