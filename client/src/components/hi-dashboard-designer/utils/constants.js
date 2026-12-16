import ShortCutText from "../../common/hi-shortcuts/hi-shortcuts";
import { sortingFunctionForContextMenu, addItem } from "./common-functions";
import i18n from "../../../i18n";

export const freeFloatFilterDefaultSettings = {
  key: "filterComponentSettings",
  values: {
    bringToFront: true,
    transparent: true,
  }
}

export const freeFloatFilterKeyName = "filterComponentSettings";
export const initialConfig = ({ reportName = "", compType, id }) => {
  let config = [
    {
      key: "header",
      values: {
        enable: compType === "dashboard-designer-component",
        title: reportName,
        placeholder: "Edit/Add your header content here",
        link: "",
        backgroundColor: { r: 24, g: 144, b: 255, a: 100 },
        position: "left",
        customColor: { r: 255, g: 255, b: 255, a: 100 },
        enableTooltip: false,
        tooltipText: "",
      },
    },
    {
      key: "shadow",
      values: {
        enable: false,
        xOffset: 1,
        yOffset: 1,
        blur: 1,
        spread: 1,
        color: { r: 24, g: 144, b: 255, a: 100 },
      },
    },
    {
      key: "background",
      values: {
        enable: false,
        backgroundColor: { r: 255, g: 255, b: 255, a: 100 },
        image: "",
        opacity: 100,
        backgroundSize: "auto",
        backgroundRepeat: "initial",
      },
    },
    {
      key: "border",
      values: {
        enable: false,
        borderWidth: 1,
        borderStyle: "solid",
        color: { r: 24, g: 144, b: 255, a: 100 },
        borderPosition: "border",
        borderRadius: 0,
      },
    },
    {
      key: "html",
      values: {
        enable: false,
        value: "",
      },
    },
    {
      key: "css",
      values: {
        enable: false,
        value: "",
      },
    },
    {
      key: "javascript",
      values: {
        enable: false,
        value: "",
      },
    },
    ...(compType === "dashboard-designer-component"
      ? [
        {
          key: "griditemsettings",
          values: {
            export: false,
            edit: false,
            maximize: false,
          },
        },
      ]
      : []),
  ];

  if (compType === "text") {
    config.push({
      key: "edit",
      values: {
        enable: true,
        text: "<p><br></p>",
        link: "",
        placeholder: "Edit/Add your text content here",
      },
    });
  }
  if (compType === "image") {
    config.push({
      key: "edit",
      values: { enable: true, url: "", opacity: 50, imageSize: "fill", imageRepeat: "initial" },
    });
  }
  if (compType === "tab") {
    config.push({
      key: "edit",
      values: {
        enable: true,
        numberOfTabs: 1,
        tabNames: "Tab 1",
        tabType: "line",
        centered: false,
        activeTab: "Tab 1",
      },
    });
  }
  if (compType === "grouped-component" || compType === "tab") {
    config.push({
      key: "grid",
      values: {
        autoSize: true,
        compactType: null,
        rowHeight: 100,
        isDroppable: false,
        preventCollision: true,
        measureBeforeMount: false,
        isDraggable: true,
        isResizable: true,
        horizontalMargin: 10,
        verticalMargin: 10,
        containerMarginHorizontal: 0,
        containerMarginVertical: 0,
        allowOverlap: false,
      },
    });
    config.push({
      key: "breakpoints",
      values: [
        {
          key: "lg",
          name: "Large Screens",
          value: 1200,
          tooltip: "Large Screens(lg)",
        },
        {
          key: "md",
          name: "Medium Screens",
          value: 996,
          tooltip: "Medium Screens(md)",
        },
        {
          key: "sm",
          name: "Small Screens",
          value: 768,
          tooltip: "Small Screens(sm)",
        },
        {
          key: "xs",
          name: "Extra Small Screens",
          value: 480,
          tooltip: "Extra Small Screens(xs)",
        },
        {
          key: "xxs",
          name: "Extra Extra Small Screens",
          value: 240,
          tooltip: "Extra Extra Small Screens(xxs)",
        },
      ],
    },
      {
        key: "columns",
        values: [
          {
            key: "lg",
            name: "Large Screens",
            value: 12,
            tooltip: "Large Screens(lg)",
          },
          {
            key: "md",
            name: "Medium Screens",
            value: 12,
            tooltip: "Medium Screens(md)",
          },
          {
            key: "sm",
            name: "Small Screens",
            value: 6,
            tooltip: "Small Screens(sm)",
          },
          {
            key: "xs",
            name: "Extra Small Screens",
            value: 4,
            tooltip: "Extra Small Screens(xs)",
          },
          {
            key: "xxs",
            name: "Extra Extra Small Screens",
            value: 2,
            tooltip: "Extra Extra Small Screens(xxs)",
          },
        ],
      })
  }

  if (compType === "select-dropdown") {
    config.push({
      key: "edit",
      values: {
        enable: true,
        dropdownValues: "",
        dropdownSize: "small",
        bordered: true,
        placement: "bottomLeft",
        allowClear: true,
      },
    })
  }


  if (compType === "filter-component") {
    config.push(freeFloatFilterDefaultSettings)
  }

  return config;
};

