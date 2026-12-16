import React from "react";
import { Alert, Button, Collapse, Popconfirm, Space, Tabs, Tooltip, Typography, message } from "antd";
import { SettingOutlined, UndoOutlined } from "@ant-design/icons";
import { useTranslation } from "react-i18next";
import { useHistory, useLocation, useRouteMatch } from "react-router-dom";
import { useThemeContext } from "../../../../theme/ThemeProvider";
import { FOLLOW_BRANDING, THEME_TYPES } from "../../../../theme/themeConfig";
import ThemeDefaultsPanel from "./ThemeDefaultsPanel";
import ThemeAssignmentsPanel from "./ThemeAssignmentsPanel";
import BrandingPanel from "./BrandingPanel";
import DefaultThemePicker, { ReportPaletteOverride } from "./DefaultThemePicker";
import { labelWithInfo } from "../../../common/ui-generator";
import { errorMessageKey, setAdminDefault, themeDisplayName } from "./appearanceUtils";
import { SOURCES } from "../../../../theme/themeResolver";
import "./hi-theme-management.scss";

const ADVANCED = "advanced";
const ADVANCED_TABS = ["defaults", "assignments"];

/**
 * Section, Advanced settings state, and Advanced sub-tab from the path after /appearance:
 *   /branding, /data, /data/advanced, /data/advanced/defaults|assignments
 * Older links (/interface, /branding/colors, /branding/advanced) open Branding.
 */
export function parseAppearancePath(rest = "") {
  const parts = String(rest).split("/").filter(Boolean);
  if (parts[0] === "data") {
    const advanced = parts[1] === ADVANCED;
    const advancedTab = advanced && ADVANCED_TABS.includes(parts[2]) ? parts[2] : "defaults";
    return { section: "data", advanced, advancedTab };
  }
  return { section: "branding", advanced: false, advancedTab: "defaults" };
}

/**
 * Admin -> Appearance: a simple settings page with two sections.
 *   Branding  Light, Dark or a custom theme for the application.
 *   Data      Data Theme of charts and reports: follows Branding by default,
 *             or is chosen independently.
 * Administrator tools of the Data Theme (Theme Library, Organization Defaults,
 * User Assignments, Report Palette Override, and Data-only Reset) sit in
 * its collapsed "Advanced settings" with URL-preserved sub-tabs.
 */
