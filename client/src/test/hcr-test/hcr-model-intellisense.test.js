import hcrState from "../../../hcrState.json";
import {
  HCR_MODEL_JSON_SCHEMA,
  buildHcrModel,
  registerHcrModelYamlIntelliSense,
  serializeHcrModelText,
} from "../../components/common/report-modal/hcr-model";
import { HCR_MODEL_SCHEMA_URL } from "../../components/common/report-modal/hcr-model/constants";
import {
  getYamlCompletionsAtPosition,
  getYamlHoverAtPosition,
  validateYamlWithSchema,
} from "../../components/common/report-modal/schema/yaml-schema-intellisense";

const HCR_MODEL_BODY = [
  "version: '1.0'",
  "type: report",
  "profile: detailed",
  "data: []",
  "filters: []",
  "layout:",
  "  title: Test Report",
  "bands:",
  "  - name: detail",
  "    elements:",
  "      - id: text-1",
  "        type: text",
  "        value: Hello",
];

const HCR_DOC = [
  "$schema: /schema/hcr-model", // 1
  "model:", // 2
  ...HCR_MODEL_BODY.map((line) => `  ${line}`),
].join("\n");

const validateHcrText = (text) =>
  validateYamlWithSchema(text, HCR_MODEL_JSON_SCHEMA, {
    includeReportModelContract: false,
  });

describe("HCR YAML schema", () => {
  it("validates the generated HCR model without diagnostics", () => {
    const modelText = serializeHcrModelText(buildHcrModel(hcrState), "yaml");

    expect(validateHcrText(modelText)).toEqual([]);
  });

  it("does not expose filter options as a schema property", () => {
    expect(HCR_MODEL_JSON_SCHEMA.$defs.Filter.properties).not.toHaveProperty(
      "options",
    );
  });

  it("reports an invalid profile and element type", () => {
    const diagnostics = validateHcrText(
      HCR_DOC.replace("profile: detailed", "profile: minimal").replace(
        "type: text",
        "type: unsupported",
      ),
    );

    expect(diagnostics).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          severity: "error",
          message: expect.stringContaining(
            'Invalid value "minimal" for "model.profile". Allowed values: detailed.',
          ),
        }),
        expect.objectContaining({
          severity: "error",
          message: expect.stringContaining("bands.0.elements.0.type"),
        }),
      ]),
    );
  });

  it("reports missing required properties", () => {
    const diagnostics = validateHcrText(HCR_DOC.split("\n").slice(0, 7).join("\n"));

    expect(diagnostics).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          severity: "error",
          message: 'Missing required property "bands" in "model".',
        }),
      ]),
    );
  });

  it("suggests the canonical envelope and model keys", () => {
    const documentLabels = getYamlCompletionsAtPosition(
      "$schema: /schema/hcr-model\n",
      2,
      1,
      HCR_MODEL_JSON_SCHEMA,
      { includeSnippets: false },
    ).map((item) => item.label);
    const rootLabels = getYamlCompletionsAtPosition(
      "$schema: /schema/hcr-model\nmodel:\n  version: '1.0'\n  ",
      4,
      3,
      HCR_MODEL_JSON_SCHEMA,
      { includeSnippets: false },
    ).map((item) => item.label);
    const profileLabels = getYamlCompletionsAtPosition(
      "$schema: /schema/hcr-model\nmodel:\n  profile: ",
      3,
      12,
      HCR_MODEL_JSON_SCHEMA,
      { includeSnippets: false },
    ).map((item) => item.label);

    expect(documentLabels).toContain("model");
    expect(rootLabels).toEqual(
      expect.arrayContaining(["type", "data", "filters", "layout", "bands"]),
    );
    expect(rootLabels).not.toContain("model");
    expect(profileLabels).toEqual(["detailed"]);
  });

  it("suggests HCR element types and layout properties", () => {
    const elementTypes = getYamlCompletionsAtPosition(
      [
        "$schema: /schema/hcr-model",
        "model:",
        "  bands:",
        "    - name: detail",
        "      elements:",
        "        - type: ",
      ].join("\n"),
      6,
      17,
      HCR_MODEL_JSON_SCHEMA,
      { includeSnippets: false },
    ).map((item) => item.label);
    const layoutLabels = getYamlCompletionsAtPosition(
      "$schema: /schema/hcr-model\nmodel:\n  layout:\n    ",
      4,
      5,
      HCR_MODEL_JSON_SCHEMA,
      { includeSnippets: false },
    ).map((item) => item.label);

    expect(elementTypes).toEqual(
      expect.arrayContaining([
        "text",
        "image",
        "line",
        "pageBreak",
        "table",
        "crosstab",
        "chart",
      ]),
    );
    expect(layoutLabels).toEqual(
      expect.arrayContaining(["title", "page", "styles", "calculations"]),
    );
  });

  it("shows HCR property documentation on hover", () => {
    const hover = getYamlHoverAtPosition(HCR_DOC, 5, 3, HCR_MODEL_JSON_SCHEMA);

    expect(hover.contents[0].value).toContain("**`profile`**");
    expect(hover.contents[0].value).toContain("detailed");
    expect(hover.contents[0].value).toContain("HCR Model Schema Reference");
    expect(hover.contents[0].value).not.toContain("report-model");
  });

  it("suggests and links the HCR schema documentation URL", () => {
    const completions = getYamlCompletionsAtPosition(
      "$schema: ",
      1,
      10,
      HCR_MODEL_JSON_SCHEMA,
      { includeSnippets: false },
    );
    const schemaSuggestion = completions.find(
      (item) => item.label === HCR_MODEL_SCHEMA_URL,
    );

    expect(schemaSuggestion).toMatchObject({
      detail: "Local HCR Model schema URL",
    });

    const hover = getYamlHoverAtPosition(
      "$schema: /schema/hcr-model",
      1,
      12,
      HCR_MODEL_JSON_SCHEMA,
    );

    expect(hover.contents[0].value).toContain("HCR Model Schema Reference");
    expect(hover.contents[0].value).toContain(HCR_MODEL_SCHEMA_URL);
    expect(hover.contents[0].value).not.toContain("report-model");
  });
});

