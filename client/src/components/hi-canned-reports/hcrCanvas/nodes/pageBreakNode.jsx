import HIIcon from "../../../common/icons/hi-icons";
import { useTranslation } from "react-i18next";

const canvasDefaultNodeHeight = 30;
const PageBreakNode = (props) => {
    const { t } = useTranslation();
    const { size, data, position, key, isElementRender } = props;
    const {
        label,
        width = 100,
        height = canvasDefaultNodeHeight,
        lineStyles = {},
    } = data;
    const angleRad = Math.atan2(height, width);

    const {
        stroke = 1,
        style = "solid",
        direction = "TopDown",
        styleName,
        color = "#000000",
    } = lineStyles;

    return isElementRender ? (
        <div
            style={{
                alignItems: "center",
                display: "flex",
                justifyContent: "flex-start",
            }}
        >
            <div className="element-wrapper">
                <HIIcon name="hcr-page-break" className={"ele-icn"} />
                <span style={{ minHeight: 20 }}>{t("cannedReports:PAGE_BREAK")}</span>
            </div>
        </div>
    ) : (
        <div
            style={{
                display: "flex",
                alignItems: "center",
                height,
            }}
        >
            <div
                style={{
                    width,
                    borderTop: `${stroke}px ${style} ${color}`,
                }}
            />
        </div>
    );
};


export default PageBreakNode;