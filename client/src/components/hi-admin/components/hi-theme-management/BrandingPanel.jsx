import React, { useState } from "react";
import { Alert, Button, Popconfirm, Switch, Tag, Typography, message } from "antd";
import { CheckCircleFilled, DeleteOutlined, EditOutlined, PlusOutlined } from "@ant-design/icons";
import { useTranslation } from "react-i18next";
import CustomThemeEditor from "./CustomThemeEditor";
import { PaletteSwatches } from "./PaletteSwatches";
import { labelWithInfo } from "../../../common/ui-generator";
import { useThemeContext } from "../../../../theme/ThemeProvider";
import { THEME_TYPES, allowsUserOverride } from "../../../../theme/themeConfig";
import { DARK_THEME_ID, HELICAL_INSIGHT_THEME_ID, LIGHT_THEME_ID } from "../../../../theme/presets";
import { generateThemeId } from "../../../../theme/themeIO";
import { brandColorsOf, createCustomTheme } from "../../../../theme/branding";
import { adminDefaultScope, errorMessageKey, globalDefaultId, setAdminDefault } from "./appearanceUtils";

const { SYSTEM } = THEME_TYPES;
const CUSTOM = "custom";

const MODES = [
  { key: LIGHT_THEME_ID, labelKey: "settings:THEME_LIGHT", hintKey: "settings:APPEARANCE_LIGHT_HINT" },
  { key: DARK_THEME_ID, labelKey: "settings:THEME_DARK", hintKey: "settings:APPEARANCE_DARK_HINT" },
  { key: CUSTOM, labelKey: "settings:THEME_CUSTOM", hintKey: "settings:APPEARANCE_CUSTOM_HINT" },
];

const isMode = (theme) => theme.id === LIGHT_THEME_ID || theme.id === DARK_THEME_ID;

/**
 * Branding: Light, Dark or a theme of the custom theme library, which holds
 * the original Helical Insight Theme and the themes created here.
 *
 * Administrators choose the default of their scope (the application for super
 * administrators, otherwise their organization) and may make it mandatory for
 * the organization's users. For any other signed-in user the same panel
 * chooses their own theme, while the organization allows it.
 */
