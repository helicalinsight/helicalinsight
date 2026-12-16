import React, { useState } from "react";
import { Alert, Button, Popconfirm, Select, Switch, Tooltip, Typography, message } from "antd";
import { DeleteOutlined, EditOutlined, PlusOutlined } from "@ant-design/icons";
import { useTranslation } from "react-i18next";
import { useThemeContext } from "../../../../theme/ThemeProvider";
import { FOLLOW_BRANDING, THEME_TYPES, allowsUserOverride } from "../../../../theme/themeConfig";
import { getAvailableThemes } from "../../../../theme/themeResolver";
import { ChartThemePreview, PaletteSwatches, previewPalette } from "./ThemePreviewPanel";
import { labelWithInfo } from "../../../common/ui-generator";
import { DEFAULT_CHART_THEME } from "../../../../theme/chartThemes";
import { duplicateTheme } from "../../../../theme/themeIO";
import ChartThemeEditor from "./ChartThemeEditor";
import { brandingThemeName, dataThemeChoice, errorMessageKey, themeDisplayName } from "./appearanceUtils";

const BUILT_IN_GROUP = "settings:THEME_BUILT_IN";
const CUSTOM_GROUP = "settings:THEME_CUSTOM_THEMES";
const BRANDING_GROUP = "settings:APPEARANCE_BRANDING_DATA_THEMES";

const DATA_MODES = {
  FOLLOW: "follow",
  CUSTOM: "custom",
};

/**
 * Data Themes as grouped Select options: the built-in themes (with the
 * original Helical Insight Theme), custom ones, those of custom Branding
 * themes, then every HReports palette in the groups of the report palette picker.
 */
export function dataThemeOptions(themes, t) {
  const groups = new Map([BUILT_IN_GROUP, CUSTOM_GROUP, BRANDING_GROUP].map((key) => [key, { label: t(key), options: [] }]));
  themes.forEach((theme) => {
    const key = theme.reportPalette
      ? theme.paletteGroup
      : theme.brandingThemeId
      ? BRANDING_GROUP
      : theme.builtIn
      ? BUILT_IN_GROUP
      : CUSTOM_GROUP;
    if (!groups.has(key)) groups.set(key, { label: key, options: [] });
    const name = themeDisplayName(theme, t);
    groups.get(key).options.push({
      value: theme.id,
      name,
      label: (
        <span className="hi-theme-palette-option">
          <PaletteSwatches colors={previewPalette(theme)} max={6} />
          {name}
        </span>
      ),
    });
  });
  return [...groups.values()].filter((group) => group.options.length);
}

/**
 * Appearance > Data:
 *   1. Clear mode selection: Follow Branding vs. Custom Data Theme (reusing Branding's mode-tile pattern).
 *   2. Active Data Theme preview.
 *   3. Choose Data Theme dropdown (searchable, with palette swatches) and unified Data Theme editor.
 */
