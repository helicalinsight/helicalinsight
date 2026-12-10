import { CheckOutlined, CloseOutlined, CopyOutlined, InfoCircleOutlined } from '@ant-design/icons';
import { Button, Drawer, message, Tooltip } from 'antd';
import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { copyToClipboard } from '../../../common/json-editor';
import { reportInfo } from './utilities';
import { getRtlPlacement } from "../../../../i18n/direction";

const initialInfo = {
    titleKey: "",
    open: false,
    active: null,
}

const CustomChartInfo = () => {
    const { t } = useTranslation();
    const [info, setInfo] = React.useState(initialInfo)
    return (
        <div style={{ width: "100%" }} data-testid="custom-chart-info-container">
            <h2>{t("reportTranslation:VF_INFO_TITLE")}</h2>
            <CustomDiv>
                <h3>{t("reportTranslation:VF_OVERVIEW_TITLE")}</h3>
                <p>{t("reportTranslation:VF_OVERVIEW_P1")}</p>
                <p>{t("reportTranslation:VF_OVERVIEW_P2")}</p>
            </CustomDiv>
            <CustomDiv>
                <h3>{t("reportTranslation:VF_ACCESS_VARS_TITLE")}</h3>
                <p>{t("reportTranslation:VF_ACCESS_VARS_INTRO")}</p>
                <ul>
                    <li><b>data:</b> {t("reportTranslation:VF_VAR_DATA_DESC")}</li>
                    <li><b>report:</b> {t("reportTranslation:VF_VAR_REPORT_DESC")} <InfoIcon title={t("reportTranslation:VF_CLICK_TO_SEE_DETAIL")} onClick={() => { setInfo({ titleKey: "reportTranslation:VF_REPORT_INFO_TITLE", open: true, active: "report" }) }} /></li>
                    <li><b>components:</b> {t("reportTranslation:VF_VAR_COMPONENTS_DESC")} <InfoIcon title={t("reportTranslation:VF_CLICK_TO_SEE_DETAIL")} onClick={() => { setInfo({ titleKey: "reportTranslation:VF_COMPONENTS_INFO_TITLE", open: true, active: "components" }) }} /></li>
                    <li><b>helperFunctions:</b> {t("reportTranslation:VF_VAR_HELPERS_DESC")} <InfoIcon title={t("reportTranslation:VF_CLICK_TO_SEE_DETAIL")} onClick={() => { setInfo({ titleKey: "reportTranslation:VF_HELPERS_INFO_TITLE", open: true, active: "helperFunctions" }) }} /></li>
                </ul>
                <p>{t("reportTranslation:VF_DATA_PROP_EXPLANATION")}</p>
                <p>{t("reportTranslation:VF_CHARTS_AXES_EXPLANATION")}</p>
            </CustomDiv>
            <CustomDiv>
                <h3>{t("reportTranslation:VF_EXAMPLES_TITLE")}</h3>
                <p>{t("reportTranslation:VF_EXAMPLES_INTRO")}</p>
                <CustomDiv>
                    <h4>{t("reportTranslation:VF_CHART_EXAMPLE_TITLE")}</h4>
                    <p>{t("reportTranslation:VF_CHART_EXAMPLE_DESC")}</p>
                    <CodeExample title="Chart" code={moreChartExample} />
                </CustomDiv>
                <CustomDiv>
                    <h4>{t("reportTranslation:VF_GRID_CHART_EXAMPLE_TITLE")}</h4>
                    <p>{t("reportTranslation:VF_GRID_CHART_EXAMPLE_DESC")}</p>
                    <CodeExample title="Grid Chart" code={gridChartExample} />
                </CustomDiv>
                <CustomDiv>
                    <h4>{t("reportTranslation:VF_TABLE_EXAMPLE_TITLE")}</h4>
                    <p>{t("reportTranslation:VF_TABLE_EXAMPLE_DESC")}</p>
                    <p>{t("reportTranslation:VF_TABLE_EXAMPLE_DESC2")}</p>
                    <CodeExample title="Table" code={tableExample} />
                </CustomDiv>
                <CustomDiv>
                    <h4>{t("reportTranslation:VF_GRID_TABLE_EXAMPLE_TITLE")}</h4>
                    <p>{t("reportTranslation:VF_GRID_TABLE_EXAMPLE_DESC")}</p>
                    <CodeExample title="GridTable" code={gridTableExample} />
                    <p>{t("reportTranslation:VF_GRID_TABLE_CUSTOM_DESC")}</p>
                    <CodeExample title="GridTable Customization" code={gridTableCustomizationExample} />
                </CustomDiv>
                <CustomDiv>
                    <h4>{t("reportTranslation:VF_MAPS_EXAMPLE_TITLE")}</h4>
                    <p>{t("reportTranslation:VF_MAPS_EXAMPLE_DESC")}</p>
                    <CodeExample title="Maps" code={mapVariantExample} />
                </CustomDiv>
                <CustomDiv>
                    <h4>{t("reportTranslation:VF_CARD_EXAMPLE_TITLE")}</h4>
                    <p>{t("reportTranslation:VF_CARD_EXAMPLE_DESC")}</p>
                    <CodeExample title="Card" code={kpiCardExample} />
                </CustomDiv>
            </CustomDiv>
            <CustomDiv>
                <p><b>{t("common:NOTE")}:</b> {t("reportTranslation:VF_EXAMPLES_NOTE")}</p>
            </CustomDiv>
            <Drawer
                title={info.titleKey ? t(info.titleKey) : ""}
                placement={getRtlPlacement("right")}
                width="45%"
                onClose={() => setInfo(initialInfo)}
                visible={info.open}
                className='hi-custom-chart-editor-drawer'
                closeIcon={<CloseOutlined />}
            >
                {info.open ? (
                    <div>
                        {info.active === "report" ? <ReportInfo /> : null}
                        {info.active === "components" ? <ComponentsInfo /> : null}
                        {info.active === "helperFunctions" ? <HelperFunctionsInfo /> : null}
                    </div>
                ) : null}
            </Drawer>
        </div>
    )
}

