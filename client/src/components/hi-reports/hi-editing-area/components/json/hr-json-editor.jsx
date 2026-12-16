import React, { useEffect, useMemo } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useTranslation } from "react-i18next";
import { changeEditingPane } from "../../../../../redux/actions/hreport.actions";
import notify from "../../../../hi-notifications/notify";
import { ReportModalDrawer } from "../../../../common/report-modal";

const HrJsonEditor = ({ reportId, getApi }) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const activeReport = useSelector((state) =>
    state.hreport.present.reports.find((report) => report.id === reportId),
  );
  const { user = {} } = useSelector(
    (state) => state.app.applicationSettingsData.userData,
  );

  const hasMetadata = Boolean(activeReport?.metadata);

  useEffect(() => {
    if (!hasMetadata) {
      notify(dispatch).warning({
        type: "Frontend",
        message: t("reportTranslation:METADATA_NOT_FOUND"),
      });
    }
  }, [dispatch, hasMetadata, t]);

  const adapterContext = useMemo(
    () => ({ reportId, getApi, user }),
    [reportId, getApi, user],
  );

  return (
    <ReportModalDrawer
      reportType="hreport"
      reportKey={reportId}
      activeReport={activeReport}
      visible
      onClose={() => dispatch(changeEditingPane({ id: "1" }))}
      // HReport opens on the Report Model view by default; users can still toggle to Report Spec.
      autoOpenModel
      adapterContext={adapterContext}
    />
  );
};

export default HrJsonEditor;
