import { Checkbox, Collapse, Row, Tooltip } from 'antd';
import React from 'react';
import { useDispatch } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { enableMeasureMarks } from '../../../../../../redux/actions/hreport.actions';
import HITooltip from '../../../../../common/components/hi-tooltip';
import MeasureMarks from './measure-marks';
import MeasureFields from './measure-fields';
import "./measure.scss"
import { InfoCircleOutlined } from '@ant-design/icons';

const { Panel } = Collapse;

const MeasureNamesAndValues = (props) => {
    const { t } = useTranslation();
    const { measures = {}, fields = [] } = props || {}
    const { enable } = measures || {}
    let filteredFields = fields?.filter((item) => item?.addedAs === "measure_field")
    const dispatch = useDispatch()
    const enableMeasures = () => {
        dispatch(enableMeasureMarks({ enable: !enable }))
    }

    const panelHeader = (
        <div>
            <span>{t("reportTranslation:MEASURE_NAMES_AND_VALUES")}</span>
            <Tooltip title={t("reportTranslation:MEASURE_NAMES_TOOLTIP")}>
                <InfoCircleOutlined style={{ marginInlineStart: 4, opacity: 0.8 }} />
            </Tooltip>
        </div>
    )

    return (
        <div className='hr-measure-name-and-values-container'>
            <Row>
                <Checkbox
                    checked={enable}
                    onChange={enableMeasures}
                ><HITooltip title={t("reportTranslation:ENABLE_MEASURES_TOOLTIP")}>{t("reportTranslation:MEASURES")}</HITooltip></Checkbox>
            </Row>
            {enable && <Collapse defaultActiveKey={['1']}>
                <Panel header={panelHeader} key={1}>
                    <MeasureMarks fields={filteredFields} />
                    <MeasureFields {...{ measures }} filteredFields={filteredFields} {...props} reportFields={fields} />
                </Panel>
            </Collapse>}
        </div>
    )
}

export default MeasureNamesAndValues