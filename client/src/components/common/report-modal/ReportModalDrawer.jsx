import React, { useEffect, useRef, useState } from "react";
import { CloseOutlined } from "@ant-design/icons";
import { Alert, Drawer, Radio, Spin, Switch, Tag } from "antd";
import { useDispatch } from "react-redux";
import { useTranslation } from "react-i18next";
import { getRtlPlacement } from "../../../i18n/direction";
import notify from "../../hi-notifications/notify";
import { JsonEditorPanel, copyToClipboard } from "../json-editor";
import { getReportAdapter } from "./adapters/report-adapter-registry";
import "./adapters/hreport-adapter";
import {
  detectModelFormat,
  extractPreserveFromModel,
  extractYamlSchemaDirective,
  formatModelObject,
  mergePreserveIntoModel,
  parseModelText,
  serializeCompleteModelText,
  stripPreserveForEditor,
  stripPreserveFromText,
} from "./schema/report-model-serializer";
import { isPlainObject } from "./schema/unified-report-schema";
import { registerReportModelYamlIntelliSense } from "./schema/yaml-schema-intellisense";
import "./report-modal.scss";

const EMPTY_JSON = "{\n}\n";
const HIDE_PRESERVE_EDIT_SOURCE = "hi-report-model-hide-preserve";

const normalizeLineEndings = (value = "") =>
  String(value || "").replace(/\r\n/g, "\n");

const isFullVisibleModelSelected = (selectedText, visibleText) => {
  const normalizedSelected = normalizeLineEndings(selectedText).trim();
  const normalizedVisible = normalizeLineEndings(visibleText).trim();
  return (
    normalizedSelected.length > 0 &&
    normalizedVisible.length > 0 &&
    normalizedSelected === normalizedVisible
  );
};

const getActiveSelectionText = (containerEl, monacoEditor) => {
  const activeEl = typeof document !== "undefined" ? document.activeElement : null;
  if (
    activeEl &&
    containerEl?.contains(activeEl) &&
    (activeEl.tagName === "TEXTAREA" || activeEl.tagName === "INPUT") &&
    typeof activeEl.selectionStart === "number" &&
    typeof activeEl.selectionEnd === "number"
  ) {
    return activeEl.value.slice(activeEl.selectionStart, activeEl.selectionEnd);
  }
  if (monacoEditor?.getSelection && monacoEditor?.getModel) {
    const selection = monacoEditor.getSelection();
    if (selection && !selection.isEmpty?.()) {
      const monacoSelected = monacoEditor.getModel()?.getValueInRange?.(selection);
      if (monacoSelected) {
        return monacoSelected;
      }
    }
  }
  if (typeof window !== "undefined" && typeof window.getSelection === "function") {
    return window.getSelection()?.toString?.() || "";
  }
  return "";
};

const notifyFrontend = (dispatch, level, message) =>
  notify(dispatch)[level]({ type: "Frontend", message });

/**
 * Resolves a user-facing error message via the adapter's optional message formatter.
 */
const resolveConfigMessage = (messageFn, error, fallback = error?.message) =>
  typeof messageFn === "function" ? messageFn(error) : fallback;

/**
 * Builds the cached backend SQL entry, keeping `metadata` only when it is a non-empty array.
 */
const buildFetchedSqlCache = (fingerprint, query, metadata) => ({
  fingerprint,
  query,
  ...(Array.isArray(metadata) && metadata.length ? { metadata } : {}),
});

/**
 * Single shared, configuration-driven Report Modal/Drawer supporting both
 * Report Spec and the canonical Isomorphic Report Model (YAML & JSON) across
 * HReport (`profile: minimal`), Canned Report (`profile: detailed`), and future report types.
 */
