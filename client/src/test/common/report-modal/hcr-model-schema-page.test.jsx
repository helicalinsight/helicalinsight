import React from "react";
import fs from "fs";
import path from "path";
import yaml from "js-yaml";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import {
  HcrModelSchemaPage,
  isHcrModelSchemaRoute,
} from "../../../components/common/report-modal/HcrModelSchemaPage";
import { parseHcrModelText } from "../../../components/common/report-modal/hcr-model/serializer";
import { validateHcrModel } from "../../../components/common/report-modal/hcr-model/validation";

const mockCopyToClipboard = jest.fn(() => Promise.resolve());

jest.mock("../../../components/common/json-editor", () => ({
  __esModule: true,
  copyToClipboard: (...args) => mockCopyToClipboard(...args),
}));

const SAMPLE_MD = [
  "# HCR Model Guide",
  "",
  "```yaml",
  "$schema: /schema/hcr-model",
  "model:",
  "  version: '1.0'",
  "  profile: detailed",
  "```",
].join("\n");

const HCR_MODEL_MD = fs.readFileSync(
  path.resolve(process.cwd(), "public/schema/hcr-model.md"),
  "utf8",
);

const getYamlBlocks = (markdown) =>
  Array.from(markdown.matchAll(/```yaml\r?\n([\s\S]*?)```/g), (match) =>
    match[1].trimEnd(),
  );

const mockFetchResponse = (response) => {
  global.fetch = jest.fn(() => response);
};

describe("HcrModelSchemaPage", () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    mockCopyToClipboard.mockClear();
    jest.useRealTimers();
  });

  it("loads the HCR markdown and renders its heading", async () => {
    mockFetchResponse(Promise.resolve({ ok: true, text: () => Promise.resolve(SAMPLE_MD) }));

    render(<HcrModelSchemaPage />);
    expect(screen.getByText("Loading HCR Model Schema...")).toBeInTheDocument();
    expect(global.fetch).toHaveBeenCalledWith(expect.stringMatching(/\/schema\/hcr-model\.md$/));

    expect(await screen.findByRole("heading", { name: "HCR Model Guide" })).toBeInTheDocument();
    await waitFor(() => expect(global.fetch).toHaveBeenCalledTimes(1));
  });

  it("copies the HCR schema envelope from example blocks", async () => {
    mockFetchResponse(Promise.resolve({ ok: true, text: () => Promise.resolve(SAMPLE_MD) }));
    render(<HcrModelSchemaPage />);

    expect(await screen.findByText("YAML")).toBeInTheDocument();
    const [copyButton] = screen.getAllByRole("button", { name: "Copy" });

    jest.useFakeTimers();
    await act(async () => {
      fireEvent.click(copyButton);
    });

    expect(mockCopyToClipboard).toHaveBeenCalledWith(
      "$schema: /schema/hcr-model\nmodel:\n  version: '1.0'\n  profile: detailed",
    );
    expect(copyButton).toHaveTextContent("Copied");

    act(() => {
      jest.advanceTimersByTime(1800);
    });
    expect(copyButton).toHaveTextContent("Copy");
  });

  it("shows the HCR HTTP status when the markdown cannot be loaded", async () => {
    mockFetchResponse(Promise.resolve({ ok: false, status: 404 }));
    render(<HcrModelSchemaPage />);
    expect(
      await screen.findByText("Failed to load HCR schema documentation (HTTP 404)."),
    ).toBeInTheDocument();
  });

  it("ships YAML examples that parse", () => {
    const yamlBlocks = getYamlBlocks(HCR_MODEL_MD);

    expect(yamlBlocks.length).toBeGreaterThan(0);
    yamlBlocks.forEach((block) => {
      expect(() => yaml.load(block)).not.toThrow();
    });
  });

  it("ships complete HCR examples that parse and validate", () => {
    const completeModels = getYamlBlocks(HCR_MODEL_MD).filter(
      (block) => block.startsWith("$schema: /schema/hcr-model") && block.includes("\nmodel:\n  version:"),
    );

    expect(completeModels.length).toBeGreaterThan(0);
    completeModels.forEach((block) => {
      const model = parseHcrModelText(block, "yaml");
      expect(model.profile).toBe("detailed");
      const validation = validateHcrModel(model);
      expect(validation.errors).toEqual([]);
      expect(validation.valid).toBe(true);
    });
  });
});

describe("isHcrModelSchemaRoute", () => {
  it("matches hash-routed and path-based HCR schema URLs", () => {
    expect(isHcrModelSchemaRoute({ hash: "#/schema/hcr-model", pathname: "/" })).toBe(true);
    expect(isHcrModelSchemaRoute({ hash: "#/schema/hcr-model?x=1", pathname: "/" })).toBe(true);
    expect(isHcrModelSchemaRoute({ hash: "", pathname: "/schema/hcr-model" })).toBe(true);
    expect(isHcrModelSchemaRoute({ hash: "", pathname: "/hi-ee/schema/hcr-model" })).toBe(true);
  });

  it("does not match HReport schema routes or a missing location", () => {
    expect(isHcrModelSchemaRoute({ hash: "#/schema/report-model", pathname: "/" })).toBe(false);
    expect(isHcrModelSchemaRoute({ hash: "", pathname: "/schema/hcr-model.md" })).toBe(false);
    expect(isHcrModelSchemaRoute({})).toBe(false);
    expect(isHcrModelSchemaRoute(null)).toBe(false);
  });
});
