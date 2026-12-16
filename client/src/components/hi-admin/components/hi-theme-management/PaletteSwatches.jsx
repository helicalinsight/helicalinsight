import React from "react";

/** Row of palette swatches (actual colors, value in the tooltip). */
export const PaletteSwatches = ({ colors = [], max = 10, className = "" }) => (
  <span className={`hi-theme-palette-swatches ${className}`} data-testid="hi-theme-palette-swatches">
    {colors.slice(0, max).map((color, index) => (
      <span key={`${color}-${index}`} style={{ background: color }} title={color} />
    ))}
  </span>
);

export default PaletteSwatches;
