import themeCatalog from "./dashboard-themes.json";
import { defaultColorPaletteSchemes } from "../../hi-reports/hi-viz-area/ant-charts/constants";
import { toCapitalize } from "../../../utils/text-utils";

/**
 * Dashboard theme catalog.
 *
 * The dashboard model keeps its existing shape and adds one reference inside
 * its theme section:
 * - appliedTheme: a theme name from `dashboard-themes.json`
 *
 * The catalog turns that name into the values the designer understands:
 * - theme name -> border / background / shadow / header / chart color
 *
 * Keeping the lookup here means the JSON editor, Instant BI assembly, and any
 * future dashboard surface all resolve themes the same way.
 */

const clone = (value) => JSON.parse(JSON.stringify(value));

const toText = (value) => String(value ?? "").trim();

const toKey = (value) => toText(value).toLowerCase();

const toSlug = (value) =>
  toText(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const hexToRgb = (value) => {
  const clean = toText(value).replace("#", "");
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((char) => char + char)
          .join("")
      : clean;
  const number = parseInt(full.slice(0, 6), 16);
  if (!Number.isFinite(number)) return { r: 17, g: 24, b: 39 };
  return {
    r: (number >> 16) & 255,
    g: (number >> 8) & 255,
    b: number & 255,
  };
};

const colorLuminance = ({ r, g, b }) => 0.299 * r + 0.587 * g + 0.114 * b;

const paletteAccent = (colors = []) => {
  const rgb = colors.map(hexToRgb);
  return [...rgb].sort((a, b) => colorLuminance(a) - colorLuminance(b))[0];
};

// Every hreport palette is a dashboard theme. Themes curated in the JSON keep
// their designed chrome and aliases; the rest derive their header and border
// from the palette's darkest color so each selection is visibly different.
const buildPaletteTheme = (name, colors = []) => {
  const accent = paletteAccent(colors) || { r: 17, g: 24, b: 39 };
  const textColor =
    colorLuminance(accent) < 150
      ? { r: 255, g: 255, b: 255, a: 100 }
      : { r: 17, g: 24, b: 39, a: 100 };
  return {
    id: toSlug(name),
    name,
    aliases: [],
    border: {
      enable: true,
      borderWidth: 1,
      borderStyle: "solid",
      color: { ...accent, a: 100 },
      borderRadius: 4,
    },
    background: {
      enable: true,
      backgroundColor: { r: 255, g: 255, b: 255, a: 100 },
    },
    shadow: {
      enable: true,
      xOffset: 0,
      yOffset: 2,
      blur: 6,
      spread: 0,
      color: { ...accent, a: 20 },
    },
    header: {
      enable: true,
      backgroundColor: { ...accent, a: 100 },
      customColor: textColor,
    },
    chartColor: colors[0] || "#111827",
  };
};

const curatedThemes = Object.entries(themeCatalog.themes || {}).map(
  ([key, theme]) => ({ key, ...theme })
);
const curatedByKey = new Map(
  curatedThemes.map((theme) => [toKey(theme.name), theme])
);

// Build in hreport palette order so both dropdowns read the same list.
const themeEntries = [];
Object.entries(defaultColorPaletteSchemes).forEach(([groupName, group]) => {
  Object.entries(group).forEach(([name, colors]) => {
    const theme = curatedByKey.get(toKey(name)) || buildPaletteTheme(name, colors);
    themeEntries.push({ ...theme, group: groupName });
  });
});
curatedThemes.forEach((theme) => {
  if (!themeEntries.some((entry) => entry.key === theme.key)) {
    themeEntries.push({ ...theme, group: theme.group || "Themes" });
  }
});

const entryMatches = (entry, ref) => {
  const target = toKey(ref);
  if (!target) return false;
  return [entry.key, entry.id, entry.name, ...(entry.aliases || [])]
    .filter(Boolean)
    .some((value) => toKey(value) === target);
};

const findEntry = (entries, ref) => {
  if (ref == null) return null;
  if (typeof ref === "string") {
    return entries.find((entry) => entryMatches(entry, ref)) || null;
  }
  if (typeof ref === "object") {
    const candidate =
      ref.appliedTheme ||
      ref.id ||
      ref.name ||
      ref.key ||
      ref.type ||
      ref.theme ||
      ref.templateId;
    if (candidate) {
      const match = entries.find((entry) => entryMatches(entry, candidate));
      if (match) return match;
    }
  }
  return null;
};

// Convert "#rrggbb" / "#rgb" / "#rrggbbaa" (and rgba()) to the designer's
// { r, g, b, a } shape, where alpha is a 0-100 percentage.
const parseColor = (value) => {
  const text = toText(value);
  if (!text) return null;
  const rgbaMatch = text.match(
    /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*,\s*([\d.]+))?\s*\)$/i
  );
  if (rgbaMatch) {
    const alpha = rgbaMatch[4] == null ? 1 : Number(rgbaMatch[4]);
    return {
      r: Number(rgbaMatch[1]),
      g: Number(rgbaMatch[2]),
      b: Number(rgbaMatch[3]),
      a: Math.round((Number.isFinite(alpha) ? alpha : 1) * 100),
    };
  }
  const hex = text.replace(/^#/, "");
  if (!/^[0-9a-f]+$/i.test(hex)) return null;
  const expand = (part) => parseInt(part.length === 1 ? part + part : part, 16);
  if (hex.length === 3 || hex.length === 4) {
    return {
      r: expand(hex[0]),
      g: expand(hex[1]),
      b: expand(hex[2]),
      a: hex.length === 4 ? Math.round((expand(hex[3]) / 255) * 100) : 100,
    };
  }
  if (hex.length === 6 || hex.length === 8) {
    return {
      r: expand(hex.slice(0, 2)),
      g: expand(hex.slice(2, 4)),
      b: expand(hex.slice(4, 6)),
      a: hex.length === 8 ? Math.round((expand(hex.slice(6, 8)) / 255) * 100) : 100,
    };
  }
  return null;
};

