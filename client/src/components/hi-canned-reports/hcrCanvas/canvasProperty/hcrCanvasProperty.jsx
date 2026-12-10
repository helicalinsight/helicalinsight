import { InfoCircleOutlined } from "@ant-design/icons";
import { Collapse, Tooltip } from "antd";
import { useTranslation } from "react-i18next";
import { useDispatch, useSelector } from "react-redux";
import CanvasCalculations from "./hcrCanvasCalculations";
import CanvasMargin from "./hcrCanvasMargin";
import CanvasPageProperties from "./hcrCanvasPageProperties";
import CanvasPageSetup from "./hcrCanvasPagesetup";
import CanvasPreviewParameters from "./hcrCanvasPreviewParameters";
import CanvasGroupProperties from "./hcrGroupProperties";
import CanvasPageStyles from "./hcrPageStyles";
import CanvasExportProperties from "./hcrCanvasExportProperties";
import { getLabel } from "../hcrCanvasPaneHelperMethods";
import JRXMLProperties from "./hcrJRXMLProperties";
import { getRtlPlacement } from "../../../../i18n/direction";

export default function HCRCanvasProperty({ EditorPanels }) {
  const { t, i18n } = useTranslation();
  const { InputFiled, Position, InputNumberFiled, Size, SelectField } =
    EditorPanels;
  const designerProperties = useSelector(
    (state) =>
      state.cannedReports.present?.hCROldConfigurations?.HCR?.HCR
        ?.designerProperties || {},
  );
  const {
    pageProperties,
    orientation,
    printOrder,
    whenNoDataType,
    variables,
    calculations: calculationOptions,
    resetType,
    incrementType,
    parametersInPreview,
  } = designerProperties;
  const { classNames } = variables || {};
  const dispatch = useDispatch();

  const activeTab =
    useSelector((state) =>
      state.cannedReports.present.hcrTabData.panes.find(
        (pane) => pane.key === state.cannedReports.present.hcrTabData.activeKey,
      ),
    ) || {};
  const { canvasProperties } = activeTab;
  const { layout = {}, margin = {} } = canvasProperties || {};
  const { size = {}, orientation: orientationValue = "Portrait" } =
    layout || {};

  let { width = 0, height = 0 } = size || {};

  let displayWidth = width,
    displayHeight = height;
  if (orientationValue === "Landscape") {
    displayWidth = height;
    displayHeight = width;
  }

  const {
    top: marginTop = 20,
    bottom: marginBottom = 20,
    left: marginLeft = 20,
    right: marginRight = 20,
  } = margin;

  const renderTooltipContent = () => {
    const editableW = displayWidth - marginLeft - marginRight;
    const editableH = displayHeight - marginTop - marginBottom;

    return (
      <div className="tooltip-container">
        {t("cannedReports:PAGE_SETUP_DIMENSIONS_TOOLTIP", {
          width: displayWidth,
          height: displayHeight,
          top: marginTop,
          bottom: marginBottom,
          left: marginLeft,
          right: marginRight,
          editableW,
          editableH,
        })}
      </div>
    );
  };

  return (
    <div className="canvas-properties">
      <Collapse size={"small"} className="canvas-property-collapse">
        <Collapse.Panel
          header={
            <span className="canvas-property-title">
              {t("cannedReports:PAGE_SETUP")}
              <Tooltip placement={getRtlPlacement("left", i18n.language)} title={renderTooltipContent()}>
                <InfoCircleOutlined />
              </Tooltip>
            </span>
          }
          key={"pageSetup"}
        >
          <CanvasPageSetup
            getLabel={getLabel}
            SelectField={SelectField}
            dispatch={dispatch}
            orientation={orientation}
            pageProperties={pageProperties}
          />
        </Collapse.Panel>
      </Collapse>
      <Collapse size={"small"} className="canvas-property-collapse">
        <Collapse.Panel
          header={<span className="canvas-property-title">{t("cannedReports:MARGIN")}</span>}
          key={"margin"}
        >
          <CanvasMargin
            InputNumberFiled={InputNumberFiled}
            dispatch={dispatch}
            getLabel={getLabel}
          />
        </Collapse.Panel>
      </Collapse>
      <Collapse size={"small"} className="canvas-property-collapse">
        <Collapse.Panel
          header={
            <span className="canvas-property-title">{t("cannedReports:PAGE_PROPERTIES")}</span>
          }
          key={"pageProperties"}
        >
          <CanvasPageProperties
            getLabel={getLabel}
            InputNumberFiled={InputNumberFiled}
            SelectField={SelectField}
            dispatch={dispatch}
            printOrder={printOrder}
            whenNoDataType={whenNoDataType}
          />
        </Collapse.Panel>
      </Collapse>
      <Collapse size={"small"} className="canvas-property-collapse">
        <Collapse.Panel
          header={<span className="canvas-property-title">{t("cannedReports:CALCULATIONS")}</span>}
          key={"calculations"}
        >
          <CanvasCalculations
            getLabel={getLabel}
            InputFiled={InputFiled}
            SelectField={SelectField}
            dispatch={dispatch}
            classNames={classNames}
            calculationOptions={calculationOptions}
            resetType={resetType}
            incrementType={incrementType}
          />
        </Collapse.Panel>
      </Collapse>
      <Collapse size={"small"} className="canvas-property-collapse">
        <Collapse.Panel
          header={
            <span className="canvas-property-title">{t("cannedReports:PREVIEW_PARAMETERS")}</span>
          }
          key={"previewParameters"}
        >
          <CanvasPreviewParameters
            SelectField={SelectField}
            dispatch={dispatch}
            parametersInPreview={parametersInPreview}
            getLabel={getLabel}
          />
        </Collapse.Panel>
      </Collapse>
      <Collapse size={"small"} className="canvas-property-collapse">
        <Collapse.Panel
          header={
            <span className="canvas-property-title">{t("cannedReports:GROUP_PROPERTIES")}</span>
          }
          key={"previewParameters"}
        >
          <CanvasGroupProperties
            getLabel={getLabel}
            SelectField={SelectField}
            dispatch={dispatch}
            InputNumberFiled={InputNumberFiled}
          />
        </Collapse.Panel>
      </Collapse>
      <Collapse size={"small"} className="canvas-property-collapse">
        <Collapse.Panel
          header={<span className="canvas-property-title">{t("cannedReports:PAGE_STYLES")}</span>}
          key={"pageStyles"}
        >
          <CanvasPageStyles
            getLabel={getLabel}
            SelectField={SelectField}
            dispatch={dispatch}
            InputNumberFiled={InputNumberFiled}
            InputFiled={InputFiled}
          />
        </Collapse.Panel>
      </Collapse>
      <Collapse size={"small"} className="canvas-property-collapse">
        <Collapse.Panel
          header={
            <span className="canvas-property-title">{t("cannedReports:REPORT_PROPERTIES")}</span>
          }
          key={"exportProperties"}
        >
          <CanvasExportProperties
            getLabel={getLabel}
            SelectField={SelectField}
            dispatch={dispatch}
            InputNumberFiled={InputNumberFiled}
            InputFiled={InputFiled}
          />
        </Collapse.Panel>
      </Collapse>
      <Collapse size={"small"} className="canvas-property-collapse">
        <Collapse.Panel
          header={
            <span className="canvas-property-title">{t("cannedReports:MISCELLANEOUS")}</span>
          }
          key={"jrxml"}
        >
          <JRXMLProperties getLabel={getLabel} dispatch={dispatch} />
        </Collapse.Panel>
      </Collapse>
    </div>
  );
}