const BrandingPanel = () => {
  const { t } = useTranslation();
  const ctx = useThemeContext();
  const [customOpenForId, setCustomOpenForId] = useState(null);
  const [editing, setEditing] = useState(null);

  const { config, identity } = ctx;
  const scope = adminDefaultScope(ctx, SYSTEM);
  const overrideAllowed = allowsUserOverride(config, identity?.organizationId);
  const editable = Boolean(scope || (identity && !identity.isAdmin && overrideAllowed));

  const themes = ctx.systemThemes;
  const libraryThemes = themes.filter((theme) => !isMode(theme));
  // Use the single active theme from ThemeProvider so Branding stays in sync
  // with URL parameters, Back/Forward navigation, and header Light/Dark mode toggles.
  const scopeThemeId = scope ? scope.id || globalDefaultId(config, SYSTEM) : ctx.effective.system.themeId;
  const activeTheme = ctx.activeSystemTheme || ctx.appliedSystemTheme;
  const themeId = activeTheme?.id || scopeThemeId;
  const selected = themes.find((theme) => theme.id === themeId) || activeTheme || ctx.effective.system.theme;
  const customOpen = customOpenForId === selected.id;
  const mode = customOpen || !isMode(selected) ? CUSTOM : selected.id;

  const fail = (error) => message.error(t(errorMessageKey(error)));
  const choose = (id) => (scope ? setAdminDefault(ctx, SYSTEM, id) : ctx.setPersonalTheme(SYSTEM, id));
  const startCreate = () => setEditing(createCustomTheme(generateThemeId()));

  const selectMode = (key) => {
    if (key === CUSTOM) {
      setCustomOpenForId(selected.id);
      return;
    }
    setCustomOpenForId(null);
    setEditing(null);
    if (ctx.setColorMode) ctx.setColorMode(null);
    if (selected.id !== key || scopeThemeId !== key) choose(key).catch(fail);
  };

  const save = (theme, apply) =>
    ctx
      .saveTheme(SYSTEM, theme)
      .then(() => (apply ? choose(theme.id) : null))
      .then(() => {
        setEditing(null);
        setCustomOpenForId(apply ? theme.id : selected.id);
        message.success(t("settings:THEME_SAVED"));
      })
      .catch(fail);

  const remove = (theme) =>
    ctx
      .deleteTheme(SYSTEM, theme.id)
      .then(() => {
        setCustomOpenForId(selected.id === theme.id ? LIGHT_THEME_ID : selected.id);
        if (editing?.id === theme.id) setEditing(null);
        message.success(t("settings:THEME_DELETED"));
      })
      .catch(fail);

  const libraryRow = (theme) => {
    const active = theme.id === selected.id;
    const canEdit = editable && ctx.permissions.editTheme(theme);
    return (
      <React.Fragment key={theme.id}>
        <div className="hi-custom-theme-item" data-testid={`hi-custom-theme-${theme.id}`}>
          <button
            type="button"
            className={`hi-default-theme-row${active ? " hi-default-theme-tile-active" : ""}`}
            onClick={() => !active && choose(theme.id).catch(fail)}
            disabled={!editable}
            aria-pressed={active}
            data-testid={`hi-custom-theme-select-${theme.id}`}
          >
            <span className="hi-default-theme-tile-label">
              {labelWithInfo(
                <span key="name" className="hi-default-theme-tile-name">
                  {theme.name}
                </span>,
                theme.id === HELICAL_INSIGHT_THEME_ID && t("settings:APPEARANCE_HELICAL_HINT")
              )}
            </span>
            <PaletteSwatches colors={Object.values(brandColorsOf(theme))} className="hi-default-theme-tile-palette" />
            <span className="hi-default-theme-row-check">
              {active && <CheckCircleFilled className="hi-default-theme-tile-check" aria-label={t("settings:THEME_SELECTED")} />}
            </span>
          </button>
          {theme.builtIn ? (
            <Tag>{t("settings:THEME_BUILT_IN")}</Tag>
          ) : (
            <>
              <Button
                type="text"
                icon={<EditOutlined />}
                disabled={!canEdit}
                aria-label={`${t("settings:THEME_EDIT")}: ${theme.name}`}
                onClick={() => setEditing(theme)}
                data-testid={`hi-custom-theme-edit-${theme.id}`}
              />
              <Popconfirm title={t("settings:THEME_DELETE_CONFIRM")} onConfirm={() => remove(theme)} disabled={!canEdit}>
                <Button
                  type="text"
                  danger
                  icon={<DeleteOutlined />}
                  disabled={!canEdit}
                  aria-label={`${t("settings:THEME_DELETE")}: ${theme.name}`}
                  data-testid={`hi-custom-theme-delete-${theme.id}`}
                />
              </Popconfirm>
            </>
          )}
        </div>
      </React.Fragment>
    );
  };

  return (
    <div className="hi-branding" data-testid="hi-appearance-branding">
      {!editable && (
        <Alert
          type="info"
          showIcon
          message={t(identity && !overrideAllowed ? "settings:APPEARANCE_THEME_MANDATORY" : "settings:THEME_NOT_PERMITTED")}
        />
      )}

      <div className="hi-theme-modes">
        {MODES.map(({ key, labelKey, hintKey }) => (
          <button
            type="button"
            key={key}
            className={`hi-default-theme-row hi-theme-mode${mode === key ? " hi-default-theme-tile-active" : ""}`}
            onClick={() => selectMode(key)}
            disabled={!editable}
            aria-pressed={mode === key}
            data-testid={`hi-theme-mode-${key}`}
          >
            <span className="hi-default-theme-tile-name">{labelWithInfo(t(labelKey), t(hintKey))}</span>
          </button>
        ))}
      </div>

      {mode === CUSTOM && (
        <div className="hi-custom-themes" data-testid="hi-custom-themes">
          {libraryThemes.map(libraryRow)}
          {editing ? (
            <CustomThemeEditor
              key={editing.id}
              theme={editing}
              active={editing.id === selected.id}
              onSave={save}
              onCancel={() => setEditing(null)}
            />
          ) : (
            <Button icon={<PlusOutlined />} onClick={startCreate} disabled={!editable} data-testid="hi-custom-theme-create">
              {t("settings:APPEARANCE_CREATE_THEME")}
            </Button>
          )}
        </div>
      )}

      {scope?.kind === "organization" && (
        <div className="hi-default-theme-override">
          <Switch
            checked={overrideAllowed}
            onChange={(allowed) => ctx.setUserOverride(scope.organizationId, allowed).catch(fail)}
            aria-label={t("settings:APPEARANCE_ALLOW_OVERRIDE")}
            data-testid="hi-allow-user-override"
          />
          <Typography.Text>
            {labelWithInfo(
              t("settings:APPEARANCE_ALLOW_OVERRIDE"),
              t("settings:APPEARANCE_ALLOW_OVERRIDE_HINT", { organization: scope.organizationId })
            )}
          </Typography.Text>
        </div>
      )}
    </div>
  );
};

export default BrandingPanel;
