import "regenerator-runtime/runtime";
import React, { useState } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Provider } from "react-redux";
import { hcrDSQuery } from "../../../components/hi-canned-reports/hcr-constants";

let AdvancedTableProperties, handleRunQuery, hcrReducer, hcrTabInitialState;
const originalFetch = global.fetch;

beforeAll(() => {
  global.fetch = jest.fn((url, ...rest) => {
    if (String(url).includes(".wasm") || String(url).includes("muze")) {
      return new Promise(() => {});
    }
    return originalFetch(url, ...rest);
  });
  AdvancedTableProperties = require("../../../components/hi-canned-reports/hcrCanvas/advancedTableProperties").default;
  ({ handleRunQuery } = require("../../../components/hi-canned-reports/hcrHelperMethods"));
  ({ hcrReducer, hcrTabInitialState } = require("../../../redux/reducers/hCR.reducer"));
});

afterAll(() => {
  global.fetch = originalFetch;
});

const oldFields = [{ name: "travel_id" }, { name: "travel_date" }];
const oldTable = {
  id: "old-table",
  category: "advancedTable",
  selectedQueryID: "query-1",
  selectedFields: ["travel_id", "travel_date"],
  selectedColumnFields: ["travel_id", "travel_date"],
  isTableConstructed: true,
};

function createStore(
  selectedFields = ["travel_id", "travel_date"],
  datasetFields = oldFields,
) {
  const query = {
    id: "query-1",
    name: "Query 1",
    config: 'SELECT "source" FROM "travel_details"',
    connectionDetails: { id: "connection-1", baseType: "sql.jdbc" },
    parameterList: [],
    executeQueryData: { data: [], field: oldFields },
  };
  let present = {
    hcrTabData: {
      activeKey: "tab-1",
      panes: [{
        ...hcrTabInitialState,
        key: "tab-1",
        dsPaneTypes: [{ dataSourcePane: hcrDSQuery, menu: [query] }],
        subDataSets: [{
          id: "query-1",
          name: "Query 1",
          fields: datasetFields,
          selectedFields,
          selectedGroupFields: [],
        }],
        hcrDiagramNodesData: [oldTable],
      }],
    },
    hCROldConfigurations: {
      HCR: { HCR: { designerProperties: {} } },
      HcrPropertiesConfiguration: {},
    },
  };
  const listeners = new Set();
  const store = {
    getState: () => ({ cannedReports: { present } }),
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    dispatch: (action) => {
      if (typeof action === "function") return action(store.dispatch, store.getState);
      present = hcrReducer(present, action);
      listeners.forEach((listener) => listener());
      return action;
    },
  };
  return { store, query, pane: () => present.hcrTabData.panes[0] };
}

function runQuery(store, query, result, failed = false) {
  handleRunQuery({
    reqQuery: query,
    dispatch: store.dispatch,
    selectedDS: { dataSourcePane: hcrDSQuery },
    saveQueryReportState: (_, success) => success({ temp_uuid: "temp-1" }),
    saveExecuteReportQuery: (_, success, error) =>
      failed ? error(new Error("Query failed")) : success(result),
    Notify: { success: jest.fn() },
  });
}

const MockField = () => null;
const editorPanels = { InputFiled: MockField, InputNumberFiled: MockField };

function NewTable() {
  const [nodeConfig, setNodeConfig] = useState({
    id: "new-table",
    borders: {},
    padding: {},
    tableConfig: {},
    properties: [],
    width: 200,
    height: 200,
  });
  return (
    <AdvancedTableProperties
      EditorPanels={editorPanels}
      nodeConfig={nodeConfig}
      onNodeConfigChange={(key, value) =>
        setNodeConfig((current) => ({ ...current, [key]: value }))
      }
    />
  );
}

async function openSelect(label) {
  const select = screen.getByText(label)
    .closest(".property-label").parentElement.parentElement.querySelector(".ant-select");
  fireEvent.mouseDown(select.querySelector(".ant-select-selector"));
  await waitFor(() => {
    expect(document.querySelector(".ant-select-dropdown:not(.ant-select-dropdown-hidden)"))
      .toBeInTheDocument();
  });
  return document.querySelector(".ant-select-dropdown:not(.ant-select-dropdown-hidden)");
}

describe("9733: refreshed query fields in a new table", () => {
  it("offers only the latest query fields while preserving the existing table", async () => {
    const { store, query, pane } = createStore();
    runQuery(store, query, { data: [], field: [{ name: "source" }] });

    expect(pane().hcrDiagramNodesData).toEqual([oldTable]);
    render(<Provider store={store}><NewTable /></Provider>);

    let dropdown = await openSelect("Query");
    fireEvent.click(Array.from(dropdown.querySelectorAll(".ant-select-item-option"))
      .find((item) => item.textContent.trim() === "Query 1"));
    dropdown = await openSelect("Select Fields For Table Columns");
    const options = Array.from(dropdown.querySelectorAll(".ant-select-item-option"))
      .map((item) => item.textContent.trim());
    expect(options).toEqual(["source"]);
  });

  it("preserves a curated field selection when the query fields do not change", () => {
    const { store, query, pane } = createStore(["travel_id"]);
    runQuery(store, query, { data: [], field: [...oldFields].reverse() });
    expect(pane().subDataSets[0].selectedFields).toEqual(["travel_id"]);
    expect(pane().hcrDiagramNodesData).toEqual([oldTable]);
  });

  it("uses the complete new schema when fields are added and removed", () => {
    const { store, query, pane } = createStore(["travel_id"]);
    runQuery(store, query, {
      data: [],
      field: [{ name: "travel_id" }, { name: "source" }],
    });
    expect(pane().subDataSets[0].selectedFields).toEqual(["travel_id", "source"]);
  });

  it("repairs stale saved selections even if the dataset fields were already refreshed", () => {
    const newFields = [{ name: "source" }];
    const { store, query, pane } = createStore(["travel_id"], newFields);
    runQuery(store, query, { data: [], field: newFields });
    expect(pane().subDataSets[0].selectedFields).toEqual(["source"]);
  });

  it("clears stale selections when the result contains no fields", () => {
    const { store, query, pane } = createStore();
    runQuery(store, query, { data: [], field: [] });
    expect(pane().subDataSets[0].selectedFields).toEqual([]);
    expect(pane().hcrDiagramNodesData).toEqual([oldTable]);
  });

  it("keeps the previous dataset fields and selections when execution fails", () => {
    const { store, query, pane } = createStore();
    const log = jest.spyOn(console, "log").mockImplementation(() => {});
    try {
      runQuery(store, query, null, true);
      expect(pane().subDataSets[0].fields).toEqual(oldFields);
      expect(pane().subDataSets[0].selectedFields).toEqual(["travel_id", "travel_date"]);
      expect(pane().hcrDiagramNodesData).toEqual([oldTable]);
    } finally {
      log.mockRestore();
    }
  });
});
