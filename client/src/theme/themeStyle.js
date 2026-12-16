import colorRoles from "./colorRoles";

/**
 * Theme-aware inline styles.
 *
 * The same classification the build applies to SCSS (postcss-theme-tokens),
 * for colors written in JSX `style={{...}}` objects:
 *
 *   themeStyle({ background: "#fafafa", border: "1px solid #f0f0f0" })
 *   -> { background: "var(--hi-bg-subtle, #fafafa)",
 *        border: "1px solid var(--hi-border-color, #f0f0f0)" }
 *
 * The original color stays as the fallback, so with the Light System Theme
 * (no --hi-* variables) the style is identical to before. Non-color
 * properties, numbers and unclassifiable colors are returned unchanged.
 */

const kebab = (prop) => String(prop).replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);

export function themeStyle(style) {
  if (!style || typeof style !== "object") return style;
  const out = {};
  Object.keys(style).forEach((prop) => {
    const value = style[prop];
    out[prop] = typeof value === "string" ? colorRoles.rewriteDeclarationValue(kebab(prop), value) : value;
  });
  return out;
}

/** Single color: themeColor("bg", "#fff") -> "var(--hi-bg-surface, #fff)". */
export const themeColor = (role, color) => colorRoles.themeColor(role, color);

/**
 * Default text color of table body cells in inline styles:
 * tableTextColor("#000000") -> "var(--hi-table-text, #000000)".
 * Light keeps the given color; themed tables use the Table text token.
 */
export const tableTextColor = (fallback = "#000000") => `var(--hi-table-text, ${fallback})`;
