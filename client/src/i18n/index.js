import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import LanguageDetector from "i18next-browser-languagedetector";
import { resources, namespaces } from "./locales";
import { applyLanguageDirection, normalizeLanguage } from "./direction";
import { DEFAULT_LANGUAGE, getLanguageFromWindowHash } from "./languageRouting";

const isDev = process.env.NODE_ENV === "development";

if (!i18n.isInitialized) {
  i18n
    .use(LanguageDetector)
    .use(initReactI18next)
    .init({
      resources,
      ns: namespaces,
      defaultNS: "common",
      fallbackNS: "common",
      fallbackLng: "en",
      supportedLngs: ["en", "ar", "es", "zh-CN"],
      nonExplicitSupportedLngs: false,
      load: "currentOnly",
      nsSeparator: ":",
      keySeparator: ".",
      interpolation: {
        escapeValue: false,
      },
      detection: {
        order: ["localStorage", "htmlTag"],
        caches: ["localStorage"],
        lookupLocalStorage: "i18nextLng",
      },
      react: {
        useSuspense: false,
      },
      saveMissing: isDev,
      missingKeyHandler: isDev
        ? (lngs, ns, key) => {
            if (typeof console !== "undefined" && console.warn) {
              console.warn(`[i18n] Missing translation key: "${ns}:${key}" for language(s): ${lngs.join(", ")}`);
            }
          }
        : undefined,
      returnNull: false,
      returnEmptyString: false,
    });

  const urlLangInfo = getLanguageFromWindowHash();
  const detectedLng = normalizeLanguage(
    i18n.resolvedLanguage || i18n.language || DEFAULT_LANGUAGE
  );
  const initialLng = normalizeLanguage(
    urlLangInfo.hasLangPrefix
      ? urlLangInfo.lang
      : urlLangInfo.wasInvalidLang
      ? DEFAULT_LANGUAGE
      : detectedLng
  );
  if (i18n.language !== initialLng) {
    i18n.changeLanguage(initialLng);
  }
  applyLanguageDirection(initialLng);

  i18n.on("languageChanged", (lng) => {
    applyLanguageDirection(lng);
  });
}

export { namespaces, resources };
export default i18n;
