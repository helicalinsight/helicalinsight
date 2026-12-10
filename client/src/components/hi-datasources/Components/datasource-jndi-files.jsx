import { useSelector, useDispatch } from "react-redux";
import { useTranslation } from "react-i18next";
import { Row, Col, Form, Tooltip, Input, Button, Space } from "antd";
import { QuestionCircleOutlined } from "@ant-design/icons";
import { setButtonType } from "../../../redux/actions/datasource.actions";
import { v4 as uuidv4 } from "uuid";

const DataSourceJNDIFiles = (props) => {
  const { t } = useTranslation();
  const { editable } = props;
  const dispatch = useDispatch();
  const editData = useSelector((store) => store.datasource.editData);
  const dataSourceEditName = editData["@name"];

  return (
    <>
      <Row data-testid = "hi-datasource-jndi-files" gutter={16}>
        <Col span={12}>
          <Form.Item
            name="name"
            initialValue={editable ? dataSourceEditName : ""}
            htmlFor={null}
            label={[
              t("datasource:DATASOURCE_NAME"),
              <Tooltip title={t("datasource:DATASOURCE_NAME_TOOLTIP")}>
                <QuestionCircleOutlined style={{ marginInlineStart: "5px", fontSize: "10px" }} />
              </Tooltip>,
            ]}
            rules={[{ required: true, message: t("datasource:PLEASE_ENTER_DATASOURCE_NAME") }]}
          >
            <Input id= {uuidv4()} placeholder={t("datasource:PLEASE_ENTER_DATASOURCE_NAME")} />
          </Form.Item>
        </Col>
        <Col span={12}>
          <Form.Item
            name="lookUpName"
            label={t("datasource:JNDI_NAME")}
            initialValue={editable ? editData.lookUpName : ""}
            rules={[{ required: true, message: t("datasource:PLEASE_ENTER_JNDI_NAME") }]}
          >
            <Input />
          </Form.Item>
        </Col>
      </Row>
      <Row gutter={16}>
        <Col span={24}>
          <Space>
            <Form.Item>
              <Button
                type="primary"
                htmlType="submit"
                onClick={() => dispatch(setButtonType({ type: "test", datasourceType: "jndi" }))}
              >
                {t("datasource:TEST_CONNECTION")}
              </Button>
            </Form.Item>
            <Form.Item>
              <Button
                type="primary"
                htmlType="submit"
                onClick={() => dispatch(setButtonType({ type: "save", datasourceType: "jndi" }))}
              >
                {editable ? t("datasource:UPDATE_DATASOURCE") : t("datasource:SAVE_DATASOURCE")}
              </Button>
            </Form.Item>
          </Space>
        </Col>
      </Row>
    </>
  );
};

export default DataSourceJNDIFiles;
