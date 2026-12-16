import React, { useMemo } from 'react';
import { PaletteSwatches } from './PaletteSwatches';
import { useTranslation } from 'react-i18next';
import { buildCssVariables } from '../../../../theme/themeTokens';
import { requiresThemeVariables } from '../../../../theme/presets';
import {
  DEFAULT_CHART_THEME,
  LIGHT_CHART_CSS_FALLBACKS,
  buildChartVariables,
  resolveChartPalette,
} from '../../../../theme/chartThemes';
import { antdChartCategoryColors } from '../../../hi-reports/hi-viz-area/ant-charts/ant-utils';
export { PaletteSwatches };

const previewChartVars = (chartTheme, systemTheme) => {
  const systemVars = requiresThemeVariables(systemTheme)
    ? buildCssVariables(systemTheme)
    : null;
  return {
    ...LIGHT_CHART_CSS_FALLBACKS,
    ...buildChartVariables(chartTheme || DEFAULT_CHART_THEME, systemVars),
  };
};

/**
 * Resolves the effective color for each chart chrome token (background,
 * plotBackground, gridLine, axisLine, axisLabel, legendText, tooltipBg,
 * tooltipText) based on the active System Theme and Chart Theme.
 */
export const resolveChartTokenColors = (chartTheme, systemTheme = null) => {
  const vars = previewChartVars(chartTheme, systemTheme);
  return {
    background: vars['--hi-chart-background'],
    plotBackground: vars['--hi-chart-plot-bg'],
    gridLine: vars['--hi-chart-grid'],
    axisLine: vars['--hi-chart-axis'],
    axisLabel: vars['--hi-chart-text'],
    legendText: vars['--hi-chart-legend-text'],
    tooltipBg: vars['--hi-chart-tooltip-bg'],
    tooltipText: vars['--hi-chart-tooltip-text'],
  };
};

export const previewPalette = (chartTheme) =>
  resolveChartPalette(chartTheme) || antdChartCategoryColors;

/**
 * Chart-only preview: bars, a line, grid, axes, labels, legend and tooltip
 * drawn with the Chart Theme's variables (scoped to this element).
 * When `onSeriesClick` is provided, clicking a bar or legend item selects that
 * series index for direct color editing.
 */
export const ChartThemePreview = ({
  chartTheme,
  systemTheme = null,
  onSeriesClick = null,
  activeSeriesIndex = null,
}) => {
  const { t } = useTranslation();
  const vars = useMemo(
    () => previewChartVars(chartTheme, systemTheme),
    [chartTheme, systemTheme],
  );
  const palette = previewPalette(chartTheme);
  const bars = [62, 88, 45, 74, 96, 58];
  const line = [40, 55, 35, 70, 60, 82];
  const width = 260;
  const height = 140;
  const left = 30;
  const bottom = 20;
  const plotW = width - left - 8;
  const plotH = height - bottom - 8;
  const step = plotW / bars.length;
  const y = (v) => 8 + plotH - (v / 100) * plotH;
  const interactive = typeof onSeriesClick === 'function';

  return (
    <div
      className="hi-chart-theme-preview"
      style={vars}
      data-testid="hi-chart-theme-preview"
    >
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={t('settings:THEME_PREVIEW')}
      >
        <rect
          x="0"
          y="0"
          width={width}
          height={height}
          fill="var(--hi-chart-background)"
        />
        <rect
          x={left}
          y="8"
          width={plotW}
          height={plotH}
          fill="var(--hi-chart-plot-bg)"
        />
        {[0, 25, 50, 75, 100].map((v) => (
          <g key={v}>
            <line
              x1={left}
              x2={left + plotW}
              y1={y(v)}
              y2={y(v)}
              stroke="var(--hi-chart-grid)"
              strokeWidth="1"
            />
            <text
              x={left - 4}
              y={y(v) + 3}
              textAnchor="end"
              fontSize="8"
              fill="var(--hi-chart-text)"
            >
              {v}
            </text>
          </g>
        ))}
        {bars.map((v, i) => {
          const seriesIndex = i % palette.length;
          const isActive = interactive && activeSeriesIndex === seriesIndex;
          return (
            <rect
              key={i}
              x={left + i * step + step * 0.2}
              y={y(v)}
              width={step * 0.6}
              height={8 + plotH - y(v)}
              fill={palette[seriesIndex]}
              className={
                interactive
                  ? `hi-chart-preview-bar${
                      isActive ? ' hi-chart-preview-bar-active' : ''
                    }`
                  : undefined
              }
              onClick={
                interactive ? () => onSeriesClick(seriesIndex) : undefined
              }
              data-testid={
                interactive ? `hi-chart-preview-bar-${i}` : undefined
              }
            >
              {interactive && (
                <title>
                  {t('settings:THEME_CHART_PREVIEW_SERIES', {
                    index: seriesIndex + 1,
                  })}{' '}
                  ({palette[seriesIndex]})
                </title>
              )}
            </rect>
          );
        })}
        <polyline
          fill="none"
          stroke={palette[(bars.length + 1) % palette.length] || palette[0]}
          strokeWidth="2"
          points={line
            .map((v, i) => `${left + i * step + step / 2},${y(v)}`)
            .join(' ')}
        />
        <line
          x1={left}
          x2={left + plotW}
          y1={8 + plotH}
          y2={8 + plotH}
          stroke="var(--hi-chart-axis)"
        />
        <line
          x1={left}
          x2={left}
          y1="8"
          y2={8 + plotH}
          stroke="var(--hi-chart-axis)"
        />
        {bars.map((_, i) => (
          <text
            key={i}
            x={left + i * step + step / 2}
            y={height - 6}
            textAnchor="middle"
            fontSize="8"
            fill="var(--hi-chart-text)"
          >
            {String.fromCharCode(65 + i)}
          </text>
        ))}
      </svg>
      <div className="hi-chart-theme-preview-footer">
        <span className="hi-chart-theme-preview-legend">
          {palette.slice(0, 3).map((color, i) => (
            <span
              key={i}
              className={
                interactive
                  ? `hi-chart-preview-legend-item${
                      activeSeriesIndex === i
                        ? ' hi-chart-preview-legend-item-active'
                        : ''
                    }`
                  : undefined
              }
              role={interactive ? 'button' : undefined}
              tabIndex={interactive ? 0 : undefined}
              onClick={interactive ? () => onSeriesClick(i) : undefined}
              onKeyDown={
                interactive
                  ? (e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSeriesClick(i);
                      }
                    }
                  : undefined
              }
              data-testid={
                interactive ? `hi-chart-preview-legend-${i}` : undefined
              }
            >
              <i style={{ background: color }} />
              {t('settings:THEME_CHART_PREVIEW_SERIES', { index: i + 1 })}
            </span>
          ))}
        </span>
        <span className="hi-chart-theme-preview-tooltip">
          {t('settings:THEME_CHART_PREVIEW_SERIES', { index: 2 })}: 88
        </span>
      </div>
    </div>
  );
};

