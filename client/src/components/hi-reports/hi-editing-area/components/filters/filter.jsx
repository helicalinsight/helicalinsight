import {
  BarsOutlined,
  CaretDownOutlined,
  CaretRightOutlined,
  CloseCircleOutlined,
  CloseOutlined,
  DoubleRightOutlined,
  FunnelPlotOutlined,
  SearchOutlined,
} from "@ant-design/icons";
import { Button, Card, Checkbox, Dropdown, Input, Menu, Tag, Typography } from "antd";
import { isEmpty } from "lodash";
import { useEffect, useRef, useState } from "react";
import OutsideClickHandler from "react-outside-click-handler";
import { useDispatch } from "react-redux";
import { useTranslation } from "react-i18next";
import ErrorFallback from "../../../../../errorBoundry/ErrorFallback";
import { useDebounce } from "../../../../../hooks";
import {
  changeFilterCondition,
  updateFilterAlias
} from "../../../../../redux/actions/hreport.actions";
import {
  getFilterDataType,
  getMinMaxValues,
  inputValueConditions,
  isDateFilter,
  rangeConditions,
  searchConditions
} from "../../../../../utils/filter-utils";
import { getFieldDisplayName } from "../../../../../utils/utilities";
import HITooltip from "../../../../common/components/hi-tooltip";
import { hcrParaDate, hcrParaDateRange, hcrParaInput, hcrParaQueryBasedDropdownList } from "../../../../hi-canned-reports/hcr-constants";
import { handleParaFilterType } from "../../../../hi-canned-reports/hcrHelperMethods";
import notify from "../../../../hi-notifications/notify";
import { dateTypes } from "../../../utils/constants";
import { allConditions } from "../../utils/constants";
import { checkForDisplayDBMonthFunction } from "../../utils/filter-utils";
import { getHTMLColorFormat } from "../../utils/property-utils";
import { themeColor } from "../../../../../theme/themeStyle";
import Advanced from "./advanced";
import BooleanFilter from "./boolean-filter";
import DateFilter from "./date-filter";
import NumericFilter from "./numeric-filter";
import RangeSelection from "./range-selection";
import TextFilter from "./text-filter";

const { Text } = Typography;

const nullConditions = ["IS_NULL", "IS_NOT_NULL"];

