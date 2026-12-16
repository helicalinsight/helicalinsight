import {
  REPORT_MODEL_JSON_SCHEMA,
  REPORT_MODEL_MD_PATH,
  formatReportModelDocument,
  getReportModelCodeActions,
  getReportModelDefinition,
  getReportModelMdUrl,
  getReportModelRenameEdits,
  getReportModelSnippets,
  getYamlCompletionsAtPosition,
  getYamlHoverAtPosition,
  parseSchemaFromMarkdown,
  prepareReportModelRename,
  registerReportModelYamlIntelliSense,
  resolveSchemaLinkUrl,
  validateReportModelSemantics,
  validateYamlWithSchema,
} from "../../../components/common/report-modal/schema/yaml-schema-intellisense";
import * as reportModalIndex from "../../../components/common/report-modal";

// Line numbers referenced below are 1-based and match this document.
const QUICK_START_DOC = [
  "$schema: /schema/report-model", // 1
  "model:", // 2
  '  version: "1.0"', // 3
  "  type: report", // 4
  "  profile: minimal", // 5
  "  data:", // 6
  "    query: SELECT category, total FROM t", // 7
  "    fields:", // 8
  "      - name: category", // 9
  "        type: string", // 10
  "      - name: total", // 11
  "        type: decimal", // 12
  "  bands:", // 13
  "    - name: Minimal", // 14
  "      elements:", // 15
  "        - id: v1", // 16
  "          type: bar", // 17
  "          encodings:", // 18
  "            x-axis: category", // 19
  "            y-axis: total", // 20
].join("\n");

