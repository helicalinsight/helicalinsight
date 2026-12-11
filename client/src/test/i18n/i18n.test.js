import React from "react";
import { render, screen } from "@testing-library/react";
import { Input, Button } from "antd";
import moment from "moment";
import momentTz from "moment-timezone";
import { useTranslation } from "react-i18next";
import i18n, { namespaces, resources } from "../../i18n";
import { getRtlPlacement, mirrorGridLayoutsForRtl } from "../../i18n/direction";
import {
  formatLocalizedCurrency,
  formatLocalizedDate,
  formatLocalizedNumber,
  formatLocalizedTime,
  resetLocalizationSettings,
  saveLocalizationSettings,
} from "../../i18n/localization";
import I18nProvider from "../../i18n/I18nProvider";
import LocalizationSettings from "../../components/hi-admin/components/hi-management/Components/LocalizationSettings";
import LanguageSwitcher from "../../components/common/LanguageSwitcher";
import { propertyPaneGroupItems, sortPropertyPane } from "../../components/hi-reports/hi-editing-area/components/properties/properties";

function TestComponent() {
  const { t } = useTranslation();
  return (
    <div>
      <span data-testid="hi-name">{t("hitrenslation:NAME")}</span>
      <span data-testid="dash-title">{t("dashboard:TITLE")}</span>
      <span data-testid="report-create">{t("reportTranslation:CREATE_REPORT")}</span>
      <span data-testid="welcome">{t("common:WELCOME_USER", { name: "Alex" })}</span>
      <span data-testid="plural-one">{t("common:ITEMS_COUNT", { count: 1 })}</span>
      <span data-testid="plural-many">{t("common:ITEMS_COUNT", { count: 5 })}</span>
      <Input data-testid="antd-input" placeholder={t("common:SEARCH_PLACEHOLDER")} />
      <Button data-testid="antd-btn">{t("common:SAVE")}</Button>
      <LanguageSwitcher />
    </div>
  );
}

