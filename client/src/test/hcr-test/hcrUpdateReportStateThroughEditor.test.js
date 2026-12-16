import actionTypes from "../../redux/actions/actionTypes";
import { hcrReducer } from "../../redux/reducers/hCR.reducer";

const buildState = () => ({
  hcrTabData: {
    activeKey: "tab-1",
    panes: [
      {
        key: "tab-1",
        selectedQueryId: 2,
        canvasProperties: {
          layout: {
            name: "A4",
            size: { width: 595, height: 842 },
          },
        },
      },
    ],
  },
});

const updateReportState = (payload) => ({
  type: actionTypes.HCR_UPDATE_REPORT_STATE_THROUGH_EDITOR,
  payload,
});

describe("hcrReducer HCR_UPDATE_REPORT_STATE_THROUGH_EDITOR", () => {
  it("applies null values from the editor payload", () => {
    const nextState = hcrReducer(
      buildState(),
      updateReportState({ key: "tab-1", selectedQueryId: null }),
    );

    expect(nextState.hcrTabData.panes[0].selectedQueryId).toBeNull();
  });

  it("keeps existing values for keys omitted from the editor payload", () => {
    const nextState = hcrReducer(
      buildState(),
      updateReportState({ key: "tab-1" }),
    );

    expect(nextState.hcrTabData.panes[0].selectedQueryId).toBe(2);
    expect(nextState.hcrTabData.panes[0].canvasProperties.layout.name).toBe(
      "A4",
    );
  });
});
