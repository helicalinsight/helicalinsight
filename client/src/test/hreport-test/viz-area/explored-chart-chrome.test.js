import React from "react";
import { fireEvent, render } from "@testing-library/react";
import "@testing-library/jest-dom";
import ExploredChartChrome from "../../../components/hi-reports/hi-viz-area/explored-chart-chrome";
import { changeEditingPane } from "../../../redux/actions/hreport.actions";

const mockDispatch = jest.fn();

jest.mock("react-redux", () => ({
  useDispatch: () => mockDispatch,
}));

jest.mock("../../../components/hi-instant-bi/instant-bi-tooltip-title", () => ({
  __esModule: true,
  default: ({ children }) => children,
}));

jest.mock("../../../components/common/icons/chart-icons", () => () => (
  <span data-testid="chart-icon" />
));

jest.mock("../../../redux/actions/hreport.actions", () => ({
  changeEditingPane: jest.fn((payload) => ({
    type: "CHANGE_EDITING_PANE",
    payload,
  })),
}));

describe("ExploredChartChrome", () => {
  beforeEach(() => {
    mockDispatch.mockClear();
    changeEditingPane.mockClear();
  });

  test("Open Filters dispatches changeEditingPane for the filter pane", () => {
    const { container } = render(
      <ExploredChartChrome activeTool="1">
        <div>chart</div>
      </ExploredChartChrome>
    );

    fireEvent.click(container.querySelector(".hr-explored-icons__fab--filter"));

    expect(changeEditingPane).toHaveBeenCalledWith({ id: "2" });
    expect(mockDispatch).toHaveBeenCalledWith({
      type: "CHANGE_EDITING_PANE",
      payload: { id: "2" },
    });
  });

  test("Change Visualization dispatches changeEditingPane for the viz pane", () => {
    const { container } = render(
      <ExploredChartChrome activeTool="2">
        <div>chart</div>
      </ExploredChartChrome>
    );

    fireEvent.click(container.querySelector(".hr-explored-icons__fab--viz"));

    expect(changeEditingPane).toHaveBeenCalledWith({ id: "1" });
  });
});
