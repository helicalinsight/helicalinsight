import {
  applyModelToEmptyReport,
  buildReportModelFromReport,
  getModelDataSourceRef,
  hasModelRemappedReferences,
  isLegacyReportModel,
  parseDbFunctionExpression,
  resolveReportModelDependencies,
  transformReportModelToSpec,
  validateReportModelAgainstMetadata,
} from "../../../components/hi-reports/utils/hr-report-model-utils";
import {
  detectModelFormat,
  formatModelObject,
  parseModelText,
} from "../../../components/common/report-modal";
import { parseDbFuncString } from "../../../components/hi-reports/hi-fields-area/utils/parse-db-func";
import { METADATA_MISMATCH_MESSAGE } from "../../../components/hi-reports/utils/hr-json-utils";

const detectReportModelFormat = detectModelFormat;
const parseReportModelText = parseModelText;
const serializeReportModel = (activeReport, format = "yaml") =>
  formatModelObject(
    buildReportModelFromReport(activeReport, activeReport?.instantSemantic?.reportModel),
    format,
  );

jest.mock("../../../utils/utilities", () => ({
  __esModule: true,
  getFieldDisplayName: (field = {}) =>
    field?.alias || field?.autogen_alias || field?.label || field?.column || "",
}));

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
        source: { id: "col-src", name: "source", alias: "source", type: { VARCHAR: "text" } },
        travel_cost: { id: "col-cost", name: "travel_cost", alias: "travel_cost", type: { INTEGER: "numeric" } },
        travel_date: { id: "col-date", name: "travel_date", alias: "travel_date", type: { TIMESTAMP: "dateTime" } },
      },
    },
  },
};

const sampleDbFunctions = {
  dateTime: [
    {
      value: "YEAR",
      key: "sql.dateTime.year",
      returns: "numeric",
      parameters: [{ name: "datetime", column: true, value: "" }],
    },
    {
      value: "MONTH",
      key: "sql.dateTime.month",
      returns: "numeric",
      parameters: [{ name: "datetime", column: true, value: "" }],
    },
  ],
  text: [
    {
      value: "UPPER",
      key: "sql.text.upper",
      returns: "text",
      parameters: [{ name: "str", column: true, value: "" }],
    },
    {
      value: "LOWER",
      key: "sql.text.lower",
      returns: "text",
      parameters: [{ name: "str", column: true, value: "" }],
    },
    {
      value: "CONCAT",
      key: "sql.text.concat",
      returns: "text",
      parameters: [
        { name: "str1", column: true, value: "" },
        { name: "str2", column: true, value: "" },
      ],
    },
  ],
  other: [
    {
      value: "RAW",
      key: "db.generic.other.RAW",
      returns: "text",
      parameters: [{ name: "expression", column: false, value: "" }],
    },
  ],
};

