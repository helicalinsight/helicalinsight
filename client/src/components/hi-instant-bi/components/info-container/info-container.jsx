import { ArrowLeftOutlined, InfoCircleOutlined } from '@ant-design/icons'
import { Tooltip } from 'antd'
import { useTranslation } from 'react-i18next'
import './info-container.scss'

const InfoContainer = (props = {}) => {
    const { t } = useTranslation()
    const { pane = "", onClose = () => { }, tooltip, icon = false, iconTooltip = null } = props || {}
    const resolvedTooltip = tooltip || t("instantBi:MINIMIZE_THIS_PANE")
    return (
        <div className='hi-instant-bi-info-container'>
            <div>
                <span>{pane}
                    {icon && <Tooltip placement='topLeft' title={iconTooltip}><InfoCircleOutlined size={10} style={{ marginInlineStart: 4, cursor: 'pointer', }} /></Tooltip>}
                </span>
            </div>
            <div>
                <Tooltip title={resolvedTooltip}>
                    <span onClick={onClose} className='hi-ib-close'>
                        <ArrowLeftOutlined />
                    </span>
                </Tooltip>
            </div>
        </div>
    )
}

InfoContainer.defaultProps = {
    pane: "",
    value: null,
    onClose: () => { }
}

export default InfoContainer