const getDashboardLevelLiquidJs = () => [
  i18n.t("dashboard:LIQUID_INTRO"),
  i18n.t("dashboard:LIQUID_DASHBOARD_USER"),
  i18n.t("dashboard:LIQUID_DASHBOARD_FILTER"),
  i18n.t("dashboard:LIQUID_EXAMPLES"),
  i18n.t("dashboard:LIQUID_EX_USER_NAME"),
  i18n.t("dashboard:LIQUID_EX_FILTER_NAME"),
  i18n.t("dashboard:LIQUID_EX_USER_ROLES"),
  i18n.t("dashboard:LIQUID_EX_SET_VARIABLE"),
];

const getReportLevelLiquidjs = () => [
  i18n.t("dashboard:LIQUID_INTRO"),
  i18n.t("dashboard:LIQUID_REPORT_1"),
  i18n.t("dashboard:LIQUID_REPORT_2"),
  i18n.t("dashboard:LIQUID_REPORT_3"),
  i18n.t("dashboard:LIQUID_REPORT_EX_1"),
  i18n.t("dashboard:LIQUID_REPORT_EX_2"),
  i18n.t("dashboard:LIQUID_REPORT_EX_3"),
  i18n.t("dashboard:LIQUID_REPORT_EX_4"),
];

const getDropdownLevelLiquidjs = () => [
  i18n.t("dashboard:LIQUID_INTRO"),
  i18n.t("dashboard:LIQUID_REPORT_1"),
  i18n.t("dashboard:LIQUID_REPORT_2"),
  i18n.t("dashboard:LIQUID_REPORT_3"),
  i18n.t("dashboard:LIQUID_REPORT_EX_1"),
  i18n.t("dashboard:LIQUID_REPORT_EX_2"),
  i18n.t("dashboard:LIQUID_REPORT_EX_3"),
  i18n.t("dashboard:LIQUID_REPORT_EX_4"),
  i18n.t("dashboard:LIQUID_DROPDOWN_EX_5"),
  i18n.t("dashboard:LIQUID_DROPDOWN_EX_6"),
];

export const getLabelForDashboardGroup = ({ text, label }) => {
  return (
    <ShortCutText {...{ text, menuItem: true, scLocation: "DD" }}>
      {label}
    </ShortCutText>
  );
};