const DefaultThemePicker = () => {
  const { t } = useTranslation();
  const ctx = useThemeContext();
  const [editing, setEditing] = useState(null);
  const [livePreview, setLivePreview] = useState(false);
  if (!ctx) return null;

  const { scope, editable, resolved, brandingTheme, choose } = dataThemeChoice(ctx);
  const follows = resolved.followsBranding;
  const selected = resolved.theme;
  const mandatory = ctx.identity && !allowsUserOverride(ctx.config, ctx.identity.organizationId);
  const activeMode = follows ? DATA_MODES.FOLLOW : DATA_MODES.CUSTOM;

  const canCreate = editable && ctx.permissions.manageThemes;
  const canEdit = canCreate && ctx.permissions.editTheme(selected);

  const fail = (error) => message.error(t(errorMessageKey(error)));
  const closeEditor = () => {
    setLivePreview(false);
    setEditing(null);
    if (ctx.stopPreview) ctx.stopPreview();
  };

  const handleLivePreviewChange = (enabled) => {
    setLivePreview(enabled);
    if (enabled && editing && ctx.startPreview) ctx.startPreview({ chartTheme: editing });
    else if (ctx.stopPreview) ctx.stopPreview();
  };

  const handleDraftChange = (next) => {
    setEditing(next);
    if (livePreview && ctx.startPreview) ctx.startPreview({ chartTheme: next });
  };

  const save = (themeId) => {
    closeEditor();
    return choose(themeId)
      .then(() => message.success(t("settings:THEME_DEFAULT_SAVED")))
      .catch(fail);
  };

  const handleModeSelect = (modeKey) => {
    if (modeKey === DATA_MODES.FOLLOW) {
      if (!follows) save(FOLLOW_BRANDING);
      return;
    }
    if (follows) {
      save(selected.id);
    }
  };

  const saveCustom = (apply) => {
    if (!editing) return Promise.resolve();
    const { isNew, ...theme } = editing;
    const toSave = { ...theme, name: String(theme.name || "").trim() };
    return ctx
      .saveTheme(THEME_TYPES.CHART, toSave)
      .then(() => (apply ? choose(toSave.id) : null))
      .then(() => {
        closeEditor();
        message.success(t("settings:THEME_SAVED"));
      })
      .catch(fail);
  };

  const remove = () =>
    ctx
      .deleteTheme(THEME_TYPES.CHART, selected.id)
      .then(() => {
        closeEditor();
        message.success(t("settings:THEME_DELETED"));
      })
      .catch(fail);

  const themes = getAvailableThemes(
    ctx.config,
    THEME_TYPES.CHART,
    scope ? scope.organizationId : ctx.identity?.organizationId,
    scope ? null : ctx.identity?.userId
  );

  return (
    <div className="hi-data-theme" data-testid={`hi-default-theme-${THEME_TYPES.CHART}`}>
      {!editable && <Alert type="info" showIcon message={t(mandatory ? "settings:APPEARANCE_THEME_MANDATORY" : "settings:THEME_NOT_PERMITTED")} />}

      <div className="hi-theme-modes" data-testid="hi-data-theme-modes">
        <button
          type="button"
          className={`hi-default-theme-row hi-theme-mode${activeMode === DATA_MODES.FOLLOW ? " hi-default-theme-tile-active" : ""}`}
          onClick={() => handleModeSelect(DATA_MODES.FOLLOW)}
          disabled={!editable}
          aria-pressed={activeMode === DATA_MODES.FOLLOW}
          data-testid="hi-follow-branding"
        >
          <span className="hi-default-theme-tile-name">
            {labelWithInfo(t("settings:APPEARANCE_FOLLOW_BRANDING"), t("settings:APPEARANCE_FOLLOW_BRANDING_HINT"))}
          </span>
        </button>
        <button
          type="button"
          className={`hi-default-theme-row hi-theme-mode${activeMode === DATA_MODES.CUSTOM ? " hi-default-theme-tile-active" : ""}`}
          onClick={() => handleModeSelect(DATA_MODES.CUSTOM)}
          disabled={!editable}
          aria-pressed={activeMode === DATA_MODES.CUSTOM}
          data-testid="hi-data-mode-custom"
        >
          <span className="hi-default-theme-tile-name">
            {labelWithInfo("Custom Data Theme", t("settings:APPEARANCE_CHOOSE_DATA_HINT"))}
          </span>
        </button>
      </div>

      {/* The editor has its own preview. */}
      {!editing && (
        <div className="hi-data-theme-current">
          <div className="hi-data-theme-current-info">
            <Typography.Text type="secondary" data-testid="hi-data-theme-origin">
              {t(follows ? "settings:APPEARANCE_DATA_INHERITED" : "settings:APPEARANCE_DATA_MANUAL")}
            </Typography.Text>
            <div className="hi-data-theme-name" data-testid="hi-data-theme-name">
              {follows ? brandingThemeName(brandingTheme, t) : themeDisplayName(selected, t)}
            </div>
            <PaletteSwatches colors={previewPalette(selected)} max={Infinity} className="hi-data-theme-palette" />
            {follows && editable && (
              <div className="hi-data-theme-follow-cta">
                <Tooltip title="Switch to Custom Data Theme to choose or create a chart color palette independently of Branding">
                  <Button
                    size="small"
                    onClick={() => handleModeSelect(DATA_MODES.CUSTOM)}
                    data-testid="hi-data-switch-custom-btn"
                  >
                    Customize Data Theme independently
                  </Button>
                </Tooltip>
              </div>
            )}
          </div>
          <ChartThemePreview chartTheme={selected} systemTheme={ctx.appliedSystemTheme} />
        </div>
      )}

      {!follows && (
        <div className="hi-data-theme-choose" data-testid="hi-data-theme-choose">
          <Typography.Title level={5} id="hi-data-theme-choose-title">
            {labelWithInfo(t("settings:APPEARANCE_CHOOSE_DATA"), t("settings:APPEARANCE_CHOOSE_DATA_HINT"))}
          </Typography.Title>
          <div className="hi-data-theme-actions">
            <Select
              showSearch
              optionFilterProp="name"
              value={selected.id}
              disabled={!editable}
              options={dataThemeOptions(themes, t)}
              onChange={save}
              className="hi-data-theme-select"
              aria-labelledby="hi-data-theme-choose-title"
              data-testid="hi-data-theme-select"
            />
            {canEdit && (
              <>
                <Tooltip title={`Edit Data Theme: ${selected.name}`}>
                  <Button
                    icon={<EditOutlined />}
                    aria-label={`Edit Data Theme: ${selected.name}`}
                    onClick={() => setEditing({ ...selected, isNew: false })}
                    data-testid="hi-data-theme-edit"
                  />
                </Tooltip>
                <Popconfirm title={t("settings:THEME_DELETE_CONFIRM")} onConfirm={remove}>
                  <Tooltip title={`${t("settings:THEME_DELETE")}: ${selected.name}`}>
                    <Button
                      danger
                      icon={<DeleteOutlined />}
                      aria-label={`${t("settings:THEME_DELETE")}: ${selected.name}`}
                      data-testid="hi-data-theme-delete"
                    />
                  </Tooltip>
                </Popconfirm>
              </>
            )}
            {canCreate && !editing && (
              <Tooltip title="Create a new custom Data Theme with your own palette and chart colors">
                <Button
                  icon={<PlusOutlined />}
                  onClick={() => setEditing({ ...duplicateTheme(DEFAULT_CHART_THEME, " "), name: "", isNew: true })}
                  data-testid="hi-data-theme-create"
                >
                  Create Data Theme
                </Button>
              </Tooltip>
            )}
          </div>
          {editing && (
            <div className="hi-data-inline-editor">
              <Typography.Title level={5} style={{ marginTop: 12 }}>
                {editing.isNew ? "Create Data Theme" : `Edit Data Theme: ${editing.name}`}
              </Typography.Title>
              <ChartThemeEditor
                draft={editing}
                onChange={handleDraftChange}
                onSave={saveCustom}
                onCancel={closeEditor}
                livePreview={livePreview}
                onLivePreviewChange={handleLivePreviewChange}
                systemTheme={brandingTheme}
                saveDefaultLabel={editing.id !== selected.id ? t("settings:APPEARANCE_SAVE_APPLY") : undefined}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
};

/**
 * Application-wide option: the Data Theme palette replaces the palettes saved
 * in reports and dashboards. Super administrators only.
 */
export const ReportPaletteOverride = () => {
  const { t } = useTranslation();
  const ctx = useThemeContext();
  if (!ctx) return null;
  return (
    <div className="hi-default-theme-override">
      <Switch
        checked={ctx.config.globalDefaults?.overrideReportPalettes === true}
        disabled={!ctx.permissions.manageGlobal || !ctx.setReportPaletteOverride}
        onChange={(enabled) =>
          ctx
            .setReportPaletteOverride(enabled)
            .then(() => message.success(t("settings:THEME_OVERRIDE_SAVED")))
            .catch((error) => message.error(t(errorMessageKey(error))))
        }
        data-testid="hi-default-theme-override-reports"
      />
      <Typography.Text strong>
        {labelWithInfo(t("settings:THEME_OVERRIDE_REPORT_PALETTES"), t("settings:THEME_OVERRIDE_REPORT_PALETTES_HINT"))}
      </Typography.Text>
    </div>
  );
};

export default DefaultThemePicker;
