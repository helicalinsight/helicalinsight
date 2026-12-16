/* eslint-disable no-var */

/**
 * Theme color roles.
 *
 * Shared by the build (config/postcss-theme-tokens.js) and the runtime theme
 * code, so this file is plain CommonJS on purpose: Node requires it from the
 * webpack config and webpack/jest import it from src.
 *
 * The app's SCSS contains several hundred hard-coded colors. Instead of
 * rewriting every stylesheet by hand, the PostCSS plugin classifies each
 * color by the property it sits in (background / text / border) and by its
 * lightness, saturation and hue, and wraps it in a semantic token:
 *
 *   background: #fafafa;   ->  background: var(--hi-bg-subtle, #fafafa);
 *   color: #595959;        ->  color: var(--hi-text-secondary, #595959);
 *
 * The original color is always kept as the fallback. The Light theme never
 * defines these variables, so it renders exactly as before; Dark and custom
 * themes define them on <html> and every converted rule follows.
 */

var NAMED_COLORS = {
  white: "#ffffff",
  black: "#000000",
  red: "#ff0000",
  green: "#008000",
  blue: "#0000ff",
  yellow: "#ffff00",
  orange: "#ffa500",
  gray: "#808080",
  grey: "#808080",
  silver: "#c0c0c0",
  lightgray: "#d3d3d3",
  lightgrey: "#d3d3d3",
  darkgray: "#a9a9a9",
  darkgrey: "#a9a9a9",
  dimgray: "#696969",
  dimgrey: "#696969",
  gainsboro: "#dcdcdc",
  whitesmoke: "#f5f5f5",
  ghostwhite: "#f8f8ff",
  aliceblue: "#f0f8ff",
  snow: "#fffafa",
  ivory: "#fffff0",
  navy: "#000080",
};

var HUE_BUCKETS = ["red", "orange", "yellow", "green", "cyan", "blue", "purple", "pink"];

// The application's own pale blue ($hi-background-blue and its variants): the
// color of sidebars, toolbars and tab bars, not a highlight. It gets a panel
// token of its own, so that dark themes draw those areas as neutral panels.
var PANEL_COLORS = ["#e2f2fb", "#e2f1fc"];

// Properties grouped by the role their color plays.
var BG_PROPS = /^(background|background-color|background-image)$/;
var FG_PROPS = /^(color|fill|stroke|caret-color|-webkit-text-fill-color|text-decoration-color)$/;
var BD_PROPS = /^(border|border-(top|right|bottom|left|block|inline)(-(start|end))?|border-(top|right|bottom|left|block|inline)(-(start|end))?-color|border-color|outline|outline-color|column-rule|column-rule-color)$/;

var COLOR_RE = /#[0-9a-fA-F]{3,8}\b|rgba?\([^()]*\)|\b(?:white|black|red|green|blue|yellow|orange|gray|grey|silver|lightgray|lightgrey|darkgray|darkgrey|dimgray|dimgrey|gainsboro|whitesmoke|ghostwhite|aliceblue|snow|ivory|navy)\b/gi;

function clamp(n, min, max) {
  return Math.min(max, Math.max(min, n));
}

/** Parse a CSS color literal into { r, g, b, a } (0-255, alpha 0-1) or null. */
function parseColor(input) {
  if (input == null) return null;
  if (typeof input === "object") {
    if (["r", "g", "b"].every((k) => Number.isFinite(Number(input[k])))) {
      var alpha = input.a == null ? 1 : Number(input.a);
      return {
        r: clamp(Number(input.r), 0, 255),
        g: clamp(Number(input.g), 0, 255),
        b: clamp(Number(input.b), 0, 255),
        a: clamp(alpha > 1 ? alpha / 100 : alpha, 0, 1),
      };
    }
    return null;
  }
  var text = String(input).trim().toLowerCase();
  if (!text) return null;
  if (NAMED_COLORS[text]) text = NAMED_COLORS[text];
  if (text.charAt(0) === "#") {
    var hex = text.slice(1);
    if (!/^[0-9a-f]+$/.test(hex)) return null;
    if (hex.length === 3 || hex.length === 4) {
      hex = hex
        .split("")
        .map(function (c) {
          return c + c;
        })
        .join("");
    }
    if (hex.length !== 6 && hex.length !== 8) return null;
    return {
      r: parseInt(hex.slice(0, 2), 16),
      g: parseInt(hex.slice(2, 4), 16),
      b: parseInt(hex.slice(4, 6), 16),
      a: hex.length === 8 ? Math.round((parseInt(hex.slice(6, 8), 16) / 255) * 1000) / 1000 : 1,
    };
  }
  var m = text.match(/^rgba?\(\s*([\d.]+%?)\s*[,\s]\s*([\d.]+%?)\s*[,\s]\s*([\d.]+%?)\s*(?:[,/]\s*([\d.]+%?)\s*)?\)$/);
  if (m) {
    var ch = function (v) {
      return v.indexOf("%") > -1 ? (parseFloat(v) / 100) * 255 : parseFloat(v);
    };
    var a = m[4] == null ? 1 : m[4].indexOf("%") > -1 ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
    return {
      r: clamp(Math.round(ch(m[1])), 0, 255),
      g: clamp(Math.round(ch(m[2])), 0, 255),
      b: clamp(Math.round(ch(m[3])), 0, 255),
      a: clamp(Number.isFinite(a) ? a : 1, 0, 1),
    };
  }
  return null;
}

