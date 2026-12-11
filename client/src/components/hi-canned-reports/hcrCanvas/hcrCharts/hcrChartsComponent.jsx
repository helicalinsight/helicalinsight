import { AreaChartOutlined } from '@ant-design/icons';
import { useTranslation } from "react-i18next";
import HCRCharts from './hcrCharts';

const HCRChartsComponent = (props) => {
    const { t } = useTranslation();
    const { isElementRender, data: { label } = {} } = props;
    const elementLabel =
        label && label !== "Chart" && label !== "Charts"
            ? label
            : t("cannedReports:CHART");
    return (
        isElementRender ? (
            <div className="element-wrapper">
                <AreaChartOutlined className="ele-icn" />
                <span>{elementLabel}</span>
            </div>
        ) : (
            <HCRCharts {...props} />
        )
    );
}

export default HCRChartsComponent