import { TableOutlined } from "@ant-design/icons";
import { useTranslation } from "react-i18next";
import "./hcrAdvancedTable.scss";
import HCRAdvancedTable from "./hcrAdvancedTableView";

const HCRAdvancedTableComponent = (props = {}) => {
    const { t } = useTranslation();
    const { isElementRender } = props;
    return (
        <div>
            {isElementRender ? (
                <div className="element-wrapper" data-testid="hcr-table-item">
                    <TableOutlined className="ele-icn" />
                    <span>{t("cannedReports:TABLE")}</span>
                </div>
            ) : (
                <HCRAdvancedTable {...props} />
            )}
        </div>
    );
};
export default HCRAdvancedTableComponent;