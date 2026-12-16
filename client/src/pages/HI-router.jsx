import { Modal } from "antd";
import React, { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Router } from "react-router-dom";
import { checkReport } from "../app/helperMethods";
import { HIRoutes } from "../components";
import { applicationSettingsHandler } from "../customHooks/applicationSettingsCheckLayer";
import useCookieManager from "../customHooks/cookieManager";
import i18n from "../i18n";
import { createLanguageHashHistory } from "../i18n/languageRouting";
import { useThemeContext } from "../theme/ThemeProvider";
import { appActions } from "../redux/actions";
import { ReportViewer } from "./report-viewer";

const { updateRoute, setShouldBlockNavigation } = appActions;

const HIRouter = ({ report, auth }) => {
  useCookieManager(auth);
  const dispatch = useDispatch();
  const settings = useSelector((state) => state.app.applicationSettingsData.settings);
  const [isReportDetailsOk, setIsReportDetailsOk] = useState(false);

  useEffect(() => {
    if(isReportDetailsOk){
      applicationSettingsHandler({ dispatch, report });
    }
  }, [isReportDetailsOk]);

  useEffect(() => {
    if(auth && auth.embedMode === false){
      setIsReportDetailsOk(true)
    }else{
      if(report || auth){
        setIsReportDetailsOk(checkReport({ report, auth }));
      }
    }
  }, []);

  // const getConfirm = (content, callback) => {
  //   Modal.confirm({
  //     title: 'Confirm',
  //     content: content,
  //     onOk: () => {
  //       // dispatch(setShouldBlockNavigation(false));
  //       callback(true);
  //       dispatch(appActions.aboutToChangeRoute(false))
  //       // dispatch(updateRoute(content.path));
  //     },
  //     onCancel: () => {
  //       // dispatch(setShouldBlockNavigation(false));
  //       dispatch(appActions.aboutToChangeRoute(null))
  //       callback(false);
  //     }
  //   });
  // };
  // getUserConfirmation={getConfirm}
  const themeCtx = useThemeContext();
  const themeUrlSync = themeCtx?.themeUrlSync || null;
  const languageHistory = useMemo(
    () => createLanguageHashHistory(i18n, themeUrlSync),
    [themeUrlSync]
  );

  useEffect(() => {
    return () => {
      languageHistory.destroy();
    };
  }, [languageHistory]);

  let content = null
  if((report || auth)){
    if(settings){
      content = <ReportViewer report={auth.embedMode === false ? null : report} urlObj={auth?.rest} />
    }
  }else{
    content = <HIRoutes />
  }
  return (
    <Router history={languageHistory}>
      {content}
    </Router>
  );
};
// {report ? (settings ? <ReportViewer report={report} /> : <></>) : <HIRoutes />}

export { HIRouter };
