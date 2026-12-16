import colorRoles from "./colorRoles";

const { contrastRatio, mix, parseColor, toCssColor, HUE_BUCKETS, relativeLuminance } = colorRoles;

/**
 * Theme token schema.
 *
 * A System Theme is plain JSON:
 * {
 *   id, name, type: "system", version, base: "light" | "dark", builtIn?,
 *   ownerOrganizationId?, createdAt?, updatedAt?,
 *   colors: { <token>: "#rrggbb" | "rgba(...)" },
 *   appearance: { fontFamily, fontSize, borderRadius, density }
 * }
 *
 * Chart colors are NOT part of a System Theme; they belong to Chart Themes
 * (src/theme/chartThemes.js), which are selected independently.
 *
 * `colors` keys are the editable tokens below. `buildCssVariables` turns them
 * into the --hi-* custom properties used by the converted app stylesheets
 * (see colorRoles.CLASSIFIED_TOKENS) and by src/theme/styles.
 */

export const DEFAULT_FONT_FAMILY = "questrialregular";
export const DEFAULT_FONT_SIZE = 14;
export const DEFAULT_BORDER_RADIUS = 2;
export const DEFAULT_DENSITY = "default";

/** Spacing scale per density. "default" writes no spacing overrides. */
export const DENSITY_OPTIONS = [
  { value: "compact", scale: 0.75 },
  { value: "default", scale: 1 },
  { value: "comfortable", scale: 1.25 },
];
export const isValidDensity = (value) => DENSITY_OPTIONS.some((option) => option.value === value);

/** Editable color keys of a System Theme. */
export const COLOR_TOKENS = [
  // Brand and status
  "primary", "secondary", "tertiary", "success", "warning", "error", "info",
  // Backgrounds
  "appBg", "surfaceBg", "subtleBg", "mutedBg", "hoverBg", "selectedBg",
  // Header and sidebar
  "headerBg", "headerText", "sidebarBg", "sidebarText", "sidebarActiveBg",
  // Text and borders
  "textPrimary", "textSecondary", "textDisabled", "linkColor",
  "borderColor", "borderStrong", "dividerColor",
  // Buttons and inputs
  "buttonBg", "buttonText", "buttonBorder",
  "inputBg", "inputText", "inputBorder", "inputPlaceholder", "inputDisabledBg",
  // Tables and cards
  "tableBg", "tableText", "tableHeaderBg", "tableHeaderText", "tableRowHover", "tableBorder",
  "cardBg", "cardHeaderBg",
  // Overlays, popups and code editors
  "modalBg", "drawerBg", "dropdownBg", "popoverBg", "tooltipBg", "tooltipText",
  "editorBg", "editorText",
];

const pick = (colors, key, fallback) => toCssColor(colors?.[key]) || fallback;

export const isDarkColor = (color) => relativeLuminance(color) < 0.2;

/**
 * Map a theme to { "--hi-*": value }. Missing tokens fall back to sensible
 * values derived from the others, so partially specified (imported) themes
 * still produce a complete variable set.
 */
