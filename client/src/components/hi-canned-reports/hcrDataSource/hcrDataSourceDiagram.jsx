import { useTranslation } from "react-i18next";


export default function DataSourceDiagram({ tabNum, contentTab }) {
    const { t } = useTranslation();
    return (
        <div className='datasource-page-wrapper'>
            <h2 className="ds-txt">
                {t("datasource:CREATE_DATA_SOURCE_CONNECTION_AND_QUERY")}
            </h2>
        </div>
    );
}