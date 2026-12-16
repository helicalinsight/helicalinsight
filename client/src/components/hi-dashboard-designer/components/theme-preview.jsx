import { useTranslation } from "react-i18next";
import { resolveDashboardTheme } from "../utils/dashboard-template-catalog";
import { defaultColorPaletteSchemes } from "../../hi-reports/hi-viz-area/ant-charts/constants";
import { themeColor } from "../../../theme/themeStyle";
import "./theme-preview.scss";

/**
 * Small dashboard mock shown under the Theme dropdown.
 *
 * It reuses the resolved catalog theme so the preview matches the colors,
 * border radius, border/shadow and header that the dashboard will use.
 */

const toCss = (color, fallback) => {
  if (!color || typeof color !== "object") return fallback;
  const alpha = Number(color.a);
  return `rgba(${Number(color.r) || 0}, ${Number(color.g) || 0}, ${Number(color.b) || 0}, ${Number.isFinite(alpha) ? (alpha > 1 ? alpha / 100 : alpha) : 1})`;
};

const paletteFor = (theme) => {
  if (!theme) return [];
  const wanted = [theme.palette, theme.name].filter(Boolean).map((name) => String(name).toLowerCase());
  for (const group of Object.values(defaultColorPaletteSchemes)) {
    const match = Object.entries(group).find(([name]) =>
      wanted.includes(String(name).toLowerCase())
    );
    if (match) return match[1];
  }
  return [];
};

