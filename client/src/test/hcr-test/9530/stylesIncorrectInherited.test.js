import { hcrTableBandsTypes } from "../../../components/hi-canned-reports/hcr-constants";
import { getAdvancedTableConfig, getTableStyles } from "../../../components/hi-canned-reports/hcrCanvas/hcrCanvasPaneHelperMethods";
import { updateCanvasTabViewComponent } from "../../../components/hi-canned-reports/hcrHelperMethods";

describe("advanced table style isolation", () => {
    const tableId = "table-2";
    const firstTableStyles = getTableStyles("table-1", 0);
    firstTableStyles[0].fill = "#FF0000";
    const secondTableStyles = getTableStyles(tableId, 1);
    const activeReport = { tableStyles: [...firstTableStyles, ...secondTableStyles] };

    const makeTable = () => ({
        id: tableId,
        width: 100,
        ...getAdvancedTableConfig(1, 100, {
            addTableHeader: true,
            addColumnHeader: true,
            addGroupHeader: true,
            addGroupFooter: true,
        }, [], ["existing-group"], secondTableStyles),
    });

    const expectTableStyles = (cells) => {
        expect(cells.length).toBeGreaterThan(0);
        cells.forEach((cell) => {
            const expected = secondTableStyles.find((style) => style.bandsApplicable.includes(cell.bandType));
            expect(cell.styleNameReference).toBe(expected.id);
        });
    };

    test.each(["addColumn", "createNewColAndAddNodes"])(
        "%s assigns the current table's styles to new cells",
        (actionType) => {
            const table = makeTable();
            updateCanvasTabViewComponent(table, actionType, {
                columnIndex: 1,
                width: 100,
                record: { name: "source" },
                activeReport,
            });

            const newColumnId = table.columnOrder[1];
            const cells = Object.values(table.cells).filter((cell) => cell.columnId === newColumnId);
            expectTableStyles(cells);
            if (actionType === "createNewColAndAddNodes") {
                expect(cells.find((cell) => cell.bandType === hcrTableBandsTypes.COLUMN_HEADER).nodeIds).toHaveLength(1);
                expect(cells.find((cell) => cell.bandType === hcrTableBandsTypes.COLUMN_DATA).nodeIds).toHaveLength(1);
            }
        }
    );

    test.each(["addNewGroup", "removeOldGroupsAndAddNew"])(
        "%s assigns the current table's styles to group cells",
        (actionType) => {
            const table = makeTable();
            updateCanvasTabViewComponent(table, actionType, {
                groupField: "new-group",
                groupFields: ["new-group"],
                activeReport,
            });

            const cells = Object.values(table.cells).filter((cell) => cell.groupField === "new-group");
            expect(cells).toHaveLength(2);
            expectTableStyles(cells);
        }
    );

    test("does not use another table's styles when this table has none", () => {
        const table = makeTable();
        updateCanvasTabViewComponent(table, "createNewColAndAddNodes", {
            width: 100,
            record: { name: "source" },
            activeReport: { tableStyles: firstTableStyles },
        });

        const cells = Object.values(table.cells).filter((cell) => cell.columnId === table.columnOrder[1]);
        expect(cells.length).toBeGreaterThan(0);
        cells.forEach((cell) => expect(cell.styleNameReference).toBeUndefined());
    });
});
