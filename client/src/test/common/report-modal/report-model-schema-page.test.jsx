import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import {
  ReportModelSchemaPage,
  isReportModelSchemaRoute,
} from "../../../components/common/report-modal/ReportModelSchemaPage";

const mockCopyToClipboard = jest.fn(() => Promise.resolve());

jest.mock("../../../components/common/json-editor", () => ({
  __esModule: true,
  copyToClipboard: (...args) => mockCopyToClipboard(...args),
}));

const SAMPLE_MD = [
  "# Report Model Guide",
  "",
  "Intro with `inline` code.",
  "",
  "| Profile | Use |",
  "| :--- | :--- |",
  "| `minimal` | Ad-Hoc |",
  "",
  "```yaml",
  "model:",
  "  profile: minimal",
  "```",
  "",
  "```",
  "plain block",
  "```",
].join("\n");

const mockFetchResponse = (response) => {
  global.fetch = jest.fn(() => response);
};

describe("ReportModelSchemaPage", () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    mockCopyToClipboard.mockClear();
    jest.useRealTimers();
  });

  it("shows a loading message, then renders the fetched markdown with GFM tables", async () => {
    mockFetchResponse(Promise.resolve({ ok: true, text: () => Promise.resolve(SAMPLE_MD) }));

    render(<ReportModelSchemaPage />);
    expect(screen.getByText("Loading Report Model Schema...")).toBeInTheDocument();
    expect(global.fetch).toHaveBeenCalledWith(expect.stringMatching(/\/schema\/report-model\.md$/));

    expect(await screen.findByRole("heading", { name: "Report Model Guide" })).toBeInTheDocument();
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.getByText("inline").tagName).toBe("CODE");
    expect(screen.queryByText("Loading Report Model Schema...")).not.toBeInTheDocument();
  });

  it("renders fenced code blocks with a language label, highlighting and a copy button", async () => {
    mockFetchResponse(Promise.resolve({ ok: true, text: () => Promise.resolve(SAMPLE_MD) }));
    render(<ReportModelSchemaPage />);

    expect(await screen.findByText("YAML")).toBeInTheDocument();
    expect(screen.getByText("CODE")).toBeInTheDocument();
    // Highlighting splits YAML keys into their own tokens; an unhighlighted block is one text node.
    expect(screen.getByText("model:")).toBeInTheDocument();
    expect(screen.getByText("profile:")).toBeInTheDocument();

    jest.useFakeTimers();
    const [yamlCopyButton] = screen.getAllByRole("button", { name: "Copy" });
    await act(async () => {
      fireEvent.click(yamlCopyButton);
    });
    expect(mockCopyToClipboard).toHaveBeenCalledWith("model:\n  profile: minimal");
    expect(yamlCopyButton).toHaveTextContent("Copied");

    act(() => {
      jest.advanceTimersByTime(1800);
    });
    expect(yamlCopyButton).toHaveTextContent("Copy");
  });

  it("shows the HTTP status when the markdown cannot be loaded", async () => {
    mockFetchResponse(Promise.resolve({ ok: false, status: 404 }));
    render(<ReportModelSchemaPage />);
    expect(
      await screen.findByText("Failed to load schema documentation (HTTP 404)."),
    ).toBeInTheDocument();
  });

  it("shows the error message when the request fails", async () => {
    mockFetchResponse(Promise.reject(new Error("Network down")));
    render(<ReportModelSchemaPage />);
    expect(await screen.findByText("Network down")).toBeInTheDocument();
  });

  it("ignores a response that arrives after unmount", async () => {
    let resolveFetch;
    mockFetchResponse(new Promise((resolve) => { resolveFetch = resolve; }));
    const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
    const { unmount } = render(<ReportModelSchemaPage />);
    unmount();
    await act(async () => {
      resolveFetch({ ok: true, text: () => Promise.resolve(SAMPLE_MD) });
    });
    await waitFor(() => expect(global.fetch).toHaveBeenCalledTimes(1));
    expect(errorSpy).not.toHaveBeenCalledWith(
      expect.stringContaining("unmounted component"),
      expect.anything(),
      expect.anything(),
    );
    errorSpy.mockRestore();
  });
});

describe("isReportModelSchemaRoute", () => {
  it("matches hash-routed and path-based schema URLs", () => {
    expect(isReportModelSchemaRoute({ hash: "#/schema/report-model", pathname: "/" })).toBe(true);
    expect(isReportModelSchemaRoute({ hash: "#/schema/report-model?x=1", pathname: "/" })).toBe(true);
    expect(isReportModelSchemaRoute({ hash: "", pathname: "/schema/report-model" })).toBe(true);
    expect(isReportModelSchemaRoute({ hash: "", pathname: "/hi-ee/schema/report-model" })).toBe(true);
  });

  it("does not match other routes or a missing location", () => {
    expect(isReportModelSchemaRoute({ hash: "#/reports", pathname: "/" })).toBe(false);
    expect(isReportModelSchemaRoute({ hash: "", pathname: "/schema/report-model.md" })).toBe(false);
    expect(isReportModelSchemaRoute({})).toBe(false);
    expect(isReportModelSchemaRoute(null)).toBe(false);
  });

  it("reads window.location by default", () => {
    expect(isReportModelSchemaRoute()).toBe(false);
  });
});
