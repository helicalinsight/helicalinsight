
import i18n from '../../i18n';

export function results({ status, title, subTitle }) {
    status = status?.toLowerCase();
    switch (status) {
        case 'success':
            !title && (title = i18n.t("ErrorBoundary:SUCCESS_TITLE"))
            !subTitle && (subTitle = i18n.t("ErrorBoundary:SUCCESS_SUBTITLE"))
            break;
        case 'info':
            !title && (title = i18n.t("ErrorBoundary:INFO_TITLE"))
            break;
        case 'warning':
            !title && (title = i18n.t("ErrorBoundary:WARNING_TITLE"))
            break;
        case '403':
            !title && (title = i18n.t("ErrorBoundary:ERROR_403_TITLE"))
            !subTitle && (subTitle = i18n.t("ErrorBoundary:ERROR_403_LONG_SUBTITLE"))
            break;
        case '404':
            !title && (title = i18n.t("ErrorBoundary:ERROR_404_TITLE"))
            !subTitle && (subTitle = i18n.t("ErrorBoundary:ERROR_404_SUBTITLE"))
            break;
        case '500':
            !title && (title = i18n.t("ErrorBoundary:ERROR_500_TITLE"))
            !subTitle && (subTitle = i18n.t("ErrorBoundary:ERROR_500_SUBTITLE"))
            break;
        case 'error':
            !title && (title = i18n.t("ErrorBoundary:TECH_ERROR_TITLE"))
            !subTitle && (subTitle = i18n.t("ErrorBoundary:TECH_ERROR_SUBTITLE"))
            break;
        case "default":
            title = i18n.t("ErrorBoundary:INVALID_STATUS")
    }
    return {title, subTitle};
}