import { Col, Collapse, Input, Row, Switch, Tooltip } from "antd";
import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useTranslation } from "react-i18next";
import { setShowAllVizualizations, updateCardProperties, updateCustomChart, updateSubVizType } from "../../../../../redux/actions/hreport.actions";
import { toCapitalize } from "../../../../../utils/text-utils";
import ShortCutText from "../../../../common/hi-shortcuts/hi-shortcuts";
import CustomChartEditor from "../../../hi-viz-area/custom-charts/custom-chart-editor";
import { generateReport } from "../../../utils/base";
import { vizListNew } from "../../utils/constants";
import { checkIsSubVizApplicable } from "../../utils/marks-utils";
const { Panel } = Collapse;

const VIZ_CHILD_TITLE_KEYS = {
  bar: "reportTranslation:VIZ_CHILD_BAR",
  line: "reportTranslation:VIZ_CHILD_LINE",
  area: "reportTranslation:VIZ_CHILD_AREA",
  point: "reportTranslation:VIZ_CHILD_POINT",
  tick: "reportTranslation:VIZ_CHILD_TICK",
  arc: "reportTranslation:VIZ_CHILD_ARC",
  doughnut: "reportTranslation:VIZ_CHILD_DOUGHNUT",
  heatmap: "reportTranslation:VIZ_CHILD_HEATMAP",
  text: "reportTranslation:VIZ_CHILD_TEXT",
  "word cloud": "reportTranslation:VIZ_CHILD_WORD_CLOUD",
  waterfall: "reportTranslation:VIZ_CHILD_WATERFALL",
  radar: "reportTranslation:VIZ_CHILD_RADAR",
  progress: "reportTranslation:VIZ_CHILD_PROGRESS",
  relation: "reportTranslation:VIZ_CHILD_RELATION",
  calendar: "reportTranslation:VIZ_CHILD_CALENDAR",
  table: "reportTranslation:VIZ_CHILD_TABLE",
  "grid table": "reportTranslation:VIZ_CHILD_GRID_TABLE",
  kpi: "reportTranslation:VIZ_CHILD_KPI",
  trend: "reportTranslation:VIZ_CHILD_TREND",
  vf: "reportTranslation:VIZ_CHILD_VF",
};

const VIZ_TOOLTIP_KEYS = {
  "at least 1 dimension and 1 measure is required": "reportTranslation:VIZ_REQ_1DIM_1MEAS",
  "at least 1 measure is required": "reportTranslation:VIZ_REQ_1MEAS",
  "at least 1 dimension is required columns and 1 in rows": "reportTranslation:VIZ_REQ_1DIM_COL_ROW",
  "at least 1 dimension in columns and 1 dimension in rows is required": "reportTranslation:VIZ_REQ_1DIM_COL_ROW",
  "1 dimension and at least 1 measure is required": "reportTranslation:VIZ_REQ_EXACT_1DIM_1MEAS",
  "only 1 dimension is required": "reportTranslation:VIZ_REQ_ONLY_1DIM",
  "1 measure is required": "reportTranslation:VIZ_REQ_ONLY_1MEAS",
  "only 1 measure is required": "reportTranslation:VIZ_REQ_ONLY_1MEAS",
  "at least 1 date column is required in columns": "reportTranslation:VIZ_REQ_1DATE_COL",
  "at least 1 geographic dimension is required": "reportTranslation:VIZ_REQ_1GEO_DIM",
  "create your custom chart.": "reportTranslation:VIZ_TIP_VF",
  "displays the data in a row wise table. rows and columns configuration will be ignored while visualizing.": "reportTranslation:VIZ_TIP_TABLE",
  "grid table reports summarize data in a tabular format across multiple dimensions.": "reportTranslation:VIZ_TIP_S2CHART",
};