const isDesignerTheme = (theme) =>
  Boolean(
    theme &&
      typeof theme === "object" &&
      (theme.border ||
        theme.shadow ||
        theme.chartColor ||
        (theme.header &&
          (theme.header.backgroundColor || theme.header.customColor)))
  );

// Older models carry a flat theme ({ componentHeader, dashboardComponent, ... })
// or the Instant BI legacy shape ({ color, background }). Map both into the
// designer theme shape so one apply path covers every dashboard model.
const fromFlatTheme = (theme) => {
  if (!theme || typeof theme !== "object") return null;
  const hasBackendTheme = [
    "componentHeader",
    "dashboardComponent",
    "textPrimary",
    "borderColor",
  ].some((key) => typeof theme[key] === "string");
  const hasLegacyTheme =
    typeof theme.color === "string" || typeof theme.background === "string";
  if (!hasBackendTheme && !hasLegacyTheme) return null;

  const headerColor = theme.componentHeader || theme.color || "#1F4E79";
  const cardColor = theme.dashboardComponent || theme.background || "#ffffff";
  const headerTextColor = theme.textPrimary || "#ffffff";
  const borderColor = theme.borderColor || headerColor || "#dbe3ec";

  return {
    id: toText(theme.id),
    name: toText(theme.name),
    border: {
      enable: true,
      borderWidth: 1,
      borderStyle: "solid",
      color: parseColor(borderColor) || { r: 219, g: 227, b: 236, a: 100 },
      borderRadius: 2,
    },
    background: {
      enable: true,
      backgroundColor: parseColor(cardColor) || { r: 255, g: 255, b: 255, a: 100 },
    },
    shadow: { enable: false },
    header: {
      enable: true,
      backgroundColor: parseColor(headerColor) || { r: 24, g: 144, b: 255, a: 100 },
      customColor: parseColor(headerTextColor) || { r: 255, g: 255, b: 255, a: 100 },
    },
    chartColor: toText(headerColor).startsWith("#") ? headerColor : "#1F4E79",
  };
};

// No theme is selected by default. The Theme dropdown has an explicit "None"
// option, so the catalog must not silently fall back to the first palette.
export const DEFAULT_DASHBOARD_THEME =
  typeof themeCatalog.defaultTheme === "string" ? themeCatalog.defaultTheme : "";

const densityCatalog = themeCatalog.densityPresets || {};
const densityEntries = Array.isArray(densityCatalog.options)
  ? densityCatalog.options.filter((entry) => entry && entry.id)
  : [];

