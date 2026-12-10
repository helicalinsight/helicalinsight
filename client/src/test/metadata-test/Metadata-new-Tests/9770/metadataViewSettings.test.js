import { configureStore } from "@reduxjs/toolkit";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { Provider } from "react-redux";
import ViewEditorDrawer from "../../../../components/hi-metadata/components/editor/views/viewEditorDrawer";
import i18n from "../../../../i18n";
import reducers from "../../../../redux";
import { updateMetadataState } from "../../../../redux/actions/metadata.actions";

const viewId = "view-1";
const longValue = "a_long_value_without_spaces_that_should_remain_visible";
const initialView = {
  isExecuted: true,
  labels: [{ name: "first" }, { name: "second" }],
  data: [{ id: 1, first: longValue, second: { detail: "value" } }],
};

beforeAll(() => {
  window.matchMedia = () => ({
    matches: false,
    addListener: jest.fn(),
    removeListener: jest.fn(),
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
  });
  window.HTMLElement.prototype.scrollBy = jest.fn();
});

test("applies column selection and fit settings to the metadata preview", async () => {
  await i18n.changeLanguage("en");
  const store = configureStore({
    reducer: reducers,
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware({ immutableCheck: false, serializableCheck: false }),
    preloadedState: {
      metadata: {
        past: [],
        present: {
          activeView: viewId,
          viewName: "View 1",
          editViewsTempData: { [viewId]: initialView },
        },
        future: [],
      },
    },
  });
  render(
    <Provider store={store}>
      <ViewEditorDrawer />
    </Provider>,
  );
  fireEvent.click(screen.getByRole("img", { name: "eye" }));
  const preview = document.querySelector(".metadata-view-preview-table");
  expect(preview).toHaveClass("metadata-view-preview-wrap");
  expect(preview.querySelector(".ant-table-header")).toBeNull();
  expect(preview.querySelector("table")).toHaveStyle({ tableLayout: "fixed" });
  expect(within(preview).getByText(longValue)).toBeInTheDocument();
  expect(within(preview).getByText('{"detail":"value"}')).toBeInTheDocument();
  expect(preview.querySelector(".table-ellipsis, .preview-cell-content")).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: "Data preview settings" }));
  expect(screen.getByRole("switch", { name: "Fit all Columns" })).toBeChecked();
  fireEvent.change(screen.getByPlaceholderText("Search columns"), {
    target: { value: "first" },
  });
  fireEvent.click(screen.getByLabelText("first"));
  fireEvent.click(screen.getByRole("switch", { name: "Fit all Columns" }));
  expect(within(preview).getByText(longValue)).toBeInTheDocument();
  expect(preview).toHaveClass("metadata-view-preview-wrap");
  fireEvent.click(screen.getByRole("button", { name: "Apply" }));

  expect(within(preview).queryByText(longValue)).not.toBeInTheDocument();
  expect(within(preview).getByText("second")).toBeInTheDocument();
  expect(preview).toHaveClass("metadata-view-preview-scroll");
  expect(preview.querySelector(".ant-table-header")).toBeNull();
  expect(preview.querySelector("table")).toHaveStyle({
    tableLayout: "auto",
    width: "max-content",
  });

  fireEvent.click(screen.getByRole("button", { name: "Data preview settings" }));
  expect(screen.getByLabelText("first")).not.toBeChecked();
  expect(screen.getByLabelText("second")).toBeChecked();
  expect(screen.getByRole("switch", { name: "Fit all Columns" })).not.toBeChecked();
  fireEvent.click(screen.getByLabelText("first"));
  fireEvent.click(screen.getByRole("switch", { name: "Fit all Columns" }));
  fireEvent.click(screen.getByRole("button", { name: "Apply" }));
  expect(preview).toHaveClass("metadata-view-preview-wrap");
  expect(within(preview).getByText(longValue)).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Data preview settings" }));
  fireEvent.click(screen.getByLabelText("first"));
  fireEvent.click(screen.getByRole("button", { name: "Apply" }));

  act(() => {
    store.dispatch(updateMetadataState({
      key: "editViewsTempData",
      value: {
        [viewId]: {
          ...initialView,
          labels: [{ name: "new_column" }],
          data: [{ id: 1, new_column: "new value" }],
        },
      },
    }));
  });
  expect(within(preview).getByText("new_column")).toBeInTheDocument();
  expect(within(preview).getByText("new value")).toBeInTheDocument();
  expect(within(preview).queryByText("second")).not.toBeInTheDocument();
});
