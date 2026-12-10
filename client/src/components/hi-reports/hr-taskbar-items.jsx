import {
  LineChartOutlined,
  SaveOutlined,
  SaveFilled,
  ExportOutlined,
  FileExcelOutlined,
  FullscreenOutlined,
  SyncOutlined,
  LayoutOutlined,
  CheckOutlined,
  UndoOutlined,
  RedoOutlined,
  LoadingOutlined
} from "@ant-design/icons";
import { hreportRedo, hreportUndo, loadMetadata, loadReportData, setHReportLoading, setHreportSidebarLoading, setMetadataLoading, updatePreviewState, updateReportLayout } from "../../redux/actions/hreport.actions";
import HIIcon from "../common/icons/hi-icons";
import SlashIcon from "../common/icons/slash-icon";
import { launchIntoFullscreen } from "../../utils/dom-utils";
import { generateReport } from "./utils/base";
import { exportReport } from "../../utils/utilities";
import notify from "../hi-notifications/notify";
import i18n from "../../i18n";

export const handleFullScreenClick = () => {
  launchIntoFullscreen(document.body);
};

export const toggleToolsAreaShelf = (dispatch, cb = () => { }) => {
  dispatch(updateReportLayout({ pane: "toolsAreaShelf" }));
  cb();
};

export const getTooltipTitle = (text, shortcut) => {
  if (shortcut) {
    return <span> {text} ({shortcut}) </span>
  }
  else {
    return text ? <div> {text} </div>: null;  
  }
}

