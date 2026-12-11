import { SaveOutlined, SaveFilled, LoadingOutlined, EyeOutlined, TableOutlined, LayoutOutlined, CheckOutlined, UndoOutlined, RedoOutlined, SettingOutlined, FolderOpenOutlined } from "@ant-design/icons";
import i18n from "../../i18n";
import HIIcon from "../common/icons/hi-icons";
import { CustomIcon } from "../common/custom-icons/CustomIcon";
import { updateInstantBILayout } from "../../redux/actions/instant-bi.actions";
import "./index.scss"
const getInstantBITaskBarItems = ({
  activeReport,
  dispatch,
  layout,
  handleShare = () => { },
  onSave = () => { },
  onSaveAs = () => { },
  isSaving,
  previewShelf,
  metadataShelf,
  isMetadataPresent = false,
  openFileBrowser = () => { },
  openInstantFileBrowser = () => {}
}) => {
  let loadingItem = [];
  if (isSaving) {
    loadingItem = [
      {
        tooltip: i18n.t("instantBi:SAVING_INSTANT_FILE"),
        icon: <LoadingOutlined />,
      },
    ];
  }

  const onPreview = () => {
    dispatch(updateInstantBILayout({ key: 'previewShelf', value: !previewShelf }))
  }

  const onMetadataShelf = () => {
    dispatch(updateInstantBILayout({ key: 'metadataShelf', value: !metadataShelf }))
  }

  const taskBarItems = [
    ...loadingItem,
    {
      tooltip: i18n.t("common:SAVE"),
      tutorialKey: "hi-instant-bi-save",
      /*mt-05*/ icon: <SaveOutlined className="taskbar-icon" />,
      dropdown: [
        {
          tooltip: i18n.t("common:SAVE"),
          name: i18n.t("common:SAVE"),
          icon: <SaveOutlined />,
          callBack: onSave,
        },
        {
          tooltip: i18n.t("common:SAVE_AS"),
          name: i18n.t("common:SAVE_AS"),
          icon: <SaveFilled />,
          callBack: onSaveAs,
        },
      ],
    },
    //as of now we are hiding this feature
    // {
    //   tooltip: "Layout",
    //   tutorialKey: "hi-instant-bi-shelf",
    //   icon: <LayoutOutlined />,
    //   dropdown: [
    //     // {
    //     //   tooltip: 'Metadata Shelf',
    //     //   name: "Metadata Shelf",
    //     //   tutorialKey: 'hi-instant-bi-metadata-shelf',
    //     //   icon: metadataShelf ? <CheckOutlined /> : null,
    //     //   callBack: onMetadataShelf
    //     // },
    //     {
    //       tooltip: "Preview Shelf",
    //       name: "Preview Shelf",
    //       tutorialKey: "hi-instant-bi-preview-shelf",
    //       icon: previewShelf ? <CheckOutlined /> : null,
    //       callBack: onPreview
    //     },
    //   ]
    // },
    {
      tooltip: i18n.t("common:SETTINGS"),
      tutorialKey: 'hi-instant-bi-settings',
      icon: <SettingOutlined />,
      callBack: () => null
    },
    {
      tooltip: i18n.t("instantBi:OPEN_INSTANT_EDIT"),
      tutorialKey: "hi-instant-bi-open-instant",
      icon: <FolderOpenOutlined />,
      callBack: openInstantFileBrowser,
    },
    {
      tooltip: i18n.t("instantBi:CONNECT_SEMANTIC_MODEL"),
      tutorialKey: 'hi-instant-bi-metadata',
      icon: (
        <span className={!isMetadataPresent ? "" : "instant-bi-metadata-selected"}>
          <CustomIcon name="Cube" />
        </span>
      ),
      callBack: openFileBrowser
    },
    {
      tooltip: i18n.t("common:SHARE"),
      tutorialKey: "hr-report-share",
      icon: <HIIcon name="hi-share" />,
      callBack: handleShare,
    },
    // {
    //   tooltip: "Undo",
    //   tutorialKey: "hi-hreport-undo",
    //   icon: <UndoOutlined />,
    //   callBack: () => { },
    // }, {
    //   tooltip: "Redo",
    //   tutorialKey: "hi-hreport-redo",
    //   icon: <RedoOutlined />,
    //   callBack: () => { },
    // },
  ];

  return taskBarItems;
};

export default getInstantBITaskBarItems;
