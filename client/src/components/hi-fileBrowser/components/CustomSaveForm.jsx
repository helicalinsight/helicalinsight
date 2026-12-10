import React, { useState, useEffect, useRef } from "react";
import { Typography, Input, Button, Form } from "antd";
import { useSelector } from "react-redux";
import { useTranslation } from "react-i18next";
import { SelectedItemBreadcrumb } from ".";
import { capitalize } from "lodash";
const { Title } = Typography;

const CustomSaveForm = ({
  onFormConfirm,
  title,
  onCancelClick,
  buttonText,
  addToRoot
}) => {
  const { t } = useTranslation();
  const clickedContextRecord = useSelector(
    (state) => state.fileBrowser.clickedContextItemDetails.clickedRecord
  );
  const [defaultInput, setDefaultInput] = useState("");
  const saveForm = useRef(null);
  const layout = {
    labelCol: { span: 0 },
    wrapperCol: { span: 8 },
  };

  const onSubmit = () => {
  };

  useEffect(() => {
    if (saveForm && saveForm.current) {
        saveForm.current.focus();
    }
  }, []);

  return (
    <React.Fragment>
      {!addToRoot ?
      <>
        <SelectedItemBreadcrumb pathItem={clickedContextRecord} />
        <Title level={5}>{title}</Title>
      </> : 
        <Title level={5}>{t("fileBrowser:ADD_FOLDER_TO_ROOT")}</Title>
      }
      <Form {...layout} name="control-hooks">
        <Form.Item label={t("common:NAME")} rules={[{ required: true, message: t("common:REQUIRED_FIELD") }]}>
          <Input
            value={defaultInput}
            onChange={(e) => setDefaultInput(e.target.value)}
            ref={saveForm}
          />
        </Form.Item>
        <Form.Item>
          <Button
            type="primary"
            htmlType="submit"
            style={{ marginInlineEnd: 8 }}
            onClick={onSubmit}
          >
            {capitalize(buttonText)}
          </Button>
          <Button type="danger" htmlType="button" onClick={onCancelClick}>
            {t("common:CANCEL")}
          </Button>
        </Form.Item>
      </Form>
    </React.Fragment>
  );
};

export { CustomSaveForm };
