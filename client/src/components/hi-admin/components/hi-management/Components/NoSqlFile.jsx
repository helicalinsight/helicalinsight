import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useDispatch, useSelector } from "react-redux";
import { updateNoSqlFileData } from "../../../../../redux/actions/admin.actions";
import { SyncOutlined } from "@ant-design/icons";
import { Row, Col, Form, Input, Drawer, Button, Skeleton, Switch, Tooltip } from "antd";
import requests from "../../../../../base/requests";
import notify from "../../../../hi-notifications/notify";
import { getRtlPlacement } from "../../../../../i18n/direction";

const NoSqlFile = () => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const noSqlData = useSelector((store) => store.admin.noSqlData);
  const [visible, setVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [refreshLoading, setRefreshLoading] = useState(false);
  const [form] = Form.useForm();
  const Notify = notify(dispatch);
  const fieldLabel = (key) => t(`admin:${key}`);
  const requiredFieldRule = (key) => ({
    required: true,
    message: t("admin:FIELD_IS_REQUIRED", { field: fieldLabel(key) }),
  });
  const fieldPlaceholder = (key) =>
    t("admin:PLEASE_ENTER_FIELD", { field: fieldLabel(key) });

  useEffect(() => {
    form.setFieldsValue({
      ...noSqlData,
    });
  }, [noSqlData]);

  useEffect(() => {
    noSqlData === null && fetchNoSqlData();
  }, []);

  const fetchNoSqlData = () => {
    requests.admin(dispatch).fetchNoSqlData(
      {},
      "monitor/system/noSqlConfig",
      (res) => {
        dispatch(updateNoSqlFileData(res.noSqldata.noSql));
        setRefreshLoading(false);
      },
      (e) => {
        setRefreshLoading(false);
      }
    );
  };

  const handleClick = () => {
    form.setFieldsValue({
      ...noSqlData,
    });
    setVisible(true);
  };

  const onClose = () => {
    setVisible(false);
  };

  const onFinish = (values) => {
    setLoading(true);
    requests.admin(dispatch).fetchNoSqlData(
      { noSql: { ...noSqlData, ...values } },
      "monitor/system/updateNoSql",
      (res) => {
        setLoading(false);
        // Notify.success({
        //   type: "Network Call",
        //   ...res,
        // });
        dispatch(updateNoSqlFileData({ ...noSqlData, ...values }));
      },
      (e) => {
        setLoading(false);
        // Notify.error({
        //   type: "Network Call",
        //   ...e,
        // });
      }
    );
  };

  const onRefresh = () => {
    setRefreshLoading(true);
    dispatch(updateNoSqlFileData(null));
    fetchNoSqlData();
  };

  const renderForm = () => {
    return (
      <Form
        layout="vertical"
        hideRequiredMark
        style={{ padding: "10px" }}
        form={form}
        onFinish={onFinish}
      >
        <Row gutter={16}>
          <Col span={12}>
            <Form.Item
              name="url"
              label={fieldLabel("URL")}
              rules={[requiredFieldRule("URL")]}
            >
              <Input
                style={{
                  width: "100%",
                }}
                placeholder={fieldPlaceholder("URL")}
              />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item
              name="host"
              label={fieldLabel("HOST")}
              rules={[requiredFieldRule("HOST")]}
            >
              <Input placeholder={fieldPlaceholder("HOST")} />
            </Form.Item>
          </Col>
        </Row>
        <Row gutter={16}>
          <Col span={12}>
            <Form.Item
              name="userName"
              label={fieldLabel("USERNAME")}
              rules={[requiredFieldRule("USERNAME")]}
            >
              <Input placeholder={fieldPlaceholder("USERNAME")} />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item
              name="password"
              label={fieldLabel("PASSWORD")}
              rules={[requiredFieldRule("PASSWORD")]}
            >
              <Input
                style={{
                  width: "100%",
                }}
                placeholder={fieldPlaceholder("PASSWORD")}
              />
            </Form.Item>
          </Col>
        </Row>
        <Row gutter={16}>
          <Col span={8}>
            <Form.Item
              name="inMemoryPort"
              label={fieldLabel("IN_MEMORY_PORT")}
              rules={[requiredFieldRule("IN_MEMORY_PORT")]}
            >
              <Input
                style={{
                  width: "100%",
                }}
                placeholder={fieldPlaceholder("IN_MEMORY_PORT")}
              />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item
              name="restApiPort"
              label={fieldLabel("REST_API_PORT")}
              rules={[requiredFieldRule("REST_API_PORT")]}
            >
              <Input placeholder={fieldPlaceholder("REST_API_PORT")} />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item
              name="applicationUiPort"
              label={fieldLabel("APPLICATION_UI_PORT")}
              rules={[requiredFieldRule("APPLICATION_UI_PORT")]}
            >
              <Input placeholder={fieldPlaceholder("APPLICATION_UI_PORT")} />
            </Form.Item>
          </Col>
        </Row>

        <Row gutter={16}>
          <Col span={8}>
            <Form.Item
              name="driverClass"
              label={fieldLabel("DRIVER_CLASS")}
              rules={[requiredFieldRule("DRIVER_CLASS")]}
            >
              <Input placeholder={fieldPlaceholder("DRIVER_CLASS")} />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item
              name="templatePath"
              label={fieldLabel("TEMPLATE_PATH")}
              rules={[requiredFieldRule("TEMPLATE_PATH")]}
            >
              <Input placeholder={fieldPlaceholder("TEMPLATE_PATH")} />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item
              name="sparkHome"
              label={fieldLabel("SPARK_HOME")}
              rules={[requiredFieldRule("SPARK_HOME")]}
            >
              <Input placeholder={fieldPlaceholder("SPARK_HOME")} />
            </Form.Item>
          </Col>
        </Row>
        <Row gutter={16}>
          <Col span={8}>
            <Form.Item
              name="masterPort"
              label={fieldLabel("MASTER_PORT")}
              rules={[requiredFieldRule("MASTER_PORT")]}
            >
              <Input               placeholder={fieldPlaceholder("MASTER_PORT")} />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item
              name="masterWebUiPort"
              label={fieldLabel("MASTER_WEB_UI_PORT")}
              rules={[requiredFieldRule("MASTER_WEB_UI_PORT")]}
            >
              <Input               placeholder={fieldPlaceholder("MASTER_WEB_UI_PORT")} />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item
              name="workerWebUiport"
              label={fieldLabel("WORKER_WEB_UI_PORT")}
              rules={[requiredFieldRule("WORKER_WEB_UI_PORT")]}
            >
              <Input placeholder={fieldPlaceholder("WORKER_WEB_UI_PORT")} />
            </Form.Item>
          </Col>
        </Row>
        <Row gutter={16}>
          <Col span={8}>
            <Form.Item
              name="metaStoreJdbcUrl"
              label={fieldLabel("METASTORE_JDBC_URL")}
              rules={[requiredFieldRule("METASTORE_JDBC_URL")]}
            >
              <Input placeholder={fieldPlaceholder("METASTORE_JDBC_URL")} />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item
              name="metaStoreDriver"
              label={fieldLabel("METASTORE_DRIVER")}
              rules={[requiredFieldRule("METASTORE_DRIVER")]}
            >
              <Input placeholder={fieldPlaceholder("METASTORE_DRIVER")} />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item
              name="wareHousePath"
              label={fieldLabel("WAREHOUSE_PATH")}
              rules={[requiredFieldRule("WAREHOUSE_PATH")]}
            >
              <Input placeholder={fieldPlaceholder("WAREHOUSE_PATH")} />
            </Form.Item>
          </Col>
        </Row>
        <Row gutter={16}>
          <Col span={8}>
            <Form.Item
              name="metaStoreDriver"
              label={fieldLabel("METASTORE_DRIVER")}
              rules={[requiredFieldRule("METASTORE_DRIVER")]}
            >
              <Input placeholder={fieldPlaceholder("METASTORE_DRIVER")} />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item
              name="metaStoreUserName"
              label={fieldLabel("METASTORE_USERNAME")}
              rules={[requiredFieldRule("METASTORE_USERNAME")]}
            >
              <Input
                style={{
                  width: "100%",
                }}
                placeholder={fieldPlaceholder("METASTORE_USERNAME")}
              />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item
              name="metaStorePassword"
              label={fieldLabel("METASTORE_PASSWORD")}
              rules={[requiredFieldRule("METASTORE_PASSWORD")]}
            >
              <Input placeholder={fieldPlaceholder("METASTORE_PASSWORD")} />
            </Form.Item>
          </Col>
        </Row>
        <Row>
          <Col span={8}>
            <Form.Item
              name="executeAtStart"
              label={fieldLabel("EXECUTE_AT_START")}
              rules={[requiredFieldRule("EXECUTE_AT_START")]}
            >
              <Switch />
            </Form.Item>
          </Col>
        </Row>
        <Row>
          <Col>
            <Button type="primary" htmlType="submit" loading={loading}>
              {t("common:SAVE")}
            </Button>
          </Col>
        </Row>
      </Form>
    );
  };

  return (
    <>
      <Button   data-testid = "hi-nosqlfile-btn" type="primary" onClick={handleClick}>
        {t("admin:NO_SQL_CONFIGURATION")}
      </Button>
      <Drawer placement={getRtlPlacement("right")}
        data-testid = "hi-nosqlfile-drawer"
        title={t("admin:NO_SQL_CONFIGURATION")}
        width={720}
        onClose={onClose}
        visible={visible}
        bodyStyle={{ paddingBottom: 80 }}
        extra={
          <Tooltip title={t("common:REFRESH")} placement="left">
            <Button
              onClick={onRefresh}
              icon={<SyncOutlined />}
              loading={refreshLoading}
              type="text"
            ></Button>
          </Tooltip>
        }
      >
        {noSqlData ? renderForm() : <Skeleton />}
      </Drawer>
    </>
  );
};

export default NoSqlFile;