describe("i18n and Ant Design ConfigProvider RTL/LTR integration", () => {
  beforeEach(async () => {
    await i18n.changeLanguage("en");
  });

  test("renders required namespace:key syntax, interpolation, pluralization, and AntD RTL/LTR direction", async () => {
    render(
      <I18nProvider>
        <TestComponent />
      </I18nProvider>
    );

    expect(screen.getByTestId("hi-name")).toHaveTextContent("Helical Insight");
    expect(screen.getByTestId("dash-title")).toHaveTextContent("Dashboard Designer");
    expect(screen.getByTestId("report-create")).toHaveTextContent("Create Report");
    expect(screen.getByTestId("welcome")).toHaveTextContent("Welcome, Alex");
    expect(screen.getByTestId("plural-one")).toHaveTextContent("1 item");
    expect(screen.getByTestId("plural-many")).toHaveTextContent("5 items");
    expect(document.documentElement.lang).toBe("en");
    expect(document.documentElement.dir).toBe("ltr");
    expect(screen.getByTestId("antd-btn")).not.toHaveClass("ant-btn-rtl");

    await i18n.changeLanguage("ar");
    expect(screen.getByTestId("hi-name")).toHaveTextContent("هيليكال إنسايت");
    expect(screen.getByTestId("dash-title")).toHaveTextContent("مصمم لوحة المعلومات");
    expect(screen.getByTestId("report-create")).toHaveTextContent("إنشاء تقرير");
    expect(document.documentElement.lang).toBe("ar");
    expect(document.documentElement.dir).toBe("rtl");
    expect(screen.getByTestId("antd-btn")).toHaveClass("ant-btn-rtl");
    expect(screen.getByTestId("antd-input")).toHaveClass("ant-input-rtl");
    expect(window.localStorage.getItem("i18nextLng")).toBe("ar");

    await i18n.changeLanguage("es");
    expect(screen.getByTestId("dash-title")).toHaveTextContent("Diseñador de paneles");
    expect(screen.getByTestId("report-create")).toHaveTextContent("Crear informe");
    expect(document.documentElement.lang).toBe("es");
    expect(document.documentElement.dir).toBe("ltr");
    expect(screen.getByTestId("antd-btn")).not.toHaveClass("ant-btn-rtl");
    expect(window.localStorage.getItem("i18nextLng")).toBe("es");

    await i18n.changeLanguage("zh-CN");
    expect(screen.getByTestId("hi-name")).toHaveTextContent("Helical Insight");
    expect(screen.getByTestId("dash-title")).toHaveTextContent("仪表板设计器");
    expect(screen.getByTestId("report-create")).toHaveTextContent("创建报表");
    expect(document.documentElement.lang).toBe("zh-CN");
    expect(document.documentElement.dir).toBe("ltr");
    expect(screen.getByTestId("antd-btn")).not.toHaveClass("ant-btn-rtl");
    expect(window.localStorage.getItem("i18nextLng")).toBe("zh-CN");
  });

  test("registers all 23 namespaces with identical keys and non-empty values across en, ar, es, zh-CN", () => {
    expect(namespaces.length).toBe(23);
    for (const ns of namespaces) {
      const enKeys = Object.keys(resources.en[ns]).sort();
      const arKeys = Object.keys(resources.ar[ns]).sort();
      const esKeys = Object.keys(resources.es[ns]).sort();
      const zhKeys = Object.keys(resources["zh-CN"][ns]).sort();
      expect(arKeys).toEqual(enKeys);
      expect(esKeys).toEqual(enKeys);
      expect(zhKeys).toEqual(enKeys);
      for (const k of enKeys) {
        expect(typeof resources.en[ns][k]).toBe("string");
        expect(resources.en[ns][k].length).toBeGreaterThan(0);
        expect(typeof resources.ar[ns][k]).toBe("string");
        expect(resources.ar[ns][k].length).toBeGreaterThan(0);
        expect(typeof resources.es[ns][k]).toBe("string");
        expect(resources.es[ns][k].length).toBeGreaterThan(0);
        expect(typeof resources["zh-CN"][ns][k]).toBe("string");
        expect(resources["zh-CN"][ns][k].length).toBeGreaterThan(0);
      }
    }
  });

  test("mirrors Drawer placements and ResponsiveGridLayout coordinates in RTL", async () => {
    await i18n.changeLanguage("en");
    expect(getRtlPlacement("right")).toBe("right");
    expect(getRtlPlacement("left")).toBe("left");
    expect(getRtlPlacement("bottom")).toBe("bottom");

    const sampleLayouts = {
      lg: [
        { i: "sidebar-area", x: 0, w: 16.7, y: 0, h: 52 },
        { i: "chart-area", x: 16.7, w: 64.8, y: 0, h: 52 },
        { i: "editing-area", x: 81.5, w: 18.5, y: 0, h: 52 },
      ],
    };
    expect(mirrorGridLayoutsForRtl(sampleLayouts, 100, false)).toBe(sampleLayouts);

    await i18n.changeLanguage("ar");
    expect(getRtlPlacement("right")).toBe("left");
    expect(getRtlPlacement("left")).toBe("right");
    expect(getRtlPlacement("top")).toBe("top");

    const mirrored = mirrorGridLayoutsForRtl(sampleLayouts, 100, true);
    expect(mirrored.lg[0].x).toBe(83.3);
    expect(mirrored.lg[1].x).toBe(18.5);
    expect(mirrored.lg[2].x).toBe(0);
  });

  test("supports Metabase-style localization formatting and Admin LocalizationSettings panel", async () => {
    await i18n.changeLanguage("en");
    resetLocalizationSettings();

    expect(formatLocalizedNumber(123456.78, { numberSeparatorStyle: ".," })).toBe("123,456.78");
    expect(formatLocalizedNumber(123456.78, { numberSeparatorStyle: ", " })).toBe("123 456,78");
    expect(formatLocalizedNumber(123456.78, { numberSeparatorStyle: ",." })).toBe("123.456,78");
    expect(formatLocalizedNumber(123456.78, { numberSeparatorStyle: "." })).toBe("123456.78");

    expect(formatLocalizedCurrency(1234.5, { currency: "USD", currencyStyle: "symbol", numberSeparatorStyle: ".," })).toBe("$1,234.50");
    expect(formatLocalizedCurrency(1234.5, { currency: "EUR", currencyStyle: "code", numberSeparatorStyle: ",." })).toBe("EUR 1.234,50");
    expect(formatLocalizedCurrency(1234.5, { currency: "SAR", currencyStyle: "name", numberSeparatorStyle: ".," })).toBe("1,234.50 Saudi Riyal");

    expect(formatLocalizedDate("2026-01-14T17:24:00Z", { reportTimezone: "UTC", dateStyle: "YYYY-MM-DD" })).toBe("2026-01-14");
    expect(formatLocalizedDate("2026-01-14T17:24:00Z", { reportTimezone: "UTC", dateStyle: "MMMM D, YYYY", locale: "en" })).toBe("January 14, 2026");
    expect(formatLocalizedDate("2026-01-14T17:24:00Z", { reportTimezone: "UTC", dateStyle: "D MMMM YYYY", locale: "ar" })).toBe("14 يناير 2026");
    expect(formatLocalizedDate("2026-01-14T17:24:00Z", { reportTimezone: "UTC", dateStyle: "D MMMM YYYY", locale: "es" })).toBe("14 enero 2026");
    expect(formatLocalizedDate("2026-01-14T17:24:00Z", { reportTimezone: "UTC", dateStyle: "MMMM D, YYYY", locale: "zh-CN" })).toBe("一月 14, 2026");
    expect(formatLocalizedTime("2026-01-14T17:24:00Z", { reportTimezone: "UTC", timeStyle: "24" })).toBe("17:24");

    // Global moment & moment-timezone locales must remain in sync with active language ("en"), never hijacked by "zh-cn"
    expect(moment.locale()).toBe("en");
    expect(momentTz.locale()).toBe("en");
    expect(moment.utc("2026-06-26T18:20:16Z").format("dddd, MMMM Do YYYY")).toBe("Friday, June 26th 2026");

    await i18n.changeLanguage("zh-CN");
    expect(moment.locale()).toBe("zh-cn");
    expect(momentTz.locale()).toBe("zh-cn");
    await i18n.changeLanguage("en");
    expect(moment.locale()).toBe("en");
    expect(momentTz.locale()).toBe("en");

    // Verify sortPropertyPane never throws and sorts across en, ar, es, zh-CN
    for (const lng of ["en", "ar", "es", "zh-CN"]) {
      await i18n.changeLanguage(lng);
      const sorted = sortPropertyPane([...propertyPaneGroupItems]);
      expect(sorted.length).toBe(propertyPaneGroupItems.length);
      sorted.forEach((item) => {
        expect(typeof item.label.props.children).toBe("string");
      });
    }
    await i18n.changeLanguage("en");

    saveLocalizationSettings({ firstDayOfWeek: 1, currency: "EUR" });
    render(
      <I18nProvider>
        <LocalizationSettings />
      </I18nProvider>
    );
    expect(screen.getByTestId("hi-localization-settings")).toBeInTheDocument();
    expect(screen.getByTestId("localization-instance-language")).toBeInTheDocument();
    resetLocalizationSettings();
  });
});
