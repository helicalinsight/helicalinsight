import React, { useEffect, useRef } from "react";
import { Typography, Input, Button, Form } from "antd";
import { useSelector, useDispatch } from "react-redux";
import { useTranslation } from "react-i18next";
import { fileBrowserActions } from "../../../redux/actions";
import { SelectedItemBreadcrumb } from ".";
const { Title } = Typography;

const SaveFileForm = (props) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const saveForm = useRef(null);
  const selectedFolderRow = useSelector(
    (state) => state.fileBrowser.expandedRow
  );
  const layout = {
    labelCol: { span: 0 },
    wrapperCol: { span: 8 },
  };
  const onFinish = ({ name }) => {
    dispatch(
      fileBrowserActions.setSaveFileDetails({
        name: name,
        path: selectedFolderRow.path,
      })
    );
    dispatch(fileBrowserActions.setShowFileBrowser(false));
    // const encodedString = btoa(JSON.stringify(formData))
    //   requests.filebrowser.filebrowser.filebrowser.postSaveFileToFolder(uri,encodedString, (res) => {
    //   console.log(res,'mmmmm')
    // }, (error) => {
    //   //
    // })
  };
  useEffect(() => {
    if (saveForm && saveForm.current) {
      saveForm.current.focus();
    }
  }, []);

  return (
    <React.Fragment>
      <SelectedItemBreadcrumb pathItem={selectedFolderRow} />
      <Title level={5}>{t("fileBrowser:SAVE_FILE")}</Title>
      <Form data-testid = "hi-file-browser-saveFileForm" {...layout} onFinish={onFinish}>
        <Form.Item name="name" label={t("common:NAME")} rules={[{ required: true, message: t("common:REQUIRED_FIELD") }]}>
          <Input ref={saveForm} />
        </Form.Item>
        <Form.Item>
          <Button type="primary" htmlType="submit" style={{ marginInlineEnd: 8 }}>
            {t("common:SAVE")}
          </Button>
          <Button type="danger" htmlType="button" onClick={props.onCancelClick}>
            {t("common:CANCEL")}
          </Button>
        </Form.Item>
      </Form>
    </React.Fragment>
  );
};

export { SaveFileForm };
