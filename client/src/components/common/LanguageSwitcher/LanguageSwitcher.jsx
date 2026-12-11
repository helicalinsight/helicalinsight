import React, { useCallback, useState } from "react";
import { Select, Tooltip } from "antd";
import { GlobalOutlined } from "@ant-design/icons";
import { useTranslation } from "react-i18next";
import { SUPPORTED_LANGUAGES, normalizeLanguage } from "../../../i18n/direction";
import "./LanguageSwitcher.scss";

const { Option } = Select;

const LanguageSwitcher = React.memo(({ size = "small", className = "", showLabel = false }) => {
  const { t, i18n } = useTranslation();
  const currentLang = normalizeLanguage(i18n.resolvedLanguage || i18n.language);
  const [tooltipOpen, setTooltipOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const handleLanguageChange = useCallback(
    (lng) => {
      if (lng && lng !== currentLang) {
        i18n.changeLanguage(lng);
      }
    },
    [currentLang, i18n]
  );

  const handleDropdownVisibleChange = useCallback((open) => {
    setDropdownOpen(open);
    if (open) {
      setTooltipOpen(false);
    }
  }, []);

  const handleTooltipOpenChange = useCallback(
    (open) => {
      // Never show the tooltip while the language dropdown is open
      setTooltipOpen(open && !dropdownOpen);
    },
    [dropdownOpen]
  );

  return (
    <Tooltip
      title={t("LanguageSwitcher:SWITCH_LANGUAGE")}
      open={tooltipOpen && !dropdownOpen}
      onOpenChange={handleTooltipOpenChange}
    >
      <span className={`hi-language-switcher ${className}`}>
        <GlobalOutlined className="hi-language-switcher-icon" />
        <Select
          value={currentLang}
          onChange={handleLanguageChange}
          onDropdownVisibleChange={handleDropdownVisibleChange}
          size={size}
          bordered={false}
          dropdownMatchSelectWidth={110}
          dropdownStyle={{ minWidth: 110 }}
          className="hi-language-switcher-select"
          aria-label={t("LanguageSwitcher:SELECT_LANGUAGE")}
          data-testid="hi-language-switcher"
        >
          {SUPPORTED_LANGUAGES.map((lang) => (
            <Option key={lang.code} value={lang.code} title="">
              {showLabel ? `${lang.nativeLabel} (${lang.code.toUpperCase()})` : lang.nativeLabel}
            </Option>
          ))}
        </Select>
      </span>
    </Tooltip>
  );
});

export default LanguageSwitcher;