describe("registerHcrModelYamlIntelliSense", () => {
  const createMonaco = () => {
    const providerDisposables = [];
    const createRegister = () =>
      jest.fn(() => {
        const disposable = { dispose: jest.fn() };
        providerDisposables.push(disposable);
        return disposable;
      });
    return {
      providerDisposables,
      languages: {
        registerHoverProvider: createRegister(),
        registerCompletionItemProvider: createRegister(),
        registerLinkProvider: createRegister(),
        registerDefinitionProvider: createRegister(),
        CompletionItemKind: { Property: 9, Value: 12, Snippet: 15 },
      },
      MarkerSeverity: { Error: 8, Warning: 4 },
      editor: { setModelMarkers: jest.fn() },
    };
  };

  const createEditor = (text, languageId = "yaml") => {
    const lines = text.split(/\r?\n/);
    const model = {
      getValue: () => text,
      getLanguageId: () => languageId,
      getLineCount: () => lines.length,
      getLineContent: (lineNumber) => lines[lineNumber - 1] || "",
    };
    return {
      model,
      getModel: () => model,
      onDidChangeModelContent: jest.fn(() => ({ dispose: jest.fn() })),
      onDidChangeModelLanguage: jest.fn(() => ({ dispose: jest.fn() })),
      onDidChangeModel: jest.fn(() => ({ dispose: jest.fn() })),
    };
  };

  it("returns a no-op handle when editor or monaco is missing", () => {
    const handle = registerHcrModelYamlIntelliSense(null, null);

    expect(() => handle.refreshMarkers()).not.toThrow();
    expect(() => handle.dispose()).not.toThrow();
  });

  it("sets HCR markers and disposes its YAML providers", () => {
    const monaco = createMonaco();
    const editor = createEditor(HCR_DOC.replace("profile: detailed", "profile: minimal"));

    const handle = registerHcrModelYamlIntelliSense(editor, monaco);

    expect(monaco.languages.registerHoverProvider).toHaveBeenCalledWith(
      "yaml",
      expect.any(Object),
    );
    expect(monaco.languages.registerCompletionItemProvider).toHaveBeenCalledWith(
      "yaml",
      expect.any(Object),
    );
    const [, owner, markers] = monaco.editor.setModelMarkers.mock.calls[0];
    expect(owner).toBe("hcr-model");
    expect(markers.some((marker) => /profile/.test(marker.message))).toBe(true);

    handle.dispose();

    expect(monaco.editor.setModelMarkers).toHaveBeenLastCalledWith(editor.model, "hcr-model", []);
    monaco.providerDisposables.forEach((disposable) =>
      expect(disposable.dispose).toHaveBeenCalled(),
    );
  });

  it("links the $schema directive to the schema documentation", () => {
    const monaco = createMonaco();
    const editor = createEditor(HCR_DOC);

    const handle = registerHcrModelYamlIntelliSense(editor, monaco);

    const linkProvider = monaco.languages.registerLinkProvider.mock.calls.find(
      ([language]) => language === "yaml",
    )?.[1];
    const { links } = linkProvider.provideLinks(editor.model);

    expect(links).toHaveLength(1);
    expect(links[0]).toMatchObject({
      range: {
        startLineNumber: 1,
        startColumn: 10,
        endLineNumber: 1,
      },
    });
    expect(links[0].url).toContain("/schema/hcr-model");

    const definitionProvider =
      monaco.languages.registerDefinitionProvider.mock.calls.find(
        ([language]) => language === "yaml",
      )?.[1];
    const definition = definitionProvider.provideDefinition(editor.model, {
      lineNumber: 1,
      column: 12,
    });

    expect(definition.uri).toContain("/schema/hcr-model");
    expect(
      definitionProvider.provideDefinition(editor.model, {
        lineNumber: 2,
        column: 1,
      }),
    ).toBeNull();

    handle.dispose();
  });

  it("does not set HCR markers for JSON models", () => {
    const monaco = createMonaco();
    const editor = createEditor(HCR_DOC, "json");

    const handle = registerHcrModelYamlIntelliSense(editor, monaco);

    expect(monaco.editor.setModelMarkers).toHaveBeenCalledWith(editor.model, "hcr-model", []);
    handle.dispose();
  });
});