const Filter = (props) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const [editing, setEditing] = useState(false);
  const [searchClickType, setSearchClickType] = useState("");
  const [isMouseHover, setIsMouseHover] = useState(false);
  const [showInstantTools, setShowInstantTools] = useState(false);
  const [advanceOpen, setAdvanceOpen] = useState(false);
  const renameInput = useRef(null);
  let { filter,
    reportId,
    dashboardFilter,
    parentComp,
    handleQuotesToggle,
    handleCustomCondition,
    loadValues,
    handleSearch,
    removeFilter,
    handleToggle,
    onChange,
    apiRef,
    filters,
    metadata,
    dateFunctions,
    databaseFunctions,
    mode,
    setFilters,
    isFilterComponent,
    onFilterRequestAbort = () => { },
    filterProperties = {}
  } = props;
  let { uid,
    active,
    showSearch,
    search,
    customCondition,
    condition,
    values,
    drillDownId,
  } = filter;
  if (dashboardFilter) {
    // 7142
    let tempValues = props.allFilters[dashboardFilter.columnName] || [];
    if (!Array.isArray(tempValues) && typeof tempValues === "object") {
      values = Object.values(tempValues)
    } else {
      if (!Array.isArray(tempValues)) {
        values = [tempValues]
      }
      else {
        values = tempValues;
      }
    }
    // end [7142]
  }
  const isHCRFilter = parentComp === "hcr";
  const debouncedSearchTerm = useDebounce(search, 1000);
  let filterName = getFieldDisplayName(filter);
  useEffect(() => {
    if (debouncedSearchTerm !== undefined) {
      searchClickType === "valid" && loadValues({ debouncedSearchTerm, filter })
    }
  }, [debouncedSearchTerm]);
  useEffect(() => {
    if (editing && renameInput.current) {
      renameInput.current.focus();
    }
  }, [editing]);
  const handleOutsideClick = () => {
    if (isFilterComponent && active && !isDateFilter(filter)) {
      handleToggle({ filter })
    }
  }

  const abortFilterValues = () => {
    apiRef.current?.abort()
    if (typeof onFilterRequestAbort === "function") {
      onFilterRequestAbort(filter)
    }
  }
  const handleRename = () => {
    !isReadOnly && setEditing(true);
  };
  const hideAlias = () => {
    setEditing(false);
  };
  const handleAliasing = (event) => {
    switch (event.key) {
      case "Enter":
        handleSetAlias();
        break;
      case "Escape":
        hideAlias();
        break;
    }
  }
  const handleSetAlias = () => {
    let { value } = renameInput.current.input;
    if (value === filterName) {
      setEditing(false);
      return null;
    }
    if (!value) {
      setEditing(false);
      return null;
    }
    setEditing(false);
    if (isHCRFilter) {

    } else {
      dispatch(updateFilterAlias({ uid: filter.uid, alias: value, reportId }))
    }
  }
  const handleSelect = (condition) => {
    checkForDisplayDBMonthFunction(condition, filter, notify, dispatch)
    if (isHCRFilter) {
      const hcrFilterType = {
        IS_ONE_OF: hcrParaQueryBasedDropdownList,
        CONTAINS: hcrParaInput,
        EQUALS: hcrParaDate,
        IN_RANGE: hcrParaDateRange
      }
      handleParaFilterType({ canvasValues: filter.orgPara?.canvasValues, dispatch, id: filter.uid, value: hcrFilterType[condition] })
    } else {
      dispatch(changeFilterCondition({ uid, condition }))
    }
  }

  // filter styles, bug id : 8231
  const isStockRgb = (c, r, g, b) =>
    c &&
    typeof c === "object" &&
    Number(c.r) === r &&
    Number(c.g) === g &&
    Number(c.b) === b &&
    (c.a == null || Number(c.a) === 1 || Number(c.a) === 100);

  let filterHeaderBGColor = "var(--hi-primary-color, #337ab7)";
  let filterHeaderTitleColor = "var(--hi-primary-text, #ffffff)";
  let filterBGColor = themeColor("bg", "#ffffff");
  let filterListItemColor = themeColor("fg", "rgba(55, 55, 55, 1)");
  let filterListItemFontSize = 14
  let filterHeaderFontSize = 12
  if (!isEmpty(filterProperties)) {
    if (filterProperties.filterHeaderBGColor && !isStockRgb(filterProperties.filterHeaderBGColor, 51, 122, 183)) {
      filterHeaderBGColor = getHTMLColorFormat(filterProperties.filterHeaderBGColor)
    }
    if (filterProperties.filterHeaderTitleColor && !isStockRgb(filterProperties.filterHeaderTitleColor, 255, 255, 255)) {
      filterHeaderTitleColor = getHTMLColorFormat(filterProperties.filterHeaderTitleColor)
    }
    if (filterProperties.filterBGColor && !isStockRgb(filterProperties.filterBGColor, 255, 255, 255)) {
      filterBGColor = getHTMLColorFormat(filterProperties.filterBGColor)
    }
    if (filterProperties.filterListItemColor && !isStockRgb(filterProperties.filterListItemColor, 55, 55, 55)) {
      filterListItemColor = getHTMLColorFormat(filterProperties.filterListItemColor)
    }
    if (filterProperties.filterListItemFontSize) {
      filterListItemFontSize = filterProperties.filterListItemFontSize
    }
    if (filterProperties.filterHeaderFontSize) {
      filterHeaderFontSize = filterProperties.filterHeaderFontSize
    }
  }

  // instant.dashboard.filter: collapsed shows the label text only
  // (transparent Tag, colored text, no caret, no card border); hovering or
  // expanding reveals the header tools (search, ALL, ...).
  const isInstantDashboardFilterMode = mode === "instant.dashboard.filter";
  let isReadOnly = dashboardFilter || mode === "open" || isInstantDashboardFilterMode
  const isEditMode = ["edit", "create"].includes(mode);
  // let title = <div onClick={handleToggle} >{filterName}</div>
  let title = editing ? (
    <Input
      data-testid={`filter-rename-input-${filterName}`}
      ref={renameInput}
      defaultValue={filterName}
      onKeyDown={handleAliasing}
      onBlur={handleSetAlias}
      className="filter-alias-input"
      bordered={false}
    />
  ) : (
    <Tag
      color={isInstantDashboardFilterMode ? undefined : filterHeaderBGColor}
      style={isInstantDashboardFilterMode ? { color: filterHeaderBGColor } : undefined}
      className={isInstantDashboardFilterMode ? "filter-label-instant-dashboard" : isEditMode ? "filter-label-edit-mode" : isReadOnly ? "filter-label-open-mode" : "filter-label"}
      icon={
        editing || isInstantDashboardFilterMode ? null : (
          <span
            onClick={
              (e) => {
                e.stopPropagation()
                handleToggle({ filter })
              }
            }
            data-testid={`${filterName}-filter-toggle`} className={"cursor-pointer"}>
            {!active ? <CaretRightOutlined /> : <CaretDownOutlined />}
          </span>
        )
      }
      onClick={() => {
        if (isReadOnly) {
          handleToggle({ filter })
        }
      }}
    >
      <Text
        className="filter-title"
        ellipsis={isInstantDashboardFilterMode ? false : true}
        data-testid={`hr-filter-label-${filterName}`}
        onDoubleClick={handleRename}
        style={{
          color: isInstantDashboardFilterMode ? filterHeaderBGColor : filterHeaderTitleColor,
          fontSize: filterHeaderFontSize
        }}
      >
        {drillDownId && (
          <HITooltip title={t("reportTranslation:DRILL_DOWN_FILTER")}>
            <span className="filter-drilldown-icon">
              <DoubleRightOutlined rotate={90} />
            </span>
          </HITooltip>
        )}
        <HITooltip title={filterName}>{filterName}</HITooltip>
      </Text>
    </Tag>
  );

  let conditionList = allConditions?.[getFilterDataType(filter)] || []
  let sortedConditionsList = Object.keys(conditionList)
    .map((key) => {
      return {
        key,
        display: t(`reportTranslation:COND_${key}`, conditionList[key]),
      };
    })
    .sort((a, b) => (a.display > b.display ? 1 : -1));
  const conditionsMenu = (
    <Menu className="filter-conditions-list" selectedKeys={[condition]}>
      {sortedConditionsList.map((item) => {
        return (
          <Menu.Item
            key={item.key}
            onClick={() => handleSelect(item.key)}
            className="hr-filter-condition"
          >
            {item.display}
          </Menu.Item>
        )
      })}
    </Menu>
  )

  let header = (
    <div
      className="filters-drop-left"
      style={{ width: isMouseHover ? "auto" : isReadOnly ? "auto" : "30px" }}
      onMouseLeave={() => setIsMouseHover(false)}
    >
      {!isHCRFilter && searchConditions.includes(condition) && !isDateFilter(filter) && (
        <Button
          data-testid={`filters-search-icon-${reportId}-${uid}`}
          type="link"
          className="filters-extra-btn"
          disabled={getFilterDataType(filter) === "boolean" ? true : false}
          style={getFilterDataType(filter) === "boolean" ? { filter: "opacity(0.2)" } : {}}
          onClick={() => {
            setSearchClickType(debouncedSearchTerm ? "valid" : "inValid")
            handleSearch({ data: { search: "", showSearch: !showSearch }, filter })
            !active && handleToggle({ filter })
          }}
        >
          <HITooltip title={t("reportTranslation:SEARCH_VALUE")}
           >
            <SearchOutlined />
          </HITooltip>
        </Button>
      )}
      <HITooltip title={t("reportTranslation:SELECT_ALL_VALUES")} >
        <span
          className="filters-extra-btn filters-all-btn"
          data-testid={`${filterName}-all-btn`}
          style={{ color: values.includes("_all_") ? "#1890ff" : "" }}
          onClick={() => onChange({ value: "_all_", filter })}
        >
          {t("common:ALL").toUpperCase()}
        </span>
      </HITooltip>
      {(!isReadOnly && !isHCRFilter) && (
        <Dropdown overlay={conditionsMenu} placement="bottomRight" trigger={["click"]}>
          <Button
            type="link"
            className="filters-extra-btn"
            data-testid={`filters-conditions-btn-${reportId}-${filterName}`}
          >
            <HITooltip title={t("reportTranslation:SELECT_CONDITION")}>
              <FunnelPlotOutlined />
            </HITooltip>
          </Button>
        </Dropdown>
      )}
      {(!isReadOnly && !isHCRFilter) && (
        <Dropdown
          overlay={<Advanced reportId={reportId} filter={filter} />}
          placement="bottomLeft"
          trigger={["click"]}
          visible={advanceOpen}
          onVisibleChange={(visible) => {
            if (visible) {
              setAdvanceOpen(true);
            }
          }}
        >
          <Button
            type="link"
            className="filters-advance-btn"
            data-testid={`filters-advance-btn-${reportId}-${filterName}`}
            onMouseOver={() => setIsMouseHover(true)}
            onClick={() => setAdvanceOpen((open) => !open)}
          >
            {
              !advanceOpen && <HITooltip title={t("reportTranslation:ADVANCE_MODE")}> <BarsOutlined /> </HITooltip>
            }
            {
              advanceOpen && <HITooltip title={t("reportTranslation:CLOSE_ADVANCE_MODE")}> <CloseCircleOutlined /> </HITooltip>
            }
          </Button>
        </Dropdown>
      )}
      {(!isReadOnly && !isHCRFilter) && (
        <HITooltip title={t("common:REMOVE")}  >
          <Button type="link" className="filters-close-btn" onClick={() => removeFilter({ filter })}>
            <CloseOutlined />
          </Button>
        </HITooltip>
      )}
    </div>
  );

  let className = active ? "filter-container filter-open" : "filter-container";
  if (isInstantDashboardFilterMode) className += " filter-instant-dashboard-filter";
  let dataType = getFilterDataType(filter);
  let showRange = rangeConditions.includes(condition) && !dateTypes.includes(dataType);
  const listProps = {
    reportId, filter, values, loadValues, abortFilterValues, onChange, mode, isFilterComponent, filterBGColor, filterListItemColor, filterListItemFontSize, isHCRFilter, triggerOnChangeOnMount: props.triggerOnChangeOnMount ?? true
  }
  // instant.dashboard.filter: bordered={false} removes the card border
  // only; the card background (filterBGColor) is kept as-is.
  return (
    <ErrorFallback {...props}>
      <OutsideClickHandler onOutsideClick={handleOutsideClick}>
        <Card size="small" title={title} extra={editing || (isInstantDashboardFilterMode && !showInstantTools && !active) ? null : header} className={className} style={{ background: filterBGColor }} bordered={!isInstantDashboardFilterMode}
          onMouseOver={isInstantDashboardFilterMode ? () => setShowInstantTools(true) : undefined}
          onMouseOut={isInstantDashboardFilterMode ? (e) => { if (!e.currentTarget.contains(e.relatedTarget)) setShowInstantTools(false) } : undefined}>
          {active && (
            <div>
              {showSearch && searchConditions.includes(condition) && !isDateFilter(filter) && (
                <Input
                  data-testid={`filters-search-input-${reportId}-${uid}`}
                  value={search}
                  onChange={(e) => {
                    setSearchClickType("valid")
                    handleSearch({ data: { search: e.target.value, showSearch: true }, filter })
                  }}
                  placeholder={t("common:SEARCH")}
                  className="search-value"
                />
              )}
              {inputValueConditions.includes(condition) && (
                <>
                  {condition === "CUSTOM" && (
                    <Input
                      placeholder={t("reportTranslation:CONDITION")}
                      value={customCondition ? customCondition : ""}
                      onChange={(e) => handleCustomCondition({ value: e.target.value, filter })}
                    />
                  )}
                  {nullConditions.indexOf(condition) > -1 ? null : (
                    <Input
                      data-testid={`filters-value-input-${reportId}-${uid}`}
                      value={values[0] || ""}
                      disabled={nullConditions.indexOf(condition) > -1 || values.includes("_all_")}
                      placeholder={nullConditions.indexOf(condition) > -1 ? "" : t("common:VALUE")}
                      onChange={(e) => onChange({ value: e.target.value, filter })}
                    />
                  )}
                  {condition === "CUSTOM" && dataType !== "numeric" && (
                    <Checkbox onChange={() => handleQuotesToggle({ filter })} checked={filter.encloseInQuotes}>
                      <Text>{t("reportTranslation:ENCLOSE_IN_QUOTES")}</Text>
                    </Checkbox>
                  )}
                </>
              )}
              <TextFilter {...listProps} />
              <BooleanFilter {...listProps} />
              <NumericFilter {...listProps} />
              <DateFilter {...listProps}
                databaseFunctions={databaseFunctions}
                dateFunctions={dateFunctions}
                isReadOnly={isReadOnly}
                dashboardFilter={dashboardFilter}
                changeDashboardFilter={props.changeDashboardFilter}
                setFilters={setFilters}
              />
              {showRange && (
                <RangeSelection
                  reportId={reportId}
                  getMinMaxValues={() => getMinMaxValues({ filter, metadata, reportId, filters, databaseFunctions }, dispatch)}
                  filter={filter}
                  onChange={(value) => { onChange({ value, filter }) }}
                  values={values}
                />
              )}
            </div>
          )}
        </Card>
      </OutsideClickHandler>
    </ErrorFallback>
  )
};

export default Filter;
