import { Skeleton } from "antd";
import { isEqual } from "lodash-es";
import React, { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useDispatch, useSelector } from "react-redux";
import { v4 as uuidv4 } from "uuid";
import { HIFileBrowser, HIInstantBIModule, HINavbar, HITabs } from "../components";
import { ShareFinalModal } from "../components/hi-fileBrowser/components";
import SaveItems from "../components/hi-fileBrowser/SaveItems";
import getInstantBIOpenTaskbarItems from "../components/hi-instant-bi/instant-bi-open-taskbar-items";
import getInstantBITaskBarItems from "../components/hi-instant-bi/instant-bi-taskbar-items";
import { CustomIcon } from "../components/common/custom-icons/CustomIcon";
import {
  fetchInstantBIReportAPI,
  connectAgentToReport,
  saveInstantBIReportAPI,
} from "../components/hi-instant-bi/utils/instant-bi-requests";
import notify from "../components/hi-notifications/notify";
import HILayout from "../layouts/hi-layout";
import { appActions, fileBrowserActions } from "../redux/actions";
import { AGENT_INTERACT_ACTION } from "../components/hi-fileBrowser/constants";
import { addNewIBReport, changeIBReport, loadInitialIBReport, removeIBReport, updateCacheRefreshStatus, updateInstantBIMode } from "../redux/actions/instant-bi.actions";
import { loadIntialReport } from "../redux/actions/hreport.actions";
import { routesUrl } from "../app/constants";
import i18n from "../i18n";


let env = process.env.NODE_ENV;
const createReportId = () => {
  if (env === "test") {
    return "test_123";
  } else {
    return uuidv4();
  }
};

