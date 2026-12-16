import { cloneDeep } from "lodash";
import { v4 as uuidv4 } from "uuid";
import { getDefaultReportState } from "./state-defaults";
import {
  buildFilters,
  buildQueries,
  buildSubDataSets,
} from "./state-queries";
import { buildLayoutState } from "./state-layout";
import { buildNodes } from "./state-nodes";

export const buildHcrReportState = (model = {}, baseState = {}) => {
  const reportState = cloneDeep({
    ...getDefaultReportState(),
    ...(baseState || {}),
  });
  if (!model || typeof model !== "object") return reportState;

  const normalizedModel = cloneDeep(model);
  const bands = Array.isArray(normalizedModel.bands)
    ? normalizedModel.bands
    : [];
  const data = Array.isArray(normalizedModel.data)
    ? normalizedModel.data
    : [];
  normalizedModel.bands = bands;
  normalizedModel.data = data;
  normalizedModel.filters = Array.isArray(normalizedModel.filters)
    ? normalizedModel.filters
    : [];

  bands.forEach((band) => {
    (band.elements || []).forEach((element) => {
      if (!element.id) {
        element.id = `node-${uuidv4()}`;
      }
    });
  });

  const idMap = new Map();
  const queries = buildQueries(data, reportState, idMap);
  buildFilters(normalizedModel, reportState);
  const layoutTableStyles = buildLayoutState(normalizedModel, reportState);
  reportState.subDataSets = buildSubDataSets(
    normalizedModel,
    reportState,
    queries,
    idMap
  );
  const mainQuery = data.find((query) => query.mainDataset);
  reportState.selectedQueryId = mainQuery
    ? idMap.get(String(mainQuery.id)) ?? mainQuery.id
    : null;
  reportState.hcrDiagramNodesData = buildNodes(
    normalizedModel,
    reportState,
    idMap,
    layoutTableStyles
  );
  return reportState;
};

export const hcrModelToState = buildHcrReportState;
