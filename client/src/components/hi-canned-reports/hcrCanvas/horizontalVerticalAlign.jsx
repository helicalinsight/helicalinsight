import { AlignCenterOutlined, AlignLeftOutlined, AlignRightOutlined, VerticalAlignBottomOutlined, VerticalAlignMiddleOutlined, VerticalAlignTopOutlined } from "@ant-design/icons";
import { Button, Space, Tooltip } from "antd";
import { useTranslation } from "react-i18next";
import HIIcon from "../../common/icons/hi-icons";
import { getRtlPlacement } from "../../../i18n/direction";

export default function HorizontalVerticalAlign({ nodeValues, onPropertyChange, showJustify = true }) {
    const { t, i18n } = useTranslation();
    return <div className="property-group-wrapper">
        <div className="property-group">{t("common:ALIGNMENT")}</div>
        <Space className="gap-15">
            <div style={{ display: 'flex' }}>
                <Button type={nodeValues?.horizontalAlign === 'left' ? 'primary' : 'default'} onClick={() => { onPropertyChange({ key: 'horizontalAlign', value: 'left' }); }} icon={<Tooltip title={t("cannedReports:LEFT_ALIGN")}>
                    <AlignLeftOutlined />
                </Tooltip>} size={'small'} />
                <Button type={nodeValues?.horizontalAlign === 'center' ? 'primary' : 'default'} onClick={() => { onPropertyChange({ key: 'horizontalAlign', value: 'center' }); }} icon={<Tooltip title={t("cannedReports:CENTER_ALIGN")}>
                    <AlignCenterOutlined />
                </Tooltip>} size={'small'} />
                <Button type={nodeValues?.horizontalAlign === 'right' ? 'primary' : 'default'} onClick={() => { onPropertyChange({ key: 'horizontalAlign', value: 'right' }); }} icon={<Tooltip title={t("cannedReports:RIGHT_ALIGN")}>
                    <AlignRightOutlined />
                </Tooltip>} size={'small'} />
                {showJustify && <Tooltip title={t("cannedReports:HORIZONTAL_JUSTIFY")}>
                    <Button type={nodeValues?.horizontalAlign === 'justified' ? 'primary' : 'default'} onClick={() => { onPropertyChange({ key: 'horizontalAlign', value: 'justified' }); }} icon={<HIIcon name="hi-hcr-horizontal-justify" />}
                        size={'small'} />
                </Tooltip>}
            </div>
            <div style={{ display: 'flex' }}>
                <Button type={nodeValues?.verticalAlign === 'top' ? 'primary' : 'default'} onClick={() => { onPropertyChange({ key: 'verticalAlign', value: 'top' }); }} icon={<Tooltip title={t("cannedReports:TOP_ALIGN")}>
                    <VerticalAlignTopOutlined />
                </Tooltip>} size={'small'} />
                <Button type={nodeValues?.verticalAlign === 'middle' ? 'primary' : 'default'} onClick={() => { onPropertyChange({ key: 'verticalAlign', value: 'middle' }); }} icon={<Tooltip title={t("cannedReports:MIDDLE_ALIGN")}>
                    <VerticalAlignMiddleOutlined />
                </Tooltip>} size={'small'} />
                <Button type={nodeValues?.verticalAlign === 'bottom' ? 'primary' : 'default'} onClick={() => { onPropertyChange({ key: 'verticalAlign', value: 'bottom' }); }} icon={<Tooltip title={t("cannedReports:BOTTOM_ALIGN")}>
                    <VerticalAlignBottomOutlined />
                </Tooltip>} size={'small'} />
                {showJustify && <Tooltip title={<>
                    {t("cannedReports:VERTICAL_JUSTIFY")}
                    <div>{t("cannedReports:VERTICAL_JUSTIFY_NOTE")}</div>
                </>} placement={getRtlPlacement("left", i18n.language)}>
                    <Button type={nodeValues?.verticalAlign === 'justified' ? 'primary' : 'default'} onClick={() => { onPropertyChange({ key: 'verticalAlign', value: 'justified' }); }} icon={<HIIcon name="hi-hcr-vertical-justify" />} size={'small'} />
                </Tooltip>}
            </div>
        </Space>
    </div>
}