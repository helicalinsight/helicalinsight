import { Button, Form, Tooltip, Space } from "antd";
import { useTranslation } from "react-i18next";
import { InfoCircleOutlined } from "@ant-design/icons";
import { useDispatch, useSelector } from "react-redux";
import { fileBrowserActions } from "../../../../../redux/actions";
import ExportModal from "../../../../hi-fileBrowser/components/ExportModal";

const ExportRepository = () => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  // const exportModalData = useSelector(
  //   (store) => store.fileBrowser.exportModalData
  // );
  // const { recordData } = exportModalData;

  return (
    <div className="export-container">
      <Form
        data-testid="hi-admin-exportfiles-form"
        labelCol={{
          span: 12,
        }}
        wrapperCol={{
          span: 14,
        }}
        layout="horizontal"
      >
        <Form.Item
          label={[
            <Tooltip title={t("admin:EXPORT_REPOSITORY_TOOLTIP")}>
              <InfoCircleOutlined
                style={{ marginInlineEnd: "5px", fontSize: "14px" }}
              />
            </Tooltip>,
            t("admin:EXPORT_REPOSITORY"),
          ]}
        >
          <Space>
            <Button
              data-testid="hi-admin-exportfiles-btn"
              type="primary"
              onClick={() => {
                dispatch(
                  fileBrowserActions.setExportModalData({
                    visible: true,
                    // recordData: recordData,
                    recordData: {},
                  })
                );
              }}
            >
              {t("admin:EXPORT_ALL")}
            </Button>
          </Space>
        </Form.Item>
      </Form>
      <ExportModal allRepos={true}/>
    </div>
  );
};

export default ExportRepository;
