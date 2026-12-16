import {
  METADATA_MISMATCH_MESSAGE,
  buildMetadataMismatchReportData,
  getReportJsonFetchDecision,
  mergeReportJsonIntoReport,
  normalizeReportForFetch,
  serializeReportJson,
} from "../../../components/hi-reports/utils/hr-json-utils";

const metadata = {
  name: "HIUSER",
  tables: {
    travel_details: {
      name: "travel_details",
      columns: {
        travel_date: { id: "col-1", name: "travel_date", alias: "travel_date" },
        destination: { id: "col-2", name: "destination", alias: "destination" },
      },
    },
  },
};

describe("getReportJsonFetchDecision", () => {
  it("it should rreturns no fields when columns/rows are missing", () => {
    const decision = getReportJsonFetchDecision({
      metadata,
      fields: [{ addedAs: "tooltip", column: "travel_details.travel_date" }],
    });
    expect(decision.shouldFetch).toBe(false);
    expect(decision.reason).toBe("no-fields");
  });

  it("should fetches when column/row fields match metadata ids", () => {
    const decision = getReportJsonFetchDecision({
      metadata,
      fields: [
        {
          addedAs: "column",
          column: "travel_details.travel_date",
          columnID: "col-1",
          databaseName: "HIUSER",
        },
        {
          addedAs: "row",
          column: "travel_details.destination",
          columnID: "col-2",
        },
      ],
    });
    expect(decision.shouldFetch).toBe(true);
    expect(decision.reason).toBe("matched");
  });

  it("ir shoudl reports metadata mismatch when column ids belong to another metadata", () => {
    const decision = getReportJsonFetchDecision({
      metadata,
      fields: [
        {
          addedAs: "column",
          column: "travel_details.travel_date",
          columnID: "other-metadata-col",
          databaseName: "OTHER_DB",
        },
      ],
    });
    expect(decision.shouldFetch).toBe(false);
    expect(decision.reason).toBe("metadata-mismatch");
    expect(decision.message).toBe(METADATA_MISMATCH_MESSAGE);
  });

  it("it should report metadata mismatch when database name differs", () => {
    const decision = getReportJsonFetchDecision({
      metadata,
      fields: [
        {
          addedAs: "column",
          column: "travel_details.travel_date",
          columnID: "col-1",
          databaseName: "OTHER_DB",
        },
      ],
    });
    expect(decision.shouldFetch).toBe(false);
    expect(decision.reason).toBe("metadata-mismatch");
  });

  it("reports restricted-table when the column table is hidden by metadata security", () => {
    const decision = getReportJsonFetchDecision({
      metadata,
      fields: [
        {
          addedAs: "column",
          column: "restricted_table.secret_column",
          columnID: "restricted-col",
        },
      ],
    });
    expect(decision.shouldFetch).toBe(false);
    expect(decision.reason).toBe("restricted-table");
    expect(decision.message).toBe("The requested table/column is not available");
    expect(decision.restrictedFields).toEqual(["restricted_table.secret_column"]);
  });

  it("shoudl buidss canvas message payload for mismatch", () => {
    expect(buildMetadataMismatchReportData()).toEqual({
      invalid: true,
      message: METADATA_MISMATCH_MESSAGE,
      data: [],
      loading: false,
    });
  });

  it("it shoudl be  missing options/filters before fetch", () => {
    const normalized = normalizeReportForFetch(
      {
        id: "r1",
        metadata,
        fields: [{ addedAs: "column", column: "travel_details.travel_date" }],
        options: null,
        filters: null,
      },
      { name: "u1" },
    );
    expect(normalized.options.sample).toBe("sample");
    expect(normalized.filters).toEqual([]);
    expect(normalized.user).toEqual({ name: "u1" });
  });

  it("should keep protected keys when merging pasting thee JSON", () => {
    const merged = mergeReportJsonIntoReport(
      {
        id: "report-1",
        metadata,
        fields: [],
        reportData: { data: [1] },
      },
      {
        id: "hacked",
        metadata: null,
        fields: [
          {
            addedAs: "column",
            column: "travel_details.travel_date",
            columnID: "col-1",
          },
        ],
      },
    );
    expect(merged.id).toBe("report-1");
    // NOTE: "metadata" is not in REPORT_JSON_PROTECTED_KEYS, so pasted
    // metadata:null overwrites the active report metadata by design.
    expect(merged.metadata).toBeNull();
    expect(merged.reportData).toEqual({});
    expect(merged.fields).toHaveLength(1);
    expect(JSON.parse(serializeReportJson(merged)).id).toBeUndefined();
  });

  it("serializes the saved report name and applies it without replacing report identity", () => {
    const report = {
      id: "report-1",
      reportInfo: {
        location: "",
        uuid: "",
        reportName: "Travel Data",
      },
    };

    const serialized = JSON.parse(serializeReportJson(report));
    const merged = mergeReportJsonIntoReport(
      { ...report, reportInfo: { ...report.reportInfo, reportName: "Untitled 2" } },
      serialized,
    );

    expect(serialized.reportName).toBe("Travel Data");
    expect(serialized.reportInfo).toBeUndefined();
    expect(merged.reportInfo).toEqual({
      ...report.reportInfo,
      reportName: "Travel Data",
    });
  });

  it("does not allow a pasted name or reportInfo object to overwrite saved report identity", () => {
    const merged = mergeReportJsonIntoReport(
      {
        reportInfo: { location: "/reports", uuid: "saved-report-1", reportName: "Current" },
      },
      {
        reportName: "Pasted Name",
        reportInfo: { location: "/other", uuid: "other-report", reportName: "Ignored" },
      },
    );

    expect(merged.reportInfo).toEqual({
      location: "/reports",
      uuid: "saved-report-1",
      reportName: "Current",
    });
  });

  it("protects instantSemantic from being serialized into or overwritten by Report Spec JSON", () => {
    const report = {
      id: "report-1",
      instantSemantic: { chatId: "chat-1", reportModel: { viz_model: { chart: { mark: "Bar" } } } },
      fields: [],
    };
    const serialized = JSON.parse(serializeReportJson(report));
    expect(serialized.instantSemantic).toBeUndefined();

    const merged = mergeReportJsonIntoReport(report, {
      instantSemantic: { chatId: "tampered" },
      fields: [],
    });
    expect(merged.instantSemantic).toEqual(report.instantSemantic);
  });
});
