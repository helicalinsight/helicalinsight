import "regenerator-runtime/runtime";
import actionTypes from "../../redux/actions/actionTypes";
import {
  hcrReducer,
  hcrTabInitialState,
} from "../../redux/reducers/hCR.reducer";

const makeSubDataSet = (id, overrides = {}) => ({
  id,
  name: id,
  isEmpty: false,
  ...overrides,
});

const makeNode = (id, category, selectedQueryID, overrides = {}) => ({
  id,
  category,
  ...(selectedQueryID && { selectedQueryID }),
  ...overrides,
});

const createState = ({
  nodes = [],
  subDataSets = [],
  tableStyles = [],
} = {}) => ({
  hcrTabData: {
    activeKey: "tab-1",
    panes: [
      {
        ...hcrTabInitialState,
        key: "tab-1",
        hcrDiagramNodesData: nodes,
        subDataSets,
        tableStyles,
      },
    ],
  },
});

const getPane = (state) => state.hcrTabData.panes[0];

const getNodeIds = (state) =>
  getPane(state).hcrDiagramNodesData.map((node) => node.id);

const getSubDataSetIds = (state) =>
  getPane(state).subDataSets.map((subDataSet) => subDataSet.id);

const setNodes = (payload) => ({
  type: actionTypes.HCR_DIAGRAM_NODES_DATA,
  payload,
});

describe("hcrReducer HCR_DIAGRAM_NODES_DATA subdataset preservation", () => {
  it("keeps the existing array payload behaviour without touching sub data sets", () => {
    const state = createState({
      nodes: [makeNode("table-1", "advancedTable", "query-1")],
      subDataSets: [makeSubDataSet("query-1")],
    });

    const nextState = hcrReducer(
      state,
      setNodes([makeNode("table-2", "advancedTable", "query-2")]),
    );

    expect(getNodeIds(nextState)).toEqual(["table-2"]);
    expect(getSubDataSetIds(nextState)).toEqual(["query-1"]);
  });

  it("accepts an object payload with nodes and leaves sub data sets unchanged", () => {
    const state = createState({
      nodes: [makeNode("table-1", "advancedTable", "query-1")],
      subDataSets: [makeSubDataSet("query-1")],
    });

    const nextState = hcrReducer(
      state,
      setNodes({
        nodes: [makeNode("table-2", "advancedTable", "query-2")],
      }),
    );

    expect(getNodeIds(nextState)).toEqual(["table-2"]);
    expect(getSubDataSetIds(nextState)).toEqual(["query-1"]);
  });

  it("removes the deleted component's subdataset and placeholder", () => {
    const state = createState({
      nodes: [makeNode("table-1", "advancedTable", "query-1")],
      subDataSets: [
        makeSubDataSet("query-1"),
        makeSubDataSet("EMPTY_table-1", { isEmpty: true }),
      ],
    });

    const nextState = hcrReducer(
      state,
      setNodes({ nodes: [], deleteAction: true }),
    );

    expect(getNodeIds(nextState)).toEqual([]);
    expect(getSubDataSetIds(nextState)).toEqual([]);
  });

  it("preserves referenced sub data sets and drops unreferenced ones after canvas deletion", () => {
    const state = createState({
      nodes: [
        makeNode("table-1", "advancedTable", "query-1"),
        makeNode("ct-1", "crosstabv2", "query-2"),
      ],
      subDataSets: [
        makeSubDataSet("query-1"),
        makeSubDataSet("query-2"),
        makeSubDataSet("query-3"),
        makeSubDataSet("EMPTY-table-1", { isEmpty: true }),
      ],
    });

    const nextState = hcrReducer(
      state,
      setNodes({
        nodes: [
          makeNode("table-1", "advancedTable", "query-1"),
          makeNode("ct-1", "crosstabv2", "query-2"),
          makeNode("text-1", "text"),
        ],
        deleteAction: true,
      }),
    );

    expect(getSubDataSetIds(nextState)).toEqual(["query-1", "query-2"]);
  });

  it("removes the subdataset when its last component is removed", () => {
    const state = createState({
      nodes: [makeNode("table-1", "advancedTable", "query-1")],
      subDataSets: [makeSubDataSet("query-1")],
    });

    const nextState = hcrReducer(
      state,
      setNodes({
        nodes: [makeNode("text-1", "text")],
        deleteAction: true,
      }),
    );

    expect(getNodeIds(nextState)).toEqual(["text-1"]);
    expect(getSubDataSetIds(nextState)).toEqual([]);
  });
});

