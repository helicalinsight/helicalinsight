import React, { useEffect, useMemo, useRef, useState } from "react";
import { Alert, Button, Col, Collapse, Input, InputNumber, Popover, Radio, Row, Select, Space, Switch, Tooltip, Typography } from "antd";
import { CloseOutlined, PlusOutlined, UndoOutlined } from "@ant-design/icons";
import { SketchPicker } from "react-color";
import { useTranslation } from "react-i18next";
import ColorField from "./ColorField";
import { labelWithInfo } from "../../../common/ui-generator";
import { ChartThemePreview, PaletteSwatches, previewPalette, resolveChartTokenColors } from "./ThemePreviewPanel";
import { defaultColorPaletteSchemes } from "../../../hi-reports/hi-viz-area/ant-charts/constants";
import { getColorSelectOptions } from "../../../hi-reports/hi-editing-area/utils/property-utils";
import colorRoles from "../../../../theme/colorRoles";
import { harmonizePalette, nextHarmoniousColor, replaceColor } from "./dataPalette";
import {
  CHART_COLOR_TOKENS,
  MAX_GRADIENT_STEPS,
  MAX_PALETTE_COLORS,
  MIN_GRADIENT_STEPS,
  chartTokenLabelKey,
  validateChartTheme,
} from "../../../../theme/chartThemes";

const { Panel } = Collapse;
const { parseColor, toHex } = colorRoles;

const FULL_HEX = /^#[0-9a-f]{6}$/i;

const seriesRoleLabel = (index, t) => {
  if (index === 0) return t("settings:APPEARANCE_PRIMARY_COLOR").replace(/\s*color$/i, "");
  if (index === 1) return t("settings:APPEARANCE_SECONDARY_COLOR").replace(/\s*color$/i, "");
  if (index === 2) return t("settings:APPEARANCE_TERTIARY_COLOR").replace(/\s*color$/i, "");
  return t("settings:THEME_CHART_PREVIEW_SERIES", { index: index + 1 });
};

const SwatchPopoverContent = ({ color, index, roleLabel, onColorChange }) => {
  const normalizedHex = (toHex(color) || color || "#1890ff").toUpperCase();
  const [typedHex, setTypedHex] = useState(normalizedHex);

  useEffect(() => {
    setTypedHex((current) =>
      toHex(current) === toHex(normalizedHex) ? current : normalizedHex
    );
  }, [normalizedHex]);

  const handleInputChange = (event) => {
    const next = event.target.value;
    setTypedHex(next);
    const trimmed = next.trim();
    if (FULL_HEX.test(trimmed)) onColorChange(index, trimmed);
  };

  const handleInputFinish = () => {
    const css = toHex(typedHex.trim());
    if (css) {
      setTypedHex(css.toUpperCase());
      if (css !== toHex(color)) onColorChange(index, css);
    } else {
      setTypedHex(normalizedHex);
    }
  };

  return (
    <div className="hi-chart-swatch-popover-body">
      <div className="hi-chart-swatch-popover-head">
        <Typography.Text strong>{roleLabel}</Typography.Text>
        <Input
          size="small"
          value={typedHex}
          onChange={handleInputChange}
          onBlur={handleInputFinish}
          onPressEnter={handleInputFinish}
          className="hi-theme-color-input hi-chart-swatch-popover-hex"
          aria-label={`${roleLabel} HEX`}
          data-testid={`hi-chart-swatch-hex-${index}`}
          spellCheck={false}
        />
      </div>
      <SketchPicker
        color={parseColor(color) || { r: 24, g: 144, b: 255, a: 1 }}
        disableAlpha
        onChange={(picked) => {
          const { r, g, b } = picked.rgb || {};
          const css = toHex({ r, g, b, a: 1 });
          if (css) onColorChange(index, css);
        }}
      />
    </div>
  );
};

/**
 * Chart Theme editor: palette (default / unified Branding palette + custom
 * interactive swatches / gradient) and chart colors (background, plot area,
 * grid, axes, labels, legend, tooltip). It has no System Theme settings.
 */
