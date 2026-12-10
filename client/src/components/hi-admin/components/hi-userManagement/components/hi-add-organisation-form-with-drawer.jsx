import React from "react";
import { useTranslation } from "react-i18next";
import requests from "../../../../../base/requests";
import { useDispatch, useSelector } from "react-redux";
import {
  addOrgItem,
  updateVisibleDrawers,
} from "../../../../../redux/actions/admin.actions";
import { Drawer, Form, Input, Button } from "antd";
import { orgItem } from "../utils";
import notify from "../../../../hi-notifications/notify";
import { fetchRolesData, fetchOrganizationData } from "../helperMethods";
import { Typography } from "antd";
import "../index.scss";
import { getRtlPlacement } from "../../../../../i18n/direction";

const { Paragraph } = Typography;

const HIAddOrgFormWithDrawer = (props) => {
  const { t } = useTranslation();
  const orgData = useSelector((state) => state.admin.orgData);
  const visible = useSelector((state) => state.admin.visibleDrawersUM.addOrg);
  const { getOrgId } = props;
  const dispatch = useDispatch();
  const Notify = notify(dispatch);
  const addOrgFormAPI = (values) => {
    orgItem({
      dispatch,
      requests,
      data: {
        action: "add",
        formData: { ...values },
      },
      successCB: (res) => {
        fetchOrganizationData(dispatch, true);
        // Notify.success({ ...res, type: "Network Call" });
        form.resetFields();
        dispatch(
          addOrgItem({
            slno: orgData.length + 1,
            ...res.data,
          })
        );
        dispatch(updateVisibleDrawers({ key: "addOrg", status: false }));
        getOrgId(res.data.id);
        fetchRolesData(dispatch, true);
      },
      errorCB: () => {
        // Notify.error({ ...e, type: "Network Call" });
        form.resetFields();
        dispatch(updateVisibleDrawers({ key: "addOrg", status: false }));
      },
    });
  };
  const [form] = Form.useForm();

  return (
    <Drawer
      title={<span className="hi-drawer-title">{t("admin:ADD_ORGANIZATION")}</span>}
      placement={getRtlPlacement("right")}
      width="30%" // #4595 - fix
      className="my-drawer"
      visible={visible}
      onClose={() => {
        form.resetFields();
        dispatch(updateVisibleDrawers({ key: "addOrg", status: false }));
      }}
    >
      <Form
        layout="vertical"
        initialValues={{
          modifier: "public",
        }}
        onFinish={(values) => {
          addOrgFormAPI(values);
        }}
        form={form}
      >
        <Form.Item
          rules={[
            {
              required: true,
              message: t("admin:ORG_NAME_ALLOWED_CHARS"),
            },
            ({ getFieldValue }) => ({
              validator(_, value) {
                if (
                  value &&
                  getFieldValue("name").length > 3 &&
                  getFieldValue("name").length > 60
                ) {
                  return Promise.reject(
                    new Error(t("admin:ORG_NAME_MAX_LENGTH"))
                  );
                }

                if (value && getFieldValue("name").length < 3) {
                  return Promise.reject(
                    new Error(t("admin:ORG_NAME_MIN_LENGTH"))
                  );
                }
                // #4187 - start
                if (
                  value &&
                  getFieldValue("name").length >= 3 &&
                  getFieldValue("name").length <= 60 &&
                  !value.match(/^[a-zA-Z0-9._]+$/)
                ) {
                  return Promise.reject(
                    new Error(t("admin:ORG_NAME_ALLOWED_CHARS"))
                  );
                }
                // #4187 - end

                return Promise.resolve();
              },
            }),
          ]}
          label={t("common:NAME")}
          name="name"
        >
          <Input placeholder={t("common:ORGANIZATION")} />
        </Form.Item>
        <Form.Item
          rules={[
            {
              required: true,
              message: t("admin:ORG_DESC_REQUIRED"),
            },
            ({ getFieldValue }) => ({
              validator(_, value) {
                if (value && getFieldValue("description").length > 250) {
                  return Promise.reject(
                    new Error(t("admin:ORG_DESC_MAX_LENGTH"))
                  );
                }
                return Promise.resolve();
              },
            }),
          ]}
          label={t("common:DESCRIPTION")}
          name="description"
        >
          <Input.TextArea />
        </Form.Item>
        {
          // #4207 - start
          <Form.Item>
            <Paragraph className="hi-important-info" type="danger">
              {t("admin:MANDATORY_FIELDS")}
            </Paragraph>
          </Form.Item>
          // #4207 - end
        }
        <Form.Item>
          <Button
            data-testid="hi-add-org-submit"
            htmlType="submit"
            type="primary"
          >
            {t("common:SAVE")}
          </Button>
        </Form.Item>
      </Form>
    </Drawer>
  );
};
export { HIAddOrgFormWithDrawer };