export default CustomChartInfo

const CodeExample = ({ title, code }) => {
    const { t } = useTranslation();
    const [copied, setCopied] = useState(false);
    const copyTimerRef = useRef(null);

    useEffect(() => () => clearTimeout(copyTimerRef.current), []);

    const handleCopy = async (event) => {
        event.stopPropagation();
        try {
            await copyToClipboard(code);
            setCopied(true);
            clearTimeout(copyTimerRef.current);
            copyTimerRef.current = setTimeout(() => setCopied(false), 2500);
        } catch {
            message.error(t("reportTranslation:VF_COPY_EXAMPLE_FAILED", { title }));
        }
    };

    return (
        <div style={{ position: "relative" }}>
            <Tooltip title={copied ? t("reportTranslation:VF_COPIED_TO_CLIPBOARD") : t("reportTranslation:VF_COPY_EXAMPLE", { title })}>
                <Button
                    type="text"
                    size="small"
                    aria-label={copied ? t("reportTranslation:VF_COPIED_TO_CLIPBOARD") : t("reportTranslation:VF_COPY_EXAMPLE", { title })}
                    icon={copied ? <CheckOutlined /> : <CopyOutlined />}
                    onClick={handleCopy}
                    style={{
                        position: "absolute",
                        top: 4,
                        right: 4,
                        zIndex: 1,
                        color: copied ? "#52c41a" : "#efeeee",
                        background: "#333"
                    }}
                />
            </Tooltip>
            <pre className="custom-chart-code" style={{ paddingTop: 40 }}>
                {code}
            </pre>
        </div>
    );
};

const ReportInfo = () => {
    const { t } = useTranslation();
    return (
        <div>
            <h3>{t("reportTranslation:REPORT")}</h3>
            <p>{t("reportTranslation:VF_REPORT_DRAWER_DESC")}</p>
            <p>{t("reportTranslation:VF_REPORT_DRAWER_FIELDS")}</p>
            <ul>
                {Object.keys(reportInfo).map((item, index) => {
                    return (
                        <li key={index}><b>{item}</b> : {reportInfo[item]}</li>
                    )
                })}
            </ul>
        </div>
    )
}

