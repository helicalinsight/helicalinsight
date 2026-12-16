import yaml from "js-yaml";
import {
  CANONICAL_MODEL_ROOT_KEYS,
  GOG_ENCODING_CHANNELS,
  PROFILE_CAPABILITIES,
  REPORT_MODEL_JSON_SCHEMA,
  REPORT_MODEL_SCHEMA_URL,
  REPORT_MODEL_YAML_SCHEMA_DIRECTIVE,
  detectModelFormat,
  extractPreserveFromModel,
  extractYamlSchemaDirective,
  formatModelObject,
  isSqlQueryString,
  mergePreserveIntoModel,
  normalizeUnifiedModelInput,
  parseModelText,
  serializeCompleteModelText,
  slugifyReportId,
  stripPreserveForEditor,
  stripPreserveFromText,
  validateUnifiedReportModel,
} from "../../../components/common/report-modal";
import {
  unifiedHReportModelToV2,
  v2ToUnifiedHReportModel,
} from "../../../components/common/report-modal/adapters/hreport-adapter";
import { getReportAdapter } from "../../../components/common/report-modal/adapters/report-adapter-registry";
import {
  buildReportModelFromReport,
  transformReportModelToSpec,
} from "../../../components/hi-reports/utils/hr-report-model-utils";
import {
  resolveV2TypeToSpec,
  specTypeToV2,
  transformReportModelToSpec,
} from "../../../components/hi-reports/utils/hr-report-model-utils";
import {
  CASE_SENSITIVE_SUB_VIZ_TYPES,
  PRIMARY_ELEMENT_SKIP_TYPES,
  STRUCTURAL_ELEMENT_TYPES,
  TABLE_LIKE_VISUALIZATION_TYPES,
  VISUALIZATION_FAMILIES,
  VISUALIZATION_TYPES,
  VISUALIZATION_TYPE_TO_SPEC,
  decodeBase64,
  decodePreserveDelta,
  encodeBase64,
  encodePreserveDelta,
  getVisualizationFamily,
  isCaseSensitiveSpecType,
  isTableLikeVisualizationType,
  toVisualizationLookupKey,
} from "../../../components/common/report-modal/schema/unified-report-schema";
import {
  decodePreserveDelta as serializerDecodePreserveDelta,
  encodePreserveDelta as serializerEncodePreserveDelta,
} from "../../../components/common/report-modal/schema/report-model-serializer";
import { getIntialReportState } from "../../../redux/reducers/initialStates";

jest.mock("../../../utils/utilities", () => ({
  __esModule: true,
  getFieldDisplayName: (field = {}) =>
    field?.alias || field?.autogen_alias || field?.label || field?.column || "",
}));

jest.mock("../../../components/hi-reports/utils/base", () => ({
  __esModule: true,
  generateReport: jest.fn(),
  openMetadata: jest.fn(),
  fetchReportSqlQuery: jest.fn(async () => ({ error: false, skipped: true, query: "" })),
}));

// ---------------------------------------------------------------------------
// User-provided reference examples (Isomorphic Schema Contract), used verbatim.
// ---------------------------------------------------------------------------
const HCR_CUSTOMER_STATEMENT_YAML = `
model:
  version: "1.0"
  id: customer-statement
  name: Customer Statement
  type: report
  profile: detailed

  data:
    datasource: core_erp_db
    query: customer_statement
    fields:
      - name: customerName
        type: string
      - name: date
        type: date
      - name: description
        type: string
      - name: amount
        type: decimal

  filters:
    - id: customerId
      label: Customer
      type: select
      required: true
    - id: fromDate
      label: From Date
      type: date
    - id: toDate
      label: To Date
      type: date

  layout:
    page:
      size: A4
      orientation: portrait
      unit: mm
      margins:
        top: 20
        bottom: 20
        left: 25
        right: 25

  bands:
    - name: header
      label: Report Header
      height: 45
      elements:
        - id: title-text
          type: text
          value: Customer Statement
          position: { x: 0, y: 0, width: 160, height: 12 }
          style:
            fontSize: 18
            bold: true

        - id: customer-field
          type: field
          field: customerName
          position: { x: 0, y: 16, width: 160, height: 10 }

    - name: detail
      label: Statement Entries
      height: 180
      elements:
        - id: statement-table
          type: table
          position: { x: 0, y: 0, width: 160, height: 180 }
          columns:
            - field: date
              label: Date
              width: 35
            - field: description
              label: Description
              width: 85
            - field: amount
              label: Amount
              width: 40
              format: currency

    - name: footer
      label: Report Footer
      height: 20
      elements:
        - id: thank-you-text
          type: text
          value: Thank you
          position: { x: 0, y: 5, width: 160, height: 10 }
`;

const HREPORT_CUSTOMER_ANALYSIS_YAML = `
model:
  version: "1.0"
  id: customer-analysis
  name: Customer Analysis
  type: report
  profile: minimal

  data:
    query: customer_analysis
    fields:
      - name: customerName
        type: string
      - name: region
        type: string
      - name: revenue
        type: decimal
      - name: orderCount
        type: integer
      - name: orderDate
        type: date

  filters:
    - id: region
      field: region
      type: multi-select
    - id: orderDate
      field: orderDate
      type: date-range

  layout:
    flow: vertical
    gap: 16

  bands:
    - name: header
      label: Report Header
      elements:
        - id: report-title
          type: text
          value: Customer Analysis
          style:
            fontSize: 18
            bold: true

    - name: detail
      label: Analysis Body
      elements:
        - id: revenue-chart
          type: bar
          title: Revenue by Region
          x: region
          y: revenue

        - id: customer-table
          type: table
          columns:
            - field: customerName
              label: Customer
            - field: region
              label: Region
            - field: revenue
              label: Revenue
              format: currency

    - name: footer
      label: Report Footer
      elements:
        - id: generated-note
          type: text
          value: Generated via Hreport
`;

const metadata = {
  name: "HIUSER",
  metadataDir: "/meta",
  metadataName: "travel",
  tables: {
    travel_details: {
      name: "travel_details",
      alias: "travel_details",
      columns: {
        destination: { id: "col-dest", name: "destination", alias: "destination", type: { VARCHAR: "text" } },
        travel_cost: { id: "col-cost", name: "travel_cost", alias: "travel_cost", type: { INTEGER: "numeric" } },
        travel_date: { id: "col-date", name: "travel_date", alias: "travel_date", type: { TIMESTAMP: "dateTime" } },
        created_date: { id: "col-cdate", name: "created_date", alias: "created_date", type: { TIMESTAMP: "dateTime" } },
        created_time: { id: "col-ctime", name: "created_time", alias: "created_time", type: { TIME: "time" } },
        booking_platform: { id: "col-bp", name: "booking_platform", alias: "booking_platform", type: { VARCHAR: "text" } },
      },
    },
  },
};