describe("hcrReducer HCR_DELETE_NODE subdataset preservation", () => {
  it("removes the subdataset owned by a deleted advanced table", () => {
    const state = createState({
      nodes: [
        makeNode("table-1", "advancedTable", "query-1"),
        makeNode("table-2", "advancedTable", "query-2"),
      ],
      subDataSets: [makeSubDataSet("query-1"), makeSubDataSet("query-2")],
    });

    const nextState = hcrReducer(state, {
      type: actionTypes.HCR_DELETE_NODE,
      payload: { nodeId: "table-1" },
    });

    expect(getNodeIds(nextState)).toEqual(["table-2"]);
    expect(getSubDataSetIds(nextState)).toEqual(["query-2"]);
  });

  it("removes the subdataset when a crosstab is deleted", () => {
    const state = createState({
      nodes: [makeNode("ct-1", "crosstabv2", "query-1")],
      subDataSets: [
        makeSubDataSet("query-1"),
        makeSubDataSet("query-2"),
      ],
    });

    const nextState = hcrReducer(state, {
      type: actionTypes.HCR_DELETE_NODE,
      payload: { nodeId: "ct-1" },
    });

    expect(getNodeIds(nextState)).toEqual([]);
    expect(getSubDataSetIds(nextState)).toEqual([]);
  });

  it("keeps sub data sets used by advanced components when a non-advanced node is deleted", () => {
    const state = createState({
      nodes: [
        makeNode("text-1", "text", "query-1"),
        makeNode("table-1", "advancedTable", "query-2"),
      ],
      subDataSets: [makeSubDataSet("query-1"), makeSubDataSet("query-2")],
    });

    const nextState = hcrReducer(state, {
      type: actionTypes.HCR_DELETE_NODE,
      payload: { nodeId: "text-1" },
    });

    expect(getNodeIds(nextState)).toEqual(["table-1"]);
    expect(getSubDataSetIds(nextState)).toEqual(["query-2"]);
  });

  it("removes the placeholder of a deleted component without a selected query", () => {
    const state = createState({
      nodes: [makeNode("table-1", "advancedTable")],
      subDataSets: [
        makeSubDataSet("query-1"),
        makeSubDataSet("EMPTY_table-1", { isEmpty: true }),
      ],
    });

    const nextState = hcrReducer(state, {
      type: actionTypes.HCR_DELETE_NODE,
      payload: { nodeId: "table-1" },
    });

    expect(getNodeIds(nextState)).toEqual([]);
    expect(getSubDataSetIds(nextState)).toEqual([]);
  });
});