const ComponentsInfo = () => {
    const { t } = useTranslation();
    return (
        <div>
            <h2>{t("reportTranslation:VF_COMPONENTS_TITLE")}</h2>
            <p>{t("reportTranslation:VF_COMPONENTS_P1")}</p>
            <p>{t("reportTranslation:VF_COMPONENTS_P2")}</p>
            <p>{t("reportTranslation:VF_COMPONENTS_P3")}</p>
            <h3>{t("reportTranslation:VF_ANTD_COMPONENTS_TITLE")}</h3>
            <ul>
                <li>AutoComplete</li>
                <li>Cascader</li>
                <li>Checkbox</li>
                <li>ColorPicker</li>
                <li>DatePicker</li>
                <li>Form</li>
                <li>Input</li>
                <li>InputNumber</li>
            </ul>
            <h3>{t("reportTranslation:VF_MORE_CHART_COMPONENTS_TITLE")}</h3>
            <ul>
                <li>Bar</li>
                <li>Line</li>
                <li>Area</li>
                <li>Pie</li>
                <li>Heatmap</li>
                <li>Radar</li>
            </ul>
            <h3>{t("reportTranslation:VF_ANTD_PLOTS_COMPONENTS_TITLE")}</h3>
            <ul>
                <li>Box, Bullet, Column, Funnel, Histogram, Liquid, Gauge</li>
                <li>Progress, RingProgress, Rose, Chord, Scatter</li>
                <li>TinyArea, TinyColumn, TinyLine, DualAxes, Waterfall</li>
                <li>WordCloud, Sunburst, Stock, RadialBar, Sankey, Treemap</li>
                <li>Violin, Venn, CirclePacking, Facet, Mix, MultiView, BidirectionalBar</li>
            </ul>
            <h3>{t("reportTranslation:VF_CARD_COMPONENTS_TITLE")}</h3>
            <ul>
                <li>KPI</li>
                <li>Trend</li>
                <li>Card</li>
            </ul>
            <h3>{t("reportTranslation:VF_REPORT_AWARE_COMPONENTS_TITLE")}</h3>
            <ul>
                <li><code>Visualization</code>, <code>Point</code>, <code>WordCloudChart</code>, <code>Relation</code>, <code>CalendarHeatMap</code>, <code>AntProgress</code>, <code>StackedRose</code>, <code>Doughnut</code>, <code>Arc</code>, <code>WaterfallChart</code>, <code>RadarChart</code></li>
                <li><code>Map</code></li>
                <li><code>Table</code>, <code>GridTable</code></li>
            </ul>
            <p>{t("reportTranslation:VF_COMPONENTS_OUTRO")}</p>
            <code>const {'{'} Bar, Line, Area, AutoComplete, KPI, ...rest {'}'} = components</code>
        </div>
    );
};

const HelperFunctionsInfo = () => {
    const { t } = useTranslation();
    return (
        <div>
            <h3>{t("reportTranslation:VF_HELPER_FUNCTIONS_TITLE")}</h3>
            <p>{t("reportTranslation:VF_HELPER_FUNCTIONS_INTRO")}</p>
            <ul>
                <li><b>getTooltip:</b> {t("reportTranslation:VF_HELPER_GET_TOOLTIP_DESC")}</li>
                <code>getTooltip("antd", report)</code> / <code>getTooltip("muze", report)</code><br /><br />

                <li><b>getPropertiesConfig:</b> {t("reportTranslation:VF_HELPER_GET_PROPS_DESC")}</li>
                <code>getPropertiesConfig("antd", report)</code> / <code>getPropertiesConfig("muze", report, "bar", {'{canvasRef}'})</code><br /><br />

                <li><b>enableInteractivity:</b> {t("reportTranslation:VF_HELPER_INTERACTIVITY_DESC")}</li>
                <code>enableInteractivity("antd", report)</code> / <code>enableInteractivity("muze", report, otherProps)</code><br /><br />

                <li><b>getGridChartLabels:</b> {t("reportTranslation:VF_HELPER_GRID_LABELS_DESC")}</li>
                <code>getGridChartLabels(report)</code><br /><br />

                <li><b>getGridChartConfig:</b> {t("reportTranslation:VF_HELPER_GRID_CONFIG_DESC")}</li>
                <code>getGridChartConfig(report, data)</code><br /><br />

                <li><b>getTableColumns:</b> {t("reportTranslation:VF_HELPER_TABLE_COLS_DESC")}</li>
                <code>const columns = getTableColumns(report)</code><br /><br />

                <li><b>changePageSize:</b> {t("reportTranslation:VF_HELPER_PAGE_SIZE_DESC")}</li>
            </ul>
        </div>
    )
}

const InfoIcon = ({ onClick = () => { }, title }) => {
    return (
        <Tooltip title={title}>
            <span className="custom-chart-info-icon" onClick={onClick}>
                <InfoCircleOutlined />
            </span>
        </Tooltip>
    )
}

const CustomDiv = ({ children }) => {
    return (
        <div style={{ marginTop: "20px" }}>{children}</div>
    )
}

