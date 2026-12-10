import { Button, Collapse, Input, Select, Space, Switch, Tooltip } from "antd";
import { useTranslation } from "react-i18next";
import { useDispatch, useSelector } from "react-redux";
import { hcrActions } from "../../../../redux/actions";
import {
  hcrDSParameter,
  hcrParaDate,
  hcrParaDateAndTime,
  hcrParaDateAndTimeRange,
  hcrParaDateRange,
  hcrParaInput,
  hcrParaQueryBasedDropdownList,
} from "../../hcr-constants";
import { handleParaFilterType } from "../../hcrHelperMethods";
import { getLabel } from "../hcrCanvasPaneHelperMethods";

const dateFormats = [
  {
    name: "DD-MM-YYYY",
  },
  {
    name: "YYYY-MM-DD",
  },
  {
    name: "MM-DD-YYYY",
  },
  {
    name: "D-M-YYYY",
  },
  {
    name: "YYYY-M-D",
  },
];

const dateTimeFormats = [
  {
    name: "DD-MM-YYYY HH:mm:ss.S",
  },
  {
    name: "YYYY-MM-DD HH:mm:ss.S",
  },
  {
    name: "MM-DD-YYYY HH:mm:ss.S",
  },
  {
    name: "D-M-YYYY HH:mm:ss.S",
  },
  {
    name: "YYYY-M-D HH:mm:ss.S",
  },
];

const paraTypes = [
  hcrParaInput,
  // 'Number',
  // 'Dropdown List',
  hcrParaQueryBasedDropdownList,
  hcrParaDate,
  hcrParaDateAndTime,
  // 'Date and Time w/Seconds',
  hcrParaDateRange,
  hcrParaDateAndTimeRange,
];

