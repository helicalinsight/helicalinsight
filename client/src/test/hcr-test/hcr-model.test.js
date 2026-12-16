import hcrState from "../../../hcrState.json";
import {
    buildHcrModel,
    buildHcrReportState,
    detectHcrModelFormat,
    parseHcrModelText,
    serializeHcrModelText,
    validateHcrModel
} from "../../components/common/report-modal/hcr-model";
import { validateUnifiedReportModel } from "../../components/common/report-modal";

describe("buildHcrModel", () => {
    const model = buildHcrModel(hcrState);

    it("uses the detailed unified model shape", () => {
        expect(Object.keys(model)).toEqual([
            "version",
            "type",
            "profile",
            "data",
            "filters",
            "layout",
            "bands"
        ]);
        expect(model).toMatchObject({
            version: "1.0",
            type: "report",
            profile: "detailed"
        });
        expect(validateHcrModel(model).valid).toBe(true);
        expect(validateUnifiedReportModel({ model }).valid).toBe(true);
    });

    it("rejects HCR models with a non-detailed profile or non-array sections", () => {
        expect(
            validateHcrModel({ ...model, profile: "minimal" }).valid
        ).toBe(false);
        expect(
            validateHcrModel({
                ...model,
                data: {},
                filters: {},
                bands: {},
                layout: []
            }).valid
        ).toBe(false);
    });

    it("maps every HCR band and group band to state repeat metadata", () => {
        const bandNames = [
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
            "header",
            "footer"
        ];
        const bandModel = {
            ...model,
            bands: bandNames.map((name) => ({
                name,
                elements: [
                    {
                        id: `${name}-text`,
                        type: "text",
                        value: name,
                        position: { x: 0, y: 0, width: 100, height: 20 }
                    }
                ]
            }))
        };
        const reportState = buildHcrReportState(bandModel, hcrState);
        const nodes = reportState.hcrDiagramNodesData.reduce(
            (result, node) => {
                result[node.label] = node;
                return result;
            },
            {}
        );

        expect(nodes.title.repeat).toBe("rt");
        expect(nodes.title.rt).toBe("header");
        expect(nodes.summary.repeat).toBe("rt");
        expect(nodes.summary.rt).toBe("footer");
        expect(nodes.pageHeader.repeat).toBe("pg");
        expect(nodes.pageHeader.pg).toBe("header");
        expect(nodes.pageFooter.repeat).toBe("pg");
        expect(nodes.pageFooter.pg).toBe("footer");
        expect(nodes.columnHeader.repeat).toBe("cl");
        expect(nodes.columnFooter.repeat).toBe("cl");
        expect(nodes.detail.repeat).toBe("rd");
        expect(nodes.lastPageFooter.repeat).toBe("lpf");
        expect(nodes.noData.repeat).toBe("nd");
        expect(nodes.floating.repeat).toBe("na");
        expect(nodes.group_1_header.repeat).toBe("gp1");
        expect(nodes.group_1_header.gp).toBe("header");
        expect(nodes.group_1_footer.repeat).toBe("gp1");
        expect(nodes.group_1_footer.gp).toBe("footer");
        expect(nodes.header.repeat).toBe("rt");
        expect(nodes.footer.repeat).toBe("rt");
    });

    it("maps queries with fields and main/sub dataset flags", () => {
        expect(model.data).toHaveLength(2);
        expect(model.data[0]).toMatchObject({
            id: 1,
            name: "Query1",
            query: 'select * from "travel_details"',
            datasource: {
                id: "1",
                name: "SampleTravelDataDerby",
                type: "global.jdbc"
            },
            subDataset: true
        });
        expect(model.data[0].fields[0]).toEqual({
            name: "travel_id",
            type: "Integer"
        });
        expect(model.data[0].groups).toEqual([
            { name: "travel_date", expression: "$F{travel_date}" },
            { name: "travel_type", expression: "$F{travel_type}" }
        ]);
        expect(model.data[1]).toMatchObject({
            id: 2,
            name: "Query2",
            mainDataset: true
        });
    });

    it("maps filters without duplicating default control values", () => {
        expect(model.filters).toHaveLength(1);
        expect(model.filters[0]).toMatchObject({
            id: 1,
            name: "Parameter1",
            dataType: "String"
        });
        expect(model.filters[0].control).toBeUndefined();
    });

    it("omits filter options from the generated model", () => {
        const state = JSON.parse(JSON.stringify(hcrState));
        const parameterPane = state.dsPaneTypes.find(
            (pane) => pane.key === "parameter"
        );
        parameterPane.menu[0].parameterList = ["Domestic", "International"];

        const generated = buildHcrModel(state);

        expect(generated.filters[0].options).toBeUndefined();
    });

    it("maps layout, page and report calculations", () => {
        expect(model.layout.title).toBe("Untitled 1");
        expect(model.layout.page).toEqual({
            size: "A4",
            orientation: "portrait"
        });
        expect(model.layout.calculations).toEqual([
            {
                name: "Count_dim_id1",
                type: "Integer",
                calculation: "Count",
                expression: "$F{dim_id}",
                resetType: "Report"
            }
        ]);
    });

    it("groups diagram nodes into named bands", () => {
        const bandNames = model.bands.map((band) => band.name);
        expect(bandNames).toContain("title");
        expect(bandNames).toContain("detail");
        expect(bandNames).toContain("floating");
        const detail = model.bands.find((band) => band.name === "detail");
        expect(detail.elements.map((element) => element.type)).toContain("text");
        const floating = model.bands.find(
            (band) => band.name === "floating"
        );
        expect(floating.elements.map((element) => element.type)).toContain(
            "chart"
        );
    });

    it("omits unchanged default borders and padding from element styles", () => {
        const elements = model.bands.flatMap((band) => band.elements);
        const table = elements.find((element) => element.type === "table");
        const crosstab = elements.find(
            (element) => element.type === "crosstab"
        );
        const chart = elements.find((element) => element.type === "chart");

        expect(table.style?.borders).toBeUndefined();
        expect(table.style?.padding).toBeUndefined();
        expect(crosstab.style?.borders).toBeUndefined();
        expect(crosstab.style?.padding).toBeUndefined();
        expect(chart.style.borders).toBe("1px solid #000000");
        expect(chart.style.padding).toBe(3);
    });

    it("compacts border, padding and line styles in the model", () => {
        const pageStyle = model.layout.styles.find(
            (style) => style.name === "test"
        );
        const tableStyle = model.layout.styles.find(
            (style) => style.styleName === "TABLE_TH"
        );

        expect(pageStyle.borders).toEqual({
            top: "1px solid #f70f0f",
            bottom: "1px solid #8b572a",
            right: "1px solid #7ed321",
            left: "1px solid #000000"
        });
        expect(pageStyle.padding).toBe(1);
        expect(pageStyle.lineStyles).toBe("1px solid #f8e71c");
        expect(tableStyle.borders).toBe("1px solid #000103");
        expect(tableStyle.padding).toBe(0);
        expect(tableStyle.lineStyles).toBe("1px solid #000000");
    });

    it("uses appliesTo and omits internal table style flags", () => {
        const tableStyles = model.layout.styles.filter(
            (style) => style.tableId || style.crosstabId
        );
        const headerStyle = tableStyles.find(
            (style) => style.styleName === "TABLE_TH"
        );
        const columnHeaderStyle = tableStyles.find(
            (style) => style.styleName === "TABLE_CH"
        );
        const dataStyle = tableStyles.find(
            (style) => style.styleName === "TABLE_TD"
        );

        expect(headerStyle.appliesTo).toBe("tableHeaderFooter");
        expect(columnHeaderStyle.appliesTo).toBe(
            "columnAndGroupHeaderFooter"
        );
        expect(dataStyle.appliesTo).toBe("columnData");
        expect(dataStyle.isTD).toBe(true);
        tableStyles.forEach((style) => {
            expect(style.bandsApplicable).toBeUndefined();
            expect(style.isChanged).toBeUndefined();
            expect(style.isConditionalStyleReq).toBeUndefined();
        });
    });

    it("stores page, table and crosstab styles in layout.styles", () => {
        const elements = model.bands.flatMap((band) => band.elements);
        const table = elements.find((element) => element.type === "table");
        const crosstab = elements.find(
            (element) => element.type === "crosstab"
        );
        const pageStyle = model.layout.styles.find(
            (style) => style.name === "test"
        );
        const tableStyles = model.layout.styles.filter(
            (style) => style.tableId === table.id
        );
        const crosstabStyles = model.layout.styles.filter(
            (style) => style.crosstabId === crosstab.id
        );

        expect(pageStyle).toBeDefined();
        expect(tableStyles.map((style) => style.styleName)).toEqual([
            "TABLE_TH",
            "TABLE_CH",
            "TABLE_TD"
        ]);
        expect(crosstabStyles).toHaveLength(4);
        expect(
            elements.every((element) => element.styles === undefined)
        ).toBe(true);
    });

    it("maps table, crosstab and chart details", () => {
        const elements = model.bands.flatMap((band) => band.elements);
        const table = elements.find((element) => element.type === "table");
        const crosstab = elements.find(
            (element) => element.type === "crosstab"
        );
        const chart = elements.find((element) => element.type === "chart");

        expect(table).toMatchObject({
            dataset: 1,
            groupBy: ["travel_date", "travel_type"]
        });
        expect(table.columns).toEqual([
            { field: "travel_id" },
            { field: "travel_date", width: 143 },
            { field: "travel_type" },
            { field: "travel_medium" }
        ]);
        expect(crosstab).toMatchObject({
            dataset: 1,
            rows: [{ field: "source" }, { field: "destination" }],
            columns: [{ field: "travel_type" }, { field: "travel_medium" }],
            measures: [
                { field: "travel_id", aggregate: "Sum" },
                { field: "source_id", aggregate: "Sum" }
            ]
        });
        expect(chart).toMatchObject({
            dataset: 1,
            chartType: "bar",
            xField: "$F{fiscal_year}",
            yField: "$F{day_number}",
            colorField: "$F{dim_id}",
            labelField: "$F{fiscal_year}"
        });
        expect(chart.style.title.expression).toBe("Test");
    });
});

