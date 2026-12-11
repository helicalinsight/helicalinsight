import { Space, Switch, Tooltip } from 'antd';
import { useTranslation } from 'react-i18next';
import { useDispatch, useSelector } from 'react-redux';
import { hcrActions } from '../../../../redux/actions';

const {
    hcrUpdateJRXMLProperty
} = hcrActions

const JRXMLProperties = (props = {}) => {
    const { t } = useTranslation();
    const activeTab = useSelector(state => state.cannedReports.present.hcrTabData.panes.find(pane => pane.key === state.cannedReports.present.hcrTabData.activeKey)) || {};
    const { enableJRXML = false } = activeTab || {}

    const dispatch = useDispatch();
    const applicationSettingsData = useSelector((state) => state.app.applicationSettingsData);
    const showJRXmlGenerationToggle = Boolean(applicationSettingsData?.showJRXmlGenerationToggle || false);
    const handlePropertyChange = (value) => {
        dispatch(hcrUpdateJRXMLProperty({ value }))
    }

    return (
        showJRXmlGenerationToggle && <div>
            <Space style={{ width: 150, alignItems: 'flex-end' }}>
                <div className="parameter-label">
                    <Tooltip title={t("cannedReports:ENABLE_JRXML_TOOLTIP")}>
                        {t("cannedReports:ENABLE_JRXML")}
                    </Tooltip>
                </div>
                <Switch
                    checked={enableJRXML}
                    onChange={(value) => {
                        handlePropertyChange(value)
                    }}
                />
            </Space>
        </div>
    )
}

export default JRXMLProperties