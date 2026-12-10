import React, { useState, useEffect, useRef } from "react";
import { Typography, Input, Button, Form } from "antd";
import { useSelector, useDispatch } from "react-redux";
import { useTranslation } from "react-i18next";
import { SelectedItemBreadcrumb } from "./components";
import { fileBrowserActions } from "../../redux/actions";
import { addFileToFolder } from "./helperMethods.js";
import notify from "../hi-notifications/notify";
const { Title } = Typography;

const SaveItems = ({
  formHeading,
  onFormSumbit,
  saveButtonText,
  cancelButtonText,
  inputValue,
  onNameChange,
  validateName = null
}) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const Notify = notify(dispatch);
  const [defaultInput, setDefaultInput] = useState(inputValue || "");
  const clickedContextRecord = useSelector(
    (state) => state.fileBrowser.clickedContextItemDetails.clickedRecord
  );
  const files = useSelector((state) => state.fileBrowser.files.data);
  const saveForm = useRef(null);
  const inputFocus = useRef(null);
  const layout = {
    labelCol: { span: 0 },
    wrapperCol: { span: 8 },
  };
  useEffect(() => {
    if (inputFocus && inputFocus.current) {
      inputFocus.current.focus();
    }
  }, []);

  useEffect(() => {
    const nextValue = inputValue || "";
    setDefaultInput(nextValue);
    saveForm.current?.setFieldsValue?.({ name: nextValue });
  }, [inputValue]);

  const handleNameChange = (value) => {
    setDefaultInput(value);
    onNameChange?.(value);
  };

  const onCancelClick = () => dispatch(fileBrowserActions.setShowFileBrowser(false));
  const saveToRedux = (savedFile) => {
    const updatedResult = addFileToFolder(JSON.parse(JSON.stringify(files)), savedFile, clickedContextRecord.path)
    dispatch(
      fileBrowserActions.setFbContent({
        loading: false,
        data: updatedResult,
        error: null,
      })
    );
  }
  const onSubmit = () => {
    if(!clickedContextRecord){
      Notify.error({message: t("fileBrowser:SELECT_DIRECTORY_TO_SAVE"), type: "Frontend" });
    }
    if(clickedContextRecord){
      onCancelClick()
      onFormSumbit(clickedContextRecord, defaultInput)
    }
  };
  return (
    <React.Fragment>
      <SelectedItemBreadcrumb pathItem={clickedContextRecord} />
      <Title level={5}>{formHeading || t("fileBrowser:SAVE_FILE")}</Title>
      <Form
        data-testid="hi-file-browser-saveItems"
        {...layout}
        onFinish={onSubmit}
        ref={saveForm}
        initialValues={{ name: defaultInput }} // added this because the input box is empty when saving metadta - modified by gagan 16th March 2022
      >
        <Form.Item
          name="name"
          label={t("common:NAME")}
          rules={[
            { required: true, message: t("common:REQUIRED_FIELD") },
            ({ getFieldValue }) => ({
              validator(_, value) {
                if (value) {
                  if(getFieldValue("name").length < 3) {
                    return Promise.reject(
                      new Error(t("fileBrowser:NAME_MIN_LENGTH"))
                    );
                  }
                  if(validateName && validateName(value)){
                    const error = validateName(value);
                    return Promise.reject(
                      new Error(error)
                    );
                  }
                  if (
                    value &&
                    getFieldValue("name").length >= 3 &&
                    getFieldValue("name").length <= 60 &&
                    !value.match(/^\w[\w \.\-\&\#\+\~]*/i)
                  ) {
                    return Promise.reject(
                    new Error(t("fileBrowser:NAME_NO_SPECIAL_CHAR"))
                    );
                  }
                }
                return Promise.resolve();
              },
            }),
          ]}
        >
          <Input
            value={defaultInput}
            ref={inputFocus}
            onChange={(e) => handleNameChange(e.target.value)}
          />
        </Form.Item>
        <Form.Item>
          <Button
            htmlType="button"
            onClick={onCancelClick}
            style={{ marginInlineEnd: 8 }}
          >
            {cancelButtonText || t("common:CANCEL")}
          </Button>
          <Button type="primary" htmlType="submit">
            {saveButtonText || t("common:SAVE")}
          </Button>
        </Form.Item>
      </Form>
    </React.Fragment>
  );
};

export default SaveItems;