describe("hr-report-model-utils (v2 Lossless & Portable Report Model)", () => {
  describe("buildReportModelFromReport & YAML/JSON serialization", () => {
    it("produces a concise, readable v2 Report Model significantly smaller than Report Spec", () => {
      const report = {
        metadata,
        reportInfo: { location: "", uuid: "", reportName: "Travel Spend Analysis" },
        selectedType: "Antcharts",
        combine: false,
        marksList: [{ value: "_all_", id: "m-all", subVizType: "bar" }],
        fields: [
          {
            id: "f1",
            addedAs: "column",
            alias: "destination",
            column: "travel_details.destination",
            columnID: "col-dest",
            groupBy: ["db.generic.groupBy.group"],
            orderBy: ["asc"],
          },
          {
            id: "f2",
            addedAs: "row",
            alias: "Total Cost",
            column: "travel_details.travel_cost",
            columnID: "col-cost",
            aggregate: ["db.generic.aggregate.sum"],
          },
          {
            id: "f3",
            addedAs: "column",
            alias: "Hidden Metric",
            column: "travel_details.travel_cost",
            columnID: "col-cost",
            hiddenIncludeInResultSet: true,
          },
        ],
        filters: [
          {
            uid: "flt-1",
            alias: "destination",
            column: "travel_details.destination",
            columnID: "col-dest",
            condition: "IS_ONE_OF",
            values: ["Paris", "Tokyo"],
          },
        ],
        options: { sample: "sample", limitBy: 100, prependTableNameToAlias: false },
        scripts: [{ id: "pre-fetch", value: 'setFilterExpression("destination")' }],
        properties: {
          title: { show: true, value: "Travel Spend by Destination" },
        },
        customChart: { code: "" },
      };

      const model = buildReportModelFromReport(report);
      expect(model.report).toEqual({ name: "Travel Spend Analysis" });
      expect(model.data).toEqual({
        source: "travel.metadata",
        location: "/meta",
        limit: 100,
      });
      expect(model.columns).toEqual([
        { field: "destination", sort: "asc" },
        { field: "travel_cost", as: "Hidden Metric", hidden: true, includeInResult: true, groupBy: false },
      ]);
      expect(model.rows).toEqual([
        { field: "travel_cost", as: "Total Cost", aggregation: "sum" },
      ]);
      expect(model.filters).toEqual([
        { field: "destination", operator: "in", values: ["Paris", "Tokyo"] },
      ]);
      expect(model.filterExpression).toEqual(["destination"]);
      expect(model.visualization).toEqual({
        type: "bar",
        title: "Travel Spend by Destination",
      });
      // No raw marksList, no db.generic.aggregate.* boilerplate, no exposed UUIDs, no unnecessary _preserve
      expect(model.marksList).toBeUndefined();
      expect(model.viz_model).toBeUndefined();
      expect(model.data_model).toBeUndefined();
      expect(model._preserve).toBeUndefined();

      const yamlText = serializeReportModel(report, "yaml");
      expect(yamlText).toContain("type: bar");
      expect(yamlText).toContain("aggregation: sum");
      expect(yamlText.length).toBeLessThan(JSON.stringify(report).length);
      expect(detectReportModelFormat(yamlText)).toBe("yaml");
      expect(detectReportModelFormat(serializeReportModel(report, "json"))).toBe("json");
    });

    it("returns empty {} for an empty report and omits default/unused properties", () => {
      const emptyReport = {
        metadata: { name: "HIUSER", tables: {} },
        reportInfo: { location: "", uuid: "", reportName: "Untitled 1" },
        selectedType: "",
        combine: false,
        marksList: [{ value: "_all_", id: "m-all", subVizType: "" }],
        fields: [],
        filters: [],
        options: { sample: "sample", limitBy: 1000, prependTableNameToAlias: false },
        scripts: [{ id: "pre-fetch", value: "" }],
        properties: {
          title: { show: false, value: "", padding: 0, fontSize: 32, alignment: "center", position: "top" },
          bar: { barType: "stacked", maxBarWidth: 180, autoFit: true },
        },
        analytics: [{ value: false, key: "subTotals", label: "Row Sub Totals" }],
        customChart: { selected: false, drawer: false, code: "", applied: false },
      };

      expect(buildReportModelFromReport(emptyReport)).toEqual({});
      expect(serializeReportModel(emptyReport, "yaml")).toBe("");
      expect(serializeReportModel(emptyReport, "json")).toBe("");
    });

    it("serializes dual-axis combine charts and full sample limitBy cleanly", () => {
      const report = {
        metadata,
        selectedType: "GridChart",
        combine: true,
        marksList: [
          { value: "_all_", subVizType: "bar" },
          { value: "Total Cost", subVizType: "line", seriesColor: "#FF0000" },
        ],
        fields: [],
        filters: [],
        options: { sample: "full", limitBy: 50 },
        scripts: [],
        properties: {},
      };

      const model = buildReportModelFromReport(report);
      expect(model.data.limit).toBe("full");
      expect(model.visualization).toEqual({
        type: "gridBar",
        dualAxis: true,
        series: [{ field: "Total Cost", type: "line", color: "#FF0000" }],
      });
    });
  });

  describe("parseReportModelText & shorthand BI input", () => {
    it("parses YAML, JSON, and { state } payloads, and rejects invalid/empty models", () => {
      expect(
        parseReportModelText(JSON.stringify({ state: { visualization: { type: "table" } } })),
      ).toEqual({ visualization: { type: "table" } });

      expect(
        parseReportModelText("visualization:\n  type: bar\ncolumns:\n  - destination"),
      ).toEqual({
        visualization: { type: "bar" },
        columns: ["destination"],
      });

      // Keeps ISO dates & Yes/No strings untouched via JSON_SCHEMA
      const yamlParsed = parseReportModelText(
        "filters:\n  - field: travel_date\n    operator: equals\n    values:\n      - 2025-05-01\n      - Yes\n      - No",
      );
      expect(yamlParsed.filters[0].values).toEqual(["2025-05-01", "Yes", "No"]);

      expect(() => parseReportModelText("{}")).toThrow();
      expect(() => parseReportModelText("[]")).toThrow();
      expect(() => parseReportModelText("")).toThrow();
    });

    it("transforms hand-written minimal BI shorthand YAML into canonical Report Spec", () => {
      const shorthandYaml = `
report:
  name: Travel Analysis
data:
  source: travel
dimensions:
  - destination
measures:
  - field: travel_cost
    aggregation: sum
filters:
  field: travel_date
  operator: equals
  value: "2025-01-01"
visualization:
  type: bar
  title: Travel Cost by Destination
`;
      const parsed = parseReportModelText(shorthandYaml);
      const validation = validateReportModelAgainstMetadata(parsed, { metadata });
      expect(validation.shouldFetch).toBe(true);

      const spec = transformReportModelToSpec(parsed, { id: "tab-shorthand", metadata });
      expect(spec.reportInfo.reportName).toBe("Travel Analysis");
      expect(spec.selectedType).toBe("Antcharts");
      expect(spec.marksList[0].subVizType).toBe("bar");
      expect(spec.properties.title).toEqual(
        expect.objectContaining({ show: true, value: "Travel Cost by Destination" }),
      );
      expect(spec.fields).toHaveLength(2);
      expect(spec.fields[0]).toEqual(
        expect.objectContaining({
          addedAs: "column",
          column: "travel_details.destination",
          groupBy: ["db.generic.groupBy.group"],
        }),
      );
      expect(spec.fields[1]).toEqual(
        expect.objectContaining({
          addedAs: "row",
          column: "travel_details.travel_cost",
          aggregate: ["db.generic.aggregate.sum"],
          floatingType: "",
        }),
      );
      expect(spec.filters[0]).toEqual(
        expect.objectContaining({
          column: "travel_details.travel_date",
          condition: "EQUALS",
          values: ["2025-01-01"],
          cascade: { isEnabled: false, filters: [], filtersCount: 0 },
        }),
      );
      expect(spec.filters[0].mapping.isEnabled).toBe(true);
    });
  });

  describe("Custom Measures (Measure Names & Measure Values / FRONTEND_CUSTOM_MEASURE_NAME)", () => {
    it("round-trips Measure Names & Values cleanly without SQL FRONTEND_CUSTOM_MEASURE_NAME or isEnabled issues", () => {
      const sourceTab = {
        id: "tab-1",
        metadata,
        selectedType: "Table",
        measures: {
          enable: true,
          fields: [
            {
              column: "frontend_custom_measure_name",
              alias: "Measure Name",
              genre: "custom-formula",
              custom_frontend_field: true,
              type: { dataType: "text" },
            },
            {
              column: "frontend_custom_measure_value",
              alias: "Measure Value",
              genre: "custom-formula",
              custom_frontend_field: true,
              type: { dataType: "numeric" },
            },
          ],
        },
        fields: [
          {
            id: "f-dest",
            addedAs: "column",
            alias: "destination",
            column: "travel_details.destination",
            columnID: "col-dest",
            groupBy: ["db.generic.groupBy.group"],
            floatingType: "discrete",
          },
          {
            id: "f-mname",
            addedAs: "column",
            custom: true,
            custom_frontend_field: true,
            genre: "custom-formula",
            column: "frontend_custom_measure_name",
            label: "Custom Column",
            alias: "Measure Name",
            floatingType: "discrete",
            type: { dataType: "text" },
          },
          {
            id: "f-mval",
            addedAs: "row",
            custom: true,
            custom_frontend_field: true,
            genre: "custom-formula",
            column: "frontend_custom_measure_value",
            label: "Custom Column",
            alias: "Measure Value",
            floatingType: "",
            type: { dataType: "numeric" },
          },
          {
            id: "f-mf-sum",
            addedAs: "measure_field",
            alias: "sum_travel_cost",
            column: "travel_details.travel_cost",
            columnID: "col-cost",
            aggregate: ["db.generic.aggregate.sum"],
            floatingType: "",
          },
          {
            id: "f-mf-avg",
            addedAs: "measure_field",
            alias: "avg_travel_cost",
            column: "travel_details.travel_cost",
            columnID: "col-cost",
            aggregate: ["db.generic.aggregate.avg"],
            floatingType: "",
          },
        ],
        marksList: [{ value: "_all_", id: "m1", subVizType: "" }],
        filters: [],
        properties: {},
      };

      const model = buildReportModelFromReport(sourceTab);
      expect(model.columns).toEqual([
        "destination",
        { name: "Measure Name", kind: "measureName" },
      ]);
      expect(model.rows).toEqual([
        { name: "Measure Value", kind: "measureValue" },
      ]);
      expect(model.measures).toEqual({
        enabled: true,
        items: [
          { field: "travel_cost", as: "sum_travel_cost", aggregation: "sum" },
          { field: "travel_cost", as: "avg_travel_cost", aggregation: "avg" },
        ],
      });

      // Copy YAML into a brand-new empty Tab 2
      const yamlStr = serializeReportModel(sourceTab, "yaml");
      const parsedInTab2 = parseReportModelText(yamlStr);
      const tab2Spec = transformReportModelToSpec(parsedInTab2, {
        id: "tab-2",
        metadata,
        fields: [],
        filters: [],
      });

      expect(tab2Spec.measures.enable).toBe(true);
      const mNameField = tab2Spec.fields.find((f) => f.column === "frontend_custom_measure_name");
      const mValField = tab2Spec.fields.find((f) => f.column === "frontend_custom_measure_value");
      expect(mNameField).toEqual(
        expect.objectContaining({
          addedAs: "column",
          custom: true,
          custom_frontend_field: true,
          genre: "custom-formula",
          floatingType: "discrete",
          groupBy: [],
          aggregate: [],
        }),
      );
      expect(mValField).toEqual(
        expect.objectContaining({
          addedAs: "row",
          custom: true,
          custom_frontend_field: true,
          genre: "custom-formula",
          floatingType: "",
          groupBy: [],
          aggregate: [],
        }),
      );
      expect(mNameField.id).not.toBe("f-mname");
      expect(mValField.id).not.toBe("f-mval");

      // Destination MUST remain grouped because measure_field items have aggregates!
      const destField = tab2Spec.fields.find((f) => f.alias === "destination");
      expect(destField.groupBy).toEqual(["db.generic.groupBy.group"]);

      // Measure items maintain exact order and get fresh UUIDs
      const measureFields = tab2Spec.fields.filter((f) => f.addedAs === "measure_field");
      expect(measureFields.map((f) => f.alias)).toEqual(["sum_travel_cost", "avg_travel_cost"]);
      expect(measureFields[0].id).not.toBe("f-mf-sum");
      expect(measureFields[1].id).not.toBe("f-mf-avg");

      // Verify SQL field list produced by generateReport logic never includes custom_frontend_field
      const sqlFields = tab2Spec.fields.filter((f) => !f.custom_frontend_field);
      expect(sqlFields.some((f) => /frontend_custom_measure/i.test(f.column))).toBe(false);
    });
  });

  describe("Database Function Parsing (nested, whitespace, renamed alias, RAW, invalidation)", () => {
    it("parses nested functions, whitespace in args, renamed aliases, and RAW expressions", () => {
      const nestedAst = parseDbFunctionExpression({
        expression: "CONCAT(UPPER(source), LOWER( destination ))",
        databaseFunctions: sampleDbFunctions,
        fields: [
          {
            column: "travel_details.source",
            alias: "Origin City",
            databaseName: "HIUSER",
            isView: false,
          },
        ],
        metadata,
      });

      expect(nestedAst.value).toBe("CONCAT");
      expect(nestedAst.parameters[0].value.value).toBe("UPPER");
      expect(nestedAst.parameters[0].value.parameters[0]).toEqual(
        expect.objectContaining({ column: true, value: "HIUSER.travel_details.source" }),
      );
      expect(nestedAst.parameters[1].value.value).toBe("LOWER");
      expect(nestedAst.parameters[1].value.parameters[0]).toEqual(
        expect.objectContaining({ column: true, value: "HIUSER.travel_details.destination" }),
      );

      const rawAst = parseDbFunctionExpression({
        expression: "RAW(SUM(travel_cost) OVER (PARTITION BY destination))",
        databaseFunctions: sampleDbFunctions,
        metadata,
      });
      expect(rawAst.value).toBe("RAW");
      expect(rawAst.parameters[0].value).toBe("SUM(travel_cost) OVER (PARTITION BY destination)");
    });

    it("invalidates preserved DB function AST when user edits function expression in Report Model", () => {
      const sourceReport = {
        metadata,
        databaseFunctions: sampleDbFunctions,
        selectedType: "Table",
        fields: [
          {
            id: "f-year",
            addedAs: "column",
            alias: "Travel Period",
            column: "travel_details.travel_date",
            columnID: "col-date",
            functionsDefinition: "YEAR(travel_date)",
            databaseFunction: {
              value: "YEAR",
              key: "sql.dateTime.year",
              parameters: [{ name: "datetime", column: true, value: "HIUSER.travel_details.travel_date" }],
            },
          },
        ],
        filters: [],
        marksList: [{ value: "_all_", subVizType: "" }],
        properties: {},
      };

      const model = buildReportModelFromReport(sourceReport);
      // Same expression reuses preserved AST
      const sameSpec = transformReportModelToSpec(model, {
        id: "tab-2",
        metadata,
        databaseFunctions: sampleDbFunctions,
      });
      expect(sameSpec.fields[0].databaseFunction.key).toBe("sql.dateTime.year");

      // User edits function in YAML to MONTH(travel_date) -> must re-parse instead of keeping stale YEAR AST!
      const editedModel = {
        ...model,
        columns: [{ ...model.columns[0], function: "MONTH(travel_date)" }],
      };
      const editedSpec = transformReportModelToSpec(editedModel, {
        id: "tab-2",
        metadata,
        databaseFunctions: sampleDbFunctions,
      });
      expect(editedSpec.fields[0].functionsDefinition).toBe("MONTH(travel_date)");
      expect(editedSpec.fields[0].databaseFunction.key).toBe("sql.dateTime.month");
    });
  });

  describe("Lossless Round-Trip & Cross-Tab Portability (Every Feature & Unknown Property)", () => {
    it("round-trips a full-featured complex report into an empty new tab with fresh UUIDs and zero lost state", () => {
      const complexTab1 = {
        id: "tab-1",
        metadata,
        databaseFunctions: sampleDbFunctions,
        reportInfo: { location: "", uuid: "", reportName: "Executive Travel Report" },
        selectedType: "GridChart",
        combine: true,
        activeMark: "mark-sum",
        version: 1,
        customFlagFromPlugin: { enabled: true, tier: "enterprise" },
        stylesId: "hi-report-tab1",
        styles: "#hi-report-tab1 .card { color: navy; }",
        savedStyles: "#hi-report-tab1 .card { color: navy; }",
        customStyles: "#hi-report-tab1 .extra { font-weight: 700; }",
        fields: [
          {
            id: "f-dest",
            addedAs: "column",
            alias: "Destination",
            label: "Destination",
            column: "travel_details.destination",
            columnID: "col-dest",
            groupBy: ["db.generic.groupBy.group"],
            orderBy: ["asc"],
            orderByColumn: true,
            showOrderByColumn: true,
            floatingType: "discrete",
            geographicType: "city",
          },
          {
            id: "f-custom-col",
            addedAs: "row",
            custom: true,
            genre: "custom-formula",
            alias: "Taxed Cost",
            label: "Custom Column",
            column: "travel_details.travel_cost * 1.18",
            type: { backendDataType: "java.lang.Double", dataType: "numeric" },
            aggregate: ["db.generic.aggregate.sum"],
            floatingType: "",
            applyBeforeAggregate: true,
          },
          {
            id: "f-hidden-row",
            addedAs: "row",
            alias: "Hidden Row Cost",
            column: "travel_details.travel_cost",
            columnID: "col-cost",
            hiddenIncludeInResultSet: true,
            aggregate: ["db.generic.aggregate.avg"],
          },
          {
            id: "f-color-mark",
            addedAs: "color",
            alias: "Origin",
            column: "travel_details.source",
            columnID: "col-src",
            floatingType: "discrete",
          },
          {
            id: "f-trend",
            addedAs: "trend_field",
            alias: "Trend Date",
            column: "travel_details.travel_date",
            columnID: "col-date",
          },
        ],
        marksList: [
          {
            value: "_all_",
            id: "m-all-1",
            subVizType: "bar",
            color: { fields: [{ id: "f-color-mark" }] },
            size: { fields: [] },
            label: { fields: [{ id: "f-dest" }] },
            tooltip: { fields: [] },
            shape: { fields: [] },
            detail: { fields: [] },
          },
          {
            value: "Taxed Cost",
            id: "mark-sum",
            subVizType: "line",
            seriesColor: "#112233",
            color: { fields: [] },
            size: { fields: [] },
            label: { fields: [] },
            tooltip: { fields: [] },
            shape: { fields: [] },
            detail: { fields: [] },
          },
        ],
        filters: [
          {
            uid: "flt-parent",
            alias: "Destination",
            column: "travel_details.destination",
            columnID: "col-dest",
            dataType: "text",
            condition: "IS_ONE_OF",
            values: ["Paris", "Tokyo"],
            cascade: { isEnabled: false, filters: [], filtersCount: 0 },
            mapping: { isEnabled: true, unique: false, orderBy: { display: "desc", value: "none" } },
          },
          {
            uid: "flt-child",
            alias: "Source",
            column: "travel_details.source",
            columnID: "col-src",
            dataType: "text",
            condition: "EQUALS",
            values: ["Delhi"],
            cascade: {
              isEnabled: true,
              filters: [{ uid: "flt-parent", condition: "AND" }],
              filtersCount: 1,
            },
            mapping: { isEnabled: true, unique: true, orderBy: { display: "asc", value: "none" } },
          },
          {
            uid: "flt-custom",
            alias: "Cost Bracket",
            column: "CASE WHEN travel_cost > 500 THEN 'High' ELSE 'Low' END",
            custom: true,
            dataType: "text",
            condition: "EQUALS",
            values: ["High"],
          },
        ],
        scripts: [
          { id: "pre-execution", value: "visualisation = 'GridChart';" },
          { id: "pre-fetch", value: "console.log('pre');\nsetFilterExpression(\"Destination AND Source\")" },
          { id: "post-fetch", value: "data = data.slice(0, 10);" },
          { id: "post-execution", value: "// done" },
        ],
        customScripts: [{ id: "custom-1", value: "alert(1)" }],
        selectedScript: "post-fetch",
        analytics: [{ value: true, key: "subTotals", label: "Row Sub Totals" }],
        referenceLineList: [
          { display: "All", id: "ref-all-1", referenceType: "Line", value: "500", enabled: true, isStatic: true },
          { display: "Taxed Cost", id: "f-custom-col", referenceType: "Band", value: "100", enabled: true, isStatic: false },
        ],
        properties: {
          title: { show: true, value: "Exec Travel", fontSize: 18 },
          format: {
            activeFieldId: "f-custom-col",
            formatFields: [{ id: "f-custom-col", values: { decimalPlace: 2, thousandSperator: true } }],
          },
          axisRange: {
            activeId: "f-custom-col",
            fields: [{ id: "f-custom-col", data: { minRange: 0, maxRange: 1000, dataType: "numeric" } }],
          },
          formatColor: {
            formatColorField: "f-custom-col",
            defaultColor: { r: 10, g: 20, b: 30, a: 1 },
          },
          chartTheme: { colorPalette: ["#112233"], paletteName: "Exec", enableCustomColors: true },
          customPluginProps: { watermark: "CONFIDENTIAL" },
        },
        chartColorPalette: { "Custom Colors": { Exec: ["#112233"] } },
        drillDown: true,
        drillThrough: true,
        drillThroughList: [
          {
            drillThroughId: "child-1",
            parameters: [{ uid: "child-p1", mappedColumnId: "f-dest" }],
          },
        ],
        interactiveMode: true,
        tableRecordsPerPage: 25,
        options: { sample: "sample", limitBy: 250, prependTableNameToAlias: true },
      };

      const yamlText = serializeReportModel(complexTab1, "yaml");
      const parsedInTab2 = parseReportModelText(yamlText);
      const tab2Empty = {
        id: "tab-2-uuid-9999",
        metadata,
        databaseFunctions: sampleDbFunctions,
        fields: [],
        filters: [],
        marksList: [{ value: "_all_", id: "tab2-m", subVizType: "" }],
        properties: {},
      };

      const tab2Spec = transformReportModelToSpec(parsedInTab2, tab2Empty);

      // Unknown top-level and property-level extensions preserved
      expect(tab2Spec.customFlagFromPlugin).toEqual({ enabled: true, tier: "enterprise" });
      expect(tab2Spec.properties.customPluginProps).toEqual({ watermark: "CONFIDENTIAL" });
      expect(tab2Spec.version).toBe(1);

      // Report name, chart type, combine, options
      expect(tab2Spec.reportInfo.reportName).toBe("Executive Travel Report");
      expect(tab2Spec.selectedType).toBe("GridChart");
      expect(tab2Spec.combine).toBe(true);
      expect(tab2Spec.options).toEqual({ sample: "sample", limitBy: 250, prependTableNameToAlias: true });

      // Shelf & non-shelf fields remapped with fresh UUIDs and preserving row hiddenIncludeInResultSet
      const newDest = tab2Spec.fields.find((f) => f.alias === "Destination");
      const newTaxed = tab2Spec.fields.find((f) => f.alias === "Taxed Cost");
      const newHiddenRow = tab2Spec.fields.find((f) => f.alias === "Hidden Row Cost");
      const newColorMark = tab2Spec.fields.find((f) => f.alias === "Origin");
      const newTrend = tab2Spec.fields.find((f) => f.addedAs === "trend_field");

      expect(newDest.id).not.toBe("f-dest");
      expect(newDest.orderBy).toEqual(["asc"]);
      expect(newDest.orderByColumn).toBe(true);
      expect(newDest.showOrderByColumn).toBe(true);
      expect(newDest.geographicType).toBe("city");

      expect(newTaxed.id).not.toBe("f-custom-col");
      expect(newTaxed.custom).toBe(true);
      expect(newTaxed.applyBeforeAggregate).toBe(true);
      expect(newTaxed.type).toEqual({ backendDataType: "java.lang.Double", dataType: "numeric" });

      expect(newHiddenRow.addedAs).toBe("row");
      expect(newHiddenRow.hiddenIncludeInResultSet).toBe(true);
      expect(newHiddenRow.hidden).toBe(false);

      expect(newColorMark.addedAs).toBe("color");
      expect(newTrend.alias).toBe("Trend Date");

      // MarksList + activeMark + property field IDs + drillThrough mappedColumnId all remapped to Tab 2 IDs!
      expect(tab2Spec.marksList[0].color.fields).toEqual([{ id: newColorMark.id }]);
      expect(tab2Spec.marksList[0].label.fields).toEqual([{ id: newDest.id }]);
      expect(tab2Spec.marksList[1].seriesColor).toBe("#112233");
      expect(tab2Spec.activeMark).toBe(tab2Spec.marksList[1].id);
      expect(tab2Spec.properties.format.activeFieldId).toBe(newTaxed.id);
      expect(tab2Spec.properties.format.formatFields[0].id).toBe(newTaxed.id);
      expect(tab2Spec.properties.axisRange.activeId).toBe(newTaxed.id);
      expect(tab2Spec.properties.axisRange.fields[0].id).toBe(newTaxed.id);
      expect(tab2Spec.properties.formatColor.formatColorField).toBe(newTaxed.id);
      expect(tab2Spec.drillThroughList[0].parameters[0].mappedColumnId).toBe(newDest.id);

      // Reference lines remapped
      expect(tab2Spec.referenceLineList.find((r) => r.display === "All").value).toBe("500");
      expect(tab2Spec.referenceLineList.find((r) => r.display === "Taxed Cost").id).toBe(newTaxed.id);

      // StylesId remapped to Tab 2 and CSS selectors rewritten
      expect(tab2Spec.stylesId).toBe("hi-report-tab");
      expect(tab2Spec.styles).toBe("#hi-report-tab .card { color: navy; }");
      expect(tab2Spec.customStyles).toBe("#hi-report-tab .extra { font-weight: 700; }");
      expect(hasModelRemappedReferences(parsedInTab2, tab2Spec)).toBe(true);

      // Pre-fetch custom code AND setFilterExpression both preserved
      const preFetch = tab2Spec.scripts.find((s) => s.id === "pre-fetch");
      expect(preFetch.value).toContain("console.log('pre')");
      expect(preFetch.value).toContain("setFilterExpression(\"Destination AND Source\")");
      expect(tab2Spec.selectedScript).toBe("post-fetch");
      expect(tab2Spec.customScripts).toEqual([{ id: "custom-1", value: "alert(1)" }]);

      // Filters hydrated with cascade UID remapping and mapping.isEnabled
      const tab2ParentFlt = tab2Spec.filters.find((f) => f.alias === "Destination");
      const tab2ChildFlt = tab2Spec.filters.find((f) => f.alias === "Source");
      const tab2CustomFlt = tab2Spec.filters.find((f) => f.alias === "Cost Bracket");
      expect(tab2ParentFlt.uid).not.toBe("flt-parent");
      expect(tab2ParentFlt.mapping.unique).toBe(false);
      expect(tab2ChildFlt.cascade).toEqual({
        isEnabled: true,
        filters: [{ uid: tab2ParentFlt.uid, condition: "AND" }],
        filtersCount: 1,
      });
      expect(tab2CustomFlt.custom).toBe(true);
      expect(tab2CustomFlt.cascade.isEnabled).toBe(false);
      expect(tab2CustomFlt.mapping.isEnabled).toBe(true);
    });

    it("supports every Helical Reports visualization type bijectively", () => {
      const cases = [
        { selectedType: "Table", subVizType: "", expectedType: "table" },
        { selectedType: "S2Chart", subVizType: "Column", expectedType: "gridTable" },
        { selectedType: "Antcharts", subVizType: "bar", expectedType: "bar" },
        { selectedType: "Antcharts", subVizType: "line", expectedType: "line" },
        { selectedType: "Antcharts", subVizType: "area", expectedType: "area" },
        { selectedType: "Antcharts", subVizType: "point", expectedType: "point" },
        { selectedType: "Antcharts", subVizType: "arc", expectedType: "pie" },
        { selectedType: "Antcharts", subVizType: "doughnut", expectedType: "doughnut" },
        { selectedType: "Antcharts", subVizType: "waterfall", expectedType: "waterfall" },
        { selectedType: "Antcharts", subVizType: "radar", expectedType: "radar" },
        { selectedType: "Antcharts", subVizType: "progress", expectedType: "progress" },
        { selectedType: "Antcharts", subVizType: "relation", expectedType: "relation" },
        { selectedType: "Antcharts", subVizType: "calendar", expectedType: "calendar" },
        { selectedType: "Antcharts", subVizType: "text", expectedType: "wordCloud" },
        { selectedType: "GridChart", subVizType: "bar", expectedType: "gridBar" },
        { selectedType: "GridChart", subVizType: "tick", expectedType: "gridTick" },
        { selectedType: "GridChart", subVizType: "heatmap", expectedType: "gridHeatmap" },
        { selectedType: "Card", subVizType: "bar", expectedType: "card" },
        { selectedType: "Card", subVizType: "table", expectedType: "trendCard" },
        { selectedType: "MapChart", subVizType: "point", expectedType: "map" },
        { selectedType: "MapChart", subVizType: "line", expectedType: "mapLine" },
        { selectedType: "MapChart", subVizType: "heatmap", expectedType: "mapHeatmap" },
        { selectedType: "VF", subVizType: "point", expectedType: "vf" },
        { selectedType: "SyncChart", subVizType: "Column", expectedType: "pivot" },
      ];

      cases.forEach(({ selectedType, subVizType, expectedType }) => {
        const model = buildReportModelFromReport({
          metadata,
          selectedType,
          marksList: [{ value: "_all_", id: "m1", subVizType }],
          fields: [{ id: "f1", addedAs: "column", alias: "destination", column: "travel_details.destination", columnID: "col-dest" }],
          filters: [],
          properties: {},
        });
        expect(model.visualization.type).toBe(expectedType);

        const rebuilt = transformReportModelToSpec(model, { metadata });
        expect(rebuilt.selectedType).toBe(selectedType);
        expect(rebuilt.marksList[0].subVizType).toBe(
          selectedType === "Table" ? "" : selectedType === "S2Chart" || selectedType === "SyncChart" ? subVizType : subVizType.toLowerCase(),
        );
      });
    });
  });

  describe("Legacy Instant BI compatibility & Dependency Resolution", () => {
    it("accepts legacy Instant BI viz_model/data_model and resolves Metadata & Cube dependencies", async () => {
      const legacyModel = {
        viz_model: {
          data: { columns: ["destination"] },
          chart: { mark: "Chart", viz: "bar" },
        },
        data_model: {
          location: "/cubes",
          cube: { location: "/cubes", fileName: "Travel.cube" },
          columns: [{ alias: "destination", column: { id: "col-dest", name: "travel_details.destination" } }],
        },
      };
      expect(isLegacyReportModel(legacyModel)).toBe(true);
      expect(getModelDataSourceRef(legacyModel)).toEqual(
        expect.objectContaining({ isCube: true, location: "/cubes", fileName: "Travel.cube" }),
      );

      let storeReport = { id: "cube-tab", metadata: null, isCube: false };
      const mockOpenCube = jest.fn(async (cubeArg) => {
        storeReport = {
          ...storeReport,
          isCube: true,
          cube: cubeArg,
          metadata,
        };
      });
      const mockDispatch = (fn) => {
        if (typeof fn === "function") {
          return fn(mockDispatch, () => ({ hreport: { present: { reports: [storeReport] } } }));
        }
        return fn;
      };

      const depRes = await resolveReportModelDependencies({
        parsedModel: legacyModel,
        activeReport: storeReport,
        dispatch: mockDispatch,
        reportId: "cube-tab",
        loaders: { openCube: mockOpenCube, openMetadata: jest.fn() },
      });
      expect(depRes.error).toBe(false);
      expect(depRes.metadataSwitched).toBe(true);
      expect(depRes.report.isCube).toBe(true);
      expect(mockOpenCube).toHaveBeenCalledTimes(1);

      const spec = transformReportModelToSpec(legacyModel, depRes.report, {
        metadataSwitched: depRes.metadataSwitched,
      });
      expect(spec.selectedType).toBe("Antcharts");
      expect(spec.marksList[0].subVizType).toBe("bar");
      expect(spec.fields[0].column).toBe("travel_details.destination");
    });

    it("excludes Instant BI interactions from the Report Model YAML without touching the stored JSON", () => {
      const instantBiModel = {
        viz_model: {
          data: { columns: [], rows: ["Travel Cost"] },
          chart: { mark: "Card", viz: "kpi" },
        },
        data_model: {
          location: "/meta",
          columns: [{ alias: "Travel Cost", column: { id: "col-cost", name: "travel_details.travel_cost" } }],
        },
        interactions: { selectedType: "Card", subVizType: "kpi", dualaxis: false },
        theme: { palette: "ocean" },
      };
      const storedSnapshot = JSON.parse(JSON.stringify(instantBiModel));
      const report = {
        metadata,
        selectedType: "Card",
        marksList: [{ value: "_all_", id: "m-all", subVizType: "kpi" }],
        fields: [
          {
            id: "f1",
            addedAs: "row",
            alias: "Travel Cost",
            column: "travel_details.travel_cost",
            columnID: "col-cost",
            aggregate: ["db.generic.aggregate.sum"],
          },
        ],
        instantSemantic: { reportModel: instantBiModel },
      };

      const withBase = buildReportModelFromReport(report, instantBiModel);
      const { instantSemantic, ...reportWithoutInstantBi } = report;
      const withoutBase = buildReportModelFromReport(reportWithoutInstantBi);

      expect(withBase).not.toHaveProperty("interactions");
      expect(serializeReportModel(report, "yaml")).not.toMatch(/interactions/);
      expect(withBase.theme).toEqual({ palette: "ocean" });
      expect(withBase.data).toEqual(withoutBase.data);
      expect(withBase.columns).toEqual(withoutBase.columns);
      expect(withBase.rows).toEqual(withoutBase.rows);
      expect(withBase.visualization).toEqual(withoutBase.visualization);
      expect(instantBiModel).toEqual(storedSnapshot);
    });

    it("returns meaningful error when metadata fails to load or is missing", async () => {
      const noMetaRes = await resolveReportModelDependencies({
        parsedModel: { columns: ["destination"] },
        activeReport: { id: "empty-tab", metadata: null },
        dispatch: jest.fn(),
      });
      expect(noMetaRes.error).toBe(true);
      expect(noMetaRes.errorMessage).toBeTruthy();

      const failedMetaRes = await resolveReportModelDependencies({
        parsedModel: { data: { source: "missing.metadata", location: "/bad" }, columns: ["destination"] },
        activeReport: { id: "empty-tab", metadata: null },
        dispatch: jest.fn(),
        loaders: { openMetadata: jest.fn(async () => ({ error: true })) },
      });
      expect(failedMetaRes.error).toBe(true);
      expect(failedMetaRes.errorMessage).toContain("missing.metadata");
    });

    it("hydrates empty report shell via applyModelToEmptyReport", () => {
      const emptyApplied = applyModelToEmptyReport({ id: "t1", metadata }, { visualization: { type: "pie" } });
      expect(emptyApplied.selectedType).toBe("Antcharts");
      expect(emptyApplied.marksList[0].subVizType).toBe("arc");
    });

    it("recomputes relative date filters and keeps legacy parseDbFunc fallback working", () => {
      const mockRelativeHelpers = {
        defaultAnchor: () => ({ active: 0 }),
        getDateFromValue: (token) => (token === "last_7_days" ? { amount: 7, unit: "days" } : null),
        getRelativeAnchor: (parts) => ({ last: parts.amount, unit: parts.unit }),
        compareObjects: (a, b) => ({ ...a, ...b }),
        getRelativeDateFromValue: (_tokens, cfg) => (cfg?.anchor?.active === 6 ? ["2026-11-24", "2026-12-01"] : []),
      };

      const model = {
        columns: [{ field: "travel_date", as: "created_year", function: "YEAR(travel_date)" }],
        filters: [
          {
            field: "travel_date",
            operator: "between",
            relative: true,
            values: ["last_7_days", "to_date"],
          },
        ],
      };

      const spec = transformReportModelToSpec(
        model,
        { id: "tab-rel", metadata, databaseFunctions: sampleDbFunctions },
        { parseDbFunc: parseDbFuncString, relativeDateHelpers: mockRelativeHelpers },
      );

      expect(spec.fields[0].functionsDefinition).toBe("YEAR(travel_date)");
      expect(spec.fields[0].databaseFunction.key).toBe("sql.dateTime.year");
      expect(spec.filters[0].isRelative).toBe(true);
      expect(spec.filters[0].relativeValues).toEqual(["last_7_days", "to_date"]);
      expect(spec.filters[0].anchor).toEqual(expect.objectContaining({ active: 6, last: 7, unit: "days" }));
      expect(spec.filters[0].values).toEqual(["2026-11-24", "2026-12-01"]);
    });

    it("detects metadata mismatch on data.source name or missing columns", () => {
      const wrongSource = validateReportModelAgainstMetadata(
        { data: { source: "OtherMeta" }, columns: ["destination"] },
        { metadata },
      );
      expect(wrongSource.reason).toBe("metadata-mismatch");

      const wrongCol = validateReportModelAgainstMetadata(
        { columns: ["nonexistent_col"] },
        { metadata },
      );
      expect(wrongCol.reason).toBe("metadata-mismatch");
      expect(wrongCol.message).toBe(METADATA_MISMATCH_MESSAGE);
    });
  });

  describe("Cross-Tab Copy-Paste Regressions (Screenshot, Encodings, UUIDs, DB Functions, Filters, Multi-Conn)", () => {
    it("reconstructs Screenshot 1 & 2 scenario: color mark groupBy and formatColor.dataColors tuples without SQL GROUP BY errors", () => {
      const travelMeta = {
        name: "HIUSER",
        metadataDir: "0007",
        metadataName: "Metadata_1",
        tables: {
          travel_details: {
            name: "travel_details",
            alias: "travel_details",
            columns: {
              booking_platform: { id: "c-bp", name: "booking_platform", alias: "booking_platform", type: { VARCHAR: "text" } },
              destination_id: { id: "c-did", name: "destination_id", alias: "destination_id", type: { INTEGER: "numeric" } },
              travel_type: { id: "c-tt", name: "travel_type", alias: "travel_type", type: { VARCHAR: "text" } },
            },
          },
          trvel_view: {
            name: "trvel_view",
            alias: "trvel_view",
            type: "view",
            columns: {
              booking_platform: { id: "v-bp", name: "booking_platform", alias: "booking_platform", type: { VARCHAR: "text" } },
              travel_type: { id: "v-tt", name: "travel_type", alias: "travel_type", type: { VARCHAR: "text" } },
            },
          },
        },
      };

      const tab1 = {
        id: "tab-1",
        metadata: travelMeta,
        selectedType: "GridChart",
        combine: false,
        marksList: [
          {
            value: "_all_",
            id: "m-all",
            subVizType: "bar",
            color: { fields: [{ id: "f-tt" }] },
            size: { fields: [] },
            label: { fields: [] },
            tooltip: { fields: [] },
            shape: { fields: [] },
            detail: { fields: [] },
          },
        ],
        fields: [
          {
            id: "f-bp",
            addedAs: "column",
            alias: "booking_platform",
            column: "travel_details.booking_platform",
            columnID: "c-bp",
            groupBy: ["db.generic.groupBy.group"],
            floatingType: "discrete",
          },
          {
            id: "f-did",
            addedAs: "row",
            alias: "sum_destination_id",
            column: "travel_details.destination_id",
            columnID: "c-did",
            aggregate: ["db.generic.aggregate.sum"],
            orderBy: ["asc"],
            floatingType: "",
          },
          {
            id: "f-tt",
            addedAs: "color",
            alias: "travel_type",
            column: "travel_details.travel_type",
            columnID: "c-tt",
            groupBy: ["db.generic.groupBy.group"],
            floatingType: "discrete",
          },
        ],
        filters: [
          {
            uid: "flt-bp",
            alias: "booking_platform",
            column: "travel_details.booking_platform",
            columnID: "c-bp",
            condition: "IS_ONE_OF",
            values: [],
            groupBy: ["db.generic.groupBy.group"],
          },
        ],
        properties: {
          title: { show: true, value: "Post Execution-Set title to the report" },
          legend: { legendPosition: "bottom" },
          formatColor: {
            dataColors: [
              ["formatColorField", ""],
              ["formatColorStyle", ""],
            ],
            formatColorField: "",
            formatColorStyle: "",
          },
        },
        options: { sample: "sample", limitBy: 20, prependTableNameToAlias: true },
        scripts: [],
      };

      const yamlText = serializeReportModel(tab1, "yaml");
      const parsed = parseReportModelText(yamlText);
      expect(parsed.visualization.colors.conditional.dataColors).toEqual([
        ["formatColorField", ""],
        ["formatColorStyle", ""],
      ]);
      expect(parsed.visualization.encodings.color).toBe("travel_details.travel_type");

      const tab2Spec = transformReportModelToSpec(parsed, {
        id: "tab-2",
        metadata: travelMeta,
        fields: [],
        filters: [],
      });

      const tab2ColorField = tab2Spec.fields.find((f) => f.addedAs === "color");
      expect(tab2ColorField).toBeDefined();
      expect(tab2ColorField.column).toBe("travel_details.travel_type");
      expect(tab2ColorField.groupBy).toEqual(["db.generic.groupBy.group"]);
      expect(tab2Spec.marksList[0].color.fields).toEqual([{ id: tab2ColorField.id }]);
      expect(tab2Spec.properties.formatColor.dataColors).toEqual([
        ["formatColorField", ""],
        ["formatColorStyle", ""],
      ]);
      expect(tab2Spec.filters[0].groupBy).toEqual(["db.generic.groupBy.group"]);
    });

    it("preserves per-series encoding fields, explicit groupBy: false on marks, mark aggregates, and shelf/mark alias collisions", () => {
      const tab1 = {
        id: "tab-1",
        metadata,
        databaseFunctions: sampleDbFunctions,
        selectedType: "GridChart",
        combine: true,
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
            id: "f-sum-cost",
            addedAs: "row",
            alias: "sum_travel_cost",
            column: "travel_details.travel_cost",
            columnID: "col-cost",
            aggregate: ["db.generic.aggregate.sum"],
          },
          {
            id: "f-series-tooltip",
            addedAs: "tooltip",
            alias: "upper_source",
            column: "travel_details.source",
            columnID: "col-src",
            functionsDefinition: "UPPER(source)",
            databaseFunction: {
              value: "UPPER",
              key: "sql.text.upper",
              parameters: [{ name: "str", column: true, value: "HIUSER.travel_details.source" }],
            },
            groupBy: [], // explicitly NOT grouped despite aggregate on row
          },
          {
            id: "f-dedicated-dest-color",
            addedAs: "color",
            alias: "destination", // collides with shelf alias!
            column: "travel_details.destination",
            columnID: "col-dest",
            groupBy: ["db.generic.groupBy.group"],
          },
        ],
        marksList: [
          {
            value: "_all_",
            id: "m-all",
            subVizType: "bar",
            color: { fields: [{ id: "f-dedicated-dest-color" }] },
            size: { fields: [] },
            label: { fields: [] },
            tooltip: { fields: [] },
            shape: { fields: [] },
            detail: { fields: [] },
          },
          {
            value: "sum_travel_cost",
            id: "f-sum-cost",
            subVizType: "line",
            color: { fields: [] },
            size: { fields: [] },
            label: { fields: [] },
            tooltip: { fields: [{ id: "f-series-tooltip" }] },
            shape: { fields: [] },
            detail: { fields: [] },
          },
        ],
        filters: [],
        properties: {},
      };

      const model = buildReportModelFromReport(tab1);
      const tab2Spec = transformReportModelToSpec(
        parseReportModelText(serializeReportModel(tab1, "json")),
        { id: "tab-2", metadata, databaseFunctions: sampleDbFunctions },
        { metadataSwitched: true, switchedFromDifferentMetadata: false },
      );

      const tab2Tooltip = tab2Spec.fields.find((f) => f.addedAs === "tooltip");
      expect(tab2Tooltip).toBeDefined();
      expect(tab2Tooltip.groupBy).toEqual([]); // explicit groupBy: false preserved
      expect(tab2Tooltip.databaseFunction.key).toBe("sql.text.upper");
      const tab2SeriesMark = tab2Spec.marksList.find((m) => m.value === "sum_travel_cost");
      expect(tab2SeriesMark.tooltip.fields).toEqual([{ id: tab2Tooltip.id }]);

      const tab2DedicatedColor = tab2Spec.fields.find((f) => f.addedAs === "color");
      expect(tab2DedicatedColor).toBeDefined();
      expect(tab2DedicatedColor.id).not.toBe(tab2Spec.fields.find((f) => f.addedAs === "column").id);
      expect(tab2Spec.marksList[0].color.fields).toEqual([{ id: tab2DedicatedColor.id }]);
      expect(model.visualization.series[0].encodings.tooltip).toEqual(
        expect.objectContaining({ field: "source", as: "upper_source", function: "UPPER(source)", groupBy: false }),
      );
    });

    it("remaps all embedded field UUIDs without leaking source IDs across tabs", () => {
      const tab1 = {
        id: "tab-1",
        metadata,
        selectedType: "Antcharts",
        marksList: [{ value: "_all_", id: "m1", subVizType: "progress" }],
        fields: [
          {
            id: "orig-dest-uuid",
            addedAs: "column",
            alias: "destination",
            column: "travel_details.destination",
            columnID: "col-dest",
            groupBy: ["db.generic.groupBy.group"],
          },
          {
            id: "orig-cost-uuid",
            addedAs: "row",
            alias: "sum_travel_cost",
            column: "travel_details.travel_cost",
            columnID: "col-cost",
            aggregate: ["db.generic.aggregate.sum"],
          },
        ],
        filters: [],
        properties: {
          format: {
            activeFieldId: "orig-cost-uuid",
            formatFields: [
              {
                id: "orig-cost-uuid",
                values: { field: "orig-cost-uuid", decimalPlace: 0, thousandSperator: false, isApplyClicked: true },
              },
            ],
          },
          axisRange: {
            activeId: "orig-cost-uuid",
            fields: [
              {
                id: "orig-cost-uuid",
                data: { applyRangeOn: "orig-cost-uuid", minRange: 0, maxRange: 500, dataType: "numeric" },
              },
            ],
          },
          formatColor: {
            formatColorField: "orig-cost-uuid",
            dataColors: [
              ["formatColorField", "orig-cost-uuid"],
              ["formatColorStyle", "gradient"],
            ],
          },
          progress: {
            isStatic: false,
            target: "orig-cost-uuid",
          },
        },
        drillThrough: true,
        drillThroughList: [
          {
            drillThroughId: "child-1",
            parameters: [{ uid: "p1", mappedColumnId: "orig-dest-uuid" }],
          },
        ],
      };

      const yamlStr = serializeReportModel(tab1, "yaml");
      expect(yamlStr).not.toContain("orig-cost-uuid");
      expect(yamlStr).not.toContain("orig-dest-uuid");

      const tab2Spec = transformReportModelToSpec(parseReportModelText(yamlStr), {
        id: "tab-2",
        metadata,
        fields: [],
        filters: [],
      });
      const newDest = tab2Spec.fields.find((f) => f.alias === "destination");
      const newCost = tab2Spec.fields.find((f) => f.alias === "sum_travel_cost");

      expect(newCost.id).not.toBe("orig-cost-uuid");
      expect(newDest.id).not.toBe("orig-dest-uuid");
      expect(tab2Spec.properties.format.formatFields[0].id).toBe(newCost.id);
      expect(tab2Spec.properties.format.formatFields[0].values.field).toBe(newCost.id);
      expect(tab2Spec.properties.format.formatFields[0].values.thousandSperator).toBe(false);
      expect(tab2Spec.properties.axisRange.fields[0].id).toBe(newCost.id);
      expect(tab2Spec.properties.axisRange.fields[0].data.applyRangeOn).toBe(newCost.id);
      expect(tab2Spec.properties.formatColor.dataColors).toEqual([
        ["formatColorField", newCost.id],
        ["formatColorStyle", "gradient"],
      ]);
      expect(tab2Spec.properties.progress.target).toBe(newCost.id);
      expect(tab2Spec.drillThroughList[0].parameters[0].mappedColumnId).toBe(newDest.id);
    });

    it("preserves boolean/empty filter values, HAVING-only filterExpression, measures.enabled: false, rangeSelectionToggole: false, and custom relative anchor", () => {
      const tab1 = {
        id: "tab-1",
        metadata,
        selectedType: "Table",
        marksList: [{ value: "_all_", subVizType: "" }],
        measures: { enable: false, fields: [] },
        fields: [
          {
            id: "f-m",
            addedAs: "measure_field",
            alias: "sum_travel_cost",
            column: "travel_details.travel_cost",
            columnID: "col-cost",
            aggregate: ["db.generic.aggregate.sum"],
          },
          {
            id: "f-cont",
            addedAs: "column",
            alias: "travel_cost",
            column: "travel_details.travel_cost",
            columnID: "col-cost",
            floatingType: "continous",
            showOrderByColumn: true,
            orderByColumn: false,
          },
          {
            id: "f-renamed-agg",
            addedAs: "row",
            alias: "travel_cost",
            column: "travel_details.travel_cost",
            columnID: "col-cost",
            aggregate: ["db.generic.aggregate.sum"],
          },
        ],
        filters: [
          {
            uid: "flt-bool",
            alias: "is_active",
            column: "travel_details.destination",
            columnID: "col-dest",
            condition: "EQUALS",
            values: [false],
            rangeSelectionToggole: false,
          },
          {
            uid: "flt-empty",
            alias: "destination_2",
            column: "travel_details.destination",
            columnID: "col-dest",
            condition: "EQUALS",
            values: [""],
          },
          {
            uid: "flt-rel",
            alias: "travel_date",
            column: "travel_details.travel_date",
            columnID: "col-date",
            dataType: "dateTime",
            condition: "IS_BETWEEN",
            isRelative: true,
            relativeValues: ["last_7_days", "to_date"],
            values: ["2026-11-24", "2026-12-01"],
            anchor: {
              anchorDate: "2026-12-01 00:00:00",
              isAnchor: true,
              active: 6,
              relativePart: "days",
              value: 7,
              direction: "last",
            },
          },
        ],
        scripts: [{ id: "pre-fetch", value: 'setFilterExpression("", "sum_travel_cost > 100")' }],
        referenceLineList: [
          { display: "All", id: "r-all", referenceType: "Line", value: 0, enabled: false, isStatic: true },
        ],
        properties: {},
      };

      const yamlStr = serializeReportModel(tab1, "yaml");
      const parsed = parseReportModelText(yamlStr);
      expect(parsed.measures.enabled).toBe(false);
      expect(parsed.filterExpression).toEqual(["", "sum_travel_cost > 100"]);
      expect(parsed.filters[0].values).toEqual([false]);
      expect(parsed.filters[1].values).toEqual([""]);

      // Apply onto a non-empty Tab 2 that already has one filter on col-dest -> duplicate filter gets fresh distinct uid
      const tab2Spec = transformReportModelToSpec(parsed, {
        id: "tab-2",
        metadata,
        fields: [],
        filters: [{ uid: "existing-uid", alias: "is_active", columnID: "col-dest" }],
      });

      expect(tab2Spec.measures.enable).toBe(false);
      expect(tab2Spec.filters[0].values).toEqual([false]);
      expect(tab2Spec.filters[0].rangeSelectionToggole).toBe(false);
      expect(tab2Spec.filters[1].values).toEqual([""]);
      expect(tab2Spec.filters[1].uid).not.toBe(tab2Spec.filters[0].uid);
      expect(tab2Spec.filters[2].anchor.anchorDate).toBe("2026-12-01 00:00:00");
      expect(tab2Spec.filters[2].values).toEqual(["2026-11-24", "2026-12-01"]);
      expect(tab2Spec.scripts.find((s) => s.id === "pre-fetch").value).toContain(
        'setFilterExpression("", "sum_travel_cost > 100")',
      );
      expect(tab2Spec.fields.find((f) => f.addedAs === "column").floatingType).toBe("continous");
      expect(tab2Spec.fields.find((f) => f.addedAs === "column").showOrderByColumn).toBe(true);
      expect(tab2Spec.fields.find((f) => f.addedAs === "row").alias).toBe("travel_cost");
      expect(tab2Spec.referenceLineList.find((r) => r.display === "All").value).toBe(0);
    });

    it("resolves 3-part db.table.column args, multi-connection tables, root metadata location, and cube dir/file", async () => {
      const multiConnMeta = {
        name: "MainDB",
        metadataDir: "",
        metadataName: "root_meta",
        tables: {
          orders: {
            name: "orders",
            alias: "orders",
            dataSourceName: "ConnA",
            databaseName: "ConnA",
            columns: {
              amount: { id: "col-a", name: "amount", alias: "amount", type: { INTEGER: "numeric" } },
            },
          },
          orders_mc: {
            name: "orders",
            alias: "orders_connB",
            dataSourceName: "ConnB",
            databaseName: "ConnB",
            isMultiConnection: true,
            columns: {
              amount: { id: "col-b", name: "amount", alias: "amount_b", type: { INTEGER: "numeric" } },
            },
          },
        },
      };

      const ast3Part = parseDbFunctionExpression({
        expression: "UPPER(HIUSER.travel_details.destination)",
        databaseFunctions: sampleDbFunctions,
        metadata,
      });
      expect(ast3Part.parameters[0]).toEqual(
        expect.objectContaining({ column: true, value: "HIUSER.travel_details.destination" }),
      );

      const mcReport = {
        id: "tab-mc",
        metadata: multiConnMeta,
        selectedType: "Table",
        marksList: [{ value: "_all_", subVizType: "" }],
        fields: [
          {
            id: "f-mc",
            addedAs: "column",
            alias: "amount_b",
            column: "orders.amount",
            columnID: "col-b",
            databaseName: "ConnB",
            columnDatabase: "ConnB",
          },
        ],
        filters: [],
        properties: {},
      };
      const mcModel = buildReportModelFromReport(mcReport);
      expect(mcModel.data.source).toBe("root_meta.metadata");
      const mcSpec = transformReportModelToSpec(mcModel, { id: "tab-mc-2", metadata: multiConnMeta });
      expect(mcSpec.fields[0].columnID).toBe("col-b");
      expect(mcSpec.fields[0].databaseName).toBe("ConnB");

      // Root-folder metadata (location: "") triggers openMetadata when target tab has no metadata
      const rootMetaModel = {
        data: { source: "root_meta.metadata", location: "" },
        columns: ["amount"],
        visualization: { type: "table" },
      };
      expect(validateReportModelAgainstMetadata(rootMetaModel, { metadata: null }).reason).toBe("matched");
      const mockOpenMeta = jest.fn(async () => ({ error: false, metadata: multiConnMeta, funcs: {} }));
      const rootDepRes = await resolveReportModelDependencies({
        parsedModel: rootMetaModel,
        activeReport: { id: "empty", metadata: null },
        loaders: { openMetadata: mockOpenMeta },
      });
      expect(rootDepRes.error).toBe(false);
      expect(rootDepRes.switchedFromDifferentMetadata).toBe(false);
      expect(mockOpenMeta).toHaveBeenCalledWith({ location: "", metadataFileName: "root_meta.metadata" }, null);

      // openCube receives dir & file alongside location & fileName
      let cubeStoreReport = { id: "cube-tab", metadata: null, isCube: false };
      const mockOpenCube = jest.fn(async (cubeArg) => {
        cubeStoreReport = { ...cubeStoreReport, isCube: true, cube: cubeArg, metadata };
      });
      await resolveReportModelDependencies({
        parsedModel: { data: { source: "Travel.cube", location: "/cubes", type: "cube" }, columns: ["destination"] },
        activeReport: cubeStoreReport,
        dispatch: (fn) => (typeof fn === "function" ? fn(() => {}, () => ({ hreport: { present: { reports: [cubeStoreReport] } } })) : fn),
        reportId: "cube-tab",
        loaders: { openCube: mockOpenCube },
      });
      expect(mockOpenCube).toHaveBeenCalledWith(
        expect.objectContaining({ location: "/cubes", fileName: "Travel.cube", dir: "/cubes", file: "Travel.cube" }),
        expect.any(Function),
      );
    });
  });

  describe("Size reduction and lossless reconstruction", () => {
    it("compresses 5000+ line drillThrough saveData + auto-format presets into < 45 lines YAML and reconstructs identically across tabs", () => {
      const parentId = "f1d95b4a-7154-413d-9fa6-246567ac752b";
      const childId = "8c0d5057-e660-4456-9cc0-d57fd67da7df";
      const fullParentMetadata = {
        ...metadata,
        classifier: "db.generic",
        metadataName: "Metadata_1",
        metadataDir: "0007",
      };
      const fakeSaveDataBlob = {
        id: parentId,
        mode: "create",
        active: true,
        metadata: fullParentMetadata,
        functions: { "db.generic.aggregate.sum": "sum" },
        databaseFunctions: sampleDbFunctions,
        dateFunctions: { dateTime: [{ value: "YEAR", part: "year" }] },
        reportData: {
          metadata: [{ 1: { name: "destination", type: "text" } }, { rows: 3 }],
          databaseFunctions: sampleDbFunctions,
          dateFunctions: { dateTime: [{ value: "YEAR", part: "year" }] },
          data: [{ destination: "Paris", sum_travel_cost: 5000 }],
          user: { name: "hiadmin" },
        },
        properties: {
          bar: { barType: "stacked", maxBarWidth: 180, autoFit: true },
          legend: { legendPosition: "right" },
        },
      };

      const parentReport = {
        id: parentId,
        metadata: fullParentMetadata,
        databaseFunctions: sampleDbFunctions,
        reportInfo: { location: "", uuid: "", reportName: "Parent  Report" },
        selectedType: "GridChart",
        combine: false,
        activeDrillthroughId: null,
        fromDrillThrough: false,
        childReportLoading: false,
        stylesId: "hi-report-f1d95b4a",
        styles: "",
        savedStyles: "",
        customStyles: "",
        marksList: [{ value: "_all_", id: "mark-all-1", subVizType: "bar" }],
        fields: [
          {
            id: "f-dest-1",
            addedAs: "column",
            alias: "destination",
            label: "destination",
            column: "travel_details.destination",
            columnID: "col-dest",
            groupBy: ["db.generic.groupBy.group"],
            floatingType: "discrete",
            type: { dataType: "text", backendDataType: "VARCHAR" },
          },
          {
            id: "f-cost-1",
            addedAs: "row",
            alias: "sum_travel_cost",
            label: "sum_travel_cost",
            column: "travel_details.travel_cost",
            columnID: "col-cost",
            aggregate: ["db.generic.aggregate.sum"],
            floatingType: "",
            type: { dataType: "numeric", backendDataType: "INTEGER" },
          },
        ],
        filters: [],
        properties: {
          format: {
            formatFields: [
              {
                id: "f-cost-1",
                values: {
                  thousandSperator: true,
                  decimalPlace: 0,
                  prefix: "",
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
            ],
            formatDatatype: "",
            activeFieldId: "",
            showAll: false,
          },
        },
        interactiveMode: true,
        drillDown: false,
        drillThrough: true,
        drillThroughList: [
          {
            drillThroughId: parentId,
            saveData: fakeSaveDataBlob,
            parameters: [],
            root: true,
            active: true,
          },
          {
            drillThroughId: childId,
            saveData: { ...fakeSaveDataBlob, id: childId },
            reportInfo: { location: "0007", uuid: "child-report-uuid", reportName: "Child Report" },
            parameters: [
              {
                column: "travel_details.destination",
                label: "destination",
                dataType: "text",
                backendDataType: "VARCHAR",
                condition: "IS_ONE_OF",
                values: [],
                valuesMode: "custom",
                mode: "auto",
                groupBy: ["db.generic.groupBy.group"],
                orderBy: "",
                valuesRange: {},
                rangeValuesType: "",
                dateTimeToggle: false,
                rangeSelectionToggole: true,
                maxInput: "",
                minInput: "",
                valuesList: [],
                drillDownId: "",
                uid: "flt-uid-1",
                configId: "cfg-uid-1",
                dataId: "data-uid-1",
                columnID: "col-dest",
                mapping: {
                  isEnabled: true,
                  unique: true,
                  isDefaultFunction: true,
                  valueDisplayMap: [],
                  valueAliasName: "random",
                  orderBy: { display: "asc", value: "none" },
                  valueDBFuntionInfo: {},
                  valueColumn: {
                    alias: "destination",
                    fullyQualifiedColumn: "travel_details.destination",
                    id: "col-dest",
                    defaultFunction: "db.generic.groupBy.group",
                    type: { VARCHAR: "text" },
                  },
                  displayColumn: {
                    alias: "destination",
                    fullyQualifiedColumn: "travel_details.destination",
                    id: "col-dest",
                    defaultFunction: "db.generic.groupBy.group",
                    type: { VARCHAR: "text" },
                  },
                  displayDBfunctionsDefinition: "",
                  valueDBfunctionsDefinition: "",
                },
                cascade: { isEnabled: false, filters: [], filtersCount: 0 },
                active: false,
                loading: false,
                search: "",
              },
            ],
            active: false,
          },
        ],
        options: { sample: "sample", limitBy: 1000 },
      };

      const yamlStr = serializeReportModel(parentReport, "yaml");
      const jsonStr = serializeReportModel(parentReport, "json");

      const yamlLines = yamlStr.trim().split(/\r?\n/);
      const jsonLines = jsonStr.trim().split(/\r?\n/);
      expect(yamlLines.length).toBeLessThan(45);
      expect(jsonLines.length).toBeLessThan(70);

      expect(yamlStr).not.toContain("saveData");
      expect(yamlStr).not.toContain("databaseFunctions");
      expect(yamlStr).not.toContain("dateFunctions");
      expect(yamlStr).not.toContain("reportData");
      expect(yamlStr).not.toContain("valueDisplayMap");
      expect(yamlStr).not.toContain("thousandSperator");
      expect(yamlStr).not.toContain("interactiveMode");

      const parsedYaml = parseReportModelText(yamlStr);
      const parsedJson = parseReportModelText(jsonStr);
      expect(parsedYaml.visualization?.formatting).toBeUndefined();

      const tab2Id = "new-tab-2-uuid";
      const specFromYaml = transformReportModelToSpec(parsedYaml, {
        id: tab2Id,
        metadata: fullParentMetadata,
        databaseFunctions: sampleDbFunctions,
        fields: [],
        filters: [],
      });
      const specFromJson = transformReportModelToSpec(parsedJson, {
        id: tab2Id,
        metadata: fullParentMetadata,
        databaseFunctions: sampleDbFunctions,
        fields: [],
        filters: [],
      });

      const newCostYaml = specFromYaml.fields.find((f) => f.alias === "sum_travel_cost");
      const newCostJson = specFromJson.fields.find((f) => f.alias === "sum_travel_cost");
      expect(newCostYaml.id).not.toBe("f-cost-1");

      // Format preset fully reconstructed with remapped field ID
      expect(specFromYaml.properties.format.formatFields).toEqual([
        {
          id: newCostYaml.id,
          values: {
            thousandSperator: true,
            decimalPlace: 0,
            prefix: "",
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
      ]);
      expect(specFromJson.properties.format.formatFields[0].values).toEqual(
        specFromYaml.properties.format.formatFields[0].values,
      );

      // DrillThrough reconstructed & remapped to new tab ID
      expect(specFromYaml.drillThrough).toBe(true);
      expect(specFromYaml.interactiveMode).toBe(true);
      expect(specFromYaml.stylesId).toBe("");
      expect(specFromYaml.activeDrillthroughId).toBeUndefined();
      expect(specFromYaml.drillThroughList).toHaveLength(2);
      expect(specFromYaml.drillThroughList[0]).toEqual({
        drillThroughId: tab2Id,
        parameters: [],
        root: true,
        active: true,
      });
      expect(specFromYaml.drillThroughList[1].drillThroughId).toBe(childId);
      expect(specFromYaml.drillThroughList[1].active).toBe(false);
      expect(specFromYaml.drillThroughList[1].reportInfo).toEqual({
        location: "0007",
        uuid: "child-report-uuid",
        reportName: "Child Report",
      });
      const reconstructedParam = specFromYaml.drillThroughList[1].parameters[0];
      expect(reconstructedParam.column).toBe("travel_details.destination");
      expect(reconstructedParam.columnID).toBe("col-dest");
      expect(reconstructedParam.condition).toBe("IS_ONE_OF");
      expect(reconstructedParam.values).toEqual([]);
      expect(reconstructedParam.groupBy).toEqual(["db.generic.groupBy.group"]);
      expect(reconstructedParam.cascade).toEqual({ isEnabled: false, filters: [], filtersCount: 0 });
      expect(reconstructedParam.mapping.valueColumn.fullyQualifiedColumn).toBe("travel_details.destination");
      expect(reconstructedParam.mapping.displayColumn.fullyQualifiedColumn).toBe("travel_details.destination");
      expect(specFromJson.drillThroughList[1].parameters.map(({ uid, configId, dataId, ...rest }) => rest)).toEqual(
        specFromYaml.drillThroughList[1].parameters.map(({ uid, configId, dataId, ...rest }) => rest),
      );
      expect(newCostJson.alias).toBe(newCostYaml.alias);
    });

    it("diffs customized format presets minimally and merges exact full preset back on Apply", () => {
      const report = {
        id: "tab-fmt-1",
        metadata,
        selectedType: "Table",
        marksList: [{ value: "_all_", id: "m1", subVizType: "" }],
        fields: [
          {
            id: "f-cost-custom",
            addedAs: "row",
            alias: "sum_travel_cost",
            column: "travel_details.travel_cost",
            columnID: "col-cost",
            aggregate: ["db.generic.aggregate.sum"],
            type: { dataType: "numeric", backendDataType: "INTEGER" },
          },
        ],
        filters: [],
        properties: {
          format: {
            formatFields: [
              {
                id: "f-cost-custom",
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
            ],
          },
        },
      };

      const model = buildReportModelFromReport(report);
      expect(model.visualization.formatting.formatFields).toEqual([
        {
          field: "sum_travel_cost",
          values: { decimalPlace: 2, prefix: "$" },
        },
      ]);

      const reconstructed = transformReportModelToSpec(
        parseReportModelText(serializeReportModel(report, "yaml")),
        { id: "tab-fmt-2", metadata, fields: [], filters: [] },
      );
      const newCost = reconstructed.fields.find((f) => f.alias === "sum_travel_cost");
      expect(reconstructed.properties.format.formatFields[0]).toEqual({
        id: newCost.id,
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
      });
    });

    it("compacts axisRange metadata/defaults, referenceLines defaults, and drillDownList filters losslessly", () => {
      const report = {
        id: "tab-dd-1",
        metadata,
        selectedType: "GridChart",
        marksList: [{ value: "_all_", id: "m1", subVizType: "bar" }],
        fields: [
          {
            id: "f-cost-ax",
            addedAs: "row",
            alias: "sum_travel_cost",
            column: "travel_details.travel_cost",
            columnID: "col-cost",
            aggregate: ["db.generic.aggregate.sum"],
            type: { dataType: "numeric", backendDataType: "INTEGER" },
          },
        ],
        filters: [],
        referenceLineList: [
          {
            display: "sum_travel_cost",
            id: "f-cost-ax",
            referenceType: "Line",
            value: "250",
            enabled: true,
            isStatic: true,
          },
        ],
        properties: {
          axisRange: {
            fields: [
              {
                id: "f-cost-ax",
                data: {
                  applyRangeOn: "f-cost-ax",
                  name: "sum_travel_cost",
                  dataType: "numeric",
                  hide: false,
                  minRange: 0,
                  maxRange: 500,
                  gridLines: [],
                  synchronize: false,
                  showAxisName: false,
                  showGridChartAxisName: true,
                },
              },
            ],
          },
        },
        interactiveMode: true,
        drillDown: true,
        drillDownList: [
          {
            column: "travel_details.destination",
            label: "destination",
            dataType: "text",
            backendDataType: "VARCHAR",
            condition: "IS_ONE_OF",
            values: ["Paris"],
            valuesMode: "custom",
            mode: "auto",
            groupBy: ["db.generic.groupBy.group"],
            orderBy: "",
            valuesRange: {},
            rangeValuesType: "",
            dateTimeToggle: false,
            rangeSelectionToggole: true,
            maxInput: "",
            minInput: "",
            valuesList: [],
            drillDownId: "col-dest",
            columnID: "col-dest",
            mapping: {
              isEnabled: true,
              unique: true,
              isDefaultFunction: true,
              valueDisplayMap: [],
              valueAliasName: "random",
              orderBy: { display: "asc", value: "none" },
              valueDBFuntionInfo: {},
              valueColumn: { alias: "destination", fullyQualifiedColumn: "travel_details.destination", id: "col-dest" },
              displayColumn: { alias: "destination", fullyQualifiedColumn: "travel_details.destination", id: "col-dest" },
              displayDBfunctionsDefinition: "",
              valueDBfunctionsDefinition: "",
            },
            cascade: { isEnabled: false, filters: [], filtersCount: 0 },
            active: false,
            loading: false,
            search: "",
          },
        ],
      };

      const model = buildReportModelFromReport(report);
      expect(model.visualization.referenceLines).toEqual([
        { field: "sum_travel_cost", value: "250" },
      ]);
      expect(model.visualization.axes.fields).toEqual([
        { field: "sum_travel_cost", data: { minRange: 0, maxRange: 500 } },
      ]);
      expect(model.advanced.drill.drillDownList).toEqual([
        {
          column: "travel_details.destination",
          values: ["Paris"],
          drillDownId: "col-dest",
        },
      ]);

      const tab2Spec = transformReportModelToSpec(
        parseReportModelText(serializeReportModel(report, "yaml")),
        { id: "tab-dd-2", metadata, fields: [], filters: [] },
      );
      const newCost = tab2Spec.fields.find((f) => f.alias === "sum_travel_cost");
      expect(tab2Spec.properties.axisRange.fields[0]).toEqual({
        id: newCost.id,
        data: {
          applyRangeOn: newCost.id,
          name: "sum_travel_cost",
          dataType: "numeric",
          hide: false,
          minRange: 0,
          maxRange: 500,
          gridLines: [],
          synchronize: false,
          showAxisName: false,
          showGridChartAxisName: true,
        },
      });
      expect(tab2Spec.referenceLineList.find((r) => r.display === "sum_travel_cost")).toMatchObject({
        id: newCost.id,
        display: "sum_travel_cost",
        referenceType: "Line",
        value: "250",
        enabled: true,
        isStatic: true,
      });
      expect(tab2Spec.drillDownList[0]).toMatchObject({
        column: "travel_details.destination",
        label: "destination",
        columnID: "col-dest",
        values: ["Paris"],
        condition: "IS_ONE_OF",
        drillDownId: "col-dest",
        cascade: { isEnabled: false, filters: [], filtersCount: 0 },
      });
      expect(tab2Spec.drillDownList[0].mapping.displayColumn.fullyQualifiedColumn).toBe("travel_details.destination");
    });

    it("remains backward compatible with uncompacted legacy Report Models containing saveData and full formatFields", () => {
      const legacyVerboseModel = {
        data: { source: "Travel.metadata", location: "0007" },
        columns: ["destination"],
        rows: [{ field: "travel_cost", as: "sum_travel_cost", aggregation: "sum" }],
        visualization: {
          type: "gridBar",
          referenceLines: [{ field: "All", display: "All", referenceType: "Line", value: "99", enabled: true, isStatic: true }],
          formatting: {
            formatFields: [
              {
                field: "sum_travel_cost",
                values: { thousandSperator: true, decimalPlace: 1, prefix: "USD " },
              },
            ],
          },
        },
        advanced: {
          drill: {
            drillThrough: true,
            drillThroughList: [
              {
                drillThroughId: "old-parent-id",
                saveData: { id: "old-parent-id", metadata },
                parameters: [],
                root: true,
                active: true,
              },
              {
                drillThroughId: "child-99",
                saveData: { id: "child-99", metadata },
                reportInfo: { location: "0007", uuid: "child-uuid", reportName: "Legacy Child" },
                parameters: [
                  {
                    column: "travel_details.destination",
                    mappedFieldAlias: "destination",
                    condition: "IS_ONE_OF",
                    values: [],
                  },
                ],
                active: false,
              },
            ],
          },
        },
      };

      const reconstructed = transformReportModelToSpec(legacyVerboseModel, {
        id: "fresh-tab-id",
        metadata,
        fields: [],
        filters: [],
      });
      const destField = reconstructed.fields.find((f) => f.alias === "destination");
      expect(reconstructed.drillThroughList[0].drillThroughId).toBe("fresh-tab-id");
      expect(reconstructed.drillThroughList[0].saveData).toBeUndefined();
      expect(reconstructed.drillThroughList[1].saveData).toBeUndefined();
      expect(reconstructed.drillThroughList[1].parameters[0].mappedColumnId).toBe(destField.id);
      expect(reconstructed.properties.format.formatFields[0].values).toEqual({
        thousandSperator: true,
        decimalPlace: 1,
        prefix: "USD ",
      });
      expect(reconstructed.referenceLineList.find((r) => r.display === "All").value).toBe("99");
    });

    it("omits tooltipOpenTemplate, formatColor UI steps:10, manual/dateTime format defaults, and empty axisRange items while preserving intentional false overrides", () => {
      const report = {
        id: "tab-clean-1",
        metadata,
        selectedType: "Antcharts",
        marksList: [{ value: "_all_", id: "m1", subVizType: "bar" }],
        fields: [
          {
            id: "f-dt-1",
            addedAs: "column",
            alias: "travel_date",
            column: "travel_details.travel_date",
            columnID: "col-date",
            groupBy: ["db.generic.groupBy.group"],
            type: { dataType: "dateTime" },
          },
          {
            id: "f-num-1",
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
        properties: {
          bar: { barType: "stacked", maxBarWidth: 180, autoFit: false },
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
          axisRange: {
            activeId: "f-num-1",
            activeDatatype: "numeric",
            fields: [
              {
                id: "f-num-1",
                data: {
                  applyRangeOn: "f-num-1",
                  name: "sum_travel_cost",
                  dataType: "numeric",
                  hide: false,
                  minRange: "",
                  maxRange: "",
                  gridLines: [],
                  synchronize: false,
                  showAxisName: false,
                  showGridChartAxisName: true,
                },
              },
            ],
          },
          format: {
            formatDatatype: "numeric",
            activeFieldId: "f-num-1",
            showAll: false,
            formatFields: [
              {
                id: "f-dt-1",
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
                  apply: ["pane"],
                  autoFormatting: false,
                  enableCustomFormatting: false,
                },
              },
              {
                id: "f-num-1",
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
      };

      const model = buildReportModelFromReport(report);
      expect(model.visualization.colors).toBeUndefined();
      expect(model.visualization.axes).toBeUndefined();
      expect(model.visualization.formatting).toBeUndefined();
      expect(model.visualization.options).toEqual({ bar: { autoFit: false } });

      const reconstructed = transformReportModelToSpec(
        parseReportModelText(serializeReportModel(report, "yaml")),
        { id: "tab-clean-2", metadata, fields: [], filters: [] },
      );
      expect(reconstructed.properties.bar.autoFit).toBe(false);
      expect(reconstructed.properties.formatColor.steps).toBe(10);
      expect(reconstructed.properties.axisRange.fields).toHaveLength(1);
      expect(reconstructed.properties.format.formatFields).toHaveLength(2);
      expect(reconstructed.properties.format.formatFields[0].values.autoFormatting).toBe(false);
      expect(reconstructed.properties.format.formatFields[1].values.decimalPlace).toBe(2);
    });
  });
});
