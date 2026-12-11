import "regenerator-runtime/runtime";
import actionTypes from "../../../redux/actions/actionTypes";
import { hcrDSQuery } from "../../../components/hi-canned-reports/hcr-constants";
import {
  hcrReducer,
  hcrTabInitialState,
} from "../../../redux/reducers/hCR.reducer";

const createState = ({ queries = [], subDataSets = [] } = {}) => ({
  hcrTabData: {
    activeKey: "tab-1",
    panes: [
      {
        ...hcrTabInitialState,
        key: "tab-1",
        dsPaneTypes: hcrTabInitialState.dsPaneTypes.map((ds) =>
          ds.dataSourcePane === hcrDSQuery ? { ...ds, menu: queries } : ds,
        ),
        selectedDS: { dataSourcePane: hcrDSQuery, id: queries[0]?.id },
        subDataSets,
      },
    ],
  },
});

const getPane = (state) => state.hcrTabData.panes[0];
const getQueries = (state) =>
  getPane(state).dsPaneTypes.find((ds) => ds.dataSourcePane === hcrDSQuery).menu;
const subDataSetIds = (state) => getPane(state).subDataSets.map((s) => s.id);

const deleteQuery = (state, itemId) =>
  hcrReducer(state, {
    type: actionTypes.HCR_DS_PANE_ITEM_DELETE,
    payload: { dataSourcePane: hcrDSQuery, itemId },
  });

const addQuery = (state) =>
  hcrReducer(state, {
    type: actionTypes.HCR_DS_PANE_ITEM_ADD,
    payload: hcrDSQuery,
  });

describe("deleting a query removes its subdataset", () => {
  it("removes the subdataset and its EMPTY_ placeholder when the query is deleted", () => {
    const state = createState({
      queries: [{ id: 1, name: "Query1" }, { id: 2, name: "Query2" }],
      subDataSets: [{ id: 1 }, { id: "EMPTY_1" }, { id: 2 }],
    });

    expect(subDataSetIds(deleteQuery(state, 1))).toEqual([2]);
  });

  it("does not treat a new query as a subdataset after the only query is deleted", () => {
    const state = createState({
      queries: [{ id: 1, name: "Query1" }],
      subDataSets: [{ id: 1, parameters: [{ id: "p1" }] }],
    });

    const next = addQuery(deleteQuery(state, 1));
    const [newQuery] = getQueries(next);

    expect(subDataSetIds(next)).not.toContain(newQuery.id);
  });
});