export function ReportModalDrawer({
  reportType,
  reportKey,
  activeReport,
  visible = true,
  onClose = () => {},
  autoOpenModel = false,
  adapterContext = {},
  drawerClassName = "",
  bodyClassName = "",
  testIds = {},
}) {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const adapter = getReportAdapter(reportType);

  if (!adapter) {
    throw new Error(`No report modal adapter registered for reportType "${reportType}".`);
  }

  const config = adapter.getDrawerConfig(t);
  const resolvedTestIds = {
    ...(config.defaultTestIds || {}),
    ...testIds,
  };

  const [specText, setSpecText] = useState(EMPTY_JSON);
  const [hasUnsavedSpecChanges, setHasUnsavedSpecChanges] = useState(false);
  const [modelText, setModelText] = useState("");
  const [hasUnsavedModelChanges, setHasUnsavedModelChanges] = useState(false);
  const [modelFormat, setModelFormat] = useState("yaml");
  const [showReportModel, setShowReportModel] = useState(false);
  const [validationError, setValidationError] = useState("");
  const [isFetchingSql, setIsFetchingSql] = useState(false);

  const viewChosenRef = useRef(false);
  const lastSerializedSpecRef = useRef("");
  const lastSerializedModelRef = useRef("");
  const lastCompleteModelRef = useRef("");
  const lastFetchedFingerprintRef = useRef("");
  const latestFetchedSqlRef = useRef(null);
  const hiddenPreserveRef = useRef(undefined);
  const hiddenPreserveCanonicalRef = useRef(true);
  const stashedYamlBeforeJsonRef = useRef(null);
  const modelFormatRef = useRef("yaml");
  const applyingModelRef = useRef(false);
  const drawerBodyRef = useRef(null);
  const monacoEditorRef = useRef(null);
  const monacoKeyDisposableRef = useRef(null);
  const removePasteListenerRef = useRef(null);
  const intellisenseHandleRef = useRef(null);
  const modelTextRef = useRef("");
  modelTextRef.current = modelText;
  const showReportModelRef = useRef(false);
  showReportModelRef.current = showReportModel;
  const hasUnsavedModelChangesRef = useRef(false);
  hasUnsavedModelChangesRef.current = hasUnsavedModelChanges;
  const configRef = useRef(config);
  configRef.current = config;

  const activeProfile = adapter.getActiveProfile?.(activeReport) || adapter.defaultProfile || "minimal";
  const activeProfileRef = useRef(activeProfile);
  activeProfileRef.current = activeProfile;

  const showValidationError = (message) => {
    setValidationError(message);
    notifyFrontend(dispatch, "error", message);
  };

  const rememberHiddenPreserve = ({ preserve, hasCanonicalEnvelope }) => {
    hiddenPreserveRef.current = preserve;
    hiddenPreserveCanonicalRef.current = hasCanonicalEnvelope;
  };

  // Re-attaches the hidden `_preserve` only when the parsed model has the same envelope shape.
  const mergeHiddenPreserve = (parsedModel) => {
    const parsedIsCanonical = isPlainObject(parsedModel?.model);
    const canMerge =
      hiddenPreserveRef.current !== undefined
      && parsedIsCanonical === hiddenPreserveCanonicalRef.current;
    return canMerge
      ? mergePreserveIntoModel(parsedModel, hiddenPreserveRef.current, {
          canonicalOnly: hiddenPreserveCanonicalRef.current,
        })
      : parsedModel;
  };

  const getReportWithLatestFetchedSql = (report) => {
    if (!report) return report;
    const fetched = latestFetchedSqlRef.current;
    if (!fetched?.query) return report;
    const currentFingerprint = adapter.getQueryFingerprint?.(report) || "";
    if (!currentFingerprint || currentFingerprint !== fetched.fingerprint) {
      return report;
    }
    const nextReport = { ...report };
    if (!nextReport.sqlString) {
      nextReport.sqlString = fetched.query;
    }
    if (
      (!Array.isArray(nextReport.sqlMetadata) || !nextReport.sqlMetadata.length)
      && Array.isArray(fetched.metadata)
      && fetched.metadata.length
    ) {
      nextReport.sqlMetadata = fetched.metadata;
    }
    return nextReport;
  };

  const applyCompleteModelTextToEditor = (completeModelText, formatHint) => {
    if (!completeModelText) {
      hiddenPreserveRef.current = undefined;
      hiddenPreserveCanonicalRef.current = true;
      lastCompleteModelRef.current = "";
      setModelText("");
      return;
    }

    lastCompleteModelRef.current = completeModelText;
    try {
      const parsed = parseModelText(completeModelText);
      const {
        hasCanonicalEnvelope,
        hasPreserve,
        preserve,
      } = extractPreserveFromModel(parsed);
      hiddenPreserveCanonicalRef.current = hasCanonicalEnvelope;
      hiddenPreserveRef.current = hasPreserve ? preserve : undefined;

      if (hasPreserve) {
        const strippedModel = stripPreserveForEditor(parsed);
        const targetFormat = formatHint || detectModelFormat(completeModelText);
        const schemaDirective = extractYamlSchemaDirective(completeModelText) || undefined;
        setModelText(formatModelObject(strippedModel, targetFormat, { schemaDirective }));
        return;
      }
    } catch {
      // Keep raw text when non-parseable.
    }
    setModelText(completeModelText);
  };

  const getCompleteModelClipboardText = () => {
    const currentVisible = modelTextRef.current || "";
    const activeFormat = currentVisible.trim()
      ? detectModelFormat(currentVisible)
      : modelFormatRef.current;

    if (
      !hasUnsavedModelChangesRef.current &&
      lastCompleteModelRef.current &&
      detectModelFormat(lastCompleteModelRef.current) === activeFormat
    ) {
      return lastCompleteModelRef.current;
    }

    return serializeCompleteModelText({
      rawText: currentVisible,
      hiddenPreserve: hiddenPreserveRef.current,
      hiddenPreserveCanonical: hiddenPreserveCanonicalRef.current,
      format: activeFormat,
    });
  };

  useEffect(() => () => {
    removePasteListenerRef.current?.();
    removePasteListenerRef.current = null;
    monacoKeyDisposableRef.current?.dispose?.();
    monacoKeyDisposableRef.current = null;
    intellisenseHandleRef.current?.dispose?.();
    intellisenseHandleRef.current = null;
  }, []);

  useEffect(() => {
    intellisenseHandleRef.current?.refreshMarkers?.();
  }, [showReportModel, modelFormat, activeProfile]);

  // Replaces Monaco's buffer when it still shows `_preserve` (e.g. after Ctrl+Z/Ctrl+Y, a context-menu
  // paste or a drop) but React state is already clean and therefore will not re-render the editor.
  const replaceEditorTextIfStale = (rawText, visibleText) => {
    const editor = monacoEditorRef.current;
    if (typeof editor?.executeEdits !== "function") return;
    setTimeout(() => {
      const model = editor.getModel?.();
      if (!model || normalizeLineEndings(model.getValue?.()) !== normalizeLineEndings(rawText)) {
        return;
      }
      editor.pushUndoStop?.();
      editor.executeEdits(HIDE_PRESERVE_EDIT_SOURCE, [
        { range: model.getFullModelRange(), text: visibleText, forceMoveMarkers: true },
      ]);
      editor.pushUndoStop?.();
    }, 0);
  };

  // Cancels Monaco's own paste when the clipboard carries `_preserve` and inserts the cleaned text as a
  // single undoable edit, so `_preserve` never enters the editor or its undo/redo history.
  const attachPreserveSafePaste = (editor) => {
    removePasteListenerRef.current?.();
    removePasteListenerRef.current = null;
    const domNode = editor?.getDomNode?.();
    if (!domNode?.addEventListener || typeof editor.executeEdits !== "function") return;

    const handlePaste = (event) => {
      if (editor.getRawOptions?.()?.readOnly) return;
      const pastedText = event?.clipboardData?.getData?.("text/plain") || "";
      const { text: visibleText, removed, extracted } = stripPreserveFromText(pastedText);
      if (!removed) return;

      event.preventDefault();
      event.stopPropagation();
      if (extracted && showReportModelRef.current) {
        rememberHiddenPreserve(extracted);
      }
      const selections = editor.getSelections?.() || [];
      if (!selections.length) return;
      editor.pushUndoStop?.();
      editor.executeEdits(
        HIDE_PRESERVE_EDIT_SOURCE,
        selections.map((range) => ({ range, text: visibleText, forceMoveMarkers: true })),
      );
      editor.pushUndoStop?.();
    };

    // Capture phase: runs before Monaco's own paste handler on its inner textarea.
    domNode.addEventListener("paste", handlePaste, true);
    removePasteListenerRef.current = () => domNode.removeEventListener("paste", handlePaste, true);
  };

  const handleEditorMount = (editor, monaco) => {
    monacoEditorRef.current = editor;
    monacoKeyDisposableRef.current?.dispose?.();
    monacoKeyDisposableRef.current = null;
    intellisenseHandleRef.current?.dispose?.();
    intellisenseHandleRef.current = registerReportModelYamlIntelliSense(editor, monaco, {
      isReportModelActive: () => showReportModelRef.current,
      getProfile: () => activeProfileRef.current,
    });
    attachPreserveSafePaste(editor);

    if (typeof editor?.onKeyDown !== "function") {
      return;
    }

    monacoKeyDisposableRef.current = editor.onKeyDown((event) => {
      if (!showReportModelRef.current) return;
      const isCopyShortcut =
        (event?.ctrlKey || event?.metaKey) &&
        !event?.altKey &&
        !event?.shiftKey &&
        ((monaco?.KeyCode?.KeyC && event.keyCode === monaco.KeyCode.KeyC) ||
          event?.browserEvent?.key?.toLowerCase?.() === "c");
      if (!isCopyShortcut) return;

      const selection = editor.getSelection?.();
      const monacoModel = editor.getModel?.();
      const selectedText =
        selection && monacoModel && !selection.isEmpty?.()
          ? monacoModel.getValueInRange?.(selection)
          : "";
      if (!isFullVisibleModelSelected(selectedText, modelTextRef.current)) {
        return;
      }

      event.preventDefault?.();
      event.stopPropagation?.();
      const completeText = getCompleteModelClipboardText();
      copyToClipboard(completeText).catch(() => {});
    });
  };

  const handleDrawerBodyCopyCapture = (event) => {
    if (!showReportModelRef.current) return;
    const selectedText = getActiveSelectionText(
      drawerBodyRef.current,
      monacoEditorRef.current
    );
    if (!isFullVisibleModelSelected(selectedText, modelTextRef.current)) {
      return;
    }

    const completeText = getCompleteModelClipboardText();
    if (event?.clipboardData && typeof event.clipboardData.setData === "function") {
      event.clipboardData.setData("text/plain", completeText);
      event.preventDefault();
      return;
    }
    event.preventDefault();
    copyToClipboard(completeText).catch(() => {});
  };

  // Reset per-tab modal view, format, and dirty flags when switching reports/tabs.
  // Declared before the Spec/Model sync effects so a reset never wipes refs that sync just populated.
  useEffect(() => {
    viewChosenRef.current = false;
    modelFormatRef.current = "yaml";
    lastSerializedSpecRef.current = "";
    lastSerializedModelRef.current = "";
    lastCompleteModelRef.current = "";
    lastFetchedFingerprintRef.current = "";
    latestFetchedSqlRef.current = null;
    hiddenPreserveRef.current = undefined;
    hiddenPreserveCanonicalRef.current = true;
    stashedYamlBeforeJsonRef.current = null;
    setModelFormat("yaml");
    setShowReportModel(false);
    setHasUnsavedSpecChanges(false);
    setHasUnsavedModelChanges(false);
    setValidationError("");
    setIsFetchingSql(false);
  }, [reportKey, reportType]);

  // Auto-open Report Model view for explored AI/Instant BI reports unless user toggled manually.
  useEffect(() => {
    if (viewChosenRef.current || !autoOpenModel) return;
    setShowReportModel(true);
  }, [reportKey, autoOpenModel]);

  // Sync Spec text from Redux state unless user has unsaved edits or async apply is running.
  useEffect(() => {
    if (applyingModelRef.current || hasUnsavedSpecChanges) {
      return;
    }
    const nextSpecText = activeReport
      ? adapter.toRawSpec(activeReport, adapterContext)
      : EMPTY_JSON;
    if (nextSpecText === lastSerializedSpecRef.current) {
      return;
    }
    lastSerializedSpecRef.current = nextSpecText;
    setSpecText(nextSpecText);
    setHasUnsavedSpecChanges(false);
  }, [activeReport, hasUnsavedSpecChanges, adapter, adapterContext]);

  // Sync Model text from Redux state unless user has unsaved edits or async apply is running.
  useEffect(() => {
    if (applyingModelRef.current || hasUnsavedModelChanges) {
      return;
    }
    const effectiveReport = getReportWithLatestFetchedSql(activeReport);
    const nextModelText = effectiveReport
      ? adapter.toUnifiedModel(effectiveReport, adapterContext, modelFormatRef.current)
      : "";
    if (nextModelText === lastSerializedModelRef.current) {
      return;
    }
    lastSerializedModelRef.current = nextModelText;
    applyCompleteModelTextToEditor(nextModelText, modelFormatRef.current);
    setHasUnsavedModelChanges(false);
  }, [activeReport, hasUnsavedModelChanges, modelFormat, adapter, adapterContext]);

  // Fetch backend-generated SQL via the SQL Viewer API whenever Report Model opens or MQL fields change.
  useEffect(() => {
    if (!visible || !showReportModel) {
      lastFetchedFingerprintRef.current = "";
      setIsFetchingSql(false);
      return undefined;
    }

    if (
      applyingModelRef.current
      || typeof adapter.fetchBackendQuery !== "function"
    ) {
      return undefined;
    }

    const fingerprint = adapter.getQueryFingerprint?.(activeReport) || "";
    if (!fingerprint || fingerprint === lastFetchedFingerprintRef.current) {
      return undefined;
    }

    let cancelled = false;
    lastFetchedFingerprintRef.current = fingerprint;
    setIsFetchingSql(true);

    Promise.resolve(
      adapter.fetchBackendQuery({ activeReport, adapterContext, dispatch }),
    )
      .then((result) => {
        if (cancelled) return;
        setIsFetchingSql(false);
        if (result?.error) {
          const message = resolveConfigMessage(
            configRef.current.invalidModelMessage,
            new Error(result.message),
            result.message,
          );
          setValidationError(message);
          notifyFrontend(dispatch, "error", result.message);
          return;
        }
        if (
          !result?.skipped
          && typeof result?.query === "string"
          && result.query.trim()
        ) {
          latestFetchedSqlRef.current = buildFetchedSqlCache(
            fingerprint,
            result.query,
            result?.metadata,
          );
          if (!hasUnsavedModelChanges) {
            const nextModelText = adapter.toUnifiedModel(
              {
                ...activeReport,
                sqlString: result.query,
                ...(Array.isArray(result?.metadata) && result.metadata.length
                  ? { sqlMetadata: result.metadata }
                  : {}),
              },
              adapterContext,
              modelFormatRef.current,
            );
            if (nextModelText !== lastSerializedModelRef.current) {
              lastSerializedModelRef.current = nextModelText;
              applyCompleteModelTextToEditor(nextModelText, modelFormatRef.current);
              setHasUnsavedModelChanges(false);
            }
          }
        }
      })
      .catch((error) => {
        if (cancelled) return;
        setIsFetchingSql(false);
        const msg = error?.message || configRef.current.fetchSqlFailedMessage;
        setValidationError(msg);
        notifyFrontend(dispatch, "error", msg);
      });

    return () => {
      cancelled = true;
      setIsFetchingSql(false);
    };
  }, [
    visible,
    showReportModel,
    activeReport,
    adapter,
    adapterContext,
    dispatch,
    hasUnsavedModelChanges,
  ]);

  const handleCopy = async (value) => {
    try {
      await copyToClipboard(value);
      notifyFrontend(dispatch, "success", config.copiedSpecMessage);
    } catch {
      notifyFrontend(dispatch, "error", config.copyFailedMessage);
    }
  };

  const handleSpecChange = (nextContent) => {
    setValidationError("");
    setSpecText(nextContent ?? "");
    setHasUnsavedSpecChanges(true);
  };

  const handleModelChange = (nextContent) => {
    setValidationError("");
    stashedYamlBeforeJsonRef.current = null;
    const rawValue = nextContent ?? "";
    // `_preserve` is never shown: strip it from typed, undone/redone or dropped text and keep it internally.
    const { text: nextValue, removed, extracted } = stripPreserveFromText(rawValue);
    if (extracted) {
      rememberHiddenPreserve(extracted);
      lastCompleteModelRef.current = rawValue;
    }
    if (nextValue.trim()) {
      const detected = detectModelFormat(nextValue);
      if (modelFormatRef.current !== detected) {
        modelFormatRef.current = detected;
        setModelFormat(detected);
      }
    }
    setModelText(nextValue);
    setHasUnsavedModelChanges(true);
    if (removed) {
      replaceEditorTextIfStale(rawValue, nextValue);
    }
  };

  const handleModelFormatSwitch = (nextFormat) => {
    if (!nextFormat || nextFormat === modelFormatRef.current) return;
    const prevFormat = modelFormatRef.current;
    modelFormatRef.current = nextFormat;
    setModelFormat(nextFormat);
    setValidationError("");

    const effectiveReport = getReportWithLatestFetchedSql(activeReport);

    if (nextFormat === "yaml" && stashedYamlBeforeJsonRef.current && !modelText.trim()) {
      const stashed = stashedYamlBeforeJsonRef.current;
      stashedYamlBeforeJsonRef.current = null;
      hiddenPreserveRef.current = stashed.hiddenPreserve;
      hiddenPreserveCanonicalRef.current = stashed.hiddenPreserveCanonical;
      lastCompleteModelRef.current = serializeCompleteModelText({
        rawText: stashed.text,
        hiddenPreserve: stashed.hiddenPreserve,
        hiddenPreserveCanonical: stashed.hiddenPreserveCanonical,
        format: "yaml",
      });
      setModelText(stashed.text);
      return;
    }

    if (!hasUnsavedModelChanges && effectiveReport) {
      stashedYamlBeforeJsonRef.current = null;
      const nextText = adapter.toUnifiedModel(effectiveReport, adapterContext, nextFormat);
      lastSerializedModelRef.current = nextText;
      applyCompleteModelTextToEditor(nextText, nextFormat);
      return;
    }

    if (modelText.trim()) {
      try {
        const parsed = parseModelText(modelText);
        const extracted = extractPreserveFromModel(parsed);
        if (extracted.hasPreserve) {
          rememberHiddenPreserve(extracted);
        }
        const strippedObj = stripPreserveForEditor(parsed);
        const completeObj = mergeHiddenPreserve(strippedObj);

        if (typeof adapter.convertModelFormat === "function") {
          const convertedCompleteText = adapter.convertModelFormat({
            rawText: modelText,
            parsedModel: completeObj,
            fromFormat: prevFormat,
            toFormat: nextFormat,
            activeReport: effectiveReport,
            adapterContext,
          });
          if (typeof convertedCompleteText === "string" && convertedCompleteText.trim()) {
            stashedYamlBeforeJsonRef.current = null;
            applyCompleteModelTextToEditor(convertedCompleteText, nextFormat);
            if (!hasUnsavedModelChanges) {
              lastSerializedModelRef.current = convertedCompleteText;
            }
            return;
          }
          if (prevFormat === "yaml" && nextFormat === "json") {
            stashedYamlBeforeJsonRef.current = {
              text: modelText,
              hiddenPreserve: hiddenPreserveRef.current,
              hiddenPreserveCanonical: hiddenPreserveCanonicalRef.current,
            };
            applyCompleteModelTextToEditor("", nextFormat);
            return;
          }
        }

        const schemaDirective = extractYamlSchemaDirective(modelText) || undefined;
        const convertedVisible = formatModelObject(strippedObj, nextFormat, { schemaDirective });
        setModelText(convertedVisible);
        if (!hasUnsavedModelChanges) {
          const completeConverted = formatModelObject(completeObj, nextFormat, { schemaDirective });
          lastSerializedModelRef.current = completeConverted;
          lastCompleteModelRef.current = completeConverted;
        }
        return;
      } catch {
        // Keep current text if user is mid-edit with a syntax error.
      }
    }

    if (effectiveReport && nextFormat === "yaml" && !modelText.trim()) {
      const nextText = adapter.toUnifiedModel(effectiveReport, adapterContext, nextFormat);
      lastSerializedModelRef.current = nextText;
      applyCompleteModelTextToEditor(nextText, nextFormat);
    }
  };

  const handleApplySpec = async () => {
    setValidationError("");
    try {
      const outcome = await adapter.applyRawSpec({
        rawText: specText,
        activeReport,
        adapterContext,
        dispatch,
        t,
        notifyFrontend,
        modelFormat: modelFormatRef.current,
      });

      if (outcome?.nextModelText !== undefined) {
        lastSerializedModelRef.current = outcome.nextModelText;
        applyCompleteModelTextToEditor(outcome.nextModelText, modelFormatRef.current);
        setHasUnsavedModelChanges(false);
      }
      if (outcome?.nextSpecText !== undefined) {
        lastSerializedSpecRef.current = outcome.nextSpecText;
        setSpecText(outcome.nextSpecText);
      }
      setHasUnsavedSpecChanges(false);
    } catch (error) {
      showValidationError(resolveConfigMessage(config.invalidSpecMessage, error));
    }
  };

  const handleApplyModel = async () => {
    setValidationError("");
    let parsedVisibleModel;
    try {
      parsedVisibleModel = parseModelText(modelText);
    } catch (error) {
      showValidationError(resolveConfigMessage(config.invalidModelMessage, error));
      return;
    }

    const extracted = extractPreserveFromModel(parsedVisibleModel);
    if (extracted.hasPreserve) {
      rememberHiddenPreserve(extracted);
    }

    const rawUserText = modelText;
    const activeFormat = detectModelFormat(rawUserText);
    modelFormatRef.current = activeFormat;
    setModelFormat(activeFormat);

    const completeParsedModel = mergeHiddenPreserve(parsedVisibleModel);
    const schemaDirective = extractYamlSchemaDirective(rawUserText) || undefined;
    const completeRawText = completeParsedModel !== parsedVisibleModel
      ? formatModelObject(completeParsedModel, activeFormat, { schemaDirective })
      : rawUserText;

    const outcome = await adapter.applyUnifiedModel({
      rawText: completeRawText,
      parsedModel: completeParsedModel,
      activeFormat,
      activeReport,
      adapterContext,
      dispatch,
      t,
      notifyFrontend,
      setApplyingLock: (locked) => {
        applyingModelRef.current = Boolean(locked);
      },
    });

    if (outcome?.validationError) {
      showValidationError(resolveConfigMessage(
        config.invalidModelMessage,
        new Error(outcome.validationError),
        outcome.validationError,
      ));
      setHasUnsavedModelChanges(true);
      return;
    }

    if (!outcome?.handled) {
      if (outcome?.keepDirty !== undefined) {
        setHasUnsavedModelChanges(outcome.keepDirty);
      }
      return;
    }

    if (outcome.queryFingerprint !== undefined) {
      lastFetchedFingerprintRef.current = outcome.queryFingerprint;
      if (typeof outcome.sqlString === "string" && outcome.sqlString.trim()) {
        latestFetchedSqlRef.current = buildFetchedSqlCache(
          outcome.queryFingerprint,
          outcome.sqlString,
          outcome.sqlMetadata,
        );
      } else {
        latestFetchedSqlRef.current = null;
      }
    }
    if (outcome.nextSpecText !== undefined) {
      lastSerializedSpecRef.current = outcome.nextSpecText;
      setSpecText(outcome.nextSpecText);
      setHasUnsavedSpecChanges(false);
    }
    if (outcome.canonicalModelText !== undefined) {
      lastSerializedModelRef.current = outcome.canonicalModelText;
    }
    stashedYamlBeforeJsonRef.current = null;
    if (outcome.nextModelText !== undefined) {
      const completeResultText = outcome.nextModelText;
      applyCompleteModelTextToEditor(completeResultText, activeFormat);
    } else if (outcome.canonicalModelText !== undefined) {
      applyCompleteModelTextToEditor(outcome.canonicalModelText, activeFormat);
    }
    setHasUnsavedModelChanges(Boolean(outcome.keepDirty));
  };

  const displayedContent = showReportModel ? modelText : specText;
  const editorLanguage = showReportModel
    ? (modelText.trim() ? detectModelFormat(modelText) : modelFormat)
    : "json";
  const showJsonUnavailableNotice = Boolean(
    showReportModel
    && modelFormat === "json"
    && !modelText.trim()
    && !validationError
    && typeof adapter.hasJsonReportModel === "function"
    && !adapter.hasJsonReportModel(activeReport)
  );

  const combinedDrawerClass = ["hi-report-modal-drawer", drawerClassName || config.defaultClassName]
    .filter(Boolean)
    .join(" ");
  const combinedBodyClass = ["hi-report-modal-drawer-body", bodyClassName || config.defaultBodyClassName]
    .filter(Boolean)
    .join(" ");

  return (
    <Drawer
      title={(
        <div className="hi-report-modal-title">
          <span>{config.specLabel}</span>
          <Switch
            checked={showReportModel}
            onChange={(checked) => {
              viewChosenRef.current = true;
              setValidationError("");
              setShowReportModel(checked);
            }}
            data-testid={resolvedTestIds.modeToggle}
          />
          <span>{config.modelLabel}</span>
          {showReportModel && isFetchingSql && (
            <Spin size="small" data-testid="hi-report-modal-sql-loading" />
          )}
          {showReportModel && (
            <Tag className="hi-report-modal-profile-tag" data-testid="hi-report-modal-profile-tag">
              {activeProfile}
            </Tag>
          )}
          {showReportModel && (
            <Radio.Group
              size="small"
              optionType="button"
              buttonStyle="solid"
              value={modelFormat}
              onChange={(e) => handleModelFormatSwitch(e.target.value)}
              data-testid={resolvedTestIds.formatToggle}
              className="hi-report-modal-format-toggle"
            >
              <Radio.Button value="yaml">YAML</Radio.Button>
              <Radio.Button value="json">JSON</Radio.Button>
            </Radio.Group>
          )}
        </div>
      )}
      placement={getRtlPlacement("right")}
      width="45%"
      visible={visible}
      onClose={onClose}
      className={combinedDrawerClass}
      closeIcon={<CloseOutlined data-testid={resolvedTestIds.closeIcon} />}
      destroyOnClose
    >
      <div
        ref={drawerBodyRef}
        onCopyCapture={handleDrawerBodyCopyCapture}
        className={combinedBodyClass}
        data-testid={resolvedTestIds.drawerBody}
      >
        {validationError && (
          <Alert
            type="error"
            banner
            closable
            message={validationError}
            onClose={() => setValidationError("")}
            className="hi-report-modal-validation-alert"
            data-testid="hi-report-modal-validation-error"
          />
        )}
        {showJsonUnavailableNotice && (
          <Alert
            type="info"
            banner
            message={
              adapter.getJsonUnavailableMessage?.(t)
              || t("reportTranslation:INSTANT_BI_JSON_UNAVAILABLE")
            }
            className="hi-report-modal-json-unavailable-alert"
            data-testid="hi-report-modal-json-unavailable"
          />
        )}
        <JsonEditorPanel
          value={displayedContent}
          language={editorLanguage}
          onChange={showReportModel ? handleModelChange : handleSpecChange}
          onSave={showReportModel ? handleApplyModel : handleApplySpec}
          onCopy={() =>
            handleCopy(showReportModel ? getCompleteModelClipboardText() : specText)
          }
          onEditorMount={handleEditorMount}
          hasUnsavedChanges={showReportModel ? hasUnsavedModelChanges : hasUnsavedSpecChanges}
          saveTitle={showReportModel ? config.applyModelLabel : config.applySpecLabel}
          showToolbar
        />
      </div>
    </Drawer>
  );
}

export default ReportModalDrawer;
