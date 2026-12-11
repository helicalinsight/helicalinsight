import React from "react";
import { useTranslation } from "react-i18next";
import { Tooltip } from "antd";
import {
  ApartmentOutlined,
  FileTextOutlined,
  ExperimentOutlined,
} from "@ant-design/icons";
import TutorialInfo from "../../../../common/hi-tutorial";
import { getRtlPlacement } from "../../../../../i18n/direction";

export const TOOL_BUSINESS_VIEW = "business-view";
export const TOOL_AGENT_JSON = "agent-json";
export const TOOL_DIAGNOSTICS = "diagnostics";

const TOOL_CONFIGS = [
  {
    key: TOOL_BUSINESS_VIEW,
    labelKey: "agent:BUSINESS_VIEW",
    tooltipKey: "agent:TOOL_BUSINESS_VIEW_TOOLTIP",
    icon: <ApartmentOutlined />,
    tutorialKey: "hi-agent-tool-business-view",
  },
  {
    key: TOOL_DIAGNOSTICS,
    labelKey: "agent:DIAGNOSTICS",
    tooltipKey: "agent:TOOL_DIAGNOSTICS_TOOLTIP",
    icon: <ExperimentOutlined />,
    tutorialKey: "hi-agent-tool-diagnostics",
  },
  {
    key: TOOL_AGENT_JSON,
    labelKey: "agent:MODEL_SPEC",
    tooltipKey: "agent:TOOL_MODEL_SPEC_TOOLTIP",
    icon: <FileTextOutlined />,
    tutorialKey: "hi-agent-tool-json",
  },
];

export function ToolShelf({
  activeTool,
  onSelect,
  disabledTools = {},
  disabledToolTips = {},
}) {
  const { t, i18n } = useTranslation();

  return (
    <div className="tool-shelf">
      {TOOL_CONFIGS.map((tool) => {
        const isDisabled = Boolean(disabledTools[tool.key]);
        const label = t(tool.labelKey);
        const tooltip =
          (isDisabled && disabledToolTips[tool.key]) || t(tool.tooltipKey);
        return (
          <TutorialInfo key={tool.key} elementKey={tool.tutorialKey}>
            <Tooltip title={tooltip} placement={getRtlPlacement("right", i18n.language)}>
              <span
                className={
                  isDisabled
                    ? "tool-shelf-item-wrap is-disabled"
                    : "tool-shelf-item-wrap"
                }
              >
                <button
                  type="button"
                  className={`tool-shelf-item${
                    activeTool === tool.key ? " is-active" : ""
                  }${isDisabled ? " is-disabled" : ""}`}
                  onClick={() => {
                    if (isDisabled) return;
                    onSelect(tool.key);
                  }}
                  disabled={isDisabled}
                  aria-disabled={isDisabled}
                  aria-label={label}
                >
                  <span className="tool-shelf-icon">{tool.icon}</span>
                  <span className="tool-shelf-label">{label}</span>
                </button>
              </span>
            </Tooltip>
          </TutorialInfo>
        );
      })}
    </div>
  );
}

export default ToolShelf;
