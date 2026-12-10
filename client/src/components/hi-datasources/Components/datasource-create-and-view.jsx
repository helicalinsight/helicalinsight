import DataSourceCreateAndEdit from "./datasource-create-and-edit";
import DataSourceView from "./datasource-view";
import DataSourceConnection from "./datasource-connection.jsx";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { setIsEditClicked } from "../../../redux/actions/datasource.actions";
import { YoutubeOutlined } from "@ant-design/icons";
import { useDispatch, useSelector } from "react-redux";
import {
  Space,
  Row,
  Col,
  Divider,
  Timeline,
  Tabs,
  Typography,
  Skeleton,
} from "antd";
import DatasourceViewSkeleton from "../../common/custom-icons/CustomSkeletons/DatasourceViewSkeleton";

const { TabPane } = Tabs;
const { Text } = Typography;

const CreateAndView = () => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const isEditClicked = useSelector((store) => store.datasource.isEditClicked);
  const viewData = useSelector((store) => store.datasource.viewData);
  const [activeKey, setActiveKey] = useState(
    isEditClicked ? "2" : viewData && viewData.length > 0 ? "3" : "1"
  );
  const clickedActiveDatabaseData = useSelector(
    (store) => store.datasource.clickedActiveDatabaseData
  );
  const isConnectionSuccess = useSelector(
    (store) => store.datasource.isDatasourceConnectionSuccess
  );
  const [reRenderKey, setReRenderKey] = useState(Date.now());

  function onChangeTab(key) {
    setActiveKey(key);
    if (
      clickedActiveDatabaseData.name !== "Groovy Managed Jdbc DataSource" &&
      clickedActiveDatabaseData.name !== "Groovy Plain Jdbc DataSource"
    ) {
      setReRenderKey(Date.now());
    }
    if (key !== "3") {
      dispatch(setIsEditClicked(false));
    }
  }

  return (
    <>
      {isConnectionSuccess ? (
        <DataSourceConnection />
      ) : viewData ? (
        <Tabs
          defaultActiveKey={
            isEditClicked ? "2" : viewData.length > 0 ? "3" : "1"
          }
          onChange={onChangeTab}
        >
          <TabPane tab={t("common:CREATE")} key="1">
            <DataSourceCreateAndEdit editable={false} activeKey={activeKey} key={reRenderKey} />
          </TabPane>
          {isEditClicked ? (
            <TabPane tab={t("common:EDIT")} key="2">
              <DataSourceCreateAndEdit editable={true} activeKey={activeKey} key={reRenderKey} />
            </TabPane>
          ) : (
            <TabPane tab={t("common:VIEW")} key="3">
              <DataSourceView key={reRenderKey} />
            </TabPane>
          )}
        </Tabs>
      ) : (
        <DatasourceViewSkeleton />
      )}

      <Divider />
      <Row gutter={[16, 16]}>
        <Col span={24}>{t("datasource:DRIVER_DETAILS")}</Col>
        <Col span={24}>
          <ul>
            <li>
              {t("datasource:DATASOURCE_NAME")} :
              <Text code>{clickedActiveDatabaseData.name}</Text>{" "}
            </li>
            <li>
              {t("datasource:DATASOURCE_CATEGORY")} :
              <Text code>{clickedActiveDatabaseData.categoryName}</Text>
            </li>
          </ul>
        </Col>
        <Col span={24}>
          <Space>
            <a
              href="https://www.helicalinsight.com/adhoc-datasource/"
              target="_blanck"
            >
              <YoutubeOutlined />
              {t("datasource:TUTORIALS")}
            </a>
          </Space>
        </Col>
        <Col span={24}>
          <p>{t("datasource:CREATE_DATASOURCE_GUIDE_TITLE")}</p>
          <Timeline>
            <Timeline.Item>
              {t("datasource:GUIDE_STEP_1")}
            </Timeline.Item>
            <Timeline.Item>
              {t("datasource:GUIDE_STEP_2")}
            </Timeline.Item>
            <Timeline.Item>
              {t("datasource:GUIDE_STEP_3")}
            </Timeline.Item>
            <Timeline.Item>
              {t("datasource:GUIDE_STEP_4")}
            </Timeline.Item>
          </Timeline>
          <p>
            {t("datasource:GUIDE_SHARE_NOTE")}
          </p>
        </Col>
      </Row>
    </>
  );
};

export default CreateAndView;
