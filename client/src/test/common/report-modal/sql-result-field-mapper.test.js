import {
  buildSqlFieldMappingContext,
  extractBackendMetadataColumns,
  extractSqlSelectOutputAliases,
  normalizeBackendResultType,
  restoreV2EncodingsFromSnapshot,
} from "../../../components/common/report-modal/schema/sql-result-field-mapper";
import {
  v2ToUnifiedHReportModel,
  unifiedHReportModelToV2,
} from "../../../components/common/report-modal/adapters/hreport-adapter";
import { validateUnifiedReportModel } from "../../../components/common/report-modal/schema/unified-report-schema";
import {
  buildReportModelFromReport,
  transformReportModelToSpec,
} from "../../../components/hi-reports/utils/hr-report-model-utils";

const travelMetadata = {
  name: "HIUSER",
  metadataDir: "0007",
  metadataName: "Metadata_1",
  formData: { location: "0007", metadataFileName: "Metadata_1.metadata" },
  tables: {
    travel_details: {
      name: "travel_details",
      alias: "travel_details",
      columns: {
        destination: {
          id: "col-dest",
          name: "destination",
          alias: "destination",
          type: { VARCHAR: "text" },
        },
        travel_cost: {
          id: "col-cost",
          name: "travel_cost",
          alias: "travel_cost",
          type: { INTEGER: "numeric" },
        },
        travel_type: {
          id: "col-type",
          name: "travel_type",
          alias: "travel_type",
          type: { VARCHAR: "text" },
        },
        mode_of_payment: {
          id: "col-mop",
          name: "mode_of_payment",
          alias: "mode_of_payment",
          type: { VARCHAR: "text" },
        },
        booking_platform: {
          id: "col-bp",
          name: "booking_platform",
          alias: "booking_platform",
          type: { VARCHAR: "text" },
        },
      },
    },
  },
};

const USER_TRAVEL_SQL = [
  "SELECT",
  '    (\'City\'||"HIUSER"."travel_details"."destination") AS "destination",',
  '    SUM("HIUSER"."travel_details"."travel_cost") AS "sum_travel_cost",',
  '    "HIUSER"."travel_details"."travel_type" AS "travel_type",',
  '    "HIUSER"."travel_details"."mode_of_payment" AS "travel_details_mode_of_payment"',
  'FROM "HIUSER"."travel_details"',
  'WHERE ("HIUSER"."travel_details"."travel_type" = \'Domestic\')',
  "GROUP BY",
  '    (\'City\'||"HIUSER"."travel_details"."destination"),',
  '    "HIUSER"."travel_details"."travel_type",',
  '    "HIUSER"."travel_details"."mode_of_payment"',
  'ORDER BY "sum_travel_cost" ASC',
  "FETCH FIRST 12 ROWS ONLY",
].join("\n");

const USER_TRAVEL_SQL_METADATA = [
  {
    1: { name: "destination", type: "varchar" },
    2: { name: "sum_travel_cost", type: "numeric" },
    3: { name: "travel_type", type: "varchar" },
    4: { name: "travel_details_mode_of_payment", type: "varchar" },
  },
];

const buildTravelGridBarReport = (overrides = {}) => ({
  id: "r-travel-grid",
  metadata: travelMetadata,
  selectedType: "GridChart",
  marksList: [
    {
      value: "_all_",
      id: "m-all",
      subVizType: "bar",
      color: { fields: [{ id: "f-type" }] },
      tooltip: {
        fields: [
          { id: "f-dest" },
          { id: "f-cost" },
          { id: "f-type" },
          { id: "f-mop" },
        ],
      },
    },
  ],
  fields: [
    {
      id: "f-dest",
      addedAs: "column",
      alias: "destination",
      column: "travel_details.destination",
      columnID: "col-dest",
      type: { dataType: "text", backendDataType: "java.lang.String" },
      databaseFunction: { key: "sql.text.concat", value: "CONCAT('City', travel_details.destination)" },
      functionsDefinition: "CONCAT('City', travel_details.destination)",
      groupBy: ["db.generic.groupBy.group"],
    },
    {
      id: "f-cost",
      addedAs: "row",
      alias: "sum_travel_cost",
      column: "travel_details.travel_cost",
      columnID: "col-cost",
      type: { dataType: "numeric", backendDataType: "java.lang.Integer" },
      floatingType: "continous",
      aggregate: ["db.generic.aggregate.sum"],
    },
    {
      id: "f-type",
      addedAs: "color",
      alias: "travel_type",
      column: "travel_details.travel_type",
      columnID: "col-type",
      type: { dataType: "text", backendDataType: "java.lang.String" },
      groupBy: ["db.generic.groupBy.group"],
    },
    {
      id: "f-mop",
      addedAs: "column",
      alias: "travel_details_mode_of_payment",
      column: "travel_details.mode_of_payment",
      columnID: "col-mop",
      type: { dataType: "text", backendDataType: "java.lang.String" },
      groupBy: ["db.generic.groupBy.group"],
    },
  ],
  filters: [
    {
      uid: "flt-type",
      alias: "travel_type",
      column: "travel_details.travel_type",
      columnID: "col-type",
      dataType: "text",
      condition: "EQUALS",
      values: ["Domestic"],
    },
  ],
  options: {
    sample: "sample",
    limitBy: 12,
    prependTableNameToAlias: true,
  },
  scripts: [],
  properties: {},
  sqlString: USER_TRAVEL_SQL,
  ...overrides,
});