export const HIAppearance = () => {
  const { t } = useTranslation();
  const ctx = useThemeContext();
  const { url } = useRouteMatch();
  const history = useHistory();
  const { pathname } = useLocation();

  const { section, advanced, advancedTab } = parseAppearancePath(pathname.startsWith(url) ? pathname.slice(url.length) : "");

  if (!ctx) {
    return <Alert type="warning" showIcon message={t("settings:APPEARANCE")} />;
  }

  const { effective, permissions, identity } = ctx;
  const canResetData = permissions.manageGlobal || (identity?.organizationId && permissions.manageOrganization(identity.organizationId));
  const showAdvanced = Boolean(identity?.isAdmin || permissions.manageThemes || canResetData);
  const fail = (error) => message.error(t(errorMessageKey(error)));

  /**
   * Safe Data-only reset: resets only Data Theme settings for the active admin
   * scope (returns Data Theme to Follow Branding and turns off report palette
   * override for super admins). Never modifies Branding, custom themes, other
   * organization defaults, or user assignments.
   */
  const resetDataSettings = () => {
    const ops = [setAdminDefault(ctx, THEME_TYPES.CHART, FOLLOW_BRANDING)];
    if (permissions.manageGlobal && ctx.config.globalDefaults?.overrideReportPalettes && ctx.setReportPaletteOverride) {
      ops.push(ctx.setReportPaletteOverride(false));
    }
    return Promise.all(ops)
      .then(() => message.success("Data Theme settings reset to default."))
      .catch(fail);
  };

  // The administrator's own personal choice (made before theme selection moved
  // to this page) or an assignment would hide the defaults chosen here.
  const overrideNote = (themeType, resolved) => {
    if (resolved.source !== SOURCES.PERSONAL && resolved.source !== SOURCES.USER_ASSIGNMENT) return null;
    const personal = resolved.source === SOURCES.PERSONAL;
    return (
      <Alert
        type="warning"
        showIcon
        className="hi-appearance-personal-note"
        data-testid={`hi-appearance-override-${themeType}`}
        message={t(personal ? "settings:THEME_PERSONAL_OVERRIDE" : "settings:THEME_ASSIGNED_OVERRIDE", {
          name: resolved.followsBranding ? t("settings:APPEARANCE_FOLLOW_BRANDING") : themeDisplayName(resolved.theme, t),
        })}
        action={
          personal && (
            <Button
              size="small"
              onClick={() => ctx.setPersonalTheme(themeType, null).catch(fail)}
              data-testid={`hi-appearance-use-default-${themeType}`}
            >
              {t("settings:THEME_USE_DEFAULT")}
            </Button>
          )
        }
      />
    );
  };

  const resetDataButton = canResetData && (
    <Popconfirm
      title="Reset Data Theme settings to follow Branding? Your Branding theme, custom themes, organization defaults, and user assignments will remain unchanged."
      onConfirm={resetDataSettings}
    >
      <Tooltip title="Resets only Data Theme settings to follow Branding without affecting your Branding theme">
        <Button icon={<UndoOutlined />} data-testid="hi-theme-reset">
          Reset Data Theme Settings
        </Button>
      </Tooltip>
    </Popconfirm>
  );

  const handleAdvancedTabChange = (tabKey) => {
    history.push(`${url}/data/${ADVANCED}/${tabKey}`);
  };

  const availableAdvancedTabs = [
    ...(permissions.manageGlobal
      ? [
          {
            key: "defaults",
            label: "Organization Defaults",
            tooltip: t("settings:THEME_ORGANIZATION_DEFAULTS_HINT"),
            content: <ThemeDefaultsPanel themeType={THEME_TYPES.CHART} />,
          },
        ]
      : []),
    ...(identity?.isAdmin
      ? [
          {
            key: "assignments",
            label: "User Assignments",
            tooltip: t("settings:THEME_USER_ASSIGNMENTS_HINT"),
            content: <ThemeAssignmentsPanel themeType={THEME_TYPES.CHART} />,
          },
        ]
      : []),
  ];

  const activeAdvancedTab = availableAdvancedTabs.some((tab) => tab.key === advancedTab)
    ? advancedTab
    : availableAdvancedTabs[0]?.key || "defaults";

  const sections = [
    {
      key: "branding",
      themeType: THEME_TYPES.SYSTEM,
      label: t("settings:APPEARANCE_BRANDING"),
      heading: t("settings:APPEARANCE_BRANDING"),
      description: t("settings:APPEARANCE_UI_DESCRIPTION"),
      content: <BrandingPanel />,
    },
    {
      key: "data",
      themeType: THEME_TYPES.CHART,
      label: t("settings:APPEARANCE_DATA"),
      heading: t("settings:APPEARANCE_DATA_THEME"),
      description: t("settings:APPEARANCE_DATA_DESCRIPTION"),
      content: <DefaultThemePicker />,
      advancedHint: t("settings:APPEARANCE_ADVANCED_DATA_HINT"),
      advanced: (
        <>
          <ReportPaletteOverride />
          <Tabs
            size="small"
            activeKey={activeAdvancedTab}
            onChange={handleAdvancedTabChange}
            destroyInactiveTabPane
            className="hi-data-advanced-tabs"
            data-testid="hi-data-advanced-tabs"
          >
            {availableAdvancedTabs.map((tab) => (
              <Tabs.TabPane
                key={tab.key}
                tab={
                  <Tooltip title={tab.tooltip}>
                    <span data-testid={`hi-data-advanced-tab-${tab.key}`}>{tab.label}</span>
                  </Tooltip>
                }
              >
                {tab.content}
              </Tabs.TabPane>
            ))}
          </Tabs>
          <div className="hi-data-advanced-footer">
            {resetDataButton}
            <Alert
              type="info"
              showIcon
              closable
              className="hi-theme-storage-note-subtle"
              message={t("settings:THEME_STORAGE_NOTE")}
            />
          </div>
        </>
      ),
    },
  ];

  const renderSection = (item) => (
    <div className="hi-appearance-section" data-testid={`hi-appearance-section-${item.key}`}>
      <div className="hi-appearance-section-head">
        <Typography.Title level={5} className="hi-appearance-section-title">
          {labelWithInfo(item.heading, item.description)}
        </Typography.Title>
        {item.intro && <Typography.Text type="secondary">{item.intro}</Typography.Text>}
      </div>

      {overrideNote(item.themeType, item.themeType === THEME_TYPES.CHART ? effective.chart : effective.system)}
      {item.content}

      {showAdvanced && item.advanced && (
        <Collapse
          ghost
          activeKey={advanced ? [ADVANCED] : []}
          onChange={(keys) => {
            const open = [].concat(keys || []).includes(ADVANCED);
            history.push(open ? `${url}/${item.key}/${ADVANCED}/${activeAdvancedTab}` : `${url}/${item.key}`);
          }}
          className="hi-appearance-advanced"
        >
          <Collapse.Panel
            key={ADVANCED}
            header={
              <span className="hi-appearance-advanced-header" data-testid={`hi-appearance-advanced-${item.key}`}>
                <SettingOutlined /> {labelWithInfo(t("settings:APPEARANCE_ADVANCED"), item.advancedHint)}
              </span>
            }
          >
            <Space direction="vertical" size="middle" className="hi-theme-full-width">
              {item.advanced}
            </Space>
          </Collapse.Panel>
        </Collapse>
      )}
    </div>
  );

  return (
    <div className="hi-appearance" data-testid="hi-appearance">
      <Typography.Title level={4} className="hi-appearance-title">
        {t("settings:APPEARANCE")}
      </Typography.Title>
      {!ctx.enabled && <Alert type="warning" showIcon message={t("settings:THEME_EMBED_DISABLED")} className="hi-appearance-personal-note" />}

      <Tabs activeKey={section} onChange={(key) => history.push(`${url}/${key}`)} destroyInactiveTabPane className="hi-appearance-tabs">
        {sections.map((item) => (
          <Tabs.TabPane tab={<span data-testid={`hi-appearance-tab-${item.key}`}>{item.label}</span>} key={item.key}>
            {renderSection(item)}
          </Tabs.TabPane>
        ))}
      </Tabs>
    </div>
  );
};

export default HIAppearance;
