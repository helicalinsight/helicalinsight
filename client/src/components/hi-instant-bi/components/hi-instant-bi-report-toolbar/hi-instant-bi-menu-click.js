import { Tooltip } from "antd";
import { EditOutlined } from "@ant-design/icons";
import i18n from "../../../../i18n";

export const getInstantBIToolbarOptions = () => {
  return [
    {
      key: "edit",
      tooltip: i18n.t("instantBi:EDIT_THE_REPORT"),
      icon: (
        <Tooltip title={i18n.t("instantBi:GO_TO_DRAG_AND_DROP_MODE")} placement="right">
          <EditOutlined
          //   className={
          //     gridItemlayoutObj?.static ? "hi-icon hi-selected" : "hi-icon"
          //   }
          />
        </Tooltip>
      ),
    },
  ];
};
