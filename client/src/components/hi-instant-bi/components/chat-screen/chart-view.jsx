import { Typography } from 'antd';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';
import { HelicalReports } from '../../../../pages';
import { getHReportVizInfo, getVizHeight, parseBackendErrorMessage } from '../../utils/common-utils';
import { IbResponseError } from '../ib-custom-chart';

const { Text } = Typography

const InstantChartView = (props = {}) => {
    const { t } = useTranslation();
    const {
        id,
        className = "",
        compact = false,
        onPreviewError = () => { },
        backendError,
        fullChatResponse = {},
        isOpenMode,
        vizType,
        dashboardMode = false,
        extraProps = {},
        openModeFilters = false
    } = props || {}
    const { hreportId, error, hreportLoading } = fullChatResponse || {}
    const liveHreport = useSelector((state) =>
        (state.hreport?.present?.reports || []).find((report) => report.id === hreportId)
    );
    const refreshReports = useSelector((state) => state.instantBI?.refreshReports);
    const prevRefresh = useRef(refreshReports);

    const { selectedType: liveSelectedType, subVizType: liveSubVizType } = getHReportVizInfo(
        hreportId,
        liveHreport ? [liveHreport] : [],
        vizType,
    );
    const effectiveVizType = liveSelectedType || vizType;
    const vizOptions = { subVizType: liveSubVizType || "", report: liveHreport || null };
    let vizHeight = getVizHeight(effectiveVizType, fullChatResponse, vizOptions);

    const hasVfError = String(error || "").trim();

    useEffect(() => {
        prevRefresh.current = refreshReports;
    }, [refreshReports]);

    useEffect(() => {
        if (hasVfError) onPreviewError?.(true);
    }, [id, onPreviewError, fullChatResponse]);

    if (hasVfError) {
        return (
            <IbResponseError
                className={className}
                details={parseBackendErrorMessage(backendError)}
            />
        );
    }


    if (!hreportId) return null;

    const modeForHreport = isOpenMode ? "instant-bi-open" : "instant-bi-create"

    const styles = {
        width: "100%",
        height: `${vizHeight}rem`
    }

    if (dashboardMode) {
        delete styles.height
    } else {
        styles.height = `${vizHeight}rem`
    }

    return (
        <div
            className={`chart-wrapper${compact ? " chart-wrapper--compact" : ""}`.trim()}
            style={styles}
        >
            {hreportLoading && <Text type="secondary">{t("instantBi:JUST_A_MOMENT")}</Text>}
            {!hreportLoading && <div className="chart-wrapper__content" style={{ width: "100%", height: "100%" }}>
                <HelicalReports
                    mode={modeForHreport}
                    reportId={hreportId}
                    renderEditingArea={props.renderEditingArea}
                    renderFilters={props.renderFilters}
                    openModeFilters={openModeFilters}
                    {...extraProps}
                    cacheRefresh={refreshReports !== prevRefresh.current}
                    cacheRefreshCount={refreshReports}
                />
            </div>}
        </div>
    );
}

export default InstantChartView