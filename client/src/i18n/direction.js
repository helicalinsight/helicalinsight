import moment from "moment";
import momentTz from "moment-timezone";
import "moment/locale/ar";
import "moment/locale/es";
import "moment/locale/zh-cn";
import enUS from "antd/lib/locale/en_US";
import arEG from "antd/lib/locale/ar_EG";
import esES from "antd/lib/locale/es_ES";
import zhCN from "antd/lib/locale/zh_CN";
import { message, notification } from "antd";
import { applyFirstDayOfWeek, syncMomentTimezoneLocales } from "./localization";

syncMomentTimezoneLocales();

export const SUPPORTED_LANGUAGES = [
  {
    code: "en",
    label: "English",
    labelKey: "LanguageSwitcher:ENGLISH",
    nativeLabel: "English",
    dir: "ltr",
    antdLocale: enUS,
    momentLocale: "en",
  },
  {
    code: "ar",
    label: "Arabic",
    labelKey: "LanguageSwitcher:ARABIC",
    nativeLabel: "العربية",
    dir: "rtl",
    antdLocale: arEG,
    momentLocale: "ar",
  },
  {
    code: "es",
    label: "Spanish",
    labelKey: "LanguageSwitcher:SPANISH",
    nativeLabel: "Español",
    dir: "ltr",
    antdLocale: esES,
    momentLocale: "es",
  },
  {
    code: "zh-CN",
    label: "Chinese (Simplified)",
    labelKey: "LanguageSwitcher:CHINESE",
    nativeLabel: "简体中文",
    dir: "ltr",
    antdLocale: zhCN,
    momentLocale: "zh-cn",
  },
];

export const LANGUAGE_MAP = SUPPORTED_LANGUAGES.reduce((acc, lang) => {
  acc[lang.code] = lang;
  return acc;
}, {});

export function normalizeLanguage(lng) {
  if (!lng || typeof lng !== "string") {
    return "en";
  }
  const lower = lng.toLowerCase();
  if (lower === "zh" || lower === "zh-cn" || lower === "zh-hans" || lower.startsWith("zh-")) {
    return "zh-CN";
  }
  const base = lower.split("-")[0];
  return LANGUAGE_MAP[base] ? base : "en";
}

export function getLanguageConfig(lng) {
  const code = normalizeLanguage(lng);
  return LANGUAGE_MAP[code] || LANGUAGE_MAP.en;
}

export function getLanguageDirection(lng) {
  return getLanguageConfig(lng).dir;
}

export function isRtlLanguage(lng) {
  if (lng) {
    return getLanguageDirection(lng) === "rtl";
  }
  if (typeof document !== "undefined" && document.documentElement) {
    return document.documentElement.dir === "rtl";
  }
  return false;
}

const RTL_PLACEMENT_MIRROR = {
  left: "right",
  right: "left",
  topLeft: "topRight",
  topRight: "topLeft",
  bottomLeft: "bottomRight",
  bottomRight: "bottomLeft",
  leftTop: "rightTop",
  rightTop: "leftTop",
  leftBottom: "rightBottom",
  rightBottom: "leftBottom",
};

export function getRtlPlacement(placement = "right", lng) {
  if (!isRtlLanguage(lng)) {
    return placement;
  }
  return RTL_PLACEMENT_MIRROR[placement] || placement;
}

export function mirrorGridLayoutsForRtl(layouts, cols = 100, isRtl = isRtlLanguage()) {
  if (!isRtl || !layouts || typeof layouts !== "object") {
    return layouts;
  }
  const mirrored = {};
  Object.keys(layouts).forEach((bp) => {
    const list = layouts[bp];
    if (!Array.isArray(list)) {
      mirrored[bp] = list;
      return;
    }
    const bpCols = typeof cols === "number" ? cols : cols?.[bp] || 100;
    mirrored[bp] = list.map((item) => {
      if (!item || typeof item.x !== "number" || typeof item.w !== "number") {
        return item;
      }
      return {
        ...item,
        x: Math.max(0, Number((bpCols - (item.x + item.w)).toFixed(4))),
      };
    });
  });
  return mirrored;
}

export function getAntdLocale(lng) {
  return getLanguageConfig(lng).antdLocale;
}

export function applyLanguageDirection(lng) {
  const config = getLanguageConfig(lng);
  const { code, dir, momentLocale } = config;

  if (typeof document !== "undefined" && document.documentElement) {
    document.documentElement.lang = code;
    document.documentElement.dir = dir;
    document.documentElement.classList.toggle("hi-rtl", dir === "rtl");
    document.documentElement.classList.toggle("hi-ltr", dir === "ltr");
    if (document.body) {
      document.body.dir = dir;
    }
  }

  try {
    syncMomentTimezoneLocales();
    moment.locale(momentLocale);
    momentTz.locale(momentLocale);
    applyFirstDayOfWeek(momentLocale);
  } catch (e) {
    // Ignore moment locale errors in restricted environments
  }

  try {
    message.config({
      duration: 2,
      rtl: dir === "rtl",
    });
    notification.config({
      rtl: dir === "rtl",
      placement: dir === "rtl" ? "topLeft" : "topRight",
    });
  } catch (e) {
    // Ignore antd config errors in headless test environments
  }

  return config;
}