const HIInstantBI = (props) => {
  const { i18n: activeI18n } = useTranslation();
  let { mode, file, urlObj = {}, slashMode = false, environment, exploreOnActiveTab = false } = props;
  let [reportId, setReportId] = useState("");
  const {
    activeReportId = '',
    reports = [],
    layout: { previewShelf, metadataShelf, chatShelf },
    isSaving,
    loading,
    searchValue
  } = useSelector((state) => state.instantBI)
  const activeReport = reports?.find((report) => report.id === reportId) || {};

  const editModeInfo = useSelector((state) => state.app.editModeInfo);

  const shareRef = useRef(null);
  let isEditMode = editModeInfo;
  let isOpenMode = mode === "open";
  let isCreateMode = !mode;
  const isDashboardMode = urlObj?.mode === "dashboard";
  const fileInfoRef = useRef(null);

  const { reportInfo = {}, metadata = {} } = activeReport;
  const { reportName = '' } = reportInfo || {}
  let isMetadataPresent = metadata && Object.keys(metadata).length > 0 && !metadata.loading;

  const dispatch = useDispatch();
  const [fileBrowserOptions, setFileBrowserOptions] = useState({});
  // Slash stays mounted beside the report and shares the file browser flag.
  // Show its dialog only when Slash opened it, so Connect to Metadata keeps
  // the metadata and cube extensions instead of the semantic model extension.
  const [instantFileBrowserOpen, setInstantFileBrowserOpen] = useState(false);
  const showFileBrowser = useSelector((state) => state.fileBrowser.showFileBrowser);
  const isShareModalVisible = useSelector(
    (state) => state.fileBrowser.isShareModalVisible
  );
  const urlObjRef = useRef({});
  const addTabRef = useRef(null);
  const Notify = notify(dispatch);

  let reportsList = reports?.map((report) => {
    return { key: report?.id, title: report?.reportInfo?.reportName };
  });

  useEffect(() => {
    if (!isShareModalVisible) {
      shareRef.current = false;
    }
  }, [isShareModalVisible]);

  useEffect(() => {
    if (!showFileBrowser) {
      setInstantFileBrowserOpen(false);
    }
  }, [showFileBrowser]);

  useEffect(() => {
    if (isCreateMode) {
      dispatch(
        updateInstantBIMode({
          mode: "create",
        })
      );
      let reportId = createReportId();
      setReportId(reportId);
      dispatch(loadInitialIBReport({ reportId }));
    }

    return () => {
      dispatch(removeIBReport({ id: reportId }))
      dispatch(fileBrowserActions.setShowFileBrowser(false));
    };
  }, []);

  useEffect(() => {
    if (isEditMode && editModeInfo?.extension === "instant") {
      let tempReports = reports;
      dispatch((_, getState) => {
        tempReports = getState().instantBI.reports
      })
      const activeReportEntry = tempReports.find((report) => report.active);
      const isActiveConnected = !!activeReportEntry?.metadata?.formData;
      let targetReportId;
      if (tempReports.length && isActiveConnected) {
        if (tempReports.length > 3) {
          return Notify.warning({
            message: i18n.t("instantBi:MAX_TABS_REACHED"),
            type: "Frontend",
          });
        }
        targetReportId = createReportId();
        addReport(targetReportId);
      } else if (activeReportEntry?.id) {
        // Reuse the pristine create-mode tab (no semantic model connected yet)
        // instead of creating a new id that would orphan/wipe tabs on load.
        targetReportId = activeReportEntry.id;
      } else {
        targetReportId = createReportId();
        addReport(targetReportId);
      }
      setReportId(targetReportId);
      fetchInstantBIReportAPI({
        dispatch,
        // file: { mode: "", parameters: {} },
        file: {
          path: editModeInfo?.dir,
          name: editModeInfo?.file,
        },
        mode: "edit",
        // setFileInfo: props.setFileInfo,
        reportId: targetReportId
      });
      dispatch(appActions.setEditModeInfo(null));
    }
  }, [editModeInfo]);

  const isInstantOpenFile =
    isOpenMode && props.file?.name?.includes?.("instant");

  useEffect(() => {
    if (!isInstantOpenFile || !reportName || typeof props.renderTaskbar !== "function") return;
    props.setFileInfo?.({ fileTitle: reportName });
    props.renderTaskbar(
      getInstantBIOpenTaskbarItems({
        dispatch,
        file,
        reportId,
        setFileInfo: props.setFileInfo,
        onCacheRefresh: () => {
          dispatch(updateCacheRefreshStatus())
        }
      })
    );
  }, [reportName, isInstantOpenFile, file, reportId]);

  const prevLanguageRef = useRef(activeI18n.language);
  useEffect(() => {
    if (prevLanguageRef.current === activeI18n.language) return;
    prevLanguageRef.current = activeI18n.language;
    if (!isInstantOpenFile || !reportName || typeof props.renderTaskbar !== "function") return;
    props.renderTaskbar(
      getInstantBIOpenTaskbarItems({
        dispatch,
        file,
        reportId,
        setFileInfo: props.setFileInfo,
        onCacheRefresh: () => {
          dispatch(updateCacheRefreshStatus())
        }
      })
    );
  }, [activeI18n.language]);

  useEffect(() => {
    if (!isEqual(file, fileInfoRef.current) && isOpenMode) {
      const newReportId = createReportId();
      setReportId(newReportId);
      fetchInstantBIReportAPI({
        dispatch,
        // file: { mode: "", parameters: {} },
        file: { path: file?.path, name: file?.name },
        mode: "open",
        setFileInfo: props.setFileInfo,
        reportId: newReportId,
      });
      fileInfoRef.current = file;
    }
  });

  useEffect(() => {
    window.addEventListener("beforeunload", handleUnload);
    return () => {
      window.removeEventListener("beforeunload", handleUnload);
      localStorage.removeItem("hreport_active_report");
    };
  }, []);

  useEffect(() => {
    if (
      activeReportId &&
      (["create", "edit"].includes(props.mode) || !props.mode)
    ) {
      setReportId(activeReportId);
    }
  }, [activeReportId]);

  useEffect(() => {
    // Slash query has mode and env, not a file. Skip the file-open effect.
    if (!isEqual(urlObj, urlObjRef.current) && urlObj?.file) {
      urlObjRef.current = urlObj;
      const fileArray = urlObj.file.split(".");
      const extension = fileArray[fileArray.length - 1];
      if (extension === "metadata") {
        storeMetadata({
          title: urlObj?.file.split(".")[0],
          path: urlObj?.dir + "/" + urlObj?.file,
        });
      } else if (extension === "instant") {
        switch (urlObj?.mode) {
          case "open":
            fetchInstantBIReportAPI({
              dispatch,
              // file: { mode: "", parameters: {} },
              file: {
                path: urlObj?.dir + "/" + urlObj?.file,
                name: urlObj?.file,
              },
              mode: "open",
              // setFileInfo: props.setFileInfo,
            });

            break;
          case "dashboard":
            fetchInstantBIReportAPI({
              dispatch,
              // file: { mode: "", parameters: {} },
              file: {
                path: urlObj?.dir + "/" + urlObj?.file,
                name: urlObj?.file,
              },
              mode: "open",
              // setFileInfo: props.setFileInfo,
            });
            break;

          default:
            fetchInstantBIReportAPI({
              dispatch,
              // file: { mode: "", parameters: {} },
              file: {
                path: urlObj?.dir + "/" + urlObj?.file,
                name: urlObj?.file,
              },
              mode: "edit",
              // setFileInfo: props.setFileInfo,
            });
            break;
        }
      }
    }
  });

  // useEffect(() => {
  //   let reportId = createReportId();
  //   setReportId(reportId);
  //   if (!reports.length) {
  //     dispatch(loadInitialIBReport({ reportId }));
  //   }
  //   return () => {
  //     dispatch(removeIBReport({ id: reportId }))
  //   }
  // }, []);

  useEffect(() => {
    if (reportName && !["open"].includes(props.mode)) {
      document.title = `${reportName} | HI:Instant`;
    }
  }, [reportName]);

  const handleUnload = (e) => {
    const message = "o/";
    (e || window.event).returnValue = message; //Gecko + IE
    return message;
  };

  const storeMetadata = (rec) => {
    // Changing the semantic model in Slash clears every hreport tab and
    // leaves a single fresh report, matching a brand-new hreport session.
    if (slashMode && exploreOnActiveTab) {
      dispatch((thunkDispatch, getState) => {
        const hreportState = getState().hreport?.present;
        const hasHreportTabs = (hreportState?.reports || []).some(
          (report) => !report.isInstantReport
        );
        if (hasHreportTabs) {
          thunkDispatch(loadIntialReport({ reportId: createReportId() }));
        }
      });
    }
    connectAgentToReport({
      path: rec.path,
      title: rec.title,
      reportId: activeReportId,
      dispatch,
      // Slash must not call ai/recommendation/analyst.
      recommendations: !slashMode,
    });
  };

  useEffect(() => {
    if (
      isEditMode &&
      editModeInfo?.extension === "model" &&
      editModeInfo?.action === AGENT_INTERACT_ACTION
    ) {
      dispatch((thunkDispatch, getState) => {
        const { activeReportId: reportId, reports } = getState().instantBI;
        if (!reportId || !reports.some((report) => report.id === reportId)) {
          return;
        }

        connectAgentToReport({
          path: editModeInfo.dir,
          title: editModeInfo.title,
          reportId,
          dispatch: thunkDispatch,
          // Same analyst skip when an agent is opened into Slash.
          recommendations: !slashMode,
        });
        thunkDispatch(appActions.setEditModeInfo(null));
      });
    }
  }, [editModeInfo, activeReportId, dispatch]);

  const handleShare = () => {
    if (!reportInfo?.location || !reportInfo?.uuid) {
      Notify.warning({ message: i18n.t("instantBi:PLEASE_SAVE_REPORT") });
      return;
    }
    shareRef.current = true;
    dispatch(fileBrowserActions.setShareModalVisibility());
  };

  const openFileBrowser = () => {
    setFileBrowserOptions({
      onDoubleClick: storeMetadata,
      contextMenuOptions: {
        append: true,
        options: [
          { id: "opn", merge: true, hide: true },
          { id: "onw", merge: true, hide: true },
          {
            name: "Use This Semantic Model",
            types: ["file"],
            icon: <CustomIcon name="Cube" />,
            extensions: ["model"],
            callback: storeMetadata,
            id: "use",
          },
        ],
      },
      extensionOptions: ["model"],
    });
    setInstantFileBrowserOpen(true);
    dispatch(fileBrowserActions.setShowFileBrowser(true));
  };
  const openInstantFileBrowser = () => {
    setFileBrowserOptions({
      extensionOptions: ["instant"],
      showEditOnTop: true,
      onDoubleClick: (record) => {
        dispatch(fileBrowserActions.setShowFileBrowser(false));
        dispatch(
          appActions.setEditModeInfo({
            dir: record.path,
            file: record.name,
            extension: record.extension,
          })
        );
        dispatch(appActions.updateRoute(routesUrl.instantBIUrl));
      },
      contextMenuOptions: {
        append: true,
        options: [
          { id: "opn", merge: true, hide: true },
          { id: "onw", merge: true, hide: true },
        ],
      },
    });
    setInstantFileBrowserOpen(true);
    dispatch(fileBrowserActions.setShowFileBrowser(true));
  };

  const onSaveAsFormSubmit = (dir, reportName) => {
    saveInstantBIReportAPI({
      activeReport,
      dispatch,
      saveFileInfo: { location: dir.path, reportName },
      searchValue,
    });
  };

  const onSave = () => {
    if (reportInfo?.location && reportInfo?.uuid) {
      saveInstantBIReportAPI({
        activeReport,
        dispatch,
        saveFileInfo: {
          location: reportInfo.location,
          reportName: reportInfo.reportName,
          uuid: reportInfo.uuid,
        },
        searchValue,
      });
    } else {
      setFileBrowserOptions({
        footerForm: {
          type: "Save",
          form: (
            <SaveItems
              formHeading={i18n.t("dashboard:REPORT_FILE_NAME")}
              onFormSumbit={onSaveAsFormSubmit}
              saveButtonText={i18n.t("common:SAVE")}
              cancelButtonText={i18n.t("common:CANCEL")}
              inputValue={"Instant_1"}
            />
          ),
        },
      });
      setInstantFileBrowserOpen(true);
      dispatch(fileBrowserActions.setShowFileBrowser(true));
    }
  };

  const onSaveAs = () => {
    const reportName = (reportInfo?.uuid && reportInfo?.location) ? reportInfo.reportName : "Instant_1";
    setFileBrowserOptions({
      footerForm: {
        type: "Save",
        form: (
          <SaveItems
            formHeading={i18n.t("dashboard:REPORT_FILE_NAME")}
            onFormSumbit={onSaveAsFormSubmit}
            saveButtonText={i18n.t("common:SAVE")}
            cancelButtonText={i18n.t("common:CANCEL")}
            inputValue={reportName}
          />
          ),
        },
      });
    setInstantFileBrowserOpen(true);
    dispatch(fileBrowserActions.setShowFileBrowser(true));
  };

  const addReport = (reportId) => {
    if (reportId) {
      dispatch(addNewIBReport({ reportId }))
      return;
    }
    dispatch(addNewIBReport());
  };

  const deleteReport = (id) => {
    dispatch(removeIBReport({ id }))
  }

  const changeTab = ({ activeKey }) => {
    dispatch(changeIBReport({ id: activeKey }));
  };

  const propsList = {
    reportId,
    activeReport,
    reports,
    isMetadataPresent,
    mode,
    slashMode,
    environment,
    exploreOnActiveTab,
    connectMetadata: openFileBrowser
  }

  if (!reportId) return null;

  const instantBIModule = (
    <div className={isOpenMode ? "hi-instant-bi-open-wrapper" : "height100percent"}>
      <Skeleton loading={loading}>
        <HIInstantBIModule {...propsList} />
        {instantFileBrowserOpen && <HIFileBrowser {...fileBrowserOptions} />}
        {shareRef.current && (
          <ShareFinalModal
            shareOptions={{
              type: "file",
              dir: reportInfo?.location,
              file: reportInfo?.uuid,
            }}
          />
        )}
      </Skeleton>
    </div>
  );

  const navbar = (
    <HINavbar
      taskbar={getInstantBITaskBarItems({
        dispatch,
        onSave,
        onSaveAs,
        handleShare,
        isSaving,
        previewShelf,
        metadataShelf,
        chatShelf,
        openFileBrowser,
        openInstantFileBrowser,
        isMetadataPresent
      })}
    >
      <HITabs
        type="editable-card"
        add={addReport}
        addTabRef={addTabRef}
        remove={deleteReport}
        tabData={{ panes: reportsList, activeKey: activeReportId }}
        setTabData={changeTab}
      />
    </HINavbar>
  );

  // Slash has no navbar or report tabs. The chat module is the whole page.
  if (slashMode) {
    return instantBIModule;
  }

  let content = <HILayout header={navbar} content={instantBIModule} />;

  if (isOpenMode || isDashboardMode) {
    content = instantBIModule;
  }

  return content;
};
export { HIInstantBI };

