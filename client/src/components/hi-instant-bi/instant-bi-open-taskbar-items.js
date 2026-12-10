import { FieldTimeOutlined, ReloadOutlined, SyncOutlined } from "@ant-design/icons";
import i18n from "../../i18n";
import { fetchInstantBIReportAPI } from "./utils/instant-bi-requests";

const getInstantBIOpenTaskbarItems = ({ dispatch, file, reportId, setFileInfo, onCacheRefresh = () => { } }) => [
  {
    title: "cacheTime",
    key: "cacheTime",
    icon: <FieldTimeOutlined />,
    callback: () => { },
  },
  {
    title: i18n.t("common:REFRESH"),
    icon: <SyncOutlined />,
    dropdown: true,
    menu: [
      {
        title: i18n.t("instantBi:CACHE"),
        key: "cache",
        icon: <SyncOutlined />,
        callback: () => {
          onCacheRefresh()
        },
      },
      {
        title: i18n.t("instantBi:CURRENT_REPORT"),
        key: "currentReport",
        icon: <ReloadOutlined />,
        callback: () =>
          fetchInstantBIReportAPI({
            dispatch,
            file: { path: file?.path, name: file?.name },
            mode: "open",
            setFileInfo,
            reportId,
          }),
      },
    ],
  },
];

export default getInstantBIOpenTaskbarItems;
