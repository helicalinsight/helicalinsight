import { CopyOutlined, FolderOpenOutlined, InfoCircleFilled, InfoCircleOutlined } from "@ant-design/icons";
import { Button, Checkbox, Col, Collapse, Divider, Form, Input, Popover, Row, Select, Tooltip, Typography } from "antd";
import moment from "moment";
import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import ReactQuill from "react-quill";
import { useDispatch, useSelector } from "react-redux";
import requests from "../../../base/requests";
import { fileBrowserActions } from "../../../redux/actions";
import HITooltip from "../../common/components/hi-tooltip";
import { HIFileBrowser } from "../../hi-fileBrowser/hi-fileBrowser";
import SaveItems from "../../hi-fileBrowser/SaveItems";
import notify from "../../hi-notifications/notify";
// import { extensionBasedFileFormats } from "../constants";
import "../hi-user-module.scss";
import useExportOptions from "../../../hooks/useExportOptions";
var toolbarOptions = [
  ["bold", "italic", "underline", "strike", "link"], // toggled buttons
  // ["blockquote", "code-block"],

  // [{ header: 1 }, { header: 2 }], // custom button values
  // [{ list: "ordered" }, { list: "bullet" }],
  [{ script: "sub" }, { script: "super" }], // superscript/subscript
  [{ indent: "-1" }, { indent: "+1" }], // outdent/indent
  [{ direction: "rtl" }], // text direction

  // [{ size: ["small", false, "large", "huge"] }], // custom dropdown
  [{ header: [1, 2, 3, 4, 5, 6, false] }],

  [{ color: [] }, { background: [] }], // dropdown with defaults from theme
  // [{ font: [] }],
  [
    { align: "" },
    { align: "center" },
    { align: "right" },
    { align: "justify" },
  ],

  ["clean"], // remove formatting button
];

const formats = [
  "clean",
  "header",
  "bold",
  "italic",
  "underline",
  "strike",
  "blockquote",
  "list",
  "bullet",
  "indent",
  "link",
  "image",
  "align",
  "color",
  "script",
  "background",
  "indent",
  "direction",
];

