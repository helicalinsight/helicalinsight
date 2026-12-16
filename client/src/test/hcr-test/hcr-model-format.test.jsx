import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Provider } from "react-redux";
import { createStore } from "redux";
import yaml from "js-yaml";
import hcrState from "../../../hcrState.json";

jest.setTimeout(30000);

const mockCopyToClipboard = jest.fn(() => Promise.resolve());
const mockRunHcrModelQueries = jest.fn(() => Promise.resolve());

jest.mock(
  "../../components/hi-canned-reports/hcrCanvas/hcrCanvasPaneHelperMethods",
  () => ({
    getCrosstabConfigV2: jest.fn(),
  }),
);

jest.mock(
  "../../components/common/report-modal/hcr-model/query-runner",
  () => ({
    runHcrModelQueries: (...args) => mockRunHcrModelQueries(...args),
  }),
);

jest.mock("../../components/common/json-editor", () => ({
  __esModule: true,
  JsonEditorPanel: ({
    value,
    language = "json",
    onChange,
    onSave,
    onCopy,
    hasUnsavedChanges,
    saveTitle,
    copyTitle,
  }) => (
    <div>
      <textarea
        data-testid="hcr-model-editor"
        data-language={language}
        value={value}
        onChange={(event) => onChange?.(event.target.value)}
      />
      <button
        type="button"
        data-testid="hcr-model-copy"
        data-copy-title={copyTitle}
        onClick={() => onCopy?.()}
      >
        Copy
      </button>
      <button
        type="button"
        disabled={!hasUnsavedChanges}
        onClick={() => onSave?.()}
      >
        {saveTitle || "Apply"}
      </button>
    </div>
  ),
  copyToClipboard: (...args) => mockCopyToClipboard(...args),
}));

jest.mock("../../components/hi-notifications/notify", () => () => ({
  success: jest.fn(),
  error: jest.fn(),
  warning: jest.fn(),
}));

const HCRJsonEditor = require("../../components/hi-canned-reports/hcr-json-editor").default;

const renderEditor = () => {
  const store = createStore(() => ({}));
  return render(
    <Provider store={store}>
      <HCRJsonEditor activeReport={hcrState} visible />
    </Provider>,
  );
};

const openModel = () => {
  fireEvent.click(screen.getByTestId("hi-json-HCR-model-toggle"));
};

describe("HCR model format tabs", () => {
  it("shows YAML and JSON formats for the HCR model", async () => {
    renderEditor();
    openModel();

    const editor = screen.getByTestId("hcr-model-editor");
    expect(editor).toHaveAttribute("data-language", "yaml");
    const canonicalModel = yaml.safeLoad(editor.value);
    expect(canonicalModel.$schema).toBe("/schema/hcr-model");
    expect(canonicalModel.model.profile).toBe("detailed");

    fireEvent.click(screen.getByRole("radio", { name: "JSON" }));

    await waitFor(() =>
      expect(editor).toHaveAttribute("data-language", "json"),
    );
    expect(JSON.parse(editor.value).profile).toBe("detailed");

    fireEvent.click(screen.getByRole("radio", { name: "YAML" }));

    await waitFor(() =>
      expect(editor).toHaveAttribute("data-language", "yaml"),
    );
    expect(yaml.safeLoad(editor.value).model.profile).toBe("detailed");
  });

  it("converts unsaved YAML edits when switching to JSON", async () => {
    renderEditor();
    openModel();

    const editor = screen.getByTestId("hcr-model-editor");
    const parsedModel = yaml.safeLoad(editor.value);
    parsedModel.model.unsavedMarker = "kept";
    fireEvent.change(editor, {
      target: { value: yaml.safeDump(parsedModel) },
    });

    fireEvent.click(screen.getByRole("radio", { name: "JSON" }));

    await waitFor(() =>
      expect(editor).toHaveAttribute("data-language", "json"),
    );
    expect(JSON.parse(editor.value).unsavedMarker).toBe("kept");
  });

  it("copies the model in the selected format", async () => {
    renderEditor();
    openModel();

    const editor = screen.getByTestId("hcr-model-editor");
    const copyButton = screen.getByTestId("hcr-model-copy");
    expect(copyButton).toHaveAttribute("data-copy-title", "Copy YAML");

    mockCopyToClipboard.mockClear();
    fireEvent.click(copyButton);

    expect(mockCopyToClipboard).toHaveBeenCalledTimes(1);
    expect(
      yaml.safeLoad(mockCopyToClipboard.mock.calls[0][0]).model.profile,
    ).toBe("detailed");

    fireEvent.click(screen.getByRole("radio", { name: "JSON" }));
    await waitFor(() =>
      expect(editor).toHaveAttribute("data-language", "json"),
    );

    mockCopyToClipboard.mockClear();
    fireEvent.click(copyButton);

    expect(mockCopyToClipboard).toHaveBeenCalledTimes(1);
    expect(
      JSON.parse(mockCopyToClipboard.mock.calls[0][0]).profile,
    ).toBe("detailed");
    expect(copyButton).toHaveAttribute("data-copy-title", "Copy JSON");
  });

  it("runs model queries after applying changes", async () => {
    renderEditor();
    openModel();

    const editor = screen.getByTestId("hcr-model-editor");
    fireEvent.change(editor, { target: { value: `${editor.value}\n` } });
    mockRunHcrModelQueries.mockClear();

    fireEvent.click(screen.getByText("Apply Changes"));

    expect(mockRunHcrModelQueries).toHaveBeenCalledTimes(1);
    expect(mockRunHcrModelQueries.mock.calls[0][0].reportState).toBeDefined();
  });

  it("switches to YAML when YAML is pasted into the JSON editor", async () => {
    renderEditor();
    openModel();

    const editor = screen.getByTestId("hcr-model-editor");
    const yamlText = editor.value;

    fireEvent.click(screen.getByRole("radio", { name: "JSON" }));
    await waitFor(() =>
      expect(editor).toHaveAttribute("data-language", "json"),
    );

    fireEvent.change(editor, { target: { value: yamlText } });

    await waitFor(() =>
      expect(editor).toHaveAttribute("data-language", "yaml"),
    );
    expect(editor.value).toBe(yamlText);
  });
});
