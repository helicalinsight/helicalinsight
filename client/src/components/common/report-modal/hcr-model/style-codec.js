import { cloneDeep } from "lodash";

const BORDER_SIDES = ["Top", "Bottom", "Right", "Left"];
const BORDER_VALUE_PATTERN = /^(-?\d+(?:\.\d+)?)(?:px)?\s+([a-z]+)\s+(.+)$/i;

const getSideValue = (values, side) =>
  values[side] ?? values[side.toLowerCase()] ?? values[side.toUpperCase()];

const parseBorderValue = (value) => {
  if (typeof value !== "string") return undefined;
  const match = value.trim().match(BORDER_VALUE_PATTERN);
  if (!match) return undefined;
  return {
    stroke: Number(match[1]),
    style: match[2].toUpperCase(),
    color: match[3].trim(),
  };
};

const formatBorderValue = (value) => {
  if (typeof value === "string") {
    const parsed = parseBorderValue(value);
    return parsed ? formatBorderValue(parsed) : undefined;
  }
  if (!value || typeof value !== "object") return undefined;
  const stroke = value.stroke ?? 0;
  const style = String(value.style || "SOLID").toLowerCase();
  const color = String(value.color || "#000000");
  return `${stroke}px ${style} ${color}`;
};

export const encodeBorders = (borders) => {
  if (borders === undefined || borders === null) return undefined;
  if (typeof borders === "string") return borders.trim() || undefined;
  if (typeof borders !== "object") return undefined;
  const encoded = BORDER_SIDES.map((side) => {
    const value = getSideValue(borders, side);
    return value === undefined ? undefined : [side, formatBorderValue(value)];
  }).filter((entry) => entry && entry[1] !== undefined);
  if (!encoded.length) return undefined;
  if (
    encoded.length === BORDER_SIDES.length &&
    encoded.every(([, value]) => value === encoded[0][1])
  ) {
    return encoded[0][1];
  }
  return encoded.reduce((result, [side, value]) => {
    result[side.toLowerCase()] = value;
    return result;
  }, {});
};

export const decodeBorders = (borders) => {
  if (borders === undefined || borders === null) return undefined;
  if (typeof borders === "string") {
    const parsed = parseBorderValue(borders);
    if (!parsed) return undefined;
    return BORDER_SIDES.reduce((result, side) => {
      result[side] = cloneDeep(parsed);
      return result;
    }, {});
  }
  if (typeof borders !== "object") return undefined;
  const decoded = {};
  BORDER_SIDES.forEach((side) => {
    const value = getSideValue(borders, side);
    if (value === undefined) return;
    if (typeof value === "string") {
      const parsed = parseBorderValue(value);
      if (parsed) decoded[side] = parsed;
    } else if (value && typeof value === "object") {
      const parsed = cloneDeep(value);
      if (typeof parsed.style === "string") {
        parsed.style = parsed.style.toUpperCase();
      }
      decoded[side] = parsed;
    }
  });
  return Object.keys(decoded).length ? decoded : undefined;
};

export const encodePadding = (padding) => {
  if (padding === undefined || padding === null) return undefined;
  if (typeof padding === "number") return padding;
  if (typeof padding !== "object") return undefined;
  const encoded = BORDER_SIDES.map((side) => {
    const value = getSideValue(padding, side);
    return value === undefined ? undefined : [side, value];
  }).filter(Boolean);
  if (!encoded.length) return undefined;
  if (
    encoded.length === BORDER_SIDES.length &&
    encoded.every(([, value]) => value === encoded[0][1])
  ) {
    return encoded[0][1];
  }
  return encoded.reduce((result, [side, value]) => {
    result[side.toLowerCase()] = value;
    return result;
  }, {});
};

export const decodePadding = (padding) => {
  if (padding === undefined || padding === null) return undefined;
  if (typeof padding === "number") {
    return BORDER_SIDES.reduce((result, side) => {
      result[side] = padding;
      return result;
    }, {});
  }
  if (typeof padding !== "object") return undefined;
  const decoded = {};
  BORDER_SIDES.forEach((side) => {
    const value = getSideValue(padding, side);
    if (value !== undefined) decoded[side] = value;
  });
  return Object.keys(decoded).length ? decoded : undefined;
};

export const encodeLineStyle = (lineStyle) => {
  if (lineStyle === undefined || lineStyle === null) return undefined;
  if (typeof lineStyle === "string") return lineStyle.trim() || undefined;
  return formatBorderValue(lineStyle);
};

export const decodeLineStyle = (lineStyle) => {
  if (lineStyle === undefined || lineStyle === null) return undefined;
  if (typeof lineStyle === "string") return parseBorderValue(lineStyle);
  if (typeof lineStyle !== "object") return undefined;
  const decoded = cloneDeep(lineStyle);
  if (typeof decoded.style === "string") {
    decoded.style = decoded.style.toUpperCase();
  }
  return Object.keys(decoded).length ? decoded : undefined;
};

export const encodeStyleSpacing = (style = {}) => {
  const result = cloneDeep(style || {});
  if (result.borders !== undefined) {
    const borders = encodeBorders(result.borders);
    if (borders === undefined) delete result.borders;
    else result.borders = borders;
  }
  if (result.padding !== undefined) {
    const padding = encodePadding(result.padding);
    if (padding === undefined) delete result.padding;
    else result.padding = padding;
  }
  if (result.lineStyles !== undefined) {
    const lineStyles = encodeLineStyle(result.lineStyles);
    if (lineStyles === undefined) delete result.lineStyles;
    else result.lineStyles = lineStyles;
  }
  return result;
};

export const decodeStyleSpacing = (style = {}) => {
  const result = cloneDeep(style || {});
  if (result.borders !== undefined) {
    const borders = decodeBorders(result.borders);
    if (borders === undefined) delete result.borders;
    else result.borders = borders;
  }
  if (result.padding !== undefined) {
    const padding = decodePadding(result.padding);
    if (padding === undefined) delete result.padding;
    else result.padding = padding;
  }
  if (result.lineStyles !== undefined) {
    const lineStyles = decodeLineStyle(result.lineStyles);
    if (lineStyles === undefined) delete result.lineStyles;
    else result.lineStyles = lineStyles;
  }
  return result;
};
