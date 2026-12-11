import { getHcrParameterFilters } from "../../../components/hi-canned-reports/hcrHelperMethods";

const buildParameters = (filterType, displayFormat, valueFormat) => ({
  menu: [
    {
      id: 1,
      name: "startdate",
      type: "java.lang.String",
      canvasValues: {
        filterType,
        defaultValue: "",
        displayFormat,
        valueFormat,
        isChecked: false,
      },
    },
  ],
});

describe("HCR date parameter formats in preview filters", () => {
  test.each([
    ["Date", "DD-MM-YYYY", "YYYY/MM/DD", "date"],
    ["Date and Time", "DD-MM-YYYY HH:mm", "YYYY/MM/DD HH:mm", "dateTime"],
  ])("%s filter uses the selected formats", (filterType, display, value, dataType) => {
    const [filter] = getHcrParameterFilters({
      parameters: buildParameters(filterType, display, value),
      hcrDiagramNodesData: [],
    });

    expect(filter.dataType).toBe(dataType);
    expect(filter.displayFormat).toBe(display);
    expect(filter.valueFormat).toBe(value);
    // `format` is what the shared HReport date picker reads to render the value.
    expect(filter.format).toBe(display);
  });

  test("falls back to default formats when none are selected", () => {
    const [filter] = getHcrParameterFilters({
      parameters: buildParameters("Date", undefined, undefined),
      hcrDiagramNodesData: [],
    });

    expect(filter.displayFormat).toBe("YYYY-MM-DD");
    expect(filter.valueFormat).toBe("YYYY-MM-DD");
    expect(filter.format).toBe("YYYY-MM-DD");
  });
});
