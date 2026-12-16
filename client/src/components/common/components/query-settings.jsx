import { SettingOutlined } from "@ant-design/icons";
import { Checkbox, Dropdown, Tooltip } from "antd";
import { useTranslation } from "react-i18next";
import { themeColor } from "../../../theme/themeStyle";

const QuerySettings = ({
  enableLimit = true,
  onEnableLimitChange = () => {},
  disabled = false,
}) => {
  const { t } = useTranslation();
  return (
    <Dropdown
      trigger={["click"]}
      placement="bottomRight"
      disabled={disabled}
      overlay={
        <div
          style={{
            background: themeColor("bg", "#fff"),
            padding: "8px 12px",
            boxShadow: "0 2px 8px rgba(0,0,0,0.15)",
            borderRadius: 4,
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <Tooltip
            title={
              <div>
                <div>
                  {t("settings:QUERY_LIMIT_ENABLED_TOOLTIP")}
                </div>
                <div style={{ marginTop: 4 }}>
                  {t("settings:QUERY_LIMIT_DISABLED_TOOLTIP")}
                </div>
              </div>
            }
            placement="left"
          >
            <Checkbox
              checked={enableLimit}
              onChange={(e) => onEnableLimitChange(e.target.checked)}
            >
              {t("settings:ENABLE_LIMIT")}
            </Checkbox>
          </Tooltip>
        </div>
      }
    >
      <SettingOutlined
        style={{
          fontSize: 16,
          cursor: disabled ? "not-allowed" : "pointer",
          marginInlineStart: 8,
          opacity: disabled ? 0.5 : 1,
        }}
        title={t("settings:QUERY_SETTINGS")}
      />
    </Dropdown>
  );
};

export default QuerySettings;
