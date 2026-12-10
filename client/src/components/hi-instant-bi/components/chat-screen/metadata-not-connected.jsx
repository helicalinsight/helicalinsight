import { useTranslation } from 'react-i18next'
import './metadata-not-connected.scss'

const MetadataNotConnected = () => {
    const { t } = useTranslation()
    return (
        <div className='no-metadata-container'>
            <h2>{t("instantBi:WELCOME_TO_INSTANT_BI")}</h2>
            <h3>{t("instantBi:CONNECT_SEMANTIC_MODEL_SUBTITLE")}</h3>
        </div>
    )
}

export default MetadataNotConnected