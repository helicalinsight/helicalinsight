import React, { useCallback, useState } from "react";
import { Select, Tooltip } from "antd";
import { useTranslation } from "react-i18next";
import { useThemeContext } from "../../../theme/ThemeProvider";
import "./ThemeModeToggle.scss";

const { Option } = Select;

const SunIcon = () => (
  <svg
    viewBox="0 0 24 24"
    width="15"
    height="15"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2" />
    <path d="M12 20v2" />
    <path d="m4.93 4.93 1.41 1.41" />
    <path d="m17.66 17.66 1.41 1.41" />
    <path d="M2 12h2" />
    <path d="M20 12h2" />
    <path d="m6.34 17.66-1.41 1.41" />
    <path d="m19.07 4.93-1.41 1.41" />
  </svg>
);

const MoonIcon = () => (
  <svg
    viewBox="0 0 24 24"
    width="15"
    height="15"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
  </svg>
);

/**
 * Light / Dark mode dropdown for the application header, styled identically to
 * LanguageSwitcher. Works seamlessly with both built-in and custom Branding themes.
 */
const ThemeModeToggle = React.memo(({ size = "small", className = "" }) => {
  const { t } = useTranslation();
  const ctx = useThemeContext();
  const [tooltipOpen, setTooltipOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const handleModeChange = useCallback(
    (nextMode) => {
      if (ctx?.setColorMode && (nextMode === "light" || nextMode === "dark") && nextMode !== ctx.colorMode) {
        ctx.setColorMode(nextMode);
      }
    },
    [ctx]
  );

  const handleDropdownVisibleChange = useCallback((open) => {
    setDropdownOpen(open);
    if (open) setTooltipOpen(false);
  }, []);

  const handleTooltipOpenChange = useCallback(
    (open) => {
      setTooltipOpen(open && !dropdownOpen);
    },
    [dropdownOpen]
  );

  if (!ctx || !ctx.enabled || !ctx.setColorMode) return null;

  const isDark = ctx.colorMode === "dark";

  return (
    <Tooltip
      title={t("settings:APPEARANCE_MODE")}
      open={tooltipOpen && !dropdownOpen}
      onOpenChange={handleTooltipOpenChange}
    >
      <span className={`hi-theme-mode-toggle ${className}`}>
        <span className="hi-theme-mode-toggle-icon">{isDark ? <MoonIcon /> : <SunIcon />}</span>
        <Select
          value={ctx.colorMode}
          onChange={handleModeChange}
          onDropdownVisibleChange={handleDropdownVisibleChange}
          size={size}
          bordered={false}
          dropdownMatchSelectWidth={110}
          dropdownStyle={{ minWidth: 110 }}
          className="hi-theme-mode-toggle-select"
          aria-label={t("settings:APPEARANCE_MODE")}
          data-testid="hi-header-theme-mode-toggle"
          optionLabelProp="label"
        >
          <Option key="light" value="light" label={t("settings:THEME_LIGHT")} title="">
            <span className="hi-theme-mode-option">
              <SunIcon />
              {t("settings:THEME_LIGHT")}
            </span>
          </Option>
          <Option key="dark" value="dark" label={t("settings:THEME_DARK")} title="">
            <span className="hi-theme-mode-option">
              <MoonIcon />
              {t("settings:THEME_DARK")}
            </span>
          </Option>
        </Select>
      </span>
    </Tooltip>
  );
});

export default ThemeModeToggle;
