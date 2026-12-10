import {
  Button,
  Checkbox,
  Collapse,
  Divider,
  Row,
  Select,
  Space,
  Switch,
  Tooltip,
} from "antd";
import React, { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useDispatch, useSelector } from "react-redux";
import { hcrActions } from "../../../redux/actions";
import { hcrCrosstabMeasuresAggregateFns, hcrDSQuery } from "../hcr-constants";
import { getCrosstabDefaultStyles, hcrCanvasPaneHelperMethods, NoDataTemplate, getCrosstabConfigV2, getHCRCrosstabLayoutOptions, getHCRAdvanceComponentQueryMenu } from "./hcrCanvasPaneHelperMethods";
import CommonProperties from "./hcrTable/commonProperties";
import NodeBorders from "./nodeBorder";
import NodePadding from "./nodePadding";
import { InfoCircleOutlined } from "@ant-design/icons";
import { cloneDeep, isEmpty, isEqual } from "lodash";
import { useFieldSelection } from "../../../hooks/useHCRFieldsSelection";
import ElementProperties from "./elementProperties";
import notify from "../../hi-notifications/notify";
import { getRtlPlacement } from "../../../i18n/direction";
const { getHcrPropertyTooltipInfo } = hcrCanvasPaneHelperMethods;

const normalizeTotalPosition = (position) => {
  const normalizedPosition = (position || "").toString().toUpperCase();
  return ["START", "END"].includes(normalizedPosition) ? normalizedPosition : "END";
};