describe("buildHcrReportState", () => {
    it("round-trips the model back to an equivalent model", () => {
        const model = buildHcrModel(hcrState);
        const reportState = buildHcrReportState(model, hcrState);

        expect(buildHcrModel(reportState)).toEqual(model);
    });

    it("does not select a query when the model has no main dataset", () => {
        const model = buildHcrModel(hcrState);
        model.data.forEach((query) => delete query.mainDataset);

        const reportState = buildHcrReportState(model, hcrState);

        expect(reportState.selectedQueryId).toBeNull();
    });

    it("does not create a subdataset for the main dataset", () => {
        const model = buildHcrModel(hcrState);
        model.data[0].mainDataset = true;
        delete model.data[1].mainDataset;

        const reportState = buildHcrReportState(model, hcrState);

        expect(reportState.selectedQueryId).toBe(1);
        expect(
            reportState.subDataSets.some(
                (subDataSet) => String(subDataSet.id) === "1"
            )
        ).toBe(false);
        const mainQuery = buildHcrModel(reportState).data.find(
            (query) => query.mainDataset
        );
        expect(mainQuery.subDataset).toBeUndefined();
    });

    it("defaults select filters to the first executed field for display and value", () => {
        const model = buildHcrModel(hcrState);
        model.filters[0].control = "select";
        const state = JSON.parse(JSON.stringify(hcrState));
        const parameterPane = state.dsPaneTypes.find(
            (pane) => pane.key === "parameter"
        );
        parameterPane.menu[0].executeQueryData = {
            data: [],
            field: [{ name: "travel_type" }]
        };

        const reportState = buildHcrReportState(model, state);
        const filter = reportState.dsPaneTypes.find(
            (pane) => pane.key === "parameter"
        ).menu[0];

        expect(filter.canvasValues.filterType).toBe(
            "Query Based Dropdown List"
        );
        expect(filter.canvasValues.display).toBe("travel_type");
        expect(filter.canvasValues.value).toBe("travel_type");
    });

    it("rejects invalid main and subdataset combinations", () => {
        const bothRoles = buildHcrModel(hcrState);
        bothRoles.data[0].mainDataset = true;
        expect(validateHcrModel(bothRoles).errors.join(" ")).toContain(
            "cannot be both mainDataset and subDataset"
        );

        const multipleMain = buildHcrModel(hcrState);
        multipleMain.data[0].mainDataset = true;
        delete multipleMain.data[0].subDataset;
        expect(validateHcrModel(multipleMain).errors.join(" ")).toContain(
            "only one mainDataset"
        );

        const mainUsedByElement = buildHcrModel(hcrState);
        mainUsedByElement.bands
            .flatMap((band) => band.elements)
            .find((element) => element.type === "table").dataset = 2;
        expect(
            validateHcrModel(mainUsedByElement).errors.join(" ")
        ).toContain("references the mainDataset");
    });

    it("builds imported tables without default borders", () => {
        const model = buildHcrModel(hcrState);
        delete model.layout.styles;

        const reportState = buildHcrReportState(model, hcrState);
        const table = reportState.hcrDiagramNodesData.find(
            (node) => node.category === "advancedTable"
        );
        const tableStyles = reportState.tableStyles.filter(
            (style) => style.tableId === table.id
        );

        expect(table.applyDefaultBorders).toBe(false);
        expect(tableStyles.length).toBeGreaterThan(0);
        tableStyles.forEach((style) => {
            expect(style.borders).toEqual({});
        });
    });

    it("applies standard page size dimensions from the model", () => {
        const model = buildHcrModel(hcrState);
        model.layout.page.size = "A3";
        delete model.layout.page.width;
        delete model.layout.page.height;

        const reportState = buildHcrReportState(model, hcrState);

        expect(reportState.canvasProperties.layout.name).toBe("A3");
        expect(reportState.canvasProperties.layout.size).toEqual({
            width: 842,
            height: 1191
        });
    });

    it("decodes compact border and padding styles back into HCR state", () => {
        const model = buildHcrModel(hcrState);
        const reportState = buildHcrReportState(model, {
            ...hcrState,
            tableStyles: []
        });
        const chart = reportState.hcrDiagramNodesData.find(
            (node) => node.category === "chart"
        );
        const pageStyle =
            reportState.canvasProperties.pageStyles.options.find(
                (style) => style.styleName === "test"
            );
        const tableStyle = reportState.tableStyles.find(
            (style) => style.styleName === "TABLE_TH"
        );
        const dataStyle = reportState.tableStyles.find(
            (style) => style.styleName === "TABLE_TD"
        );
        const crosstabStyle = reportState.tableStyles.find(
            (style) => style.crosstabId
        );

        expect(chart.borders).toEqual({
            Top: { stroke: 1, style: "SOLID", color: "#000000" },
            Bottom: { stroke: 1, style: "SOLID", color: "#000000" },
            Right: { stroke: 1, style: "SOLID", color: "#000000" },
            Left: { stroke: 1, style: "SOLID", color: "#000000" }
        });
        expect(chart.padding).toEqual({
            Top: 3,
            Bottom: 3,
            Right: 3,
            Left: 3
        });
        expect(pageStyle.borders.Top).toEqual({
            stroke: 1,
            style: "SOLID",
            color: "#f70f0f"
        });
        expect(pageStyle.padding).toEqual({
            Top: 1,
            Bottom: 1,
            Right: 1,
            Left: 1
        });
        expect(pageStyle.lineStyles).toEqual({
            stroke: 1,
            style: "SOLID",
            color: "#f8e71c"
        });
        expect(tableStyle.borders.Top).toEqual({
            stroke: 1,
            style: "SOLID",
            color: "#000103"
        });
        expect(tableStyle.padding).toEqual({
            Top: 0,
            Bottom: 0,
            Right: 0,
            Left: 0
        });
        expect(tableStyle.lineStyles).toEqual({
            stroke: 1,
            style: "SOLID",
            color: "#000000"
        });
        expect(tableStyle.appliesTo).toBeUndefined();
        expect(tableStyle.bandsApplicable).toEqual([
            "tableHeader",
            "tableFooter"
        ]);
        expect(tableStyle.isChanged).toBe(false);
        expect(tableStyle.isConditionalStyleReq).toBe(true);
        expect(dataStyle.bandsApplicable).toEqual(["columnData"]);
        expect(crosstabStyle.appliesTo).toBeUndefined();
        expect(crosstabStyle.bandsApplicable).toBeUndefined();
        expect(crosstabStyle.isChanged).toBe(false);
        expect(crosstabStyle.isConditionalStyleReq).toBe(true);
    });

    it("rebuilds table and crosstab styles from layout.styles", () => {
        const model = buildHcrModel(hcrState);
        const reportState = buildHcrReportState(model, {
            ...hcrState,
            tableStyles: []
        });
        const tableStyle = reportState.tableStyles.find(
            (style) => style.styleName === "TABLE_TH"
        );
        const crosstabStyles = reportState.tableStyles.filter(
            (style) => style.crosstabId
        );

        expect(reportState.tableStyles).toHaveLength(7);
        expect(tableStyle.tableId).toBeDefined();
        expect(crosstabStyles).toHaveLength(4);
        expect(buildHcrModel(reportState)).toEqual(model);
    });

    it("preserves base report state that is not part of the model", () => {
        const model = buildHcrModel(hcrState);
        const reportState = buildHcrReportState(model, hcrState);

        expect(reportState.key).toBe(hcrState.key);
        expect(reportState.previewTag).toBe(hcrState.previewTag);
        expect(reportState.groupsOrder).toEqual(hcrState.groupsOrder);
        expect(reportState.groupCount).toBe(hcrState.groupCount);
        expect(reportState.pageDetails).toEqual(hcrState.pageDetails);
        expect(reportState.enableJRXML).toBe(hcrState.enableJRXML);
        expect(reportState.jrxmlPath).toBe(hcrState.jrxmlPath);
    });

    it("rebuilds a table when its columns change", () => {
        const model = buildHcrModel(hcrState);
        const table = model.bands
            .flatMap((band) => band.elements)
            .find((element) => element.type === "table");
        table.columns = [{ field: "travel_id" }, { field: "travel_type" }];

        const reportState = buildHcrReportState(model, hcrState);
        const tableNode = reportState.hcrDiagramNodesData.find(
            (node) => node.id === table.id
        );

        expect(tableNode.selectedColumnFields).toEqual([
            "travel_id",
            "travel_type"
        ]);
        expect(tableNode.columnOrder).toHaveLength(2);
        expect(
            Object.values(tableNode.nodes).map((node) => node.label)
        ).toEqual(
            expect.arrayContaining([
                "travel_id",
                "travel_type",
                "$F{travel_id}",
                "$F{travel_type}"
            ])
        );
    });

    it("rebuilds a crosstab when its rows change", () => {
        const model = buildHcrModel(hcrState);
        const crosstab = model.bands
            .flatMap((band) => band.elements)
            .find((element) => element.type === "crosstab");
        crosstab.rows = [{ field: "source" }];

        const reportState = buildHcrReportState(model, hcrState);
        const crosstabNode = reportState.hcrDiagramNodesData.find(
            (node) => node.id === crosstab.id
        );

        expect(crosstabNode.selectedRowFields).toEqual(["source"]);
        expect(crosstabNode.config.rowGroups[0].name).toBe("source");
    });

    it("updates the main dataset and selected query id", () => {
        const model = buildHcrModel(hcrState);
        model.data[0].mainDataset = true;
        delete model.data[1].mainDataset;

        const reportState = buildHcrReportState(model, hcrState);

        expect(reportState.selectedQueryId).toBe(1);
        expect(
            buildHcrModel(reportState).data.find(
                (query) => query.mainDataset
            ).id
        ).toBe(1);
    });
});

