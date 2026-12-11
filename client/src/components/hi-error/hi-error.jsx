
import React from "react";
import { Typography } from "antd";
import { useTranslation } from "react-i18next";
const { Text } = Typography;

const HIErrorPage = props => {
    const { t } = useTranslation();
    return (
        <div>
            <Text type="warning">{t("ErrorBoundary:INVALID_URL")}</Text>
        </div>
    );
};

export { HIErrorPage };