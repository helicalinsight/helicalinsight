import actionTypes from "../actions/actionTypes";
import { hreportIncludingTypes } from "./constants";

// Bridge batches also change the report tab itself. These types are only
// tracked when they carry meta.undoGroup, so normal tab changes stay out of
// the undo history.
const hreportBridgeIncludingTypes = new Set([
  ...hreportIncludingTypes,
  actionTypes.CHANGE_REPORT,
  actionTypes.UPDATE_REPORT_FILE,
  actionTypes.RESET_REPORT_CANVAS,
  actionTypes.LOAD_INTIAL_REPORT,
]);

const checkPayload = (action) => {
  if (action?.payload?.undoRedoAction) return true
  if (action?.payload?.reportData?.loading) return true
  return false
}

const filterActions = (action) => {
  if (action?.meta?.undoGroup) {
    if (action?.payload?.reportData?.loading) return false
    return hreportBridgeIncludingTypes.has(action.type);
  }
  if (checkPayload(action)) return false
  return hreportIncludingTypes.includes(action.type);
}

export const hreportUndoRedoConfig = {
  limit: 100,
  undoType: actionTypes.HREPORT_UNDO,
  redoType: actionTypes.HREPORT_REDO,
  syncFilter: true,
  filter: filterActions,
  // All actions from one Explore/bridge batch share a group id and collapse
  // into a single undo/redo step.
  groupBy: (action) => action?.meta?.undoGroup ?? null,
  clearHistoryType: actionTypes.CLEAR_HREPORT_HISTORY,
}