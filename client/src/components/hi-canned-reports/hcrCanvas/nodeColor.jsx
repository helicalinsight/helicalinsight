
import { useTranslation } from "react-i18next";
import NodeColorPicker from "./nodeColorPicker";

const nodeModes = ['Opaque', 'Transparent'];

export default function NodeColor({ popoverOverlayClass, nodeValues, onPropertyChange, SelectField, getTooltipInfo, tooltip_mode, tooltip_foreColor, tooltip_backColor, labelTooltip = null }) {
    const { t } = useTranslation();
    return <div className="property-group-wrapper">
        <div className="property-group">{!labelTooltip ? t("common:COLOR") : getTooltipInfo({ label: t('common:COLOR'), tooltip: labelTooltip })}</div>
        <div className="color-properties">
            <SelectField
                label={getTooltipInfo({ label: t('cannedReports:MODE'), tooltip: tooltip_mode })}
                value={nodeValues?.mode}
                options={nodeModes.map(mode => {
                    return {
                        label: mode,
                        value: mode
                    }
                })}
                width={110}
                onChange={(value) => {
                    onPropertyChange({ key: 'mode', value });
                }}
            />
            <NodeColorPicker popoverOverlayClass={popoverOverlayClass} onPropertyChange={onPropertyChange} clrVal={nodeValues?.fontFill} keyWord={"fontFill"} label={t('cannedReports:FORE_COLOR')} tooltip={tooltip_foreColor} />
            <NodeColorPicker onPropertyChange={onPropertyChange} clrVal={nodeValues?.fill} keyWord={"fill"} label={t('cannedReports:BACK_COLOR')} tooltip={tooltip_backColor} />
        </div>
    </div>
}