export const getGroup = ({ type, compType, dispatch }) => {
  switch (type) {
    case "gridItem":
      let group = [
        {
          label: getLabelForDashboardGroup({ label: i18n.t("dashboard:HEADER"), text: "H" }),
          key: "header",
          shortcuts: [["h"]],
        },
        {
          label: getLabelForDashboardGroup({ label: i18n.t("dashboard:SHADOW"), text: "W" }),
          key: "shadow",
          shortcuts: [["w"]],
        },
        {
          label: getLabelForDashboardGroup({ label: i18n.t("dashboard:BACKGROUND"), text: "B" }),
          key: "background",
          shortcuts: [["b"]],
        },
        {
          label: getLabelForDashboardGroup({ label: i18n.t("dashboard:BORDER"), text: "O" }),
          key: "border",
          shortcuts: [["o"]],
        },
        {
          label: i18n.t("dashboard:ADVANCE"),
          key: "advanced",
          children: [
            {
              label: getLabelForDashboardGroup({ label: i18n.t("dashboard:HTML"), text: "M" }),
              key: "html",
              shortcuts: [["m"]],
            },
            {
              label: getLabelForDashboardGroup({ label: i18n.t("dashboard:CSS"), text: "C" }),
              key: "css",
              shortcuts: [["c"]],
            },
            {
              label: getLabelForDashboardGroup({ label: i18n.t("dashboard:JS"), text: "J" }),
              key: "javascript",
              shortcuts: [["j"]],
            },
          ],
        },
        ...(compType === "text" || compType === "image" || compType === "tab" || compType === "select-dropdown"
          ? [
            {
              label: getLabelForDashboardGroup({ label: i18n.t("common:EDIT"), text: "4" }),
              key: "edit",
              shortcuts: [["4"]],
            },
          ]
          : []),
        ...(compType === "dashboard-designer-component"
          ? [
            {
              label: getLabelForDashboardGroup({
                label: i18n.t("common:SETTINGS"),
                text: "3",
              }),
              key: "griditemsettings",
              shortcuts: [["3"]],
            },
          ]
          : []),
        ...(compType === "grouped-component" || compType === "tab"
          ? [
            {
              label: i18n.t("dashboard:GRID_SETTINGS"),
              key: "gridsettings",
              children: [
                {
                  label: getLabelForDashboardGroup({ label: i18n.t("dashboard:GRID"), text: "G" }),
                  key: "grid",
                  shortcuts: [["g"]],
                },
                {
                  label: getLabelForDashboardGroup({
                    label: i18n.t("dashboard:BREAKPOINTS"),
                    text: "K",
                  }),
                  key: "breakpoints",
                  shortcuts: [["k"]],
                },
                {
                  label: getLabelForDashboardGroup({ label: i18n.t("dashboard:COLUMNS"), text: "U" }),
                  key: "columns",
                  shortcuts: [["u"]],
                },

              ],
            },
          ]
          : []),
        {
          label: getLabelForDashboardGroup({ label: i18n.t("dashboard:ALIGNMENT"), text: "5" }),
          key: "alignment",
          shortcuts: [["5"]],
        },
      ];
      return sortingFunctionForContextMenu(group);
    case "grid":
      let gridGroup = [
        {
          label: getLabelForDashboardGroup({ label: i18n.t("dashboard:HEADER"), text: "H" }),
          key: "header",
          shortcuts: [["h"]],
        },
        {
          label: getLabelForDashboardGroup({ label: i18n.t("dashboard:SHADOW"), text: "W" }),
          key: "shadow",
          shortcuts: [["w"]],
        },
        {
          label: getLabelForDashboardGroup({ label: i18n.t("dashboard:BACKGROUND"), text: "B" }),
          key: "background",
          shortcuts: [["b"]],
        },
        {
          label: getLabelForDashboardGroup({ label: i18n.t("dashboard:BORDER"), text: "O" }),
          key: "border",
          shortcuts: [["o"]],
        },
        {
          label: getLabelForDashboardGroup({ label: i18n.t("dashboard:FILTERS"), text: "P" }),
          key: "parameters",
          shortcuts: [["p"]],
        },
        {
          // label: getLabelForDashboardGroup({
          //   label: "Grid Settings",
          //   text: "9",
          // }),
          // shortcuts: [["9"]],
          label: i18n.t("dashboard:GRID_SETTINGS"),
          key: "gridsettings",
          children: [
            {
              label: getLabelForDashboardGroup({
                label: i18n.t("dashboard:BREAKPOINTS"),
                text: "K",
              }),
              key: "breakpoints",
              shortcuts: [["k"]],
            },
            {
              label: getLabelForDashboardGroup({ label: i18n.t("dashboard:COLUMNS"), text: "U" }),
              key: "columns",
              shortcuts: [["u"]],
            },
            {
              label: getLabelForDashboardGroup({ label: i18n.t("dashboard:GRID"), text: "G" }),
              key: "grid",
              shortcuts: [["g"]],
            },
          ],
        },
        {
          label: i18n.t("common:ADD"),
          key: "add",
          children: [
            {
              label: getLabelForDashboardGroup({ label: i18n.t("dashboard:IMAGE"), text: "1" }),
              key: "image",
              onClick: () => {
                addItem({ dispatch, compType: "image" });
              },
              shortcuts: [["1"]],
            },
            {
              label: getLabelForDashboardGroup({ label: i18n.t("dashboard:TEXT"), text: "2" }),
              key: "text",
              onClick: () => {
                addItem({ dispatch, compType: "text" });
              },
              shortcuts: [["2"]],
            },
            {
              label: getLabelForDashboardGroup({ label: i18n.t("dashboard:TAB"), text: "3" }),
              key: "tab",
              onClick: () => {
                addItem({ dispatch, compType: "tab" });
              },
              shortcuts: [["3"]],
            },
            {
              label: getLabelForDashboardGroup({ label: i18n.t("dashboard:HTML"), text: "4" }),
              key: "html-component",
              onClick: () => {
                addItem({ dispatch, compType: "html-component" });
              },
              shortcuts: [["4"]],
            },
            {
              label: getLabelForDashboardGroup({ label: i18n.t("dashboard:DROPDOWN"), text: "5" }),
              key: "select-dropdown",
              onClick: () => {
                addItem({ dispatch, compType: "select-dropdown" });
              },
              shortcuts: [["5"]],
            },
          ],
        },
        {
          label: i18n.t("dashboard:ADVANCE"),
          key: "advanced",
          children: [
            {
              label: getLabelForDashboardGroup({ label: i18n.t("dashboard:HTML"), text: "M" }),
              key: "html",
              shortcuts: [["m"]],
            },
            {
              label: getLabelForDashboardGroup({ label: i18n.t("dashboard:CSS"), text: "C" }),
              key: "css",
              shortcuts: [["c"]],
            },
            {
              label: getLabelForDashboardGroup({ label: i18n.t("dashboard:JS"), text: "J" }),
              key: "javascript",
              shortcuts: [["j"]],
            },
          ],
        },
        {
          // Theme is a dashboard-level setting that restyles every tile.
          label: i18n.t("dashboard:THEME"),
          key: "theme",
        },
      ];
      return sortingFunctionForContextMenu(gridGroup);
    default:
      return [];
  }
};

