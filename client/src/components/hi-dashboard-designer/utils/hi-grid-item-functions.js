import { DeleteOutlined, FilterOutlined, GroupOutlined, MoreOutlined, PushpinOutlined, UngroupOutlined, RetweetOutlined } from "@ant-design/icons";
import { Tooltip } from "antd";
import { changeIsDraggableInGridItem, changeIsSelectedInGridItem, deleteGridItem, openCompactFbBrower, replaceReportId, unGroupGridItem, updateTabGridItemsLayout } from "../../../redux/actions/dashboard-designer.actions";
import i18n from "../../../i18n";

export const getMinimizedGridItemOptions = (
  { id, isOpenMode, dispatch, gridItemlayoutObj, childElement, isGrouped, children, openModeOptions, filtersGridItemsConfig, reportInfo, compType, isTabChild }
) => {
  const childrenItems = [
    ...(!isOpenMode
      ? [
        {
          key: "pintodashboard",
          label: i18n.t("dashboard:PIN"),
          tooltip: i18n.t("dashboard:PIN_TO_DASHBOARD"),
          icon: (
            <Tooltip title={i18n.t("dashboard:PIN_TO_DASHBOARD")}>
              <PushpinOutlined
                className={
                  gridItemlayoutObj?.static
                    ? "hi-icon hi-selected"
                    : "hi-icon"
                }
              />
            </Tooltip>
          ),

          onClick: () => {
            dispatch(changeIsDraggableInGridItem(id));
            if (isTabChild) {
              dispatch(updateTabGridItemsLayout({ isPinAction: true, layoutID: id }))
            }
          },
        },
        ...(childElement || compType === "tab" || Boolean(isTabChild)
          ? []
          : [
            {
              key: "itemgrouping",
              // iconTooltip: "Tag this item for grouping",
              label: i18n.t("common:GROUP"),
              icon: (
                <Tooltip title={i18n.t("dashboard:TAG_FOR_GROUPING")}>
                  <GroupOutlined
                    className={
                      isGrouped ? "hi-icon hi-selected" : "hi-icon"
                    }
                  />
                </Tooltip>
              ),
              onClick: () => {
                dispatch(changeIsSelectedInGridItem(id));
              },
            },
          ]),
        ...(children?.length > 0
          ? [
            {
              key: "itemungrouping",
              label: i18n.t("dashboard:UNGROUP"),
              iconTooltip:
                i18n.t("dashboard:UNGROUP_REPORT_ITEMS"),
              icon: (
                <Tooltip title={i18n.t("dashboard:UNGROUP_REPORT_ITEMS")}>
                  <UngroupOutlined />
                </Tooltip>
              ),
              onClick: () => {
                dispatch(unGroupGridItem(id));
              },
            },
          ]
          : []),
        ...(reportInfo &&
          reportInfo?.mode !== "filter" &&
          reportInfo?.extension === "hr"
          ? [
            {
              key: "filters",
              // tooltip: "Filters",
              label: i18n.t("dashboard:FILTERS"),

              icon: (
                <Tooltip title={i18n.t("dashboard:ADD_FILTERS")}>
                  <FilterOutlined />
                </Tooltip>
              ),
              children: filtersGridItemsConfig,
            },
          ]
          : []),
        {
          key: "remove",
          // iconTooltip: "Delete grid item",
          label: i18n.t("common:DELETE"),
          icon: (
            <Tooltip title={i18n.t("dashboard:DELETE_GRID_ITEM")}>
              <DeleteOutlined />
            </Tooltip>
          ),

          onClick: () => {
            dispatch(deleteGridItem(id));
          },
        },
        ...(compType === "dashboard-designer-component" ? [
          {
            key: "changethereport",
            label: i18n.t("dashboard:CHANGE_THE_REPORT"),
            icon: (
              <Tooltip title={i18n.t("dashboard:CHANGE_THE_REPORT")}>
                <RetweetOutlined />
              </Tooltip>
            ),

            onClick: () => {
              dispatch(openCompactFbBrower(true));
              dispatch(replaceReportId(id))
            },
          },
        ] : [])
      ]
      : []),
    ...openModeOptions,
  ]
  return [
    {
      icon: childrenItems?.length ? (
        <Tooltip title={i18n.t("common:SETTINGS")}>
          <MoreOutlined />
        </Tooltip>
      ) : null,
      children: childrenItems,
      key: "minimizedGridItemSettings",
    },
  ]
}
