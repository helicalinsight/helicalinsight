import { fallsInBreakpoint, getComponentHeight, getComponentWidth } from "./common-functions";
import { getGridItem } from "./recursive-functions";
import {
  DEFAULT_DASHBOARD_THEME,
  getCurrentDashboardDensity,
  listDashboardDensityOptions,
  listDashboardThemeGroups,
} from "./dashboard-template-catalog";
import i18n from "../../../i18n";

export const getPropertyPaneItemsConfig = ({
  array,
  id,
  compType,
  type,
  getGridItemLayoutObj,
}) => {
  let data = array;
  let headerValues;
  let shadowValues;
  let backgroundValues;
  let borderValues;
  let htmlValues;
  let cssValues;
  let jsValues;
  let parameterValues;
  let gridValues;
  let settingsValues;
  let editValues;
  let container;
  let columnValues;
  let breakpointValues;
  let themeValues;
  if (id) {
    data = data ? getGridItem(data, id) : null;
    container = "grid-item";
    headerValues = data?.gridItemConfig?.find(
      (item) => item.key === "header"
    )?.values;
    shadowValues = data?.gridItemConfig?.find(
      (item) => item.key === "shadow"
    )?.values;
    backgroundValues = data?.gridItemConfig?.find(
      (item) => item.key === "background"
    )?.values;
    borderValues = data?.gridItemConfig?.find(
      (item) => item.key === "border"
    )?.values;
    htmlValues = data?.gridItemConfig?.find(
      (item) => item.key === "html"
    )?.values;
    cssValues = data?.gridItemConfig?.find(
      (item) => item.key === "css"
    )?.values;
    jsValues = data?.gridItemConfig?.find(
      (item) => item.key === "javascript"
    )?.values;
    settingsValues = data?.gridItemConfig?.find(
      (item) => item.key === "griditemsettings"
    )?.values;
    editValues = data?.gridItemConfig?.find(
      (item) => item.key === "edit"
    )?.values;
    gridValues = data?.gridItemConfig?.find(
      (item) => item.key === "grid"
    )?.values;
    columnValues = data?.gridItemConfig?.find(
      (item) => item.key === "columns"
    )?.values;
    breakpointValues = data?.gridItemConfig?.find(
      (item) => item.key === "breakpoints"
    )?.values;
    themeValues = data?.gridItemConfig?.find(
      (item) => item.key === "theme"
    )?.values;
    //  = data?.gridItemConfig?.find(
    //   (italignmentValuesem) => item.key === "alignment"
    // )?.values;
  } else {
    container = "dashboard";
    headerValues = data.find((item) => item.key === "header")?.values;
    shadowValues = data.find((item) => item.key === "shadow")?.values;
    backgroundValues = data.find((item) => item.key === "background")?.values;
    borderValues = data.find((item) => item.key === "border")?.values;
    htmlValues = data.find((item) => item.key === "html")?.values;
    cssValues = data.find((item) => item.key === "css")?.values;
    jsValues = data.find((item) => item.key === "javascript")?.values;
    parameterValues = data.find((item) => item.key === "parameters")?.values;
    gridValues = data.find((item) => item.key === "grid")?.values;
    columnValues = data.find((item) => item.key === "columns")?.values;
    breakpointValues = data.find((item) => item.key === "breakpoints")?.values;
    themeValues = data.find((item) => item.key === "theme")?.values;
  }
  const containerLabel = container === "grid-item"
    ? i18n.t("dashboard:GRID_ITEM_LOWER")
    : i18n.t("dashboard:DASHBOARD_LOWER");
  return type.map((item) => {
    switch (item) {
      case "header":
        return [
          {
            key: "enable",
            label: i18n.t("dashboard:ENABLE"),
            value: headerValues?.enable,
            elementType: "Switch",
            groupId: "header",
            tooltip: i18n.t("dashboard:ENABLE_DISABLE_TOOLTIP"),
          },
          {
            key: "title",
            label: i18n.t("common:TITLE"),
            placeholder:
              !headerValues?.placeholder ||
              headerValues?.placeholder === "Edit/Add your header content here"
                ? i18n.t("dashboard:HEADER_CONTENT_PLACEHOLDER")
                : headerValues?.placeholder,
            value: headerValues?.title,
            customColor:headerValues?.customColor,
            elementType: "TextEditor",
            groupId: "header",
            tooltip: i18n.t("dashboard:SET_TITLE_PROPERTY"),
          },
          {
            key: "link",
            label: i18n.t("dashboard:LINK"),
            value: headerValues?.link,
            elementType: "Input",
            groupId: "header",
            tooltip: i18n.t("dashboard:SET_LINK_TOOLTIP"),
          },
          {
            key: "backgroundColor",
            label: i18n.t("dashboard:BACKGROUND_COLOR"),
            value: headerValues?.backgroundColor,
            elementType: "ColorPicker",
            groupId: "header",
            tooltip: i18n.t("dashboard:SET_BACKGROUND_COLOR"),
          },
          {
            key: "customColor",
            label: i18n.t("common:COLOR"),
            value: headerValues?.customColor,
            elementType: "ColorPicker",
            groupId: "header",
            tooltip: i18n.t("dashboard:CUSTOM_COLOR_TOOLTIP"),
          },
          ...(container === "grid-item"
            ? [
              {
                key: "enableTooltip",
                label: i18n.t("dashboard:ENABLE_TOOLTIP"),
                value: headerValues?.enableTooltip,
                elementType: "Switch",
                groupId: "header",
                tooltip: i18n.t("dashboard:ENABLE_TOOLTIP"),
              },
              {
                key: "tooltipText",
                label: i18n.t("dashboard:TOOLTIP_TEXT"),
                value: headerValues?.tooltipText,
                elementType:"Input",
                groupId: "header",
                tooltip: i18n.t("dashboard:SET_TOOLTIP_TEXT"),
              },
              ]
            : []),
           
        ];
      case "shadow":
        return [
          {
            key: "enable",
            label: i18n.t("dashboard:ENABLE"),
            value: shadowValues?.enable,
            elementType: "Switch",
            groupId: "shadow",
            tooltip: i18n.t("dashboard:ENABLE_DISABLE_TOOLTIP"),
          },
          {
            key: "xOffset",
            label: i18n.t("dashboard:X_OFFSET"),
            value: shadowValues?.xOffset,
            elementType: "InputNumber",
            groupId: "shadow",
            tooltip: i18n.t("dashboard:X_OFFSET_TOOLTIP", { container: containerLabel }),
          },
          {
            key: "yOffset",
            label: i18n.t("dashboard:Y_OFFSET"),
            value: shadowValues?.yOffset,
            elementType: "InputNumber",
            groupId: "shadow",
            tooltip: i18n.t("dashboard:Y_OFFSET_TOOLTIP", { container: containerLabel }),
          },
          {
            key: "blur",
            label: i18n.t("dashboard:BLUR"),
            value: shadowValues?.blur,
            elementType: "InputNumber",
            groupId: "shadow",
            tooltip: i18n.t("dashboard:BLUR_TOOLTIP", { container: containerLabel }),
          },
          {
            key: "spread",
            label: i18n.t("dashboard:SPREAD"),
            value: shadowValues?.spread,
            elementType: "InputNumber",
            groupId: "shadow",
            tooltip: i18n.t("dashboard:SPREAD_TOOLTIP", { container: containerLabel }),
          },
          {
            key: "color",
            label: i18n.t("common:COLOR"),
            value: shadowValues?.color,
            elementType: "ColorPicker",
            groupId: "shadow",
            tooltip: i18n.t("dashboard:SHADOW_COLOR_TOOLTIP", { container: containerLabel }),
          },
        ];
      case "background":
        return [
          {
            key: "enable",
            label: i18n.t("dashboard:ENABLE"),
            value: backgroundValues?.enable,
            elementType: "Switch",
            groupId: "background",
            tooltip: i18n.t("dashboard:ENABLE_DISABLE_TOOLTIP"),
          },
          {
            key: "backgroundColor",
            label: i18n.t("common:COLOR"),
            value: backgroundValues?.backgroundColor,
            elementType: "ColorPicker",
            groupId: "background",
            tooltip: i18n.t("dashboard:BACKGROUND_COLOR_TOOLTIP", { container: containerLabel }),
          },
          {
            key: "image",
            label: i18n.t("dashboard:IMAGE"),
            value: backgroundValues?.image,
            elementType: "Input",
            groupId: "background",
            tooltip: i18n.t("dashboard:BACKGROUND_IMAGE_TOOLTIP", { container: containerLabel }),
          },
          {
            key: "opacity",
            label: i18n.t("dashboard:OPACITY"),
            min: 0,
            max: 100,
            step: 1,
            value: backgroundValues?.opacity,
            elementType: "Slider",
            groupId: "background",
            tooltip: i18n.t("dashboard:OPACITY_TOOLTIP"),
          },
          {
            key: "backgroundSize",
            label: i18n.t("dashboard:IMAGE_SIZE"),
            values: [
              { key: "auto", label: i18n.t("common:AUTO") },
              { key: "contain", label: i18n.t("dashboard:CONTAIN") },
              { key: "cover", label: i18n.t("dashboard:COVER") },
              { key: "initial", label: i18n.t("dashboard:INITIAL") },
              { key: "inherit", label: i18n.t("dashboard:INHERIT") },
            ],
            value: backgroundValues?.backgroundSize,
            elementType: "Select",
            groupId: "background",
            tooltip: i18n.t("dashboard:BACKGROUND_IMAGE_SIZE_TOOLTIP", { container: containerLabel }),
          },
          {
            key: "backgroundRepeat",
            label: i18n.t("dashboard:IMAGE_REPEAT"),
            values: [
              { key: "repeat", label: i18n.t("dashboard:REPEAT") },
              { key: "repeat-x", label: i18n.t("dashboard:REPEAT_X") },
              { key: "repeat-y", label: i18n.t("dashboard:REPEAT_Y") },
              { key: "no-repeat", label: i18n.t("dashboard:NO_REPEAT") },
              { key: "initial", label: i18n.t("dashboard:INITIAL") },
              { key: "inherit", label: i18n.t("dashboard:INHERIT") },
              { key: "space", label: i18n.t("dashboard:SPACE") },
              { key: "round", label: i18n.t("dashboard:ROUND") },
            ],
            value: backgroundValues?.backgroundRepeat,
            elementType: "Select",
            groupId: "background",
            tooltip: i18n.t("dashboard:BACKGROUND_IMAGE_REPEAT_TOOLTIP", { container: containerLabel }),
          },
        ];
      case "border":
        return [
          {
            key: "enable",
            label: i18n.t("dashboard:ENABLE"),
            value: borderValues?.enable,
            elementType: "Switch",
            groupId: "border",
            tooltip: i18n.t("dashboard:ENABLE_DISABLE_TOOLTIP"),
          },
          {
            key: "borderWidth",
            label: i18n.t("dashboard:BORDER_WIDTH"),
            value: borderValues?.borderWidth,
            elementType: "InputNumber",
            groupId: "border",
            tooltip: i18n.t("dashboard:BORDER_WIDTH_TOOLTIP", { container: containerLabel }),
          },
          {
            key: "borderStyle",
            label: i18n.t("dashboard:BORDER_STYLE"),
            values: [
              { key: "dotted", label: i18n.t("dashboard:DOTTED") },
              { key: "dashed", label: i18n.t("dashboard:DASHED") },
              { key: "solid", label: i18n.t("dashboard:SOLID") },
              { key: "double", label: i18n.t("dashboard:DOUBLE") },
              { key: "groove", label: i18n.t("dashboard:GROOVE") },
              { key: "ridge", label: i18n.t("dashboard:RIDGE") },
              { key: "inset", label: i18n.t("dashboard:INSET") },
              { key: "outset", label: i18n.t("dashboard:OUTSET") },
              { key: "none", label: i18n.t("common:NONE") },
              { key: "hidden", label: i18n.t("dashboard:HIDDEN") },
            ],
            value: borderValues?.borderStyle,
            elementType: "Select",
            groupId: "border",
            tooltip: i18n.t("dashboard:BORDER_STYLE_TOOLTIP", { container: containerLabel }),
          },
          {
            key: "color",
            label: i18n.t("common:COLOR"),
            value: borderValues?.color,
            elementType: "ColorPicker",
            groupId: "border",
            tooltip: i18n.t("dashboard:BORDER_COLOR_TOOLTIP", { container: containerLabel }),
          },
          {
            key: "borderPosition",
            label: i18n.t("dashboard:BORDER_POSITION"),
            values: [
              { key: "border", label: i18n.t("dashboard:ALL_SIDES") },
              { key: "borderTop", label: i18n.t("common:TOP") },
              { key: "borderLeft", label: i18n.t("common:LEFT") },
              { key: "borderBottom", label: i18n.t("common:BOTTOM") },
              { key: "borderRight", label: i18n.t("common:RIGHT") },
            ],
            value: borderValues?.borderPosition,
            elementType: "Select",
            multiSelect: true,
            groupId: "border",
            tooltip: i18n.t("dashboard:BORDER_POSITION_TOOLTIP", { container: containerLabel }),
          },
          {
            key: "borderRadius",
            label: i18n.t("dashboard:BORDER_RADIUS"),
            value: borderValues?.borderRadius,
            elementType: "InputNumber",
            groupId: "border",
            tooltip: i18n.t("dashboard:BORDER_RADIUS_TOOLTIP", { container: containerLabel }),
          },
        ];
      case "html":
        return [
          {
            key: "enable",
            label: i18n.t("dashboard:ENABLE"),
            value: htmlValues?.enable,
            elementType: "Switch",
            groupId: "html",
            tooltip: i18n.t("dashboard:ENABLE_DISABLE_TOOLTIP"),
          },
          {
            key: "value",
            label: i18n.t("dashboard:HTML_EDITOR"),
            mode: "xml",
            value: htmlValues?.value,
            elementType: "CodeEditor",
            groupId: "html",
            tooltip: i18n.t("dashboard:ADD_HTML_TO_CONTAINER", { container: containerLabel }),
          },
        ];
      case "css":
        return [
          {
            key: "enable",
            label: i18n.t("dashboard:ENABLE"),
            value: cssValues?.enable,
            elementType: "Switch",
            groupId: "css",
            tooltip: i18n.t("dashboard:ENABLE_DISABLE_TOOLTIP"),
          },
          {
            key: "value",
            label: i18n.t("dashboard:CSS_EDITOR"),
            mode: "css",
            value: cssValues?.value,
            elementType: "CodeEditor",
            groupId: "css",
            tooltip: i18n.t("dashboard:ADD_CSS_TO_CONTAINER", { container: containerLabel }),
          },
        ];
      case "javascript":
        return [
          {
            key: "enable",
            label: i18n.t("dashboard:ENABLE"),
            value: jsValues?.enable,
            elementType: "Switch",
            groupId: "javascript",
            tooltip: i18n.t("dashboard:ENABLE_DISABLE_TOOLTIP"),
          },
          {
            key: "value",
            label: i18n.t("dashboard:JS_EDITOR"),
            mode: "javascript",
            showJSDrawerIcon: container === "dashboard" || ["tab","text","image"].includes(compType),
            isDashboard: container === "dashboard",
            value: jsValues?.value,
            elementType: "CodeEditor",
            groupId: "javascript",
            tooltip: i18n.t("dashboard:ADD_JS_TO_CONTAINER", { container: containerLabel }),
          },
        ];
      case "parameters":
        return [
          {
            key: "enable",
            label: i18n.t("dashboard:ENABLE"),
            value: parameterValues?.enable,
            elementType: "Switch",
            groupId: "parameters",
            tooltip: i18n.t("dashboard:ENABLE_DISABLE_FILTER_PANE"),
          },
          {
            key: "orientation",
            label: i18n.t("dashboard:ORIENTATION"),
            value: parameterValues?.orientation,
            values: [
              { key: "top", label: i18n.t("common:TOP") },
              { key: "bottom", label: i18n.t("common:BOTTOM") },
              { key: "left", label: i18n.t("common:LEFT") },
              { key: "right", label: i18n.t("common:RIGHT") },
            ],
            elementType: "Radio",
            groupId: "parameters",
            tooltip: i18n.t("dashboard:FILTER_PANE_ORIENTATION_TOOLTIP"),
          },
          {
            key: "enableApplyButton",
            label: i18n.t("dashboard:ENABLE_APPLY_BUTTON"),
            value: parameterValues?.enableApplyButton,
            elementType: "Switch",
            groupId: "parameters",
            tooltip: i18n.t("dashboard:ENABLE_APPLY_BUTTON_TOOLTIP"),
          },
           {
            key: "closeOnApply",
            label: i18n.t("dashboard:CLOSE_ON_APPLY"),
            value: parameterValues?.closeOnApply,
            elementType: "Switch",
            groupId: "parameters",
            tooltip: i18n.t("dashboard:CLOSE_ON_APPLY_TOOLTIP"),
          },
          {
            key: "floatingFilter",
            label: i18n.t("dashboard:FREE_FLOAT"),
            value: parameterValues?.floatingFilter,
            elementType: "Switch",
            groupId: "parameters",
            tooltip: i18n.t("dashboard:FREE_FLOAT_TOOLTIP"),
          },
        ];
      case "grid":
        return [
          {
            key: "autoSize",
            label: i18n.t("dashboard:AUTO_SIZE"),
            value: gridValues?.autoSize,
            elementType: "Switch",
            groupId: "grid",
            tooltip: i18n.t("dashboard:AUTO_SIZE_TOOLTIP"),
          },
          {
            key: "isDraggable",
            label: i18n.t("dashboard:DRAGGABLE_GRID_ITEMS"),
            value: gridValues?.isDraggable,
            elementType: "Switch",
            groupId: "grid",
          },
          {
            key: "compactType",
            label: i18n.t("dashboard:COMPACT_TYPE"),
            value: gridValues?.compactType,
            values: [
              { key: "vertical", label: i18n.t("dashboard:VERTICAL") },
              { key: "horizontal", label: i18n.t("dashboard:HORIZONTAL") },
              { key: null, label: i18n.t("dashboard:FREE") },
            ],
            elementType: "Radio",
            groupId: "grid",
            tooltip: i18n.t("dashboard:COMPACT_TYPE_TOOLTIP"),
          },
          {
            key: "rowHeight",
            label: i18n.t("dashboard:ROW_HEIGHT"),
            value: gridValues?.rowHeight,
            elementType: "InputNumber",
            groupId: "grid",
            tooltip: i18n.t("dashboard:ROW_HEIGHT_TOOLTIP"),
          },

          {
            key: "preventCollision",
            label: i18n.t("dashboard:PREVENT_COLLISION"),
            value: gridValues?.preventCollision,
            elementType: "Switch",
            groupId: "grid",
            tooltip: i18n.t("dashboard:PREVENT_COLLISION_TOOLTIP"),
          },
          {
            key: "horizontalMargin",
            label: i18n.t("dashboard:HORIZONTAL_MARGIN"),
            value: gridValues?.horizontalMargin,
            elementType: "InputNumber",
            groupId: "grid",
            tooltip: i18n.t("dashboard:HORIZONTAL_MARGIN_TOOLTIP"),
          },
          {
            key: "verticalMargin",
            label: i18n.t("dashboard:VERTICAL_MARGIN"),
            value: gridValues?.verticalMargin,
            elementType: "InputNumber",
            groupId: "grid",
            tooltip: i18n.t("dashboard:VERTICAL_MARGIN_TOOLTIP"),
          },
          {
            key: "containerMarginHorizontal",
            label: i18n.t("dashboard:CONTAINER_MARGIN_HORIZONTAL"),
            value: gridValues?.containerMarginHorizontal,
            elementType: "InputNumber",
            groupId: "grid",
            tooltip: i18n.t("dashboard:CONTAINER_MARGIN_HORIZONTAL_TOOLTIP"),
          },
          {
            key: "containerMarginVertical",
            label: i18n.t("dashboard:CONTAINER_MARGIN_VERTICAL"),
            value: gridValues?.containerMarginVertical,
            elementType: "InputNumber",
            groupId: "grid",
            tooltip: i18n.t("dashboard:CONTAINER_MARGIN_VERTICAL_TOOLTIP"),
          },
          {
            key: "allowOverlap",
            label: i18n.t("dashboard:ALLOW_OVERLAP"),
            value: gridValues?.allowOverlap,
            elementType: "Switch",
            groupId: "grid",
            tooltip: i18n.t("dashboard:ALLOW_OVERLAP_TOOLTIP"),
          },
        ];
      case "theme":
        // Theme listing lives with the dashboard module: the select is built
        // from the catalog exposed by dashboard-template-catalog.
        return [
          {
            key: "appliedTheme",
            label: i18n.t("dashboard:THEME"),
            value: themeValues?.appliedTheme || DEFAULT_DASHBOARD_THEME,
            options: [
              // Explicit no-theme option so a dashboard can go back to defaults.
              { value: "", label: i18n.t("dashboard:NO_THEME") },
              ...listDashboardThemeGroups(),
            ],
            isGroupType: true,
            elementType: "Select",
            groupId: "theme",
            tooltip: i18n.t("dashboard:THEME_TOOLTIP"),
          },
          {
            key: "density",
            label: i18n.t("dashboard:DENSITY"),
            value: getCurrentDashboardDensity(themeValues),
            // "None" is a catalog option (id "none"), so it lists in order.
            values: listDashboardDensityOptions(),
            elementType: "Select",
            groupId: "theme",
            tooltip: i18n.t("dashboard:DENSITY_TOOLTIP"),
          },
        ];
      case "griditemsettings":
        return [
          {
            key: "export",
            label: i18n.t("common:EXPORT"),
            value: settingsValues?.export,
            elementType: "Switch",
            groupId: "griditemsettings",
            tooltip: i18n.t("dashboard:ENABLE_DISABLE_EXPORT_GRID_ITEM"),
          },
          {
            key: "edit",
            label: i18n.t("common:EDIT"),
            value: settingsValues?.edit,
            elementType: "Switch",
            groupId: "griditemsettings",
            tooltip: i18n.t("dashboard:ENABLE_DISABLE_EDIT_GRID_ITEM"),
          },
          {
            key: "maximize",
            label: i18n.t("dashboard:MAXIMIZE"),
            value: settingsValues?.maximize,
            elementType: "Switch",
            groupId: "griditemsettings",
            tooltip: i18n.t("dashboard:ENABLE_DISABLE_MAXIMIZE_GRID_ITEM"),
          },
        ];
      case "alignment":
        return [
          {
            key: "x",
            label: i18n.t("dashboard:GRID_LEFT"),
            minInput: 0,
            value:
              getGridItemLayoutObj?.x !== undefined
                ? getGridItemLayoutObj?.x
                : data?.initialPosition?.x,
            elementType: "InputNumber",
            groupId: "alignment",
            tooltip: i18n.t("dashboard:GRID_LEFT_TOOLTIP"),
          },
          {
            key: "y",
            label: i18n.t("dashboard:GRID_TOP"),
            minInput: 0,
            value:
              getGridItemLayoutObj?.y !== undefined
                ? getGridItemLayoutObj?.y
                : data?.initialPosition?.y,
            elementType: "InputNumber",
            groupId: "alignment",
            tooltip: i18n.t("dashboard:GRID_TOP_TOOLTIP"),
          },
          {
            key: "h",
            label: i18n.t("dashboard:GRID_HEIGHT"),
            minInput: 1,
            value:
              getGridItemLayoutObj?.h !== undefined
                ? getGridItemLayoutObj?.h
                : data?.initialPosition?.h,
            elementType: "InputNumber",
            groupId: "alignment",
            tooltip: i18n.t("dashboard:GRID_HEIGHT_TOOLTIP"),
          },
          {
            key: "w",
            label: i18n.t("dashboard:GRID_WIDTH"),
            minInput: 1,
            value:
              getGridItemLayoutObj?.w !== undefined
                ? getGridItemLayoutObj?.w
                : data?.initialPosition?.w,
            elementType: "InputNumber",
            groupId: "alignment",
            tooltip: i18n.t("dashboard:GRID_WIDTH_TOOLTIP"),
          },
        ];
      case "text":
        return [
          {
            key: "enable",
            label: i18n.t("dashboard:ENABLE"),
            value: editValues?.enable,
            elementType: "Switch",
            groupId: "edit",
            tooltip: i18n.t("dashboard:ENABLE_DISABLE_TOOLTIP"),
          },
          {
            key: "text",
            label: i18n.t("dashboard:TEXT"),
            value: editValues?.text,
            placeholder:
              !editValues?.placeholder ||
              editValues?.placeholder === "Edit/Add your text content here"
                ? i18n.t("dashboard:TEXT_CONTENT_PLACEHOLDER")
                : editValues?.placeholder,
            elementType: "TextEditor",
            groupId: "edit",
            tooltip: i18n.t("dashboard:ADD_TEXT_TO_COMPONENT"),
          },
          {
            key: "link",
            label: i18n.t("dashboard:LINK"),
            value: editValues?.link,
            elementType: "Input",
            groupId: "edit",
            tooltip: i18n.t("dashboard:SET_LINK_TOOLTIP"),
          },
        ];
      case "image":
        return [
          {
            key: "enable",
            label: i18n.t("dashboard:ENABLE"),
            value: editValues?.enable,
            elementType: "Switch",
            groupId: "edit",
            tooltip: i18n.t("dashboard:ENABLE_DISABLE_TOOLTIP"),
          },
          {
            key: "url",
            label: i18n.t("dashboard:IMAGE_URL"),
            value: editValues?.url,
            placeholder: "",
            elementType: "Input",
            groupId: "edit",
            tooltip: i18n.t("dashboard:IMAGE_URL_TOOLTIP"),
          },
          {
            key: "opacity",
            label: i18n.t("dashboard:OPACITY"),
            min: 0,
            max: 100,
            step: 1,
            value: editValues?.opacity,
            elementType: "Slider",
            groupId: "edit",
            tooltip: i18n.t("dashboard:OPACITY_TOOLTIP"),
          },
          {
            key: "imageSize",
            label: i18n.t("dashboard:IMAGE_SIZE"),
            values: [
              { key: "auto", label: i18n.t("common:AUTO") },
              { key: "fill", label: i18n.t("dashboard:FILL") },
              { key: "contain", label: i18n.t("dashboard:CONTAIN") },
              { key: "cover", label: i18n.t("dashboard:COVER") },
              { key: "none", label: i18n.t("common:NONE") },
              { key: "scale-down", label: i18n.t("dashboard:SCALE_DOWN") },
            ],
            value: editValues?.imageSize,
            elementType: "Select",
            groupId: "edit",
            tooltip: i18n.t("dashboard:IMAGE_SIZE_TOOLTIP", { container: containerLabel }),
          },
          {
            key: "imageRepeat",
            label: i18n.t("dashboard:IMAGE_REPEAT"),
            values: [
              { key: "repeat", label: i18n.t("dashboard:REPEAT") },
              { key: "repeat-x", label: i18n.t("dashboard:REPEAT_X") },
              { key: "repeat-y", label: i18n.t("dashboard:REPEAT_Y") },
              { key: "no-repeat", label: i18n.t("dashboard:NO_REPEAT") },
              { key: "initial", label: i18n.t("dashboard:INITIAL") },
              { key: "inherit", label: i18n.t("dashboard:INHERIT") },
              { key: "space", label: i18n.t("dashboard:SPACE") },
              { key: "round", label: i18n.t("dashboard:ROUND") },
            ],
            value: editValues?.imageRepeat,
            elementType: "Select",
            groupId: "edit",
            tooltip: i18n.t("dashboard:BACKGROUND_IMAGE_REPEAT_TOOLTIP", { container: containerLabel }),
          },
        ];
      case "tab":
        return [
          {
            key: "enable",
            label: i18n.t("dashboard:ENABLE"),
            value: editValues?.enable,
            elementType: "Switch",
            groupId: "edit",
            tooltip: i18n.t("dashboard:ENABLE_DISABLE_TOOLTIP"),
          },
          {
            key: "numberOfTabs",
            label: i18n.t("dashboard:NUMBER_OF_TABS"),
            value: editValues?.numberOfTabs,
            elementType: "InputNumber",
            groupId: "edit",
            tooltip: i18n.t("dashboard:NUMBER_OF_TABS_TOOLTIP"),
          },
          {
            key: "tabNames",
            label: i18n.t("dashboard:NAME_OF_TABS"),
            value: editValues?.tabNames,
            elementType: "Input",
            groupId: "edit",
            tooltip: i18n.t("dashboard:NAME_OF_TABS_TOOLTIP"),
          },
          {
            key: "tabType",
            label: i18n.t("dashboard:TYPE_OF_TABS"),
            values: [
              { key: "line", label: i18n.t("dashboard:LINE") },
              { key: "card", label: i18n.t("dashboard:CARD") },
            ],
            value: editValues?.tabType,
            elementType: "Select",
            groupId: "edit",
            tooltip: i18n.t("dashboard:TYPE_OF_TABS_TOOLTIP"),
          },
          {
            key: "centered",
            label: i18n.t("dashboard:CENTERED"),
            value: editValues?.centered,
            elementType: "Switch",
            groupId: "edit",
            tooltip: i18n.t("dashboard:CENTERED_TABS_TOOLTIP"),
          },
          {
            key: "activeTab",
            label: i18n.t("dashboard:ACTIVE_TAB"),
            value: editValues?.activeTab,
            elementType: "Input",
            groupId: "edit",
            tooltip: i18n.t("dashboard:ACTIVE_TAB_TOOLTIP"),
          },
        ];
      case "columns":
        return  [
          {
            key: "lg",
            label: i18n.t("dashboard:LARGE_SCREENS"),
            groupId: "columns",
            elementType: "InputNumber",
            value: columnValues?.find(cv => cv.key === "lg")?.value,
            tooltip: i18n.t("dashboard:LARGE_SCREENS_TOOLTIP"),
            putAsterisk: fallsInBreakpoint(breakpointValues, getComponentWidth(id, 217)) === "lg"
          },
          {
            key: "md",
            label: i18n.t("dashboard:MEDIUM_SCREENS"),
            groupId: "columns",
            elementType: "InputNumber",
            value: columnValues?.find(cv => cv.key === "md")?.value,
            tooltip: i18n.t("dashboard:MEDIUM_SCREENS_TOOLTIP"),
            putAsterisk: fallsInBreakpoint(breakpointValues, getComponentWidth(id, 217)) === "md"
          },
          {
            key: "sm",
            label: i18n.t("dashboard:SMALL_SCREENS"),
            groupId: "columns",
            elementType: "InputNumber",
            value: columnValues?.find(cv => cv.key === "sm")?.value,
            tooltip: i18n.t("dashboard:SMALL_SCREENS_TOOLTIP"),
            putAsterisk: fallsInBreakpoint(breakpointValues, getComponentWidth(id, 217)) === "sm"
          },
          {
            key: "xs",
            label: i18n.t("dashboard:EXTRA_SMALL_SCREENS"),
            groupId: "columns",
            elementType: "InputNumber",
            value: columnValues?.find(cv => cv.key === "xs")?.value,
            tooltip: i18n.t("dashboard:EXTRA_SMALL_SCREENS_TOOLTIP"),
            putAsterisk: fallsInBreakpoint(breakpointValues, getComponentWidth(id, 217)) === "xs"
          },
          {
            key: "xxs",
            label: i18n.t("dashboard:EXTRA_EXTRA_SMALL_SCREENS"),
            groupId: "columns",
            elementType: "InputNumber",
            value: columnValues?.find(cv => cv.key === "xxs")?.value,
            tooltip: i18n.t("dashboard:EXTRA_EXTRA_SMALL_SCREENS_TOOLTIP"),
            putAsterisk: fallsInBreakpoint(breakpointValues, getComponentWidth(id, 217)) === "xxs"
          },
        ];
      case "breakpoints":
        return [
          {
            key: "lg",
            label: i18n.t("dashboard:LARGE_SCREENS"),
            value: breakpointValues?.find(bv => bv.key === "lg")?.value,
            elementType: "InputNumber",
            groupId: "breakpoints",
            tooltip: i18n.t("dashboard:LARGE_SCREENS_TOOLTIP"),
            putAsterisk: fallsInBreakpoint(breakpointValues, getComponentWidth(id, 217)) === "lg"
          },
          {
            key: "md",
            label: i18n.t("dashboard:MEDIUM_SCREENS"),
            value: breakpointValues?.find(bv => bv.key === "md")?.value,
            elementType: "InputNumber",
            groupId: "breakpoints",
            tooltip: i18n.t("dashboard:MEDIUM_SCREENS_TOOLTIP"),
            putAsterisk: fallsInBreakpoint(breakpointValues, getComponentWidth(id, 217)) === "md"
          },
          {
            key: "sm",
            label: i18n.t("dashboard:SMALL_SCREENS"),
            value: breakpointValues?.find(bv => bv.key === "sm")?.value,
            elementType: "InputNumber",
            groupId: "breakpoints",
            tooltip: i18n.t("dashboard:SMALL_SCREENS_TOOLTIP"),
            putAsterisk: fallsInBreakpoint(breakpointValues, getComponentWidth(id, 217)) === "sm"
          },
          {
            key: "xs",
            label: i18n.t("dashboard:EXTRA_SMALL_SCREENS"),
            value: breakpointValues?.find(bv => bv.key === "xs")?.value,
            elementType: "InputNumber",
            groupId: "breakpoints",
            tooltip: i18n.t("dashboard:EXTRA_SMALL_SCREENS_TOOLTIP"),
            putAsterisk: fallsInBreakpoint(breakpointValues, getComponentWidth(id, 217)) === "xs"
          },
          {
            key: "xxs",
            label: i18n.t("dashboard:EXTRA_EXTRA_SMALL_SCREENS"),
            value: breakpointValues?.find(bv => bv.key === "xxs")?.value,
            elementType: "InputNumber",
            groupId: "breakpoints",
            tooltip: i18n.t("dashboard:EXTRA_EXTRA_SMALL_SCREENS_TOOLTIP"),
            putAsterisk: fallsInBreakpoint(breakpointValues, getComponentWidth(id, 217)) === "xxs"
          },
        ];
        case "select-dropdown":
          return [
            {
              key: "enable",
              label: i18n.t("dashboard:ENABLE"),
              value: editValues?.enable,
              elementType: "Switch",
              groupId: "edit",
              tooltip: i18n.t("dashboard:ENABLE_DISABLE_TOOLTIP"),
            },
            {
              key: "dropdownValues",
              label: i18n.t("common:VALUES"),
              value: editValues?.dropdownValues,
              elementType: "Input",
              groupId: "edit",
              tooltip: i18n.t("dashboard:DROPDOWN_VALUES_TOOLTIP"),
            },
            {
              key: "dropdownSize",
              label: i18n.t("common:SIZE"),
              values: [
                { key: "small", label: i18n.t("dashboard:SMALL") },
                { key: "middle", label: i18n.t("dashboard:MEDIUM") },
                { key: "large", label: i18n.t("dashboard:LARGE") },
              ],
              value: editValues?.dropdownSize,
              elementType: "Select",
              groupId: "edit",
              tooltip: i18n.t("dashboard:DROPDOWN_SIZE_TOOLTIP"),
            },
            {
              key: "bordered",
              label: i18n.t("dashboard:BORDER"),
              value: editValues?.bordered,
              elementType: "Switch",
              groupId: "edit",
              tooltip: i18n.t("dashboard:DROPDOWN_BORDER_TOOLTIP"),
            },
            {
              key: "placement",
              label: i18n.t("dashboard:PLACEMENT"),
              values: [
                { key: "bottomLeft", label: i18n.t("common:BOTTOM") },
                { key: "topLeft", label: i18n.t("common:TOP") },
              ],
              value: editValues?.placement,
              elementType: "Select",
              groupId: "edit",
              tooltip: i18n.t("dashboard:DROPDOWN_PLACEMENT_TOOLTIP"),
            },
            {
              key: "allowClear",
              label: i18n.t("dashboard:ALLOW_CLEAR"),
              value: editValues?.allowClear	,
              elementType: "Switch",
              groupId: "edit",
              tooltip: i18n.t("dashboard:ALLOW_CLEAR_TOOLTIP"),
            },
            {
              key: "jsValue",
              label: i18n.t("dashboard:ON_CHANGE_EVENT"),
              mode: "javascript",
              value: editValues?.jsValue,
              showJSDrawerIcon: true,
              isDashboard: false,
              elementType: "CodeEditor",
              groupId: "edit",
              tooltip: i18n.t("dashboard:DROPDOWN_JS_TOOLTIP"),

            },
          ];
          
      default:
        return null;
    }
  });
};