function Parameter({
  parameter,
  EditorPanels,
  parametersMenu,
  tooltipInfo = {},
}) {
  const { t } = useTranslation();
  const { InputFiled, Position, InputNumberFiled, Size, SelectField } =
    EditorPanels;
  const { name, canvasValues = {}, executeQueryData, id } = parameter;

  const rangeSelectionTypes = [
    {
      label: t("common:START"),
      key: "start",
    },
    {
      label: t("common:END"),
      key: "end",
    },
  ];

  const {
    tooltip_hideFilter = {},
    tooltip_fieldType = {},
    tooltip_defaultValue = {},
    tooltip_options = {},
    tooltip_multiple = {},
    tooltip_display = {},
    tooltip_value = {},
    tooltip_quotes = {},
    tooltip_openQuotes = {},
    tooltip_closeQuotes = {},
    tooltip_dateRangeParameters = {},
    tooltip_dateRangeStart = {},
    tooltip_dateRangeEnd = {},
    tooltip_displayFormat = {},
    tooltip_valueFormat = {},
  } = tooltipInfo || {};
  const dispatch = useDispatch();

  const multipleTypes = [
    { key: "true", value: true },
    { key: "false", value: false },
  ];

  let optionSelectTypes = [
    [
      {
        label: t("cannedReports:DISPLAY"),
        key: "display",
        options: executeQueryData.field,
      },
      {
        label: t("common:VALUE"),
        key: "value",
        options: executeQueryData.field,
      },
    ],
  ];

  if (canvasValues.filterType?.toLowerCase().includes("date")) {
    optionSelectTypes = [
      ...optionSelectTypes,
      [
        {
          label: t("cannedReports:DISPLAY_FORMAT"),
          key: "displayFormat",
          options: canvasValues.filterType?.toLowerCase().includes("time")
            ? dateTimeFormats
            : dateFormats,
        },
        {
          label: t("cannedReports:VALUE_FORMAT"),
          key: "valueFormat",
          options: canvasValues.filterType?.toLowerCase().includes("time")
            ? dateTimeFormats
            : dateFormats,
        },
      ],
    ];
  }

  return (
    <div className="canvas-parameter">
      <Collapse size={"small"} className="canvas-property-collapse">
        <Collapse.Panel
          header={<span className="canvas-property-title">{name}</span>}
          key={"parameter"}
        >
          <Space>
            <div className="parameter-label">
              {getLabel({ label: t("cannedReports:HIDE_FILTER"), tooltip: tooltip_hideFilter })}
            </div>
            <Switch
              disabled={canvasValues.disabled}
              checked={canvasValues.isChecked}
              onChange={(isChecked) => {
                dispatch(
                  hcrActions.handleEditingDsPaneItem({
                    dataSourcePane: hcrDSParameter,
                    itemId: id,
                    key: "canvasValues",
                    value: { ...canvasValues, isChecked },
                  }),
                );
              }}
            />
          </Space>
          <div>
            <div className="parameter-label">
              {" "}
              {getLabel({ label: t("cannedReports:FILTER_TYPE"), tooltip: tooltip_fieldType })}
            </div>
            <Select
              style={{ width: 235 }}
              disabled={canvasValues.isChecked}
              onChange={(value) => {
                handleParaFilterType({ canvasValues, dispatch, id, value });
              }}
              value={canvasValues.filterType}
              dropdownClassName="canvas-parameter-select"
            >
              {paraTypes.map((paraType) => {
                return (
                  <Select.Option value={paraType}>{paraType}</Select.Option>
                );
              })}
            </Select>
          </div>
          <div>
            <div className="property-label">
              {" "}
              {getLabel({
                label: t("cannedReports:DEFAULT_VALUE"),
                tooltip: tooltip_defaultValue,
              })}
            </div>
            <Input
              disabled={canvasValues.isChecked}
              value={canvasValues.defaultValue}
              onChange={(e) => {
                dispatch(
                  hcrActions.handleEditingDsPaneItem({
                    dataSourcePane: hcrDSParameter,
                    itemId: id,
                    key: "canvasValues",
                    value: { ...canvasValues, defaultValue: e.target.value },
                  }),
                );
              }}
            />
          </div>
          {(canvasValues.filterType === hcrParaDateRange ||
            canvasValues.filterType === hcrParaDateAndTimeRange) && (
            <Collapse size={"small"} className="canvas-parameter-collapse">
              <Collapse.Panel
                header={
                  <span className="canvas-parameter-inner-title">
                    {getLabel({
                      label: t("cannedReports:RANGE_PARAMETERS"),
                      tooltip: tooltip_dateRangeParameters,
                    })}
                  </span>
                }
                key={"range-parameters"}
              >
                <div className="para-select-group">
                  {rangeSelectionTypes.map((ele) => {
                    return (
                      <div>
                        <div className="parameter-label">
                          {ele.key === "start" || ele.key === "end"
                            ? getLabel({
                                label: ele.label,
                                tooltip:
                                  ele.key === "start"
                                    ? tooltip_dateRangeStart
                                    : tooltip_dateRangeEnd,
                                placement:
                                  ele.key === "end" ? "left" : undefined,
                              })
                            : ele.label}
                        </div>
                        <Select
                          style={{ width: 110 }}
                          disabled={canvasValues.isChecked}
                          onChange={(value) => {
                            let dupCanvasVals = { ...canvasValues };
                            if (ele.key === "start") {
                              if (dupCanvasVals.end === value) {
                                dupCanvasVals.end = "";
                              }
                            } else if (ele.key === "end") {
                              if (dupCanvasVals.start === value) {
                                dupCanvasVals.start = "";
                              }
                            }
                            let paraDisabled = true,
                              paraChecked = true,
                              paraToChange = value;
                            if (value === undefined) {
                              paraDisabled = false;
                              paraChecked = false;
                              if (canvasValues[ele.key]) {
                                paraToChange = canvasValues[ele.key];
                              }
                            }
                            dispatch(
                              hcrActions.handleEditingDsPaneItem({
                                dataSourcePane: hcrDSParameter,
                                itemId: id,
                                key: "canvasValues",
                                value: { ...dupCanvasVals, [ele.key]: value },
                                isDateRange: true,
                                paraToChange,
                                paraDisabled,
                                paraChecked,
                              }),
                            );
                          }}
                          value={canvasValues[ele.key]}
                          allowClear={canvasValues[ele.key]}
                          dropdownClassName="canvas-parameter-select"
                        >
                          {parametersMenu
                            .filter(
                              (i) =>
                                !(
                                  i.canvasValues.start === i.name ||
                                  i.canvasValues.end === i.name ||
                                  (i.canvasValues.isChecked &&
                                    i.canvasValues.disabled)
                                ) ||
                                i.name === canvasValues.start ||
                                i.name === canvasValues.end,
                            )
                            .map((para) => {
                              return (
                                <Select.Option value={para.name}>
                                  {para.name}
                                </Select.Option>
                              );
                            })}
                        </Select>
                      </div>
                    );
                  })}
                </div>
              </Collapse.Panel>
            </Collapse>
          )}
          <Collapse size={"small"} className="canvas-parameter-collapse">
            <Collapse.Panel
              header={
                <span className="canvas-parameter-inner-title">
                  {" "}
                  {getLabel({
                    label: t("common:OPTIONS"),
                    tooltip: tooltip_options,
                  })}
                </span>
              }
              key={"options"}
            >
              <div>
                <div className="parameter-label">
                  {" "}
                  {getLabel({
                    label: t("cannedReports:MULTIPLE"),
                    tooltip: tooltip_multiple,
                  })}
                </div>
                <Select
                  style={{ width: 220 }}
                  disabled={canvasValues.isChecked}
                  onChange={(value) => {
                    dispatch(
                      hcrActions.handleEditingDsPaneItem({
                        dataSourcePane: hcrDSParameter,
                        itemId: id,
                        key: "canvasValues",
                        value: { ...canvasValues, multipleType: value },
                      }),
                    );
                  }}
                  value={canvasValues.multipleType}
                  dropdownClassName="canvas-parameter-select"
                >
                  {multipleTypes.map((multiType) => {
                    return (
                      <Select.Option value={multiType.value}>
                        {multiType.key}
                      </Select.Option>
                    );
                  })}
                </Select>
              </div>
              {optionSelectTypes.map((arr) => {
                return (
                  <div className="para-select-group">
                    {arr.map((ele) => {
                      return (
                        <div>
                          <div className="parameter-label">
                            {ele.key === "display" ||
                            ele.key === "value" ||
                            ele.key === "displayFormat" ||
                            ele.key === "valueFormat"
                              ? getLabel({
                                  label: ele.label,
                                  tooltip: {
                                    display: tooltip_display,
                                    value: tooltip_value,
                                    displayFormat: tooltip_displayFormat,
                                    valueFormat: tooltip_valueFormat,
                                  }[ele.key],
                                  placement:
                                    ele.key === "value" ||
                                    ele.key === "valueFormat"
                                      ? "left"
                                      : undefined,
                                })
                              : ele.label}
                          </div>
                          <Select
                            style={{ width: 110 }}
                            disabled={canvasValues.isChecked}
                            onChange={(value) => {
                              dispatch(
                                hcrActions.handleEditingDsPaneItem({
                                  dataSourcePane: hcrDSParameter,
                                  itemId: id,
                                  key: "canvasValues",
                                  value: { ...canvasValues, [ele.key]: value },
                                  isFormatChnged: ele.key
                                    .toLowerCase()
                                    .includes("format")
                                    ? true
                                    : false,
                                }),
                              );
                            }}
                            value={canvasValues[ele.key]}
                            dropdownClassName="canvas-parameter-select"
                          >
                            {ele.options.map((opt) => {
                              return (
                                <Select.Option value={opt.name}>
                                  {opt.name}
                                </Select.Option>
                              );
                            })}
                          </Select>
                        </div>
                      );
                    })}
                  </div>
                );
              })}
              <Collapse size={"small"} className="canvas-parameter-collapse">
                <Collapse.Panel
                  header={
                    <span className="canvas-parameter-inner-title">
                      {" "}
                      {getLabel({
                        label: t("cannedReports:QUOTES"),
                        tooltip: tooltip_quotes,
                      })}
                    </span>
                  }
                  key={"options1"}
                >
                  {[{ key: "open", label: t("common:OPEN") }, { key: "close", label: t("common:CLOSE") }].map((ele) => {
                    return (
                      <div>
                        <div className="property-label">
                          {ele.key === "open" || ele.key === "close"
                            ? getLabel({
                                label: ele.label,
                                tooltip:
                                  ele.key === "open"
                                    ? tooltip_openQuotes
                                    : tooltip_closeQuotes,
                              })
                            : ele.label}
                        </div>
                        <Input
                          style={{ width: "105%" }}
                          disabled={canvasValues.isChecked}
                          value={canvasValues[ele.key]}
                          onChange={(e) => {
                            dispatch(
                              hcrActions.handleEditingDsPaneItem({
                                dataSourcePane: hcrDSParameter,
                                itemId: id,
                                key: "canvasValues",
                                value: {
                                  ...canvasValues,
                                  [ele.key]: e.target.value,
                                },
                              }),
                            );
                          }}
                        />
                      </div>
                    );
                  })}
                </Collapse.Panel>
              </Collapse>
            </Collapse.Panel>
          </Collapse>
        </Collapse.Panel>
      </Collapse>
    </div>
  );
}