const EmailOptions = (props) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const Notify = notify(dispatch);
  const {
    submitClicked,
    setSubmitClicked,
    form,
    buildObj,
    formFor,
    onClose,
    current,
    apiRef
  } = props;
  const applicationSettingsData = useSelector(
    (state) => state.app.applicationSettingsData
  );
  const emailDrawerVisible = useSelector(
    (state) => state.app.viewerEmailModalVisible
  );
  const viewModeInfo = useSelector((state) => state.app.viewModeInfo);
  const { file, extension } = viewModeInfo;
  const { path, name, title } = file;

  const { getEmailExportOptions } = useExportOptions();

  useEffect(() => {
    form?.setFieldValue("reportName", `/${getDirectory(path, name)}/${title + " " + moment().format("YYMMDDHHmm")
      }`);
    if (submitClicked) {
      form
        .validateFields()
        .then(() => {
          if (emailDrawerVisible) form.submit();
        })
        .catch((e) => setSubmitClicked(false));
    }
  }, [submitClicked]);

  // const fileFormats = extensionBasedFileFormats[extension];
  const formats = getEmailExportOptions();
  const fileFormats = formats[extension];
  const [searchVal, setSearchVal] = useState('');
  // let emailValidatorRegex = new RegExp("[a-z0-9]+@[a-z]+.[a-z]{2,3}");

  const saveFile = (rec, input) => {
    form.setFieldsValue({
      reportName: `/${rec.path}/${input + " " + moment().format("YYMMDDHHmm")}`,
    });
  };

  const onSendMail = (formValues) => {
    apiRef.current = requests
      .usermodule(dispatch, applicationSettingsData.settings)
      .postSendMail(
        buildObj(formValues),
        (res) => {
          apiRef.current = null;
          // Notify.success({
          //   type: "Network call",
          //   ...res,
          // });
          onClose();
          setSubmitClicked(false);
        },
        (e) => {
          apiRef.current = null;
          // Notify.error({
          //   type: "Network call",
          //   ...e,
          // });
          onClose();
          setSubmitClicked(false);
        }
      );
  };


  const onFinish = (values) => onSendMail(values);

  const layout = {
    labelCol: {
      span: 4,
    },
  };

  let getDirectory = (path, name) => {
    return path?.replace(name, "").replace(/[\\|\/]+$/, "");
  };

  const filterCheck = (option, inputValue, type) => option?.[type]?.toLowerCase()?.includes(inputValue?.toLowerCase());

  const renderDropdown = (menu, searchValue = "") => {
    const formatsValue = form.getFieldValue("formats");
    let filteredFormats = fileFormats.filter((item) => filterCheck(item, searchValue, "title"));
    let allSelected = formatsValue.length === filteredFormats.length;
    const handleSelectAll = () => {
      form.setFieldsValue({ formats: allSelected ? [] : filteredFormats.map(({ value }) => value) });
    };

    return (
      <>
        {menu}
        <Divider style={{ margin: '4px 0' }} />
        {filteredFormats?.length ? <Row justify="center">
          <Button type="link" onClick={handleSelectAll}>
            {allSelected ? t("users:DESELECT_ALL") : t("common:SELECT_ALL")}
          </Button>
        </Row> : null}
      </>
    )
  }

  return (
    <Form
      data-testid="hi-user-module-email-form"
      {...layout}
      form={form}
      onFinish={onFinish}
      name="control-hooks"
      style={{ display: "flex", flexDirection: "column", height: "100%" }}
      labelWrap={true}
      labelAlign="left"
      initialValues={{
        formats: ["pdf"],
        to: "",
        subject: "",
        editorData: "",
        reportName: `/${getDirectory(path, name)}/${title + " " + moment().format("YYMMDDHHmm")
          }`,
      }}
    >
      <Form.Item
        label={t("users:FORMATS")}
        name="formats"
        rules={[
          { required: true, message: t("users:SELECT_AT_LEAST_ONE_FORMAT") },
        ]}
      >
        <Select
          mode="multiple"
          size={'middle'}
          className="canvas-parameter-select"
          style={{ width: '100%' }}
          options={fileFormats.map(({ title, value }) => ({ label: title, value }))}
          showArrow
          allowClear={true}
          maxTagCount={"responsive"}
          dropdownRender={(menu) => renderDropdown(menu, searchVal)}
          searchValue={searchVal}
          onSearch={(val) => setSearchVal(val)}
          filterOption={(inputValue, option) => {
            return filterCheck(option, inputValue, "label") || filterCheck(option, inputValue, "value");
          }}
          onDropdownVisibleChange={() => setSearchVal("")}
        />
      </Form.Item>
      <Form.Item
        label={[
          t("common:TO"),
          <Tooltip title={t("users:EMAIL_TO_TOOLTIP")}>
            <InfoCircleOutlined
              style={{ marginInlineStart: 5, fontSize: 10, cursor: "pointer" }}
            />
          </Tooltip>,
        ]}
        labelWrap={true}
        name="to"
        rules={[
          { required: true },
        ]}
      >
        <Input />
      </Form.Item>
      <Form.Item
        label={[
          t("users:EMAIL_SUBJECT"),
          <Tooltip title={t("users:EMAIL_SUBJECT_TOOLTIP")}>
            <InfoCircleOutlined
              style={{ marginInlineStart: 1, fontSize: 10, cursor: "pointer" }}
            />
          </Tooltip>
        ]}
        name="subject"
        rules={[
          {
            required: true,
            message: t("users:ENTER_VALID_SUBJECT"),
          },
          {
            max: 255,
            message: t("users:SUBJECT_MAX_LENGTH"),
          },
        ]}
      >
        <Input />
      </Form.Item>
      <Form.Item
        label={
          <span style={{ paddingInlineStart: "12px" }}>
            {t("users:EMAIL_BODY")}
            <EmailTemplatingOptions {...{ form }} />
          </span>
        }
        name="editorData"
        className="email-text-editor"
      >
        <ReactQuill
          modules={{ toolbar: toolbarOptions }}
          formats={formats}
          placeholder={t("users:ENTER_TEXT_PLACEHOLDER")}
        />
      </Form.Item>
      {
        formFor && formFor === "scheduling" && (
          <>
            <Form.Item
              label={t("users:REPORT")}
              rules={[{ required: true }]}
              name="reportName"
              style={{ marginTop: 20 }}
            >
              <Input
                className={"file-email-select"}
                disabled
                addonAfter={
                  <Button
                    data-testid="hi-user-module-btn"
                    type="primary"
                    onClick={() => {
                      dispatch(fileBrowserActions.setShowFileBrowser(true));
                    }}
                    icon={<FolderOpenOutlined />}
                  >
                    {t("users:BROWSE")}
                  </Button>
                }
              />
            </Form.Item>
            <HIFileBrowser
              footerForm={{
                type: "Save",
                form: (
                  <SaveItems
                    formHeading={t("users:SCHEDULE_REPORT_NAME")}
                    onFormSumbit={saveFile}
                    saveButtonText={t("common:SAVE")}
                    cancelButtonText={t("common:CANCEL")}
                    inputValue={title}
                  />
                ),
              }}
            />
          </>
        )
      }
    </Form >
  );
};