function toHex(color) {
  var c = parseColor(color);
  if (!c) return null;
  var h = function (n) {
    return ("0" + Math.round(n).toString(16)).slice(-2);
  };
  return "#" + h(c.r) + h(c.g) + h(c.b);
}

function toCssColor(color) {
  var c = parseColor(color);
  if (!c) return null;
  if (c.a >= 1) return toHex(c);
  return "rgba(" + c.r + ", " + c.g + ", " + c.b + ", " + Math.round(c.a * 1000) / 1000 + ")";
}

/** Composite a translucent color over a background (white by default). */
function flatten(color, over) {
  var c = parseColor(color);
  var bg = parseColor(over || "#ffffff");
  if (!c || !bg) return c;
  return {
    r: Math.round(c.r * c.a + bg.r * (1 - c.a)),
    g: Math.round(c.g * c.a + bg.g * (1 - c.a)),
    b: Math.round(c.b * c.a + bg.b * (1 - c.a)),
    a: 1,
  };
}

/** Mix two colors; weight is the share of `a` (0-1). */
function mix(a, b, weight) {
  var x = parseColor(a);
  var y = parseColor(b);
  if (!x || !y) return toCssColor(a) || toCssColor(b);
  var w = clamp(weight == null ? 0.5 : weight, 0, 1);
  return toHex({
    r: x.r * w + y.r * (1 - w),
    g: x.g * w + y.g * (1 - w),
    b: x.b * w + y.b * (1 - w),
  });
}

function toHsl(color) {
  var c = parseColor(color);
  if (!c) return null;
  var r = c.r / 255;
  var g = c.g / 255;
  var b = c.b / 255;
  var max = Math.max(r, g, b);
  var min = Math.min(r, g, b);
  var l = (max + min) / 2;
  var h = 0;
  var s = 0;
  if (max !== min) {
    var d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
  }
  return { h: h, s: s, l: l, chroma: max - min };
}

