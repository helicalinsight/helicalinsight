import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Drawer, Space, Button, Tooltip } from "antd";
import { HIPropertyPane } from "../../../common";
import { useSelector, useDispatch } from "react-redux";
import {
  LayoutOutlined,
  ShrinkOutlined,
  ArrowsAltOutlined,
} from "@ant-design/icons";
import {
  changeDrawerPosition,
  updateGridSettings,
  designerDrawerExpansion,
} from "../../../../redux/actions/dashboard-designer.actions";
import { toggleDashboardDrawer } from "../../../../redux/actions/dashboard-designer.actions";
import { getPropertyPaneItemsConfig } from "../../utils/get-property-pane-items-config";
import ThemePreview from "../theme-preview";
import {
  getGroup,
  getInfoItems,
  getInfoPanelItems,
} from "../../utils/constants";
import "./index.scss";
import { appActions, refreshDashboard } from "../../../../redux/actions";
import { fallsInBreakpoint, getComponentHeight, getComponentWidth, handleDashboardDesignerKeyPress } from "../../utils/common-functions";
import notify from "../../../hi-notifications/notify";
import { getRtlPlacement } from "../../../../i18n/direction";

const HIDashboardDrawer = (designerProps = {}) => {
  const { t, i18n } = useTranslation();
  const { setRefresh } = designerProps
  // variables
  const applyRef = useRef(null)
  const resetRef = useRef(null)
  const searchRef = useRef(null)
  const [applySyncToken, setApplySyncToken] = useState(0)
  const dispatch = useDispatch();
  const dashboardDrawerStatus = useSelector(
    (state) => state.designer.present.dashboardDrawerStatus
  );
  const gridSettingsData = useSelector(
    (state) => state.designer.present.gridSettings
  );
  const designerSettingsData = useSelector(
    (state) => state.designer.present.designerSettings
  );
  const groupId = useSelector((state) => state.designer.present.groupId);
  const colsValues = gridSettingsData.find(
    (item) => item.key === "columns"
  ).values;
  const breakpointsValues = gridSettingsData.find(
    (item) => item.key === "breakpoints"
  ).values;
  const expandDrawer = useSelector(
    (state) => state.designer.present.expandDesignerDrawers
  );
  const keysPressed = useSelector((state) => state.app.keysPressed);
  const altTriggered = useSelector((state) => state.app.altTriggered);
  let group = getGroup({ type: "grid", dispatch });
  const infoItems = getInfoItems({ type: "grid" });
  const columnsInfos = infoItems.find(i => i.key === "columns");
  const breakpointsInfos = infoItems.find(i => i.key === "breakpoints");

  if(columnsInfos && breakpointsInfos){
    const width = getComponentWidth("hi-dashboard", 217);
    const height = getComponentHeight("hi-dashboard", 210);
    const heightWidth = t("dashboard:GRID_DIMENSIONS_INFO", { width, height });
    columnsInfos.infos.push(heightWidth);
    breakpointsInfos.infos.push(heightWidth);
  }
  const infoPanelItems = getInfoPanelItems({ type: "grid" });
  const [
    headerItems,
    shadowItems,
    backgroundItems,
    borderItems,
    htmlItems,
    cssItems,
    jsItems,
    gridItems,
    // The util returns one array per entry in `type`, in the same order.
    // Columns/breakpoints are rendered manually above, so skip their slots.
    , // columns
    , // breakpoints
    themeItems,
  ] = getPropertyPaneItemsConfig({
    array: gridSettingsData,
    type: [
      "header",
      "shadow",
      "background",
      "border",
      "html",
      "css",
      "javascript",
      "grid",
      // Keep the responsive columns/breakpoints groups: the theme port must not
      // drop them from the dashboard settings panel.
      "columns",
      "breakpoints",
      "theme",
    ],
  });
  const [parameterItems] = getPropertyPaneItemsConfig({
    array: designerSettingsData,
    type: ["parameters"],
  });
  const screenLabelMap = {
    lg: { label: t("dashboard:LARGE_SCREENS"), tooltip: t("dashboard:LARGE_SCREENS_TOOLTIP") },
    md: { label: t("dashboard:MEDIUM_SCREENS"), tooltip: t("dashboard:MEDIUM_SCREENS_TOOLTIP") },
    sm: { label: t("dashboard:SMALL_SCREENS"), tooltip: t("dashboard:SMALL_SCREENS_TOOLTIP") },
    xs: { label: t("dashboard:EXTRA_SMALL_SCREENS"), tooltip: t("dashboard:EXTRA_SMALL_SCREENS_TOOLTIP") },
    xxs: { label: t("dashboard:EXTRA_EXTRA_SMALL_SCREENS"), tooltip: t("dashboard:EXTRA_EXTRA_SMALL_SCREENS_TOOLTIP") },
  };
  let items = [
    ...breakpointsValues.map((item) => ({
      key: item.key,
      label: screenLabelMap[item.key]?.label || item.name,
      tooltip: screenLabelMap[item.key]?.tooltip || item.tooltip,
      value: item?.value ? item.value : 2,
      putAsterisk: fallsInBreakpoint(breakpointsValues, getComponentWidth("hi-dashboard", 217)) === item.key,
      elementType: "InputNumber",
      groupId: "breakpoints",
    })),
    ...colsValues.map((item) => ({
      key: item.key,
      label: screenLabelMap[item.key]?.label || item.name,
      tooltip: screenLabelMap[item.key]?.tooltip || item.tooltip,
      value: item?.value ? item.value : 2,
      putAsterisk: fallsInBreakpoint(breakpointsValues, getComponentWidth("hi-dashboard", 217)) === item.key,
      elementType: "InputNumber",
      groupId: "columns",
    })),
    ...headerItems,
    ...shadowItems,
    ...backgroundItems,
    ...borderItems,
    ...htmlItems,
    ...cssItems,
    ...jsItems,
    ...parameterItems,
    ...gridItems,
    ...themeItems,
  ];
  const drawerPositions = useSelector(
    (state) => state.designer.present.drawerPositions
  );
  const currentDrawerPosition = useSelector(
    (state) => state.designer.present.currentDrawerPosition
  );
  const visible = useSelector(
    (state) => state.designer.present.dashboardDrawerStatus
  );

  // functions

  const onClose = () => {
    dispatch(toggleDashboardDrawer(false));
  };

  // const getData = ({ value, key, groupId }) => {
  //   console.log({ value, key, groupId });
  //   setItemsData((prevItems) => {
  //     return prevItems.map((item) => {
  //       if (item.groupId === groupId && item.key === key) {
  //         item.value = value;
  //       }
  //       return item;
  //     });
  //   });
  //   // if (groupId === "parameters") {
  //   //   dispatch(updateDesignerSettings({ key, value, groupId }));
  //   // } else {
  //   //   dispatch(updateGridSettings({ key, value, groupId }));
  //   // }
  // };
  // shortcut logic
  const currentSCLocation = useSelector((state) => state.app.currentSCLocation);



  useEffect(() => {
    handleDashboardDesignerKeyPress({
      dispatch,
      keysPressed,
      altTriggered,
      currentSCLocation,
      setRefresh,
      propertyPaneRefs: { applyRef, resetRef, searchRef }
    });
  }, [keysPressed]);

  const getDataOnApply = (itemsData) => {
    const currentThemeValues =
      gridSettingsData.find((item) => item.key === "theme")?.values || {};
    const normaliseDensity = (value) => (value === "none" ? "" : value || "");
    const nextTheme = itemsData.find(
      (item) => item.groupId === "theme" && item.key === "appliedTheme"
    )?.value;
    const nextDensity = itemsData.find(
      (item) => item.groupId === "theme" && item.key === "density"
    )?.value;
    const themeChanged =
      nextTheme !== undefined
      && nextTheme !== (currentThemeValues.appliedTheme || "");
    const densityChanged =
      nextDensity !== undefined
      && normaliseDensity(nextDensity) !== normaliseDensity(currentThemeValues.density);

    dispatch(updateGridSettings(itemsData));
    // Theme and density re-style/re-lay out the tiles; let the dashboard refresh
    // its content once the new settings are stored.
    if (themeChanged || densityChanged) {
      dispatch(refreshDashboard());
    }
    // Density applies extra grid values in the reducer; refresh the open form
    // from the updated settings instead of waiting for the drawer to reopen.
    setApplySyncToken((token) => token + 1);
  };

  const handleCodeEditorsReset = ({ groupId, itemsRef, itemsData }) => {
    // code for throwing residue warning
    // reset issue
    const condition = !itemsRef?.current.find(item => item.groupId === groupId && item.key === "enable")?.value

    const codeEditorsCondition = (groupId === "html" || groupId === "css" || groupId === "javascript") && condition
    if (codeEditorsCondition) {
      notify(dispatch).warning({ message: t("dashboard:RESET_RESIDUE_WARNING") })
    }
  }



  //rendering

  return (
    <Drawer
      title={<span className="hi-drawer-title">{t("dashboard:DASHBOARD_SETTINGS")}</span>}
      placement={getRtlPlacement(drawerPositions[currentDrawerPosition], i18n.language)}
      mask
      width={expandDrawer ? "90%" : "35%"}
      className="hi-dashboard-drawer"
      onClose={onClose}
      visible={visible}
      extra={
        <Space>
          <Tooltip title={t("dashboard:CHANGE_LAYOUT")}>
            <Button
              icon={<LayoutOutlined />}
              className="hi-icon"
              type="text"
              onClick={() => {
                dispatch(changeDrawerPosition());
              }}
            />
          </Tooltip>
          {expandDrawer ? (
            <Tooltip title={t("dashboard:SHRINK_DRAWER")}>
              <Button
                icon={<ShrinkOutlined />}
                className="hi-icon"
                type="text"
                onClick={() => {
                  dispatch(designerDrawerExpansion());
                }}
              />
            </Tooltip>
          ) : (
            <Tooltip title={t("dashboard:EXPAND_DRAWER")}>
              <Button
                icon={<ArrowsAltOutlined />}
                className="hi-icon"
                type="text"
                onClick={() => {
                  dispatch(designerDrawerExpansion());
                }}
              />
            </Tooltip>
          )}
        </Space>
      }
    >
      {visible && (
        <HIPropertyPane
          infoPanelItems={infoPanelItems}
          infoItems={infoItems}
          groupId={groupId}
          group={group}
          items={items}
          syncToken={applySyncToken}
          onReset={handleCodeEditorsReset}
          getData={() => { }}
          showApply={true}
          getDataOnApply={getDataOnApply}
          renderGroupExtra={({ groupId: currentGroup, items: paneItems }) => {
            if (currentGroup !== "theme") return null;
            const appliedTheme = paneItems.find(
              (item) => item?.groupId === "theme" && item?.key === "appliedTheme"
            )?.value;
            return <ThemePreview themeRef={appliedTheme || ""} />;
          }}
          config={{ dashboardDrawerStatus }}
          keysPressed={keysPressed}
          altTriggered={altTriggered}
          shortCutConfig={{
            apply: {
              ref: applyRef,
              scLocation: "DD",
              text: "A"
            },
            reset: {
              ref: resetRef,
              scLocation: "DD",
              text: "R"
            },
            search: {
              ref: searchRef,
              scLocation: "DD",
              text: "Q"
            }
          }}
        />
      )}
    </Drawer>
  );
};
export { HIDashboardDrawer };