const moreChartExample = `function DrawLine() { 
    const {Line} = components 
    const {
        getTooltip,
        enableInteractivity,
        getPropertiesConfig 
    } = helperFunctions
    const config = {
      data,
      xField: 'booking_platform',
      yField: 'sum_travel_cost',
      point: {
        size: 5,
        shape: 'diamond',
      },
      tooltip: getTooltip("antd", report),
      ...enableInteractivity("antd", report),
      ...getPropertiesConfig("antd", report)
    };
  
    return <Line {...config} />;
  }`

const gridChartExample = `function DemoMuzeChart() {
    const { Muze, Canvas, Layer, SideEffects, Behaviours } = components
    const [carsDm, setCarsDm] = React.useState(null)
    const {
        getTooltip,
        enableInteractivity,
        getGridChartConfig,
        getPropertiesConfig
    } = helperFunctions;
    const canvasRef = React.useRef(null)
    if (carsDm === null) {
        getGridChartConfig(report, data).then((dm) => {
            console.log(dm, dm.getSchema(), dm.getData())
            setCarsDm(dm)
        });
    }
    if (!carsDm) return null;
    let height = report.chartAreaHeight;
    let width = report.chartAreaWidth;
    const sideEffectMap = SideEffects.config()
        .for(["lasso-selection"])
        .on(["brush"])
        .create();
    const behaviourConfig = Behaviours.config()
        .for(["brush"])
        .on(["dataSelection"])
        .dissociateFrom(["select", "click"])
        .create();
    const otherProps = { dataModel: carsDm, canvasRef }
    enableInteractivity("muze", report, otherProps)
    return (
        <Muze
            data={carsDm}
            colorScheme={["#a9d3f2", "#f4a4c7"]}
            width={width}
            height={height}
            behaviours={behaviourConfig}
            sideEffects={sideEffectMap}
            crossInteractive
        >
            <Canvas
                ref={canvasRef}
                columns={["booking_platform"]}
                rows={["sum_travel_cost"]}
                width={width}
                height={height}
                tooltips={[getTooltip("muze", report)]}
                {...getPropertiesConfig("muze", report, "bar", { canvasRef })}
            >
                <Layer mark="bar" name="bar_layer" />
            </Canvas>
        </Muze>
    )
}
`

const tableExample = `function CustomTable() {
    const { Table } = components
    const { getTableColumns, changePageSize } = helperFunctions
    const [current, setCurrent] = React.useState(1);
    const columns = getTableColumns(report)
    let scrollHeight = report.chartAreaHeight - 100
    scrollHeight = scrollHeight < 10 ? 50 : scrollHeight;
    let pageSize  = report.report.tableRecordsPerPage
    const onChange = (page) => {
        setCurrent(page);
    };

    return (
        <div className="hreport-table">
            <Table
                dataSource={data}
                columns={columns}
                size="small"
                scroll={{ y: scrollHeight }}
                pagination={{
                    pageSize,
                    total: data.length,
                    current,
                    onChange,
                    onShowSizeChange: (_, size) => {
                        changePageSize(report, size);
                    },
                }}
            />
        </div>
    );
}`

const gridTableExample = `function CreateGridTable() {
    const { GridTable } = components
    return(
        <GridTable {...report}/>
    );
}`

const gridTableCustomizationExample = `function CreateGridTable() {
    const { GridTable } = components
    let newData = [
        {
            "booking_platform": "Agent",
            "sum_travel_cost": 3641245,
            "sum_test": 12345
        },
        {
            "booking_platform": "Makemytrip",
            "sum_travel_cost": 6719588,
            "sum_test": 12345
        },
        {
            "booking_platform": "Website",
            "sum_travel_cost": 8173137,
            "sum_test": 12345
        }
    ]
    let newFields = [
        {
            "label": "sum_test",
            "id": "1",
            "addedAs": "row",
            "floatingType": "continous",
        }
    ]
    let tempMetadata = report.metadata[0]
    tempMetadata = {
        ...tempMetadata, 3: { name: "sum_test", type: "numeric" }
    }
    let newMetadata = [...report.metadata]
    newMetadata[0] = tempMetadata
    let gridTableProps = { ...report, data: newData, fields: [...report.fields, ...newFields], metadata: newMetadata
}
    return (
        <GridTable {...gridTableProps} />
    )
}`

const kpiCardExample = `function DrawKPICard() {
    const { KPI } = components;
    return <KPI {...report} data={data} />;
}`

const mapVariantExample = `function DrawMap() {
    const { Map } = components;
    return <Map {...report} data={data} />;
}`
