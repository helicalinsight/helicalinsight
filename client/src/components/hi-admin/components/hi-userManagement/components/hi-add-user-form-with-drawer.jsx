import { useState, useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useDispatch, useSelector } from "react-redux";
import { Form, Drawer, Row, Button, Input, Select, Col, Checkbox } from "antd";
import requests from "../../../../../base/requests";
import {
  updateVisibleDrawers,
  addUserItem,
} from "../../../../../redux/actions/admin.actions";
import { HIAddOrgFormWithDrawer } from ".";
import { userItem } from "../utils";
import notify from "../../../../hi-notifications/notify";
import { Typography } from "antd";
import "../index.scss";
import { fetchRolesData } from "../helperMethods";
import { getRtlPlacement } from "../../../../../i18n/direction";

const { Paragraph } = Typography;

const HIAddUserFormWithDrawer = ({ setIsLoading }) => {
  const { t } = useTranslation();
  const visible = useSelector((state) => state.admin.visibleDrawersUM.addUser);
  const orgData = useSelector((state) => state.admin.orgData);
  const newOrgItem = useSelector((state) => state.admin.newOrgItem);
  const userData = useSelector((state) => state.admin.userData);
  const dispatch = useDispatch();
  const [orgId, setOrgId] = useState(""); // #4597 - fix
  const Notify = notify(dispatch);
  // #4195 - start
  const { applicationSettingsData } = useSelector((state) => state.app);
  const organization = applicationSettingsData?.userData.user?.organization;
  const organizationInOrgData = orgData?.find(
    (item) => item.name === organization
  );
  // #4195 - end
  const addUserFormAPI = (values) => {
    userItem({
      dispatch,
      requests,
      data: {
        action: "add",
        formData: {
          id: "",
          email: values?.email,
          name: values?.name,
          enabled: values?.enabled,
          password: values?.password,
          organisation: values?.organisation === -1 ? "" : values?.organisation,
        },
      },
      successCB: (res) => {
        // form.resetFields();
        // Notify.success({ ...res, type: "Network Call" });
        dispatch(updateVisibleDrawers({ key: "addUser", status: false }));
        dispatch(
          addUserItem({
            slno: userData.length + 1,
            ...res.data,
          })
        );
        fetchRolesData(dispatch, true, () => {
          setIsLoading((state) => ({
            ...state,
            roleTable: false,
            refreshBtn: false,
          }));
        });
      },
      errorCB: (e) => {
        // Notify.error({ ...e, type: "Network Call" });
      },
    });
  };

  const getOrgId = (id) => {
    setOrgId(id); // #4597 - fix
  };

  const [form] = Form.useForm();
  const { setFieldValue } = form;

  // const inititalValues = useMemo(
  //   () => ({
  //     enabled: true,
  //     organisation: organization
  //       ? organizationInOrgData
  //         ? organizationInOrgData?.id
  //         : ""
  //       : orgId, // #4195 - fix & #4597 - fix
  //   }),
  //   [orgId, organization, organizationInOrgData]
  // );

  useEffect(() => {
    setFieldValue(
      "organisation", organization
      ? organizationInOrgData
        ? organizationInOrgData?.id
        : ""
      : orgId, // #4195 - fix & #4597 - fix,
    )
  }, [orgId, organization, organizationInOrgData])

  const initialValues = {
     enabled: true,
    organisation: organization ? organizationInOrgData?.id : -1
   };


  useEffect(() => {
    visible && form.resetFields();
  }, [visible]);

  // useEffect(() => {
  //   form.setFieldsValue(inititalValues);
  // }, [form, inititalValues]);

  useEffect(() => {
    if (newOrgItem) {
      form.setFieldValue('organisation', newOrgItem.id);
    }
  }, [newOrgItem]);

  return (
    <Drawer
    data-testid = "hi-add-user-form-with-drawer"
      visible={visible}
      onClose={() => {
        form.resetFields();
        dispatch(updateVisibleDrawers({ key: "addUser", status: false }));
      }}
      title={<span className="hi-drawer-title">{t("admin:ADD_USER")}</span>}
      placement={getRtlPlacement("right")}
      width={"60%"}
      className="my-drawer hi-add-user-form"
    >
      <Form
        layout="vertical"
        initialValues={initialValues}
        form={form}
        onFinish={addUserFormAPI}
      >
        <Row gutter={[8, 8]} align="middle">
          <Col span={12}>
            <Form.Item
              name="name"
              label={t("common:USERNAME")}
              rules={[
                {
                  required: true,
                  message: t("admin:USERNAME_ALLOWED_CHARS"),
                },
                ({ getFieldValue }) => ({
                  validator(_, value) {
                    if (value && getFieldValue("name").length > 120) {
                      return Promise.reject(
                        new Error(t("admin:USERNAME_MAX_LENGTH"))
                      );
                    }
                    else if (
                      value &&
                      getFieldValue("name").length <= 120 &&
                      !value.match(/^[A-Za-z0-9.@—\$–,_&\/!+ ]+$/)
                    ) {
                      return Promise.reject(
                        new Error(t("admin:USERNAME_ALLOWED_CHARS")) // #4189 fix
                      );
                    }
                    return Promise.resolve();
                  },
                }),
              ]}
            >
              <Input placeholder={t("common:USERNAME")} />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item
              name="email"
              label={t("common:EMAIL")}
              rules={[
                {
                  required: true,
                  message: t("admin:VALID_EMAIL_REQUIRED"),
                },
                {
                  type: "email",
                  message: t("admin:VALID_EMAIL_REQUIRED"),
                },
              ]}
            >
              <Input placeholder={t("admin:ENTER_EMAIL_PLACEHOLDER")} />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item
              label={t("common:PASSWORD")}
              name="password"
              hasFeedback
              rules={[
                {
                  required: true,
                  message: t("admin:PASSWORD_MIN_LENGTH"),
                },
                ({ getFieldValue }) => ({
                  validator(_, value) {
                    if (value && getFieldValue("password").length < 6) {
                      return Promise.reject(
                        new Error(t("admin:PASSWORD_MIN_LENGTH"))
                      );
                    }
                    if (
                      value &&
                      getFieldValue("password").length > 6 &&
                      getFieldValue("password").length > 60
                    ) {
                      return Promise.reject(
                        new Error(t("admin:PASSWORD_MAX_LENGTH"))
                      );
                    }
                    if (/[?%/]/.test(value)) {
                      return Promise.reject(
                        new Error(t("admin:PASSWORD_FORBIDDEN_CHARS"))
                      );
                    }
                    return Promise.resolve();
                  },
                }),
              ]}
            >
              <Input.Password />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item
              label={t("admin:CONFIRM_PASSWORD")}
              name="confirmpassword"
              dependencies={["password"]}
              hasFeedback
              rules={[
                {
                  required: true,
                  message: t("admin:PASSWORDS_DO_NOT_MATCH"),
                },
                ({ getFieldValue }) => ({
                  validator(_, value) {
                    if (!value || getFieldValue("password") === value) {
                      return Promise.resolve();
                    }

                    return Promise.reject(new Error(t("admin:PASSWORDS_DO_NOT_MATCH")));
                  },
                }),
              ]}
            >
              <Input.Password />
            </Form.Item>
          </Col>

          <Col span={12}>
            <Form.Item name="organisation" label={t("common:ORGANIZATION")}>
              <Select
                disabled={organization}
                placeholder={t("admin:SEARCH_ORGANIZATION_PLACEHOLDER")}
                defaultValue={t("admin:SEARCH_ORGANIZATION_PLACEHOLDER")}
                allowClear
                showSearch 
                filterOption={(input,option)=>
                option.children
                .toLowerCase()
                .indexOf(input.toLowerCase()) >= 0 
              }
              >
                <Select.Option key={"default_value"} value={-1}>
                  {t("admin:SEARCH_ORGANIZATION_PLACEHOLDER")}
                </Select.Option>
                {orgData?.length > 0 &&
                  orgData?.map((item) => (
                    <Select.Option key={item.id} value={item.id}>
                      {item.name}
                    </Select.Option>
                  ))}
              </Select>
            </Form.Item>
          </Col>

          {organization ? null : (
            <Col span={12}>
              {visible && <HIAddOrgFormWithDrawer getOrgId={getOrgId} />}
              <Form.Item label={"  "}>
                <Button
                  onClick={() => {
                    dispatch(
                      updateVisibleDrawers({ key: "addOrg", status: true })
                    );
                  }}
                  type="primary"
                  className="hi-um-add-org-button"
                >
                  {t("admin:ADD_NEW_ORGANIZATION")}
                </Button>
              </Form.Item>
            </Col>
          )}
          <Col span={24}>
            <Form.Item
              name="enabled"
              valuePropName="checked"
              defaultChecked={true}
            >
              <Checkbox>{t("common:ENABLED")}</Checkbox>
            </Form.Item>
          </Col>
          {
            // #4207 - start
            <Col span={24}>
              <Form.Item>
                <Paragraph className="hi-important-info" type="danger">
                  {t("admin:MANDATORY_FIELDS")}
                </Paragraph>
              </Form.Item>
            </Col>
            // #4207 - end
          }

          <Col span={12}>
            <Form.Item>
              <Button
                data-testid="hi-add-user-form"
                htmlType="submit"
                type="primary"
              >
                {t("common:SAVE")}
              </Button>
            </Form.Item>
          </Col>
        </Row>
      </Form>
    </Drawer>
  );
};
export { HIAddUserFormWithDrawer };
