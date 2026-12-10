import {
    getHcrParameterFilters,
    getPreviewFormData,
    handleHcrFilterChange,
    handleUrlParamsFilters,
    updateDateRangeFilterValues,
    updateHCRRelativeDateFilters,
} from "../../../components/hi-canned-reports/hcrHelperMethods";
import { anchorConstant } from "../../../utils/filter-utils";

const ANCHOR_DATE = "2024-05-01 10:00:00";

function makeCanvasProperties() {
    return {
        margin: { left: 10, right: 10, top: 10, bottom: 10 },
        layout: { orientation: "portrait", size: { width: 595, height: 842 } },
        pageProperties: {
            columnCount: 1,
            columnSpacing: 0,
            columnWidth: 595,
            printOrder: "Vertical",
            whenNoData: "NoPages",
            summaryWithHeaderAndFooter: false,
            floatColumnFooter: false,
            titleNewPage: false,
            summaryInNewPage: false,
            ignorePagination: false,
        },
        calculations: { options: [] },
        groupProperties: { options: [] },
        pageStyles: { options: [] },
    };
}

function makeDispatch() {
    const state = {
        cannedReports: {
            present: {
                hcrTabData: {
                    panes: [{ key: "pane-1" }],
                    activeKey: "pane-1",
                },
            },
        },
    };
    return jest.fn((thunk) => {
        if (typeof thunk === "function") {
            thunk(undefined, () => state);
        }
    });
}

function buildPreviewFormData(filters) {
    return getPreviewFormData({
        flowchartInstance: {},
        query: { id: "query-1", executeQueryData: { field: [] } },
        canvasProperties: makeCanvasProperties(),
        filters,
        hcrDiagramNodesData: [
            { category: "staticText", repeat: "staticText", y: 0, height: 0 },
        ],
        reportName: "relative-date-report",
        isHCR: true,
        isExport: false,
        saveDetails: { location: "/reports" },
        dispatch: makeDispatch(),
    });
}

function makeRelativeRangeParameters() {
    return {
        menu: [
            {
                id: "start-date",
                name: "startdate",
                type: "java.lang.String",
                canvasValues: {
                    filterType: "Date and Time Range",
                    multipleType: false,
                    isChecked: false,
                    defaultValue: "year-1",
                    start: "startdate",
                    end: "enddate",
                    displayFormat: "YYYY-MM-DD HH:mm:ss",
                    valueFormat: "YYYY-MM-DD HH:mm:ss",
                },
            },
            {
                id: "end-date",
                name: "enddate",
                type: "java.lang.String",
                canvasValues: {
                    filterType: "Date and Time",
                    multipleType: false,
                    isChecked: true,
                    disabled: true,
                    defaultValue: "year+2",
                    displayFormat: "YYYY-MM-DD HH:mm:ss",
                    valueFormat: "YYYY-MM-DD HH:mm:ss",
                },
            },
        ],
    };
}

function applyFilterChange({ value, filter, prevFilters, relativeChange }) {
    let updatedFilters;
    handleHcrFilterChange({
        value,
        filter,
        relativeChange,
        setFilters: (updater) => {
            updatedFilters = updater(prevFilters);
        },
    });
    return updatedFilters;
}

