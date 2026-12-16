import { InfoCircleOutlined, CloseOutlined } from "@ant-design/icons";
import Editor from "../../../theme/ThemedEditor";
import { Button, Carousel, Row, Space, Tooltip, Typography } from "antd";
import { useTranslation } from "react-i18next";
import { monacoReactCodeEditorOptions } from "../../hi-reports/utils/constants";
import "../../hi-reports/hi-viz-area/hi-viz-area.scss";

const { Text } = Typography;

/** Instant BI VF editor UI (HReport file untouched). */
export const IbVfEditorTitle = ({ slide = 1, onToggleInfo }) => {
  const { t } = useTranslation();
  return (
    <Space className="custom-chart-title">
      <Text>{slide === 1 ? t("instantBi:VF_EDITOR") : t("instantBi:VF_EDITOR_INFO")}</Text>
      <Tooltip
        title={
          slide === 1 ? t("instantBi:CLICK_TO_SEE_INFO") : t("instantBi:CLICK_TO_GO_BACK_TO_EDITOR")
        }
      >
        <span
          className="custom-chart-info-icon"
          data-testid="ib-vf-editor-info-icon"
          onClick={onToggleInfo}
        >
          {slide === 1 ? <InfoCircleOutlined /> : <CloseOutlined />}
        </span>
      </Tooltip>
    </Space>
  );
};

export const IbVfEditorFooter = ({ onApply }) => {
  const { t } = useTranslation();
  return (
    <Row justify="end" data-testid="ib-vf-editor-footer">
      <Button
        onClick={onApply}
        type="primary"
        data-testid="ib-vf-editor-apply-button"
      >
        {t("common:APPLY")}
      </Button>
    </Row>
  );
};

export const IbVfEditorBody = ({
  code = "",
  onChange,
  slide = 1,
  carouselRef,
  editorHeight = "70vh",
}) => {
  const { t } = useTranslation();
  return (
    <Carousel ref={carouselRef} dots={false}>
      <div
        className="hi-custom-chart-editor-container"
        data-testid="ib-vf-editor-container"
      >
        <Editor
          value={code}
          onChange={onChange}
          options={monacoReactCodeEditorOptions}
          height={editorHeight}
          defaultLanguage="javascript"
        />
        {!code?.length && (
          <div className="hi-custom-chart-placeholder-container">
            <span className="placeholder-text">{t("instantBi:WRITE_SCRIPT_PLACEHOLDER")}</span>
          </div>
        )}
      </div>
      {slide === 2 && (
        <div className="ib-vf-editor-info">
          <h2>{t("instantBi:VF_INFO_HEADING")}</h2>
          <p>
            {t("instantBi:VF_INFO_DESCRIPTION")}
          </p>
        </div>
      )}
    </Carousel>
  );
};
