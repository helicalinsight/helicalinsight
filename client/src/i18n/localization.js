import baseMoment from "moment";
import moment from "moment-timezone";
import "moment/locale/ar";
import "moment/locale/es";
import "moment/locale/zh-cn";
import i18n from "./index";

let momentLocalesSynced = false;

function toMomentLocaleCode(raw) {
  if (!raw || typeof raw !== "string") return "en";
  const lower = raw.toLowerCase();
  if (lower === "zh" || lower === "zh-cn" || lower === "zh-hans" || lower.startsWith("zh-")) {
    return "zh-cn";
  }
  const base = lower.split("-")[0];
  return ["en", "ar", "es"].includes(base) ? base : "en";
}

function getActiveAppMomentLocale() {
  const i18nLng = i18n && i18n.language;
  if (i18nLng) return toMomentLocaleCode(i18nLng);
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      const stored = window.localStorage.getItem("i18nextLng");
      if (stored) return toMomentLocaleCode(stored);
      const rawSettings = window.localStorage.getItem("hiLocalizationSettings");
      if (rawSettings) {
        const parsed = JSON.parse(rawSettings);
        if (parsed && parsed.instanceLanguage) {
          return toMomentLocaleCode(parsed.instanceLanguage);
        }
      }
    }
  } catch (e) {
    // Ignore storage access errors
  }
  return "en";
}

export function syncMomentTimezoneLocales() {
  if (momentLocalesSynced) return;
  try {
    const activeLocale = getActiveAppMomentLocale();
    ["ar", "es", "zh-cn"].forEach((lng) => {
      const locData = baseMoment.localeData(lng);
      if (locData && locData._config) {
        const cfg = {
          ...locData._config,
          // Keep standard Western numerals (0-9) for dates/times while localizing month/day/meridiem names
          preparse: (str) => str,
          postformat: (str) => str,
        };
        if (!moment.locales().includes(lng)) {
          moment.defineLocale(lng, cfg);
        } else {
          moment.updateLocale(lng, cfg);
        }
        baseMoment.updateLocale(lng, {
          preparse: (str) => str,
          postformat: (str) => str,
        });
      }
    });
    baseMoment.locale(activeLocale);
    moment.locale(activeLocale);
    momentLocalesSynced = true;
  } catch (e) {
    // Ignore locale sync errors
  }
}

syncMomentTimezoneLocales();

export const LOCALIZATION_STORAGE_KEY = "hiLocalizationSettings";

export const DEFAULT_LOCALIZATION_SETTINGS = {
  instanceLanguage: "en",
  reportTimezone: "system",
  firstDayOfWeek: 0, // 0 = Sunday, 1 = Monday, 6 = Saturday
  dateStyle: "MMMM D, YYYY",
  abbreviateDate: false,
  timeStyle: "12", // "12" or "24"
  numberSeparatorStyle: ".,", // ".," | ", " | ",." | "."
  currency: "USD",
  currencyStyle: "symbol", // "symbol" | "code" | "name"
};

export const DATE_STYLE_OPTIONS = [
  { value: "MMMM D, YYYY", labelKey: "settings:DATE_STYLE_LONG" },
  { value: "D MMMM YYYY", labelKey: "settings:DATE_STYLE_DMY_LONG" },
  { value: "MM/DD/YYYY", labelKey: "settings:DATE_STYLE_MDY", label: "MM/DD/YYYY" },
  { value: "DD/MM/YYYY", labelKey: "settings:DATE_STYLE_DMY", label: "DD/MM/YYYY" },
  { value: "YYYY-MM-DD", labelKey: "settings:DATE_STYLE_YMD", label: "YYYY-MM-DD" },
];

export const NUMBER_SEPARATOR_OPTIONS = [
  { value: ".,", label: "100,000.00", decimal: ".", thousands: "," },
  { value: ", ", label: "100 000,00", decimal: ",", thousands: " " },
  { value: ",.", label: "100.000,00", decimal: ",", thousands: "." },
  { value: ".", label: "100000.00", decimal: ".", thousands: "" },
];