const CrosstabPropertiesV2 = ({
  EditorPanels,
  nodeConfig,
  onNodeConfigChange = () => { },
}) => {
  const { t, i18n } = useTranslation();
  const { InputFiled, InputNumberFiled, SelectField } = EditorPanels;

  const {
    copiedConfig = {},
    selectedColumnFields: prevSelectedColumnFields = [],
    selectedRowFields: prevSelectedRowFields = [],
    selectedMeasures: prevSelectedMeasures = [],
  } = nodeConfig || {};
  let actualConfig = nodeConfig;
  if (!isEmpty(copiedConfig)) actualConfig = copiedConfig;

  const {
    selectedQueryID,
    selectedFields = [],
    selectedColumnFields = [],
    selectedRowFields = [],
    selectedMeasures = [],
    measuresAggregateMap = {},
    x: crossTabX,
    y: crossTabY,
    id: nodeId,
    isAppliedClicked,
    height: cHeight,
    width: cWidth,
    padding = {},
    isCTConstructed
  } = actualConfig || {};

  const activeTab =
    useSelector((state) =>
      state.cannedReports.present.hcrTabData.panes.find(
        (pane) => pane.key === state.cannedReports.present.hcrTabData.activeKey,
      ),
    ) || {};
  const { dsPaneTypes, selectedQueryId: mainQuery = null, subDataSets = [], activeKey: reportKey, tableStyles = [] } = activeTab || {};
  const subDataSet = subDataSets.find((ds) => ds.id === selectedQueryID),
    isSubDataSetPresent = !isEmpty(subDataSet);

  const designerProperties = useSelector(
    (state) =>
      state.cannedReports.present?.hCROldConfigurations?.HCR?.HCR
        ?.designerProperties || {},
  );
  const HcrPropertiesConfiguration = useSelector(
    (state) =>
      state.cannedReports.present?.hCROldConfigurations
        ?.HcrPropertiesConfiguration || {},
  );
  const { layout = {} } = designerProperties || {};
  const layoutOptions = getHCRCrosstabLayoutOptions(layout, "measure");
  const { crosstab = {}, tooltipInfo } = HcrPropertiesConfiguration || {};
  const { content: availableCrossTabProperties = [] } =
    crosstab?.content?.find((item) => item?.name === "Crosstab") || {};
  const dispatch = useDispatch();
  const {
    tooltip_query = {},
    tooltip_selectFields = {},
    tooltip_selectColumns,
    tooltip_selectRows,
    tooltip_selectMeasures,
    tooltip_repeatColumnHeaders,
    tooltip_repeatRowHeaders,
    tooltip_repeatColumnBreakOffset,
    tooltip_measureAggregateFunctions,
  } = tooltipInfo || {};

  const onPropertyChange = ({ key, value }, otherProperties = {}) => {
    if (key === "selectedMeasures" && value.length > selectedMeasures.length) {
      otherProperties = {
        ...otherProperties,
        measuresAggregateMap: {
          ...measuresAggregateMap,
          [value[value.length - 1]]: hcrCrosstabMeasuresAggregateFns[0],
        },
      };
    }
    if (isEmpty(copiedConfig)) {
      let data = {
        ...cloneDeep(nodeValues),
        [key]: value,
        isAppliedClicked: false,
        ...(otherProperties || {}),
      };
      onNodeConfigChange("copiedConfig", data);
    } else {
      let data = {
        ...cloneDeep(copiedConfig),
        [key]: value,
        isAppliedClicked: false,
        ...(otherProperties || {}),
      };
      onNodeConfigChange("copiedConfig", data);
    }
  };

  const queriesMenu =
    dsPaneTypes
      ?.find((ele) => ele.dataSourcePane === hcrDSQuery)
      ?.menu?.filter(
        (ele) =>
          ele.executeQueryData?.data.length ||
          ele.executeQueryData?.field.length,
      ) || [];
  const selectedQuery = queriesMenu?.find((ele) => ele.id === selectedQueryID);
  const Notify = notify(dispatch);


  let fields = [];
  if (selectedQuery) {
    const { executeQueryData } = selectedQuery || {};
    const { field } = executeQueryData || {};
    fields = field || [];
  }
  useEffect(() => {
    const availableFieldNames = fields.map((field) => field.name);
    const validFields = selectedFields.filter((field) =>
      availableFieldNames.includes(field),
    );
    const validColumnFields = selectedColumnFields.filter((field) =>
      availableFieldNames.includes(field),
    );
    const validRowFields = selectedRowFields.filter((field) =>
      availableFieldNames.includes(field),
    );
    const validMeasures = selectedMeasures.filter((field) =>
      availableFieldNames.includes(field),
    );
    if (
      validFields.length !== selectedFields.length ||
      validColumnFields.length !== selectedColumnFields.length ||
      validRowFields.length !== selectedRowFields.length ||
      validMeasures.length !== selectedMeasures.length
    ) {
      const otherProperties = {};
      if (validColumnFields.length !== selectedColumnFields.length) {
        otherProperties.selectedColumnFields = validColumnFields;
      }
      if (validRowFields.length !== selectedRowFields.length) {
        otherProperties.selectedRowFields = validRowFields;
      }
      if (validMeasures.length !== selectedMeasures.length) {
        otherProperties.selectedMeasures = validMeasures;
      }
      onPropertyChange(
        { key: "selectedFields", value: validFields },
        otherProperties,
      );
    }
  }, [JSON.stringify(fields)]);

  useEffect(() => {
    if (selectedFields.length === 0) {
      const otherProperties = {};
      if (selectedColumnFields.length > 0) {
        otherProperties.selectedColumnFields = [];
      }
      if (selectedRowFields.length > 0) {
        otherProperties.selectedRowFields = [];
      }
      if (selectedMeasures.length > 0) {
        otherProperties.selectedMeasures = [];
      }
      if (Object.keys(otherProperties).length > 0) {
        onPropertyChange({ key: "selectedFields", value: [] }, otherProperties);
      }
    }
  }, [selectedFields.length]);

  const {
    searchStr,
    setSearchStr,
    columnSearchStr,
    setColumnSearchStr,
    rowSearchStr,
    setRowSearchStr,
    measureSearchStr,
    setMeasureSearchStr,
    handleSelectFieldsChange,
    handleSelectColumnFieldsChange,
    handleSelectRowFieldsChange,
    handleSelectMeasuresChange,
    getAvailableColumnFields,
    getFields,
    dropdownRender,
    handleSelectAllClick,
  } = useFieldSelection({
    selectedFields,
    selectedColumnFields,
    selectedRowFields,
    selectedMeasures,
    onPropertyChange,
    availableFields: fields,
  });

  const isApplyButtonDisabled =
    !(
      selectedColumnFields.length &&
      selectedRowFields.length &&
      selectedMeasures.length
    ) || isAppliedClicked,
    isSelectionDisabled = isCTConstructed,
    isDsItemSelectionDisabled = isCTConstructed || !isEmpty(subDataSet);


  let nodeValues = {
    ...actualConfig,
    fontFamily: actualConfig.fontFamily || "Serif",
    fontFill: actualConfig.fontFill || "#000000",
    fill: actualConfig.fill || "#fefefe",
    borders: {
      Top: actualConfig.borders.Top || {
        stroke: 0,
        style: "SOLID",
        color: "#000000",
      },
      Bottom: actualConfig.borders.Bottom || {
        stroke: 0,
        style: "SOLID",
        color: "#000000",
      },
      Right: actualConfig.borders.Right || {
        stroke: 0,
        style: "SOLID",
        color: "#000000",
      },
      Left: actualConfig.borders.Left || {
        stroke: 0,
        style: "SOLID",
        color: "#000000",
      },
    },
    padding: {
      Top: "Top" in actualConfig.padding ? actualConfig.padding.Top : 1,
      Bottom:
        "Bottom" in actualConfig.padding ? actualConfig.padding.Bottom : 1,
      Right: "Right" in actualConfig.padding ? actualConfig.padding.Right : 1,
      Left: "Left" in actualConfig.padding ? actualConfig.padding.Left : 1,
    },
    properties: actualConfig.properties || [],
    measuresLayout: actualConfig.measuresLayout || "vertical",
    enableMeasureHeaders: actualConfig.enableMeasureHeaders || false,
    enableTotalsHeaders: actualConfig.enableTotalsHeaders || false,
    enableGrandTotals: actualConfig.enableGrandTotals !== false,
    enableSubTotals: actualConfig.enableSubTotals !== false,
    grandTotalPosition: normalizeTotalPosition(actualConfig.grandTotalPosition),
    subTotalPosition: normalizeTotalPosition(actualConfig.subTotalPosition),
  };


  const onCheckboxChange = (isChecked, key) => {
    onPropertyChange({ key, value: isChecked });
  };

  const handleQueryChange = (value) => {
    if (value === mainQuery) {
      return Notify.warning({
        message: t("cannedReports:DATASET_USED_AS_MAIN_FOR_CROSSTAB"),
      });
    }
    const selectedSubDataSet = subDataSets.find((ds) => ds.id === value);
    const otherProperties = selectedSubDataSet
      ? { selectedFields: selectedSubDataSet.selectedFields || [] }
      : {};
    onPropertyChange({ key: "selectedQueryID", value }, otherProperties);
  }

  const handleApply = () => {
    let crosstabConfig = {}, crossTabWidth = cWidth, crossTabHeight = cHeight;
    if (!isCTConstructed) {
      const config = getCrosstabConfigV2({
        columnFields: selectedColumnFields,
        rowFields: selectedRowFields,
        measures: selectedMeasures,
        nodeId,
        fields,
        measuresAggregateMap,
        padding,
        tableStyles,
        measuresLayout: nodeValues.measuresLayout,
        enableMeasureHeaders: nodeValues.enableMeasureHeaders,
        enableTotalsHeaders: nodeValues.enableTotalsHeaders,
        enableGrandTotals: nodeValues.enableGrandTotals,
        enableSubTotals: nodeValues.enableSubTotals,
        grandTotalPosition: nodeValues.grandTotalPosition,
        subTotalPosition: nodeValues.subTotalPosition,
      });
      const { columnGroups, rowGroups, measureCells, crosstabHeader, measures, width, height, nodes, styles = [], colWidths, rowHeights } = config || {};
      crossTabWidth = width > cWidth ? width : cWidth;
      crossTabHeight = height > cHeight ? height : cHeight;
      crosstabConfig = {
        config: {
          columnGroups,
          rowGroups,
          measureCells,
          measures,
          nodes,
          crosstabHeader,
          colWidths,
          rowHeights
        }
      }
      dispatch(hcrActions.hcrUpdateTableStyles({
        actionType: "addNewStyles",
        newStyles: styles,
      }))
    }
    dispatch(
      hcrActions.editNode({
        nodeId,
        multiple: true,
        isCrosstab: true,
        propertiesToBeChange: {
          ...cloneDeep(copiedConfig),
          ...crosstabConfig,
          isAppliedClicked: true,
          copiedConfig: {},
          height: crossTabHeight,
          width: crossTabWidth,
          isCTConstructed: true
        },
      }),
    );
    if (!isSubDataSetPresent && !isCTConstructed && selectedQueryID) {
      dispatch(hcrActions.hcrUpdateSubdataSets({
        actionType: "add",
        reportKey,
        id: selectedQueryID,
        name: selectedQuery.name,
        groups: [],
        fields,
        selectedFields,
      }))
    }
  }

  const measuresAggregation = (measures) => {
    return (
      <div className="flex-wrap">
        {measures.map((measure) => {
          return (
            <div>
              <div className="property-label">{measure}</div>
              <Select
                value={measuresAggregateMap[measure]}
                size={"small"}
                className="canvas-parameter-select"
                style={{ width: "100%" }}
                options={hcrCrosstabMeasuresAggregateFns.map((aggregate) => ({
                  label: aggregate,
                  value: aggregate,
                }))}
                showArrow
                onChange={(value) =>
                  onPropertyChange({
                    key: "measuresAggregateMap",
                    value: { ...measuresAggregateMap, [measure]: value },
                  })
                }
                placeholder={t("cannedReports:PLEASE_SELECT_AGGREGATE_FN")}
                disabled={isSelectionDisabled}
              />
            </div>
          );
        })}
      </div>
    );
  };

  const renderTooltipContent = () => {
    return (
      <div>
        <span>{t("cannedReports:GENERATE_CROSSTAB_STEPS_HEADER")}</span>
        <br />
        <span>
          {t("cannedReports:GENERATE_CROSSTAB_STEPS")}
        </span>
        <br />
        <b>{t("cannedReports:NOTE")}: </b>
        <span>
          {t("cannedReports:GENERATE_CROSSTAB_APPLY_NOTE")}
        </span>
      </div>
    );
  };

  const querySelectMenu = getHCRAdvanceComponentQueryMenu(activeTab)

  return (
    <React.Fragment>
      <Collapse
        defaultActiveKey={["crosstab"]}
        size={"small"}
        className="node-property-collapse"
      >
        <Collapse.Panel
          header={
            <span className="node-property-title">
              {t("cannedReports:CROSS_TAB")}
              <Tooltip placement={getRtlPlacement("left", i18n.language)} title={renderTooltipContent()}>
                <InfoCircleOutlined className="ant-property-info-icon" />
              </Tooltip>
            </span>
          }
          key={"crosstab"}
        >
          <div>
            <div className="property-label">
              {getHcrPropertyTooltipInfo({
                label: t("cannedReports:QUERY"),
                tooltip: tooltip_query,
              })}
            </div>
            <Select
              // label={getHcrPropertyTooltipInfo({ label: "Query", tooltip: tooltip_query })}
              value={selectedQueryID}
              options={querySelectMenu.map((query) => ({
                label: query.name,
                value: query.id,
              }))}
              // width={"100%"}
              style={{ width: "100%" }}
              onChange={(value) => handleQueryChange(value)}
              placeholder={t("cannedReports:PLEASE_SELECT_QUERY")}
              allowClear={selectedQueryID ? true : false}
              disabled={isSelectionDisabled}
            />
          </div>
          <div>
            <div className="property-label">
              {getHcrPropertyTooltipInfo({
                label: t("cannedReports:SELECT_FIELDS"),
                tooltip: tooltip_selectFields,
              })}
            </div>
            <Select
              // value={selectedFields}
              value={selectedFields.filter((field) =>
                fields.some((f) => f.name === field),
              )}
              mode="multiple"
              size={"small"}
              className="canvas-parameter-select"
              onChange={handleSelectFieldsChange}
              style={{ width: "100%" }}
              options={fields.map((field) => ({
                label: field.name,
                value: field.name,
              }))}
              showArrow
              allowClear
              maxTagCount={"responsive"}
              dropdownRender={(menu) =>
                dropdownRender(
                  menu,
                  () =>
                    handleSelectAllClick(
                      "selectedFields",
                      getFields(fields, searchStr),
                      searchStr,
                      selectedFields,
                      false,
                      false,
                      false,
                    ),
                  fields,
                  selectedFields,
                  false,
                  false,
                  false,
                )
              }
              onSearch={(value) => setSearchStr(value)}
              searchValue={searchStr}
              onDropdownVisibleChange={() => setSearchStr("")}
              disabled={isDsItemSelectionDisabled}
            />
          </div>
          <div>
            <div className="property-label">
              {getHcrPropertyTooltipInfo({
                label: t("cannedReports:SELECT_COLUMNS"),
                tooltip: tooltip_selectColumns,
              })}
            </div>
            <Select
              value={selectedColumnFields.filter((field) =>
                fields.some((f) => f.name === field),
              )}
              mode="multiple"
              size={"small"}
              className="canvas-parameter-select"
              onChange={handleSelectColumnFieldsChange}
              style={{ width: "100%" }}
              options={getAvailableColumnFields()}
              showArrow
              allowClear
              maxTagCount={"responsive"}
              dropdownRender={(menu) =>
                dropdownRender(
                  menu,
                  () =>
                    handleSelectAllClick(
                      "selectedColumnFields",
                      getFields(selectedFields, columnSearchStr),
                      columnSearchStr,
                      selectedColumnFields,
                      true,
                      false,
                      false,
                    ),
                  selectedFields,
                  selectedColumnFields,
                  true,
                  false,
                  false,
                )
              }
              onSearch={(value) => setColumnSearchStr(value)}
              searchValue={columnSearchStr}
              onDropdownVisibleChange={() => setColumnSearchStr("")}
              disabled={isSelectionDisabled}
            />
          </div>
          <div>
            <div className="property-label">
              {getHcrPropertyTooltipInfo({
                label: t("cannedReports:SELECT_ROWS"),
                tooltip: tooltip_selectRows,
              })}
            </div>
            <Select
              // value={selectedRowFields}
              value={selectedRowFields.filter((field) =>
                fields.some((f) => f.name === field),
              )}
              mode="multiple"
              size={"small"}
              className="canvas-parameter-select"
              onChange={handleSelectRowFieldsChange}
              style={{ width: "100%" }}
              options={
                selectedFields
                  ?.filter((field) => !selectedColumnFields.includes(field))
                  ?.map((field) => ({ label: field, value: field })) || []
              }
              showArrow
              allowClear
              maxTagCount={"responsive"}
              dropdownRender={(menu) =>
                dropdownRender(
                  menu,
                  () =>
                    handleSelectAllClick(
                      "selectedRowFields",
                      getFields(
                        selectedFields?.filter(
                          (field) => !selectedColumnFields.includes(field),
                        ),
                        rowSearchStr,
                      ),
                      rowSearchStr,
                      selectedRowFields,
                      false,
                      true,
                      false,
                    ),
                  selectedFields?.filter(
                    (field) => !selectedColumnFields.includes(field),
                  ),
                  selectedRowFields,
                  false,
                  true,
                  false,
                )
              }
              onSearch={(value) => setRowSearchStr(value)}
              searchValue={rowSearchStr}
              onDropdownVisibleChange={() => setRowSearchStr("")}
              disabled={isSelectionDisabled}
            />
          </div>
          <div>
            <div className="property-label">
              {getHcrPropertyTooltipInfo({
                label: t("cannedReports:SELECT_MEASURES"),
                tooltip: tooltip_selectMeasures,
              })}
            </div>
            <Select
              value={selectedMeasures.filter((field) =>
                fields.some((f) => f.name === field),
              )}
              mode="multiple"
              size={"small"}
              className="canvas-parameter-select"
              onChange={handleSelectMeasuresChange}
              style={{ width: "100%" }}
              options={
                selectedFields?.map((field) => ({
                  label: field,
                  value: field,
                })) || []
              }
              showArrow
              allowClear
              maxTagCount={"responsive"}
              dropdownRender={(menu) =>
                dropdownRender(
                  menu,
                  () =>
                    handleSelectAllClick(
                      "selectedMeasures",
                      getFields(selectedFields, measureSearchStr),
                      measureSearchStr,
                      selectedMeasures,
                      false,
                      false,
                      true,
                    ),
                  selectedFields,
                  selectedMeasures,
                  false,
                  false,
                  true,
                )
              }
              onSearch={(value) => setMeasureSearchStr(value)}
              searchValue={measureSearchStr}
              onDropdownVisibleChange={() => setMeasureSearchStr("")}
              disabled={isSelectionDisabled}
            />
          </div>

          {
            selectedMeasures?.length > 1 ? (
              <div>
                <Divider className="group-divider" />
                <div>
                  <Tooltip title={t("cannedReports:MEASURES_LAYOUT_TOOLTIP")}>
                    <div className="property-label">{t("cannedReports:MEASURES_LAYOUT")}</div>
                  </Tooltip>
                  <Select
                    value={nodeValues.measuresLayout}
                    options={layoutOptions.map((layout) => {
                      return {
                        label: layout,
                        value: layout === "Horizontal Layout" ? "horizontal" : layout === "Vertical Layout" ? "vertical" : layout,
                      };
                    })}
                    style={{ width: "100%" }}
                    onChange={(value) => { onPropertyChange({ key: "measuresLayout", value }) }}
                    placeholder={t("cannedReports:SELECT_MEASURE_LAYOUT")}
                    disabled={isSelectionDisabled}
                  />
                </div>
                <div>
                  <Tooltip title={t("cannedReports:MEASURE_LABELS_COL_HEADERS_TOOLTIP")}>
                    <div className="parameter-label">
                      {t("cannedReports:MEASURE_LABELS_IN_COLUMN_HEADERS")}
                    </div>
                  </Tooltip>
                  <Switch
                    checked={nodeValues.enableMeasureHeaders}
                    onChange={(value) => {
                      onPropertyChange({ key: "enableMeasureHeaders", value })
                    }}
                    disabled={isSelectionDisabled}
                  />
                </div>
                <div>
                  <Tooltip title={t("cannedReports:MEASURE_LABELS_COL_TOTALS_HEADERS_TOOLTIP")}>
                    <div className="parameter-label">
                      {t("cannedReports:MEASURE_LABELS_IN_COLUMN_TOTALS_HEADERS")}
                    </div>
                  </Tooltip>
                  <Switch
                    checked={nodeValues.enableTotalsHeaders}
                    onChange={(value) => {
                      onPropertyChange({ key: "enableTotalsHeaders", value })
                    }}
                    disabled={isSelectionDisabled}
                  />
                </div>
              </div>
            ) : null
          }

          {
            selectedMeasures?.length ? (
              <div>
                <div>
                  <Tooltip title={t("cannedReports:GRAND_TOTALS_TOOLTIP")}>
                    <div className="parameter-label">{t("cannedReports:GRAND_TOTALS")}</div>
                  </Tooltip>
                  <Switch
                    checked={nodeValues.enableGrandTotals}
                    onChange={(value) => {
                      onPropertyChange({ key: "enableGrandTotals", value })
                    }}
                    disabled={isSelectionDisabled}
                  />
                </div>
                <div>
                  <div className="property-label">{t("cannedReports:GRAND_TOTAL_POSITION")}</div>
                  <Select
                    value={nodeValues.grandTotalPosition}
                    options={[
                      { label: t("common:START"), value: "START" },
                      { label: t("common:END"), value: "END" }
                    ]}
                    style={{ width: "100%" }}
                    onChange={(value) => { onPropertyChange({ key: "grandTotalPosition", value }) }}
                    disabled={isSelectionDisabled || !nodeValues.enableGrandTotals}
                  />
                </div>
                <div>
                  <Tooltip title={t("cannedReports:SUB_TOTALS_TOOLTIP")}>
                    <div className="parameter-label">{t("cannedReports:SUB_TOTALS")}</div>
                  </Tooltip>
                  <Switch
                    checked={nodeValues.enableSubTotals}
                    onChange={(value) => {
                      onPropertyChange({ key: "enableSubTotals", value })
                    }}
                    disabled={isSelectionDisabled}
                  />
                </div>
                <div>
                  <div className="property-label">{t("cannedReports:SUB_TOTAL_POSITION")}</div>
                  <Select
                    value={nodeValues.subTotalPosition}
                    options={[
                      { label: t("common:START"), value: "START" },
                      { label: t("common:END"), value: "END" }
                    ]}
                    style={{ width: "100%" }}
                    onChange={(value) => { onPropertyChange({ key: "subTotalPosition", value }) }}
                    disabled={isSelectionDisabled || !nodeValues.enableSubTotals}
                  />
                </div>
              </div>
            ) : null
          }

          {selectedMeasures?.length ? (
            <div>
              <Divider className="group-divider" />
              <div className="property-label-12">
                {getHcrPropertyTooltipInfo({
                  label: t("cannedReports:MEASURE_AGGREGATE_FUNCTIONS"),
                  tooltip: tooltip_measureAggregateFunctions,
                })}
              </div>
              {measuresAggregation(selectedMeasures)}
              <Divider className="group-divider" />
            </div>
          ) : null}
          <InputNumberFiled
            label={
              <div className="property-label">
                {getHcrPropertyTooltipInfo({
                  label: t("cannedReports:COLUMN_BREAK_OFFSET"),
                  tooltip: tooltip_repeatColumnBreakOffset,
                })}
              </div>
            }
            value={nodeValues?.["columnBreakOffset"] || ""}
            onKeyDown={(e) => {
              if (e.key === "-" || e.key === "e") {
                e.preventDefault();
              }
            }}
            min={0}
            onChange={(value) => {
              onPropertyChange({ key: "columnBreakOffset", value });
            }}
          />

          <CommonProperties
            properties={availableCrossTabProperties}
            excludeProperties={[
              "styleNameReference",
              "datasetExpression",
              "datasetRun",
            ]}
            {...{
              designerProperties,
              nodeValues,
              onPropertyChange,
              onCheckboxChange,
              tooltipInfo,
              EditorPanels,
            }}
          />

          <Checkbox
            style={{ marginInlineStart: 0 }}
            onChange={(e) => {
              onCheckboxChange(e.target.checked, "repeatColumnHeaders");
            }}
            checked={nodeValues["repeatColumnHeaders"]}
          >
            <div className="property-label">
              {getHcrPropertyTooltipInfo({
                label: t("cannedReports:REPEAT_COLUMN_HEADERS"),
                tooltip: tooltip_repeatColumnHeaders,
              })}
            </div>
          </Checkbox>
          <br />
          <Checkbox
            style={{ marginInlineStart: 0 }}
            onChange={(e) => {
              onCheckboxChange(e.target.checked, "repeatRowHeaders");
            }}
            checked={nodeValues["repeatRowHeaders"]}
          >
            <div className="property-label">
              {getHcrPropertyTooltipInfo({
                label: t("cannedReports:REPEAT_ROW_HEADERS"),
                tooltip: tooltip_repeatRowHeaders,
              })}
            </div>
          </Checkbox>
          <br />
        </Collapse.Panel>

        {/* crosstab properties */}
        <Collapse size={"small"} className="node-property-collapse">
          <Collapse.Panel
            header={<span className="node-property-title">{t("cannedReports:BORDERS")}</span>}
            key={"borders"}
          >
            <NodeBorders
              nodeValues={nodeValues}
              onPropertyChange={onPropertyChange}
              InputNumberFiled={InputNumberFiled}
              SelectField={SelectField}
            />
          </Collapse.Panel>
        </Collapse>
        <Collapse size={"small"} className="node-property-collapse">
          <Collapse.Panel
            header={<span className="node-property-title">{t("cannedReports:PADDING")}</span>}
            key={"padding"}
          >
            <NodePadding
              nodeValues={nodeValues}
              onPropertyChange={onPropertyChange}
              InputNumberFiled={InputNumberFiled}
            />
          </Collapse.Panel>
        </Collapse>
        {/* <Collapse size={"small"} className="node-property-collapse">
          <Collapse.Panel
            header={<span className="node-property-title">Crosstab Configuration</span>}
            key={"configuration"}
          >
            <div>
              <div className="property-label">Measures Layout</div>
              <Select
                value={nodeValues.measuresLayout}
                options={
                  [
                    { label: "Vertical", value: "vertical" },
                    { label: "Horizontal", value: "horizontal" }
                  ]
                }
                style={{ width: "100%" }}
                onChange={(value) => { onPropertyChange({ key: "measuresLayout", value }) }}
                placeholder="Select Measure Layout"
                disabled={isSelectionDisabled}
              />
            </div>
            <div>
              <div className="parameter-label">
                Add Measure Headers
              </div>
              <Switch
                checked={nodeValues.enableMeasureHeaders}
                onChange={(value) => {
                  onPropertyChange({ key: "enableMeasureHeaders", value })
                }}
                disabled={isSelectionDisabled}
              />
            </div>
            <div>
              <div className="parameter-label">
                Add Totals Headers
              </div>
              <Switch
                checked={nodeValues.enableTotalsHeaders}
                onChange={(value) => {
                  onPropertyChange({ key: "enableTotalsHeaders", value })
                }}
                disabled={isSelectionDisabled}
              />
            </div>
          </Collapse.Panel>
        </Collapse> */}
      </Collapse>
      <Collapse size={"small"} className="node-property-collapse">
        <Collapse.Panel
          header={<span className="node-property-title">{t("common:PROPERTIES")}</span>}
          key={"Properties"}
        >
          <ElementProperties
            InputFiled={InputFiled}
            getLabel={getHcrPropertyTooltipInfo}
            component={t("cannedReports:CROSSTAB")}
            properties={nodeValues.properties || []}
            componentId={nodeValues.id}
            onPropertyChange={(updatedProperties) => {
              onPropertyChange({ key: "properties", value: updatedProperties });
            }}
          />
        </Collapse.Panel>
      </Collapse>
      <Divider className="group-divider" />
      <Space align="end">
        <Button
          disabled={isApplyButtonDisabled}
          type="link"
          onClick={handleApply}
        >
          {t("common:APPLY")}
        </Button>{" "}
      </Space>
    </React.Fragment>
  );
};

export default CrosstabPropertiesV2;