/**
 * Miniature application rendered with the draft System Theme's variables
 * scoped to this element, so it previews the draft without changing the
 * live app. The sample chart uses `chartTheme` (default: Default).
 */
const ThemePreviewPanel = ({ theme, chartTheme = DEFAULT_CHART_THEME }) => {
  const { t } = useTranslation();
  const vars = useMemo(
    () => ({
      ...buildCssVariables(theme || {}),
      ...previewChartVars(chartTheme, theme),
    }),
    [theme, chartTheme],
  );
  const palette = previewPalette(chartTheme).slice(0, 6);
  const bars = [62, 88, 45, 74, 96, 58];

  return (
    <div
      className="hi-theme-preview"
      style={vars}
      data-testid="hi-theme-preview"
    >
      <div className="hi-theme-preview-header">
        <span className="hi-theme-preview-logo" />
        <span>{t('settings:THEME_PREVIEW_TITLE')}</span>
      </div>
      <div className="hi-theme-preview-body">
        <div className="hi-theme-preview-sidebar">
          <div className="hi-theme-preview-menu-item hi-theme-preview-menu-item-active">
            {t('settings:THEME_PREVIEW_MENU_ITEM')} 1
          </div>
          <div className="hi-theme-preview-menu-item">
            {t('settings:THEME_PREVIEW_MENU_ITEM')} 2
          </div>
          <div className="hi-theme-preview-menu-item">
            {t('settings:THEME_PREVIEW_MENU_ITEM')} 3
          </div>
        </div>
        <div className="hi-theme-preview-content">
          <div className="hi-theme-preview-card">
            <div className="hi-theme-preview-text">
              {t('settings:THEME_PREVIEW_TEXT')}
            </div>
            <div className="hi-theme-preview-secondary">
              {t('settings:THEME_PREVIEW_SECONDARY')}
            </div>
            <div className="hi-theme-preview-controls">
              <span className="hi-theme-preview-btn-primary">
                {t('settings:THEME_PREVIEW_BUTTON')}
              </span>
              <span className="hi-theme-preview-btn">
                {t('settings:THEME_PREVIEW_BUTTON')}
              </span>
              <span className="hi-theme-preview-input">
                {t('settings:THEME_PREVIEW_INPUT')}
              </span>
            </div>
          </div>
          <div className="hi-theme-preview-card hi-theme-preview-split">
            <table className="hi-theme-preview-table">
              <thead>
                <tr>
                  <th>{t('settings:THEME_PREVIEW_TABLE_HEADER')}</th>
                  <th>{t('settings:THEME_PREVIEW_TABLE_HEADER')}</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>{t('settings:THEME_PREVIEW_TABLE_CELL')}</td>
                  <td>120</td>
                </tr>
                <tr>
                  <td>{t('settings:THEME_PREVIEW_TABLE_CELL')}</td>
                  <td>87</td>
                </tr>
              </tbody>
            </table>
            <div className="hi-theme-preview-chart" aria-hidden="true">
              {bars.map((h, i) => (
                <span
                  key={i}
                  style={{
                    height: `${h}%`,
                    background: palette[i % palette.length],
                  }}
                />
              ))}
            </div>
          </div>
          <div className="hi-theme-preview-tooltip">
            {t('settings:THEME_PREVIEW')}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ThemePreviewPanel;
