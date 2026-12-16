import "regenerator-runtime/runtime";
import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Provider } from "react-redux";
import { hcrDSQuery } from "../../../components/hi-canned-reports/hcr-constants";
import actionTypes from "../../../redux/actions/actionTypes";

let AdvancedTableProperties, CrosstabPropertiesV2, getHCRAdvanceComponentQueryMenu;
let hcrReducer, hcrTabInitialState, handleSaveHcr;
const originalFetch = global.fetch;

beforeAll(() => {
  global.fetch = jest.fn((url, ...rest) => {
    if (String(url).includes(".wasm") || String(url).includes("muze")) {
      return new Promise(() => {});
    }
    return originalFetch(url, ...rest);
  });
  AdvancedTableProperties = require("../../../components/hi-canned-reports/hcrCanvas/advancedTableProperties").default;
  CrosstabPropertiesV2 = require("../../../components/hi-canned-reports/hcrCanvas/crosstabPropertiesv2").default;
  ({ getHCRAdvanceComponentQueryMenu } = require("../../../components/hi-canned-reports/hcrCanvas/hcrCanvasPaneHelperMethods"));
  ({ handleSaveHcr } = require("../../../components/hi-canned-reports/hcrHelperMethods"));
  ({ hcrReducer, hcrTabInitialState } = require("../../../redux/reducers/hCR.reducer"));
});

afterAll(() => {
  global.fetch = originalFetch;
});

const makeSubDataSet = (id, overrides = {}) => ({
  id,
  name: id,
  isEmpty: false,
  ...overrides,
});

const makeNode = (id, category, selectedQueryID) => ({
  id,
  category,
  selectedQueryID,
});

const createState = ({ nodes = [], subDataSets = [] } = {}) => ({
  hcrTabData: {
    activeKey: "tab-1",
    panes: [{
      ...hcrTabInitialState,
      key: "tab-1",
      hcrDiagramNodesData: nodes,
      subDataSets,
    }],
  },
});

const getPane = (state) => state.hcrTabData.panes[0];
const getNodeIds = (state) => getPane(state).hcrDiagramNodesData.map((node) => node.id);
const setNodes = (nodes) => ({
  type: actionTypes.HCR_DIAGRAM_NODES_DATA,
  payload: { nodes, deleteAction: true },
});

const MockField = () => null;
const editorPanels = {
  InputFiled: MockField,
  InputNumberFiled: MockField,
  SelectField: MockField,
};

const renderProperties = (Component, overrides = {}) => {
  const pane = {
    key: "tab-1",
    dsPaneTypes: [{
      dataSourcePane: hcrDSQuery,
      menu: [
        {
          id: "shared-query",
          name: "Shared Query",
          executeQueryData: { data: [], field: [{ name: "region" }, { name: "sales" }] },
        },
        {
          id: "main-query",
          name: "Main Query",
          executeQueryData: { data: [], field: [{ name: "region" }] },
        },
      ],
    }],
    selectedQueryId: "main-query",
    subDataSets: [makeSubDataSet("shared-query", {
      selectedFields: ["region", "sales"],
      selectedGroupFields: ["region"],
    })],
    tableStyles: [],
  };
  const store = {
    getState: () => ({
      cannedReports: {
        present: {
          hcrTabData: { activeKey: "tab-1", panes: [pane] },
          hCROldConfigurations: {
            HCR: { HCR: { designerProperties: {} } },
            HcrPropertiesConfiguration: {},
          },
        },
      },
    }),
    subscribe: jest.fn(),
    dispatch: jest.fn(),
  };
  const onNodeConfigChange = jest.fn();
  render(
    <Provider store={store}>
      <Component
        EditorPanels={editorPanels}
        nodeConfig={{
          id: "component-1",
          selectedFields: [],
          selectedColumnFields: [],
          selectedGroupFields: [],
          selectedRowFields: [],
          selectedMeasures: [],
          borders: {},
          padding: {},
          tableConfig: {},
          properties: [],
          width: 200,
          height: 200,
          ...overrides,
        }}
        onNodeConfigChange={onNodeConfigChange}
      />
    </Provider>,
  );
  return { onNodeConfigChange, store };
};

