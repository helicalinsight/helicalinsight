import { InputNumber, Tooltip } from 'antd'
import { useTranslation } from 'react-i18next'

const TextParagraph = (props = {}) => {
    const { t } = useTranslation();

    const {
        nodeValues = {},
        onPropertyChange = () => { },
        SelectField,
        InputNumberFiled
    } = props || {}

    const { paragraph = {} } = nodeValues

    const lineSpacingOptions = [
        { label: t("cannedReports:LINE_SPACING_SINGLE"), value: "Single" },
        { label: t("cannedReports:LINE_SPACING_1_5"), value: "1_1_2" },
        { label: t("cannedReports:LINE_SPACING_DOUBLE"), value: "Double" },
        { label: t("cannedReports:LINE_SPACING_AT_LEAST"), value: "AtLeast" },
        { label: t("cannedReports:LINE_SPACING_FIXED"), value: "Fixed" },
        { label: t("cannedReports:LINE_SPACING_PROPORTIONAL"), value: "Proportional" },
    ]

    const selectTypes = [
        {
            title: t("cannedReports:LINE_SPACING"),
            options: lineSpacingOptions,
            key: "lineSpacing",
            tooltip: t("cannedReports:LINE_SPACING_TOOLTIP"),
            value: paragraph.lineSpacing || "Single"
        }
    ]

    const inputTypes = [
        {
            title: t("cannedReports:LINE_SPACING_SIZE"),
            key: "lineSpacingSize",
            tooltip: t("cannedReports:LINE_SPACING_SIZE_TOOLTIP"),
            value: paragraph.lineSpacingSize || 1
        },
        {
            title: t("cannedReports:FIRST_LINE_INDENT"),
            key: "firstLineIndent",
            tooltip: t("cannedReports:FIRST_LINE_INDENT_TOOLTIP"),
            value: paragraph.firstLineIndent || 0
        },
        {
            title: t("cannedReports:LEFT_INDENT"),
            key: "leftIndent",
            tooltip: t("cannedReports:LEFT_INDENT_TOOLTIP"),
            value: paragraph.leftIndent || 0
        },
        {
            title: t("cannedReports:RIGHT_INDENT"),
            key: "rightIndent",
            tooltip: t("cannedReports:RIGHT_INDENT_TOOLTIP"),
            value: paragraph.rightIndent || 0
        },
        {
            title: t("cannedReports:SPACING_AFTER"),
            key: "spacingAfter",
            tooltip: t("cannedReports:SPACING_AFTER_TOOLTIP"),
            value: paragraph.spacingAfter || 0
        },
        {
            title: t("cannedReports:SPACING_BEFORE"),
            key: "spacingBefore",
            tooltip: t("cannedReports:SPACING_BEFORE_TOOLTIP"),
            value: paragraph.spacingBefore || 0
        },
        {
            title: t("cannedReports:TAB_STOP_WIDTH"),
            key: "tabStopWidth",
            tooltip: t("cannedReports:TAB_STOP_WIDTH_TOOLTIP"),
            value: paragraph.tabStopWidth || 0
        },
    ]

    const getLabel = (label, tooltip) => {
        return (
            <Tooltip title={tooltip}>
                <div className="property-label">{label}</div>
            </Tooltip>
        )
    }

    return (
        <div>
            {selectTypes.map((ele) => {
                return (
                    <SelectField
                        label={getLabel(ele.title, ele.tooltip)}
                        value={ele.value}
                        options={ele.options}
                        width={110}
                        onChange={(value) => {
                            onPropertyChange({ key: "paragraph", value: { ...paragraph, [ele.key]: value } })
                        }}
                    />
                )
            })}
            <div className="alignment-properties">
                {inputTypes.map((ele) => {
                    return (
                        <div>
                            <div className="property-label">{ele.title}</div>
                            <InputNumber
                                style={{
                                    width: 110
                                }}
                                min={0}
                                step={ele.key === "lineSpacingSize" ? 0.1 : 1}
                                value={ele.value}
                                onChange={(value) => {
                                    onPropertyChange({ key: "paragraph", value: { ...paragraph, [ele.key]: value } })
                                }}
                            />
                        </div>
                    )
                })}
            </div>
        </div>
    )
}

export default TextParagraph