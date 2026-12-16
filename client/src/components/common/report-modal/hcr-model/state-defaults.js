import { omitBy } from "lodash";
import { v4 as uuidv4 } from "uuid";
import {
  hcrDSParameter,
  hcrDSQuery,
} from "../../../hi-canned-reports/hcr-constants";
import { toJavaType } from "./utils";

export const getDefaultReportState = () => ({
  mode: "create",
  hcrDiagramNodesData: [],
  dsPaneTypes: [
    { key: "query", dataSourcePane: hcrDSQuery, menu: [] },
    { key: "parameter", dataSourcePane: hcrDSParameter, menu: [] },
  ],
  selectedQueryId: null,
  canvasProperties: {
    margin: {},
    layout: {
      name: "A4",
      orientation: "Portrait",
      size: { width: 595, height: 842 },
    },
    pageProperties: { columnCount: 1 },
    calculations: { selectCalculation: "", options: [], keyValuePairs: {} },
    previewParameters: { showParameters: true },
    groupProperties: { selectGroup: "", options: [], keyValuePairs: {} },
    pageStyles: {
      selectStyles: "",
      options: [],
      keyValuePairs: { borders: {}, padding: {}, lineStyles: {} },
    },
  },
  groupsOrder: [],
  groupCount: 0,
  previewTag: "",
  pageDetails: { totalPageCount: 10, currentPageNo: 1 },
  isPreviewing: false,
  isUpdatingCanvasPageStyles: false,
  hcrExportProperties: [],
  hcrQueryRunning: false,
  hcrTableClipboardData: {},
  subDataSets: [],
  tableStyles: [],
  enableJRXML: false,
  jrxmlPath: null,
});

export const getPane = (reportState, key) =>
  (reportState?.dsPaneTypes || []).find((pane) => pane.key === key);

export const ensurePane = (reportState, key, dataSourcePane) => {
  let pane = getPane(reportState, key);
  if (!pane) {
    pane = { key, dataSourcePane, menu: [] };
    reportState.dsPaneTypes = [...(reportState.dsPaneTypes || []), pane];
  }
  return pane;
};

export const getQueryFields = (reportState, datasetId) => {
  if (datasetId === undefined || datasetId === null || datasetId === "") {
    return [];
  }
  const query = (getPane(reportState, "query")?.menu || []).find(
    (item) => String(item.id) === String(datasetId)
  );
  if (query?.executeQueryData?.field?.length) {
    return query.executeQueryData.field;
  }
  const subDataSet = (reportState?.subDataSets || []).find(
    (item) => !item.isEmpty && String(item.id) === String(datasetId)
  );
  return subDataSet?.fields || [];
};

export const buildStateCalculation = (
  calculation = {},
  existingCalculations = []
) => {
  const existing = (existingCalculations || []).find(
    (item) => item.name === calculation.name
  );
  return omitBy(
    {
      ...(existing || {}),
      id: existing?.id || uuidv4(),
      name: calculation.name,
      className: toJavaType(calculation.type || existing?.className),
      calculation: calculation.calculation,
      expression: calculation.expression,
      resetType: calculation.resetType,
      resetGroup: calculation.resetGroup,
      increment: calculation.increment,
      incrementGroup: calculation.incrementGroup,
      initialValueExp: calculation.initialValueExp,
      incrementFactoryClassName: calculation.incrementFactoryClassName,
    },
    (value) => value === undefined || value === null
  );
};

export const createSubDataSetParameter = (parameter = {}) => ({
  id: uuidv4(),
  name: parameter.name || "Parameter",
  config: "",
  connectionDetails: null,
  executeQueryData: { data: [], field: [] },
  isNameEditable: false,
  isSaved: true,
  type: toJavaType(parameter.dataType),
  parameterList: [],
  canvasValues: {
    filterType: "Input",
    multipleType: false,
    disabled: false,
    isChecked: false,
    open: "'",
    close: "'",
    defaultValue: "",
  },
  mappingExpression: parameter.mappingExpression || "",
  isSubDSParameter: true,
});