export const getInfoItems = ({ type, compType }) => {
  let infoItems = [];
  const dashboardLevelLiquidJs = getDashboardLevelLiquidJs();
  const reportLevelLiquidjs = getReportLevelLiquidjs();
  const dropdownLevelLiquidjs = getDropdownLevelLiquidjs();
  const reportOrDropdownLevelLiquidjs = compType === "select-dropdown"
    ? dropdownLevelLiquidjs
    : reportLevelLiquidjs;
  switch (type) {
    case "gridItem":
      infoItems = [
        {
          key: "alignment",
          infos: [
            i18n.t("dashboard:INFO_ALIGNMENT_1"),
            i18n.t("dashboard:INFO_ALIGNMENT_2"),
            i18n.t("dashboard:INFO_ALIGNMENT_3"),
          ],
        },
        {
          key: "background",
          infos: [
            i18n.t("dashboard:INFO_GRID_ITEM_BACKGROUND"),
            ...reportLevelLiquidjs,
          ],
        },
        {
          key: "border",
          infos: [i18n.t("dashboard:INFO_GRID_ITEM_BORDER")],
        },
        {
          key: "header",
          infos: [i18n.t("dashboard:INFO_GRID_ITEM_HEADER"), ...reportLevelLiquidjs],
        },
        {
          key: "shadow",
          infos: [i18n.t("dashboard:INFO_GRID_ITEM_SHADOW")],
        },
        {
          key: "css",
          infos: [i18n.t("dashboard:INFO_GRID_ITEM_CSS"), ...reportLevelLiquidjs],
        },
        {
          key: "html",
          infos: [i18n.t("dashboard:INFO_GRID_ITEM_HTML"), ...dropdownLevelLiquidjs],
        },
        {
          key: "javascript",
          infos: [i18n.t("dashboard:INFO_GRID_ITEM_JS"), ...(compType === "html-component" ? dropdownLevelLiquidjs : reportLevelLiquidjs)],
        },
        {
          key: "edit",
          infos: [i18n.t("dashboard:INFO_GRID_ITEM_EDIT"), ...reportOrDropdownLevelLiquidjs],
        },
      ];
      return infoItems;
    case "grid":
      infoItems = [
        {
          key: "breakpoints",
          infos: [
            i18n.t("dashboard:INFO_BREAKPOINTS_1"),
            i18n.t("dashboard:INFO_BREAKPOINTS_2"),
          ],
        },
        {
          key: "columns",
          infos: [
            i18n.t("dashboard:INFO_COLUMNS"),
          ],
        },
        {
          key: "grid",
          infos: [i18n.t("dashboard:INFO_GRID")],
        },

        {
          key: "filters",
          infos: [
            i18n.t("dashboard:INFO_FILTERS_1"),
            i18n.t("dashboard:INFO_FILTERS_2"),
          ],
        },
        {
          key: "background",
          infos: [
            i18n.t("dashboard:INFO_DASHBOARD_BACKGROUND"),
            ...dashboardLevelLiquidJs,
          ],
        },
        {
          key: "border",
          infos: [i18n.t("dashboard:INFO_DASHBOARD_BORDER")],
        },
        {
          key: "header",
          infos: [i18n.t("dashboard:INFO_DASHBOARD_HEADER"), ...dashboardLevelLiquidJs],
        },
        {
          key: "shadow",
          infos: [i18n.t("dashboard:INFO_DASHBOARD_SHADOW")],
        },
        {
          key: "css",
          infos: [i18n.t("dashboard:INFO_DASHBOARD_CSS"), ...dashboardLevelLiquidJs],
        },
        {
          key: "html",
          infos: [i18n.t("dashboard:INFO_DASHBOARD_HTML"), ...dashboardLevelLiquidJs],
        },
        {
          key: "javascript",
          infos: [i18n.t("dashboard:INFO_DASHBOARD_JS"), ...dashboardLevelLiquidJs],
        },
      ];
      return infoItems;
    default:
      return infoItems;
  }
};