// The catalog may explicitly default to None with an empty string, so only fall
// back to the first preset when the "default" key is absent.
export const DEFAULT_DASHBOARD_DENSITY =
  densityCatalog && Object.prototype.hasOwnProperty.call(densityCatalog, "default")
    ? toKey(densityCatalog.default)
    : (densityEntries[0]?.id || "");

export const listDashboardDensityOptions = () =>
  densityEntries.map((entry) => ({
    key: entry.id,
    value: entry.id,
    label: entry.name || toCapitalize(entry.id),
  }));

export const getCurrentDashboardDensity = (themeValues) => {
  const density = toKey(themeValues?.density);
  if (density && densityEntries.some((entry) => entry.id === density)) {
    return density;
  }
  return densityEntries.some((entry) => entry.id === DEFAULT_DASHBOARD_DENSITY)
    ? DEFAULT_DASHBOARD_DENSITY
    : "";
};

export const getDashboardDensityPreset = (density) => {
  const key = toKey(density);
  if (!key) return null;
  const entry =
    densityEntries.find(
      (item) => toKey(item.id) === key || toKey(item.name) === key
    ) || densityEntries.find((item) => item.id === DEFAULT_DASHBOARD_DENSITY);
  return entry ? clone(entry) : null;
};

export const listDashboardThemes = () =>
  themeEntries.map(({ id, name }) => ({ id, name }));

// Grouped options that match the hreport Color palette picker: the same
// Palettes / Rainbow / Bright / Dark / Qualitative headings and the same
// capitalized labels.
export const listDashboardThemeGroups = () =>
  themeEntries.reduce((groups, theme) => {
    const label = theme.group || "Themes";
    let group = groups.find((entry) => entry.label === label);
    if (!group) {
      group = { label, options: [] };
      groups.push(group);
    }
    group.options.push({
      key: theme.name,
      value: theme.name,
      label: toCapitalize(theme.name),
    });
    return groups;
  }, []);

// Canonical catalog name for a theme reference. Used to keep the model's
// `appliedTheme` readable and stable while still accepting ids and aliases.
export const resolveDashboardThemeName = (themeRef, fallback = "") => {
  const entry = findEntry(themeEntries, themeRef);
  if (entry?.name) return entry.name;
  if (typeof themeRef === "string" && toText(themeRef)) return toText(themeRef);
  return fallback;
};

// Themes keep sharp-to-slightly-rounded edges. Never exceed 4px, even for
// legacy/model-supplied themes.
export const MAX_THEME_BORDER_RADIUS = 4;

const withRadiusLimit = (theme) => {
  if (!theme || typeof theme !== "object") return theme;
  if (!theme.border || typeof theme.border !== "object") return theme;
  const radius = Number(theme.border.borderRadius);
  theme.border.borderRadius = Number.isFinite(radius)
    ? Math.min(MAX_THEME_BORDER_RADIUS, Math.max(0, Math.round(radius)))
    : 0;
  return theme;
};

/**
 * Resolve the model's `appliedTheme` to designer theme values.
 *
 * The applied theme name wins over any color properties stored next to it, so
 * editing colors alone does not change the dashboard - only `appliedTheme`
 * does. Legacy models without `appliedTheme` still fall back to their flat
 * theme object.
 */
export const resolveDashboardTheme = (themeRef) => {
  if (themeRef == null) return null;

  const nameRef =
    typeof themeRef === "string"
      ? themeRef
      : themeRef.appliedTheme || themeRef.name || themeRef.id || "";
  const entry = findEntry(themeEntries, nameRef);
  if (entry) return withRadiusLimit(clone(entry));

  if (typeof themeRef === "string") return null;

  const flat = fromFlatTheme(themeRef);
  if (flat) return withRadiusLimit(flat);
  if (isDesignerTheme(themeRef)) return withRadiusLimit(clone(themeRef));
  return null;
};

export const getDashboardModelThemeRef = (dashboardModel = {}) =>
  dashboardModel?.theme?.appliedTheme
  || dashboardModel?.dashboard_config?.theme?.appliedTheme
  || dashboardModel?.theme
  || dashboardModel?.dashboard_config?.theme
  || dashboardModel?.themeName
  || dashboardModel?.theme_name
  || "";
