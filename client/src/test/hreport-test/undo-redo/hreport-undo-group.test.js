import undoable from "redux-undo";
import actionTypes from "../../../redux/actions/actionTypes";
import { hreportUndoRedoConfig } from "../../../redux/undoRedoConfigs";

const INITIAL_STATE = { tabs: 0, fields: 0, data: 0 };

const reducer = (state = INITIAL_STATE, action) => {
    switch (action.type) {
        case actionTypes.ADD_NEW_REPORT:
            return { ...state, tabs: state.tabs + 1 };
        case actionTypes.ADD_FIELD_TO_CANVAS:
            return { ...state, fields: state.fields + 1 };
        case actionTypes.RESET_REPORT_CANVAS:
            return { ...state, fields: 0 };
        case actionTypes.LOAD_REPORT_DATA:
            return { ...state, data: state.data + 1 };
        default:
            return state;
    }
};

const grouped = (type, undoGroup, payload = {}) => ({
    type,
    payload,
    meta: { undoGroup },
});

describe("hreport undo groups", () => {
    let undoableReducer;

    beforeEach(() => {
        undoableReducer = undoable(reducer, hreportUndoRedoConfig);
    });
    test("includes bridge actions only when they carry an undo group", () => {
        expect(hreportUndoRedoConfig.filter({
            type: actionTypes.ADD_NEW_REPORT,
            payload: { undoRedoAction: true },
        })).toBe(false);

        expect(hreportUndoRedoConfig.filter({
            type: actionTypes.ADD_NEW_REPORT,
            payload: { undoRedoAction: true },
            meta: { undoGroup: "g1" },
        })).toBe(true);

        // Loading data is never a history frame.
        expect(hreportUndoRedoConfig.filter({
            type: actionTypes.LOAD_REPORT_DATA,
            payload: { reportData: { loading: true } },
            meta: { undoGroup: "g1" },
        })).toBe(false);

        // Tab reset and switch stay out of user history unless part of an Explore run.
        expect(hreportUndoRedoConfig.filter({ type: actionTypes.RESET_REPORT_CANVAS })).toBe(false);
        expect(hreportUndoRedoConfig.filter({ type: actionTypes.CHANGE_REPORT })).toBe(false);

        expect(hreportUndoRedoConfig.groupBy({ meta: { undoGroup: "g1" } })).toBe("g1");
        expect(hreportUndoRedoConfig.groupBy({})).toBeNull();
    });

    test("collapses a whole bridge run into one undo step that removes the tab", () => {
        let history = undoableReducer(undefined, { type: "@@redux-undo/INIT" });

        const beforeRun = history.present;
        const run = [
            grouped(actionTypes.ADD_NEW_REPORT, "explore-1", { undoRedoAction: true }),
            grouped(actionTypes.ADD_FIELD_TO_CANVAS, "explore-1", { undoRedoAction: true }),
            grouped(actionTypes.RESET_REPORT_CANVAS, "explore-1"),
            grouped(actionTypes.LOAD_REPORT_DATA, "explore-1"),
        ];

        run.forEach((action) => {
            history = undoableReducer(history, action);
        });

        const afterRun = history.present;
        expect(afterRun.tabs).toBe(1);
        expect(afterRun.data).toBe(1);
        expect(history.past).toHaveLength(1);

        history = undoableReducer(history, {
            type: actionTypes.HREPORT_UNDO,
        });
        expect(history.present).toEqual(beforeRun);

        history = undoableReducer(history, {
            type: actionTypes.HREPORT_REDO,
        });
        expect(history.present).toEqual(afterRun);
    });

    test("keeps separate Explore runs as separate undo steps", () => {
        let history = undoableReducer(undefined, { type: "@@redux-undo/INIT" });

        history = undoableReducer(history, grouped(actionTypes.ADD_NEW_REPORT, "explore-1"));
        history = undoableReducer(history, grouped(actionTypes.ADD_FIELD_TO_CANVAS, "explore-1"));
        history = undoableReducer(history, grouped(actionTypes.ADD_NEW_REPORT, "explore-2"));
        history = undoableReducer(history, grouped(actionTypes.ADD_FIELD_TO_CANVAS, "explore-2"));

        expect(history.past).toHaveLength(2);

        history = undoableReducer(history, { type: actionTypes.HREPORT_UNDO });
        expect(history.present.tabs).toBe(1);
        expect(history.present.fields).toBe(1);

        history = undoableReducer(history, { type: actionTypes.HREPORT_UNDO });
        expect(history.present.tabs).toBe(0);
        expect(history.present.fields).toBe(0);
    });
});