export default function HCRCanvasParameters({ EditorPanels }) {
  const { t } = useTranslation();
  const activeTab =
    useSelector((state) =>
      state.cannedReports.present.hcrTabData.panes.find(
        (pane) => pane.key === state.cannedReports.present.hcrTabData.activeKey,
      ),
    ) || {};
  const { dsPaneTypes } = activeTab;
  const parameters = dsPaneTypes.find((ele) => ele.key === "parameter") || {};
  const dispatch = useDispatch();
  const HcrPropertiesConfiguration = useSelector(
    (state) =>
      state.cannedReports.present?.hCROldConfigurations
        ?.HcrPropertiesConfiguration || {},
  );
  const { tooltipInfo = {} } = HcrPropertiesConfiguration || {};
  const { tooltip_parameters = {} } = tooltipInfo || {};
  return (
    <div className="canvas-parameters">
      <Collapse size={"small"} className="canvas-property-collapse">
        <Collapse.Panel
          header={
            <span className="canvas-property-title">
              {getLabel({ label: t("cannedReports:PARAMETERS"), tooltip: tooltip_parameters })}
            </span>
          }
          key={"parameter"}
        >
          {parameters.menu.map((parameter) => {
            return (
              <Parameter
                parameter={parameter}
                EditorPanels={EditorPanels}
                parametersMenu={parameters.menu}
                tooltipInfo={tooltipInfo}
              />
            );
          })}
        </Collapse.Panel>
      </Collapse>
    </div>
  );
}

