import "@testing-library/jest-dom";
import { render, screen } from "@testing-library/react";
import { CannedReports } from "../../../components/hi-canned-reports/CannedReports.jsx";

let mockState;

jest.mock("react-redux", () => ({
  useSelector: (selector) => selector(mockState),
  useDispatch: () => jest.fn(),
}));

jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key) => key, i18n: { language: "en" } }),
}));

jest.mock("@monaco-editor/react", () => ({
  // Monaco keeps its old text when `value` is undefined, so expose the raw prop.
  Editor: ({ value }) => (
    <div data-testid="monaco-editor" data-value-type={typeof value}>
      {value}
    </div>
  ),
}));

jest.mock("react-resizable-panels", () => ({
  Panel: ({ children }) => <div>{children}</div>,
  PanelGroup: ({ children }) => <div>{children}</div>,
}));

jest.mock("virtuallist-antd", () => ({ VList: () => ({}) }));
jest.mock("../../../components", () => ({ HITabs: () => null }));
jest.mock("../../../base/requests/index.js", () => ({
  __esModule: true,
  default: {
    cannedReport: () => ({
      saveQueryReportState: jest.fn(),
      saveExecuteReportQuery: jest.fn(),
    }),
  },
}));
jest.mock("../../../redux/actions", () => ({
  fileBrowserActions: {},
  hcrActions: { handleEditingDsPaneItem: jest.fn() },
  hcrHandleEditingDsPaneItem: jest.fn(),
}));
jest.mock(
  "../../../components/common/custom-icons/CustomSkeletons/filebrowser/CustomSkeletonFilebrowser.jsx",
  () => () => null,
);
jest.mock(
  "../../../components/common/hi-reSize/hi-resizeHandle.jsx",
  () => () => null,
);
jest.mock("../../../components/hi-datasources/utils/tooltipDrawer.jsx", () => ({
  CopyText: () => null,
}));
jest.mock("../../../components/hi-notifications/notify.js", () => () => ({
  success: jest.fn(),
  error: jest.fn(),
}));
jest.mock(
  "../../../components/hi-canned-reports/hcrCanvas/hcrCanvasDiagram",
  () => () => null,
);
jest.mock(
  "../../../components/hi-canned-reports/hcrHelperMethods.js",
  () => ({
    dataProcessorHcr: jest.fn(),
    fetchGetDataSourceHcr: jest.fn(),
    getDataSourceType: jest.fn(),
    getHcrSidebarPanes: jest.fn(() => []),
    handleRunQuery: jest.fn(),
    intToStringFuncHcr: jest.fn(),
  }),
);
jest.mock(
  "../../../components/hi-canned-reports/hcrParameterDrawer.jsx",
  () => () => null,
);
jest.mock(
  "../../../components/hi-canned-reports/hcrSidebar.jsx",
  () => () => null,
);
jest.mock(
  "../../../components/common/components/hi-loading-bar.jsx",
  () => () => null,
);
jest.mock(
  "../../../components/common/components/query-settings.jsx",
  () => () => null,
);
jest.mock("../../../components/hi-canned-reports/cannedReports.scss", () => ({}));

const TAB = "tab1";
const PLACEHOLDER = "cannedReports:WRITE_QUERY_AND_SAVE_RUN";

const buildState = (menu, selectedDS) => ({
  app: { toggleSidebar: false },
  cannedReports: {
    present: {
      datasourceListToRender: [],
      allDataSourceTypes: [],
      dataSourceTypes: [],
      driversList: [],
      hcrTabData: {
        panes: [
          {
            key: TAB,
            sidebarPaneActiveKey: "datasource",
            selectedDS,
            dsPaneTypes: [{ dataSourcePane: "Query", menu }],
          },
        ],
      },
    },
  },
});

const renderCannedReports = () =>
  render(
    <CannedReports
      tabNum={TAB}
      openFB={jest.fn()}
      flowchartInstance={null}
      nodesPositions={{}}
      queryTempuuidsMap={{}}
      lastSelectedNodeRef={{ current: null }}
      handleAbort={jest.fn()}
      getApiInstance={jest.fn()}
    />,
  );

beforeAll(() => {
  window.matchMedia =
    window.matchMedia ||
    (() => ({
      matches: false,
      addListener() {},
      removeListener() {},
      addEventListener() {},
      removeEventListener() {},
    }));
});

describe("HCR query editor after deleting a query (bug 9771)", () => {
  it("shows the query SQL and no placeholder while a query exists", () => {
    mockState = buildState(
      [{ id: "q1", config: 'select * from "travel_details"', isSaved: true }],
      { dataSourcePane: "Query", id: "q1" },
    );
    renderCannedReports();

    expect(screen.getByTestId("monaco-editor")).toHaveTextContent(
      'select * from "travel_details"',
    );
    expect(screen.queryByText(PLACEHOLDER)).not.toBeInTheDocument();
  });

  it("clears the editor value and shows only the placeholder when the query is deleted", () => {
    mockState = buildState([], { dataSourcePane: "Query", id: "q1" });
    renderCannedReports();

    const editor = screen.getByTestId("monaco-editor");
    expect(editor).toHaveAttribute("data-value-type", "string");
    expect(editor).toBeEmptyDOMElement();
    expect(screen.getByText(PLACEHOLDER)).toBeInTheDocument();
  });
});