const VizListNew = ({ getApi, vizRef, reportId }) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const [vizSearch, setVizSearch] = useState("");
  const [localSelectedType, setLocalSelectedType] = useState("")
  const activeReport = useSelector((state) => {
    let activeReport = state.hreport.present.reports.find((report) => report.id === reportId);
    return activeReport;
  });
  let subVizType = "";
  let allMark = {};
  if (activeReport) {
    allMark = activeReport.marksList?.find((item) => item?.value === "_all_");
    subVizType = allMark?.subVizType
  }
  const { user = {} } = useSelector((state) => state.app.applicationSettingsData.userData);
  const customChartOptions = { selected: false, drawer: false, applied: false }
  const { selectedType, customChart: { selected: isCustomChartSelected, code: customCode, drawer, applied }, showAllVisualizations } = activeReport || {};

  const handleChangeSubViz = (name, type) => {
    if (type === "VF") {
      dispatch(updateCustomChart({ selected: true, drawer: true }))
      return;
    }
    if (type === "Card" && name === "table") {
      dispatch(updateCardProperties({
        properties: {
          isTrend: true,
          displayTrend: ['trend', 'value'],
          trendPrefix: 'vs.',
        }
      }))
    }
    dispatch(updateSubVizType({ value: '_all_', name, id: allMark?.id }))
    setLocalSelectedType(type)
    let modifiedMarksList = activeReport?.marksList?.map((item) => {
      return {
        ...item,
        subVizType: name
      }
    })
    generateReport(
      { ...activeReport, marksList: modifiedMarksList, selectedType: type, user, customChart: { ...activeReport?.customChart, ...customChartOptions } },
      dispatch,
      getApi
    );
    dispatch(updateCustomChart(customChartOptions))
  }

  const handleClick = (type) => {
    switch (type) {
      case 'Table':
        handleChangeSubViz('Table', 'Table')
        break;
      case 'S2Chart':
        handleChangeSubViz('S2Chart', 'S2Chart')
        break;
      case 'VF':
        handleChangeSubViz('VF', 'VF')
        break;
      case 'GridChart':
        handleChangeSubViz('bar', 'GridChart')
        break;
      case 'Antcharts':
        handleChangeSubViz('bar', 'Antcharts')
        break;
      case 'MapChart':
        handleChangeSubViz('point', 'MapChart')
        break;
      case 'Card':
        handleChangeSubViz('kpi', 'Card')
        break;
      default:
        break;
    }
  }

  vizRef.current = handleClick


  const checkIsActiveSubViz = (type, selectedType, name) => {
    if (type === selectedType && ['Table', 'S2Chart', 'VF'].includes(selectedType)) {
      return true;
    }
    return (type === selectedType && subVizType === name)
  }

  useEffect(() => {
    setLocalSelectedType(selectedType)
  }, [selectedType])

  const getChildLabel = (item) => {
    const raw = (item.title || item.name || "").toLowerCase().trim();
    if (VIZ_CHILD_TITLE_KEYS[raw]) {
      return t(VIZ_CHILD_TITLE_KEYS[raw]);
    }
    const { capitalize = true } = item || {};
    return item.title ? (!capitalize ? item.title : toCapitalize(item.title)) : toCapitalize(item.name);
  };

  const getChildTooltip = (tooltip) => {
    if (!tooltip) return tooltip;
    const key = VIZ_TOOLTIP_KEYS[tooltip.toLowerCase().trim()];
    return key ? t(key) : tooltip;
  };

  const renderChildren = (data = [], type, selectedType, parentName) => {
    const translatedParent = t(`reportTranslation:VIZ_${type.toUpperCase()}`, parentName);
    const searchLower = vizSearch.toLowerCase();
    return data
      .filter((item) => {
        const translatedTitle = getChildLabel(item);
        return (
          parentName.toLowerCase().includes(searchLower) ||
          translatedParent.toLowerCase().includes(searchLower) ||
          item.name.toLowerCase().includes(searchLower) ||
          translatedTitle.toLowerCase().includes(searchLower)
        );
      })
      .map((item, i, _arr) => {
        let disabled = checkIsSubVizApplicable(type, item.name, activeReport.fields)
        let cName = "hi-viz-item-children" + ((checkIsActiveSubViz(type, selectedType, item.name) && !!disabled) ? " hi-viz-item-children-active" : "") + (!disabled ? " hi-viz-item-children-disabled" : "")
        const title = getChildLabel(item)
        const isSingle = _arr.length === 1;
        return (
          <Tooltip title={getChildTooltip(item.tooltip)}>
            <div
              key={i}
              data-testid={`hi-item-child-${item.key}`}
              className={cName}
              onClick={() => {
                if (!disabled) return;
                handleChangeSubViz(item.name, type)
              }}
            >
              <span>{item.icon}</span>
              <span className={"hi-viz-item-children-title" + (!isSingle ? " ellipsis" : "")}>{title}</span>
            </div>
          </Tooltip>
        )
      })
  }

  const getHeaderNode = (viz, selectedType) => {
    const { displayName, type, tooltip } = viz
    let style = {}
    if (type === selectedType) {
      style.color = "#2691e9"
    }
    const tipKey = `reportTranslation:VIZ_TIP_${type.toUpperCase()}`;
    return (
      <Tooltip title={t(tipKey, tooltip)}>
        <span style={style} data-testid={`hi-header-item-${viz.key}`}>
          <ShortCutText scLocation={viz?.scLocation} text={viz.scDisplay}>
            {t(`reportTranslation:VIZ_${type.toUpperCase()}`, displayName)}
          </ShortCutText>
        </span>
      </Tooltip>
    )
  }

  const handleVizUIChange = (value) => {
    dispatch(setShowAllVizualizations(value))
  }


  return (
    <div className="hr-viz-list-area-new" data-testid="hi-viz-list-area-new">
      <div>
        <Input
          placeholder={t("common:SEARCH_PLACEHOLDER")}
          allowClear={true}
          value={vizSearch}
          onChange={(e) => setVizSearch(e.target.value)}
        />
      </div>

      <div className="hr-editing-area-viz-switch" data-testid="hr-editing-area-viz-switch">
        <span>{t("reportTranslation:SHOW_ALL_VISUALIZATIONS")}: </span>
        <Switch
          size={"small"}
          checked={showAllVisualizations}
          onChange={handleVizUIChange}
        />
      </div>

      <div className="hr-viz-list">
        <Row>
          {vizListNew
            .filter((viz) => {
              const searchLower = vizSearch.toLowerCase();
              const translatedDisplay = t(`reportTranslation:VIZ_${viz.type.toUpperCase()}`, viz.displayName);
              let isItemPresent =
                viz.displayName.toLowerCase().includes(searchLower) ||
                translatedDisplay.toLowerCase().includes(searchLower);
              let checkIsPresentInChildren = viz?.children?.find((item) => {
                return (
                  item.name.toLowerCase().includes(searchLower) ||
                  getChildLabel(item).toLowerCase().includes(searchLower)
                );
              });
              return isItemPresent || checkIsPresentInChildren;
            })
            .map((viz, i) => {
              return (
                <Col key={i} span={24}>
                  <Collapse
                    expandIcon={null}
                    key={viz.key}
                    defaultActiveKey={['Grid Chart', 'Chart', 'Maps', 'Table', 'Grid Table', 'VF', 'Card']}
                  >
                    <Panel key={viz.displayName} header={getHeaderNode(viz, localSelectedType)} className="hi-viz-item-panel">
                      <div className="hi-viz-item-children-container">
                        {renderChildren(viz.children, viz.type, localSelectedType, viz.displayName)}
                      </div>
                    </Panel>
                  </Collapse>
                </Col>
              );
            })}
        </Row>
      </div>
      {isCustomChartSelected && <CustomChartEditor open={drawer} code={customCode} report={activeReport} />}
    </div >
  );
};

export default VizListNew;
