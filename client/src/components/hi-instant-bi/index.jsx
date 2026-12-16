import { Layout } from "antd";
import { isEmpty } from "lodash";
import { useEffect, useState } from "react";
import { Responsive, WidthProvider } from "react-grid-layout";
import { useTranslation } from "react-i18next";
import { mirrorGridLayoutsForRtl } from "../../i18n/direction";
import { useDispatch, useSelector } from "react-redux";
import { useWindowSize } from "../../customHooks/useWindowSize";
import { updateInstantBILayout } from "../../redux/actions/instant-bi.actions";
import HiMetadataArea from "../hi-sidebar/hr-hreportSidebar/hi-metadata-area";
import InstantBIChatScreen from "./components/chat-screen/chat-screen";
import InfoContainer from "./components/info-container/info-container";
import InstantBIPreview from "./components/preview/instant-bi-preview";
import "./index.scss";
import { createInsantBIGridItems } from "./utils/common-utils";
import { fetchInstantBIChartList } from "./utils/instant-bi-requests";
import { themeColor } from "../../theme/themeStyle";

const ResponsiveGridLayout = WidthProvider(Responsive);

const styles = {
  border: `1px solid ${themeColor("bd", "#ddd")}`,
}

const HIInstantBIModule = (props) => {
  const { t, i18n } = useTranslation();
  const { activeReport = {}, reportId, isMetadataPresent, connectMetadata = () => { }, slashMode = false, environment, exploreOnActiveTab = false } = props || {};
  const [width, height] = useWindowSize();
  const [savedLayout, setSavedLayout] = useState(null);
  const [, offsetHeight] = useWindowSize();
  const dispatch = useDispatch();
  const { metadata = {}, botStatus, mode } = activeReport;
  const { layout, chartListLoaded } = useSelector((state) => state.instantBI);
  const { activeChatID, chats = [], previews = [], activePreviewID = null } = activeReport;
  const messageList = chats?.find((chat) => chat?.chatID === activeChatID)?.messageList || [];
  const { activeReportId = '' } = useSelector((state) => state.instantBI)

  const { metadataShelf, previewShelf, chatShelf } = layout || {};
  let [gridItems, setGridItems] = useState(createInsantBIGridItems({ metadataShelf, previewShelf, chatShelf, offsetHeight }));
  let isOpenMode = ['open'].includes(mode);
  const isEditMode = ['edit'].includes(mode);

  let metadataTooltip = "", metadataInfoPaneIcon = false
  if (!isEmpty(metadata)) {
    metadataInfoPaneIcon = true
    metadataTooltip = (<div style={{ fontSize: 12 }}>
      <div><span>{t("common:NAME")}:</span> <span>{metadata?.formData?.title ?? metadata?.metadataName}</span></div>
      <div><span>{t("instantBi:LOCATION")}:</span> <span>{metadata?.formData?.path}</span></div>
    </div>)
  }


  const gridProps = {
    resizeHandles: ["se"],
    cols: { lg: 100, md: 100, sm: 100, xs: 100, xxs: 100 },
    breakpoints: { lg: 1200, md: 996, sm: 768, xs: 480, xxs: 0 },
    isDroppable: true,
    compactType: null,
    preventCollision: true,
    rowHeight: height > 680 ? isOpenMode ? 0.5 : 1 : 0.7,
    colWidth: 1,
    margin: [5, 10],
    containerPadding: [1, 1],
    measureBeforeMount: true,
    useCSSTransforms: false
  };

  let chatProps = {
    activeReportId,
    activeReport,
    metadata,
    isMetadataPresent,
    activeChatID,
    messageList,
    botStatus,
    reportId,
    previews,
    activePreviewID,
    connectMetadata,
    isOpenMode,
    isEditMode,
    slashMode,
    environment,
    exploreOnActiveTab,
  }

  const handleShelf = (key) => {
    dispatch(updateInstantBILayout({ key: key, value: false }))
  }

  const metadataGridItem = gridItems?.lg?.find((item) => item.i === "metadata-area");
  const parentContainerId = `hi-instant-bi-${reportId.slice(0, 6)}`

  useEffect(() => {
    setGridItems(() => {
      return createInsantBIGridItems({ metadataShelf, previewShelf, chatShelf, offsetHeight })
    });
  }, [metadataShelf, previewShelf, chatShelf, offsetHeight]);

  // useEffect(() => {
  //   if (chartListLoaded) return;
  //   fetchInstantBIChartList({ dispatch });
  // }, [chartListLoaded, dispatch]);

  // Slash shows only the chat. Metadata, preview, and the grid stay off.
  if (slashMode) {
    return (
      <Layout className="hi-instant-bi hi-instant-bi--slash">
        <InstantBIChatScreen {...chatProps} />
      </Layout>
    );
  }

  return (
    <Layout className={`hi-instant-bi hr-sidebar${isOpenMode ? " hi-instant-bi--open-mode" : ""}`}>
      <ResponsiveGridLayout
        onLayoutChange={(layout) => {
          if (!savedLayout) {
            setSavedLayout({ prev: undefined, current: layout });
          } else {
            setSavedLayout({ prev: savedLayout.current, current: layout });
          }
        }}
        layouts={mirrorGridLayoutsForRtl(gridItems, gridProps.cols, i18n.dir() === "rtl")}
        {...gridProps}
      >
        {metadataShelf && !isOpenMode &&
          <div style={styles} key="metadata-area">
            <InfoContainer
              pane={t("instantBi:METADATA")}
              onClose={() => handleShelf('metadataShelf')}
              icon={metadataInfoPaneIcon}
              iconTooltip={metadataTooltip}
            />
            {metadata ?
              <HiMetadataArea
                metadata={metadata}
                size={{ height: metadataGridItem.h }}
                module='instantBI'
                isInstantBI={true}
                metadataLoading={metadata?.loading}
                parentContainerId={parentContainerId}
              />
              : null}
          </div>
        }
        {previewShelf && !isOpenMode ?
          <div style={styles} key="preview-area">
            <InfoContainer pane={t("instantBi:PREVIEWS")} onClose={() => handleShelf('previewShelf')} />
            <InstantBIPreview {...chatProps} />
          </div> : null
        }
        {(chatShelf || isOpenMode) ?
          <div style={styles} key="chat-area"><InstantBIChatScreen {...chatProps} /></div>
          : null
        }
      </ResponsiveGridLayout>
    </Layout>
  );
};
export { HIInstantBIModule };