export const CURRENCY_OPTIONS = [
  { code: "USD", symbol: "$", name: "US Dollar", nameKey: "settings:CURRENCY_NAME_USD" },
  { code: "EUR", symbol: "€", name: "Euro", nameKey: "settings:CURRENCY_NAME_EUR" },
  { code: "GBP", symbol: "£", name: "British Pound", nameKey: "settings:CURRENCY_NAME_GBP" },
  { code: "SAR", symbol: "﷼", name: "Saudi Riyal", nameKey: "settings:CURRENCY_NAME_SAR" },
  { code: "AED", symbol: "د.إ", name: "UAE Dirham", nameKey: "settings:CURRENCY_NAME_AED" },
  { code: "INR", symbol: "₹", name: "Indian Rupee", nameKey: "settings:CURRENCY_NAME_INR" },
  { code: "JPY", symbol: "¥", name: "Japanese Yen", nameKey: "settings:CURRENCY_NAME_JPY" },
  { code: "CAD", symbol: "CA$", name: "Canadian Dollar", nameKey: "settings:CURRENCY_NAME_CAD" },
  { code: "AUD", symbol: "A$", name: "Australian Dollar", nameKey: "settings:CURRENCY_NAME_AUD" },
  { code: "MXN", symbol: "MX$", name: "Mexican Peso", nameKey: "settings:CURRENCY_NAME_MXN" },
];

const listeners = new Set();

export function getLocalizationSettings() {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      const raw = window.localStorage.getItem(LOCALIZATION_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          return { ...DEFAULT_LOCALIZATION_SETTINGS, ...parsed };
        }
      }
    }
  } catch (e) {
    // Fallback to defaults if storage is unavailable or malformed
    console.log("error parsing localization settings", e);
  }
  return { ...DEFAULT_LOCALIZATION_SETTINGS };
}

export function applyFirstDayOfWeek(localeCode = "en", dow) {
  const effectiveDow =
    typeof dow === "number" ? dow : getLocalizationSettings().firstDayOfWeek;
  const code = toMomentLocaleCode(localeCode);
  const activeLocale = getActiveAppMomentLocale();
  try {
    syncMomentTimezoneLocales();
    baseMoment.updateLocale(code, {
      week: { dow: effectiveDow },
    });
    moment.updateLocale(code, {
      week: { dow: effectiveDow },
    });
    baseMoment.locale(activeLocale);
    moment.locale(activeLocale);
  } catch (e) {
    // Ignore if locale not loaded
      console.log("error at applyFirstDayOfWeek", e);
  }
}

export function saveLocalizationSettings(partial = {}) {
  const next = { ...getLocalizationSettings(), ...partial };
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.setItem(LOCALIZATION_STORAGE_KEY, JSON.stringify(next));
    }
  } catch (e) {
    // Ignore storage quota errors
    console.log("error saving localization settings", e);
  }
  applyFirstDayOfWeek(getActiveAppMomentLocale(), next.firstDayOfWeek);
  listeners.forEach((fn) => {
    try {
      fn(next);
    } catch (e) {
      // Ignore subscriber errors
      console.log("error in localization settings listener", e);
    }
  });
  return next;
}

export function resetLocalizationSettings() {
  return saveLocalizationSettings(DEFAULT_LOCALIZATION_SETTINGS);
}

