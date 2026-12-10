import { Typography } from 'antd'
import { useTranslation } from 'react-i18next'

const { Text } = Typography

const NoMetadata = ({ title, subTitle = "" }) => {
    const { t } = useTranslation()
    const resolvedTitle = title || t("instantBi:PLEASE_CONNECT_METADATA_TITLE")
    return (
        <div className='no-metadata-container'>
            <Text className='no-metadata-title'>{resolvedTitle}</Text>
            <Text className='no-metadata-sub-title'>{subTitle}</Text>
        </div>
    )
}

export default NoMetadata