export { EmailOptions };

const EmailTemplatingOptions = ({ form }) => {
  const { t } = useTranslation();
  const [open, setOpen] = useState();
  const [copied, setCopied] = useState(false);
  const handleOpenChange = (newOpen) => {
    setOpen(newOpen);
  };

  const handleChangeBody = (value) => {
    const editor = form.getFieldInstance('editorData').getEditor();
    // Ensure the editor is focused
    editor.focus();
    let range = editor.getSelection();
    if (!range) {
      const contentLength = editor.getLength();
      range = { index: contentLength, length: 0 };
    }
    editor.insertText(range.index, " " + value);
  };

  const examplesTooltip = (examples = [], heading = t("users:AVAILABLE_DATE_FORMATS")) => {
    if (!examples.length) return null
    return (
      <>
        <h5 style={{ marginInlineStart: '4px', color: '#fff' }}>{heading}:</h5>
        <ul className="hi-email-templating-examples">
          {examples.map((example, index) => (
            <li key={index}>
              {example}
            </li>
          ))}
        </ul>
      </>
    )
  }


  const renderParameters = () => {
    let data = {
      user: { label: t("common:USER"), variables: [{ name: '${user}.name', tooltip: t("users:VAR_USER_NAME_TOOLTIP") }, { name: '${user}.email', tooltip: t("users:VAR_USER_EMAIL_TOOLTIP") }, { name: '${user}.id', tooltip: t("users:VAR_USER_ID_TOOLTIP") }, { name: '${user}.enabled', tooltip: t("users:VAR_USER_ENABLED_TOOLTIP") }, { name: '${user}.isExternalUser', tooltip: t("users:VAR_USER_EXTERNAL_TOOLTIP") }] },
      org: { label: t("common:ORGANIZATION"), variables: [{ name: '${org}.name', tooltip: t("users:VAR_ORG_NAME_TOOLTIP") }, { name: '${org}.id', tooltip: t("users:VAR_ORG_ID_TOOLTIP") }] },
      profile: { label: t("users:PROFILE_LABEL"), variables: [{ name: '${profile}.name', tooltip: t("users:VAR_PROFILE_NAME_TOOLTIP") }, { name: '${profile}.id', tooltip: t("users:VAR_PROFILE_ID_TOOLTIP") }, { name: '${profile}.value', tooltip: t("users:VAR_PROFILE_VALUE_TOOLTIP") }] },
      role: { label: t("common:ROLE"), variables: [{ name: '${role}.name', tooltip: t("users:VAR_ROLE_NAME_TOOLTIP") }, { name: '${role}.id', tooltip: t("users:VAR_ROLE_ID_TOOLTIP") }] },
      'file metadata': { label: t("users:FILE_METADATA"), variables: [{ name: '${reportDir}', tooltip: t("users:VAR_REPORT_DIR_TOOLTIP") }, { name: '${reportName}', tooltip: t("users:VAR_REPORT_NAME_TOOLTIP") }, { name: '${reportTitle}', tooltip: t("users:VAR_REPORT_TITLE_TOOLTIP") }, { name: '${reportNameWithExtension}', tooltip: t("users:VAR_REPORT_NAME_EXT_TOOLTIP") }, { name: '${reportPath}', tooltip: t("users:VAR_REPORT_PATH_TOOLTIP") }, { name: '${reportUrl}', tooltip: t("users:VAR_REPORT_URL_TOOLTIP") }] },
      'parameter details': { label: t("users:PARAMETER_DETAILS"), variables: [{ name: '${filter name}', tooltip: t("users:VAR_FILTER_NAME_TOOLTIP") }], examples: ["${mode}", "${booking_platform}", "${travel_cost}"], heading: t("users:REPORT_PARAM_EXAMPLES") },
      'system variables': {
        label: t("users:SYSTEM_VARIABLES"),
        variables: [{ name: '${date:yyyy-MM-dd}', tooltip: t("users:VAR_DATE_TOOLTIP") }, { name: '${baseURL}', tooltip: t("users:VAR_BASE_URL_TOOLTIP") }, { name: '${deepURL}', tooltip: t("users:VAR_DEEP_URL_TOOLTIP") }], examples: [
          "yyyy - MM - dd: 2024 - 11 - 20(ISO - style date)",
          "dd / MM / yyyy: 20 / 11 / 2024(European style)",
          "MM - dd - yyyy: 11 - 20 - 2024(US style)",
          "EEE, MMM d, yyyy: Wed, Nov 20, 2024(Short day and month names)",
          "MMMM d, yyyy: November 20, 2024(Full month name)",
          "yyyy.MM.dd G 'at' HH: mm: ss z: 2024.11.20 AD at 14: 30: 45 PST",
          "h: mm a: 2: 30 PM(12 - hour clock)",
          "HH: mm: ss: 14: 30: 45(24 - hour clock)",
          "yyyy - MM - dd'T'HH: mm: ss.SSSXXX: 2024 - 11 - 20T14: 30: 45.987 -08:00",
        ]
      }
    }
    return (
      <Col span={24}>
        {Object.keys(data).map((key) => {
          return <Row key={key} style={{ marginBottom: "10px" }}>
            <Col span={24} style={{ display: "flex" }}>
              <span style={{ minWidth: "145px" }}><strong>
                {data[key].label + ":"} {data[key]?.examples ? <HITooltip placement="topLeft" title={examplesTooltip(data[key]?.examples, data[key]?.heading)}> <InfoCircleFilled style={{ cursor: 'pointer' }} /></HITooltip> : null}&nbsp;
                &nbsp;&nbsp;</strong></span>
              <div style={{ display: "flex", flexWrap: "wrap" }}>{data[key].variables.map((value, index) => {
                return <div className='md-view-parameter' key={index}>
                  <Tooltip title={value.tooltip} placement="top">
                    <Typography.Text code>
                      <span
                        className='cursor-pointer onhover-bold'
                        onClick={(e) => e.detail === 2 && handleChangeBody(value.name)}
                      >{value.name}&nbsp;&nbsp;</span></Typography.Text>
                  </Tooltip>
                </div>

              })}
              </div>
            </Col>
          </Row>
        })}
        <div>
          <span>
            <strong>{t("users:NOTE_LABEL")}: </strong>
            {t("users:PROFILE_ROLE_RELOGIN_NOTE")}
          </span>
        </div>
      </Col>
    )
  }

  const copyToClipboard = (text) => {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.style.position = "fixed"; // Prevent scrolling to bottom
    textarea.style.left = "-9999px";
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand("copy");
    document.body.removeChild(textarea);
  };

  const emailTemplate = `Dear \${user}.name,

The report you have scheduled is ready with your data.

Report Name: \${reportName}
Executed Date: \${date:yyyy-MM-dd}

Open this report in the browser:  \${deepURL}

This email is intended for \${user}.email.

Thanks,

Helical Insight`;

  const PanelHeader = (
    <div style={{ display: "flex", justifyContent: "space-between" }}>
      <span>{t("users:FOR_EXAMPLE")}</span>
      <div>
        {copied && <span style={{ marginInlineEnd: "10px", color: "#40a9ff" }}>{t("common:COPIED")}!</span>}
        <Tooltip title={t("users:CLICK_TO_COPY_EXAMPLE")}>
          <CopyOutlined
            onClick={(e) => {
              copyToClipboard(emailTemplate);
              setCopied(true);
              e.stopPropagation();
              setTimeout(() => setCopied(false), 3000);
            }}
            style={{ cursor: "pointer", fontSize: 18, color: copied ? "#40a9ff" : "inherit" }}
          /></Tooltip>
      </div>
    </div>
  )
  const popOverContent = (
    <Col span={24} className='hi-email-templating font-size-12'>
      <p style={{ wordBreak: "keep-all" }}>{t("users:EMAIL_TEMPLATING_HELP_LINE1")}<br></br> {t("users:EMAIL_TEMPLATING_HELP_LINE2")}</p>
      <hr></hr>
      <Row>
        {renderParameters()}
      </Row>
      <div>
        <Row style={{ marginTop: 10, justifyContent: "space-between", alignItems: "center" }}>

        </Row>
        <Collapse size="small" className="example-collapse">
          <Collapse.Panel header={PanelHeader} key="example">
            <pre>{emailTemplate}</pre>
          </Collapse.Panel>
        </Collapse>
      </div>
    </Col>
  )

  return (
    <Popover
      content={popOverContent}
      trigger="click"
      open={open}
      onOpenChange={handleOpenChange}
    >
      <InfoCircleOutlined
        style={{
          marginInlineStart: 5, fontSize: 10, cursor: "pointer"
        }}
      />
    </Popover>
  );
}