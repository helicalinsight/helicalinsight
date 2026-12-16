import actionTypes from "../../redux/actions/actionTypes";
import {
  getHcrQueriesToRun,
  runHcrModelQueries,
} from "../../components/common/report-modal/hcr-model/query-runner";
import { handleRunQuery } from "../../components/hi-canned-reports/hcrHelperMethods";
import {
  hcrDSParameter,
  hcrDSQuery,
  hcrParaQueryBasedDropdownList,
} from "../../components/hi-canned-reports/hcr-constants";

jest.mock("../../components/hi-canned-reports/hcrHelperMethods", () => ({
  handleRunQuery: jest.fn(),
}));

const makeConnection = () => ({
  id: "1",
  baseType: "global.jdbc",
  type: "dynamicDataSource",
});

const makeReportState = () => ({
  dsPaneTypes: [
    {
      dataSourcePane: hcrDSQuery,
      menu: [
        {
          id: "data-query",
          config: 'select * from "travel_details"',
          connectionDetails: makeConnection(),
        },
      ],
    },
    {
      dataSourcePane: hcrDSParameter,
      menu: [
        {
          id: "select-filter",
          config: 'select distinct travel_type from "travel_details"',
          connectionDetails: makeConnection(),
          canvasValues: {
            filterType: hcrParaQueryBasedDropdownList,
          },
        },
        {
          id: "input-filter",
          canvasValues: { filterType: "Input" },
        },
      ],
    },
  ],
});

describe("HCR model query runner", () => {
  beforeEach(() => {
    handleRunQuery.mockReset();
    handleRunQuery.mockResolvedValue({
      success: true,
      data: { field: [{ name: "travel_type" }] },
    });
  });

  it("runs select filter queries before data queries", () => {
    const queries = getHcrQueriesToRun(makeReportState());

    expect(queries.map(({ query, dataSourcePane }) => [
      query.id,
      dataSourcePane,
    ])).toEqual([
      ["select-filter", hcrDSParameter],
      ["data-query", hcrDSQuery],
    ]);
  });

  it("executes queries and defaults select filter display and value", async () => {
    const dispatch = jest.fn();
    const reportState = makeReportState();

    const result = await runHcrModelQueries({
      reportState,
      dispatch,
      requestApi: {
        saveQueryReportState: jest.fn(),
        saveExecuteReportQuery: jest.fn(),
      },
    });

    expect(result).toEqual({ executed: 2, failed: 0 });
    expect(handleRunQuery).toHaveBeenCalledTimes(2);
    expect(handleRunQuery.mock.calls.map(([options]) => [
      options.reqQuery.id,
      options.selectedDS.dataSourcePane,
    ])).toEqual([
      ["select-filter", hcrDSParameter],
      ["data-query", hcrDSQuery],
    ]);
    expect(dispatch).toHaveBeenCalledWith(
      expect.objectContaining({
        type: actionTypes.HCR_DS_PANE_ITEM_EDIT,
        payload: expect.objectContaining({
          itemId: "select-filter",
          key: "canvasValues",
          value: expect.objectContaining({
            display: "travel_type",
            value: "travel_type",
          }),
        }),
      })
    );
    expect(dispatch).toHaveBeenCalledWith(
      expect.objectContaining({
        type: actionTypes.HCR_QUERY_RUNNING,
        payload: true,
      })
    );
    expect(dispatch).toHaveBeenCalledWith(
      expect.objectContaining({
        type: actionTypes.HCR_QUERY_RUNNING,
        payload: false,
      })
    );
  });

  it("continues after a failed query", async () => {
    handleRunQuery
      .mockResolvedValueOnce({ success: false })
      .mockResolvedValueOnce({ success: true, data: { field: [] } });
    const dispatch = jest.fn();

    const result = await runHcrModelQueries({
      reportState: makeReportState(),
      dispatch,
      requestApi: {
        saveQueryReportState: jest.fn(),
        saveExecuteReportQuery: jest.fn(),
      },
    });

    expect(result).toEqual({ executed: 1, failed: 1 });
    expect(handleRunQuery).toHaveBeenCalledTimes(2);
  });
});