const ChartThemeEditor = ({
  draft,
  onChange,
  onSave,
  onCancel,
  livePreview,
  onLivePreviewChange,
  systemTheme,
  saveDefaultLabel,
}) => {
  const { t } = useTranslation();
  const [errors, setErrors] = useState([]);
  const [activeSeriesIndex, setActiveSeriesIndex] = useState(null);
  const manualIndicesRef = useRef(new Set());
  const paletteOptions = useMemo(() => getColorSelectOptions({ data: defaultColorPaletteSchemes }), []);
  const isDark = systemTheme?.base === "dark";

  useEffect(() => {
    setErrors([]);
    setActiveSeriesIndex(null);
    manualIndicesRef.current = new Set();
  }, [draft?.id]);

  const palette = draft.palette || {};
  const setPalette = (patch) => onChange({ ...draft, palette: { ...palette, ...patch } });
  const setColor = (token, value) => {
    const colors = { ...(draft.colors || {}) };
    if (value) colors[token] = value;
    else delete colors[token];
    onChange({ ...draft, colors });
  };
  const resetAllChartColors = (event) => {
    if (event) event.stopPropagation();
    onChange({ ...draft, colors: {} });
  };

  const hasCustomChartColors = Object.keys(draft.colors || {}).length > 0;
  const resolvedChartColors = useMemo(() => resolveChartTokenColors(draft, systemTheme), [draft, systemTheme]);

  // Unified palette mode: "named" and "custom" share one smooth experience
  // (pick a Branding palette as a starting point, then customize any swatch directly).
  const sourceMode =
    palette.source === "named" || palette.source === "custom" ? "custom" : palette.source || "default";
  const displayedPalette = previewPalette(draft);
  const editableColors = useMemo(() => {
    if (palette.source === "custom" && Array.isArray(palette.colors) && palette.colors.length) {
      return palette.colors;
    }
    return displayedPalette.slice(0, MAX_PALETTE_COLORS);
  }, [palette.source, palette.colors, displayedPalette]);
  const gradient = palette.gradient || {};

  const changeSource = (nextMode) => {
    setActiveSeriesIndex(null);
    if (nextMode === "custom") {
      manualIndicesRef.current = new Set();
      if (palette.source === "named" || palette.source === "custom") return;
      setPalette({ source: "custom", name: null, colors: displayedPalette.slice(0, 6) });
      return;
    }
    setPalette({ source: nextMode });
  };

  const handleSelectNamedPalette = (paletteName) => {
    manualIndicesRef.current = new Set();
    setActiveSeriesIndex(null);
    setPalette({ source: "named", name: paletteName });
  };

  const handleClearNamedPalette = () => {
    manualIndicesRef.current = new Set();
    setPalette({ source: "custom", name: null, colors: editableColors });
  };

  const handleSeriesColorChange = (index, nextColor) => {
    const hex = toHex(nextColor);
    if (!hex) return;
    if (index === 0) {
      const nextColors = harmonizePalette(editableColors, hex, {
        dark: isDark,
        manualIndices: manualIndicesRef.current,
      });
      setPalette({ source: "custom", name: null, colors: nextColors });
      return;
    }
    manualIndicesRef.current.add(index);
    setPalette({ source: "custom", name: null, colors: replaceColor(editableColors, index, hex) });
  };

  const handleAddColor = () => {
    const nextColor = nextHarmoniousColor(editableColors, isDark);
    const nextColors = [...editableColors, nextColor];
    setPalette({ source: "custom", name: null, colors: nextColors });
    setActiveSeriesIndex(nextColors.length - 1);
  };

  const handleRemoveColor = (index, event) => {
    if (event) event.stopPropagation();
    if (editableColors.length <= 1) return;
    const nextManual = new Set();
    manualIndicesRef.current.forEach((i) => {
      if (i < index) nextManual.add(i);
      else if (i > index) nextManual.add(i - 1);
    });
    manualIndicesRef.current = nextManual;
    setActiveSeriesIndex((current) => (current === index ? null : current > index ? current - 1 : current));
    setPalette({ source: "custom", name: null, colors: editableColors.filter((_, i) => i !== index) });
  };

  const handlePreviewSeriesClick = (seriesIndex) => {
    if (sourceMode === "default") {
      manualIndicesRef.current = new Set();
      setPalette({ source: "custom", name: null, colors: displayedPalette.slice(0, 6) });
      setActiveSeriesIndex(Math.min(seriesIndex, 5));
      return;
    }
    if (sourceMode === "custom") {
      setActiveSeriesIndex(seriesIndex % editableColors.length);
    }
  };

  const handleSave = (setDefault) => {
    const { errors: problems } = validateChartTheme(draft);
    setErrors(problems);
    if (problems.length) return;
    onSave(setDefault);
  };

  const renderSwatchPopover = (color, index, roleLabel) => (
    <SwatchPopoverContent
      color={color}
      index={index}
      roleLabel={roleLabel}
      onColorChange={handleSeriesColorChange}
    />
  );

  return (
    <div className="hi-theme-editor" data-testid="hi-chart-theme-editor">
      <Row gutter={[16, 16]} align="top">
        <Col xs={24} xl={14}>
          <Space direction="vertical" size="middle" className="hi-theme-editor-form">
            <div>
              <label className="hi-theme-field-label" htmlFor="hi-chart-theme-name">
                {labelWithInfo(t("settings:THEME_NAME"), t("settings:APPEARANCE_NAME_HINT"))}
              </label>
              <Input
                id="hi-chart-theme-name"
                value={draft.name}
                maxLength={60}
                placeholder={t("settings:APPEARANCE_NAME_PLACEHOLDER")}
                status={errors.length && !String(draft.name || "").trim() ? "error" : undefined}
                onChange={(e) => onChange({ ...draft, name: e.target.value })}
                data-testid="hi-chart-theme-name-input"
              />
            </div>

            {errors.length > 0 && (
              <Alert type="error" showIcon message={t("settings:THEME_INVALID")} description={errors.join(" ")} />
            )}

            <Collapse defaultActiveKey={["palette"]} className="hi-theme-groups">
              <Panel header={labelWithInfo(t("settings:THEME_PALETTE"), t("settings:THEME_CHART_PALETTE_HINT"))} key="palette">
                <Radio.Group
                  value={sourceMode}
                  onChange={(e) => changeSource(e.target.value)}
                  optionType="button"
                  size="small"
                  className="hi-theme-palette-source"
                  data-testid="hi-chart-palette-source"
                >
                  <Radio.Button value="default">{t("settings:THEME_PALETTE_DEFAULT")}</Radio.Button>
                  <Radio.Button value="custom">{t("settings:THEME_PALETTE_CUSTOM")}</Radio.Button>
                  <Radio.Button value="gradient">{t("settings:THEME_PALETTE_SOURCE_GRADIENT")}</Radio.Button>
                </Radio.Group>

                {sourceMode === "default" && (
                  <div className="hi-theme-palette-preview">
                    <PaletteSwatches colors={displayedPalette} max={MAX_PALETTE_COLORS} className="hi-theme-palette-swatches-large" />
                  </div>
                )}

                {sourceMode === "custom" && (
                  <div className="hi-chart-palette-unified">
                    <Select
                      showSearch
                      allowClear
                      size="small"
                      className="hi-width-100 hi-input-number hi-theme-palette-select"
                      value={palette.source === "named" ? palette.name || undefined : undefined}
                      placeholder={t("settings:APPEARANCE_PALETTE_PLACEHOLDER")}
                      options={paletteOptions}
                      onSelect={handleSelectNamedPalette}
                      onClear={handleClearNamedPalette}
                      aria-label={t("reportTranslation:PROP_COLOR_PALETTE")}
                      data-testid="hi-chart-palette-select"
                    />

                    <div className="hi-chart-swatch-strip" data-testid="hi-chart-swatch-strip">
                      {editableColors.map((color, index) => {
                        const roleLabel = seriesRoleLabel(index, t);
                        const hex = (toHex(color) || color || "").toUpperCase();
                        const isOpen = activeSeriesIndex === index;
                        return (
                          <div
                            key={index}
                            className={`hi-chart-swatch-chip${isOpen ? " hi-chart-swatch-chip-active" : ""}`}
                            data-testid={`hi-chart-swatch-chip-${index}`}
                          >
                            <Popover
                              content={renderSwatchPopover(color, index, roleLabel)}
                              trigger="click"
                              placement="bottomLeft"
                              visible={isOpen}
                              onVisibleChange={(visible) => setActiveSeriesIndex(visible ? index : null)}
                              overlayClassName="hi-theme-color-popover"
                            >
                              <Tooltip
                                title={isOpen ? "" : `Click to change ${roleLabel} (${hex})`}
                                visible={isOpen ? false : undefined}
                              >
                                <button
                                  type="button"
                                  className="hi-chart-swatch-chip-trigger"
                                  aria-label={`${roleLabel}: ${hex}`}
                                  data-testid={`hi-chart-swatch-btn-${index}`}
                                >
                                  <span className="hi-chart-swatch-dot" style={{ background: color }} />
                                  <span className="hi-chart-swatch-meta">
                                    <span className="hi-chart-swatch-role">{roleLabel}</span>
                                    <span className="hi-chart-swatch-hex">{hex}</span>
                                  </span>
                                </button>
                              </Tooltip>
                            </Popover>
                            {editableColors.length > 1 && (
                              <Tooltip title={t("settings:THEME_REMOVE_COLOR")}>
                                <button
                                  type="button"
                                  className="hi-chart-swatch-remove"
                                  aria-label={`${t("settings:THEME_REMOVE_COLOR")} ${roleLabel}`}
                                  onClick={(event) => handleRemoveColor(index, event)}
                                  data-testid={`hi-chart-remove-color-${index}`}
                                >
                                  <CloseOutlined />
                                </button>
                              </Tooltip>
                            )}
                          </div>
                        );
                      })}
                      {editableColors.length < MAX_PALETTE_COLORS && (
                        <Tooltip title="Add a new harmonious series color">
                          <Button
                            size="small"
                            type="dashed"
                            icon={<PlusOutlined />}
                            onClick={handleAddColor}
                            className="hi-chart-add-color-chip"
                            data-testid="hi-chart-add-color"
                          >
                            {t("settings:THEME_ADD_COLOR")}
                          </Button>
                        </Tooltip>
                      )}
                    </div>
                  </div>
                )}

                {sourceMode === "gradient" && (
                  <>
                    <div className="hi-theme-color-grid">
                      <ColorField
                        id="hi-chart-gradient-from"
                        label={t("settings:THEME_GRADIENT_FROM")}
                        value={gradient.from}
                        onChange={(value) => value && setPalette({ gradient: { ...gradient, from: value } })}
                      />
                      <ColorField
                        id="hi-chart-gradient-to"
                        label={t("settings:THEME_GRADIENT_TO")}
                        value={gradient.to}
                        onChange={(value) => value && setPalette({ gradient: { ...gradient, to: value } })}
                      />
                      <div>
                        <label className="hi-theme-field-label" htmlFor="hi-chart-gradient-steps">
                          {t("settings:THEME_GRADIENT_STEPS")}
                        </label>
                        <InputNumber
                          id="hi-chart-gradient-steps"
                          min={MIN_GRADIENT_STEPS}
                          max={MAX_GRADIENT_STEPS}
                          value={gradient.steps}
                          onChange={(steps) => setPalette({ gradient: { ...gradient, steps } })}
                        />
                      </div>
                    </div>
                    <div className="hi-theme-palette-preview">
                      <PaletteSwatches colors={displayedPalette} max={MAX_PALETTE_COLORS} className="hi-theme-palette-swatches-large" />
                    </div>
                  </>
                )}
              </Panel>

              <Panel
                header={labelWithInfo(t("settings:THEME_CHART_COLORS"), t("settings:THEME_CHART_COLORS_HINT"))}
                key="colors"
                extra={
                  hasCustomChartColors ? (
                    <Tooltip title="Reset all chart colors back to Automatic">
                      <Button
                        size="small"
                        type="link"
                        icon={<UndoOutlined />}
                        onClick={resetAllChartColors}
                        className="hi-chart-reset-all-btn"
                        data-testid="hi-chart-reset-all-colors"
                      >
                        {t("settings:THEME_RESET_DEFAULT")}
                      </Button>
                    </Tooltip>
                  ) : null
                }
              >
                <div className="hi-theme-color-grid">
                  {CHART_COLOR_TOKENS.map((token) => (
                    <ColorField
                      key={token}
                      id={`hi-chart-${token}`}
                      label={t(chartTokenLabelKey(token))}
                      value={draft.colors?.[token] || null}
                      resolvedValue={resolvedChartColors[token]}
                      allowEmpty
                      emptyLabel={t("settings:THEME_AUTOMATIC")}
                      clearLabel={t("settings:THEME_CLEAR_COLOR")}
                      onChange={(value) => setColor(token, value)}
                    />
                  ))}
                </div>
              </Panel>
            </Collapse>
          </Space>
        </Col>
        <Col xs={24} xl={10}>
          <div className="hi-theme-editor-side">
            <div className="hi-theme-preview-header-row">
              <Typography.Title level={5} style={{ margin: 0 }}>
                {labelWithInfo(t("settings:THEME_PREVIEW"), t("settings:APPEARANCE_DATA_PREVIEW_HINT"))}
              </Typography.Title>
              {typeof onLivePreviewChange === "function" && (
                <Space size={6} className="hi-theme-live-preview-inline">
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                    {labelWithInfo(t("settings:THEME_LIVE_PREVIEW"), t("settings:THEME_CHART_LIVE_PREVIEW_HINT"))}
                  </Typography.Text>
                  <Switch
                    size="small"
                    checked={livePreview}
                    onChange={onLivePreviewChange}
                    data-testid="hi-chart-theme-live-preview"
                  />
                </Space>
              )}
            </div>
            <ChartThemePreview
              chartTheme={draft}
              systemTheme={systemTheme}
              onSeriesClick={sourceMode !== "gradient" ? handlePreviewSeriesClick : null}
              activeSeriesIndex={activeSeriesIndex}
            />
            <Space wrap className="hi-theme-editor-actions">
              {saveDefaultLabel && (
                <Button type="primary" onClick={() => handleSave(true)} data-testid="hi-chart-theme-save-default">
                  {saveDefaultLabel}
                </Button>
              )}
              <Button type={saveDefaultLabel ? "default" : "primary"} onClick={() => handleSave(false)} data-testid="hi-chart-theme-save">
                {t("settings:THEME_SAVE")}
              </Button>
              <Button onClick={onCancel} data-testid="hi-chart-theme-cancel">
                {t("settings:THEME_CANCEL")}
              </Button>
            </Space>
          </div>
        </Col>
      </Row>
    </div>
  );
};

export default ChartThemeEditor;
