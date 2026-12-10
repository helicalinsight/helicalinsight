import { Input, Button, Empty, Row, Col } from "antd";
import { SaveOutlined } from "@ant-design/icons";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

const PropertiesEditor = ({ content, saving, onSave }) => {
  const { t } = useTranslation();
  const [values, setValues] = useState(content || {});

  useEffect(() => {
    setValues(content || {});
  }, [content]);

  const entries = Object.keys(values || {});

  if (!entries.length) {
    return <Empty description={t("admin:NO_PROPERTIES_FOUND")} />;
  }

  return (
    <div className="hi-config-properties-form">
      <Row gutter={[16, 0]}>
        {entries.map((key) => (
          <Col span={12} key={key}>
            <div className="hi-config-property-field">
              <label className="hi-config-property-label" title={key}>
                {key}
              </label>
              <Input
                allowClear
                value={values[key] ?? ""}
                onChange={(event) =>
                  setValues((prev) => ({
                    ...prev,
                    [key]: event.target.value,
                  }))
                }
              />
            </div>
          </Col>
        ))}
      </Row>
      <div className="hi-config-editor-actions">
        <Button
          type="primary"
          icon={<SaveOutlined />}
          loading={saving}
          onClick={() => onSave(values)}
        >
          {t("common:SAVE")}
        </Button>
      </div>
    </div>
  );
};

export default PropertiesEditor;
