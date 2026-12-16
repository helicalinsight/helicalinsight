import React, { useMemo } from "react";
import { Alert, Button, Card, Empty, Select, Space, Table, Tooltip, Typography, message } from "antd";
import { ReloadOutlined } from "@ant-design/icons";
import { useTranslation } from "react-i18next";
import { useDispatch, useSelector } from "react-redux";
import { useThemeContext } from "../../../../theme/ThemeProvider";
import { FOLLOW_BRANDING, THEME_TYPES, normalizeId } from "../../../../theme/themeConfig";
import { getAvailableThemes } from "../../../../theme/themeResolver";
import { fetchOrganizationData } from "../hi-userManagement/helperMethods";
import { labelWithInfo } from "../../../common/ui-generator";
import { dataThemeOptions } from "./DefaultThemePicker";
import { errorMessageKey, globalDefaultId, organizationDefaultId, themeDisplayName, useDirectoryLoader } from "./appearanceUtils";

const USE_GLOBAL = "__global__";

export const ThemeSelect = ({
  themes,
  value,
  onChange,
  disabled,
  allowGlobal,
  globalLabel,
  allowFollow,
  testId,
  t,
  useDataOptions = false,
}) => {
  const options = useMemo(() => {
    if (!useDataOptions) return null;
    const topOptions = [];
    if (allowGlobal) topOptions.push({ value: USE_GLOBAL, name: globalLabel, label: globalLabel });
    if (allowFollow) {
      const followLabel = t("settings:APPEARANCE_FOLLOW_BRANDING");
      topOptions.push({ value: FOLLOW_BRANDING, name: followLabel, label: followLabel });
    }
    const grouped = dataThemeOptions(themes, t);
    return topOptions.length ? [...topOptions, ...grouped] : grouped;
  }, [useDataOptions, allowGlobal, globalLabel, allowFollow, themes, t]);

  if (useDataOptions) {
    return (
      <Select
        showSearch
        optionFilterProp="name"
        value={value || (allowGlobal ? USE_GLOBAL : undefined)}
        onChange={(next) => onChange(next === USE_GLOBAL ? null : next)}
        disabled={disabled}
        options={options}
        className="hi-theme-default-select"
        data-testid={testId}
        dropdownMatchSelectWidth={false}
      />
    );
  }

  return (
    <Select
      value={value || (allowGlobal ? USE_GLOBAL : undefined)}
      onChange={(next) => onChange(next === USE_GLOBAL ? null : next)}
      disabled={disabled}
      className="hi-theme-default-select"
      data-testid={testId}
      dropdownMatchSelectWidth={false}
    >
      {allowGlobal && <Select.Option value={USE_GLOBAL}>{globalLabel}</Select.Option>}
      {allowFollow && <Select.Option value={FOLLOW_BRANDING}>{t("settings:APPEARANCE_FOLLOW_BRANDING")}</Select.Option>}
      {themes.map((theme) => (
        <Select.Option key={theme.id} value={theme.id}>
          {themeDisplayName(theme, t)}
        </Select.Option>
      ))}
    </Select>
  );
};

/**
 * Organization default Data Theme overrides for super administrators.
 * The active scope's own default is managed in the top-level DefaultThemePicker
 * to avoid duplicate controls.
 */
