import React, { useEffect, useState } from "react";
import { Button, Input, Popover, Tag, Tooltip } from "antd";
import { CloseCircleOutlined } from "@ant-design/icons";
import { SketchPicker } from "react-color";
import { labelWithInfo } from "../../../common/ui-generator";
import colorRoles from "../../../../theme/colorRoles";

const { parseColor, toCssColor, toHex } = colorRoles;

const FULL_HEX = /^#[0-9a-f]{6}$/i;

/**
 * Color input used by the theme builders: swatch + react-color SketchPicker
 * (same picker as the report property pane) + free-text CSS color.
 * With `allowEmpty`, the value can be cleared (null = automatic color).
 * With `resolvedValue`, an empty/automatic field displays its actual resolved
 * color in the swatch, initializes the picker with that color, and shows a
 * subtle "Auto" badge to distinguish inherited colors from manual selections.
 * `description` is shown as the information tooltip of the label.
 * With `opaque`, colors have no transparency and a typed color is used once
 * it is complete (six hex digits, Enter or leaving the field), because it is
 * applied to the whole application straight away.
 */
const ColorField = ({
  id,
  label,
  description,
  value,
  resolvedValue = null,
  onChange,
  invalid,
  extra,
  disabled = false,
  allowEmpty = false,
  opaque = false,
  emptyLabel,
  clearLabel,
}) => {
  const [text, setText] = useState(value || "");

  const normalize = opaque ? toHex : toCssColor;

  useEffect(() => {
    // Keep what is being typed while it means the same color ("#FF0066").
    setText((current) => (value && normalize(current) === normalize(value) ? current : value || ""));
  }, [value, normalize]);

  const empty = !value;
  const effectiveColor = empty ? resolvedValue : value;
  const resolvedHex = resolvedValue ? toHex(resolvedValue) || resolvedValue : null;
  const pickerColor = parseColor(effectiveColor) || { r: 0, g: 0, b: 0, a: 1 };
  const showAutoBadge = Boolean(allowEmpty && empty && resolvedValue);

  const commitText = (next) => {
    setText(next);
    if (allowEmpty && !String(next).trim()) {
      onChange(null);
      return;
    }
    if (opaque && !FULL_HEX.test(next)) return;
    const css = normalize(next);
    if (css) onChange(css);
  };

  const finishText = () => {
    if (!opaque) return;
    const css = normalize(text);
    setText(css || value || "");
    if (css && css !== normalize(value)) onChange(css);
  };

  const picker = (
    <SketchPicker
      color={pickerColor}
      disableAlpha={opaque}
      onChange={(color) => {
        const { r, g, b, a } = color.rgb || {};
        const css = normalize({ r, g, b, a: a == null ? 1 : a });
        if (css) onChange(css);
      }}
    />
  );

  return (
    <div className={`hi-theme-color-field${invalid ? " hi-theme-color-field-invalid" : ""}`}>
      <label className="hi-theme-color-field-label" htmlFor={id}>
        <span>{labelWithInfo(label, description)}</span>
        {showAutoBadge && (
          <Tooltip title="Inherited automatically from the active theme. Pick or enter a color to customize.">
            <Tag className="hi-theme-auto-badge" data-testid={`hi-theme-auto-${id}`}>
              Auto
            </Tag>
          </Tooltip>
        )}
      </label>
      <div className="hi-theme-color-field-control">
        <Popover content={picker} trigger={disabled ? [] : ["click"]} placement="bottomLeft" overlayClassName="hi-theme-color-popover">
          <button
            type="button"
            className={`hi-theme-color-swatch${empty && !resolvedValue ? " hi-theme-color-swatch-empty" : ""}`}
            style={effectiveColor ? { background: effectiveColor } : undefined}
            aria-label={label}
            disabled={disabled}
            data-testid={`hi-theme-swatch-${id}`}
          />
        </Popover>
        <Input
          id={id}
          size="small"
          value={text}
          disabled={disabled}
          placeholder={allowEmpty ? (resolvedHex ? resolvedHex.toUpperCase() : emptyLabel) : undefined}
          status={invalid || (text && !parseColor(text)) ? "error" : undefined}
          onChange={(e) => commitText(e.target.value)}
          onBlur={finishText}
          onPressEnter={finishText}
          className={`hi-theme-color-input${!empty ? " hi-theme-color-input-custom" : ""}`}
          spellCheck={false}
        />
        {allowEmpty && !empty && !disabled && (
          <Tooltip title={clearLabel}>
            <Button
              size="small"
              type="text"
              icon={<CloseCircleOutlined />}
              aria-label={clearLabel}
              onClick={() => onChange(null)}
              data-testid={`hi-theme-clear-${id}`}
            />
          </Tooltip>
        )}
      </div>
      {extra}
    </div>
  );
};

export default ColorField;