const getHrTaskBarItems = ({
  activeReport,
  dispatch,
  layout,
  handleShare,
  onSave,
  onSaveAs,
  preview,
  getApi,
  refs,
  hreportPast,
  hreportFuture,
  activeReportId,
  user,
  isSavingInProgress,
  handleToggle,
  fullscreen,
  getDropdownOptions = () => { },
  onExportFormat,
  slashOpen = false,
  onToggleSlash = () => {},
}) => {
  let { metadataShelf, fieldsAreaShelf, toolsAreaShelf } = layout;
  const handlePreviewClick = () => {
    if (activeReport.reportData.dataId) {
      dispatch(updatePreviewState());
      handleToggle('preview', !preview)
    } else {
      const Notify = notify(dispatch);
      Notify.warning({ type: "Frontend", message: i18n.t("reportTranslation:PLEASE_GENERATE_REPORT") });
    }
  };
  const toggleFieldsAreaShelf = () => {
    dispatch(updateReportLayout({ pane: "fieldsAreaShelf" }));
  };
  const toggleMetadataShelf = () => {
    dispatch(updateReportLayout({ pane: "metadataShelf" }));
    handleToggle('metadataShelf', !metadataShelf)
  };

  const toolsAreaShelfCb = () => {
    handleToggle('toolsAreaShelf', !toolsAreaShelf)
  };

  const handleGenerate = () => {
    generateReport({ ...activeReport, user }, dispatch, getApi);
  };
  const handleExport = (format) => {
    if (typeof onExportFormat === "function") {
      onExportFormat(format);
      return;
    }
    exportReport({ id: activeReport.id, format }, dispatch);
  };
  const handleRefreshData = () => {
    generateReport({ ...activeReport, user, refresh: true }, dispatch, getApi);
  };
  const handleUndo = () => {
    hreportPast?.length && dispatch(hreportUndo());
  }
  const handleRedo = () => {
    hreportFuture?.length && dispatch(hreportRedo());
  }

  const handleHreportUndoClick = () => {
    if (hreportPast?.length) {
      dispatch(hreportUndo());
      dispatch(setHreportSidebarLoading({ undoRedoAction: true }))
      dispatch(setMetadataLoading({
        undoRedoAction: true,
      }))
      dispatch(setHReportLoading({
        id: activeReportId,
        loading: false
      }))
      // let activeReport = hreportPast[hreportPast.length - 1]?.reports?.find((report) => report.id === activeReportId);
      // if (activeReport?.reportData?.loading) {
      //   dispatch(loadReportData({ ...activeReport, reportData: { loading: false }, undoRedoAction: true }))
      // }
    }
  }

  refs.save.current = onSave
  refs.saveAs.current = onSaveAs
  refs.preview.current = handlePreviewClick
  refs.undo.current = handleHreportUndoClick
  refs.redo.current = handleRedo

  const taskBarItems = [
    {
      tooltip: i18n.t("common:GENERATE"),
      tutorialKey: "hr-generate-report",
      icon: <LineChartOutlined />,
      callBack: handleGenerate,
      ref: refs.generate,
      scText: "G",
      scLocation: "HR"
    },
    // {
    //     tooltip: "Undo",
    //     icon: <HIIcon name="hi-undo" />,
    //     callBack: () => { },
    //     disabled: true,
    // },
    // {
    //     tooltip: "Redo",
    //     icon: <HIIcon name="hi-redo" />,
    //     callBack: () => { },
    //     disabled: true,
    // },
    ...(isSavingInProgress ? [{
      icon: <LoadingOutlined />,
      tooltip: i18n.t("reportTranslation:SAVING_REPORT_WAIT"),
    }] : [{
      tooltip: i18n.t("common:SAVE"),
      tutorialKey: "hr-save",
      icon: <SaveOutlined />,
      id: "hr-save",
      scText: "S",
      scLocation: "HR",
      ref: refs.saveDropDown,
      dropdown: [
        {
          tooltip: i18n.t("common:SAVE"),
          name: i18n.t("common:SAVE"),
          icon: <SaveOutlined />,
          callBack: onSave,
          scText: "1",
          scLocation: "HR SV",
          shortCut: "Ctrl+S"
        },
        {
          tooltip: i18n.t("common:SAVE_AS"),
          name: i18n.t("common:SAVE_AS"),
          icon: <SaveFilled />,
          callBack: onSaveAs,
          scText: "2",
          scLocation: "HR SV"
        },
      ],
    },]),
    {
      tooltip: i18n.t("common:EXPORT"),
      id: "hr-export",
      tutorialKey: "hr-export",
      icon: <ExportOutlined />,
      scText: "E",
      scLocation: "HR",
      ref: refs.exportDropDown,
      dropdown: getDropdownOptions("hreport", (format) => handleExport(format)),
    },
    {
      tooltip: i18n.t("reportTranslation:CACHE_REFRESH"),
      tutorialKey: "hr-cache-refresh",
      icon: <SyncOutlined />,
      callBack: handleRefreshData,
      ref: refs.cacheRefresh,
      scText: "R",
      scLocation: "HR"
    },
    {
      tooltip: i18n.t("common:SHARE"),
      tutorialKey: "hr-report-share",
      icon: <HIIcon name="hi-share" />,
      callBack: handleShare,
      ref: refs.share,
      scText: "H",
      scLocation: "HR"
    },
    {
      tooltip: i18n.t("reportTranslation:LAYOUT"),
      tutorialKey: "hr-layout",
      icon: <LayoutOutlined />,
      scText: "L",
      scLocation: "HR",
      id: "hr-layout",
      ref: refs.dropDown,
      dropdown: [
        {
          tooltip: i18n.t("reportTranslation:METADATA_SHELF"),
          name: i18n.t("reportTranslation:METADATA_SHELF"),
          icon: metadataShelf ? <CheckOutlined /> : null,
          callBack: toggleMetadataShelf,
          scText: "1",
          scLocation: "HR LY",
        },
        {
          tooltip: i18n.t("reportTranslation:TOOLS_SHELF"),
          name: i18n.t("reportTranslation:TOOLS_SHELF"),
          icon: toolsAreaShelf ? <CheckOutlined /> : null,
          callBack: () => toggleToolsAreaShelf(dispatch, toolsAreaShelfCb),
          scText: "2",
          scLocation: "HR LY",
        },
        {
          tooltip: i18n.t("reportTranslation:FIELDS_SHELF"),
          name: i18n.t("reportTranslation:FIELDS_SHELF"),
          icon: fieldsAreaShelf ? <CheckOutlined /> : null,
          callBack: toggleFieldsAreaShelf,
          scText: "3",
          scLocation: "HR LY",
        },
      ],
    },
    {
      tooltip: i18n.t("common:PREVIEW"),
      tutorialKey: "hr-preview",
      icon: <HIIcon color={preview ? "#1890ff" : "currentColor"} name="hi-preview" />,
      callBack: handlePreviewClick,
      scText: "8",
      scLocation: "HR",
    },
    {
      tooltip: i18n.t("common:FULLSCREEN"),
      tutorialKey: "hr-presentation",
      icon: <FullscreenOutlined />,
      callBack: handleFullScreenClick,
      scText: "9",
      scLocation: "HR",
    },
    {
      tooltip: i18n.t("common:UNDO"),
      tutorialKey: "hi-hreport-undo",
      dataTestId: "hi-hreport-undo-click",
      icon: <UndoOutlined style={hreportPast?.length ? { opacity: 1 } : { cursor: "not-allowed", opacity: 0.5 }} data-testid="hi-report-undo" className="taskbar-icon" />,
      callBack: handleHreportUndoClick,
      scText: "Z",
      scLocation: "HR",
      shortCut: "Ctrl+Z"
    }, {
      tooltip: i18n.t("common:REDO"),
      tutorialKey: "hi-hreport-redo",
      dataTestId: "hi-hreport-redo-click",
      icon: <RedoOutlined style={hreportFuture?.length ? { opacity: 1 } : { cursor: "not-allowed", opacity: 0.5 }} data-testid="hi-report-redo" className="taskbar-icon" />,
      callBack: () => {
        hreportFuture?.length && dispatch(hreportRedo());
      },
      scText: "Y",
      scLocation: "HR",
      shortCut: "Ctrl+Y"
    },
    {
      tooltip: "Slash",
      dataTestId: "hi-hreport-slash-click",
      // Shared Slash icon. Blue while the panel is open.
      icon: (
        <SlashIcon
          className="taskbar-icon"
          data-testid="hi-report-slash"
          style={{ color: slashOpen ? "#1890ff" : "currentColor" }}
        />
      ),
      callBack: onToggleSlash,
    },
  ];

  return taskBarItems;
};

export default getHrTaskBarItems;