describe("hcrReducer HCR_DELETE_NODES subdataset preservation", () => {
  it("removes sub data sets owned by deleted advanced components", () => {
    const state = createState({
      nodes: [
        makeNode("table-1", "advancedTable", "query-1"),
        makeNode("ct-1", "crosstabv2", "query-2"),
        makeNode("table-2", "advancedTable", "query-3"),
      ],
      subDataSets: [
        makeSubDataSet("query-1"),
        makeSubDataSet("query-2"),
        makeSubDataSet("query-3"),
      ],
    });

    const nextState = hcrReducer(state, {
      type: actionTypes.HCR_DELETE_NODES,
      payload: ["table-1", "ct-1"],
    });

    expect(getNodeIds(nextState)).toEqual(["table-2"]);
    expect(getSubDataSetIds(nextState)).toEqual([
      "query-3",
    ]);
  });

  it("keeps sub data sets used by advanced components when non-advanced nodes are deleted", () => {
    const state = createState({
      nodes: [
        makeNode("text-1", "text", "query-1"),
        makeNode("table-1", "advancedTable", "query-2"),
      ],
      subDataSets: [makeSubDataSet("query-1"), makeSubDataSet("query-2")],
    });

    const nextState = hcrReducer(state, {
      type: actionTypes.HCR_DELETE_NODES,
      payload: ["text-1"],
    });

    expect(getNodeIds(nextState)).toEqual(["table-1"]);
    expect(getSubDataSetIds(nextState)).toEqual(["query-2"]);
  });

  it("skips advanced components without a selected query", () => {
    const state = createState({
      nodes: [
        makeNode("table-1", "advancedTable"),
        makeNode("table-2", "advancedTable", "query-2"),
      ],
      subDataSets: [
        makeSubDataSet("query-1"),
        makeSubDataSet("query-2"),
        makeSubDataSet("EMPTY_table-1", { isEmpty: true }),
      ],
    });

    const nextState = hcrReducer(state, {
      type: actionTypes.HCR_DELETE_NODES,
      payload: ["table-1"],
    });

    expect(getNodeIds(nextState)).toEqual(["table-2"]);
    expect(getSubDataSetIds(nextState)).toEqual(["query-2"]);
  });
});

describe("hcrReducer subdataset cleanup after query reassignment", () => {
  it("removes a table's previous subdataset after tableProperties updates its query", () => {
    const state = createState({
      nodes: [makeNode("table-1", "advancedTable", "query-1")],
      subDataSets: [makeSubDataSet("query-1"), makeSubDataSet("query-2")],
    });

    const nextState = hcrReducer(state, {
      type: actionTypes.HCR_UPDATE_CANVAS_TAB_VIEW_COMPONENT,
      payload: {
        id: "table-1",
        actionType: "tableProperties",
        properties: { selectedQueryID: "query-2" },
      },
    });

    expect(nextState.hcrTabData.panes[0].hcrDiagramNodesData[0].selectedQueryID).toBe("query-2");
    expect(getSubDataSetIds(nextState)).toEqual(["query-2"]);
  });

  it("removes a crosstab's previous subdataset after crosstabProperties updates its query", () => {
    const state = createState({
      nodes: [makeNode("ct-1", "crosstabv2", "query-1")],
      subDataSets: [makeSubDataSet("query-1"), makeSubDataSet("query-2")],
    });

    const nextState = hcrReducer(state, {
      type: actionTypes.HCR_UPDATE_CROSSTAB_COMPONENT,
      payload: {
        id: "ct-1",
        actionType: "crosstabProperties",
        properties: { selectedQueryID: "query-2" },
      },
    });

    expect(nextState.hcrTabData.panes[0].hcrDiagramNodesData[0].selectedQueryID).toBe("query-2");
    expect(getSubDataSetIds(nextState)).toEqual(["query-2"]);
  });

  it("preserves a reassigned subdataset when another component still uses it", () => {
    const state = createState({
      nodes: [
        makeNode("table-1", "advancedTable", "query-1"),
        makeNode("table-2", "advancedTable", "query-1"),
      ],
      subDataSets: [makeSubDataSet("query-1"), makeSubDataSet("query-2")],
    });

    const nextState = hcrReducer(state, {
      type: actionTypes.HCR_UPDATE_CANVAS_TAB_VIEW_COMPONENT,
      payload: {
        id: "table-1",
        actionType: "tableProperties",
        properties: { selectedQueryID: "query-2" },
      },
    });

    expect(getSubDataSetIds(nextState)).toEqual(["query-1", "query-2"]);
  });
});
