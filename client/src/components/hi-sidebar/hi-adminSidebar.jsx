import React from "react";
import { useTranslation } from "react-i18next";

import { BulbOutlined, DownOutlined } from "@ant-design/icons";
import { Collapse, List, Typography } from "antd";
import "./index.scss";
import { themeColor } from "../../theme/themeStyle";
const { Panel } = Collapse;

const gettingStartedData = [
  {
    nameKey: "sidebar:HELICAL_INSIGHT",
    url: "https://www.helicalinsight.com/getting-started-hi/",
  },
  {
    nameKey: "sidebar:USER_ROLE_MANAGEMENT",
    url: "https://www.helicalinsight.com/user-role-management/",
  },
  {
    nameKey: "sidebar:ADHOC_DESIGNER",
    url: "https://www.helicalinsight.com/getting-start-with-adhoc-designer/",
  },
  {
    nameKey: "sidebar:DASHBOARD_DESIGNER",
    url: "https://www.helicalinsight.com/dashboard-designer-overview/",
  },
  {
    nameKey: "sidebar:USER_REPOSITORY",
    url: "https://www.helicalinsight.com/repository-ui-introduction/",
  },
];
const connectingToData = [
  {
    nameKey: "sidebar:CREATE_EDIT_SHARE_DATASOURCE",
    url: "https://www.helicalinsight.com/adhoc-datasource/",
  },
];
const metaData = [
  {
    nameKey: "sidebar:CREATE_EDIT_METADATA",
    url: "https://helicalinsight.com/create-and-edit-metadata/",
  },
  { nameKey: "sidebar:VIEWS", url: "https://www.helicalinsight.com/usage-of-views/" },
  {
    nameKey: "sidebar:DATA_SECURITY",
    url: "https://www.helicalinsight.com/data-security/",
  },
];
const creatingReports = [
  {
    nameKey: "sidebar:REPORT",
    url: "https://www.helicalinsight.com/adhoc-interface-overview/",
  },
  {
    nameKey: "sidebar:CREATE_REPORTS",
    url: "https://www.helicalinsight.com/adhoc-reports/",
  },
  {
    nameKey: "sidebar:APPLYING_FILTERS",
    url: "https://www.helicalinsight.com/filters-usage/",
  },
  {
    nameKey: "sidebar:CUSTOM_COLUMN",
    url: "https://www.helicalinsight.com/custom-column/",
  },
  {
    nameKey: "sidebar:EXPORTING_REPORTS",
    url: "https://www.helicalinsight.com/exporting-report/",
  },
];

const HIAdminSidebarContent = () => {
  const { t } = useTranslation();
  const handleDashboardClick = () => {
    window.open("https://www.helicalinsight.com/dashboard-designer-overview/", "_blank");
  };

  const handleLearnMoreClick = () => {
    window.open("https://www.helicalinsight.com/learn/", "_blank");
  };

  return (
    <div className="hi-sidebar-content">
      <Collapse
        expandIcon={({ isActive }) => (
          <DownOutlined rotate={isActive ? 180 : 0} />
        )}
        expandIconPosition="right"
        className="hi-custom-collapse"       
        ghost
        defaultActiveKey={['1']}
      >
        <Panel data-testid = "hi-admin-sidebar" className="hi-custom-panel" header={t("sidebar:DISCOVER")} key="1">
          <Collapse
            className="hi-custom-collapse"
            expandIcon={() => <BulbOutlined />}            
            ghost
          >
            <p className="hi-tiny-text">{t("sidebar:TRAINING")}</p>
            <Panel className="hi-medium-text" header={t("sidebar:GETTING_STARTED")} key="1">
              <List
                size="small"
                className="hi-custom-list"
                dataSource={gettingStartedData}
                renderItem={(item) => (
                  <List.Item>
                    <a href={item.url} target="_blank" rel="noreferrer">
                      <Typography.Text>&bull; {t(item.nameKey)}</Typography.Text>
                    </a>
                  </List.Item>
                )}
              />
            </Panel>
            <Panel
              className="hi-medium-text"
              header={t("sidebar:CONNECTING_TO_DATA")}
              key="2"
            >
              <List
                className="hi-custom-list"
                dataSource={connectingToData}
                renderItem={(item) => (
                  <List.Item>
                    <a href={item.url} target="_blank" rel="noreferrer">
                      <Typography.Text>&bull; {t(item.nameKey)}</Typography.Text>
                    </a>
                  </List.Item>
                )}
              />
            </Panel>
            <Panel
              className="hi-medium-text"
              header={t("sidebar:CREATING_METADATA")}
              key="3"
            >
              <List
                className="hi-custom-list"
                dataSource={metaData}
                renderItem={(item) => (
                  <List.Item>
                    <a href={item.url} target="_blank" rel="noreferrer">
                      <Typography.Text>&bull; {t(item.nameKey)}</Typography.Text>
                    </a>
                  </List.Item>
                )}
              />
            </Panel>
            <Panel className="hi-medium-text" header={t("sidebar:CREATING_REPORTS")} key="4">
              <List
                className="hi-custom-list"
                dataSource={creatingReports}
                renderItem={(item) => (
                  <a href={item.url} target="_blank" rel="noreferrer">
                    <List.Item>
                      <Typography.Text>&bull; {t(item.nameKey)}</Typography.Text>
                    </List.Item>
                  </a>
                )}
              />
            </Panel>
            <div style ={{marginTop:"4px" ,display:"flex",flexDirection:"column",gap:"8px"}}>
            <div className="hi-medium-text hi-custom-list">
              <a href={"https://www.helicalinsight.com/dashboard-designer-overview/"} target="_blank" rel="noreferrer">
                <BulbOutlined style={{ color: themeColor("fg", "#222425"), fontSize: "12px", marginInlineStart: "5px", marginInlineEnd: "12px"}} />
                <Typography.Text>{t("sidebar:CREATING_DASHBOARD")}</Typography.Text>
              </a>
            </div>
            <div className="hi-medium-text hi-custom-list">
              <a href={"https://www.helicalinsight.com/learn/"} target="_blank" rel="noreferrer">
                <BulbOutlined style={{ color: themeColor("fg", "#222425"), fontSize: "12px", marginInlineStart: "5px", marginInlineEnd: "13px"}} />
                <Typography.Text>{t("sidebar:LEARN_MORE")}</Typography.Text>
              </a>
            </div>
            </div>
          </Collapse>
        </Panel>
        {/* <Panel className="hi-custom-panel" header="Statistics" key="2" />
        <Panel className="hi-custom-panel" header="What's New" key="3" /> */}
      </Collapse>
    </div>
  );
};

export { HIAdminSidebarContent };
