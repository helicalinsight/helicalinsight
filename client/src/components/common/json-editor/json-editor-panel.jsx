import React, { useRef } from "react";
import { useTranslation } from "react-i18next";
import {
  CopyOutlined,
  SaveOutlined,
  SearchOutlined,
} from "@ant-design/icons";
import { MonacoJsonEditor } from "./json-editor";
import { ToolbarIconButton } from "../toolbar-icon-button";
import "./json-editor.scss";

// Shared Monaco JSON panel (Find / Copy / Save) 
export function JsonEditorPanel({
  value = "",
  onChange = () => { },
  onSave = () => { },
  onCopy = () => { },
  hasUnsavedChanges = false,
  saveTitle,
  copyTitle,
  className = "json-editor-panel",
  toolbarClassName = "json-editor-panel-toolbar",
  editorClassName = "monaco-json-editor",
  iconClassName = "json-editor-panel-icon",
  language = "json",
  active = true,
  // Inactive editors hide the toolbar unless the caller still wants Find and Copy.
  showToolbar = active,
  showSave = true,
  onEditorMount,
}) {
  const { t } = useTranslation();
  const editorRef = useRef(null);
  const resolvedSaveTitle = saveTitle ?? t("settings:SAVE_JSON");
  const toolbarActions = [
    {
      key: "find-replace",
      title: t("settings:FIND_AND_REPLACE"),
      onClick: () => {
        editorRef.current?.focus();
        editorRef.current
          ?.getAction("editor.action.startFindReplaceAction")
          ?.run();
      },
      icon: SearchOutlined,
    },
    {
      key: "copy-json",
      title: copyTitle ?? t("settings:COPY_JSON"),
      onClick: onCopy,
      icon: CopyOutlined,
    },
    ...(showSave
      ? [
          {
            key: "save-json",
            title: resolvedSaveTitle,
            onClick: onSave,
            disabled: !hasUnsavedChanges,
            showIndicator: hasUnsavedChanges,
            icon: SaveOutlined,
          },
        ]
      : []),
  ];

  return (
    <div className={className}>
      <div className={toolbarClassName}>
        {showToolbar && toolbarActions.map(({ key, title, icon: Icon, ...actionProps }) => (
          <ToolbarIconButton key={key} title={title} {...actionProps}>
            <Icon className={iconClassName} />
          </ToolbarIconButton>
        ))}
      </div>
      <MonacoJsonEditor
        value={value}
        onChange={onChange}
        isActive={active}
        language={language}
        editorRef={editorRef}
        onMount={onEditorMount}
        className={editorClassName}
      />
    </div>
  );
}

export default JsonEditorPanel;
