import HIIcon from '../../../common/icons/hi-icons';
import { useTranslation } from "react-i18next";
import "../advanceComponents/crosstab/hcrCrosstab.scss";
import HCRCrosstabViewMode from '../advanceComponents/crosstab/hcrCrosstabViewMode';
import "../advanceComponents/table/hcrAdvancedTable.scss";
import "./hcrCrosstab.scss";

const ctTemplate = (
    <table className="crosstab-template">
        <thead>
            <tr>
                <th></th>
                <th></th>
                <th></th>
            </tr>
        </thead>
        <tbody>
            <tr>
                <td></td>
                <td></td>
                <td></td>
            </tr>
            <tr>
                <td></td>
                <td></td>
                <td></td>
            </tr>
        </tbody>
    </table>
)

const HCRCrossTabComponentV2 = (props) => {
    const { t } = useTranslation();
    const { isElementRender, width, data = {} } = props;
    const { isCTConstructed } = data || {};

    return (
        <div>
            {isElementRender ? (
                <div className="element-wrapper hcr-cross-tab-element-wrapper">
                    <HIIcon name="hi-hcr-crosstab" className="ele-icn" />
                    <span style={{ minHeight: 20 }}>{t("cannedReports:CROSS_TAB")}</span>
                </div>
            ) : (
                isCTConstructed ? <HCRCrosstabViewMode data={data} /> : ctTemplate
            )}
        </div>
    );
}

export default HCRCrossTabComponentV2;