const ThemePreview = ({ themeRef = "" } = {}) => {
  const { t } = useTranslation();
  const theme = resolveDashboardTheme(themeRef);
  const palette = paletteFor(theme);
  const accent = palette[0] || theme?.chartColor || "#1890ff";
  const colors = (palette.length ? palette : [accent]).slice(0, 5);
  const border = theme?.border || {};
  const background = theme?.background || {};
  const shadow = theme?.shadow || {};
  const header = theme?.header || {};

  const headerBackground = toCss(header.backgroundColor, accent);
  const headerText = toCss(header.customColor, "#ffffff");
  const pageHeaderStyle = header.enable
    ? {
      background: headerBackground,
      color: headerText,
    }
    : { background: themeColor("bg", "#f5f5f5"), color: themeColor("fg", "#595959") };
  const tileStyle = {
    background: background.enable
      ? toCss(background.backgroundColor, "#ffffff")
      : themeColor("bg", "#ffffff"),
    border: border.enable
      ? `${Number(border.borderWidth) || 1}px ${border.borderStyle || "solid"} ${toCss(border.color, "#d9d9d9")}`
      : `1px solid ${themeColor("bd", "#e8e8e8")}`,
    borderRadius: border.enable ? Math.min(4, Math.max(0, Number(border.borderRadius) || 0)) : 0,
    boxShadow: shadow.enable
      ? `${Number(shadow.xOffset) || 0}px ${Number(shadow.yOffset) || 0}px ${Number(shadow.blur) || 0}px ${Number(shadow.spread) || 0}px ${toCss(shadow.color, "rgba(0,0,0,0.12)")}`
      : "none",
  };
  const tileHeaderStyle = header.enable
    ? { background: headerBackground, color: headerText }
    : {
      background: themeColor("bg", "#fafafa"),
      color: themeColor("fg", "#595959"),
      borderBottom: `1px solid ${themeColor("bd", "#f0f0f0")}`,
    };
  // The actual dashboard page gets the same border + background as the tiles.
  const canvasStyle = {
    background: background.enable
      ? toCss(background.backgroundColor, "#ffffff")
      : themeColor("bg", "#f5f5f5"),
    border: border.enable
      ? `${Number(border.borderWidth) || 1}px ${border.borderStyle || "solid"} ${toCss(border.color, "#d9d9d9")}`
      : "none",
    borderRadius: border.enable
      ? Math.min(4, Math.max(0, Number(border.borderRadius) || 0))
      : 0,
  };
  const barColors = colors.length ? colors : [accent];
  const lineOne = "0,28 16,20 32,24 48,12 64,16 80,6 96,10";
  const lineTwo = "0,34 16,30 32,32 48,24 64,26 80,18 96,20";
  const donutStops = colors
    .map((color, index) => {
      const start = Math.round((index / colors.length) * 100);
      const end = Math.round(((index + 1) / colors.length) * 100);
      return `${color} ${start}% ${end}%`;
    })
    .join(", ");

  return (
    <div className="dashboard-theme-preview" data-testid="dashboard-theme-preview">
      <div className="dashboard-theme-preview-label">
        {t("dashboard:PREVIEW", { defaultValue: "Preview" })}
      </div>
      <div className="dashboard-theme-preview-canvas" style={canvasStyle}>
        <div
          className="dashboard-theme-preview-page-header"
          style={pageHeaderStyle}
        >
          {t("dashboard:PREVIEW_PAGE_HEADER", { defaultValue: "Sample Dashboard" })}
        </div>
        <div className="dashboard-theme-preview-grid">
          <div
            className="dashboard-theme-preview-tile dashboard-theme-preview-summary"
            style={tileStyle}
          >
            <div className="preview-summary-label">
              {t("dashboard:PREVIEW_SUMMARY", { defaultValue: "Summary" })}
            </div>
            <div className="preview-summary-text">
              {t("dashboard:PREVIEW_SUMMARY_TEXT", {
                defaultValue: "Sample spend is trending up across regions this quarter.",
              })}
            </div>
          </div>
          <div
            className="dashboard-theme-preview-tile dashboard-theme-preview-chart"
            style={tileStyle}
          >
            <div className="preview-tile-header" style={tileHeaderStyle}>
              {t("dashboard:PREVIEW_CHART", { defaultValue: "Revenue Trend" })}
            </div>
            <div className="preview-chart-bars">
              {barColors.map((color, index) => (
                <span
                  key={`${color}-${index}`}
                  className="preview-chart-bar"
                  style={{ background: color, height: `${22 + (index % 3) * 11}px` }}
                />
              ))}
            </div>
          </div>
          <div
            className="dashboard-theme-preview-tile dashboard-theme-preview-line"
            style={tileStyle}
          >
            <div className="preview-tile-header" style={tileHeaderStyle}>
              {t("dashboard:PREVIEW_LINE_CHART", { defaultValue: "Bookings" })}
            </div>
            <svg
              className="preview-line-chart"
              viewBox="0 0 96 40"
              preserveAspectRatio="none"
            >
              <polyline points={lineOne} fill="none" stroke={colors[0] || accent} strokeWidth="2" />
              <polyline points={lineTwo} fill="none" stroke={colors[1] || accent} strokeWidth="2" />
            </svg>
          </div>
          <div
            className="dashboard-theme-preview-tile dashboard-theme-preview-donut"
            style={tileStyle}
          >
            <div className="preview-tile-header" style={tileHeaderStyle}>
              {t("dashboard:PREVIEW_DONUT", { defaultValue: "Category Split" })}
            </div>
            <div className="preview-donut-wrap">
              <span
                className="preview-donut"
                style={{ background: `conic-gradient(${donutStops})` }}
              />
            </div>
          </div>
          <div
            className="dashboard-theme-preview-tile dashboard-theme-preview-filter"
            style={tileStyle}
          >
            <div
              className="preview-filter-control"
              style={{
                borderColor: border.enable ? toCss(border.color, "#d9d9d9") : "#e8e8e8",
                borderRadius: border.enable ? Math.min(4, Math.max(0, Number(border.borderRadius) || 0)) : 0,
              }}
            >
              <span className="preview-filter-name">
                {t("dashboard:PREVIEW_FILTER", { defaultValue: "Meeting Date" })}
              </span>
              <span className="preview-filter-value">ALL</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ThemePreview;