{
  /* <SelectField
                    label={<div className="parameter-label">Filter Type</div>}
                    value={canvasValues.filterType}
                    options={paraTypes.map(paraType => {
                        return {
                            label: paraType,
                            value: paraType
                        }
                    })}
                    width={235}
                    onChange={(value) => {
                        let displayFormat = canvasValues.displayFormat, valueFormat = canvasValues.valueFormat;
                        if (!displayFormat) {
                            displayFormat = getFormat(value);
                        }
                        if (!valueFormat) {
                            valueFormat = getFormat(value);
                        }
                        dispatch(hcrActions.handleEditingDsPaneItem({ dataSourcePane: hcrDSParameter, itemId: id, key: 'canvasValues', value: { ...canvasValues, filterType: value, multipleType: value === hcrParaQueryBasedDropdownList ? true : false, displayFormat, valueFormat }, isFilterTypeChanged: true }));
                    }}
                /> */
}

{
  /* <InputFiled
                    label={<div className="property-label">Default Value</div>}
                    value={canvasValues.defaultValue}
                    onChange={(value) => {
                        dispatch(hcrActions.handleEditingDsPaneItem({ dataSourcePane: hcrDSParameter, itemId: id, key: 'canvasValues', value: { ...canvasValues, defaultValue: value } }));
                    }}
                /> */
}

//     <SelectField
//     label={<div className="parameter-label">{ele.label}</div>}
//     value={canvasValues[ele.key]}
//     options={parametersMenu?.map(para => {
//         return {
//             label: para.name,
//             value: para.name
//         }
//     })}
//     width={110}
//     onChange={(value) => {
//         let dupCanvasVals = { ...canvasValues };
//         if (ele.key === 'start') {
//             if (dupCanvasVals.end === value) {
//                 dupCanvasVals.end = '';
//             }
//         } else if (ele.key === 'end') {
//             if (dupCanvasVals.start === value) {
//                 dupCanvasVals.start = '';
//             }
//         }
//         dispatch(hcrActions.handleEditingDsPaneItem({ dataSourcePane: hcrDSParameter, itemId: id, key: 'canvasValues', value: { ...dupCanvasVals, [ele.key]: value }, isDateRange: true, paraToChange: value }));
//     }}
// />

{
  /* <SelectField
                            label={<div className="parameter-label">Multiple</div>}
                            value={canvasValues.multipleType}
                            options={multipleTypes.map(multiType => {
                                return {
                                    label: multiType.key,
                                    value: multiType.value
                                }
                            })}
                            width={220}
                            onChange={(value) => {
                                dispatch(hcrActions.handleEditingDsPaneItem({ dataSourcePane: hcrDSParameter, itemId: id, key: 'canvasValues', value: { ...canvasValues, multipleType: value } }));
                            }}
                        /> */
}

// <SelectField
//     label={<div className="parameter-label">{ele.label}</div>}
//     value={canvasValues[ele.key]}
//     options={ele.options?.map(opt => {
//         return {
//             label: opt.name,
//             value: opt.name
//         }
//     })}
//     width={110}
//     onChange={(value) => {
//         dispatch(hcrActions.handleEditingDsPaneItem({ dataSourcePane: hcrDSParameter, itemId: id, key: 'canvasValues', value: { ...canvasValues, [ele.key]: value }, isFormatChnged: ele.key.toLowerCase().includes('format') ? true : false }));
//     }}
// />