export function buildCssVariables(theme = {}) {
  const c = theme.colors || {};
  const dark = theme.base === "dark";
  const surface = pick(c, "surfaceBg", dark ? "#1f1f1f" : "#ffffff");
  const app = pick(c, "appBg", surface);
  const textPrimary = pick(c, "textPrimary", dark ? "#e8e8e8" : "#262626");
  const primary = pick(c, "primary", "#1890ff");
  const subtle = pick(c, "subtleBg", mix(textPrimary, surface, 0.04));
  const muted = pick(c, "mutedBg", mix(textPrimary, surface, 0.08));
  const border = pick(c, "borderColor", mix(textPrimary, surface, 0.18));
  const borderStrong = pick(c, "borderStrong", mix(textPrimary, surface, 0.32));
  const textSecondary = pick(c, "textSecondary", mix(textPrimary, surface, 0.6));
  const textDisabled = pick(c, "textDisabled", mix(textPrimary, surface, 0.35));
  const hover = pick(c, "hoverBg", subtle);
  const selected = pick(c, "selectedBg", mix(primary, surface, dark ? 0.2 : 0.1));
  const appearance = theme.appearance || {};
  const fontSize = Number(appearance.fontSize) || DEFAULT_FONT_SIZE;
  const radius = Number.isFinite(Number(appearance.borderRadius))
    ? Number(appearance.borderRadius)
    : DEFAULT_BORDER_RADIUS;

  const primaryRgb = parseColor(primary);
  const focusRing = primaryRgb
    ? `rgba(${Math.round(primaryRgb.r)}, ${Math.round(primaryRgb.g)}, ${Math.round(primaryRgb.b)}, ${dark ? 0.3 : 0.2})`
    : "rgba(24, 144, 255, 0.2)";

  const vars = {
    "--hi-primary-color": primary,
    "--hi-primary-hover": mix(primary, dark ? "#000000" : "#ffffff", 0.8),
    "--hi-primary-active": mix(primary, dark ? "#ffffff" : "#000000", 0.85),
    "--hi-primary-bg": selected,
    "--hi-focus-ring": focusRing,
    // Text on a primary background: white unless the primary is too pale for it.
    "--hi-primary-text": contrastRatio(primary, "#ffffff") >= 3 ? "#ffffff" : "#141414",
    "--hi-success-color": pick(c, "success", "#52c41a"),
    "--hi-warning-color": pick(c, "warning", "#faad14"),
    "--hi-error-color": pick(c, "error", "#ff4d4f"),
    "--hi-info-color": pick(c, "info", primary),
    "--hi-secondary-color": pick(c, "secondary", primary),
    "--hi-tertiary-color": pick(c, "tertiary", primary),

    "--hi-bg-app": app,
    "--hi-bg-surface": surface,
    "--hi-bg-subtle": subtle,
    "--hi-bg-muted": muted,
    "--hi-bg-strong": mix(border, muted, 0.5),
    "--hi-bg-hover": hover,
    "--hi-bg-selected": selected,

    "--hi-header-bg": pick(c, "headerBg", surface),
    "--hi-header-text": pick(c, "headerText", textPrimary),
    "--hi-sidebar-bg": pick(c, "sidebarBg", subtle),
    // Other panels in the application's panel color (tab bars, toolbars, footers).
    "--hi-bg-panel": pick(c, "sidebarBg", subtle),
    "--hi-sidebar-text": pick(c, "sidebarText", textPrimary),
    "--hi-sidebar-active-bg": pick(c, "sidebarActiveBg", selected),

    "--hi-text-primary": textPrimary,
    "--hi-text-secondary": textSecondary,
    "--hi-text-disabled": textDisabled,
    "--hi-text-inverse": dark ? "#141414" : "#ffffff",
    "--hi-link-color": pick(c, "linkColor", primary),

    "--hi-border-color": border,
    "--hi-border-strong": borderStrong,
    "--hi-divider-color": pick(c, "dividerColor", muted),

    "--hi-btn-bg": pick(c, "buttonBg", surface),
    "--hi-btn-text": pick(c, "buttonText", textPrimary),
    "--hi-btn-border": pick(c, "buttonBorder", border),

    "--hi-input-bg": pick(c, "inputBg", surface),
    "--hi-input-text": pick(c, "inputText", textPrimary),
    "--hi-input-border": pick(c, "inputBorder", border),
    "--hi-input-placeholder": pick(c, "inputPlaceholder", textDisabled),
    "--hi-input-disabled-bg": pick(c, "inputDisabledBg", muted),

    "--hi-table-bg": pick(c, "tableBg", surface),
    // Body cells of every table (antd tables, S2 / grid tables, report tables).
    "--hi-table-text": pick(c, "tableText", textPrimary),
    "--hi-table-header-bg": pick(c, "tableHeaderBg", subtle),
    "--hi-table-header-text": pick(c, "tableHeaderText", textPrimary),
    "--hi-table-row-hover": pick(c, "tableRowHover", hover),
    "--hi-table-border": pick(c, "tableBorder", pick(c, "dividerColor", muted)),

    "--hi-card-bg": pick(c, "cardBg", surface),
    "--hi-card-header-bg": pick(c, "cardHeaderBg", pick(c, "cardBg", surface)),
    "--hi-modal-bg": pick(c, "modalBg", surface),
    "--hi-drawer-bg": pick(c, "drawerBg", surface),
    "--hi-dropdown-bg": pick(c, "dropdownBg", surface),
    "--hi-popover-bg": pick(c, "popoverBg", surface),
    "--hi-tooltip-bg": pick(c, "tooltipBg", dark ? "#434343" : "rgba(0, 0, 0, 0.75)"),
    "--hi-tooltip-text": pick(c, "tooltipText", "#ffffff"),

    "--hi-editor-bg": pick(c, "editorBg", surface),
    "--hi-editor-text": pick(c, "editorText", textPrimary),

    "--hi-shadow": dark
      ? "0 3px 6px -4px rgba(0, 0, 0, 0.48), 0 6px 16px 0 rgba(0, 0, 0, 0.32), 0 9px 28px 8px rgba(0, 0, 0, 0.2)"
      : "0 3px 6px -4px rgba(0, 0, 0, 0.12), 0 6px 16px 0 rgba(0, 0, 0, 0.08), 0 9px 28px 8px rgba(0, 0, 0, 0.05)",
    "--hi-shadow-sm": dark
      ? "0 2px 8px rgba(0, 0, 0, 0.45)"
      : "0 2px 8px rgba(0, 0, 0, 0.12)",
    "--hi-navbar-pill-shadow": dark
      ? "4px -0.5px 6px -2px rgba(0, 0, 0, 0.65)"
      : "4px -0.5px 6px -2px rgba(0, 0, 0, 0.25)",
    "--hi-navbar-pill-shadow-rtl": dark
      ? "-4px -0.5px 6px -2px rgba(0, 0, 0, 0.65)"
      : "-4px -0.5px 6px -2px rgba(0, 0, 0, 0.25)",
    "--hi-mask-bg": dark ? "rgba(0, 0, 0, 0.65)" : "rgba(0, 0, 0, 0.45)",
    "--hi-scrollbar-thumb": borderStrong,
    "--hi-scrollbar-track": subtle,

    "--hi-font-family": appearance.fontFamily || DEFAULT_FONT_FAMILY,
    "--hi-font-size": `${fontSize}px`,
    "--hi-border-radius": `${radius}px`,
  };

  // Spacing tokens (density). Only written for non-default density, so the
  // default keeps every component's own padding.
  const density = DENSITY_OPTIONS.find((option) => option.value === appearance.density);
  if (density && density.value !== DEFAULT_DENSITY) {
    [4, 8, 12, 16, 24].forEach((base, index) => {
      vars[`--hi-space-${index + 1}`] = `${Math.round(base * density.scale)}px`;
    });
  }

  // Tinted backgrounds used by converted stylesheets (info boxes, highlights).
  const tintWeight = dark ? 0.22 : 0.1;
  const HUE_COLORS = {
    red: "#ff4d4f",
    orange: "#fa8c16",
    yellow: "#fadb14",
    green: "#52c41a",
    cyan: "#13c2c2",
    blue: primary,
    purple: "#722ed1",
    pink: "#eb2f96",
  };
  HUE_BUCKETS.forEach((bucket) => {
    vars[`--hi-bg-tint-${bucket}`] = mix(HUE_COLORS[bucket], surface, tintWeight);
  });
  return vars;
}

/** True when the theme's surfaces are dark (used for editors and charts). */
export const isDarkTheme = (theme) =>
  theme?.base === "dark" || isDarkColor(theme?.colors?.surfaceBg || "#ffffff");