const ThemeDefaultsPanel = ({ themeType = THEME_TYPES.SYSTEM }) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const ctx = useThemeContext();
  const orgData = useSelector((state) => state.admin?.orgData);
  const canManageGlobal = Boolean(ctx?.permissions?.manageGlobal);
  const { loading, loadError, hasLoaded, load: loadOrganizations } = useDirectoryLoader(
    dispatch,
    fetchOrganizationData,
    orgData,
    canManageGlobal
  );

  if (!ctx) return null;

  const { config, identity, permissions } = ctx;
  const fail = (error) => message.error(t(errorMessageKey(error)));
  const ok = () => message.success(t("settings:THEME_DEFAULT_SAVED"));
  const globalThemes = getAvailableThemes(config, themeType, null);
  const globalId = globalDefaultId(config, themeType);
  const chart = themeType === THEME_TYPES.CHART;
  const globalFollows = chart && config.globalDefaults.followBrandingTheme;
  const globalName = globalFollows
    ? t("settings:APPEARANCE_FOLLOW_BRANDING")
    : themeDisplayName(globalThemes.find((x) => x.id === globalId), t);
  const orgValue = (organizationId) =>
    chart && config.organizations[organizationId]?.followBrandingTheme
      ? FOLLOW_BRANDING
      : organizationDefaultId(config, organizationId, themeType);
  const ownOrg = identity?.organizationId || null;

  const orgRows = permissions.manageGlobal && Array.isArray(orgData)
    ? orgData
        .map((org) => normalizeId(org?.name))
        .filter(Boolean)
        .map((organizationId) => ({ key: organizationId, organizationId }))
    : [];

  const orgSelect = (organizationId, testId) => (
    <ThemeSelect
      t={t}
      themes={getAvailableThemes(config, themeType, organizationId)}
      value={orgValue(organizationId)}
      allowFollow={chart}
      allowGlobal
      globalLabel={t("settings:THEME_USE_GLOBAL_DEFAULT", { name: globalName })}
      disabled={!permissions.manageOrganization(organizationId)}
      onChange={(id) => ctx.setOrganizationDefault(organizationId, themeType, id).then(ok).catch(fail)}
      testId={testId}
      useDataOptions={chart}
    />
  );

  return (
    <Card
      size="small"
      className="hi-theme-defaults"
      title={labelWithInfo(t("settings:THEME_ORGANIZATION_DEFAULTS"), t("settings:THEME_ORGANIZATION_DEFAULTS_HINT"))}
      data-testid={`hi-theme-defaults-${themeType}`}
      extra={
        permissions.manageGlobal && (
          <Tooltip title={t("settings:THEME_LOAD_ORGANIZATIONS")}>
            <Button
              size="small"
              icon={<ReloadOutlined spin={loading} />}
              onClick={() => loadOrganizations(true)}
              loading={loading}
              data-testid="hi-theme-load-orgs"
            >
              Refresh
            </Button>
          </Tooltip>
        )
      }
    >
      <Space direction="vertical" size="middle" className="hi-theme-full-width">
        {!chart && (
          <div className="hi-theme-default-row">
            <div>
              <Typography.Text strong>{t("settings:THEME_GLOBAL_DEFAULT")}</Typography.Text>
              <div className="hi-theme-hint">{t("settings:THEME_GLOBAL_DEFAULT_HINT")}</div>
            </div>
            <ThemeSelect
              t={t}
              themes={globalThemes}
              value={globalFollows ? FOLLOW_BRANDING : globalId}
              allowFollow={chart}
              disabled={!permissions.manageGlobal}
              onChange={(id) => ctx.setGlobalDefault(themeType, id).then(ok).catch(fail)}
              testId={`hi-theme-global-default-${themeType}`}
            />
          </div>
        )}

        {ownOrg && !chart && (
          <div className="hi-theme-default-row">
            <div>
              <Typography.Text strong>{t("settings:THEME_ORGANIZATION_DEFAULT_FOR", { organization: ownOrg })}</Typography.Text>
              <div className="hi-theme-hint">{t("settings:THEME_ORGANIZATION_DEFAULTS_HINT")}</div>
            </div>
            {orgSelect(ownOrg, `hi-theme-org-default-${themeType}`)}
          </div>
        )}

        {permissions.manageGlobal && (
          <div>
            {loadError ? (
              <Alert
                type="error"
                showIcon
                message="Unable to load organizations."
                action={
                  <Button size="small" onClick={() => loadOrganizations(true)}>
                    Retry
                  </Button>
                }
              />
            ) : loading || orgRows.length > 0 ? (
              <Table
                size="small"
                loading={loading}
                pagination={orgRows.length > 10 ? { pageSize: 10 } : false}
                dataSource={orgRows}
                columns={[
                  { title: t("settings:THEME_ORGANIZATION"), dataIndex: "organizationId", key: "organizationId" },
                  {
                    title: t("settings:THEME_ORGANIZATION_DEFAULT"),
                    key: "default",
                    render: (_, row) => orgSelect(row.organizationId, `hi-theme-org-default-${themeType}-${row.organizationId}`),
                  },
                ]}
              />
            ) : hasLoaded ? (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("settings:THEME_NO_ORGANIZATIONS")} />
            ) : null}
          </div>
        )}
      </Space>
    </Card>
  );
};

export default ThemeDefaultsPanel;
