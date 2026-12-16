import React, { useMemo, useState } from "react";
import { Button, Input, Radio, Select, Space, Tooltip, Typography } from "antd";
import { useTranslation } from "react-i18next";
import ColorField from "./ColorField";
import ThemePreviewPanel from "./ThemePreviewPanel";
import { labelWithInfo } from "../../../common/ui-generator";
import {
  BRAND_COLOR_TOKENS,
  brandColorsOf,
  dataThemeOf,
  paletteBrandColors,
  themeForMode,
  withBrandColors,
  withPalette,
  withSurface,
} from "../../../../theme/branding";
import { defaultColorPaletteSchemes } from "../../../hi-reports/hi-viz-area/ant-charts/constants";
import { getColorSelectOptions } from "../../../hi-reports/hi-editing-area/utils/property-utils";

const COLOR_LABELS = {
  primary: ["settings:APPEARANCE_PRIMARY_COLOR", "settings:APPEARANCE_PRIMARY_HINT"],
  secondary: ["settings:APPEARANCE_SECONDARY_COLOR", "settings:APPEARANCE_SECONDARY_HINT"],
  tertiary: ["settings:APPEARANCE_TERTIARY_COLOR", "settings:APPEARANCE_TERTIARY_HINT"],
  surface: ["settings:APPEARANCE_SURFACE_COLOR", "settings:APPEARANCE_SURFACE_HINT"],
};

/**
 * Create / edit a custom Branding Theme: name, an HReports palette as the
 * starting point, the three brand colors, the surface color, and a live
 * preview of both automatically generated Light and Dark variations.
 * Users no longer select a fixed Light/Dark mode when creating a theme.
 */
const CustomThemeEditor = ({ theme, active, onSave, onCancel }) => {
  const { t } = useTranslation();
  const [draft, setDraft] = useState(theme);
  const [previewMode, setPreviewMode] = useState(theme?.base === "dark" ? "dark" : "light");
  const brandColors = brandColorsOf(draft);
  const name = draft.name.trim();

  const brandingPaletteOptions = useMemo(() => {
    const schemes = Object.fromEntries(
      Object.entries(defaultColorPaletteSchemes).map(([group, palettes]) => [
        group,
        Object.fromEntries(
          Object.keys(palettes).map((paletteName) => {
            const picked = paletteBrandColors(paletteName, draft.base);
            return [
              paletteName,
              picked ? BRAND_COLOR_TOKENS.map((token) => picked[token]) : palettes[paletteName].slice(0, 3),
            ];
          })
        ),
      ])
    );
    return getColorSelectOptions({ data: schemes });
  }, [draft.base]);

  const previewTheme = useMemo(() => themeForMode(draft, previewMode), [draft, previewMode]);

  const colorField = (token, value, onChange) => (
    <ColorField
      key={token}
      id={`hi-custom-theme-${token}`}
      label={t(COLOR_LABELS[token][0])}
      description={t(COLOR_LABELS[token][1])}
      value={value}
      onChange={onChange}
      opaque
    />
  );
  const save = (apply) => onSave({ ...draft, name }, apply);

  return (
    <div className="hi-custom-theme-editor" data-testid="hi-custom-theme-editor">
      <div className="hi-custom-theme-form">
        <div className="hi-custom-theme-group">
          <label className="hi-custom-theme-label" htmlFor="hi-custom-theme-name">
            {labelWithInfo(t("settings:THEME_NAME"), t("settings:APPEARANCE_NAME_HINT"))}
          </label>
          <Input
            id="hi-custom-theme-name"
            value={draft.name}
            maxLength={60}
            placeholder={t("settings:APPEARANCE_NAME_PLACEHOLDER")}
            onChange={(event) => setDraft({ ...draft, name: event.target.value })}
          />
        </div>

        <div className="hi-custom-theme-group">
          <Typography.Text strong>
            {labelWithInfo(t("reportTranslation:PROP_COLOR_PALETTE"), t("settings:APPEARANCE_PALETTE_HINT"))}
          </Typography.Text>
          <Select
            showSearch
            allowClear
            size="small"
            className="hi-width-100 hi-input-number"
            value={draft.paletteId || undefined}
            placeholder={t("settings:APPEARANCE_PALETTE_PLACEHOLDER")}
            options={brandingPaletteOptions}
            // onSelect, so that picking the same palette again restores its colors.
            onSelect={(paletteId) => setDraft(withPalette(draft, paletteId))}
            onClear={() => setDraft({ ...draft, paletteId: null })}
            aria-label={t("reportTranslation:PROP_COLOR_PALETTE")}
            data-testid="hi-custom-theme-palette"
          />
        </div>

        <div className="hi-custom-theme-group">
          <Typography.Text strong>{t("settings:APPEARANCE_CUSTOM_COLORS")}</Typography.Text>
          {BRAND_COLOR_TOKENS.map((token) =>
            colorField(token, brandColors[token], (color) => setDraft(withBrandColors(draft, { ...brandColors, [token]: color })))
          )}
          {colorField("surface", draft.colors.surfaceBg, (color) => setDraft(withSurface(draft, color)))}
        </div>

        <Space wrap>
          {!active && (
            <Tooltip title={t("settings:APPEARANCE_SAVE_APPLY_HINT")}>
              <Button type="primary" disabled={!name} onClick={() => save(true)} data-testid="hi-custom-theme-save-apply">
                {t("settings:APPEARANCE_SAVE_APPLY")}
              </Button>
            </Tooltip>
          )}
          <Tooltip title={t(active ? "settings:APPEARANCE_SAVE_ACTIVE_HINT" : "settings:APPEARANCE_SAVE_HINT")}>
            <Button type={active ? "primary" : "default"} disabled={!name} onClick={() => save(false)} data-testid="hi-custom-theme-save">
              {t("settings:THEME_SAVE")}
            </Button>
          </Tooltip>
          <Button onClick={onCancel} data-testid="hi-custom-theme-cancel">
            {t("settings:THEME_CANCEL")}
          </Button>
        </Space>
      </div>

      <div className="hi-custom-theme-preview">
        <div className="hi-theme-preview-header-row">
          <Typography.Text strong>{labelWithInfo(t("settings:THEME_PREVIEW"), t("settings:APPEARANCE_PREVIEW_HINT"))}</Typography.Text>
          <Radio.Group
            size="small"
            optionType="button"
            value={previewMode}
            onChange={(event) => setPreviewMode(event.target.value)}
            data-testid="hi-custom-theme-preview-mode"
          >
            <Radio.Button value="light">{t("settings:THEME_LIGHT")}</Radio.Button>
            <Radio.Button value="dark">{t("settings:THEME_DARK")}</Radio.Button>
          </Radio.Group>
        </div>
        <ThemePreviewPanel theme={previewTheme} chartTheme={dataThemeOf(previewTheme)} />
      </div>
    </div>
  );
};

export default CustomThemeEditor;