describe("Common Isomorphic Report Schema", () => {
  describe("validation of the user-provided reference examples", () => {
    it("accepts the HCR customer-statement example (profile: detailed) verbatim", () => {
      const parsed = parseModelText(HCR_CUSTOMER_STATEMENT_YAML);
      const result = validateUnifiedReportModel(parsed);
      expect(result.errors).toEqual([]);
      expect(result.valid).toBe(true);
      expect(result.profile).toBe("detailed");
    });

    it("accepts the HReport customer-analysis example (profile: minimal) verbatim", () => {
      const parsed = parseModelText(HREPORT_CUSTOMER_ANALYSIS_YAML);
      const result = validateUnifiedReportModel(parsed);
      expect(result.errors).toEqual([]);
      expect(result.valid).toBe(true);
      expect(result.profile).toBe("minimal");
    });

    it("keeps data.columns and data.rows out of the common data contract", () => {
      const hcr = parseModelText(HCR_CUSTOMER_STATEMENT_YAML);
      const hr = parseModelText(HREPORT_CUSTOMER_ANALYSIS_YAML);

      expect(hcr.model.data.columns).toBeUndefined();
      expect(hcr.model.data.rows).toBeUndefined();
      expect(hcr.model.data.datasource).toBe("core_erp_db");
      expect(hcr.model.data.query).toBe("customer_statement");
      expect(hcr.model.bands[1].elements[0].columns).toHaveLength(3);

      expect(hr.model.data.columns).toBeUndefined();
      expect(hr.model.data.rows).toBeUndefined();
      expect(hr.model.data.query).toBe("customer_analysis");
      expect(hr.model.bands[1].elements[1].columns).toHaveLength(3);

      // HReport never generates SQL on the frontend; data.query reflects backend activeReport.sqlString only
      const exportedNoSql = v2ToUnifiedHReportModel({
        report: { name: "MQL Report" },
        columns: ["region"],
        rows: [{ field: "revenue", aggregation: "sum" }],
        visualization: { type: "bar" },
      });
      expect(exportedNoSql.model.data.columns).toBeUndefined();
      expect(exportedNoSql.model.data.rows).toBeUndefined();
      expect(exportedNoSql.model.data.mql).toBeUndefined();
      expect(exportedNoSql.model.data.mode).toBeUndefined();
      expect(exportedNoSql.model.data.limit).toBeUndefined();
      expect(exportedNoSql.model.data.options).toBeUndefined();
      expect(exportedNoSql.model.data.query).toBeUndefined();

      const exportedHr = v2ToUnifiedHReportModel(
        {
          report: { name: "MQL Report" },
          columns: ["region"],
          rows: [{ field: "revenue", aggregation: "sum" }],
          visualization: { type: "bar" },
        },
        {
          sqlString: "SELECT region, SUM(revenue) FROM sales GROUP BY region",
        },
      );
      expect(exportedHr.model.data.query).toBe(
        "SELECT region, SUM(revenue) FROM sales GROUP BY region",
      );
      expect(isSqlQueryString(exportedHr.model.data.query)).toBe(true);
      expect(exportedHr.model.theme).toBeUndefined();
      expect(exportedHr.model.export).toBeUndefined();
      expect(exportedHr.model.data.mode).toBeUndefined();
      expect(exportedHr.model.bands[0].name).toBe("Minimal");
      expect(exportedHr.model.bands[0].elements[0]).toEqual({
        id: "primary-viz",
        type: "bar",
        encodings: {
          "x-axis": "region",
          "y-axis": "revenue",
        },
      });
      const exportedYaml = formatModelObject(exportedHr, "yaml");
      expect(exportedYaml).toContain("name: Minimal");
      expect(exportedYaml).toContain("x-axis: region");
      expect(exportedYaml).toContain("y-axis: revenue");
      expect(exportedYaml).not.toContain("'y':");
      expect(validateUnifiedReportModel(exportedHr).valid).toBe(true);
      expect(validateUnifiedReportModel(exportedHr).warnings).toEqual([]);
      expect(GOG_ENCODING_CHANNELS).toEqual(expect.arrayContaining(["x-axis", "y-axis", "color"]));
      expect(CANONICAL_MODEL_ROOT_KEYS).toEqual(expect.arrayContaining(["theme", "dependency", "export"]));
      // `_preserve` is internal-only and must not be advertised as a public model key.
      expect(CANONICAL_MODEL_ROOT_KEYS).not.toContain("_preserve");
      expect(PROFILE_CAPABILITIES.minimal.sections).toEqual(expect.arrayContaining(["theme", "dependency", "export"]));
      expect(PROFILE_CAPABILITIES.detailed.sections).toEqual(["data", "filters", "layout", "bands"]);
      expect(PROFILE_CAPABILITIES.detailed.sections).not.toEqual(
        expect.arrayContaining(["identity", "theme", "dependency", "groups"]),
      );
    });

    it("accepts detailed data arrays and every HCR band", () => {
      const result = validateUnifiedReportModel({
        model: {
          version: "1.0",
          type: "report",
          profile: "detailed",
          data: [
            {
              id: 1,
              name: "Query1",
              query: "select * from travel_details",
              fields: [{ name: "travel_id", type: "Integer" }],
            },
          ],
          filters: [],
          layout: {},
          bands: [
            "title",
            "pageHeader",
            "columnHeader",
            "detail",
            "columnFooter",
            "summary",
            "lastPageFooter",
            "noData",
            "pageFooter",
            "floating",
            "group_1_header",
            "group_1_footer",
          ].map((name) => ({
            name,
            elements: [{ id: `${name}-text`, type: "text", value: name }],
          })),
        },
      });

      expect(result.errors).toEqual([]);
      expect(result.warnings).toEqual([]);
      expect(result.valid).toBe(true);
      expect(PROFILE_CAPABILITIES.detailed.allowedBands).toEqual(
        expect.arrayContaining([
          "title",
          "pageHeader",
          "columnHeader",
          "detail",
          "columnFooter",
          "summary",
          "lastPageFooter",
          "noData",
          "pageFooter",
          "floating",
        ]),
      );
      expect(PROFILE_CAPABILITIES.detailed.sections).toEqual(expect.arrayContaining(["theme", "dependency", "export"]));
    });

    it("validates omitted, null, empty, string, object, and array forms of theme and export cleanly", () => {
      const yamlBlankPlaceholders = `
model:
  version: "1.0"
  type: report
  profile: minimal
  theme:
  export:
  data:
    query: SELECT destination FROM travel_details
`;
      const parsed = parseModelText(yamlBlankPlaceholders);
      expect(parsed.model.theme).toBeNull();
      expect(parsed.model.export).toBeNull();
      expect(validateUnifiedReportModel(parsed).valid).toBe(true);

      // Empty/null theme or export values are hidden from newly generated HReport models, while valid ones remain
      const withNullOrEmpty = v2ToUnifiedHReportModel(
        {
          report: { name: "Empty Theme Export" },
          columns: ["destination"],
          visualization: { type: "table" },
          theme: "",
          export: {},
        },
        { sqlString: "SELECT destination FROM travel_details" },
      );
      expect(Object.prototype.hasOwnProperty.call(withNullOrEmpty.model, "theme")).toBe(false);
      expect(Object.prototype.hasOwnProperty.call(withNullOrEmpty.model, "export")).toBe(false);

      const withValidThemeExport = v2ToUnifiedHReportModel(
        {
          report: { name: "Valid Theme Export" },
          columns: ["destination"],
          visualization: { type: "table" },
          theme: "corporate-light",
          export: { format: "pdf" },
        },
        { sqlString: "SELECT destination FROM travel_details" },
      );
      expect(withValidThemeExport.model.theme).toBe("corporate-light");
      expect(withValidThemeExport.model.export).toEqual({ format: "pdf" });

      const withObjects = validateUnifiedReportModel({
        model: {
          version: "1.0",
          theme: { primaryColor: "#1677ff" },
          export: { format: "xlsx", includeFilters: true },
        },
      });
      expect(withObjects.valid).toBe(true);
      expect(withObjects.warnings).toEqual([]);

      const withInvalidTheme = validateUnifiedReportModel({
        model: { version: "1.0", theme: 123, export: true },
      });
      expect(withInvalidTheme.valid).toBe(false);
      expect(withInvalidTheme.errors.join(" ")).toMatch(/model\.theme/);
      expect(withInvalidTheme.errors.join(" ")).toMatch(/model\.export/);
    });

    it("parses both examples identically from YAML and JSON", () => {
      [HCR_CUSTOMER_STATEMENT_YAML, HREPORT_CUSTOMER_ANALYSIS_YAML].forEach((text) => {
        const fromYaml = parseModelText(text);
        const asJson = formatModelObject(fromYaml, "json");
        expect(detectModelFormat(asJson)).toBe("json");
        const fromJson = parseModelText(asJson);
        expect(fromJson).toEqual(fromYaml);
        const backToYaml = formatModelObject(fromJson, "yaml");
        expect(yaml.load(backToYaml)).toEqual({
          $schema: REPORT_MODEL_SCHEMA_URL,
          ...fromYaml,
        });
      });
    });
  });

  describe("validation errors", () => {
    it("rejects invalid profile, type, band names, field elements and groupRef", () => {
      const result = validateUnifiedReportModel({
        model: {
          type: "spreadsheet",
          profile: "fancy",
          groups: [{ id: "g1" }],
          layout: { page: { orientation: "sideways" } },
          bands: [
            { name: "nonsense", elements: [] },
            { name: "groupHeader", groupRef: "missing", elements: [{ type: "field" }] },
          ],
        },
      });
      expect(result.valid).toBe(false);
      expect(result.errors.join(" ")).toMatch(/model\.type/);
      expect(result.errors.join(" ")).toMatch(/model\.profile/);
      expect(result.errors.join(" ")).toMatch(/orientation/);
      expect(result.errors.join(" ")).toMatch(/not a recognized band/);
      expect(result.errors.join(" ")).toMatch(/groupRef/);
      expect(result.errors.join(" ")).toMatch(/field is required/);
    });

    it("rejects empty and non-object input", () => {
      expect(validateUnifiedReportModel(null).valid).toBe(false);
      expect(validateUnifiedReportModel({ model: {} }).valid).toBe(false);
      expect(() => parseModelText("")).toThrow();
      expect(() => parseModelText("- just\n- a list")).toThrow();
    });

    it("rejects changing type or profile when allowedTypes and allowedProfiles are locked for HReport", async () => {
      const restrictedResult = validateUnifiedReportModel(
        {
          model: {
            version: "1.0",
            type: "dashboard",
            profile: "detailed",
            bands: [],
          },
        },
        {
          defaultProfile: "minimal",
          allowedTypes: ["report"],
          allowedProfiles: ["minimal"],
        },
      );
      expect(restrictedResult.valid).toBe(false);
      expect(restrictedResult.errors.join(" ")).toMatch(/model\.type "dashboard" cannot be changed/);
      expect(restrictedResult.errors.join(" ")).toMatch(/model\.profile "detailed" cannot be changed/);

      const dispatchMock = jest.fn();
      const adapter = getReportAdapter("hreport");
      const applyOutcome = await adapter.applyUnifiedModel({
        rawText: "model:\n  version: '1.0'\n  type: dashboard\n  profile: detailed\n",
        parsedModel: {
          model: {
            version: "1.0",
            type: "dashboard",
            profile: "detailed",
          },
        },
        activeFormat: "yaml",
        activeReport: { id: "hr-locked-1", metadata: { tables: {} } },
        adapterContext: { reportId: "hr-locked-1" },
        dispatch: dispatchMock,
        t: (k) => k,
        notifyFrontend: jest.fn(),
      });
      expect(applyOutcome.handled).toBe(false);
      expect(applyOutcome.validationError).toMatch(/cannot be changed/);
      expect(dispatchMock).not.toHaveBeenCalled();
    });

    it("accepts type/profile values that match the locked allowedTypes/allowedProfiles", () => {
      const result = validateUnifiedReportModel(
        { model: { version: "1.0", type: "report", profile: "minimal", bands: [] } },
        { defaultProfile: "minimal", allowedTypes: ["report"], allowedProfiles: ["minimal"] },
      );
      expect(result.errors.join(" ")).not.toMatch(/model\.(type|profile)/);
    });

    it("reports unsupported type/profile as invalid (not locked) and ignores empty allowed lists", () => {
      const invalid = validateUnifiedReportModel(
        { model: { version: "1.0", type: "chart", profile: "compact", bands: [] } },
        { allowedTypes: ["report"], allowedProfiles: ["minimal"] },
      );
      expect(invalid.errors).toEqual(
        expect.arrayContaining([
          'model.type "chart" is invalid. Expected one of: report, dashboard.',
          'model.profile "compact" is invalid. Expected one of: minimal, detailed, dashboard.',
        ]),
      );
      expect(invalid.errors.join(" ")).not.toMatch(/cannot be changed/);

      const unlocked = validateUnifiedReportModel(
        { model: { version: "1.0", type: "report", profile: "detailed", bands: [] } },
        { allowedTypes: [], allowedProfiles: [] },
      );
      expect(unlocked.errors.join(" ")).not.toMatch(/cannot be changed|is invalid/);
    });
  });

  describe("normalization", () => {
    it("classifies canonical, unwrapped, legacy HReport v2 and Instant BI inputs", () => {
      expect(normalizeUnifiedModelInput({ model: { bands: [] } }).format).toBe("unified");
      expect(normalizeUnifiedModelInput({ version: "1.0", profile: "minimal", bands: [] }).format).toBe("unified");
      expect(normalizeUnifiedModelInput({ columns: ["destination"], visualization: { type: "bar" } }).format).toBe("hreport-v2");
      expect(normalizeUnifiedModelInput({ viz_model: {}, data_model: {} }).format).toBe("instant-bi");
    });

    it("fills defaults without overwriting user keys or injecting data.mode, and maps shorthand filter value", () => {
      const out = normalizeUnifiedModelInput({
        model: {
          data: { sql: "SELECT 1" },
          filters: [{ id: "a", value: "x" }],
        },
      });
      expect(out.model.model).toMatchObject({ version: "1.0", type: "report", profile: "minimal" });
      expect(out.model.model.data.mode).toBeUndefined();
      expect(out.model.model.data.sql).toBe("SELECT 1");
      expect(out.model.model.filters[0]).toEqual({ id: "a", values: ["x"] });

      // Legacy explicit data.mode still preserved if provided
      const legacyMode = normalizeUnifiedModelInput({
        model: {
          data: { mode: "mql", query: "SELECT 1" },
        },
      });
      expect(legacyMode.model.model.data.mode).toBe("mql");
    });
  });

  describe("HReport adapter (profile: minimal)", () => {
    it("refreshes the editor to the canonical model when YAML omits model.type/profile", async () => {
      const hreportAdapter = getReportAdapter("hreport");
      const baseReport = {
        id: "r-identity-refresh",
        active: true,
        reportInfo: { reportName: "Identity Refresh" },
        metadata,
        selectedType: "Table",
        marksList: [{ value: "_all_", id: "m-all", subVizType: "table" }],
        fields: [
          {
            id: "f-dest",
            addedAs: "column",
            alias: "destination",
            column: "travel_details.destination",
            columnID: "col-dest",
          },
        ],
        filters: [],
        properties: {},
        sqlString: "SELECT destination FROM travel_details",
      };
      const applyWith = async (rawText) => {
        const parsedModel = parseModelText(rawText);
        return hreportAdapter.applyUnifiedModel({
          rawText,
          parsedModel,
          activeFormat: "yaml",
          activeReport: baseReport,
          adapterContext: { user: {} },
          dispatch: jest.fn(),
          t: (k) => k,
          notifyFrontend: jest.fn(),
        });
      };

      const canonicalText = hreportAdapter.toUnifiedModel(baseReport, {}, "yaml");
      const withIdentity = await applyWith(canonicalText);
      expect(withIdentity.handled).toBe(true);
      expect(withIdentity.nextModelText).toBe(canonicalText);

      const withoutIdentityObj = parseModelText(canonicalText);
      delete withoutIdentityObj.model.type;
      delete withoutIdentityObj.model.profile;
      const withoutIdentityText = formatModelObject(withoutIdentityObj, "yaml");
      expect(withoutIdentityText).not.toMatch(/^\s*(type: report|profile: minimal)$/m);

      const outcome = await applyWith(withoutIdentityText);
      expect(outcome.handled).toBe(true);
      expect(outcome.nextModelText).toBe(outcome.canonicalModelText);
      expect(outcome.nextModelText).not.toBe(withoutIdentityText);
      expect(outcome.nextModelText).toMatch(/^ {2}type: report$/m);
      expect(outcome.nextModelText).toMatch(/^ {2}profile: minimal$/m);
    });

    it("is registered in the shared adapter registry", () => {
      const adapter = getReportAdapter("hreport");
      expect(adapter).toBeTruthy();
      expect(adapter.defaultProfile).toBe("minimal");
    });

    it("round-trips a rich HReport v2 model losslessly (v2 -> canonical -> YAML -> JSON -> YAML -> v2)", () => {
      const v2 = {
        report: { name: "Travel Spend" },
        data: {
          source: "travel.metadata",
          location: "/meta",
          limit: 250,
          options: { prependTableNameToAlias: true },
        },
        columns: [
          "destination",
          { field: "travel_date", as: "Travel Year", function: "YEAR(travel_date)", hidden: true, includeInResult: true },
        ],
        rows: [
          { field: "travel_cost", as: "Total Cost", aggregation: "sum", continuous: true },
          { name: "Net Cost", expression: "travel_cost - 10", dataType: "numeric", aggregation: "sum" },
        ],
        measures: { enabled: true, items: [{ field: "travel_cost", as: "Avg Cost", aggregation: "avg" }] },
        filters: [
          { field: "destination", operator: "in", values: ["Paris"], cascade: [{ filter: "x", operator: "AND" }] },
          { field: "travel_date", operator: "between", relative: true, datePart: "year", values: ["LAST_YEAR"] },
        ],
        filterExpression: ["(destination AND travel_date)"],
        visualization: {
          type: "gridBar",
          subType: "stacked",
          dualAxis: true,
          title: { value: "Spend", fontSize: 20, show: true },
          subtitle: "FY",
          encodings: { color: "destination", tooltip: ["destination", "Total Cost"] },
          series: [{ field: "Total Cost", type: "bar", color: "#123456" }],
          colors: { theme: { paletteName: "Custom" }, conditional: { field: "Total Cost", dataColors: [["formatColorField", "Total Cost"]] } },
          axes: { activeField: "Total Cost" },
          labels: { show: true },
          legend: { position: "bottom" },
          formatting: { activeField: "Total Cost", formatFields: [{ field: "Total Cost", values: { prefix: "$" } }] },
          referenceLines: [{ field: "Total Cost", value: 100 }],
          options: { bar: { barType: "grouped" }, table: { pagination: true } },
          customChart: { code: "// js" },
        },
        advanced: {
          styles: ".a{color:red}",
          scripts: { preExecution: "// pre", postFetch: "// post" },
          drill: { drillDown: true, drillDownList: ["destination"] },
          ui: { tableRecordsPerPage: 25 },
        },
        _preserve: "eyJ1bmtub3duVG9wTGV2ZWwiOnsiZW5naW5lS2V5Ijp7Im5lc3RlZCI6dHJ1ZX19fQ==",
      };

      const unified = v2ToUnifiedHReportModel(v2, {
        sqlString: "SELECT destination, YEAR(travel_date) AS \"Travel Year\", SUM(travel_cost) AS \"Total Cost\" FROM travel_details GROUP BY destination, travel_date LIMIT 250",
      });
      expect(unified.model).toMatchObject({ version: "1.0", type: "report", profile: "minimal" });
      expect(unified.model.id).toBeUndefined();
      expect(unified.model.dependency).toEqual({ source: "travel.metadata", location: "/meta" });
      expect(unified.model.layout).toBeUndefined();
      expect(unified.model.data.source).toBeUndefined();
      expect(unified.model.data.mql).toBeUndefined();
      expect(unified.model.data.mode).toBeUndefined();
      expect(unified.model.data.limit).toBeUndefined();
      expect(unified.model.data.options).toBeUndefined();
      expect(unified.model.theme).toBeUndefined();
      expect(unified.model.export).toBeUndefined();
      expect(unified.model.data.query).toContain("SELECT destination");
      expect(unified.model.data.fields.length).toBeGreaterThanOrEqual(4);
      expect(unified.model._preserve).toBeTruthy();
      expect(unified.model.advance).toEqual(v2.advanced);
      expect(unified.model.advanced).toBeUndefined();
      expect(validateUnifiedReportModel(unified).valid).toBe(true);

      const yamlText = formatModelObject(unified, "yaml");
      const jsonText = formatModelObject(parseModelText(yamlText), "json");
      const yamlAgain = formatModelObject(parseModelText(jsonText), "yaml");
      expect(yamlAgain).toBe(yamlText);

      const back = unifiedHReportModelToV2(parseModelText(yamlAgain));
      expect(back).toEqual(v2);
    });

    it("passes legacy unwrapped HReport v2 and Instant BI models through unchanged", () => {
      const legacyV2 = { columns: ["destination"], visualization: { type: "bar" } };
      expect(unifiedHReportModelToV2(legacyV2)).toBe(legacyV2);
      const instantBi = { viz_model: { chart: { viz: "bar" } }, data_model: { columns: [] } };
      expect(unifiedHReportModelToV2(instantBi)).toBe(instantBi);
    });

    it("produces the same Report Spec from the canonical model and the equivalent legacy v2 model", () => {
      const report = {
        id: "r1",
        metadata,
        selectedType: "Antcharts",
        marksList: [{ value: "_all_", id: "m-all", subVizType: "bar" }],
        fields: [
          { id: "f1", addedAs: "column", alias: "destination", column: "travel_details.destination", columnID: "col-dest", groupBy: ["db.generic.groupBy.group"] },
          { id: "f2", addedAs: "row", alias: "Total Cost", column: "travel_details.travel_cost", columnID: "col-cost", aggregate: ["db.generic.aggregate.sum"] },
        ],
        filters: [],
        options: { sample: "sample", limitBy: 1000 },
        scripts: [],
        properties: { title: { show: true, value: "Spend" } },
      };
      const legacyV2 = buildReportModelFromReport(report);
      const canonical = v2ToUnifiedHReportModel(legacyV2, report);
      const fromCanonical = transformReportModelToSpec(unifiedHReportModelToV2(canonical), report, {});
      const fromLegacy = transformReportModelToSpec(legacyV2, report, {});
      const strip = (spec) => ({
        selectedType: spec.selectedType,
        marks: spec.marksList.map(({ id, ...rest }) => rest),
        fields: spec.fields.map(({ id, ...rest }) => rest),
        title: spec.properties.title,
      });
      expect(strip(fromCanonical)).toEqual(strip(fromLegacy));
    });

    it("converts the hand-authored customer-analysis model into HReport shelves, filters and title", () => {
      const v2 = unifiedHReportModelToV2(parseModelText(HREPORT_CUSTOMER_ANALYSIS_YAML));
      expect(v2.report).toEqual({ name: "Customer Analysis" });
      expect(v2.columns).toEqual(["region"]);
      expect(v2.rows).toEqual(["revenue"]);
      expect(v2.visualization.type).toBe("bar");
      expect(v2.visualization.title).toBe("Revenue by Region");
      expect(v2.filters[0]).toMatchObject({ field: "region", operator: "in" });
      expect(v2.filters[1]).toMatchObject({ field: "orderDate", operator: "between" });
    });

    it("returns an empty model for an empty report", () => {
      expect(v2ToUnifiedHReportModel({}, {})).toEqual({});
      expect(formatModelObject({}, "yaml")).toBe("");
    });

    it("preserves theme, dependency, export, dynamic mql, hidden layout, and _/__ backend keys across full Spec round-trips", () => {
      const yamlInput = `
model:
  version: "1.0"
  type: report
  profile: minimal
  theme:
    name: corporate-dark
    palette: ["#1f77b4", "#ff7f0e"]
  dependency:
    source: Metadata_1.metadata
    location: "0007"
  data:
    mode: mql
    mql:
      customClause: true
      columns:
        - destination
      rows:
        - field: travel_cost
          as: sum_cost
          aggregation: sum
  filters:
    - field: destination
      operator: in
      values:
        - Paris
      groupBy: true
  layout:
    flow: vertical
    gap: 24
  bands:
    - name: detail
      label: Analysis Body
      elements:
        - id: primary-viz
          type: gridBar
          x: destination
          y: sum_cost
  export:
    format: xlsx
    includeFilters: true
  _backendVersion: 42
  __trace:
    engine: helical
  _preserve: eyJmaWx0ZXJNZXRhIjp7IjAiOnsiZXh0cmEiOnsibG9hZGluZyI6ZmFsc2V9fX19
`;
      const parsed = parseModelText(yamlInput);
      expect(validateUnifiedReportModel(parsed).valid).toBe(true);

      const v2 = unifiedHReportModelToV2(parsed);
      expect(v2.data).toEqual({ source: "Metadata_1.metadata", location: "0007" });

      const reportStub = {
        id: "r-full",
        metadata: { ...metadata, metadataDir: "0007", metadataName: "Metadata_1" },
      };
      const spec = transformReportModelToSpec(v2, reportStub, {});
      const rebuiltV2 = buildReportModelFromReport(spec, v2);
      const reExported = v2ToUnifiedHReportModel(rebuiltV2, {
        ...spec,
        sqlString: "SELECT destination, SUM(travel_cost) AS sum_cost FROM travel_details GROUP BY destination",
      });

      expect(reExported.model.theme).toEqual({ name: "corporate-dark", palette: ["#1f77b4", "#ff7f0e"] });
      expect(reExported.model.dependency).toEqual({ source: "Metadata_1.metadata", location: "0007" });
      expect(reExported.model.data.mode).toBeUndefined();
      expect(reExported.model.data.limit).toBeUndefined();
      expect(reExported.model.data.options).toBeUndefined();
      expect(reExported.model.data.query).toContain("SUM(travel_cost) AS sum_cost");
      expect(reExported.model.export).toEqual({ format: "xlsx", includeFilters: true });
      expect(reExported.model._backendVersion).toBe(42);
      expect(reExported.model.__trace).toEqual({ engine: "helical" });
      // Layout is hidden from the visible UI output even though it was preserved internally
      expect(reExported.model.layout).toBeUndefined();
      // Original _preserve engine payload survives round-trip
      expect(reExported.model._preserve).toBeTruthy();

      // Re-hydrating reExported still retains hidden layout inside _preserve.__modelExtras
      const v2Second = unifiedHReportModelToV2(reExported);
      const restored = unifiedHReportModelToV2(reExported);
      expect(restored.data).toEqual({ source: "Metadata_1.metadata", location: "0007" });
      expect(v2Second.columns).toEqual(["destination"]);
    });

    it("dynamically validates canonical Final Case 1 YAML and JSON equivalence against all schema rules", () => {
      const case1Report = {
        id: "case-1",
        reportInfo: { reportName: "Case 1" },
        metadata: {
          metadataName: "Metadata_1",
          metadataDir: "0007",
          tables: {
            travel_details: [
              { columnName: "destination", dataType: "varchar" },
              { columnName: "mode_of_payment", dataType: "varchar" },
              { columnName: "travel_type", dataType: "varchar" },
              { columnName: "travel_cost", dataType: "numeric" },
            ],
          },
        },
        selectedType: "GridChart",
        marksList: [
          {
            value: "_all_",
            subVizType: "bar",
            color: { fields: [{ id: "f-type" }] },
            tooltip: {
              fields: [
                { id: "f-dest" },
                { id: "f-cost" },
                { id: "f-type" },
                { id: "f-pay" },
              ],
            },
          },
        ],
        fields: [
          { id: "f-dest", addedAs: "column", alias: "destination", column: "travel_details.destination", columnID: "c1" },
          { id: "f-cost", addedAs: "row", alias: "sum_travel_cost", column: "travel_details.travel_cost", columnID: "c3", aggregate: ["db.generic.aggregate.sum"] },
          { id: "f-type", addedAs: "color", alias: "travel_type", column: "travel_details.travel_type", columnID: "c4" },
          { id: "f-pay", addedAs: "column", alias: "mode_of_payment", column: "travel_details.mode_of_payment", columnID: "c2" },
        ],
        filters: [
          {
            uid: "flt-1",
            alias: "travel_type",
            column: "travel_details.travel_type",
            columnID: "c4",
            dataType: "text",
            condition: "EQUALS",
            values: ["Domestic"],
          },
        ],
        options: { sample: "sample", limitBy: 12, prependTableNameToAlias: true },
        properties: {
          title: { show: false },
          colors: { conditional: { field: "travel_details.travel_type" }, theme: { paletteName: "Default" } },
          legend: { show: true },
          formatting: { number: { prefix: "$" } },
          grid: { row: { show: true } },
        },
        styles: ".custom-grid { opacity: 1; }",
        scripts: { preExecution: "// pre" },
        drill: { drillDown: false },
        tableRecordsPerPage: 25,
        sqlString: [
          "SELECT",
          '  ("HIUSER"."travel_details"."destination") AS "destination",',
          '  SUM("HIUSER"."travel_details"."travel_cost") AS "sum_travel_cost",',
          '  "HIUSER"."travel_details"."travel_type" AS "travel_type",',
          '  "HIUSER"."travel_details"."mode_of_payment" AS "travel_details_mode_of_payment"',
          'FROM "HIUSER"."travel_details"',
          'WHERE ("HIUSER"."travel_details"."travel_type" = \'Domestic\')',
        ].join("\n"),
        sqlMetadata: [
          { name: "destination", type: "string" },
          { name: "sum_travel_cost", type: "decimal" },
          { name: "travel_type", type: "string" },
          { name: "travel_details_mode_of_payment", type: "string" },
        ],
      };

      const v2 = buildReportModelFromReport(case1Report);
      const unified = v2ToUnifiedHReportModel(v2, case1Report);
      const yamlOut = formatModelObject(unified, "yaml");
      const jsonOut = formatModelObject(unified, "json");

      const parsedYaml = parseModelText(yamlOut);
      const parsedJson = parseModelText(jsonOut);
      expect(parsedYaml.$schema).toBe(REPORT_MODEL_SCHEMA_URL);
      expect(parsedJson.model).toEqual(parsedYaml.model);

      // Final schema assertions
      expect(parsedYaml.model).toMatchObject({
        version: "1.0",
        name: "Case 1",
        type: "report",
        profile: "minimal",
        dependency: { source: "Metadata_1.metadata", location: "0007" },
      });
      expect(Object.prototype.hasOwnProperty.call(parsedYaml.model, "id")).toBe(false);
      expect(Object.prototype.hasOwnProperty.call(parsedYaml.model, "theme")).toBe(false);
      expect(Object.prototype.hasOwnProperty.call(parsedYaml.model, "export")).toBe(false);
      expect(parsedYaml.model.data.mode).toBeUndefined();
      expect(parsedYaml.model.data.limit).toBeUndefined();
      expect(parsedYaml.model.data.options).toBeUndefined();
      expect(parsedYaml.model.data.query).toContain("SUM(\"HIUSER\".\"travel_details\".\"travel_cost\")");
      expect(parsedYaml.model.data.fields).toEqual([
        { name: "destination", type: "string" },
        { name: "sum_travel_cost", type: "decimal" },
        { name: "travel_type", type: "string" },
        { name: "travel_details_mode_of_payment", type: "string" },
      ]);
      expect(parsedYaml.model.filters).toEqual([
        { field: "travel_details.travel_type", operator: "equals", values: ["Domestic"] },
      ]);
      expect(parsedYaml.model.bands[0].name).toBe("Minimal");
      expect(parsedYaml.model.bands[0].elements[0].encodings).toMatchObject({
        "x-axis": ["destination", "travel_details_mode_of_payment"],
        "y-axis": "sum_travel_cost",
        color: "travel_type",
      });
      expect(parsedYaml.model.advance).toBeTruthy();
      expect(parsedYaml.model.advanced).toBeUndefined();
      expect(parsedYaml.model._preserve).toBeTruthy();
      expect(validateUnifiedReportModel(parsedYaml).valid).toBe(true);

      // Hidden execution limit & options round-trip losslessly back to v2 without showing in model.data
      const roundTrippedV2 = unifiedHReportModelToV2(parsedYaml);
      expect(roundTrippedV2.data.limit).toBe(12);
      expect(roundTrippedV2.data.options).toEqual({
        prependTableNameToAlias: true,
      });
    });

    it("serializes and parses exact SQL Viewer multiline SQL with tabs and trailing spaces losslessly in YAML and JSON", () => {
      const exactBackendSqls = [
        'select \n\t(\'City\'||"HIUSER"."travel_details"."destination") as "destination",\n \tsum("HIUSER"."travel_details"."travel_cost") as "sum_travel_cost",\n \t"HIUSER"."travel_details"."travel_type" as "travel_type",\n \t"HIUSER"."travel_details"."mode_of_payment" as "travel_details_mode_of_payment"\nfrom\n\t"HIUSER"."travel_details" \nwhere\n\t( "HIUSER"."travel_details"."travel_type" = \'Domestic\' ) \ngroup by\n\t(\'City\'||"HIUSER"."travel_details"."destination"), "HIUSER"."travel_details"."travel_type", "HIUSER"."travel_details"."mode_of_payment" \n order by "sum_travel_cost" asc FETCH FIRST 12 ROWS ONLY',
        ' select\n\t"a" as "a"\nfrom "t"',
        '\tselect\n\t"a" as "a"\nfrom "t"',
        'select\n\t"a"\nfrom "t"\n',
        'select\n\t"a"\nfrom "t"\n\n',
        'select\r\n\t"a"\r\nfrom "t"',
      ];

      const lfYamlOutputs = [];
      exactBackendSqls.forEach((rawSql, idx) => {
        const modelObj = {
          model: {
            version: "1.0",
            id: `sql-eq-${idx}`,
            name: `SQL Eq ${idx}`,
            type: "report",
            profile: "minimal",
            dependency: { source: "Metadata_1.metadata", location: "0007" },
            data: {
              query: rawSql,
              fields: [{ name: "destination", type: "string" }],
            },
            bands: [
              {
                name: "Minimal",
                label: "Analysis Body",
                elements: [{ id: "primary-viz", type: "table" }],
              },
            ],
          },
        };

        const yamlText = formatModelObject(modelObj, "yaml");
        const jsonText = formatModelObject(modelObj, "json");

        if (!rawSql.includes("\r")) {
          lfYamlOutputs.push(yamlText);
        }

        const parsedFromYaml = parseModelText(yamlText);
        const parsedFromJson = parseModelText(jsonText);
        expect(parsedFromYaml.model.data.query).toBe(rawSql);
        expect(parsedFromJson.model.data.query).toBe(rawSql);
        expect(parsedFromYaml.$schema).toBe(REPORT_MODEL_SCHEMA_URL);
        expect(parsedFromYaml.model).toEqual(parsedFromJson.model);
      });

      // Tab-indented LF SQL renders as clean multiline literal block scalar, not single-line \"...\"
      expect(lfYamlOutputs).toHaveLength(exactBackendSqls.length - 1);
      lfYamlOutputs.forEach((yamlText) => {
        expect(yamlText).toMatch(/query:\s*\|[2+-]?/);
        expect(yamlText).not.toContain('query: "');
      });
    });

    it("supports adding/removing fields, Table field edits, and produces the same effective HReport state as Report Spec on unchanged and edited configs", async () => {
      const hreportAdapter = getReportAdapter("hreport");
      const baseReport = {
        id: "r-spec-parity",
        active: true,
        reportInfo: { reportName: "Parity Report" },
        metadata,
        selectedType: "GridChart",
        marksList: [{ value: "_all_", id: "m-all", subVizType: "bar" }],
        fields: [
          {
            id: "f-cdate",
            addedAs: "column",
            alias: "created_date",
            column: "travel_details.created_date",
            columnID: "col-cdate",
            groupBy: ["db.generic.groupBy.group"],
          },
          {
            id: "f-dest",
            addedAs: "column",
            alias: "destination",
            column: "travel_details.destination",
            columnID: "col-dest",
            groupBy: ["db.generic.groupBy.group"],
          },
          {
            id: "f-cost",
            addedAs: "row",
            alias: "sum_travel_cost",
            column: "travel_details.travel_cost",
            columnID: "col-cost",
            aggregate: ["db.generic.aggregate.sum"],
            orderBy: ["DESC"],
          },
        ],
        filters: [
          {
            uid: "flt-1",
            alias: "created_date",
            column: "travel_details.created_date",
            columnID: "col-cdate",
            dataType: "dateTime",
            condition: "EQUALS",
            values: ["2025-01-01"],
          },
        ],
        styles: ".keep-style { color: green; }",
        options: { sample: "sample", limitBy: 100 },
        scripts: [],
        properties: { legend: { show: true } },
        sqlString: "SELECT created_date, destination, SUM(travel_cost) AS sum_travel_cost FROM travel_details GROUP BY created_date, destination",
      };

      const dispatchSpec = jest.fn();
      const dispatchModel = jest.fn();
      const tMock = (k) => k;
      const notifyMock = jest.fn();

      // A. Unchanged config: Report Spec vs Report Modal produce matching effective HReport state
      const rawSpecUnchanged = JSON.parse(hreportAdapter.toRawSpec(baseReport));
      const rawModelText = hreportAdapter.toUnifiedModel(baseReport, {}, "yaml");

      await hreportAdapter.applyRawSpec({
        rawText: JSON.stringify(rawSpecUnchanged, null, 2),
        activeReport: baseReport,
        adapterContext: { user: {} },
        dispatch: dispatchSpec,
        t: tMock,
        notifyFrontend: notifyMock,
      });
      await hreportAdapter.applyUnifiedModel({
        rawText: rawModelText,
        parsedModel: parseModelText(rawModelText),
        activeFormat: "yaml",
        activeReport: baseReport,
        adapterContext: { user: {} },
        dispatch: dispatchModel,
        t: tMock,
        notifyFrontend: notifyMock,
      });

      const extractEffective = (spec) => ({
        selectedType: spec.selectedType,
        styles: spec.styles,
        options: {
          sample: spec.options?.sample,
          limitBy: spec.options?.limitBy,
          prependTableNameToAlias: Boolean(spec.options?.prependTableNameToAlias),
        },
        fields: (spec.fields || []).map((f) => ({
          addedAs: f.addedAs,
          column: f.column,
          columnID: f.columnID,
          alias: f.alias,
          aggregate: Array.isArray(f.aggregate) ? f.aggregate : [],
          orderBy: f.orderBy,
        })),
        filters: (spec.filters || []).map((flt) => ({
          column: flt.column,
          columnID: flt.columnID,
          condition: flt.condition,
          values: flt.values,
        })),
      });

      const specPayloadUnchanged = dispatchSpec.mock.calls.find(([a]) => a.type === "LOAD_REPORT_DATA")[0].payload;
      const modelPayloadUnchanged = dispatchModel.mock.calls.find(([a]) => a.type === "LOAD_REPORT_DATA")[0].payload;
      expect(extractEffective(modelPayloadUnchanged)).toEqual(extractEffective(specPayloadUnchanged));

      // B. Replaced field (created_date -> created_time), added booking_platform, removed destination
      const editedSpec = JSON.parse(JSON.stringify(rawSpecUnchanged));
      editedSpec.fields[0] = {
        ...editedSpec.fields[0],
        column: "travel_details.created_time",
        columnID: "col-ctime",
        alias: "created_time",
      };
      editedSpec.fields[1] = {
        id: "f-bp-added",
        addedAs: "column",
        alias: "booking_platform",
        column: "travel_details.booking_platform",
        columnID: "col-bp",
        groupBy: ["db.generic.groupBy.group"],
      };
      editedSpec.filters[0] = {
        ...editedSpec.filters[0],
        column: "travel_details.created_time",
        columnID: "col-ctime",
        alias: "created_time",
      };

      const editedModelObj = parseModelText(rawModelText);
      editedModelObj.model.bands[0].elements[0].encodings["x-axis"] = ["created_time", "booking_platform"];
      editedModelObj.model.data.fields = [
        { name: "created_time", type: "time" },
        { name: "booking_platform", type: "string" },
        { name: "sum_travel_cost", type: "decimal" },
      ];
      editedModelObj.model.filters[0].field = "travel_details.created_time";

      dispatchSpec.mockClear();
      dispatchModel.mockClear();

      await hreportAdapter.applyRawSpec({
        rawText: JSON.stringify(editedSpec, null, 2),
        activeReport: baseReport,
        adapterContext: { user: {} },
        dispatch: dispatchSpec,
        t: tMock,
        notifyFrontend: notifyMock,
      });
      const editedModelYaml = formatModelObject(editedModelObj, "yaml");
      await hreportAdapter.applyUnifiedModel({
        rawText: editedModelYaml,
        parsedModel: editedModelObj,
        activeFormat: "yaml",
        activeReport: baseReport,
        adapterContext: { user: {} },
        dispatch: dispatchModel,
        t: tMock,
        notifyFrontend: notifyMock,
      });

      const specPayloadEdited = dispatchSpec.mock.calls.find(([a]) => a.type === "LOAD_REPORT_DATA")[0].payload;
      const modelPayloadEdited = dispatchModel.mock.calls.find(([a]) => a.type === "LOAD_REPORT_DATA")[0].payload;
      expect(extractEffective(modelPayloadEdited)).toEqual(extractEffective(specPayloadEdited));

      // C. Table visualization (no x-axis/y-axis): editing data.fields directly replaces created_date -> created_time while keeping sum_travel_cost aggregate
      const tableBaseReport = {
        ...baseReport,
        selectedType: "Table",
        marksList: [{ value: "_all_", id: "m-all", subVizType: "table" }],
        fields: [baseReport.fields[0], baseReport.fields[2]],
        sqlString: "SELECT created_date, SUM(travel_cost) AS sum_travel_cost FROM travel_details GROUP BY created_date",
      };
      const tableModel = parseModelText(hreportAdapter.toUnifiedModel(tableBaseReport, {}, "yaml"));
      tableModel.model.data.fields[0].name = "created_time";
      const tableV2 = unifiedHReportModelToV2(tableModel);
      const tableSpec = transformReportModelToSpec(tableV2, tableBaseReport, {});
      expect(tableSpec.fields.map((f) => f.column)).toEqual([
        "travel_details.created_time",
        "travel_details.travel_cost",
      ]);
      expect(tableSpec.fields[0].columnID).toBe("col-ctime");
      expect(tableSpec.fields[1].aggregate).toEqual(["db.generic.aggregate.sum"]);
      expect(tableSpec.fields[1].orderBy).toEqual(["DESC"]);
      expect(tableSpec.styles).toBe(".keep-style { color: green; }");
    });

    describe("hidden _preserve serializer helpers", () => {
      it("extracts, strips, merges, and serializes _preserve cleanly on canonical envelopes", () => {
        const complete = {
          model: {
            version: "1.0",
            id: "r-preserve",
            name: "Preserve Check",
            type: "report",
            profile: "minimal",
            dependency: { source: "Metadata_1.metadata", location: "0007" },
            data: { query: "select 1", fields: [{ name: "a", type: "string" }] },
            bands: [{ name: "Minimal", label: "Analysis Body", elements: [{ id: "primary-viz", type: "table" }] }],
            _preserve: "eyJmb28iOiJiYXIifQ==",
          },
        };

        const extracted = extractPreserveFromModel(complete);
        expect(extracted).toEqual({
          hasCanonicalEnvelope: true,
          hasPreserve: true,
          preserve: "eyJmb28iOiJiYXIifQ==",
        });

        const stripped = stripPreserveForEditor(complete);
        expect(stripped.model._preserve).toBeUndefined();
        expect(stripped.model.name).toBe("Preserve Check");
        // Original complete model remains unmutated
        expect(complete.model._preserve).toBe("eyJmb28iOiJiYXIifQ==");

        const editedVisible = {
          ...stripped,
          model: { ...stripped.model, name: "Edited Name" },
        };
        const merged = mergePreserveIntoModel(editedVisible, extracted.preserve);
        expect(merged.model.name).toBe("Edited Name");
        expect(merged.model._preserve).toBe("eyJmb28iOiJiYXIifQ==");

        const copiedYaml = serializeCompleteModelText({
          rawText: formatModelObject(editedVisible, "yaml"),
          hiddenPreserve: extracted.preserve,
          format: "yaml",
        });
        const reparsedYaml = parseModelText(copiedYaml);
        expect(reparsedYaml.model.name).toBe("Edited Name");
        expect(reparsedYaml.model._preserve).toBe("eyJmb28iOiJiYXIifQ==");
      });

      it("does not inject canonical _preserve into unwrapped legacy YAML and keeps comments intact", () => {
        const legacyWithComments = [
          "# user comment",
          "version: '2.0'",
          "name: Legacy",
        ].join("\n");

        const result = serializeCompleteModelText({
          rawText: legacyWithComments,
          hiddenPreserve: "eyJmb28iOiJiYXIifQ==",
          hiddenPreserveCanonical: true,
          format: "yaml",
        });
        expect(result).toBe(legacyWithComments);
        expect(result).not.toContain("_preserve");
      });

      describe("stripPreserveFromText (paste / undo safety)", () => {
        it("removes only the _preserve line from canonical YAML and keeps directive, comments and layout", () => {
          const pasted = [
            "$schema: /schema/report-model",
            "# Sales report",
            "model:",
            '  version: "1.0"',
            "  name: Sales  # display name",
            "  type: report",
            "  profile: minimal",
            "  _preserve: eyJmb28iOiJiYXIifQ==",
            "",
          ].join("\n");

          const result = stripPreserveFromText(pasted);

          expect(result.text).toBe(pasted.replace("  _preserve: eyJmb28iOiJiYXIifQ==\n", ""));
          expect(result.text).not.toContain("_preserve");
          expect(result.removed).toBe(true);
          expect(result.extracted).toEqual({
            hasCanonicalEnvelope: true,
            hasPreserve: true,
            preserve: "eyJmb28iOiJiYXIifQ==",
          });
        });

        it("drops the dangling comma when _preserve was the last JSON property", () => {
          const pasted = [
            "{",
            '  "model": {',
            '    "name": "Sales",',
            '    "_preserve": "eyJmb28iOiJiYXIifQ=="',
            "  }",
            "}",
          ].join("\n");

          const result = stripPreserveFromText(pasted);

          expect(result.text).not.toContain("_preserve");
          expect(JSON.parse(result.text)).toEqual({ model: { name: "Sales" } });
          expect(result.extracted.preserve).toBe("eyJmb28iOiJiYXIifQ==");
        });

        it("removes _preserve from minified single-line JSON", () => {
          const pasted = '{"model":{"name":"Sales","_preserve":"eyJmb28iOiJiYXIifQ==","type":"report"}}';

          const result = stripPreserveFromText(pasted);

          expect(result.text).not.toContain("_preserve");
          expect(JSON.parse(result.text)).toEqual({ model: { name: "Sales", type: "report" } });
        });

        it("removes a multi-line YAML block value under _preserve", () => {
          const pasted = ["model:", "  _preserve: |", "    line-one", "    line-two", "  name: Sales", ""].join("\n");

          const result = stripPreserveFromText(pasted);

          expect(result.text).toBe(["model:", "  name: Sales", ""].join("\n"));
          expect(result.extracted.preserve).toBe("line-one\nline-two\n");
        });

        it("hides _preserve in a partial, unparseable snippet without extracting it", () => {
          const pasted = ["  name: Sales", "  _preserve: eyJmb28iOiJiYXIifQ==", "  bands: [", ""].join("\n");

          const result = stripPreserveFromText(pasted);

          expect(result.text).toBe(["  name: Sales", "  bands: [", ""].join("\n"));
          expect(result.removed).toBe(true);
          expect(result.extracted).toBeNull();
        });

        it("returns text without _preserve unchanged", () => {
          const pasted = "model:\n  name: Sales  # keep\n";

          expect(stripPreserveFromText(pasted)).toEqual({
            text: pasted,
            removed: false,
            extracted: null,
          });
          expect(stripPreserveFromText(undefined)).toEqual({ text: "", removed: false, extracted: null });
        });
      });
    });

    describe("independent YAML (canonical) and JSON (pre-commit Instant BI) adapter serialization", () => {
      it("returns exact pre-commit Instant BI JSON schema (viz_model/data_model) for format='json' while keeping canonical reference schema for format='yaml'", () => {
        const hreportAdapter = getReportAdapter("hreport");
        const storedInstantBiModel = {
          data_model: {
            sql: "SELECT travel_details.destination AS Destination FROM travel_details",
            columns: [
              {
                alias: "Destination",
                column: { id: "col-dest", name: "travel_details.destination" },
              },
            ],
            location: "/meta",
            metadataFileName: "travel",
            limitBy: 50,
          },
          viz_model: {
            data: { columns: ["Destination"], rows: [] },
            chart: { mark: "Chart", viz: "bar" },
            properties: {},
          },
          interactions: {
            selectedType: "Antcharts",
            subVizType: "bar",
            dualaxis: false,
          },
        };
        const exploredReport = {
          id: "r-explored-ib",
          metadata,
          selectedType: "Antcharts",
          marksList: [{ value: "_all_", id: "m-all", subVizType: "bar" }],
          fields: [
            {
              id: "f-dest",
              addedAs: "column",
              alias: "Destination",
              column: "travel_details.destination",
              columnID: "col-dest",
            },
          ],
          instantSemantic: {
            reportModel: storedInstantBiModel,
            chatId: "chat-1",
          },
          sqlString: "SELECT travel_details.destination AS Destination FROM travel_details",
        };
        expect(hreportAdapter.hasJsonReportModel(exploredReport)).toBe(true);
        expect(JSON.parse(hreportAdapter.toUnifiedModel(exploredReport, {}, "json"))).toEqual(
          storedInstantBiModel,
        );
        const exploredYaml = yaml.load(hreportAdapter.toUnifiedModel(exploredReport, {}, "yaml"));
        expect(exploredYaml.model).toBeDefined();
        expect(exploredYaml.model.profile).toBe("minimal");
        expect(exploredYaml.model.data.query).toBe(exploredReport.sqlString);

        const report = {
          id: "r-independent-views",
          reportInfo: { reportName: "Travel Summary" },
          metadata,
          selectedType: "GridChart",
          marksList: [
            {
              value: "_all_",
              id: "m-all",
              subVizType: "bar",
              color: { fields: [{ id: "f-bp" }] },
            },
          ],
          fields: [
            {
              id: "f-dest",
              addedAs: "column",
              alias: "destination",
              column: "travel_details.destination",
              columnID: "col-dest",
              groupBy: ["db.generic.groupBy.group"],
            },
            {
              id: "f-cost",
              addedAs: "row",
              alias: "sum_travel_cost",
              column: "travel_details.travel_cost",
              columnID: "col-cost",
              aggregate: ["db.generic.aggregate.sum"],
            },
            {
              id: "f-bp",
              addedAs: "color",
              alias: "booking_platform",
              column: "travel_details.booking_platform",
              columnID: "col-bp",
              groupBy: ["db.generic.groupBy.group"],
            },
          ],
          filters: [
            {
              uid: "flt-1",
              alias: "destination",
              column: "travel_details.destination",
              columnID: "col-dest",
              dataType: "text",
              condition: "EQUALS",
              values: ["Paris"],
            },
          ],
          options: { sample: "sample", limitBy: 50 },
          properties: { legend: { show: true } },
          styles: ".chart { opacity: 1; }",
          sqlString: "SELECT destination, SUM(travel_cost) AS sum_travel_cost, booking_platform FROM travel_details GROUP BY destination, booking_platform",
        };

        const yamlText = hreportAdapter.toUnifiedModel(report, {}, "yaml");
        const jsonText = hreportAdapter.toUnifiedModel(report, {}, "json");

        // YAML view remains canonical reference-based schema
        const parsedYaml = yaml.load(yamlText);
        expect(parsedYaml.model).toBeDefined();
        expect(parsedYaml.model.profile).toBe("minimal");
        expect(parsedYaml.model.data.query).toBe(report.sqlString);
        expect(parsedYaml.model.bands[0].name).toBe("Minimal");

        // Normal report without backend response.report_model does not silently fabricate JSON
        expect(hreportAdapter.hasJsonReportModel(report)).toBe(false);
        expect(jsonText).toBe("");
      });

      it("converts Instant BI JSON -> YAML cleanly and does not fabricate JSON from YAML when backend report_model is unavailable", () => {
        const hreportAdapter = getReportAdapter("hreport");
        const backendModel = {
          data_model: {
            sql: "SELECT destination, SUM(travel_cost) AS sum_travel_cost FROM travel_details GROUP BY destination",
            columns: [
              {
                alias: "destination",
                column: { id: "col-dest", name: "travel_details.destination" },
              },
              {
                alias: "sum_travel_cost",
                column: { id: "col-cost", name: "travel_details.travel_cost" },
                aggregate: true,
                aggregateList: ["db.generic.aggregate.sum"],
              },
            ],
            functions: {
              aggregate: [
                {
                  column: { id: "col-cost", name: "travel_details.travel_cost" },
                  function: "db.generic.aggregate.sum",
                  alias: "sum_travel_cost",
                },
              ],
              groupBy: [{ column: "destination" }],
            },
            location: "/meta",
            metadataFileName: "travel",
            filters: [
              {
                alias: "destination",
                column: { id: "col-dest", name: "travel_details.destination" },
                condition: "EQUALS",
                values: ["Paris"],
                dataType: "text",
              },
            ],
            limitBy: 50,
          },
          viz_model: {
            data: { columns: ["destination"], rows: ["sum_travel_cost"] },
            chart: { viz: "bar", mark: "Grid Chart" },
            properties: {},
          },
          interactions: {
            selectedType: "GridChart",
            subVizType: "bar",
            dualaxis: false,
          },
        };
        const report = {
          id: "r-convert-formats",
          reportInfo: { reportName: "Convertible Report" },
          metadata,
          selectedType: "GridChart",
          marksList: [{ value: "_all_", id: "m-all", subVizType: "bar" }],
          fields: [
            {
              id: "f-dest",
              addedAs: "column",
              alias: "destination",
              column: "travel_details.destination",
              columnID: "col-dest",
              groupBy: ["db.generic.groupBy.group"],
            },
            {
              id: "f-cost",
              addedAs: "row",
              alias: "sum_travel_cost",
              column: "travel_details.travel_cost",
              columnID: "col-cost",
              aggregate: ["db.generic.aggregate.sum"],
            },
          ],
          filters: [
            {
              uid: "flt-1",
              alias: "destination",
              column: "travel_details.destination",
              columnID: "col-dest",
              dataType: "text",
              condition: "EQUALS",
              values: ["Paris"],
            },
          ],
          options: { sample: "sample", limitBy: 50 },
          instantSemantic: {
            reportModel: backendModel,
            chatId: "chat-conv",
          },
          sqlString: "SELECT destination, SUM(travel_cost) AS sum_travel_cost FROM travel_details GROUP BY destination",
        };

        // 1. YAML -> JSON on an Instant BI report returns the stored backend report_model verbatim
        const yamlObj = yaml.load(hreportAdapter.toUnifiedModel(report, {}, "yaml"));
        const convertedJsonText = hreportAdapter.convertModelFormat({
          parsedModel: yamlObj,
          toFormat: "json",
          activeReport: report,
        });
        expect(JSON.parse(convertedJsonText)).toEqual(backendModel);

        // 2. Dirty Instant BI JSON edit (destination -> created_time) -> YAML preserves changes cleanly
        const dirtyJsonObj = JSON.parse(hreportAdapter.toUnifiedModel(report, {}, "json"));
        dirtyJsonObj.viz_model.data.columns = ["created_time"];
        dirtyJsonObj.data_model.columns[0] = {
          alias: "created_time",
          column: { name: "travel_details.created_time" },
        };
        dirtyJsonObj.data_model.functions.groupBy = [{ column: "created_time" }];
        dirtyJsonObj.data_model.limitBy = -1;

        const convertedYamlFromDirtyJson = yaml.load(
          hreportAdapter.convertModelFormat({
            parsedModel: dirtyJsonObj,
            toFormat: "yaml",
            activeReport: report,
          }),
        );
        expect(convertedYamlFromDirtyJson.model.data.fields.map((f) => f.name)).toEqual([
          "created_time",
          "sum_travel_cost",
        ]);
        expect(convertedYamlFromDirtyJson.model.bands[0].elements[0].encodings["x-axis"]).toBe("created_time");

        // 3. Normal report without backend report_model returns empty string on YAML -> JSON (no silent fabrication)
        const normalBlankReport = getIntialReportState({ active: true });
        expect(
          hreportAdapter.convertModelFormat({
            parsedModel: yamlObj,
            toFormat: "json",
            activeReport: normalBlankReport,
          }),
        ).toBe("");
      });

      it("preserves backend response.report_model verbatim for Instant BI reports and handles missing report_model on normal reports explicitly", () => {
        const hreportAdapter = getReportAdapter("hreport");
        const baseNormalReport = getIntialReportState({ active: true });

        // Normal Redux-initialized report without instantSemantic has no backend report_model
        expect(hreportAdapter.hasJsonReportModel(baseNormalReport)).toBe(false);
        expect(hreportAdapter.toUnifiedModel(baseNormalReport, {}, "json")).toBe("");

        const normalPopulatedReport = {
          ...baseNormalReport,
          id: "r-normal-flow",
          metadata,
          selectedType: "GridChart",
          marksList: [{ value: "_all_", id: "m-all", subVizType: "bar" }],
          fields: [
            {
              id: "f-dest",
              addedAs: "column",
              alias: "destination",
              column: "travel_details.destination",
              columnID: "col-dest",
              groupBy: ["db.generic.groupBy.group"],
            },
          ],
          sqlString: "SELECT destination FROM travel_details GROUP BY destination",
        };
        expect(hreportAdapter.hasJsonReportModel(normalPopulatedReport)).toBe(false);
        expect(hreportAdapter.toUnifiedModel(normalPopulatedReport, {}, "json")).toBe("");
        const normalYaml = yaml.load(hreportAdapter.toUnifiedModel(normalPopulatedReport, {}, "yaml"));
        expect(normalYaml.model.profile).toBe("minimal");
        expect(normalYaml.model.data.query).toBe(normalPopulatedReport.sqlString);

        // Instant BI report returns its exact backend response.report_model verbatim
        const exactBackendModel = {
          data_model: {
            sql: normalPopulatedReport.sqlString,
            columns: [
              {
                alias: "destination",
                column: { id: "col-dest", name: "travel_details.destination" },
              },
            ],
            limitBy: 1000,
          },
          viz_model: {
            data: { columns: ["destination"], rows: [] },
            chart: { viz: "bar", mark: "Grid Chart" },
            properties: {},
          },
          interactions: {
            selectedType: "GridChart",
            subVizType: "bar",
            dualaxis: false,
          },
        };
        const instantBiReport = {
          ...normalPopulatedReport,
          instantSemantic: {
            reportModel: exactBackendModel,
            chatId: "chat-exact",
          },
        };
        expect(hreportAdapter.hasJsonReportModel(instantBiReport)).toBe(true);
        expect(JSON.parse(hreportAdapter.toUnifiedModel(instantBiReport, {}, "json"))).toEqual(
          exactBackendModel,
        );
      });
    });

    describe("Revised canonical YAML schema & $schema directive", () => {
      it("prepends the $schema directive on canonical YAML output, omits it on JSON and unwrapped legacy YAML, and preserves custom versioned directives", () => {
        const canonical = {
          model: {
            version: "1.0",
            id: "travel-cost-by-destination",
            name: "Travel Cost by Destination",
            type: "report",
            profile: "minimal",
            data: {
              query: "SELECT destination, SUM(travel_cost) AS travel_cost FROM travel_details GROUP BY destination",
            },
            bands: [
              {
                name: "Minimal",
                elements: [
                  {
                    id: "primary-viz",
                    type: "bar",
                    encodings: {
                      "x-axis": "destination",
                      "y-axis": "travel_cost",
                    },
                  },
                ],
              },
            ],
          },
        };

        const yamlOut = formatModelObject(canonical, "yaml");
        expect(yamlOut.startsWith("$schema: /schema/report-model\nmodel:")).toBe(true);
        expect(yamlOut.startsWith(`${REPORT_MODEL_YAML_SCHEMA_DIRECTIVE}\nmodel:`)).toBe(true);
        expect(yamlOut).not.toContain("yaml-language-server:");
        expect(extractYamlSchemaDirective(yamlOut)).toBe(REPORT_MODEL_YAML_SCHEMA_DIRECTIVE);
        expect(detectModelFormat(yamlOut)).toBe("yaml");
        expect(parseModelText(yamlOut)).toEqual({
          $schema: REPORT_MODEL_SCHEMA_URL,
          ...canonical,
        });

        const jsonOut = formatModelObject(canonical, "json");
        expect(jsonOut).not.toContain("yaml-language-server");
        expect(jsonOut).not.toContain(REPORT_MODEL_SCHEMA_URL);

        const unwrappedLegacy = {
          data: { source: "travel" },
          columns: ["destination"],
          visualization: { type: "bar" },
        };
        const legacyYaml = formatModelObject(unwrappedLegacy, "yaml");
        expect(legacyYaml).not.toContain("$schema");
        expect(legacyYaml).not.toContain("yaml-language-server");

        const customDirective = "$schema: https://docs.helicalinsight.com/schema/1.0/report-model.json";
        const customYaml = `${customDirective}\nmodel:\n  version: '1.0'\n  profile: minimal\n`;
        const serialized = serializeCompleteModelText({
          rawText: customYaml,
          hiddenPreserve: "eyJhIjoxfQ==",
          hiddenPreserveCanonical: true,
          format: "yaml",
        });
        expect(serialized.startsWith(`${customDirective}\n`)).toBe(true);
        expect(parseModelText(serialized).model._preserve).toBe("eyJhIjoxfQ==");

        const legacyPrefixedYaml = "# yaml-language-server: $schema=https://docs.helicalinsight.com/schema/1.0/report-model.json\nmodel:\n  version: '1.0'\n  profile: minimal\n";
        expect(parseModelText(legacyPrefixedYaml).model).toEqual({ version: "1.0", profile: "minimal" });
      });

      it("normalizes legacy chart-axis x/y aliases in encodings, element-level, and series[].encodings while preserving position.x/position.y", () => {
        const normalized = normalizeUnifiedModelInput(
          {
            model: {
              version: "1.0",
              profile: "dashboard",
              type: "dashboard",
              bands: [
                {
                  name: "detail",
                  elements: [
                    {
                      id: "chart-elem-shorthand",
                      type: "bar",
                      x: "destination",
                      y: "travel_cost",
                      position: { x: 10, y: 20, width: 400, height: 300 },
                    },
                    {
                      id: "chart-enc-legacy",
                      type: "line",
                      position: { x: 0, y: 320, width: 400, height: 300 },
                      encodings: { x: "destination", y: "travel_cost", color: "booking_platform" },
                      series: [
                        {
                          field: "travel_cost",
                          type: "bar",
                          encodings: { x: "destination", y: "travel_cost" },
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          },
          "dashboard",
        );

        const [el1, el2] = normalized.model.model.bands[0].elements;
        expect(el1.x).toBeUndefined();
        expect(el1.y).toBeUndefined();
        expect(el1["x-axis"]).toBeUndefined();
        expect(el1["y-axis"]).toBeUndefined();
        expect(el1.encodings).toEqual({ "x-axis": "destination", "y-axis": "travel_cost" });
        expect(el1.position).toEqual({ x: 10, y: 20, width: 400, height: 300 });

        expect(el2.encodings).toEqual({
          "x-axis": "destination",
          "y-axis": "travel_cost",
          color: "booking_platform",
        });
        expect(el2.series[0].encodings).toEqual({
          "x-axis": "destination",
          "y-axis": "travel_cost",
        });
        expect(el2.position).toEqual({ x: 0, y: 320, width: 400, height: 300 });
      });

      it("validates series and series[].encodings and keeps minimal, detailed, and dashboard profiles valid", () => {
        const invalidSeries = validateUnifiedReportModel({
          model: {
            bands: [
              {
                name: "Minimal",
                elements: [{ id: "viz", type: "bar", series: "not-an-array" }],
              },
            ],
          },
        });
        expect(invalidSeries.valid).toBe(false);
        expect(invalidSeries.errors).toContain("model.bands[0].elements[0].series must be an array.");

        const invalidSeriesEnc = validateUnifiedReportModel({
          model: {
            bands: [
              {
                name: "Minimal",
                elements: [
                  {
                    id: "viz",
                    type: "bar",
                    series: [{ field: "travel_cost", encodings: "bad" }],
                  },
                ],
              },
            ],
          },
        });
        expect(invalidSeriesEnc.valid).toBe(false);
        expect(invalidSeriesEnc.errors).toContain(
          "model.bands[0].elements[0].series[0].encodings must be an object.",
        );

        const dashboardValid = validateUnifiedReportModel({
          model: {
            version: "1.0",
            type: "dashboard",
            profile: "dashboard",
            bands: [
              {
                name: "detail",
                elements: [
                  {
                    id: "kpi",
                    type: "card",
                    position: { x: 0, y: 0, width: 6, height: 4 },
                    encodings: { "y-axis": "travel_cost" },
                    series: [{ field: "travel_cost", encodings: { "x-axis": "destination", "y-axis": "travel_cost" } }],
                  },
                ],
              },
            ],
          },
        });
        expect(dashboardValid.valid).toBe(true);
        expect(dashboardValid.profile).toBe("dashboard");
      });

      it("emits canonical filter type (omitting redundant filterType) and canonical series/element encodings in v2ToUnifiedHReportModel and round-trips losslessly", () => {
        const v2 = {
          report: { name: "Series & Filters" },
          data: { source: "travel.metadata", location: "/meta" },
          columns: ["destination"],
          rows: ["travel_cost"],
          filters: [
            {
              field: "travel_details.destination",
              operator: "in",
              values: ["Paris"],
              filterType: "multiSelect",
            },
          ],
          visualization: {
            type: "bar",
            x: "destination",
            y: "travel_cost",
            series: [
              {
                field: "travel_cost",
                type: "line",
                encodings: { x: "destination", y: "travel_cost", color: "booking_platform" },
              },
            ],
          },
        };

        const unified = v2ToUnifiedHReportModel(v2, {
          sqlString: "SELECT destination, travel_cost, booking_platform FROM travel_details",
        });
        expect(unified.model.filters[0].type).toBe("multi-select");
        expect(unified.model.filters[0].filterType).toBeUndefined();

        const vizEl = unified.model.bands[0].elements[0];
        expect(vizEl.x).toBeUndefined();
        expect(vizEl.y).toBeUndefined();
        expect(vizEl.encodings["x-axis"]).toBe("destination");
        expect(vizEl.encodings["y-axis"]).toBe("travel_cost");
        expect(vizEl.series[0].encodings).toEqual({
          "x-axis": "destination",
          "y-axis": "travel_cost",
          color: "booking_platform",
        });

        const roundTrippedV2 = unifiedHReportModelToV2(unified);
        expect(roundTrippedV2.filters[0].filterType).toBe("multiSelect");
        expect(roundTrippedV2.filters[0].type).toBe("multi-select");
        expect(roundTrippedV2.columns).toEqual(["destination"]);
        expect(roundTrippedV2.rows).toEqual(["travel_cost"]);
      });

      it("Case 1 regression: omits unchanged defaults, empty tooltipOpenTemplate, formatColor UI steps, and date/numeric format defaults while preserving intentional false overrides and custom settings", () => {
        const hreportAdapter = getReportAdapter("hreport");
        const case1Report = {
          id: "case-1-report",
          reportInfo: { reportName: "Travel Cost by Destination" },
          metadata,
          selectedType: "Antcharts",
          marksList: [{ value: "_all_", id: "m-all", subVizType: "bar" }],
          fields: [
            {
              id: "f-dest",
              addedAs: "column",
              alias: "destination",
              column: "travel_details.destination",
              columnID: "col-dest",
              groupBy: ["db.generic.groupBy.group"],
              type: { dataType: "text" },
            },
            {
              id: "f-date",
              addedAs: "column",
              alias: "travel_date",
              column: "travel_details.travel_date",
              columnID: "col-date",
              groupBy: ["db.generic.groupBy.group"],
              type: { dataType: "dateTime" },
            },
            {
              id: "f-cost",
              addedAs: "row",
              alias: "sum_travel_cost",
              column: "travel_details.travel_cost",
              columnID: "col-cost",
              aggregate: ["db.generic.aggregate.sum"],
              floatingType: "continous",
              type: { dataType: "numeric" },
            },
          ],
          filters: [],
          styles: ".custom-box { color: red; }",
          scripts: [
            { id: "pre-execution", value: "console.log('pre');", title: "Pre Execution" },
            { id: "pre-fetch", value: "", title: "Pre Fetch" },
            { id: "post-fetch", value: "", title: "Post Fetch" },
            { id: "post-execution", value: "", title: "Post Execution" },
          ],
          drillDown: true,
          showHiddenColumns: true,
          chartColorPalette: { "Custom Colors": {} },
          properties: {
            bar: { barType: "stacked", maxBarWidth: 180, autoFit: false },
            legend: { legendPosition: "right", show: false },
            tooltip: {
              showTooltip: true,
              tooltipTemplate: "",
              isTemplateEdited: false,
              enableTemplate: false,
              tooltipOpenTemplate: "",
            },
            formatColor: {
              defaultColor: { r: 84, g: 108, b: 230, a: 1 },
              showAll: false,
              dataColors: [],
              formatColorStyle: "",
              formatColorField: "",
              minimum: { r: 183, g: 192, b: 232, a: 1 },
              maximum: { r: 84, g: 108, b: 230, a: 1 },
              backgroundColor: false,
              enableSteps: false,
              steps: 10,
              enableReverse: false,
              minValue: 0,
              maxValue: 0,
              centerValue: 0,
              enableAdvanceSteps: false,
            },
            format: {
              formatDatatype: "numeric",
              activeFieldId: "f-cost",
              showAll: false,
              formatFields: [
                {
                  id: "f-date",
                  values: {
                    day: "dayNumWithZero",
                    week: "none",
                    month: "monthNumWithZero",
                    quarter: "none",
                    year: "4digit",
                    dateSeperator: "-",
                    dateCustom: "",
                    hour: "24hr",
                    minute: "mintuesNumber",
                    second: "secondsNumber",
                    milliSecond: "milliSecondsNumber",
                    timeSeperator: ":",
                    timeCustom: "",
                    apply: ["pane", "tooltip", "label", "axis", "actions", "legend"],
                    autoFormatting: true,
                    enableCustomFormatting: false,
                  },
                },
                {
                  id: "f-cost",
                  values: {
                    thousandSperator: true,
                    decimalPlace: 2,
                    prefix: "$",
                    suffix: "",
                    displayUnits: "None",
                    percentage: false,
                    numberCustom: "",
                    apply: ["pane", "tooltip", "label", "axis", "actions", "legend"],
                    isApplyClicked: true,
                    autoFormatting: true,
                    enableCustomFormatting: false,
                  },
                },
                {
                  id: "orphan-field-id",
                  values: {
                    thousandSperator: false,
                    decimalPlace: 2,
                    prefix: "",
                    suffix: "",
                    displayUnits: "None",
                    percentage: false,
                    numberCustom: "",
                    apply: ["pane"],
                    isApplyClicked: false,
                    autoFormatting: false,
                    enableCustomFormatting: false,
                  },
                },
              ],
            },
          },
          sqlString:
            "SELECT destination, travel_date, SUM(travel_cost) AS sum_travel_cost FROM travel_details GROUP BY destination, travel_date",
        };

        const yamlText = hreportAdapter.toUnifiedModel(case1Report, {}, "yaml");
        expect(yamlText).not.toContain("tooltipOpenTemplate");
        expect(yamlText).not.toContain("thousandSperator");
        expect(yamlText).not.toContain("displayUnits");
        expect(yamlText).not.toContain("enableCustomFormatting");
        expect(yamlText).not.toContain("autoFormatting");
        expect(yamlText).not.toContain("dateSeperator");
        expect(yamlText).not.toContain("formatDatatype");
        expect(yamlText).not.toContain("Custom Colors");
        expect(yamlText).not.toContain("orphan-field-id");
        expect(yamlText).toContain("\n  advance:\n");
        expect(yamlText).not.toContain("\n  advanced:\n");

        const parsed = parseModelText(yamlText);
        const vizEl = parsed.model.bands[0].elements[0];

        // Empty/default blocks omitted
        expect(vizEl.colors).toBeUndefined();
        expect(vizEl.options.tooltip).toBeUndefined();
        expect(vizEl.formatting.activeField).toBeUndefined();
        expect(vizEl.formatting.formatDatatype).toBeUndefined();
        expect(vizEl.formatting.formatFields).toEqual([
          {
            field: "sum_travel_cost",
            values: { decimalPlace: 2, prefix: "$" },
          },
        ]);

        // Intentional false overrides & custom properties preserved
        expect(vizEl.legend).toEqual({ show: false });
        expect(vizEl.options.bar).toEqual({ autoFit: false });
        expect(parsed.model.advance.styles).toBe(".custom-box { color: red; }");
        expect(parsed.model.advance.scripts).toEqual({ preExecution: "console.log('pre');" });
        expect(parsed.model.advance.drill).toEqual({ drillDown: true });
        expect(parsed.model.advance.ui).toEqual({ showHiddenColumns: true });

        // Legacy `advanced` input still normalizes to `advance` and converts cleanly to v2.advanced
        const legacyAdvancedInput = {
          model: {
            version: "1.0",
            profile: "minimal",
            advanced: {
              styles: ".legacy { color: blue; }",
              drill: { drillDown: true },
            },
          },
        };
        expect(normalizeUnifiedModelInput(legacyAdvancedInput).model.model.advance).toEqual({
          styles: ".legacy { color: blue; }",
          drill: { drillDown: true },
        });
        expect(unifiedHReportModelToV2(legacyAdvancedInput).advanced).toEqual({
          styles: ".legacy { color: blue; }",
          drill: { drillDown: true },
        });

        // Round-trip back to spec preserves all hidden defaults & UI state losslessly
        const roundTripV2 = unifiedHReportModelToV2(parsed);
        const roundTripSpec = transformReportModelToSpec(roundTripV2, {
          id: "case-1-tab-2",
          metadata,
          fields: [],
          filters: [],
        });
        expect(roundTripSpec.properties.formatColor.steps).toBe(10);
        expect(roundTripSpec.properties.format.formatDatatype).toBe("numeric");
        expect(roundTripSpec.properties.format.activeFieldId).toBe(
          roundTripSpec.fields.find((f) => f.alias === "sum_travel_cost").id,
        );
        expect(roundTripSpec.properties.format.formatFields).toHaveLength(3);
        expect(roundTripSpec.properties.format.formatFields[0].values.isApplyClicked).toBeUndefined();
        expect(roundTripSpec.properties.format.formatFields[1].values.prefix).toBe("$");
        expect(roundTripSpec.properties.format.formatFields[1].values.decimalPlace).toBe(2);
        expect(roundTripSpec.properties.legend.show).toBe(false);
        expect(roundTripSpec.properties.bar.autoFit).toBe(false);
        expect(roundTripSpec.styles).toBe(".custom-box { color: red; }");
        expect(roundTripSpec.drillDown).toBe(true);
        expect(roundTripSpec.showHiddenColumns).toBe(true);
      });
    });
  });
});

describe("base64 and _preserve codec", () => {
  it("round-trips UTF-8 text (Chinese) through base64", () => {
    const text = "Sales by region — 销售";
    const encoded = encodeBase64(text);

    expect(encoded).not.toBe(text);
    expect(decodeBase64(encoded)).toBe(text);
  });

  it("returns an empty string for empty base64 input or output", () => {
    expect(encodeBase64("")).toBe("");
    expect(encodeBase64(undefined)).toBe("");
    expect(decodeBase64("")).toBe("");
  });

  it("round-trips a _preserve delta object", () => {
    const delta = {
      unknownTopLevel: { theme: { palette: "dark" } },
      fields: [{ id: "f1", alias: "Region" }],
    };

    const encoded = encodePreserveDelta(delta);

    expect(typeof encoded).toBe("string");
    expect(encoded.length).toBeGreaterThan(0);
    expect(decodePreserveDelta(encoded)).toEqual(delta);
    expect(decodePreserveDelta(`  ${encoded}  `)).toEqual(delta);
  });

  it("encodes nothing for an empty or non-object delta", () => {
    expect(encodePreserveDelta({})).toBe("");
    expect(encodePreserveDelta(null)).toBe("");
    expect(encodePreserveDelta([1, 2])).toBe("");
    expect(encodePreserveDelta("text")).toBe("");
  });

  it("returns an already-decoded object as-is", () => {
    const delta = { keep: true };
    expect(decodePreserveDelta(delta)).toBe(delta);
  });

  it("returns null for empty, non-string, invalid base64 or non-object JSON input", () => {
    expect(decodePreserveDelta(undefined)).toBeNull();
    expect(decodePreserveDelta("")).toBeNull();
    expect(decodePreserveDelta("   ")).toBeNull();
    expect(decodePreserveDelta(42)).toBeNull();
    expect(decodePreserveDelta("%%%not-base64%%%")).toBeNull();
    expect(decodePreserveDelta(encodeBase64("[1,2,3]"))).toBeNull();
    expect(decodePreserveDelta(encodeBase64("not json"))).toBeNull();
  });

  it("is the same codec the report model serializer exposes", () => {
    const delta = { a: 1 };
    expect(serializerEncodePreserveDelta(delta)).toBe(encodePreserveDelta(delta));
    expect(serializerDecodePreserveDelta(encodePreserveDelta(delta))).toEqual(delta);
  });
});

const vizMetadata = {
  name: "HIUSER",
  metadataDir: "/meta",
  metadataName: "travel",
  tables: {
    travel_details: {
      name: "travel_details",
      alias: "travel_details",
      columns: {
        destination: { id: "col-dest", name: "destination", alias: "destination", type: { VARCHAR: "text" } },
        travel_cost: { id: "col-cost", name: "travel_cost", alias: "travel_cost", type: { INTEGER: "numeric" } },
      },
    },
  },
};

const vizField = {
  id: "f1",
  addedAs: "column",
  alias: "destination",
  column: "travel_details.destination",
  columnID: "col-dest",
};

// Mapping tables as they existed before the registry was introduced (backward compatibility).
const LEGACY_V2_TYPE_TO_SPEC = {
  table: { selectedType: "Table", subVizType: "" },
  gridtable: { selectedType: "S2Chart", subVizType: "" },
  s2: { selectedType: "S2Chart", subVizType: "" },
  s2chart: { selectedType: "S2Chart", subVizType: "" },
  bar: { selectedType: "Antcharts", subVizType: "bar" },
  line: { selectedType: "Antcharts", subVizType: "line" },
  area: { selectedType: "Antcharts", subVizType: "area" },
  point: { selectedType: "Antcharts", subVizType: "point" },
  scatter: { selectedType: "Antcharts", subVizType: "point" },
  pie: { selectedType: "Antcharts", subVizType: "arc" },
  arc: { selectedType: "Antcharts", subVizType: "arc" },
  doughnut: { selectedType: "Antcharts", subVizType: "doughnut" },
  donut: { selectedType: "Antcharts", subVizType: "doughnut" },
  waterfall: { selectedType: "Antcharts", subVizType: "waterfall" },
  radar: { selectedType: "Antcharts", subVizType: "radar" },
  progress: { selectedType: "Antcharts", subVizType: "progress" },
  relation: { selectedType: "Antcharts", subVizType: "relation" },
  treemap: { selectedType: "Antcharts", subVizType: "relation" },
  calendar: { selectedType: "Antcharts", subVizType: "calendar" },
  wordcloud: { selectedType: "Antcharts", subVizType: "text" },
  chart: { selectedType: "Antcharts", subVizType: "bar" },
  antcharts: { selectedType: "Antcharts", subVizType: "bar" },
  gridchart: { selectedType: "GridChart", subVizType: "" },
  gridbar: { selectedType: "GridChart", subVizType: "bar" },
  gridline: { selectedType: "GridChart", subVizType: "line" },
  gridarea: { selectedType: "GridChart", subVizType: "area" },
  gridpoint: { selectedType: "GridChart", subVizType: "point" },
  gridtick: { selectedType: "GridChart", subVizType: "tick" },
  gridpie: { selectedType: "GridChart", subVizType: "arc" },
  gridarc: { selectedType: "GridChart", subVizType: "arc" },
  griddoughnut: { selectedType: "GridChart", subVizType: "doughnut" },
  gridheatmap: { selectedType: "GridChart", subVizType: "heatmap" },
  gridtext: { selectedType: "GridChart", subVizType: "text" },
  card: { selectedType: "Card", subVizType: "bar" },
  kpi: { selectedType: "Card", subVizType: "bar" },
  trendcard: { selectedType: "Card", subVizType: "table", isTrend: true },
  map: { selectedType: "MapChart", subVizType: "point" },
  mapchart: { selectedType: "MapChart", subVizType: "point" },
  mappoint: { selectedType: "MapChart", subVizType: "point" },
  mapline: { selectedType: "MapChart", subVizType: "line" },
  mapheatmap: { selectedType: "MapChart", subVizType: "heatmap" },
  vf: { selectedType: "VF", subVizType: "point" },
  pivot: { selectedType: "SyncChart", subVizType: "" },
  syncchart: { selectedType: "SyncChart", subVizType: "" },
  antcard: { selectedType: "Ant_Card", subVizType: "" },
};

const LEGACY_SUB_VIZ_MAPS = {
  Antcharts: {
    "": "bar", bar: "bar", line: "line", area: "area", point: "point", arc: "pie", pie: "pie",
    doughnut: "doughnut", waterfall: "waterfall", radar: "radar", progress: "progress",
    relation: "relation", calendar: "calendar", text: "wordCloud",
  },
  GridChart: {
    "": "gridChart", bar: "gridBar", line: "gridLine", area: "gridArea", point: "gridPoint",
    tick: "gridTick", arc: "gridPie", pie: "gridPie", doughnut: "gridDoughnut",
    heatmap: "gridHeatmap", text: "gridText",
  },
  MapChart: { "": "map", point: "map", line: "mapLine", heatmap: "mapHeatmap" },
};

const specOf = (type) => VISUALIZATION_TYPE_TO_SPEC[toVisualizationLookupKey(type)];

describe("visualization registry", () => {
  describe("backward compatibility with the previous mapping tables", () => {
    it("derives exactly the previous type -> spec table", () => {
      expect(VISUALIZATION_TYPE_TO_SPEC).toEqual(LEGACY_V2_TYPE_TO_SPEC);
    });

    it("keeps exactly the previous sub-type -> type maps", () => {
      Object.entries(LEGACY_SUB_VIZ_MAPS).forEach(([family, map]) => {
        expect(VISUALIZATION_FAMILIES[family].subVizToType).toEqual(map);
      });
    });

    it("keeps the previous case-sensitive families and sub-types", () => {
      const caseSensitiveFamilies = Object.keys(VISUALIZATION_FAMILIES).filter(isCaseSensitiveSpecType);
      expect(caseSensitiveFamilies.sort()).toEqual(["S2Chart", "SyncChart", "Table"]);
      expect(CASE_SENSITIVE_SUB_VIZ_TYPES).toEqual(["Table", "S2Chart", "VF"]);
    });

    it("keeps the adapter's table-like and primary-element skip lists", () => {
      expect(TABLE_LIKE_VISUALIZATION_TYPES).toEqual(["table", "gridTable", "pivot"]);
      expect(PRIMARY_ELEMENT_SKIP_TYPES).toEqual(["text", "line", "image", "pageBreak"]);
      expect(isTableLikeVisualizationType("pivot")).toBe(true);
      expect(isTableLikeVisualizationType("bar")).toBe(false);
    });
  });

  describe("registry consistency", () => {
    it("has a unique lookup key for every type", () => {
      const keys = VISUALIZATION_TYPES.map((entry) => toVisualizationLookupKey(entry.type));
      expect(new Set(keys).size).toBe(keys.length);
    });

    it("uses only registered families as spec types", () => {
      VISUALIZATION_TYPES.forEach(({ specType }) => {
        expect(getVisualizationFamily(specType)).not.toBeNull();
      });
    });

    it("maps every family default and sub-type to a registered type", () => {
      Object.values(VISUALIZATION_FAMILIES).forEach((family) => {
        expect(specOf(family.defaultType)).toBeDefined();
        Object.values(family.subVizToType || {}).forEach((type) => {
          expect(specOf(type)).toBeDefined();
        });
      });
    });

    it("matches the visualization types allowed by the schema", () => {
      const schemaEnum = REPORT_MODEL_JSON_SCHEMA.$defs.BandElement.properties.type.enum;
      const registryTypes = [
        ...VISUALIZATION_TYPES.map((entry) => entry.type),
        ...STRUCTURAL_ELEMENT_TYPES,
      ];
      expect([...registryTypes].sort()).toEqual([...schemaEnum].sort());
    });

    it("does not resolve inherited object keys as families", () => {
      expect(getVisualizationFamily("constructor")).toBeNull();
      expect(getVisualizationFamily("toString")).toBeNull();
    });
  });

  describe("forward conversion (Report Model type -> HReport spec)", () => {
    it.each(VISUALIZATION_TYPES.map((entry) => [entry.type, entry]))(
      "maps %s to its registered selectedType and subVizType",
      (type, entry) => {
        expect(resolveV2TypeToSpec(type)).toEqual({
          selectedType: entry.specType,
          subVizType: entry.subVizType,
          isTrend: Boolean(entry.isTrend),
        });
      },
    );

    it("ignores case, spaces, underscores and dashes in the type name", () => {
      expect(resolveV2TypeToSpec("GRID_TABLE").selectedType).toBe("S2Chart");
      expect(resolveV2TypeToSpec("grid-bar")).toEqual({ selectedType: "GridChart", subVizType: "bar", isTrend: false });
      expect(resolveV2TypeToSpec(" Word Cloud ")).toEqual({ selectedType: "Antcharts", subVizType: "text", isTrend: false });
    });

    it("uses an explicit subType, keeping case only for case-sensitive families", () => {
      expect(resolveV2TypeToSpec("gridTable", "Column").subVizType).toBe("Column");
      expect(resolveV2TypeToSpec("bar", "LINE").subVizType).toBe("line");
    });

    it("falls back to InstantBI picker labels and then passes unknown types through", () => {
      expect(resolveV2TypeToSpec("Maps").selectedType).toBe("MapChart");
      expect(resolveV2TypeToSpec("customViz", "Funnel")).toEqual({
        selectedType: "customViz",
        subVizType: "funnel",
        isTrend: false,
      });
      expect(resolveV2TypeToSpec("")).toEqual({ selectedType: "", subVizType: "" });
    });
  });

  describe("reverse conversion (HReport spec -> Report Model type)", () => {
    const familySubTypeCases = Object.entries(LEGACY_SUB_VIZ_MAPS).flatMap(([family, map]) =>
      Object.entries(map).map(([subViz, type]) => [family, subViz, type]));

    it.each(familySubTypeCases)("maps %s / %p to %s", (family, subViz, type) => {
      expect(specTypeToV2(family, subViz)).toEqual({ type });
    });

    it("keeps an unmapped sub-type on the family default type", () => {
      expect(specTypeToV2("Antcharts", "Funnel")).toEqual({ type: "chart", subType: "funnel" });
      expect(specTypeToV2("GridChart", "sankey")).toEqual({ type: "gridChart", subType: "sankey" });
      expect(specTypeToV2("MapChart", "bubble")).toEqual({ type: "map", subType: "bubble" });
    });

    it("handles families without a sub-type map", () => {
      expect(specTypeToV2("Table", "")).toEqual({ type: "table" });
      expect(specTypeToV2("Table", "Table")).toEqual({ type: "table" });
      expect(specTypeToV2("Table", "Column")).toEqual({ type: "table", subType: "Column" });
      expect(specTypeToV2("S2Chart", "Column")).toEqual({ type: "gridTable", subType: "Column" });
      expect(specTypeToV2("SyncChart", "")).toEqual({ type: "pivot" });
      expect(specTypeToV2("Ant_Card", "Mini")).toEqual({ type: "antCard", subType: "mini" });
      expect(specTypeToV2("VF", "point")).toEqual({ type: "vf" });
      expect(specTypeToV2("VF", "custom")).toEqual({ type: "vf", subType: "custom" });
    });

    it("resolves Card and trend cards", () => {
      expect(specTypeToV2("Card", "bar")).toEqual({ type: "card" });
      expect(specTypeToV2("Card", "line")).toEqual({ type: "card", subType: "line" });
      expect(specTypeToV2("Card", "table")).toEqual({ type: "trendCard" });
      expect(specTypeToV2("Card", "trend")).toEqual({ type: "trendCard", subType: "trend" });
      expect(specTypeToV2("Card", "bar", { isTrend: true })).toEqual({ type: "trendCard" });
    });

    it("passes unknown families through unchanged", () => {
      expect(specTypeToV2("CustomViz", "Funnel")).toEqual({ type: "CustomViz", subType: "funnel" });
      expect(specTypeToV2("constructor", "")).toEqual({ type: "constructor" });
      expect(specTypeToV2("", "")).toEqual({});
    });
  });

  describe("round-trip consistency", () => {
    it.each(VISUALIZATION_TYPES.map((entry) => [entry.type]))(
      "%s round-trips to a type with the same HReport mapping",
      (type) => {
        const spec = resolveV2TypeToSpec(type);
        const back = specTypeToV2(spec.selectedType, spec.subVizType, { isTrend: spec.isTrend });
        expect(specOf(back.type)).toEqual(specOf(type));
      },
    );

    it("round-trips every family sub-type through a full report", () => {
      Object.entries(LEGACY_SUB_VIZ_MAPS).forEach(([selectedType, map]) => {
        Object.keys(map).filter(Boolean).forEach((subVizType) => {
          const model = buildReportModelFromReport({
            metadata: vizMetadata,
            selectedType,
            marksList: [{ value: "_all_", id: "m1", subVizType }],
            fields: [vizField],
            filters: [],
            properties: {},
          });
          const rebuilt = transformReportModelToSpec(model, { metadata: vizMetadata });
          expect(rebuilt.selectedType).toBe(selectedType);
          expect(specOf(model.visualization.type).selectedType).toBe(selectedType);
        });
      });
    });

    it("preserves an unknown visualization type and custom properties", () => {
      const model = buildReportModelFromReport({
        metadata: vizMetadata,
        selectedType: "CustomViz",
        marksList: [{ value: "_all_", id: "m1", subVizType: "funnel" }],
        fields: [vizField],
        filters: [],
        properties: { customVizSettings: { stages: 3 } },
      });
      expect(model.visualization.type).toBe("CustomViz");

      const rebuilt = transformReportModelToSpec(model, { metadata: vizMetadata });
      expect(rebuilt.selectedType).toBe("CustomViz");
      expect(rebuilt.marksList[0].subVizType).toBe("funnel");
      expect(rebuilt.properties.customVizSettings).toEqual({ stages: 3 });
    });
  });
});
