import React, { useEffect, useMemo, useState } from "react";
import { ConfigProvider } from "antd";
import { I18nextProvider } from "react-i18next";
import i18n from "./index";
import { applyLanguageDirection, getLanguageConfig, normalizeLanguage } from "./direction";

const I18nProvider = React.memo(({ children }) => {
  const [language, setLanguage] = useState(() =>
    normalizeLanguage(i18n.resolvedLanguage || i18n.language || "en")
  );

  useEffect(() => {
    const handleLanguageChanged = (lng) => {
      const normalized = normalizeLanguage(lng);
      applyLanguageDirection(normalized);
      setLanguage((prev) => (prev === normalized ? prev : normalized));
    };

    const currentLng = normalizeLanguage(
      i18n.resolvedLanguage || i18n.language || "en"
    );
    applyLanguageDirection(currentLng);
    setLanguage((prev) => (prev === currentLng ? prev : currentLng));
    i18n.on("languageChanged", handleLanguageChanged);
    return () => {
      i18n.off("languageChanged", handleLanguageChanged);
    };
  }, []);

  const { dir, antdLocale } = useMemo(() => getLanguageConfig(language), [language]);

  return (
    <I18nextProvider i18n={i18n}>
      <ConfigProvider direction={dir} locale={antdLocale}>
        {children}
      </ConfigProvider>
    </I18nextProvider>
  );
});

export default I18nProvider;
