import React from "react";
import { configureStore } from "@reduxjs/toolkit";
import { DndProvider } from "react-dnd";
import { HTML5Backend } from "react-dnd-html5-backend";
import { Provider } from "react-redux";
import { act, render, screen } from "@testing-library/react";
import i18n from "../../../i18n";
import I18nProvider from "../../../i18n/I18nProvider";

const originalFetch = global.fetch;
global.fetch = jest.fn(() => new Promise(() => {}));
window.fetch = global.fetch;

afterAll(() => {
  global.fetch = originalFetch;
});

jest.mock("@ant-design/plots", () => {
  const MockPlot = () => null;
  return { Column: MockPlot, Pie: MockPlot, Bar: MockPlot };
});

jest.mock(
  "../../../components/hi-canned-reports/hcrCanvas/advanceComponents/table/hcrAdvancedTableView",
  () => ({ __esModule: true, default: () => null })
);

const reducers = require("../../../redux").default;
const ImageNode = require("../../../components/hi-canned-reports/hcrCanvas/nodes/imageNode").default;
const LineNode = require("../../../components/hi-canned-reports/hcrCanvas/nodes/lineNode").default;
const PageBreakNode = require("../../../components/hi-canned-reports/hcrCanvas/nodes/pageBreakNode").default;
const TextNode = require("../../../components/hi-canned-reports/hcrCanvas/nodes/textNode").default;
const HCRAdvancedTableComponent = require("../../../components/hi-canned-reports/hcrCanvas/advanceComponents/table/hcrAdvancedTableComponent").default;
const HCRCrossTabComponentV2 = require("../../../components/hi-canned-reports/hcrCanvas/hcrCrossTab/hcrCrossTabComponentv2").default;
const HCRChartsComponent = require("../../../components/hi-canned-reports/hcrCanvas/hcrCharts/hcrChartsComponent").default;
const HcrCanvasSidebar = require("../../../components/hi-canned-reports/hcrCanvas/hcrCanvasSidebar").default;

const renderElements = () => {
  const store = configureStore({ reducer: reducers });
  return render(
    <Provider store={store}>
      <I18nProvider>
        <div>
          <ImageNode data={{ width: 103 }} isElementRender />
          <LineNode data={{}} isElementRender />
          <PageBreakNode data={{}} isElementRender />
          <TextNode data={{ width: 103, height: 20 }} isElementRender />
          <HCRAdvancedTableComponent data={{}} isElementRender />
          <HCRCrossTabComponentV2 data={{}} isElementRender />
          <HCRChartsComponent data={{}} isElementRender />
        </div>
      </I18nProvider>
    </Provider>
  );
};

describe("Canned Report Elements pane translations", () => {
  afterEach(async () => {
    await act(async () => {
      await i18n.changeLanguage("en");
    });
  });

  test.each([
    ["en", ["Image", "Line", "Page Break", "Text", "Table", "Cross Tab", "Chart"]],
    ["ar", ["صورة", "خط", "فاصل صفحة", "نص", "جدول", "جدول محوري", "مخطط"]],
    ["es", ["Imagen", "Línea", "Salto de página", "Texto", "Tabla", "Tabla dinámica", "Gráfico"]],
    ["zh-CN", ["图片", "线条", "分页符", "文本", "数据表", "交叉表", "图表"]],
  ])("renders all palette labels in %s", async (language, labels) => {
    await act(async () => {
      await i18n.changeLanguage(language);
    });

    renderElements();

    labels.forEach((label) => {
      expect(screen.getByText(label)).toBeInTheDocument();
    });
  });

  test.each([
    ["en", ["Image", "Line", "Page Break", "Text", "Table", "Cross Tab", "Chart"]],
    ["es", ["Imagen", "Línea", "Salto de página", "Texto", "Tabla", "Tabla dinámica", "Gráfico"]],
    ["zh-CN", ["图片", "线条", "分页符", "文本", "数据表", "交叉表", "图表"]],
    ["ar", ["صورة", "خط", "فاصل صفحة", "نص", "جدول", "جدول محوري", "مخطط"]],
  ])("mounts HcrCanvasSidebar and renders all element labels in %s", async (language, allLabels) => {
    await act(async () => {
      await i18n.changeLanguage(language);
    });

    const store = configureStore({ reducer: reducers });
    render(
      <Provider store={store}>
        <DndProvider backend={HTML5Backend}>
          <I18nProvider>
            <HcrCanvasSidebar />
          </I18nProvider>
        </DndProvider>
      </Provider>
    );

    allLabels.forEach((label) => {
      expect(screen.getByText(label)).toBeInTheDocument();
    });
  });
});
