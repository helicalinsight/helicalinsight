import React from "react";
import { useTranslation } from "react-i18next";
import requests from "../../../../../base/requests";
import { useDispatch, useSelector } from "react-redux";
import {
  updateVisibleDrawers,
  addProfileItem,
} from "../../../../../redux/actions/admin.actions";
import { Drawer, Form, Input, Button } from "antd";
import { profileItem } from "../utils";
import notify from "../../../../hi-notifications/notify";
import { getRtlPlacement } from "../../../../../i18n/direction";

const HIAddProfileFormWithDrawer = () => {
  const { t } = useTranslation();
  const userData = useSelector((state) => state.admin.userData);
  const visible = useSelector(
    (state) => state.admin.visibleDrawersUM.addProfile
  );
  const dispatch = useDispatch();
  const editUser = useSelector((state) => state.admin.editUser);
  const { userId } = editUser;
  const activeRecord = userData?.filter((item) => item.id === userId)[0];
  const Notify = notify(dispatch);

  const addProfileFormAPI = (values) => {
    profileItem({
      dispatch,
      requests,
      data: {
        action: "add",
        formData: { ...values, id: activeRecord.id },
      },
      successCB: (res) => {
        // Notify.success({ ...res, type: "Network Call" });
        form.resetFields();
        dispatch(updateVisibleDrawers({ key: "addProfile", status: false }));
        dispatch(
          addProfileItem({
            userId: activeRecord.id,
            profileItem: { id: res.id, ...values },
          })
        );
      },
      errorCB: (e) => {
        // Notify.error({ ...e, type: "Network Call" });
        dispatch(updateVisibleDrawers({ key: "addProfile", status: false }));
      },
    });
  };
  const [form] = Form.useForm();

  return (
    <Drawer
    data-testid ="hi-add-profile-with-drawer"
      title={<span className="hi-drawer-title">{t("admin:ADD_PROFILE")}</span>}
      placement={getRtlPlacement("right")}
      width={"30%"}
      className="my-drawer"
      visible={visible}
      onClose={() => {
        form.resetFields();
        dispatch(updateVisibleDrawers({ key: "addProfile", status: false }));
      }}
    >
      <Form
        layout="vertical"
        initialValues={{
          modifier: "public",
        }}
        onFinish={addProfileFormAPI}
        form={form}
      >
        <Form.Item
          rules={[
            {
              required: true,
              message: t("admin:PROFILE_NAME_ALLOWED_CHARS"),
            },
            ({ getFieldValue }) => ({
              validator(_, value) {
                if (value && getFieldValue("name").length < 3) {
                  return Promise.reject(
                    new Error(t("admin:PROFILE_NAME_MIN_LENGTH"))
                  );
                }
                if (
                  value &&
                  getFieldValue("name").length >= 3 &&
                  getFieldValue("name").length <= 60 &&
                  !value.match(/^[a-zA-Z0-9@,._\s]+$/)
                ) {
                  return Promise.reject(
                    new Error(t("admin:PROFILE_NAME_ALLOWED_CHARS"))
                  );
                }
                return Promise.resolve();
              },
            }),
          ]}
          label={t("common:NAME")}
          name="name"
          wrapperCol={{ span: 12 }}
        >
          <Input placeholder={t("admin:PROFILE_NAME_PLACEHOLDER")} />
        </Form.Item>
        <Form.Item
          rules={[
            {
              required: true,
              message: t("admin:PROFILE_VALUE_ALLOWED_CHARS"),
            },
            () => ({
              validator(_, value) {
                if (value && !value.match(/^[a-zA-Z0-9@`',._\s]+$/)) {
                  return Promise.reject(
                    new Error(t("admin:PROFILE_VALUE_ALLOWED_CHARS"))
                  );
                }
                return Promise.resolve();
              },
            }),
          ]}
          label={t("common:VALUE")}
          name="value"
          wrapperCol={{ span: 12 }}
        >
          <Input.TextArea />
        </Form.Item>
        <Form.Item data-testid ="hi-add-profile-with-drawer-save-btn">
          <Button  htmlType="submit" type="primary">
            {t("common:SAVE")}
          </Button>
        </Form.Item>
      </Form>
    </Drawer>
  );
};
export { HIAddProfileFormWithDrawer };
