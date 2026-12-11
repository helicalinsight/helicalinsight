import { Button, Collapse, Divider, Space } from 'antd'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import useHCRCascadeSelector from '../../../../../hooks/useHCRCascadeSelector'
import { hcrActions } from '../../../../../redux/actions'
import FieldSelector from '../../fieldSelector'
import { getCategoryClassNames, getCTSelectedGroup } from '../utils'

const getNormalizedTotalPosition = (position) => {
  const normalizedPosition = (position || "").toString().toUpperCase()
  return ["NONE", "START", "END"].includes(normalizedPosition) ? normalizedPosition : "END"
}

const CrosstabGroup = (props = {}) => {
  const { t } = useTranslation();
  const {
    data = {},
    EditorPanels,
    dispatch,
    selectedGroup = [],
    classNames = {},
    selectedSubDS
  } = props || {}
  const { InputFiled, SelectField } = EditorPanels || {}
  const { calculations = [], fields = [], id: subDSId, groups = [], parameters = [] } = selectedSubDS || {}

  const { config = {}, id } = data || {}
  const { columnGroups = [], rowGroups = [] } = config || {}
  const categoryClassNames = getCategoryClassNames(classNames);
  const { getCascaderOptions } = useHCRCascadeSelector({ node: {}, fields, calculations, parameters })
  const cascaderOptions = getCascaderOptions()

  const currentGroup = getCTSelectedGroup(data, selectedGroup[0])

  const { label, className, expression, id: groupId, calculation, type, totalPosition } = currentGroup || {}

  const [groupState, setGroupState] = useState({
    label: label,
    expression: expression,
    className: className,
    totalPosition: getNormalizedTotalPosition(totalPosition)
  })
  const [disabled, setDisabled] = useState(false)

  const handleChange = (key, value) => {
    setGroupState((prev) => ({ ...prev, [key]: value }))
    setDisabled(false)
  }

  const handleClassNameChange = (valueObj = {}) => {
    const { value } = valueObj || {}
    handleChange("className", value)
  }

  const handleExpressionChange = (valueObj = {}) => {
    const { value } = valueObj || {}
    handleChange("expression", value)
  }

  const handleSaveClick = () => {
    setDisabled(true)
    dispatch(hcrActions.hcrUpdateCrosstabComponent({
      id,
      actionType: "updateGroup",
      properties: groupState,
      groupId,
      groupType: type
    }))
  }


  const title = type === "columnGroup" ? t("cannedReports:COLUMN_GROUP") : t("cannedReports:ROW_GROUP")

  useEffect(() => {
    setGroupState({
      label: label,
      expression: expression,
      className: className,
      totalPosition: getNormalizedTotalPosition(totalPosition)
    })
  }, [label, className, expression, totalPosition])

  return (
    <Collapse
      defaultActiveKey={"measure"}
      size={"small"}
      className="node-property-collapse"
    >
      <Collapse.Panel
        header={<span className="node-property-title">{title} {label}</span>}
        key={"measure"}
      >
        <div className="property-group-wrapper" >
          <InputFiled
            label={<div className="property-label" >{t("common:NAME")}</div>}
            value={groupState.label}
            onChange={(value) => {
              handleChange("label", value)
            }}
          />
          <div>
            <div className="property-label" >{t("cannedReports:EXPRESSION")}</div>
            <FieldSelector
              onChange={handleExpressionChange}
              value={groupState.expression}
              options={cascaderOptions}
              appendValue={false}
            />
          </div>
          <div>
            <div className="property-label" >{t("cannedReports:VALUE_CLASS_NAME")}</div>
            <FieldSelector
              onChange={handleClassNameChange}
              value={groupState.className}
              options={categoryClassNames}
              appendValue={false}
            />
          </div>
          <div>
            <SelectField
              label={<div className="property-label" >{t("cannedReports:TOTAL_POSITION")}</div>}
              value={groupState.totalPosition}
              options={[
                { label: t("common:NONE"), value: "NONE" },
                { label: t("common:START"), value: "START" },
                { label: t("common:END"), value: "END" },
              ]}
              width={"100%"}
              onChange={(value) => {
                handleChange("totalPosition", value)
              }}
            />
          </div>
        </div>

        <Divider className="group-divider" />
        <Space align="end">
          <Button
            disabled={disabled}
            type="link"
            onClick={handleSaveClick}
          >
            {t("common:SAVE")}
          </Button>
        </Space>
      </Collapse.Panel>
    </Collapse >
  )
}

export default CrosstabGroup