import { configureStore } from "@reduxjs/toolkit";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { DndProvider } from "react-dnd";
import { HTML5Backend } from "react-dnd-html5-backend";
import { Provider } from "react-redux";
import { I18nextProvider } from "react-i18next";
import { BrowserRouter } from "react-router-dom";
import { hiMockAxios } from "../../../app/mock-axios";
import { CannedReports } from "../../../components/hi-canned-reports/CannedReports";
import PreviewColumnSettings from "../../../components/common/components/preview-column-settings";
import i18n from "../../../i18n";
import reducers from "../../../redux";
import { hcrMockState } from "../7608/7608.mock";

jest.mock("@ant-design/flowchart", () => ({
  Flowchart: () => <div>Flowchart</div>,
  FormWrapper: () => <div>FormWrapper</div>,
  EdgeService: () => <div>EdgeService</div>,
  GroupService: () => <div>GroupService</div>,
  EditorPanels: () => <div>EditorPanels</div>,
  NsGraph: () => <div>NsGraph</div>,
}));

beforeEach(async () => {
  await i18n.changeLanguage("en");
});

afterEach(async () => {
  await i18n.changeLanguage("en");
});

test("shows full preview values in fitted and expanded column modes", () => {
  const state = JSON.parse(JSON.stringify(hcrMockState));
  const column = "A_very_long_column_name";
  const value = "A_very_long_field_value_without_spaces_that_must_not_be_truncated";
  state.hcrTabData.panes[0].dsPaneTypes[0].menu[0].executeQueryData = {
    field: [{ name: column }],
    data: [{ [column]: value }],
  };
  const store = configureStore({
    reducer: reducers,
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware({
        thunk: { extraArgument: hiMockAxios },
        immutableCheck: false,
        serializableCheck: false,
      }),
    preloadedState: { cannedReports: state },
  });
  const { container } = render(
    <BrowserRouter>
      <DndProvider backend={HTML5Backend}>
        <Provider store={store}>
          <CannedReports tabNum="1" openFB={() => {}} flowchartInstance={{}} />
        </Provider>
      </DndProvider>
    </BrowserRouter>,
  );
  const preview = container.querySelector(".data-preview-content");
  const assertFullContent = () => {
    const heading = within(preview).getByText(column);
    const cell = within(preview).getByText(value);
    expect(heading).not.toHaveClass("ant-typography-ellipsis");
    expect(cell).not.toHaveClass("ant-typography-ellipsis");
    expect(heading.style.maxWidth).toBe("");
    expect(cell.style.maxWidth).toBe("");
    expect(preview.querySelector(".table-ellipsis")).toBeNull();
  };

  expect(preview).toHaveClass("data-preview-content-wrap");
  expect(preview.querySelector("table")).toHaveStyle({ tableLayout: "fixed" });
  assertFullContent();

  fireEvent.click(screen.getByRole("button", { name: "Data preview settings" }));
  fireEvent.click(screen.getByRole("switch", { name: "Fit all Columns" }));
  expect(preview).toHaveClass("data-preview-content-wrap");
  fireEvent.click(screen.getByRole("button", { name: "Apply" }));

  expect(preview).toHaveClass("data-preview-content-scroll");
  expect(preview.querySelector("table")).toHaveStyle({
    tableLayout: "auto",
    width: "max-content",
  });
  assertFullContent();
});

test("translates preview settings when the language changes", async () => {
  render(
    <I18nextProvider i18n={i18n}>
      <PreviewColumnSettings
        columnNames={["travel_date"]}
        selectedColumnNames={["travel_date"]}
        horizontalScroll={false}
        onApply={() => {}}
      />
    </I18nextProvider>,
  );
  const translations = [
    ["en", "Search columns", "Columns", "Deselect all", "Fit all Columns", "Apply", "Data preview settings", "No columns found", "Select all"],
    ["ar", "البحث عن الأعمدة", "الأعمدة", "إلغاء تحديد الكل", "احتواء جميع الأعمدة", "تطبيق", "إعدادات معاينة البيانات", "لم يتم العثور على أعمدة", "تحديد الكل"],
    ["es", "Buscar columnas", "Columnas", "Deseleccionar todo", "Ajustar todas las columnas", "Aplicar", "Configuración de vista previa de datos", "No se encontraron columnas", "Seleccionar todo"],
    ["zh-CN", "搜索列", "列", "取消全选", "适应所有列", "应 用", "数据预览设置", "未找到列", "全选"],
  ];

  fireEvent.click(screen.getByRole("button", { name: "Data preview settings" }));
  for (const [language, search, columns, deselect, fit, apply, settings, empty, select] of translations) {
    await i18n.changeLanguage(language);
    expect(screen.getByRole("button", { name: settings })).toBeInTheDocument();
    expect(screen.getByText(columns)).toBeInTheDocument();
    expect(screen.getByRole("switch", { name: fit })).toBeChecked();
    expect(screen.getByRole("button", { name: apply })).toBeInTheDocument();
    expect(screen.getByLabelText("travel_date")).toBeChecked();
    fireEvent.click(screen.getByRole("button", { name: deselect }));
    expect(screen.getByRole("button", { name: select })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: select }));
    fireEvent.change(screen.getByPlaceholderText(search), {
      target: { value: "not found" },
    });
    expect(screen.getByText(empty)).toBeInTheDocument();
    fireEvent.change(screen.getByPlaceholderText(search), {
      target: { value: "" },
    });
    expect(document.documentElement.dir).toBe(language === "ar" ? "rtl" : "ltr");
  }
});
