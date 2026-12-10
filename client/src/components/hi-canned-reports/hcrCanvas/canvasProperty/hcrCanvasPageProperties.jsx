import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { hcrActions } from "../../../../redux/actions";
import { Checkbox, Select } from "antd";

export default function CanvasPageProperties({ SelectField, InputNumberFiled, dispatch, whenNoDataType, printOrder, getLabel }) {
    const { t } = useTranslation();
    const activeTab = useSelector(state => state.cannedReports.present.hcrTabData.panes.find(pane => pane.key === state.cannedReports.present.hcrTabData.activeKey)) || {};
    const { canvasProperties } = activeTab;
    const { pageProperties: canvasPageProps } = canvasProperties;
    const HcrPropertiesConfiguration = useSelector(state => state.cannedReports.present?.hCROldConfigurations?.HcrPropertiesConfiguration || {});
    const { tooltipInfo } = HcrPropertiesConfiguration;
    const { tooltip_columnCount, tooltip_columnSpacing, tooltip_columnWidth, tooltip_printOrder, tooltip_whenNoData, tooltip_summaryWithHeaderAndFooter, tooltip_floatingColumnFooter, tooltip_titleInNewPage, tooltip_summaryInNewPage, tooltip_ignorePagination } = tooltipInfo;

    const pagePropsDefault = {
        columnCount: canvasPageProps.columnCount,
        columnSpacing: canvasPageProps.columnSpacing || 0,
        columnWidth: canvasPageProps.columnWidth || 0,
        printOrder: canvasPageProps.printOrder || 'Vertical',
        whenNoData: canvasPageProps.whenNoData || '',
        summaryWithHeaderAndFooter: canvasPageProps.summaryWithHeaderAndFooter || false,
        floatColumnFooter: canvasPageProps.floatColumnFooter || false,
        titleNewPage: canvasPageProps.titleNewPage || false,
        summaryInNewPage: canvasPageProps.summaryInNewPage || false,
        ignorePagination: canvasPageProps.ignorePagination || false
    };

    const inputTypes = [{
        label: t("cannedReports:COLUMN_COUNT"),
        key: 'columnCount',
        tooltip: tooltip_columnCount
    }, {
        label: t("cannedReports:COLUMN_SPACING"),
        key: 'columnSpacing',
        tooltip: tooltip_columnSpacing
    }, {
        label: t("cannedReports:COLUMN_WIDTH"),
        key: 'columnWidth',
        tooltip: tooltip_columnWidth

    }];

    const checkOptions = [
        {
            label: t('cannedReports:SUMMARY_WITH_HEADER_AND_FOOTER'),
            key: 'summaryWithHeaderAndFooter',
            tooltip: tooltip_summaryWithHeaderAndFooter
        },
        {
            label: t('cannedReports:FLOAT_COLUMN_FOOTER'),
            key: 'floatColumnFooter',
            tooltip: tooltip_floatingColumnFooter
        },
        {
            label: t('cannedReports:TITLE_IN_NEW_PAGE'),
            key: 'titleNewPage',
            tooltip: tooltip_titleInNewPage
        },
        {
            label: t('cannedReports:SUMMARY_IN_NEW_PAGE'),
            key: 'summaryInNewPage',
            tooltip: tooltip_summaryInNewPage
        },
        {
            label: t('cannedReports:IGNORE_PAGINATION'),
            key: 'ignorePagination',
            tooltip: tooltip_ignorePagination
        },
    ];

    const onChange = (isChecked, key) => {
        dispatch(hcrActions.setHcrCanvasPageProps({ key, value: isChecked }));
    };

    return <>
        <div className="common-group">
            {inputTypes.map(ele => {
                return <InputNumberFiled
                    label={getLabel({ label: ele.label, tooltip: ele.tooltip })}
                    value={pagePropsDefault[ele.key]}
                    width={110}
                    onChange={(value) => {
                        dispatch(hcrActions.setHcrCanvasPageProps({ key: ele.key, value }));
                    }}
                />
            })}
            <SelectField
                label={getLabel({ label: t('cannedReports:PRINT_ORDER'), tooltip: tooltip_printOrder, placement: 'left' })}
                value={pagePropsDefault.printOrder}
                options={printOrder.map(order => {
                    return {
                        label: order,
                        value: order
                    }
                })}
                width={110}
                onChange={(value) => {
                    dispatch(hcrActions.setHcrCanvasPageProps({ key: 'printOrder', value }));
                }}
            />
            <div>
                <div className="property-label">{getLabel({ label: t('cannedReports:WHEN_NO_DATA'), tooltip: tooltip_whenNoData })}</div>
                <Select
                    value={pagePropsDefault.whenNoData}
                    size={"small"}
                    className="canvas-parameter-select"
                    style={{ width: 110 }}
                    options={Object.entries(whenNoDataType).map(ele => {
                        return {
                            label: ele[0],
                            value: ele[1]
                        }
                    })}
                    showArrow
                    onChange={(value) => {
                        dispatch(hcrActions.setHcrCanvasPageProps({ key: 'whenNoData', value }));
                    }}
                    placeholder=""
                    allowClear={pagePropsDefault.whenNoData}
                />
            </div>
            {/* <SelectField
                label={getLabel({ label: 'When No Data', tooltip: tooltip_whenNoData })}
                value={pagePropsDefault.whenNoData}
                options={Object.entries(whenNoDataType).map(ele => {
                    return {
                        label: ele[0],
                        value: ele[1]
                    }
                })}
                width={110}
                onChange={(value) => {
                    dispatch(hcrActions.setHcrCanvasPageProps({ key: 'whenNoData', value }));
                }}
            /> */}
        </div>
        {checkOptions.map(ele => {
            return <div><Checkbox style={{ marginInlineStart: 0 }} onChange={(e) => { onChange(e.target.checked, ele.key) }} checked={pagePropsDefault[ele.key]}>
                {getLabel({ label: ele.label, tooltip: ele.tooltip })}
            </Checkbox>
            </div>
        })}
    </>
}