export function subscribeLocalizationSettings(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getEffectiveLocale(settings = {}) {
  const raw =
    settings.locale ||
    (i18n && i18n.language) ||
    baseMoment.locale() ||
    settings.instanceLanguage ||
    "en";
  const lower = String(raw).toLowerCase();
  if (lower === "zh" || lower === "zh-cn" || lower === "zh-hans" || lower.startsWith("zh-")) {
    return "zh-cn";
  }
  const base = lower.split("-")[0];
  return ["en", "ar", "es"].includes(base) ? base : "en";
}

function toMomentInTimezone(value, reportTimezone, localeCode) {
  syncMomentTimezoneLocales();
  const m = moment(value);
  if (!m.isValid()) return null;
  let zoned = m;
  if (reportTimezone && reportTimezone !== "system" && typeof m.tz === "function") {
    try {
      zoned = m.tz(reportTimezone);
    } catch (e) {
      zoned = m;
    }
  }
  try {
    zoned = zoned.locale(localeCode || "en");
  } catch (e) {
    console.log("error setting locale", e);
  }
  return zoned;
}

function getEffectiveDatePattern(settings) {
  let pattern = settings.dateStyle || DEFAULT_LOCALIZATION_SETTINGS.dateStyle;
  if (settings.abbreviateDate) {
    pattern = pattern.replace(/MMMM/g, "MMM").replace(/dddd/g, "ddd");
  }
  return pattern;
}

export function formatLocalizedDate(value, overrides = {}) {
  const settings = { ...getLocalizationSettings(), ...overrides };
  const localeCode = getEffectiveLocale(settings);
  const m = toMomentInTimezone(value, settings.reportTimezone, localeCode);
  if (!m) return value == null ? "" : String(value);
  return m.format(getEffectiveDatePattern(settings));
}

export function formatLocalizedTime(value, overrides = {}) {
  const settings = { ...getLocalizationSettings(), ...overrides };
  const localeCode = getEffectiveLocale(settings);
  const m = toMomentInTimezone(value, settings.reportTimezone, localeCode);
  if (!m) return value == null ? "" : String(value);
  const timePattern = settings.timeStyle === "24" ? "HH:mm" : "h:mm A";
  return m.format(timePattern);
}

export function formatLocalizedDateTime(value, overrides = {}) {
  const settings = { ...getLocalizationSettings(), ...overrides };
  const localeCode = getEffectiveLocale(settings);
  const m = toMomentInTimezone(value, settings.reportTimezone, localeCode);
  if (!m) return value == null ? "" : String(value);
  const timePattern = settings.timeStyle === "24" ? "HH:mm" : "h:mm A";
  return m.format(`${getEffectiveDatePattern(settings)}, ${timePattern}`);
}

export function formatLocalizedNumber(value, overrides = {}) {
  if (value === null || value === undefined || value === "") return "";
  const num = Number(value);
  if (Number.isNaN(num)) return String(value);

  const settings = { ...getLocalizationSettings(), ...overrides };
  const sep =
    NUMBER_SEPARATOR_OPTIONS.find((opt) => opt.value === settings.numberSeparatorStyle) ||
    NUMBER_SEPARATOR_OPTIONS[0];
  const decimals = typeof overrides.decimals === "number" ? overrides.decimals : 2;
  const fixed = Math.abs(num).toFixed(decimals);
  const [intPart, fracPart] = fixed.split(".");
  const groupedInt = sep.thousands
    ? intPart.replace(/\B(?=(\d{3})+(?!\d))/g, sep.thousands)
    : intPart;
  const sign = num < 0 ? "-" : "";
  return decimals > 0 && fracPart !== undefined
    ? `${sign}${groupedInt}${sep.decimal}${fracPart}`
    : `${sign}${groupedInt}`;
}

export function formatLocalizedCurrency(value, overrides = {}) {
  const settings = { ...getLocalizationSettings(), ...overrides };
  const formattedNumber = formatLocalizedNumber(value, {
    ...settings,
    decimals: typeof overrides.decimals === "number" ? overrides.decimals : 2,
  });
  if (!formattedNumber) return "";

  const currencyInfo =
    CURRENCY_OPTIONS.find((c) => c.code === settings.currency) || CURRENCY_OPTIONS[0];

  if (settings.currencyStyle === "code") {
    return `${currencyInfo.code} ${formattedNumber}`;
  }
  if (settings.currencyStyle === "name") {
    const localizedName =
      i18n && typeof i18n.t === "function" && currencyInfo.nameKey && i18n.exists(currencyInfo.nameKey)
        ? i18n.t(currencyInfo.nameKey)
        : currencyInfo.name;
    return `${formattedNumber} ${localizedName}`;
  }
  return `${currencyInfo.symbol}${formattedNumber}`;
}
