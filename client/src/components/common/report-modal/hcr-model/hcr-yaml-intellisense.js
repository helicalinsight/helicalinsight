import {
  getYamlCompletionsAtPosition,
  getYamlHoverAtPosition,
  resolveSchemaLinkUrl,
  validateYamlWithSchema,
} from "../schema/yaml-schema-intellisense";
import { HCR_MODEL_JSON_SCHEMA } from "./hcr-model-schema";

const DIAGNOSTIC_SOURCE = "hcr-model";
const SCHEMA_URL_REGEX = /(https?:\/\/[^\s'"]+)/;
const LOCAL_SCHEMA_LINE_REGEX = /^(\s*(?:"\$schema"|'\$schema'|\$schema)\s*:\s*['"]?)(\/[^\s'",}]+)/;

const getSchemaUrlAtLine = (lineText = "") => {
  const localMatch = LOCAL_SCHEMA_LINE_REGEX.exec(String(lineText || ""));
  if (localMatch) {
    const startColumn = localMatch[1].length + 1;
    return {
      url: localMatch[2],
      startColumn,
      endColumn: startColumn + localMatch[2].length,
    };
  }
  const absoluteMatch = SCHEMA_URL_REGEX.exec(String(lineText || ""));
  if (!absoluteMatch) return null;
  const startColumn = absoluteMatch.index + 1;
  return {
    url: absoluteMatch[1],
    startColumn,
    endColumn: startColumn + absoluteMatch[1].length,
  };
};

const getLanguageId = (model) => {
  if (typeof model?.getLanguageId === "function") return model.getLanguageId();
  if (typeof model?.getModeId === "function") return model.getModeId();
  return "";
};

const toMonacoMarkers = (diagnostics, monaco) =>
  diagnostics.map((diagnostic) => ({
    severity:
      diagnostic.severity === "warning"
        ? monaco?.MarkerSeverity?.Warning ?? 4
        : monaco?.MarkerSeverity?.Error ?? 8,
    message: diagnostic.message,
    startLineNumber: diagnostic.startLineNumber,
    startColumn: diagnostic.startColumn,
    endLineNumber: diagnostic.endLineNumber,
    endColumn: diagnostic.endColumn,
    source: DIAGNOSTIC_SOURCE,
  }));

export const registerHcrModelYamlIntelliSense = (editor, monaco) => {
  if (!editor || !monaco) {
    return {
      refreshMarkers: () => {},
      dispose: () => {},
    };
  }

  const activeModels = new Set();
  const disposables = [];
  let trackedModel = null;
  let debounceTimer = null;

  const setModelMarkers = (model, markers) => {
    if (!model || typeof monaco?.editor?.setModelMarkers !== "function") return;
    monaco.editor.setModelMarkers(model, DIAGNOSTIC_SOURCE, markers);
  };

  const clearMarkers = (model) => setModelMarkers(model, []);

  const isActive = (model) => Boolean(model && activeModels.has(model));

  const setTrackedModel = (model) => {
    if (trackedModel === model) return;
    const previous = trackedModel;
    if (previous) {
      activeModels.delete(previous);
      clearMarkers(previous);
    }
    trackedModel = model || null;
    if (trackedModel) activeModels.add(trackedModel);
  };

  const refreshMarkers = () => {
    const model = typeof editor.getModel === "function" ? editor.getModel() : trackedModel;
    setTrackedModel(model);
    if (!model) return;
    if (!isActive(model) || getLanguageId(model) !== "yaml") {
      clearMarkers(model);
      return;
    }
    const diagnostics = validateYamlWithSchema(model.getValue(), HCR_MODEL_JSON_SCHEMA, {
      includeReportModelContract: false,
    });
    setModelMarkers(model, toMonacoMarkers(diagnostics, monaco));
  };

  const scheduleRefresh = () => {
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(refreshMarkers, 120);
  };

  if (typeof monaco?.languages?.registerHoverProvider === "function") {
    disposables.push(
      monaco.languages.registerHoverProvider("yaml", {
        provideHover: (model, position) => {
          if (!isActive(model)) return null;
          return getYamlHoverAtPosition(
            model.getValue(),
            position.lineNumber,
            position.column,
            HCR_MODEL_JSON_SCHEMA,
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
          if (!isActive(model)) return { suggestions: [] };
          const items = getYamlCompletionsAtPosition(
            model.getValue(),
            position.lineNumber,
            position.column,
            HCR_MODEL_JSON_SCHEMA,
            { includeSnippets: false },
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

  if (typeof monaco?.languages?.registerLinkProvider === "function") {
    disposables.push(
      monaco.languages.registerLinkProvider("yaml", {
        provideLinks: (model) => {
          if (!isActive(model)) return { links: [] };
          const links = [];
          const lineCount =
            typeof model?.getLineCount === "function" ? model.getLineCount() : 0;
          for (let lineNumber = 1; lineNumber <= lineCount; lineNumber += 1) {
            const hit = getSchemaUrlAtLine(model.getLineContent(lineNumber));
            if (!hit) continue;
            links.push({
              range: {
                startLineNumber: lineNumber,
                startColumn: hit.startColumn,
                endLineNumber: lineNumber,
                endColumn: hit.endColumn,
              },
              url: resolveSchemaLinkUrl(hit.url),
              tooltip: "Open HCR Model Schema Documentation",
            });
          }
          return { links };
        },
      }),
    );
  }

  if (typeof monaco?.languages?.registerDefinitionProvider === "function") {
    disposables.push(
      monaco.languages.registerDefinitionProvider("yaml", {
        provideDefinition: (model, position) => {
          if (!isActive(model)) return null;
          const hit = getSchemaUrlAtLine(
            model.getLineContent(position.lineNumber),
          );
          if (
            !hit ||
            position.column < hit.startColumn ||
            position.column > hit.endColumn
          ) {
            return null;
          }
          return {
            uri: resolveSchemaLinkUrl(hit.url),
            range: {
              startLineNumber: 1,
              startColumn: 1,
              endLineNumber: 1,
              endColumn: 1,
            },
          };
        },
      }),
    );
  }

  if (typeof editor.onDidChangeModelContent === "function") {
    disposables.push(editor.onDidChangeModelContent(scheduleRefresh));
  }
  if (typeof editor.onDidChangeModelLanguage === "function") {
    disposables.push(editor.onDidChangeModelLanguage(refreshMarkers));
  }
  if (typeof editor.onDidChangeModel === "function") {
    disposables.push(editor.onDidChangeModel(refreshMarkers));
  }

  setTrackedModel(typeof editor.getModel === "function" ? editor.getModel() : null);
  refreshMarkers();

  return {
    refreshMarkers,
    dispose: () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      disposables.forEach((disposable) => disposable?.dispose?.());
      if (trackedModel) {
        clearMarkers(trackedModel);
        activeModels.delete(trackedModel);
        trackedModel = null;
      }
    },
  };
};
