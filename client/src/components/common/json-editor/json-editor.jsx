import React, { useEffect, useRef, useState } from "react";
import { Button } from "antd";
import { useTranslation } from "react-i18next";
import Editor from "../../../theme/ThemedEditor";
import { EditorLoadingView } from "../editor-loading-view";
import "./json-editor.scss";

export function PasteJsonModal({
  open,
  value,
  onChange,
  onClose,
  onLoad,
  placeholder,
}) {
  const { t } = useTranslation();

  if (!open) {
    return null;
  }

  return (
    <div
      className="me-modal open"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="me-modal-card">
        <div className="me-modal-head">
          <h3>{t("Modals:PASTE_JSON_TITLE")}</h3>
          <button type="button" className="me-modal-close" onClick={onClose}>
            &times;
          </button>
        </div>
        <textarea
          id="me-paste-area"
          value={value}
          placeholder={placeholder ?? t("settings:PASTE_METADATA_JSON_PLACEHOLDER")}
          onChange={(e) => onChange(e.target.value)}
        />
        <div className="me-modal-foot">
          <Button onClick={onClose}>{t("Modals:CANCEL")}</Button>
          <Button type="primary" onClick={onLoad}>
            {t("Modals:LOAD")}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function MonacoJsonEditor({
  value = "",
  onChange,
  isLoading = false,
  handleAbort,
  isActive = true,
  className = "monaco-json-editor",
  language = "json",
  editorRef,
  onMount,
}) {
  const [localValue, setLocalValue] = useState(value);
  const lastEmittedRef = useRef(value);

  useEffect(() => {
    if (value === lastEmittedRef.current) {
      return;
    }
    lastEmittedRef.current = value;
    setLocalValue(value ?? "");
  }, [value]);

  const handleEditorChange = (nextValue) => {
    const normalized = nextValue ?? "";
    lastEmittedRef.current = normalized;
    setLocalValue(normalized);
    onChange?.(normalized);
  };

  const handleEditorMount = (editor, monaco) => {
    if (editorRef) {
      editorRef.current = editor;
    }
    onMount?.(editor, monaco);
  };

  if (isLoading) {
    return (
      <EditorLoadingView handleAbort={handleAbort} className={className} />
    );
  }

  return (
    <div className={className} style={{ height: "100%", width: "100%" }}>
      <Editor
        height="100%"
        width="100%"
        language={language}
        value={localValue}
        onChange={handleEditorChange}
        onMount={handleEditorMount}
        theme="vs-light"
        options={{
          minimap: { enabled: true },
          scrollBeyondLastLine: false,
          automaticLayout: true,
          fontSize: 14,
          wordWrap: "on",
          tabSize: 2,
          formatOnPaste: true,
          formatOnType: true,
          quickSuggestions: {
            other: true,
            comments: false,
            strings: true,
          },
          suggestOnTriggerCharacters: true,
          hover: {
            enabled: true,
            delay: 200,
          },
          links: true,
          readOnly: !isActive,
          find: {
            addExtraSpaceOnTop: false,
          },
          fixedOverflowWidgets: true,
        }}
      />
    </div>
  );
}

export function JsonEditorShell({
  className = "",
  isRawJsonView = false,
  jsonText = "",
  onJsonChange,
  isJsonActive = true,
  pasteOpen = false,
  pasteText = "",
  onPasteTextChange,
  onPasteClose,
  onPasteLoad,
  pastePlaceholder,
  children,
}) {
  return (
    <div
      className={className}
      style={{ height: "100%", width: "100%", position: "relative" }}
    >
      <div
        style={{
          height: "100%",
          width: "100%",
          display: isRawJsonView ? "none" : "flex",
          flexDirection: "column",
          minHeight: 0,
          overflow: "auto",
        }}
      >
        {children}
      </div>
      {isRawJsonView && (
        <div style={{ height: "100%", width: "100%" }}>
          <MonacoJsonEditor
            value={jsonText}
            onChange={onJsonChange}
            isActive={isJsonActive}
          />
        </div>
      )}
      <PasteJsonModal
        open={pasteOpen}
        value={pasteText}
        placeholder={pastePlaceholder}
        onChange={onPasteTextChange}
        onClose={onPasteClose}
        onLoad={onPasteLoad}
      />
    </div>
  );
}