const selectQuery = async (name) => {
  const querySelect = screen.getByText("Query")
    .closest(".property-label").parentElement.parentElement.querySelector(".ant-select");
  fireEvent.mouseDown(querySelect.querySelector(".ant-select-selector"));
  let option;
  await waitFor(() => {
    const dropdown = document.querySelector(".ant-select-dropdown:not(.ant-select-dropdown-hidden)");
    expect(dropdown).toBeInTheDocument();
    option = Array.from(dropdown.querySelectorAll(".ant-select-item-option"))
      .find((item) => item.textContent.trim() === name);
    expect(option).toBeDefined();
  });
  fireEvent.click(option);
};

describe("HCR subdataset reuse", () => {
  it("includes assigned queries in the menu but excludes queries without results or fields", () => {
    const activeTab = {
      subDataSets: [{ id: "shared-query" }, { id: "current-query" }],
      dsPaneTypes: [{
        dataSourcePane: hcrDSQuery,
        menu: [
          { id: "shared-query", executeQueryData: { data: [], field: [{ name: "field" }] } },
          { id: "current-query", executeQueryData: { data: [{ value: 1 }], field: [] } },
          { id: "unused-query", executeQueryData: { data: [], field: [{ name: "field" }] } },
          { id: "empty-query", executeQueryData: { data: [], field: [] } },
        ],
      }],
    };

    expect(getHCRAdvanceComponentQueryMenu(activeTab).map(({ id }) => id))
      .toEqual(["shared-query", "current-query", "unused-query"]);
  });

  it("initializes a new table with the shared selected fields and groups", async () => {
    const { onNodeConfigChange } = renderProperties(AdvancedTableProperties);

    await selectQuery("Shared Query");

    expect(onNodeConfigChange).toHaveBeenCalledWith(
      "copiedConfig",
      expect.objectContaining({
        selectedQueryID: "shared-query",
        selectedFields: ["region", "sales"],
        selectedGroupFields: ["region"],
      }),
    );
  });

  it("initializes a new crosstab with the shared selected fields", async () => {
    const { onNodeConfigChange } = renderProperties(CrosstabPropertiesV2);

    await selectQuery("Shared Query");

    expect(onNodeConfigChange).toHaveBeenCalledWith(
      "copiedConfig",
      expect.objectContaining({
        selectedQueryID: "shared-query",
        selectedFields: ["region", "sales"],
      }),
    );
  });

  it("excludes the main dataset from new component query menus", () => {
    const activeTab = {
      selectedQueryId: "main-query",
      subDataSets: [{ id: "shared-query" }],
      dsPaneTypes: [{
        dataSourcePane: hcrDSQuery,
        menu: [
          { id: "shared-query", executeQueryData: { data: [], field: [{ name: "region" }] } },
          { id: "main-query", executeQueryData: { data: [], field: [{ name: "region" }] } },
        ],
      }],
    };

    expect(getHCRAdvanceComponentQueryMenu(activeTab).map(({ id }) => id))
      .toEqual(["shared-query"]);
  });

  it.each([
    ["table", () => AdvancedTableProperties],
    ["crosstab", () => CrosstabPropertiesV2],
  ])("applies a new %s without creating a duplicate shared subdataset", (_, getComponent) => {
    const copiedConfig = {
      id: "component-1",
      selectedQueryID: "shared-query",
      selectedFields: ["region", "sales"],
      selectedGroupFields: ["region"],
      selectedColumnFields: ["region"],
      selectedRowFields: ["sales"],
      selectedMeasures: ["sales"],
      measuresAggregateMap: { sales: "Sum" },
      borders: {},
      padding: {},
      tableConfig: {},
      properties: [],
      width: 200,
      height: 200,
    };
    const { store } = renderProperties(getComponent(), { copiedConfig });

    fireEvent.click(screen.getByRole("button", { name: "Apply" }));

    expect(store.dispatch).toHaveBeenCalledWith(expect.objectContaining({
      type: actionTypes.HCR_EDIT_NODE,
      payload: expect.objectContaining({
        propertiesToBeChange: expect.objectContaining({ selectedQueryID: "shared-query" }),
      }),
    }));
    expect(store.dispatch).not.toHaveBeenCalledWith(expect.objectContaining({
      type: actionTypes.HCR_UPDATE_SUB_DATASETS,
      payload: expect.objectContaining({ actionType: "add" }),
    }));
  });

  it("saves one shared subdataset and both component references", () => {
    const subDataSet = makeSubDataSet("query-1", {
      fields: [{ name: "sales" }],
      groups: [{ name: "region" }],
      parameters: [{ name: "country" }],
    });
    const nodes = [
      makeNode("table-1", "advancedTable", "query-1"),
      makeNode("ct-1", "crosstabv2", "query-1"),
    ];
    const saveHcrRequest = jest.fn();

    handleSaveHcr({
      dsPaneTypes: [],
      hcrDiagramNodesData: nodes,
      subDataSets: [subDataSet],
      saveHcrRequest,
    });

    const saved = saveHcrRequest.mock.calls[0][0];
    expect(saved.state.subDataSets).toEqual([subDataSet]);
    expect(saved.diagram.nodes).toEqual(nodes);
  });

  it.each([
    ["advancedTable", "crosstabv2"],
    ["crosstabv2", "advancedTable"],
    ["advancedTable", "advancedTable"],
    ["advancedTable", "chart"],
    ["chart", "advancedTable"],
  ])("keeps a shared subdataset available after deleting both %s and %s", (deletedCategory, remainingCategory) => {
    const subDataSet = makeSubDataSet("query-1", {
      fields: [{ name: "sales" }],
      groups: [{ name: "region" }],
      calculations: [{ name: "total" }],
      parameters: [{ name: "country" }],
    });
    const state = createState({
      nodes: [
        makeNode("table-1", deletedCategory, "query-1"),
        makeNode("ct-1", remainingCategory, "query-1"),
      ],
      subDataSets: [subDataSet],
    });

    const nextState = hcrReducer(state, {
      type: actionTypes.HCR_DELETE_NODE,
      payload: { nodeId: "table-1" },
    });

    expect(getNodeIds(nextState)).toEqual(["ct-1"]);
    expect(getPane(nextState).subDataSets).toEqual([subDataSet]);

    const finalState = hcrReducer(nextState, {
      type: actionTypes.HCR_DELETE_NODE,
      payload: { nodeId: "ct-1" },
    });
    expect(getPane(finalState).subDataSets).toEqual([]);
  });

  it("preserves subdatasets used by survivors and those made unreferenced by multi-delete", () => {
    const shared = makeSubDataSet("query-1", { groups: [{ name: "region" }] });
    const state = createState({
      nodes: [
        makeNode("table-1", "advancedTable", "query-1"),
        makeNode("ct-1", "crosstabv2", "query-1"),
        makeNode("table-2", "advancedTable", "query-2"),
      ],
      subDataSets: [shared, makeSubDataSet("query-2")],
    });

    const nextState = hcrReducer(state, {
      type: actionTypes.HCR_DELETE_NODES,
      payload: ["table-1", "table-2"],
    });

    expect(getNodeIds(nextState)).toEqual(["ct-1"]);
    expect(getPane(nextState).subDataSets).toEqual([shared]);

    const finalState = hcrReducer(nextState, {
      type: actionTypes.HCR_DELETE_NODES,
      payload: ["ct-1"],
    });
    expect(getPane(finalState).subDataSets).toEqual([]);
  });

  it("preserves subdatasets when the canvas removes all components", () => {
    const table = makeNode("table-1", "advancedTable", "query-1");
    const crosstab = makeNode("ct-1", "crosstabv2", "query-1");
    const subDataSet = makeSubDataSet("query-1", {
      groups: [{ name: "region" }],
      parameters: [{ name: "country" }],
    });
    const state = createState({ nodes: [table, crosstab], subDataSets: [subDataSet] });

    const nextState = hcrReducer(state, setNodes([crosstab]));

    expect(getPane(nextState).subDataSets).toEqual([subDataSet]);
    const finalState = hcrReducer(nextState, setNodes([]));
    expect(getPane(finalState).subDataSets).toEqual([]);
  });
});
