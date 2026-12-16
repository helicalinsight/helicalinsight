import { hcrActions } from "../../../../redux/actions";
import {
  hcrDSParameter,
  hcrDSQuery,
  hcrParaQueryBasedDropdownList,
} from "../../../hi-canned-reports/hcr-constants";

const getPaneMenu = (reportState = {}, dataSourcePane) =>
  (reportState?.dsPaneTypes || []).find(
    (pane) => pane.dataSourcePane === dataSourcePane
  )?.menu || [];

const canRunQuery = (query = {}) =>
  Boolean(query?.config?.trim() && query?.connectionDetails);

const isSelectFilterQuery = (query = {}) =>
  query?.canvasValues?.filterType === hcrParaQueryBasedDropdownList;

const getFirstFieldName = (queryResponse = {}) =>
  (queryResponse?.field || []).find((field) => field?.name)?.name;

export const getHcrQueriesToRun = (reportState = {}) => {
  const parameterMenu = getPaneMenu(reportState, hcrDSParameter);
  const queryMenu = getPaneMenu(reportState, hcrDSQuery);
  return [
    ...parameterMenu
      .filter((query) => isSelectFilterQuery(query) && canRunQuery(query))
      .map((query) => ({
        query,
        dataSourcePane: hcrDSParameter,
        isFilter: true,
      })),
    ...queryMenu
      .filter(canRunQuery)
      .map((query) => ({ query, dataSourcePane: hcrDSQuery })),
  ];
};

const applySelectFilterDefaults = ({ dispatch, query, queryResponse }) => {
  const firstFieldName = getFirstFieldName(queryResponse);
  if (!firstFieldName) return;
  const canvasValues = query.canvasValues || {};
  const fieldNames = (queryResponse?.field || [])
    .map((field) => field?.name)
    .filter(Boolean);
  const display = fieldNames.includes(canvasValues.display)
    ? canvasValues.display
    : firstFieldName;
  const value = fieldNames.includes(canvasValues.value)
    ? canvasValues.value
    : firstFieldName;
  if (display === canvasValues.display && value === canvasValues.value) {
    return;
  }
  dispatch(
    hcrActions.handleEditingDsPaneItem({
      dataSourcePane: hcrDSParameter,
      itemId: query.id,
      key: "canvasValues",
      value: {
        ...canvasValues,
        display,
        value,
      },
    })
  );
};

export const runHcrModelQueries = async ({
  reportState = {},
  dispatch,
  requestApi,
  onError = () => {},
}) => {
  const queriesToRun = getHcrQueriesToRun(reportState);
  if (!queriesToRun.length) return { executed: 0, failed: 0 };

  let handleRunQuery;
  let requestApis = requestApi;
  try {
    ({ handleRunQuery } = await import(
      "../../../hi-canned-reports/hcrHelperMethods"
    ));
    if (!requestApis) {
      const { default: requests } = await import("../../../../base/requests");
      requestApis = requests.cannedReport(dispatch);
    }
  } catch (error) {
    console.log(error);
    onError(error);
    return { executed: 0, failed: queriesToRun.length };
  }

  const { saveQueryReportState, saveExecuteReportQuery } = requestApis;
  const paraList = getPaneMenu(reportState, hcrDSParameter);
  let executed = 0;
  let failed = 0;

  dispatch(hcrActions.setHcrQueryRunning(true));
  try {
    for (const { query, dataSourcePane, isFilter } of queriesToRun) {
      let result = { success: false };
      try {
        result = await handleRunQuery({
          reqQuery: query,
          dispatch,
          selectedDS: { dataSourcePane },
          saveQueryReportState,
          saveExecuteReportQuery,
          paraList,
          silent: true,
          manageHcrQueryRunning: false,
        });
      } catch (error) {
        console.log(error);
        onError(error);
      }
      if (!result?.success) {
        failed++;
        continue;
      }
      executed++;
      dispatch(
        hcrActions.handleEditingDsPaneItem({
          dataSourcePane,
          itemId: query.id,
          value: true,
          key: "isSaved",
        })
      );
      if (isFilter) {
        applySelectFilterDefaults({
          dispatch,
          query,
          queryResponse: result.data,
        });
      }
    }
  } finally {
    dispatch(hcrActions.setHcrQueryRunning(false));
  }

  return { executed, failed };
};
