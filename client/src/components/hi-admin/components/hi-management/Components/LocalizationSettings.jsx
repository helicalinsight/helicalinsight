import React, { useState } from "react";
import { Button, Col, Divider, Form, Row, Select, Space, Typography, message } from "antd";
// import { Card, Radio, Switch } from "antd";
// import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { themeColor } from "../../../../../theme/themeStyle";
// import moment from "moment-timezone";
import { SUPPORTED_LANGUAGES } from "../../../../../i18n/direction";
import {
  // CURRENCY_OPTIONS,
  // DATE_STYLE_OPTIONS,
  // NUMBER_SEPARATOR_OPTIONS,
  // formatLocalizedCurrency,
  // formatLocalizedDate,
  // formatLocalizedNumber,
  // formatLocalizedTime,
  getLocalizationSettings,
  resetLocalizationSettings,
  saveLocalizationSettings,
} from "../../../../../i18n/localization";

const { Title, Text } = Typography;
const { Option } = Select;

// const SAMPLE_NUMBER = 123456.78;

const LocalizationSettings = () => {
  const { t, i18n } = useTranslation();
  const [settings, setSettings] = useState(() => getLocalizationSettings());
  // const [previewDate] = useState(() => new Date());

  // const activeLocale = i18n.language || settings.instanceLanguage || "en";
  // const previewSettings = useMemo(
  //   () => ({ ...settings, locale: activeLocale }),
  //   [settings, activeLocale]
  // );

  // const timezones = useMemo(() => {
  //   try {
  //     return moment.tz.names();
  //   } catch (e) {
  //     return ["UTC"];
  //   }
  // }, []);

  const updateField = (key, value) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = () => {
    const saved = saveLocalizationSettings(settings);
    if (saved.instanceLanguage && i18n.language !== saved.instanceLanguage) {
      i18n.changeLanguage(saved.instanceLanguage);
    }
    message.success(t("settings:LOCALIZATION_SAVED"));
  };

  const handleReset = () => {
    const defaults = resetLocalizationSettings();
    setSettings(defaults);
    i18n.changeLanguage(defaults.instanceLanguage);
    message.info(t("settings:LOCALIZATION_RESET"));
  };

  return (
    <div style={{ padding: "16px 24px", maxWidth: 960 }} data-testid="hi-localization-settings">
      <Title level={4} style={{ marginBottom: 4 }}>
        {t("settings:LOCALIZATION")}
      </Title>
      <Text type="secondary">{t("settings:LOCALIZATION_SUBTITLE")}</Text>

      <Row gutter={[24, 16]} style={{ marginTop: 20 }}>
        <Col xs={24} lg={15}>
          <Form layout="vertical">
            <Divider orientation="left" style={{ marginTop: 0 }}>
              {t("settings:INSTANCE_SETTINGS")}
            </Divider>

            <Form.Item
              label={t("settings:INSTANCE_LANGUAGE")}
              extra={t("settings:INSTANCE_LANGUAGE_DESC")}
            >
              <Select
                value={settings.instanceLanguage}
                onChange={(val) => updateField("instanceLanguage", val)}
                data-testid="localization-instance-language"
              >
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <Option key={lang.code} value={lang.code}>
                    {lang.nativeLabel} ({lang.labelKey ? t(lang.labelKey) : lang.label})
                  </Option>
                ))}
              </Select>
            </Form.Item>

            {/*
            <Form.Item
              label={t("settings:REPORT_TIMEZONE")}
              extra={t("settings:REPORT_TIMEZONE_DESC")}
            >
              <Select
                showSearch
                value={settings.reportTimezone}
                onChange={(val) => updateField("reportTimezone", val)}
                optionFilterProp="children"
                data-testid="localization-timezone"
              >
                <Option value="system">{t("settings:SYSTEM_DEFAULT")}</Option>
                {timezones.map((tz) => (
                  <Option key={tz} value={tz}>
                    {tz}
                  </Option>
                ))}
              </Select>
            </Form.Item>

            <Form.Item label={t("settings:FIRST_DAY_OF_WEEK")}>
              <Select
                value={settings.firstDayOfWeek}
                onChange={(val) => updateField("firstDayOfWeek", val)}
                data-testid="localization-first-day"
              >
                <Option value={0}>{t("settings:SUNDAY")}</Option>
                <Option value={1}>{t("settings:MONDAY")}</Option>
                <Option value={6}>{t("settings:SATURDAY")}</Option>
              </Select>
            </Form.Item>

            <Divider orientation="left">{t("settings:FORMATTING_OPTIONS")}</Divider>

            <Form.Item label={t("settings:DATE_STYLE")}>
              <Select
                value={settings.dateStyle}
                onChange={(val) => updateField("dateStyle", val)}
                data-testid="localization-date-style"
              >
                {DATE_STYLE_OPTIONS.map((opt) => {
                  const formattedExample = formatLocalizedDate(previewDate, {
                    ...previewSettings,
                    dateStyle: opt.value,
                  });
                  const labelText = opt.labelKey ? t(opt.labelKey) : opt.label;
                  return (
                    <Option key={opt.value} value={opt.value}>
                      {`${labelText} (${formattedExample})`}
                    </Option>
                  );
                })}
              </Select>
            </Form.Item>

            <Form.Item>
              <Space>
                <Switch
                  checked={settings.abbreviateDate}
                  onChange={(checked) => updateField("abbreviateDate", checked)}
                />
                <Text>{t("settings:ABBREVIATE_DATE")}</Text>
              </Space>
            </Form.Item>

            <Form.Item label={t("settings:TIME_STYLE")}>
              <Radio.Group
                value={settings.timeStyle}
                onChange={(e) => updateField("timeStyle", e.target.value)}
              >
                <Radio value="12">
                  {`${t("settings:TIME_12_HOUR")} (${formatLocalizedTime(previewDate, {
                    ...previewSettings,
                    timeStyle: "12",
                  })})`}
                </Radio>
                <Radio value="24">
                  {`${t("settings:TIME_24_HOUR")} (${formatLocalizedTime(previewDate, {
                    ...previewSettings,
                    timeStyle: "24",
                  })})`}
                </Radio>
              </Radio.Group>
            </Form.Item>

            <Form.Item label={t("settings:NUMBER_SEPARATOR_STYLE")}>
              <Select
                value={settings.numberSeparatorStyle}
                onChange={(val) => updateField("numberSeparatorStyle", val)}
                data-testid="localization-separator-style"
              >
                {NUMBER_SEPARATOR_OPTIONS.map((opt) => (
                  <Option key={opt.value} value={opt.value}>
                    {opt.label}
                  </Option>
                ))}
              </Select>
            </Form.Item>

            <Row gutter={12}>
              <Col xs={24} sm={12}>
                <Form.Item label={t("settings:CURRENCY")}>
                  <Select
                    showSearch
                    value={settings.currency}
                    onChange={(val) => updateField("currency", val)}
                    optionFilterProp="children"
                    data-testid="localization-currency"
                  >
                    {CURRENCY_OPTIONS.map((c) => (
                      <Option key={c.code} value={c.code}>
                        {c.code} ({c.symbol}) - {c.nameKey ? t(c.nameKey) : c.name}
                      </Option>
                    ))}
                  </Select>
                </Form.Item>
              </Col>
              <Col xs={24} sm={12}>
                <Form.Item label={t("settings:CURRENCY_STYLE")}>
                  <Select
                    value={settings.currencyStyle}
                    onChange={(val) => updateField("currencyStyle", val)}
                  >
                    <Option value="symbol">{t("settings:CURRENCY_SYMBOL")}</Option>
                    <Option value="code">{t("settings:CURRENCY_CODE")}</Option>
                    <Option value="name">{t("settings:CURRENCY_NAME")}</Option>
                  </Select>
                </Form.Item>
              </Col>
            </Row>
            */}

            <Space size={12} style={{ marginTop: 12 }}>
              <Button type="primary" onClick={handleSave} data-testid="localization-save-btn">
                {t("settings:SAVE_SETTINGS")}
              </Button>
              <Button onClick={handleReset} data-testid="localization-reset-btn">
                {t("settings:RESET_DEFAULTS")}
              </Button>
            </Space>
          </Form>
        </Col>

        {/*
        <Col xs={24} lg={9}>
          <Card
            size="small"
            title={t("settings:LIVE_PREVIEW")}
            className="hi-localization-preview-card"
            style={{ marginTop: 12, borderRadius: 6 }}
            headStyle={{ padding: "10px 16px", fontWeight: 600 }}
            bodyStyle={{ padding: "16px" }}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 12,
                  padding: "10px 12px",
                  background: themeColor("bg", "#fafafa"),
                  border: "1px solid #f0f0f0",
                  borderRadius: 6,
                }}
              >
                <Text type="secondary" style={{ fontSize: 13 }}>
                  {t("settings:PREVIEW_DATE")}
                </Text>
                <Text strong style={{ fontSize: 14 }} data-testid="preview-date">
                  {formatLocalizedDate(previewDate, previewSettings)}
                </Text>
              </div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 12,
                  padding: "10px 12px",
                  background: themeColor("bg", "#fafafa"),
                  border: "1px solid #f0f0f0",
                  borderRadius: 6,
                }}
              >
                <Text type="secondary" style={{ fontSize: 13 }}>
                  {t("settings:PREVIEW_TIME")}
                </Text>
                <Text strong style={{ fontSize: 14 }} data-testid="preview-time">
                  {formatLocalizedTime(previewDate, previewSettings)}
                </Text>
              </div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 12,
                  padding: "10px 12px",
                  background: themeColor("bg", "#fafafa"),
                  border: "1px solid #f0f0f0",
                  borderRadius: 6,
                }}
              >
                <Text type="secondary" style={{ fontSize: 13 }}>
                  {t("settings:PREVIEW_NUMBER")}
                </Text>
                <Text strong style={{ fontSize: 14 }} className="hi-bidi-plaintext" data-testid="preview-number">
                  {formatLocalizedNumber(SAMPLE_NUMBER, previewSettings)}
                </Text>
              </div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 12,
                  padding: "10px 12px",
                  background: themeColor("bg", "#fafafa"),
                  border: "1px solid #f0f0f0",
                  borderRadius: 6,
                }}
              >
                <Text type="secondary" style={{ fontSize: 13 }}>
                  {t("settings:PREVIEW_CURRENCY")}
                </Text>
                <Text strong style={{ fontSize: 14 }} className="hi-bidi-plaintext" data-testid="preview-currency">
                  {formatLocalizedCurrency(SAMPLE_NUMBER, previewSettings)}
                </Text>
              </div>
            </div>
          </Card>
        </Col>
        */}
      </Row>
    </div>
  );
};

export default LocalizationSettings;