describe("yaml-schema-intellisense", () => {
  describe("schema loaded from public/schema/report-model.md", () => {
    it("parses the markdown into a Draft 2020-12 schema with merged $defs", () => {
      expect(REPORT_MODEL_JSON_SCHEMA.$id).toBe("/schema/report-model");
      expect(REPORT_MODEL_JSON_SCHEMA.properties?.model).toEqual({ $ref: "#/$defs/ReportModel" });
      expect(Object.keys(REPORT_MODEL_JSON_SCHEMA.$defs)).toEqual(
        expect.arrayContaining([
          "ReportModel",
          "DependencyConfig",
          "DataConfig",
          "FieldEntry",
          "FilterItem",
          "LayoutConfig",
          "GroupConfig",
          "BandConfig",
          "EncodingsMap",
          "BandElement",
          "AdvanceConfig",
        ]),
      );
    });

    it("documents only report type and minimal/detailed profiles (no dashboard)", () => {
      const reportModel = REPORT_MODEL_JSON_SCHEMA.$defs.ReportModel;
      expect(reportModel.properties.type.enum).toEqual(["report"]);
      expect(reportModel.properties.profile.enum).toEqual(["minimal", "detailed"]);
      expect(JSON.stringify(REPORT_MODEL_JSON_SCHEMA).toLowerCase()).not.toContain("dashboard");
    });

    it("validates the documented Quick Start model without diagnostics", () => {
      expect(validateYamlWithSchema(QUICK_START_DOC)).toEqual([]);
      expect(validateReportModelSemantics(QUICK_START_DOC)).toEqual([]);
    });
  });

  describe("parseSchemaFromMarkdown", () => {
    it("merges $defs from multiple yaml fences into the root schema block", () => {
      const md = [
        "# Title",
        "```yaml",
        "$schema: https://json-schema.org/draft/2020-12/schema",
        "properties:",
        "  a: {}",
        "```",
        "text",
        "```yml",
        "$defs:",
        "  B:",
        "    type: string",
        "```",
      ].join("\n");
      expect(parseSchemaFromMarkdown(md)).toEqual({
        $schema: "https://json-schema.org/draft/2020-12/schema",
        properties: { a: {} },
        $defs: { B: { type: "string" } },
      });
    });

    it("returns only $defs when no root schema block exists", () => {
      expect(parseSchemaFromMarkdown("```yaml\n$defs:\n  A:\n    type: number\n```")).toEqual({
        $defs: { A: { type: "number" } },
      });
    });

    it("falls back to parsing raw YAML text, and returns null for empty input", () => {
      expect(parseSchemaFromMarkdown("foo: 1")).toEqual({ foo: 1 });
      expect(parseSchemaFromMarkdown("")).toBeNull();
      expect(parseSchemaFromMarkdown()).toBeNull();
    });

    it("skips fences that are not valid YAML", () => {
      const md = "```yaml\nfoo: [\n```\n```yaml\n$id: x\nproperties:\n  a: {}\n```";
      expect(parseSchemaFromMarkdown(md)).toEqual({ $id: "x", properties: { a: {} } });
    });
  });

  describe("schema URLs", () => {
    const originalPublicUrl = process.env.PUBLIC_URL;
    afterEach(() => {
      process.env.PUBLIC_URL = originalPublicUrl;
    });

    it("builds the markdown URL from PUBLIC_URL", () => {
      process.env.PUBLIC_URL = "";
      expect(getReportModelMdUrl()).toBe(REPORT_MODEL_MD_PATH);
      process.env.PUBLIC_URL = "/hi-ee/";
      expect(getReportModelMdUrl()).toBe("/hi-ee/schema/report-model.md");
    });

    it("resolves the local schema directive to the hash-routed documentation page", () => {
      process.env.PUBLIC_URL = "";
      expect(resolveSchemaLinkUrl("/schema/report-model")).toBe(
        `${window.location.origin}/#/schema/report-model`,
      );
      expect(resolveSchemaLinkUrl("https://example.com/s.json")).toBe("https://example.com/s.json");
      expect(resolveSchemaLinkUrl("")).toBe("");
      expect(
        resolveSchemaLinkUrl("/schema/report-model", { resolveLinkUrl: (u) => `custom:${u}` }),
      ).toBe("custom:/schema/report-model");
    });
  });

  describe("validateYamlWithSchema", () => {
    it("returns no diagnostics for empty text", () => {
      expect(validateYamlWithSchema("   ")).toEqual([]);
    });

    it("reports YAML syntax errors with a position", () => {
      const [diag] = validateYamlWithSchema("model:\n  a: [1,");
      expect(diag.severity).toBe("error");
      expect(diag.message).toMatch(/^YAML syntax error:/);
      expect(diag.source).toBe("hi-report-model-schema");
      expect(diag.startLineNumber).toBeGreaterThanOrEqual(1);
    });

    it("rejects a profile that is not in the documented enum", () => {
      const diagnostics = validateYamlWithSchema(
        QUICK_START_DOC.replace("profile: minimal", "profile: dashboard"),
      );
      expect(diagnostics).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            severity: "error",
            message: 'Invalid value "dashboard" for "model.profile". Allowed values: minimal, detailed.',
            startLineNumber: 5,
          }),
        ]),
      );
    });
  });

  describe("hover and completions", () => {
    it("shows property documentation with allowed values and a schema link on hover", () => {
      const hover = getYamlHoverAtPosition(QUICK_START_DOC, 5, 4);
      expect(hover.range).toEqual({ startLineNumber: 5, startColumn: 3, endLineNumber: 5, endColumn: 10 });
      const md = hover.contents[0].value;
      expect(md).toContain("**`profile`**");
      expect(md).toContain("**Allowed values:** `minimal`, `detailed`");
      expect(md).toContain("#/schema/report-model");
    });

    it("suggests documented enum values for model.profile", () => {
      const labels = getYamlCompletionsAtPosition("model:\n  profile: ", 2, 12).map((s) => s.label);
      expect(labels).toEqual(["minimal", "detailed"]);
    });

    it("suggests ReportModel keys inside model:", () => {
      const labels = getYamlCompletionsAtPosition("model:\n  ", 2, 3).map((s) => s.label);
      expect(labels).toEqual(
        expect.arrayContaining(["version", "type", "profile", "dependency", "data", "filters", "bands"]),
      );
    });
  });

  describe("formatReportModelDocument", () => {
    it("pretty-prints JSON", () => {
      expect(formatReportModelDocument('{"model":{"version":"1.0"}}', "json")).toBe(
        '{\n  "model": {\n    "version": "1.0"\n  }\n}\n',
      );
    });

    it("re-indents YAML and adds the schema directive for canonical models", () => {
      expect(formatReportModelDocument("model:\n    version: '1.0'\n", "yaml")).toBe(
        "$schema: /schema/report-model\nmodel:\n  version: '1.0'\n",
      );
    });

    it("returns null for empty or invalid documents", () => {
      expect(formatReportModelDocument("", "yaml")).toBeNull();
      expect(formatReportModelDocument("model: [", "yaml")).toBeNull();
      expect(formatReportModelDocument("[1, 2]", "json")).toBeNull();
    });
  });

  describe("semantic validation and code actions", () => {
    it("warns when an encoding references a column missing from the SQL SELECT list", () => {
      const doc = QUICK_START_DOC.replace("y-axis: total", "y-axis: missing_col");
      expect(validateReportModelSemantics(doc)).toEqual([
        expect.objectContaining({
          severity: "warning",
          message: expect.stringContaining('Field "missing_col" does not match any SQL SELECT output alias'),
          startLineNumber: 20,
        }),
      ]);
    });

    it("ignores documents that are not report models", () => {
      expect(validateReportModelSemantics("foo: bar")).toEqual([]);
      expect(validateReportModelSemantics("not: [valid")).toEqual([]);
    });

    it("offers a quick fix that inserts a missing required property", () => {
      const text = "model:\n  bands:\n    - label: x";
      const marker = {
        message: 'Missing required property "name" in "model.bands[0]"',
        startLineNumber: 3,
        startColumn: 7,
        endLineNumber: 3,
        endColumn: 12,
      };
      const [action] = getReportModelCodeActions(text, [marker], "yaml", "uri-1");
      expect(action).toEqual(
        expect.objectContaining({
          title: 'Insert required property "name: Minimal"',
          kind: "quickfix",
          isPreferred: true,
          diagnostics: [marker],
        }),
      );
      expect(action.edit.edits[0]).toEqual({
        resource: "uri-1",
        edit: {
          // End of "    - label: x" (14 chars) → column 15.
          range: { startLineNumber: 3, startColumn: 15, endLineNumber: 3, endColumn: 15 },
          text: "\n      name: Minimal",
        },
      });
    });

    it("returns no code actions without markers", () => {
      expect(getReportModelCodeActions(QUICK_START_DOC, [], "yaml")).toEqual([]);
      expect(getReportModelCodeActions(QUICK_START_DOC, null, "yaml")).toEqual([]);
    });
  });

  describe("snippets", () => {
    it("returns profile-specific snippets when the document declares a profile", () => {
      const labels = getReportModelSnippets(QUICK_START_DOC, 21, 1, "yaml").map((s) => s.label);
      expect(labels).toEqual(["Minimal Report"]);
    });
  });

  describe("go-to-definition and rename", () => {
    it("jumps from an encoding field to its data.fields declaration", () => {
      const def = getReportModelDefinition(QUICK_START_DOC, 19, 22, "yaml", "uri-1");
      expect(def.range).toEqual(
        expect.objectContaining({ startLineNumber: 9, startColumn: 15, endLineNumber: 9, endColumn: 23 }),
      );
      expect(def.originSelectionRange).toEqual({
        startLineNumber: 19,
        startColumn: 21,
        endLineNumber: 19,
        endColumn: 29,
      });
    });

    it("links the $schema directive to the documentation page", () => {
      const def = getReportModelDefinition(QUICK_START_DOC, 1, 15);
      expect(def.uri).toBe(`${window.location.origin}/#/schema/report-model`);
    });

    it("renames a field alias in data.fields and every encoding that references it", () => {
      expect(prepareReportModelRename(QUICK_START_DOC, 19, 22)).toEqual({
        range: { startLineNumber: 19, startColumn: 21, endLineNumber: 19, endColumn: 29 },
        text: "category",
      });

      const edits = getReportModelRenameEdits(QUICK_START_DOC, 19, 22, "product_category");
      expect(edits.map((e) => [e.edit.range.startLineNumber, e.edit.text])).toEqual([
        [9, "product_category"],
        [19, "product_category"],
      ]);
    });

    it("produces no rename edits for an empty or unchanged name, or a non-field location", () => {
      expect(getReportModelRenameEdits(QUICK_START_DOC, 19, 22, "")).toEqual([]);
      expect(getReportModelRenameEdits(QUICK_START_DOC, 19, 22, "category")).toEqual([]);
      expect(prepareReportModelRename(QUICK_START_DOC, 5, 14)).toBeNull();
    });
  });

  describe("registerReportModelYamlIntelliSense", () => {
    const createMonaco = () => {
      const providerDisposables = [];
      const register = jest.fn(() => {
        const d = { dispose: jest.fn() };
        providerDisposables.push(d);
        return d;
      });
      return {
        providerDisposables,
        languages: {
          registerHoverProvider: register,
          registerCompletionItemProvider: register,
          registerLinkProvider: register,
          registerDocumentFormattingEditProvider: register,
          registerCodeActionProvider: register,
          registerDefinitionProvider: register,
          registerRenameProvider: register,
          CompletionItemKind: { Property: 9, Value: 12, Snippet: 15 },
        },
        MarkerSeverity: { Error: 8, Warning: 4, Info: 2, Hint: 1 },
        editor: { setModelMarkers: jest.fn() },
      };
    };

    const createEditor = (text, languageId = "yaml") => {
      const model = { getValue: () => text, getLanguageId: () => languageId };
      return {
        model,
        getModel: () => model,
        onDidChangeModelContent: jest.fn(() => ({ dispose: jest.fn() })),
      };
    };

    it("returns a no-op handle when editor or monaco is missing", () => {
      const handle = registerReportModelYamlIntelliSense(null, null);
      expect(() => handle.refreshMarkers()).not.toThrow();
      expect(() => handle.dispose()).not.toThrow();
    });

    it("sets schema markers on mount, clears them when inactive, and disposes providers", () => {
      const monaco = createMonaco();
      const editor = createEditor(QUICK_START_DOC.replace("profile: minimal", "profile: bogus"));
      let active = true;

      const handle = registerReportModelYamlIntelliSense(editor, monaco, {
        isReportModelActive: () => active,
        getProfile: () => "minimal",
      });

      expect(monaco.languages.registerHoverProvider).toHaveBeenCalledWith("yaml", expect.any(Object));
      const [, owner, markers] = monaco.editor.setModelMarkers.mock.calls[0];
      expect(owner).toBe("hi-report-model-schema");
      expect(markers.some((m) => /model\.profile/.test(m.message))).toBe(true);

      active = false;
      handle.refreshMarkers();
      expect(monaco.editor.setModelMarkers).toHaveBeenLastCalledWith(
        editor.model,
        "hi-report-model-schema",
        [],
      );

      handle.dispose();
      expect(monaco.providerDisposables.length).toBeGreaterThan(0);
      monaco.providerDisposables.forEach((d) => expect(d.dispose).toHaveBeenCalled());
    });

    it("does not set schema markers for non YAML/JSON models", () => {
      const monaco = createMonaco();
      const editor = createEditor("SELECT 1", "sql");
      const handle = registerReportModelYamlIntelliSense(editor, monaco);
      expect(monaco.editor.setModelMarkers).toHaveBeenCalledWith(editor.model, "hi-report-model-schema", []);
      handle.dispose();
    });
  });

  it("re-exports the IntelliSense API from the report-modal index", () => {
    [
      "REPORT_MODEL_JSON_SCHEMA",
      "registerReportModelYamlIntelliSense",
      "resolveSchemaLinkUrl",
      "getYamlHoverAtPosition",
      "getYamlCompletionsAtPosition",
      "validateYamlWithSchema",
      "formatReportModelDocument",
      "getReportModelSnippets",
      "getReportModelCodeActions",
      "getReportModelDefinition",
      "prepareReportModelRename",
      "getReportModelRenameEdits",
      "validateReportModelSemantics",
    ].forEach((name) => expect(reportModalIndex[name]).toBeDefined());
  });
});