describe("SQL Result Field Mapper & Alias Alignment", () => {
  test("extracts travel_details data.fields, Minimal band encodings, and source filter cleanly WITH backend sqlMetadata", () => {
    const activeReport = buildTravelGridBarReport({
      sqlMetadata: USER_TRAVEL_SQL_METADATA,
    });
    const v2 = buildReportModelFromReport(activeReport);
    const unified = v2ToUnifiedHReportModel(v2, activeReport);

    expect(validateUnifiedReportModel(unified).valid).toBe(true);
    expect(unified.model.data.mode).toBeUndefined();
    expect(unified.model.data.query).toBe(USER_TRAVEL_SQL);
    expect(unified.model.data.limit).toBeUndefined();
    expect(unified.model.data.options).toBeUndefined();

    // Authoritative SQL result aliases in data.fields — never travel_details.destination, never omits travel_type
    expect(unified.model.data.fields).toEqual([
      { name: "destination", type: "string" },
      { name: "sum_travel_cost", type: "decimal" },
      { name: "travel_type", type: "string" },
      { name: "travel_details_mode_of_payment", type: "string" },
    ]);

    // Visualization encodings match SQL result aliases
    expect(unified.model.bands).toEqual([
      {
        name: "Minimal",
        label: "Analysis Body",
        elements: [
          {
            id: "primary-viz",
            type: "gridBar",
            encodings: {
              "x-axis": ["destination", "travel_details_mode_of_payment"],
              "y-axis": "sum_travel_cost",
              color: "travel_type",
              tooltip: [
                "destination",
                "sum_travel_cost",
                "travel_type",
                "travel_details_mode_of_payment",
              ],
            },
          },
        ],
      },
    ]);

    // Filter stays mapped to source field, not rewritten to SQL alias even with prependTableNameToAlias
    expect(unified.model.filters).toEqual([
      {
        field: "travel_details.travel_type",
        operator: "equals",
        values: ["Domestic"],
      },
    ]);

    const prefixedFilterReport = buildTravelGridBarReport({
      sqlMetadata: USER_TRAVEL_SQL_METADATA,
      filters: [
        {
          uid: "flt-pref",
          alias: "travel_details_travel_type",
          label: "travel_details_travel_type",
          column: "travel_details.travel_type",
          columnID: "col-type",
          dataType: "text",
          condition: "EQUALS",
          values: ["Domestic"],
        },
      ],
    });
    const prefixedUnified = v2ToUnifiedHReportModel(
      buildReportModelFromReport(prefixedFilterReport),
      prefixedFilterReport,
    );
    expect(prefixedUnified.model.filters[0].field).toBe("travel_details.travel_type");

    // Round-trip back through unifiedHReportModelToV2 + transformReportModelToSpec preserves everything
    const roundTrippedV2 = unifiedHReportModelToV2(unified);
    expect(roundTrippedV2.data.limit).toBe(12);
    expect(roundTrippedV2.data.options).toEqual({ prependTableNameToAlias: true });
    expect(roundTrippedV2.filters).toEqual([
      {
        field: "travel_details.travel_type",
        operator: "equals",
        values: ["Domestic"],
      },
    ]);
    const spec = transformReportModelToSpec(roundTrippedV2, activeReport, {});
    expect(spec.selectedType).toBe("GridChart");
    expect(spec.fields.map((f) => f.alias)).toEqual([
      "destination",
      "sum_travel_cost",
      "travel_type",
      "travel_details_mode_of_payment",
    ]);
    expect(spec.filters[0].column).toBe("travel_details.travel_type");
    expect(spec.filters[0].condition).toBe("EQUALS");
    expect(spec.filters[0].values).toEqual(["Domestic"]);
  });

  test("maps fields, encodings, and filters accurately when backend sqlMetadata is omitted (SQL SELECT fallback)", () => {
    const activeReport = buildTravelGridBarReport({
      sqlMetadata: undefined,
      reportData: undefined,
    });
    const v2 = buildReportModelFromReport(activeReport);
    const unified = v2ToUnifiedHReportModel(v2, activeReport);

    expect(unified.model.data.fields).toEqual([
      { name: "destination", type: "string" },
      { name: "sum_travel_cost", type: "decimal" },
      { name: "travel_type", type: "string" },
      { name: "travel_details_mode_of_payment", type: "string" },
    ]);
    expect(unified.model.bands[0].elements[0].encodings).toEqual({
      "x-axis": ["destination", "travel_details_mode_of_payment"],
      "y-axis": "sum_travel_cost",
      color: "travel_type",
      tooltip: [
        "destination",
        "sum_travel_cost",
        "travel_type",
        "travel_details_mode_of_payment",
      ],
    });
    expect(unified.model.filters[0].field).toBe("travel_details.travel_type");
  });

  test("resolves encodings referencing table.column strings (e.g. travel_details.travel_type) to SQL output aliases without leaking table.column", () => {
    const v2Raw = {
      report: { name: "Raw Encodings" },
      data: {
        source: "Metadata_1.metadata",
        location: "0007",
        limit: 12,
        options: { prependTableNameToAlias: true },
      },
      columns: [
        { field: "travel_details.destination", function: "CONCAT('City', destination)" },
        { field: "travel_details.mode_of_payment", as: "travel_details_mode_of_payment" },
      ],
      rows: [
        { field: "travel_details.travel_cost", as: "sum_travel_cost", aggregation: "sum" },
      ],
      filters: [
        { field: "travel_details.travel_type", operator: "equals", values: ["Domestic"] },
      ],
      visualization: {
        type: "gridBar",
        encodings: {
          color: { field: "travel_details.travel_type", groupBy: true },
          tooltip: [
            "travel_details.destination",
            "sum_travel_cost",
            "travel_details.travel_type",
            "travel_details.mode_of_payment",
          ],
        },
      },
    };

    const unified = v2ToUnifiedHReportModel(v2Raw, {
      sqlString: USER_TRAVEL_SQL,
      sqlMetadata: USER_TRAVEL_SQL_METADATA,
    });

    expect(unified.model.data.fields).toEqual([
      { name: "destination", type: "string" },
      { name: "sum_travel_cost", type: "decimal" },
      { name: "travel_type", type: "string" },
      { name: "travel_details_mode_of_payment", type: "string" },
    ]);
    expect(unified.model.bands[0].elements[0].encodings).toEqual({
      "x-axis": ["destination", "travel_details_mode_of_payment"],
      "y-axis": "sum_travel_cost",
      color: "travel_type",
      tooltip: [
        "destination",
        "sum_travel_cost",
        "travel_type",
        "travel_details_mode_of_payment",
      ],
    });
    expect(unified.model.filters).toEqual([
      { field: "travel_details.travel_type", operator: "equals", values: ["Domestic"] },
    ]);

    // Round-trip restores raw dedicated mark entry via _preserve mqlSnapshot
    const restoredV2 = unifiedHReportModelToV2(unified);
    expect(restoredV2.visualization.encodings.color).toEqual({
      field: "travel_details.travel_type",
      groupBy: true,
    });
  });

  test("prefers backend result metadata over SQL string parsing and ignores stale reportData.metadata when fields change", () => {
    // Backend metadata renames an alias to `custom_backend_dest` even though SQL string wasn't re-parsed for it
    const reportWithAuthoritativeMeta = {
      fields: [
        { id: "f1", addedAs: "column", alias: "dest_alias", column: "travel_details.destination", type: { dataType: "text" } },
        { id: "f2", addedAs: "row", alias: "total_cost", column: "travel_details.travel_cost", aggregate: ["db.generic.aggregate.sum"], type: { dataType: "numeric" } },
      ],
      sqlString: "SELECT destination AS old_sql_alias, SUM(travel_cost) AS total_cost FROM travel_details",
      sqlMetadata: [
        {
          1: { name: "custom_backend_dest", type: "varchar" },
          2: { name: "total_cost", type: "decimal" },
        },
      ],
      marksList: [{ value: "_all_", id: "m-all", subVizType: "bar" }],
    };

    const ctx = buildSqlFieldMappingContext(
      { columns: ["dest_alias"], rows: [{ field: "travel_cost", as: "total_cost", aggregation: "sum" }], visualization: { type: "bar" } },
      reportWithAuthoritativeMeta,
    );
    expect(ctx.dataFields).toEqual([
      { name: "custom_backend_dest", type: "string" },
      { name: "total_cost", type: "decimal" },
    ]);
    expect(ctx.resolveColumnAliases()).toEqual(["custom_backend_dest"]);
    expect(ctx.resolveRowAliases()).toEqual(["total_cost"]);

    // Stale reportData.metadata from previous run (3 cols) does NOT override current 2 edited fields when sqlMetadata absent
    const editedReport = {
      fields: [
        { id: "f1", addedAs: "column", alias: "destination", column: "travel_details.destination", type: { dataType: "text" } },
        { id: "f2", addedAs: "row", alias: "avg_cost", column: "travel_details.travel_cost", aggregate: ["db.generic.aggregate.avg"], type: { dataType: "numeric" } },
      ],
      sqlString: 'SELECT "destination" AS "destination", AVG("travel_cost") AS "avg_cost" FROM travel_details GROUP BY "destination"',
      reportData: {
        metadata: [{ 1: { name: "old_col", type: "varchar" }, 2: { name: "sum_cost", type: "numeric" }, 3: { name: "removed_col", type: "varchar" } }],
      },
    };
    const editedCtx = buildSqlFieldMappingContext({}, editedReport);
    expect(editedCtx.dataFields).toEqual([
      { name: "destination", type: "string" },
      { name: "avg_cost", type: "decimal" },
    ]);
  });

  test("handles complex SQL expressions, aggregates, CAST, CTEs, hidden columns, underscores, duplicate columns across tables, and multiple WHERE/GROUP BY/ORDER BY clauses", () => {
    const complexSql = [
      "WITH base_cte AS (SELECT id, name FROM orgs)",
      "SELECT",
      '  CONCAT(\'City, \', "orders"."city_name") AS "city_label",',
      '  CAST("orders"."id" AS VARCHAR(32)) AS "orders_id",',
      '  "customers"."id" AS "customers_id",',
      '  COUNT("orders"."id") AS "order_count",',
      '  AVG("orders"."amount") AS "avg_amount",',
      '  MIN("orders"."amount") AS "min_amount",',
      '  MAX("orders"."amount") AS "max_amount",',
      '  "orders"."internal_hidden_flag" AS "hidden_flag"',
      "FROM orders JOIN customers ON orders.customer_id = customers.id",
      "WHERE orders.status = 'PAID' AND customers.region = 'APAC'",
      'GROUP BY CONCAT(\'City, \', "orders"."city_name"), CAST("orders"."id" AS VARCHAR(32)), "customers"."id", "orders"."internal_hidden_flag"',
      'ORDER BY "avg_amount" DESC',
      "LIMIT 50",
    ].join("\n");

    expect(extractSqlSelectOutputAliases(complexSql)).toEqual([
      "city_label",
      "orders_id",
      "customers_id",
      "order_count",
      "avg_amount",
      "min_amount",
      "max_amount",
      "hidden_flag",
    ]);

    expect(
      extractBackendMetadataColumns([
        {
          10: { name: "tenth", type: "varchar" },
          2: { name: "second", type: "integer" },
          1: { name: "first", type: "dateTime" },
        },
      ]),
    ).toEqual([
      { name: "first", rawType: "dateTime" },
      { name: "second", rawType: "integer" },
      { name: "tenth", rawType: "varchar" },
    ]);

    expect(normalizeBackendResultType("bigint")).toBe("integer");
    expect(normalizeBackendResultType("decimal")).toBe("decimal");
    expect(normalizeBackendResultType("timestamp")).toBe("dateTime");
    expect(normalizeBackendResultType("boolean")).toBe("boolean");
    expect(normalizeBackendResultType("varchar")).toBe("string");

    const multiTableReport = {
      selectedType: "GridChart",
      sqlString: complexSql,
      sqlMetadata: [
        {
          1: { name: "city_label", type: "varchar" },
          2: { name: "orders_id", type: "varchar" },
          3: { name: "customers_id", type: "varchar" },
          4: { name: "order_count", type: "bigint" },
          5: { name: "avg_amount", type: "decimal" },
          6: { name: "min_amount", type: "decimal" },
          7: { name: "max_amount", type: "decimal" },
          8: { name: "hidden_flag", type: "varchar" },
        },
      ],
      fields: [
        { id: "f1", addedAs: "column", alias: "city_label", column: "orders.city_name", type: { dataType: "text" } },
        { id: "f2", addedAs: "column", alias: "orders_id", column: "orders.id", type: { dataType: "text" } },
        { id: "f3", addedAs: "column", alias: "customers_id", column: "customers.id", type: { dataType: "text" } },
        { id: "f4", addedAs: "row", alias: "order_count", column: "orders.id", aggregate: ["db.generic.aggregate.count"] },
        { id: "f5", addedAs: "row", alias: "avg_amount", column: "orders.amount", aggregate: ["db.generic.aggregate.avg"] },
        { id: "f6", addedAs: "row", alias: "min_amount", column: "orders.amount", aggregate: ["db.generic.aggregate.min"] },
        { id: "f7", addedAs: "row", alias: "max_amount", column: "orders.amount", aggregate: ["db.generic.aggregate.max"] },
        // hiddenIncludeInResultSet appears in data.fields but not visual axes
        { id: "f8", addedAs: "column", alias: "hidden_flag", column: "orders.internal_hidden_flag", hidden: false, hiddenIncludeInResultSet: true },
        // plain hidden: true excluded from SQL result and visual axes
        { id: "f9", addedAs: "column", alias: "pure_hidden", column: "orders.secret_col", hidden: true },
      ],
      marksList: [{ value: "_all_", id: "m-all", subVizType: "bar" }],
    };

    const ctx = buildSqlFieldMappingContext(
      {
        columns: ["city_label", "orders_id", "customers_id"],
        rows: ["order_count", "avg_amount", "min_amount", "max_amount"],
        filters: [
          { field: "orders.status", operator: "equals", values: ["PAID"] },
          { field: "customers.region", operator: "equals", values: ["APAC"] },
        ],
      },
      multiTableReport,
    );

    expect(ctx.dataFields).toEqual([
      { name: "city_label", type: "string" },
      { name: "orders_id", type: "string" },
      { name: "customers_id", type: "string" },
      { name: "order_count", type: "integer" },
      { name: "avg_amount", type: "decimal" },
      { name: "min_amount", type: "decimal" },
      { name: "max_amount", type: "decimal" },
      { name: "hidden_flag", type: "string" },
    ]);
    expect(ctx.dataFields.some((f) => f.name === "pure_hidden")).toBe(false);
    expect(ctx.resolveColumnAliases()).toEqual(["city_label", "orders_id", "customers_id"]);
    expect(ctx.resolveRowAliases()).toEqual(["order_count", "avg_amount", "min_amount", "max_amount"]);
  });

  test("restoreV2EncodingsFromSnapshot preserves unmodified V2 entries and respects user edits", () => {
    const snap = {
      color: { field: "travel_details.travel_type", groupBy: true },
      tooltip: ["travel_details.destination", "sum_travel_cost"],
    };
    const edited = restoreV2EncodingsFromSnapshot(
      {
        color: "travel_type",
        tooltip: ["destination", "new_metric"],
      },
      snap,
      (e) => {
        if (typeof e === "string") return e.includes(".") ? e.split(".").pop() : e;
        return e?.field?.split(".").pop() || "";
      },
    );
    expect(edited).toEqual({
      color: { field: "travel_details.travel_type", groupBy: true },
      tooltip: ["travel_details.destination", "new_metric"],
    });
  });
});
