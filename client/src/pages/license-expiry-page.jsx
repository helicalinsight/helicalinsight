import React from "react";
import { useTranslation } from "react-i18next";

const HILicenseExpiredPage = () => {
  const { t } = useTranslation();
  return (
    <div className="license-expired-page">
      <p className="error-message">{t("hitrenslation:OOPS")}</p>
      <p>
        <img src="images/hi-license-expired/pencil.png" alt="" />
      </p>
      <p className="error-message">{t("hitrenslation:ADMIN_ERROR_OCCURRED")}</p>
      <a
        href="https://www.helicalinsight.com/contact-us/"
        target="_blank"
        rel="noreferrer"
        className="renew-now-button"
      >
        {t("hitrenslation:RENEW_LICENSE")}
      </a>
      <p className="license-error">
        {t("hitrenslation:LICENSE_INVALID_OR_EXPIRED")}
      </p>
    </div>
  );
};

export { HILicenseExpiredPage };