describe("HCR relative date filters", () => {
    describe("updateHCRRelativeDateFilters", () => {
        test("replaces date filter values with values derived from its anchor", () => {
            const filter = {
                uid: "date-1",
                condition: "EQUALS",
                dataType: "date",
                values: ["2024-01-01"],
                anchor: {
                    anchorDate: ANCHOR_DATE,
                    isAnchor: false,
                    relativePart: "day",
                    part: "days",
                    value: 0,
                    direction: "",
                },
            };

            const result = updateHCRRelativeDateFilters([filter]);

            expect(result[0].values).toEqual(["today"]);
            expect(result[0].anchor).toBe(filter.anchor);
            expect(filter.values).toEqual(["2024-01-01"]);
        });

        test("supports date-part filters without a date dataType", () => {
            const filter = {
                uid: "date-part-1",
                condition: "EQUALS",
                datePart: "individual",
                values: ["2024-01-01"],
                anchor: {
                    anchorDate: ANCHOR_DATE,
                    relativePart: "month",
                    part: "months",
                    value: 1,
                    direction: "last",
                },
            };

            const result = updateHCRRelativeDateFilters([filter]);

            expect(result[0].values).toEqual(["month-1"]);
        });

        test("uses the preserved anchor for each range endpoint", () => {
            const filter = {
                uid: "range-1",
                condition: "IN_RANGE",
                dataType: "date",
                values: ["2024-01-01", "2026-01-01"],
                anchor: {
                    anchorDate: ANCHOR_DATE,
                    relativePart: "year",
                    part: "years",
                    value: 2,
                    direction: "next",
                },
                relativeDateAnchors: [
                    {
                        anchorDate: ANCHOR_DATE,
                        relativePart: "year",
                        part: "years",
                        value: 1,
                        direction: "last",
                    },
                    {
                        anchorDate: ANCHOR_DATE,
                        relativePart: "year",
                        part: "years",
                        value: 2,
                        direction: "next",
                    },
                ],
            };

            const result = updateHCRRelativeDateFilters([filter]);

            expect(result[0].values).toEqual(["year-1", "year+2"]);
        });

        test("returns filters without anchors or non-date filters unchanged", () => {
            const dateFilter = {
                uid: "date-1",
                condition: "EQUALS",
                dataType: "date",
                values: ["2024-01-01"],
            };
            const textFilter = {
                uid: "text-1",
                condition: "EQUALS",
                dataType: "text",
                values: ["EMEA"],
                anchor: { relativePart: "month", value: 1, direction: "last" },
            };

            const result = updateHCRRelativeDateFilters([dateFilter, textFilter]);

            expect(result[0]).toBe(dateFilter);
            expect(result[1]).toBe(textFilter);
        });

        test("returns an empty array for empty filters", () => {
            expect(updateHCRRelativeDateFilters([])).toEqual([]);
        });
    });

    describe("handleHcrFilterChange", () => {
        test("clears relativePart when a non-range date filter value changes manually", () => {
            const anchor = {
                anchorDate: ANCHOR_DATE,
                isAnchor: true,
                relativePart: "month",
            };
            const filter = {
                uid: "date-1",
                condition: "EQUALS",
                dataType: "date",
                anchor,
            };
            const prevFilters = [
                { uid: "date-1", values: ["2024-01-01"], anchor: { old: true } },
            ];

            const result = applyFilterChange({
                value: "2024-02-01",
                filter,
                prevFilters,
            });

            expect(result[0].values).toEqual(["2024-02-01"]);
            expect(result[0].anchor).toEqual({
                anchorDate: ANCHOR_DATE,
                isAnchor: true,
                relativePart: "",
            });
            expect(anchor.relativePart).toBe("month");
        });

        test("preserves relativePart when a non-range relative change is applied", () => {
            const anchor = {
                anchorDate: ANCHOR_DATE,
                isAnchor: true,
                relativePart: "month",
                value: 1,
                direction: "last",
            };
            const filter = {
                uid: "date-1",
                condition: "EQUALS",
                dataType: "date",
                anchor,
            };
            const prevFilters = [{ uid: "date-1", values: ["2024-01-01"] }];

            const result = applyFilterChange({
                value: "month-1",
                filter,
                prevFilters,
                relativeChange: true,
            });

            expect(result[0].values).toEqual(["month-1"]);
            expect(result[0].anchor).toBe(anchor);
        });

        test("clears relativePart for date-part filters when the change is not relative", () => {
            const anchor = {
                anchorDate: ANCHOR_DATE,
                relativePart: "year",
            };
            const filter = {
                uid: "date-part-1",
                condition: "IS_ONE_OF",
                datePart: "individual",
                dateValuesType: "select",
                anchor,
            };
            const prevFilters = [{ uid: "date-part-1", values: [] }];

            const result = applyFilterChange({
                value: "2024",
                filter,
                prevFilters,
            });

            expect(result[0].values).toEqual(["2024"]);
            expect(result[0].anchor).toEqual({
                anchorDate: ANCHOR_DATE,
                relativePart: "",
            });
            expect(result[0].dateValuesType).toBe("select");
        });

        test("does not add an anchor to non-date filters", () => {
            const filter = {
                uid: "text-1",
                condition: "EQUALS",
                dataType: "text",
            };

            const result = applyFilterChange({
                value: "EMEA",
                filter,
                prevFilters: [{ uid: "text-1", values: [] }],
            });

            expect(result[0].values).toEqual(["EMEA"]);
            expect(result[0]).not.toHaveProperty("anchor");
        });

        test("updates related filters and clears relativePart for a manual IN_RANGE change", () => {
            const anchor = {
                anchorDate: ANCHOR_DATE,
                isAnchor: true,
                relativePart: "quarter",
            };
            const filter = {
                uid: "range-1",
                condition: "IN_RANGE",
                dataType: "date",
                dateValuesType: "datePicker",
                range: ["start", "end"],
                anchor,
            };
            const prevFilters = [
                { uid: "range-1", values: ["2024-01-01", "2024-03-31"] },
                { uid: "start", label: "start", values: ["2023-01-01"] },
                { uid: "end", label: "end", values: ["2023-03-31"] },
            ];

            const result = applyFilterChange({
                value: ["2024-04-01", "2024-06-30"],
                filter,
                prevFilters,
            });

            expect(result[0].values).toEqual(["2024-04-01", "2024-06-30"]);
            expect(result[0].dateValuesType).toBe("datePicker");
            expect(result[0].anchor).toEqual({
                anchorDate: ANCHOR_DATE,
                isAnchor: true,
                relativePart: "",
            });
            expect(result[1].values).toEqual(["2024-04-01"]);
            expect(result[2].values).toEqual(["2024-06-30"]);
        });

        test("preserves relativePart and updates related filters for a relative IN_RANGE change", () => {
            const anchor = {
                anchorDate: ANCHOR_DATE,
                isAnchor: true,
                relativePart: "quarter",
                value: 1,
                direction: "last",
            };
            const filter = {
                uid: "range-1",
                condition: "IN_RANGE",
                dataType: "date",
                dateValuesType: "datePicker",
                range: ["start", "end"],
                anchor,
            };
            const prevFilters = [
                {
                    uid: "range-1",
                    values: ["2024-01-01", "2024-03-31"],
                    relativeDateAnchors: [{ value: 1 }, { value: 1 }],
                },
                { uid: "start", label: "start", values: ["2023-01-01"] },
                { uid: "end", label: "end", values: ["2023-03-31"] },
            ];

            const result = applyFilterChange({
                value: ["2024-01-01", "2024-03-31"],
                filter,
                prevFilters,
                relativeChange: true,
            });

            expect(result[0].values).toEqual(["2024-01-01", "2024-03-31"]);
            expect(result[0].anchor).toBe(anchor);
            expect(result[0]).not.toHaveProperty("relativeDateAnchors");
            expect(result[1].values).toEqual(["2024-01-01"]);
            expect(result[2].values).toEqual(["2024-03-31"]);
        });

        test("clears preserved range anchors when the range changes", () => {
            const filter = {
                uid: "range-1",
                condition: "IN_RANGE",
                dataType: "date",
                dateValuesType: "datePicker",
                range: ["startdate", "enddate"],
                anchor: {
                    anchorDate: ANCHOR_DATE,
                    relativePart: "month",
                    value: 1,
                    direction: "last",
                },
            };
            const prevFilters = [
                {
                    uid: "range-1",
                    values: ["2024-01-01", "2024-03-31"],
                    relativeDateAnchors: [{ value: 1 }, { value: 2 }],
                },
                { uid: "start", label: "startdate", values: ["2024-01-01"] },
                { uid: "end", label: "enddate", values: ["2024-03-31"] },
            ];

            const result = applyFilterChange({
                value: ["2024-04-01", "2024-06-30"],
                filter,
                prevFilters,
            });

            expect(result[0]).not.toHaveProperty("relativeDateAnchors");
        });
    });

    describe("handleUrlParamsFilters", () => {
        test("clears preserved range anchors when url parameters override values", () => {
            const filters = [
                {
                    label: "startdate",
                    condition: "IN_RANGE",
                    values: ["2024-01-01", "2024-12-31"],
                    relativeDateAnchors: [{ value: 1 }, { value: 2 }],
                },
            ];

            const result = handleUrlParamsFilters({
                urlParams: { startdate: ["2024-04-01", "2024-06-30"] },
                reqFilters: filters,
            });

            expect(result[0].values).toEqual(["2024-04-01", "2024-06-30"]);
            expect(result[0]).not.toHaveProperty("relativeDateAnchors");
        });
    });

    describe("getPreviewFormData", () => {
        test.each([
            ["java.lang.Integer", "2024-01-15"],
            ["java.util.Collection", ["2024-01-15"]],
            ["java.lang.String", "2024-01-15"],
        ])(
            "stores date anchors separately for %s filter parameters",
            (className, expectedValue) => {
                const label = "Start Date";
                const filter = {
                    label,
                    className,
                    condition: "EQUALS",
                    dataType: "date",
                    values: ["2024-01-15"],
                    displayFormat: "YYYY-MM-DD",
                    valueFormat: "YYYY-MM-DD",
                    anchor: {
                        anchorDate: ANCHOR_DATE,
                        isAnchor: true,
                        relativePart: "month",
                    },
                };

                const formData = buildPreviewFormData([filter]);
                const anchorLabel = `${anchorConstant}${label}`;

                expect(formData.parameterAnchors).toEqual({
                    [anchorLabel]: ANCHOR_DATE,
                });
                expect(formData.designerProperties.parameters[0]).toEqual(
                    expect.objectContaining({ name: label, value: expectedValue })
                );
                expect(formData.designerProperties.parameters[0]).not.toHaveProperty(anchorLabel);
                expect(formData.connectionDetails).not.toHaveProperty(anchorLabel);
            }
        );

        test.each([
            ["start", "2024-01-01"],
            ["end", "2024-01-31"],
        ])(
            "stores anchor parameters for the %s of an IN_RANGE date filter",
            (label, expectedValue) => {
                const filter = {
                    label,
                    className: "java.lang.String",
                    condition: "IN_RANGE",
                    dataType: "date",
                    range: ["start", "end"],
                    values: ["2024-01-01", "2024-01-31"],
                    displayFormat: "YYYY-MM-DD",
                    valueFormat: "YYYY-MM-DD",
                    anchor: {
                        anchorDate: ANCHOR_DATE,
                        isAnchor: true,
                        relativePart: "month",
                    },
                };

                const formData = buildPreviewFormData([filter]);
                const anchorLabel = `${anchorConstant}${label}`;

                expect(formData.parameterAnchors[anchorLabel]).toBe(ANCHOR_DATE);
                expect(formData.designerProperties.parameters[0].value).toBe(expectedValue);
                expect(formData.designerProperties.parameters[0]).not.toHaveProperty(anchorLabel);
                expect(formData.connectionDetails).not.toHaveProperty(anchorLabel);
            }
        );

        test("uses the raw relative date value instead of formatting it again", () => {
            const filter = {
                label: "Start Date",
                className: "java.lang.String",
                condition: "EQUALS",
                dataType: "date",
                values: ["today-1"],
                displayFormat: "YYYY-MM-DD",
                valueFormat: "YYYY-MM-DD",
                anchor: {
                    anchorDate: ANCHOR_DATE,
                    isAnchor: true,
                    relativePart: "day",
                    part: "days",
                    value: 1,
                    direction: "last",
                },
            };

            const formData = buildPreviewFormData([filter]);

            expect(formData.designerProperties.parameters[0].value).toBe("today-1");
            expect(formData.connectionDetails["Start Date"]).toBe("today-1");
        });

        test("uses an empty string when an anchor date is missing", () => {
            const label = "Start Date";
            const formData = buildPreviewFormData([
                {
                    label,
                    className: "java.lang.String",
                    condition: "EQUALS",
                    dataType: "date",
                    values: ["2024-01-15"],
                    displayFormat: "YYYY-MM-DD",
                    valueFormat: "YYYY-MM-DD",
                    anchor: { isAnchor: true, relativePart: "month" },
                },
            ]);

            expect(formData.parameterAnchors[`${anchorConstant}${label}`]).toBe("");
        });

        test("omits parameterAnchors when no filter is anchored", () => {
            const formData = buildPreviewFormData([
                {
                    label: "Start Date",
                    className: "java.lang.String",
                    condition: "EQUALS",
                    dataType: "date",
                    values: ["2024-01-15"],
                    displayFormat: "YYYY-MM-DD",
                    valueFormat: "YYYY-MM-DD",
                    anchor: { isAnchor: false, relativePart: "month" },
                },
            ]);

            expect(formData).not.toHaveProperty("parameterAnchors");
        });

        test("generates inclusive relative expressions for both range endpoints", () => {
            const filters = getHcrParameterFilters({
                parameters: makeRelativeRangeParameters(),
                hcrDiagramNodesData: [],
            });
            const startDateFilter = filters.find(
                (filter) => filter.label === "startdate"
            );

            expect(startDateFilter.relativeDateAnchors).toHaveLength(2);

            const processedFilters = updateHCRRelativeDateFilters(
                updateDateRangeFilterValues(filters)
            );
            const formData = buildPreviewFormData(processedFilters);
            const parameters = formData.designerProperties.parameters;

            expect(parameters.find((parameter) => parameter.name === "startdate").value).toBe(
                "year-1"
            );
            expect(parameters.find((parameter) => parameter.name === "enddate").value).toBe(
                "year+1"
            );
        });
    });
});
