jest.mock("../../components/bridges/hreport/hreport-bridge", () => ({
  __esModule: true,
  default: jest.fn(),
}));

jest.mock("../../components/hi-instant-bi/utils/common-utils", () => ({
  __esModule: true,
  getMetadataForHreport: jest.fn(() => ({ metadata: { name: "meta" } })),
}));

const createHReportBridge = require("../../components/bridges/hreport/hreport-bridge").default;
const {
  openThinkReportsAsTabs,
} = require("../../components/hi-instant-bi/utils/instant-bi-requests");

const step = (index, model) => ({
  index,
  title: `Chart ${index}`,
  question: `Question ${index}`,
  report_model: model,
  fullChatResponse: {
    report_model: model,
    summary: { insight: `Insight ${index}` },
    viz: { vf_title: `Viz ${index}` },
  },
});

describe("openThinkReportsAsTabs", () => {
  let dispatch;
  let state;

  beforeEach(() => {
    state = {
      hreport: {
        present: {
          activeReportId: "current-tab",
          reports: [{ id: "current-tab", fields: [{ id: "f1" }] }],
        },
      },
    };
    dispatch = jest.fn((action) => {
      if (typeof action === "function") {
        return action(dispatch, () => state);
      }
      return action;
    });
    createHReportBridge.mockReset();
    createHReportBridge.mockImplementation(({ onComplete }) => ({
      init: jest.fn(async () => {
        onComplete?.();
      }),
      getReportId: () => "new-tab",
    }));
  });

  test("leaves a non-empty unrelated tab alone and opens each Think chart as its own tab", async () => {
    const steps = [
      step(1, { viz_model: { id: "m1" } }),
      step(2, { viz_model: { id: "m2" } }),
    ];

    await openThinkReportsAsTabs({
      dispatch,
      steps,
      chatId: "chat-1",
      planChatSequenceId: "3",
      agent: { file: "travel.metadata" },
    });

    const calls = createHReportBridge.mock.calls.map(([props]) => props);
    expect(calls.every((props) => props.reuseActiveReport !== true)).toBe(true);
    // One Open Reports in Tabs click is one undo step.
    expect(calls[0].undoGroup).toBeTruthy();
    expect(calls[1].undoGroup).toBe(calls[0].undoGroup);
    expect(calls.map((props) => ({
      visibleReportTab: props.visibleReportTab,
      reportModel: props.reportModel,
      reportName: props.reportName,
      semanticDetails: props.semanticDetails,
    }))).toEqual([
      {
        visibleReportTab: true,
        reportModel: { viz_model: { id: "m1" } },
        reportName: "Question 1",
        semanticDetails: expect.objectContaining({
          reportModel: { viz_model: { id: "m1" } },
          insight: "Insight 1",
          chatId: "chat-1",
          chatSequenceId: "3-1",
          userInput: "Question 1",
          agent: { file: "travel.metadata" },
        }),
      },
      {
        visibleReportTab: true,
        reportModel: { viz_model: { id: "m2" } },
        reportName: "Question 2",
        semanticDetails: expect.objectContaining({
          reportModel: { viz_model: { id: "m2" } },
          insight: "Insight 2",
          chatId: "chat-1",
          chatSequenceId: "3-2",
          userInput: "Question 2",
          agent: { file: "travel.metadata" },
        }),
      },
    ]);
  });

  test("reuses already-open Think tabs instead of opening duplicates", async () => {
    state.hreport.present.reports = [
      {
        id: "current-tab",
        fields: [{ id: "f1" }],
        reportInfo: { reportName: "My Report" },
      },
      {
        id: "think-1",
        fields: [{ id: "f2" }],
        reportInfo: { reportName: "Question 1" },
        instantSemantic: {
          chatId: "chat-1",
          chatSequenceId: "3-1",
          userInput: "Question 1",
          reportModel: { viz_model: { id: "old-1" } },
        },
      },
      {
        id: "think-2",
        fields: [{ id: "f3" }],
        reportInfo: { reportName: "Question 2" },
        instantSemantic: {
          chatId: "chat-1",
          chatSequenceId: "3-2",
          userInput: "Question 2",
          reportModel: { viz_model: { id: "old-2" } },
        },
      },
    ];

    await openThinkReportsAsTabs({
      dispatch,
      steps: [
        step(1, { viz_model: { id: "m1" } }),
        step(2, { viz_model: { id: "m2" } }),
      ],
      chatId: "chat-1",
      planChatSequenceId: "3",
    });

    const calls = createHReportBridge.mock.calls.map(([props]) => props);
    expect(calls).toHaveLength(2);
    expect(calls.every((props) => props.visibleReportTab !== true)).toBe(true);
    expect(calls).toEqual([
      expect.objectContaining({
        reportId: "think-1",
        reuseActiveReport: true,
        reportModel: { viz_model: { id: "m1" } },
        reportName: "Question 1",
      }),
      expect.objectContaining({
        reportId: "think-2",
        reuseActiveReport: true,
        reportModel: { viz_model: { id: "m2" } },
        reportName: "Question 2",
      }),
    ]);
  });

  test("reuses an empty current tab for the first chart and opens only the rest as new tabs", async () => {
    state.hreport.present.reports = [{
      id: "current-tab",
      fields: [],
      reportInfo: { reportName: "Active Report" },
    }];

    await openThinkReportsAsTabs({
      dispatch,
      steps: [
        step(1, { viz_model: { id: "m1" } }),
        step(2, { viz_model: { id: "m2" } }),
      ],
    });

    const calls = createHReportBridge.mock.calls.map(([props]) => props);
    expect(calls).toHaveLength(2);
    expect(calls[0]).toEqual(expect.objectContaining({
      reportId: "current-tab",
      reuseActiveReport: true,
      reportModel: { viz_model: { id: "m1" } },
      reportName: "Question 1",
      semanticDetails: expect.objectContaining({
        reportModel: { viz_model: { id: "m1" } },
        userInput: "Question 1",
      }),
    }));
    expect(calls[1]).toEqual(expect.objectContaining({
      visibleReportTab: true,
      reportModel: { viz_model: { id: "m2" } },
      reportName: "Question 2",
      semanticDetails: expect.objectContaining({
        reportModel: { viz_model: { id: "m2" } },
        userInput: "Question 2",
      }),
    }));
  });

  test("keeps opening later tabs when the first chart never completes", async () => {
    let call = 0;
    createHReportBridge.mockImplementation(({ onComplete }) => ({
      init: jest.fn(async () => {
        call += 1;
        // First two new tabs hang without onComplete (failed generateReport).
        if (call <= 2) return;
        onComplete?.();
      }),
      getReportId: () => `tab-${call}`,
    }));

    await openThinkReportsAsTabs({
      dispatch,
      steps: [
        step(1, { viz_model: { id: "m1" } }),
        step(2, { viz_model: { id: "m2" } }),
        step(3, { viz_model: { id: "m3" } }),
      ],
    });

    const newTabModels = createHReportBridge.mock.calls
      .map(([props]) => props)
      .filter((props) => props.visibleReportTab)
      .map((props) => props.reportModel);
    expect(newTabModels).toEqual([
      { viz_model: { id: "m1" } },
      { viz_model: { id: "m2" } },
      { viz_model: { id: "m3" } },
    ]);
  });
});
