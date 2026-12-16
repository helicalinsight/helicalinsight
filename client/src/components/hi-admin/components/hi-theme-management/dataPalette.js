import colorRoles from "../../../../theme/colorRoles";
import { antdChartCategoryColors } from "../../../hi-reports/hi-viz-area/ant-charts/constants";

const { toHex, toHsl } = colorRoles;

/** Hues of the other series, in degrees from the chosen color; neighbours differ clearly. */
const HUE_STEPS = [180, 60, 240, 120, 300, 30, 210];
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const fromHsl = (h, s, l) => {
  const channel = (n) => {
    const k = (n + h / 30) % 12;
    return 255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
  };
  return toHex({ r: channel(0), g: channel(8), b: channel(4) });
};

/**
 * A complete series palette from one color: the color itself, then matching
 * hues of similar strength that stay visible on a light or dark surface.
 * Black, white and greys have no hue; the default chart colors follow them.
 */
export function paletteFromColor(color, dark = false) {
  const first = toHex(color);
  const { h, s, l } = toHsl(color);
  if (s < 0.08) return [first, ...antdChartCategoryColors.slice(0, HUE_STEPS.length)];
  const saturation = clamp(s, 0.45, 0.7);
  const lightness = dark ? clamp(l, 0.58, 0.68) : clamp(l, 0.45, 0.55);
  return [first, ...HUE_STEPS.map((step) => fromHsl((h + step) % 360, saturation, lightness))];
}

/** The palette with the color of one series replaced. */
export const replaceColor = (colors, index, color) => colors.map((current, i) => (i === index ? color : current));

const GOLDEN_ANGLE = 137.508;

/**
 * Generates a harmonious chart palette from a new primary color while
 * preserving any series slots the user has manually customized.
 */
export function harmonizePalette(currentColors = [], newPrimary, { dark = false, manualIndices = new Set() } = {}) {
  const generated = paletteFromColor(newPrimary, dark);
  const length = currentColors.length > 0 ? currentColors.length : 6;
  const { h, s, l } = toHsl(newPrimary);
  const saturation = clamp(s < 0.08 ? 0.55 : s, 0.45, 0.7);
  const lightness = dark ? clamp(l, 0.58, 0.68) : clamp(l, 0.45, 0.55);

  return Array.from({ length }, (_, index) => {
    if (index === 0) return generated[0];
    if (manualIndices.has(index) && currentColors[index]) return currentColors[index];
    if (generated[index]) return generated[index];
    const hue = (h + GOLDEN_ANGLE * index) % 360;
    return fromHsl(hue, saturation, lightness);
  });
}

/**
 * Picks the next visually distinct, harmonious color to append to a palette
 * instead of duplicating the last color.
 */
export function nextHarmoniousColor(currentColors = [], dark = false) {
  const base = currentColors[0] || "#1890ff";
  const existing = new Set(currentColors.map((c) => (toHex(c) || "").toLowerCase()));
  const candidates = paletteFromColor(base, dark);
  const unused = candidates.find((c) => !existing.has((toHex(c) || "").toLowerCase()));
  if (unused) return unused;

  const { h, s, l } = toHsl(base);
  const saturation = clamp(s < 0.08 ? 0.55 : s, 0.45, 0.7);
  const lightness = dark ? clamp(l, 0.58, 0.68) : clamp(l, 0.45, 0.55);
  for (let step = currentColors.length; step < currentColors.length + 24; step += 1) {
    const candidate = fromHsl((h + GOLDEN_ANGLE * (step + 1)) % 360, saturation, lightness);
    if (!existing.has(candidate.toLowerCase())) return candidate;
  }
  return fromHsl((h + GOLDEN_ANGLE * (currentColors.length + 1)) % 360, saturation, lightness);
}
