import { InfoCircleOutlined } from '@ant-design/icons'
import { Button, Collapse, Space, Tooltip } from 'antd'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import useHCRCascadeSelector from '../../../../../hooks/useHCRCascadeSelector'
import { hcrActions } from '../../../../../redux/actions'
import FieldSelector from '../../fieldSelector'
import { getMappedParameters } from '../utils'
import PropertiesConfigurator from './propertiesConfigurator'
import { getRtlPlacement } from '../../../../../i18n/direction'

const SubDatasetProperties = (props = {}) => {
    const { t, i18n } = useTranslation();
    const {
        dispatch,
        EditorPanels,
        onClose,
        selectedSubDS
    } = props || {}

    const { SelectField } = EditorPanels || {}
    const { parameters = [], id: subDSId } = selectedSubDS || {}
    const [parameter, setParameter] = useState({
        paramId: null,
        expression: ""
    })
    const [disabled, setDisabled] = useState(true)
    const { getCascaderOptions } = useHCRCascadeSelector({ node: {} })
    const cascaderOptions = getCascaderOptions()

    const [drawerVisible, setDrawerVisible] = useState(false);
    const mappedParameters = parameters.filter(param => param.mappingExpression)

    const onChange = (key, value) => {
        setDisabled(false)
        setParameter((prev) => ({ ...prev, [key]: value }))
    }

    const updateParameterMapping = (parameter = {}) => {
        const payload = {
            actionType: "updateParameterMapping",
            id: subDSId,
            parameter
        }
        dispatch(hcrActions.hcrUpdateSubdataSets(payload))

    }

    const handleSaveClick = () => {
        updateParameterMapping(parameter)
        setParameter({
            parameterId: null,
            expression: ""
        })
        setDisabled(true)
    }

    const handleDrawerClose = () => {
        setDrawerVisible(false);
    }

    const handleEditParameterMapping = (parameter = {}) => {
        const { id, expression } = parameter;
        updateParameterMapping({ paramId: id, expression })
    }

    const handleDeleteParameterMapping = (id) => {
        updateParameterMapping({ paramId: id, expression: "" })
    }

    useEffect(() => {
        if (parameter.paramId) {
            const param = parameters.find(({ id }) => id === parameter.paramId)
            setParameter((prev) => ({ ...prev, expression: param.mappingExpression }))
        }
    }, [parameter.paramId])

    return (
        <Collapse
            defaultActiveKey={"parametersMapping"}
            size={"small"}
            className="node-property-collapse"
        >
            <Collapse.Panel
                header={<span className="node-property-title">{t("cannedReports:PARAMETERS_MAPPING")}
                    <Tooltip
                        placement={getRtlPlacement('topRight', i18n.language)}
                        title={t("cannedReports:PARAMETERS_MAPPING_TOOLTIP")}
                    >
                        <InfoCircleOutlined style={{ cursor: "pointer", marginInlineStart: 8 }} />
                    </Tooltip>
                </span>}
                key={"parametersMapping"}
                data-testid="hcr-sub-ds-parameters-collapse"
            >

                <SelectField
                    label={<div className="property-label">{t("cannedReports:PARAMETERS")}</div>}
                    value={parameter.paramId}
                    options={parameters.filter(param => !param.mappingExpression).map(({ name, id }) => ({ label: name, value: id }))}
                    onChange={(value) => {
                        onChange("paramId", value)
                    }}
                    width={248}
                />
                {parameter.paramId && <div>
                    <div className="property-label" >{t("cannedReports:EXPRESSION")}</div>
                    <FieldSelector
                        onChange={(valueObj) => {
                            const { value } = valueObj || {}
                            onChange("expression", value)
                        }}
                        options={cascaderOptions}
                        value={parameter.expression}

                    />
                </div>}

                <Space align="end">
                    <Button
                        disabled={disabled}
                        type="link"
                        onClick={handleSaveClick}
                    >
                        {t("common:SAVE")}
                    </Button>
                </Space>
                {mappedParameters.length ?
                    (
                        <div className="property-label" style={{ cursor: 'pointer' }} onClick={() => setDrawerVisible(true)}>
                            {t("cannedReports:PARAMETERS_MAPPED_CLICK_TO_EDIT", { count: mappedParameters.length })}
                        </div>
                    )
                    : null}

                <PropertiesConfigurator
                    title={t("cannedReports:PARAMETERS_MAPPING")}
                    visible={drawerVisible}
                    onClose={handleDrawerClose}
                    data={getMappedParameters(mappedParameters)}
                    size="large"
                    onEditProperty={handleEditParameterMapping}
                    onDeleteProperty={handleDeleteParameterMapping}
                    panelLabel={t("cannedReports:PARAMETERS_MAPPING")}
                    displayCols={["parameter", "expression"]}
                    disabledCols={["parameter"]}
                    colTypes={{ parameter: "input", expression: "expressionEditor" }}
                    fieldSelectorOptions={cascaderOptions}
                    propertyValueKeys={["id", "parameter", "expression"]}
                />
            </Collapse.Panel>
        </Collapse >
    )
}

export default SubDatasetProperties