export const getInfoPanelItems = ({ type, gridItemId }) => {
  let infoPanelItems = [];
  switch (type) {
    case "grid":
      infoPanelItems = [
        {
          key: "html",
          info: i18n.t("dashboard:COMPONENT_ID_INFO", { id: "hi-grid" }),
          copyable: { text: "#hi-grid" },
          strong: true,
        },
        {
          key: "css",
          info: i18n.t("dashboard:COMPONENT_ID_INFO", { id: "hi-grid" }),
          copyable: { text: "#hi-grid" },
          strong: true,
        },
        {
          key: "javascript",
          info: i18n.t("dashboard:COMPONENT_ID_INFO", { id: "hi-grid" }),
          copyable: { text: "#hi-grid" },
          strong: true,
        },
      ];
      return infoPanelItems;
    case "gridItem":
      infoPanelItems = [
        {
          key: "html",
          info: i18n.t("dashboard:COMPONENT_ID_INFO", { id: gridItemId }),
          copyable: { text: `#${gridItemId}` },
          strong: true,
        },
        {
          key: "css",
          info: i18n.t("dashboard:COMPONENT_ID_INFO", { id: gridItemId }),
          copyable: { text: `#${gridItemId}` },
          strong: true,
        },
        {
          key: "javascript",
          info: i18n.t("dashboard:COMPONENT_ID_INFO", { id: gridItemId }),
          copyable: { text: `#${gridItemId}` },
          strong: true,
        },
      ];
      return infoPanelItems;
    default:
      return infoPanelItems;
  }
};

export const HIBASEVERSION = '5.2.3.2023 GA'