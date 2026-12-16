import React, { useMemo, useState } from "react";
import { Alert, Button, Card, Empty, Input, Select, Space, Table, Tag, Tooltip, message } from "antd";
import { ReloadOutlined, SearchOutlined } from "@ant-design/icons";
import { useTranslation } from "react-i18next";
import { useDispatch, useSelector } from "react-redux";
import { useThemeContext } from "../../../../theme/ThemeProvider";
import { ASSIGNMENT_SCOPES, THEME_TYPES, normalizeId, userKey } from "../../../../theme/themeConfig";
import { findAvailableTheme, getAvailableThemes, resolveEffectiveTheme } from "../../../../theme/themeResolver";
import { fetchUsersData } from "../hi-userManagement/helperMethods";
import { labelWithInfo } from "../../../common/ui-generator";
import { dataThemeOptions } from "./DefaultThemePicker";
import { SOURCE_LABEL_KEYS, errorMessageKey, personalThemeId, themeDisplayName, useDirectoryLoader } from "./appearanceUtils";

const NOT_ASSIGNED = "__none__";

/**
 * Organization-admin assignment of a theme to individual users.
 * Automatically fetches users when opened, displays loading state cleanly,
 * and reuses grouped swatch dropdowns for Data Themes.
 */
const ThemeAssignmentsPanel = ({ themeType = THEME_TYPES.SYSTEM }) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const ctx = useThemeContext();
  const users = useSelector((state) => state.admin?.userData);
  const [search, setSearch] = useState("");
  const isAdmin = Boolean(ctx?.identity?.isAdmin);
  const isChart = themeType === THEME_TYPES.CHART;
  const { loading, loadError, hasLoaded, load: loadUsers } = useDirectoryLoader(
    dispatch,
    fetchUsersData,
    users,
    isAdmin
  );

  const allUserRows = useMemo(() => {
    const identity = ctx?.identity;
    if (!identity?.isAdmin || !Array.isArray(users)) return [];
    return users
      .filter((user) => user && normalizeId(user.name))
      .map((user) => ({
        key: `${normalizeId(user.orgName) || ""}::${user.name}`,
        userId: normalizeId(user.name),
        organizationId: normalizeId(user.orgName),
        email: user.email || "",
      }))
      .filter((row) => identity.isSuperAdmin || row.organizationId === identity.organizationId);
  }, [users, ctx?.identity]);

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return allUserRows;
    return allUserRows.filter((row) => row.userId.toLowerCase().includes(term) || row.email.toLowerCase().includes(term));
  }, [allUserRows, search]);

  if (!ctx || !ctx.identity?.isAdmin) return null;
  const { config, permissions } = ctx;
  const fail = (error) => message.error(t(errorMessageKey(error)));

  const assignmentFor = (row) =>
    config.assignments.find(
      (a) =>
        a.isActive &&
        a.scope === ASSIGNMENT_SCOPES.USER &&
        a.themeType === themeType &&
        a.userId === row.userId &&
        a.organizationId === row.organizationId
    );

  const nameOf = (organizationId, id) =>
    id ? themeDisplayName(findAvailableTheme(config, themeType, organizationId, id), t) || id : null;

  const columns = [
    {
      title: t("settings:THEME_USER"),
      dataIndex: "userId",
      key: "userId",
      render: (userId, row) => (
        <span>
          {userId}
          {row.email && <div className="hi-theme-hint">{row.email}</div>}
        </span>
      ),
    },
    {
      title: t("settings:THEME_ORGANIZATION"),
      dataIndex: "organizationId",
      key: "organizationId",
      render: (organizationId) => organizationId || t("settings:THEME_DEFAULT_ORGANIZATION"),
    },
    {
      title: t("settings:THEME_ASSIGNED_THEME"),
      key: "assigned",
      render: (_, row) => {
        const assignment = assignmentFor(row);
        const availableThemes = getAvailableThemes(config, themeType, row.organizationId);
        const notAssignedLabel = t("settings:THEME_NOT_ASSIGNED");
        const handleAssignChange = (value) =>
          ctx
            .assignUserTheme({
              organizationId: row.organizationId,
              userId: row.userId,
              themeType,
              themeId: value === NOT_ASSIGNED ? null : value,
            })
            .then(() =>
              message.success(t(value === NOT_ASSIGNED ? "settings:THEME_ASSIGNMENT_REMOVED" : "settings:THEME_ASSIGNMENT_SAVED"))
            )
            .catch(fail);

        if (isChart) {
          const chartOptions = [
            { value: NOT_ASSIGNED, name: notAssignedLabel, label: notAssignedLabel },
            ...dataThemeOptions(availableThemes, t),
          ];
          return (
            <Select
              showSearch
              optionFilterProp="name"
              value={assignment?.themeId || NOT_ASSIGNED}
              disabled={!permissions.assignUsers(row.organizationId)}
              options={chartOptions}
              className="hi-theme-default-select"
              dropdownMatchSelectWidth={false}
              data-testid={`hi-theme-assign-${themeType}-${row.userId}`}
              onChange={handleAssignChange}
            />
          );
        }

        return (
          <Select
            value={assignment?.themeId || NOT_ASSIGNED}
            disabled={!permissions.assignUsers(row.organizationId)}
            className="hi-theme-default-select"
            dropdownMatchSelectWidth={false}
            data-testid={`hi-theme-assign-${themeType}-${row.userId}`}
            onChange={handleAssignChange}
          >
            <Select.Option value={NOT_ASSIGNED}>{notAssignedLabel}</Select.Option>
            {availableThemes.map((theme) => (
              <Select.Option key={theme.id} value={theme.id}>
                {themeDisplayName(theme, t)}
              </Select.Option>
            ))}
          </Select>
        );
      },
    },
    {
      title: t("settings:THEME_PERSONAL_THEME"),
      key: "personal",
      render: (_, row) => {
        const name = nameOf(row.organizationId, personalThemeId(config, config.users[userKey(row.organizationId, row.userId)], themeType));
        if (!name) return t("settings:THEME_NONE");
        return (
          <Space size="small">
            <span>{name}</span>
            <Tooltip title="Clear this user's personal Data Theme choice so they follow the organization or application default">
              <Button
                size="small"
                type="link"
                disabled={!permissions.assignUsers(row.organizationId)}
                onClick={() =>
                  ctx
                    .clearUserPreference({ organizationId: row.organizationId, userId: row.userId, themeType })
                    .then(() => message.success(t("settings:THEME_CHOICE_CLEARED")))
                    .catch(fail)
                }
                data-testid={`hi-theme-clear-choice-${themeType}-${row.userId}`}
              >
                {t("settings:THEME_CLEAR_CHOICE")}
              </Button>
            </Tooltip>
          </Space>
        );
      },
    },
    {
      title: t("settings:THEME_EFFECTIVE_THEME"),
      key: "effective",
      render: (_, row) => {
        const resolved = resolveEffectiveTheme(config, { userId: row.userId, organizationId: row.organizationId }, themeType);
        return (
          <span data-testid={`hi-theme-effective-${themeType}-${row.userId}`}>
            {themeDisplayName(resolved.theme, t)} <Tag>{t(SOURCE_LABEL_KEYS[resolved.source])}</Tag>
          </span>
        );
      },
    },
  ];

  const canSearch = hasLoaded && allUserRows.length > 0 && !loading;

  return (
    <Card
      size="small"
      className="hi-theme-assignments"
      title={labelWithInfo(t("settings:THEME_USER_ASSIGNMENTS"), t("settings:THEME_USER_ASSIGNMENTS_HINT"))}
      data-testid={`hi-theme-assignments-${themeType}`}
      extra={
        <Tooltip title={t("settings:THEME_LOAD_USERS")}>
          <Button
            size="small"
            icon={<ReloadOutlined spin={loading} />}
            onClick={() => loadUsers(true)}
            loading={loading}
            data-testid="hi-theme-load-users"
          >
            Refresh
          </Button>
        </Tooltip>
      }
    >
      <Space direction="vertical" size="small" className="hi-theme-full-width">
        <Input
          allowClear
          prefix={<SearchOutlined />}
          placeholder={t("settings:THEME_SEARCH_USERS")}
          value={search}
          disabled={!canSearch}
          onChange={(e) => setSearch(e.target.value)}
          className="hi-theme-user-search"
          data-testid="hi-theme-user-search"
        />
        {loadError ? (
          <Alert
            type="error"
            showIcon
            message="Unable to load users."
            action={
              <Button size="small" onClick={() => loadUsers(true)}>
                Retry
              </Button>
            }
          />
        ) : loading || rows.length > 0 ? (
          <Table
            size="small"
            loading={loading}
            dataSource={rows}
            columns={columns}
            pagination={rows.length > 10 ? { pageSize: 10 } : false}
          />
        ) : hasLoaded ? (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={search.trim() ? "No matching users found." : t("settings:THEME_NO_USERS")}
          />
        ) : null}
      </Space>
    </Card>
  );
};

export default ThemeAssignmentsPanel;
