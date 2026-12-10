import {
  SaveOutlined,
  SaveFilled,
  EyeOutlined,
  SyncOutlined,
  FundProjectionScreenOutlined,
  RedoOutlined,
  UndoOutlined,
  SettingOutlined,
  LoadingOutlined,
  FileTextOutlined
} from "@ant-design/icons";
import { designerRedo, designerUndo, resetDesignerState, setToggleToolsAreaShelf, toggleDashboardDrawer, toggleGridItemDrawer, updateGroupId } from "../../../redux/actions/dashboard-designer.actions";
import { TaskbarIcon } from "../../common/custom-icons/CustomIcon";
import { handleFullScreenClick } from "../../hi-reports/hr-taskbar-items";
import SlashIcon from "../../common/icons/slash-icon";
import i18n from "../../../i18n";


export const designerTaskbarItems = ({ isSaving, setRefresh, onSave, onSaveAs, dispatch, refs, designerPast, designerFuture, handleUndo, handleRedo, handleOpenJsonEditor = () => { }, slashOpen = false, onToggleSlash = () => { } }) => {
  let loadingItem = [];
  if (isSaving) {
    loadingItem = [
      {
        tooltip: i18n.t("dashboard:SAVING_DASHBOARD_WAIT"),
        icon: <LoadingOutlined />,
      },
    ];
  }
  refs.save.current = onSave
  refs.saveAs.current = onSaveAs
  refs.undo.current = handleUndo
  refs.redo.current = handleRedo
  return [
    ...loadingItem,
    {
      tooltip: i18n.t("common:SAVE"),
      scLocation: "DD",
      scText: "S",
      id: "dd-save",
      ref: refs.saveDropdown,
      tutorialKey: "hi-designer-save",
        /*mt-05*/ icon: <SaveOutlined className="taskbar-icon" />,
      dropdown: [
        {
          tooltip: i18n.t("dashboard:SAVE_SHORTCUT"),
          name: i18n.t("common:SAVE"),
          icon: <SaveOutlined />,
          scText: "1",
          scLocation: "DD SAVE",
          ref: refs.save,
          callBack: onSave,
        },
        {
          tooltip: i18n.t("common:SAVE_AS"),
          name: i18n.t("common:SAVE_AS"),
          scText: "2",
          scLocation: "DD SAVE",
          ref: refs.saveAs,
          icon: <SaveFilled />,
          callBack: onSaveAs,
        },
      ],
    },
    // {
    //   tooltip: "Preview",
    //   tutorialKey: "hi-designer-preview",
    //   icon: (
    //     <EyeOutlined
    //       className="taskbar-icon"
    //       style={{ cursor: "not-allowed", fontSize: "20px" }}
    //     />
    //   ),
    //   // callBack: handlePreviewClick,
    // },
    {
      tooltip: i18n.t("common:REFRESH"),
      tutorialKey: "hi-designer-refresh",
      scLocation: "DD",
      scText: "R",
      icon: (
        <SyncOutlined
          className="taskbar-icon"
        />
      ),
      callBack: () => {
        setRefresh(new Date())
      },
    },
    {
      tooltip: i18n.t("dashboard:PRESENTATION_MODE"),
      tutorialKey: "hi-designer-presentation",
      scLocation: "DD",
      scText: "P",
      icon: (
        <FundProjectionScreenOutlined
          className="taskbar-icon"
        />
      ),
      callBack: () => { handleFullScreenClick() },
    },
    // {
    //   tooltip: "Grid Lines",
    //   icon: (
    //     <TutorialInfo elementKey="hi-designer-grid-lines">
    //       <TableOutlined />
    //     </TutorialInfo>
    //   ),
    // },
    {
      tooltip: i18n.t("dashboard:TOGGLE_TOOL_SHELF"), // 5444 - fix
      tutorialKey: "hi-designer-tool-shelf",
      shortcutText: "L",
      scText: "L",
      scLocation: "DD",
      icon: <TaskbarIcon className="taskbar-icon" />,
      callBack: () => {
        dispatch(setToggleToolsAreaShelf());
      },
    },
    {
      tooltip: i18n.t("dashboard:UNDO_SHORTCUT"),
      tutorialKey: "hi-designer-undo",
      dataTestId: "hi-undo-designer-onclick",
      shortcutText: "Z",
      scText: "Z",
      scLocation: "DD",

      icon: (
        <UndoOutlined
          data-testid="hi-designer-undo"
          style={
            designerPast?.length ? {} : { cursor: "not-allowed", opacity: 0.5 }
          }
          className="taskbar-icon"
        />
      ),
      callBack: () => {
        dispatch(designerUndo());
        dispatch(toggleGridItemDrawer(false));
        dispatch(toggleDashboardDrawer(false));
      },
    },
    {
      tooltip: i18n.t("dashboard:REDO_SHORTCUT"),
      tutorialKey: "hi-designer-redo",
      dataTestId: "hi-redo-designer-onclick",
      shortcutText: "Y",
      scText: "Y",
      scLocation: "DD",

      icon: (
        <RedoOutlined
          data-testid="hi-designer-redo"
          style={
            designerFuture?.length
              ? {}
              : { cursor: "not-allowed", opacity: 0.5 }
          }
          className="taskbar-icon"
        />
      ),
      callBack: () => {
        dispatch(designerRedo());
        dispatch(toggleGridItemDrawer(false));
        dispatch(toggleDashboardDrawer(false));
      },
    },
    {
      tooltip: i18n.t("common:SETTINGS"),
      tutorialKey: "hi-designer-dashboard-settings",
      shortcutText: "I",
      scText: "I",
      scLocation: "DD",
      icon: <SettingOutlined className="taskbar-icon" />,
      callBack: () => {
        dispatch(updateGroupId("header"));
        dispatch(toggleDashboardDrawer(true));
      },
    },
    {
      tooltip: i18n.t("dashboard:DASHBOARD_SPEC"),
      tutorialKey: "hi-designer-dashboard-spec",
      shortcutText: "J",
      scText: "J",
      scLocation: "DD",
      icon: <FileTextOutlined className="taskbar-icon" />,
      callBack: handleOpenJsonEditor,
    },
    // Shared Slash icon, placed after the last dashboard action. Blue while the window is open.
    {
      tooltip: "Slash",
      dataTestId: "hi-designer-slash-click",
      icon: (
        <SlashIcon
          className="taskbar-icon"
          data-testid="hi-designer-slash"
          style={{ color: slashOpen ? "#1890ff" : "currentColor" }}
        />
      ),
      callBack: onToggleSlash,
    },
  ];
}