describe("_preserve stays internal and is never surfaced in the editor or docs", () => {
  const PRESERVE_DOC = [
    "model:", // 1
    '  version: "1.0"', // 2
    "  type: report", // 3
    "  profile: minimal", // 4
    "  _preserve: eyJmb28iOiJiYXIifQ==", // 5
    "",
  ].join("\n");

  it("is not offered as a completion under model", () => {
    const labels = getYamlCompletionsAtPosition("model:\n  ", 2, 3).map((s) => s.label);
    expect(labels).toEqual(expect.arrayContaining(["version", "profile"]));
    expect(labels).not.toContain("_preserve");
  });

  it("shows no hover documentation for _preserve", () => {
    const hover = getYamlHoverAtPosition(PRESERVE_DOC, 5, 5);
    expect(JSON.stringify(hover ?? null)).not.toMatch(/_preserve|preservation delta/i);
  });

  it("never reports a diagnostic that mentions _preserve", () => {
    const diagnostics = [
      ...validateYamlWithSchema(PRESERVE_DOC),
      ...validateReportModelSemantics(PRESERVE_DOC, "yaml"),
    ];
    expect(diagnostics.filter((d) => /_preserve/.test(d.message))).toEqual([]);
  });

  it("is absent from the schema and the schema documentation page source", () => {
    // eslint-disable-next-line global-require
    const fs = require("fs");
    // eslint-disable-next-line global-require
    const path = require("path");
    const mdText = fs.readFileSync(path.resolve(process.cwd(), "public/schema/report-model.md"), "utf8");

    expect(JSON.stringify(REPORT_MODEL_JSON_SCHEMA)).not.toContain("_preserve");
    expect(mdText).not.toContain("_preserve");
  });
});