describe("HCR model text serialization", () => {
    const model = buildHcrModel(hcrState);

    it("serializes the model as canonical YAML and parses it back", () => {
        const modelText = serializeHcrModelText(model, "yaml");

        expect(modelText).toMatch(
            /^\$schema: \/schema\/hcr-model\nmodel:\n/
        );
        expect(parseHcrModelText(modelText, "yaml")).toEqual(model);
    });

    it("quotes static text fields in YAML output", () => {
        const labeledModel = JSON.parse(JSON.stringify(model));
        labeledModel.layout.title = "Travel Details";
        const elements = labeledModel.bands.flatMap((band) => band.elements);
        const table = elements.find((element) => element.type === "table");
        const chart = elements.find((element) => element.type === "chart");
        const text = elements.find((element) => element.type === "text");
        table.columns[0].label = "Travel ID";
        chart.style.title.expression = "Travel by Fiscal Year";
        text.value = "Date records";

        const modelText = serializeHcrModelText(labeledModel, "yaml");

        expect(modelText).toContain("title: 'Travel Details'");
        expect(modelText).toContain("label: 'Travel ID'");
        expect(modelText).toContain("value: 'Date records'");
        expect(modelText).toContain("expression: 'Travel by Fiscal Year'");
        expect(modelText).toContain("expression: '$F{travel_date}'");
        expect(parseHcrModelText(modelText, "yaml")).toEqual(labeledModel);
    });

    it("omits filter options from serialized specs", () => {
        const modelWithOptions = JSON.parse(JSON.stringify(model));
        modelWithOptions.filters[0].options = ["Domestic", "International"];

        const yamlText = serializeHcrModelText(modelWithOptions, "yaml");
        const jsonText = serializeHcrModelText(modelWithOptions, "json");

        expect(yamlText).not.toContain("options:");
        expect(parseHcrModelText(yamlText, "yaml").filters[0].options).toBeUndefined();
        expect(JSON.parse(jsonText).filters[0].options).toBeUndefined();
    });

    it("serializes the model as JSON and parses it back", () => {
        const modelText = serializeHcrModelText(model, "json");

        expect(modelText.trim().startsWith("{")).toBe(true);
        expect(parseHcrModelText(modelText, "json")).toEqual(model);
    });

    it("detects JSON and YAML model text", () => {
        expect(detectHcrModelFormat('{"version":"1.0"}')).toBe("json");
        expect(detectHcrModelFormat("[1, 2]")).toBe("json");
        expect(detectHcrModelFormat("version: '1.0'")).toBe("yaml");
        expect(detectHcrModelFormat("")).toBe("yaml");
    });
});