function relativeLuminance(color) {
  var c = parseColor(color);
  if (!c) return 0;
  var lin = function (v) {
    var s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
}

/** WCAG contrast ratio between two opaque colors. */
function contrastRatio(a, b) {
  var la = relativeLuminance(flatten(a, b));
  var lb = relativeLuminance(b);
  var hi = Math.max(la, lb);
  var lo = Math.min(la, lb);
  return (hi + 0.05) / (lo + 0.05);
}

function hueBucket(h) {
  if (h < 15 || h >= 345) return "red";
  if (h < 45) return "orange";
  if (h < 70) return "yellow";
  if (h < 165) return "green";
  // Pale blues such as #d9edf7, #e6f7ff and #dcf4ff have a hue of 199-200.
  if (h < 195) return "cyan";
  if (h < 255) return "blue";
  if (h < 290) return "purple";
  return "pink";
}

function roleForProp(prop) {
  var p = String(prop || "").toLowerCase();
  if (BG_PROPS.test(p)) return "bg";
  if (FG_PROPS.test(p)) return "fg";
  if (BD_PROPS.test(p)) return "bd";
  return null;
}

/**
 * Semantic token (CSS variable name without the `--hi-` prefix) for a color in
 * a given role, or null when the color should stay as it is (status colors,
 * dark surfaces that already read well, translucent overlays, ...).
 */
function classifyColor(role, input) {
  var raw = parseColor(input);
  if (!raw) return null;
  if (role === "bg" && raw.a < 0.95) return null;
  if (raw.a === 0) return null;
  var c = raw.a < 1 ? flatten(raw) : raw;
  var hsl = toHsl(c);
  var neutral = hsl.chroma < 0.08 || hsl.s < 0.12;
  var l = hsl.l;

  if ((role === "bg" || role === "bd") && PANEL_COLORS.indexOf(toHex(c)) > -1) return "bg-panel";
  if (role === "bg") {
    if (neutral) {
      if (l >= 0.99) return "bg-surface";
      if (l >= 0.955) return "bg-subtle";
      if (l >= 0.84) return "bg-muted";
      if (l >= 0.6) return "bg-strong";
      return null;
    }
    if (l >= 0.85) return "bg-tint-" + hueBucket(hsl.h);
    if (hueBucket(hsl.h) === "blue" && hsl.s > 0.5 && l > 0.3 && l < 0.75) return "primary-color";
    return null;
  }
  if (role === "fg") {
    if (neutral) {
      if (l <= 0.3) return "text-primary";
      if (l <= 0.62) return "text-secondary";
      if (l <= 0.85) return "text-disabled";
      return null;
    }
    // Dark, low-saturation text (slate / blue-grey such as #3e4557, #2c3e50)
    // reads as ordinary text and would disappear on dark surfaces.
    if (hsl.s < 0.35 && l <= 0.35) return "text-primary";
    if (hsl.s < 0.35 && l <= 0.5) return "text-secondary";
    if (hueBucket(hsl.h) === "blue" && hsl.s > 0.5 && l > 0.3 && l < 0.75) return "primary-color";
    return null;
  }
  if (role === "bd") {
    if (neutral) {
      if (l >= 0.6) return "border-color";
      if (l >= 0.3) return "border-strong";
      return null;
    }
    if (l >= 0.85) return "bg-tint-" + hueBucket(hsl.h);
    if (hueBucket(hsl.h) === "blue" && hsl.s > 0.5 && l > 0.3 && l < 0.75) return "primary-color";
    return null;
  }
  return null;
}

/** Every token classifyColor can return; the runtime defines all of them. */
var CLASSIFIED_TOKENS = [
  "bg-panel",
  "bg-surface",
  "bg-subtle",
  "bg-muted",
  "bg-strong",
  "primary-color",
  "text-primary",
  "text-secondary",
  "text-disabled",
  "border-color",
  "border-strong",
].concat(
  HUE_BUCKETS.map(function (b) {
    return "bg-tint-" + b;
  })
);

/**
 * Rewrite the color literals inside one declaration value. Values that are
 * already variables, url()s and anything the classifier leaves alone are kept.
 * With `highlighted` (hover / selected rules) the panel color marks an item
 * and becomes the selection background instead.
 */
function rewriteDeclarationValue(prop, value, highlighted) {
  if (typeof value !== "string" || !value) return value;
  if (value.indexOf("var(") > -1) return value;
  var role = roleForProp(prop);
  if (!role) return value;
  // Keep url(...) segments untouched.
  var parts = value.split(/(url\([^)]*\))/i);
  var changed = false;
  var out = parts
    .map(function (part) {
      if (/^url\(/i.test(part)) return part;
      return part.replace(COLOR_RE, function (match) {
        var token = classifyColor(role, match);
        if (!token) return match;
        if (highlighted && token === "bg-panel") token = "bg-selected";
        changed = true;
        return "var(--hi-" + token + ", " + match + ")";
      });
    })
    .join("");
  return changed ? out : value;
}

/** Inline-style helper: `themeColor('bg', '#fff')` -> 'var(--hi-bg-surface, #fff)'. */
function themeColor(role, color) {
  var token = classifyColor(role, color);
  return token ? "var(--hi-" + token + ", " + color + ")" : color;
}

module.exports = {
  NAMED_COLORS: NAMED_COLORS,
  HUE_BUCKETS: HUE_BUCKETS,
  CLASSIFIED_TOKENS: CLASSIFIED_TOKENS,
  parseColor: parseColor,
  toHex: toHex,
  toCssColor: toCssColor,
  flatten: flatten,
  mix: mix,
  toHsl: toHsl,
  hueBucket: hueBucket,
  relativeLuminance: relativeLuminance,
  contrastRatio: contrastRatio,
  roleForProp: roleForProp,
  classifyColor: classifyColor,
  rewriteDeclarationValue: rewriteDeclarationValue,
  themeColor: themeColor,
};
