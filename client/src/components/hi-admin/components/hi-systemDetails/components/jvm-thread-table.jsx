import { useState, useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useDispatch, useSelector } from "react-redux";
import { Row, Col, Tooltip, Table, Skeleton } from "antd";
import {
  SyncOutlined,
  CheckOutlined,
  CloseOutlined,
  FullscreenOutlined,
  FullscreenExitOutlined,
} from "@ant-design/icons";
import {
  storeJvmThreadData,
  storeSystemDetailsJvmTableExpand,
} from "../../../../../redux/actions/admin.actions";
import requests from "../../../../../base/requests";
import notify from "../../../../hi-notifications/notify";

import { VList } from "virtuallist-antd";
import LoadingBar from "../../../../common/components/hi-loading-bar";
import JvmSkeleton from "../../../../common/custom-icons/CustomSkeletons/systemDetails/JvmSkeleton";

const JvmThreadTable = ({ apiRef, handleAbort }) => {
  const { t } = useTranslation();
  const trueIcon = (
    <Tooltip title={t("common:TRUE")}>
      <CheckOutlined className="jvm-true-icon" />
    </Tooltip>
  );
  const falseIcon = (
    <Tooltip title={t("common:FALSE")}>
      <CloseOutlined className="jvm-false-icon" />
    </Tooltip>
  );
  const JVMThreadcolumns = [
    {
      title: <Tooltip title={t("common:NAME")}>{t("common:NAME")}</Tooltip>,
      className: "table-ellipsis",
      dataIndex: "name",
      render: (cell) => (
        <Tooltip title={cell} placement="topLeft">
          {cell}
        </Tooltip>
      ),
    },
    {
      title: <Tooltip title={t("admin:ALIVE")}>{t("admin:ALIVE")}</Tooltip>,
      dataIndex: "alive",
      render: (text) => (text === true ? trueIcon : falseIcon),
    },
    {
      title: <Tooltip title={t("admin:DAEMON")}>{t("admin:DAEMON")}</Tooltip>,
      dataIndex: "daemon",
      render: (cell) => (cell === true ? trueIcon : falseIcon),
    },
    {
      title: <Tooltip title={t("admin:INTERRUPTED")}>{t("admin:INTERRUPTED")}</Tooltip>,
      dataIndex: "interrupted",
      className: "table-ellipsis",
      render: (cell) => (cell === true ? trueIcon : falseIcon),
    },
    {
      title: <Tooltip title={t("admin:PRIORITY")}>{t("admin:PRIORITY")}</Tooltip>,
      dataIndex: "priority",
      render: (cell) => <Tooltip title={cell}>{cell}</Tooltip>,
    },
    {
      title: <Tooltip title={t("admin:STATE")}>{t("admin:STATE")}</Tooltip>,
      dataIndex: "state",
      render: (cell) => (
        <Tooltip title={cell} placement="topLeft">
          {cell}
        </Tooltip>
      ),
    },
    {
      title: <Tooltip title={t("admin:ID")}>{t("admin:ID")}</Tooltip>,
      dataIndex: "id",
      render: (cell) => <Tooltip title={cell}>{cell}</Tooltip>,
    },
    {
      title: <Tooltip title={t("admin:THREAD_GROUP_NAME")}>{t("admin:THREAD_GROUP_NAME")}</Tooltip>,
      className: "table-ellipsis",
      dataIndex: "threadGroupName",
      render: (cell) => <Tooltip title={cell}>{cell}</Tooltip>,
    },
  ];
  let jvmThreadDataSource = useSelector((store) => store.admin.jvmThreadDetails);
  const expandJvmTable = useSelector((store) => store.admin.jvmTableExpand);

  const dispatch = useDispatch();
  const Notify = notify(dispatch);

  const [loading, setLoading] = useState(!jvmThreadDataSource ? true : false);

  useEffect(() => {
    if (process.env.NODE_ENV === "test") {
      return null;
    } else {
      fetchJvmThreadDeatils();
    }
  }, []);

  const vComponents = useMemo(() => {
    return VList({
      height: 430,
      vid: "jvm-thread-table",
    });
  }, []);

  let jvmTableVirtualProps = {};

  if (jvmThreadDataSource && jvmThreadDataSource.length > 5) {
    jvmTableVirtualProps = {
      scroll: { y: 430 },
      components: VList({
        height: 430,
        vid: "jvm",
      }),
    };
  }
  const uri = "monitor/system/systemInfo";

  const fetchJvmThreadDeatils = (refresh = false) => {
    if (!jvmThreadDataSource || refresh) {
      return requests.admin(dispatch).postJvmThreadDetails(
        { action: "threads" },
        uri,
        (res) => {
          dispatch(storeJvmThreadData(res.threadArray));
          setLoading(false);
          if (refresh) {
            Notify.success({
              type: "Network Call",
              message: t("admin:REFRESHED_JVM_THREAD_SUCCESS"),
            });
          }
        },
        (e) => {
          // Notify.error({ type: "Network Call", ...e });
        }
      );
    }
  };

  const renderSkeleton = () => <Skeleton title={true} paragraph={false} />;

  return (
    <Col xs={23} lg={expandJvmTable ? 24 : 12} className="system-details-table-container">
      <Row className="system-heading-container">
        <Col span={24} className="table-heading-container">
          <Row align="middle" justify="space-between">
            <Col span={12}>
              <Tooltip title={t("admin:JVM_THREAD_DETAILS")} placement="right">
                <span className="hi-system-table-title" data-testid="jvm-thread-details">
                  {t("admin:JVM_THREAD_DETAILS")}
                </span>
              </Tooltip>
            </Col>

            <Col span={2}>
              <Row gutter={[16, 16]} justify="end">
                <Col span={10}>
                  <Tooltip title={t("admin:REFRESH_JVM_THREAD_DETAILS")} placement="left">
                    <SyncOutlined data-testid = "jvm-thread-table-refresh"
                      onClick={() => {
                        apiRef.current = fetchJvmThreadDeatils({ refresh: true });
                        setLoading(true);
                      }}
                    />
                  </Tooltip>
                </Col>

                {expandJvmTable ? (
                  <Tooltip title={t("common:COLLAPSE")}>
                    <Col span={10}>
                      <FullscreenExitOutlined
                        onClick={() => {
                          dispatch(storeSystemDetailsJvmTableExpand(false));
                        }}
                      />
                    </Col>
                  </Tooltip>
                ) : (
                  <Col span={10}>
                    <Tooltip title={t("common:EXPAND")}>
                      <FullscreenOutlined
                        onClick={() => {
                          dispatch(storeSystemDetailsJvmTableExpand(true));
                        }}
                      />
                    </Tooltip>
                  </Col>
                )}
              </Row>
            </Col>
          </Row>
        </Col>
      </Row>
      <Row>
        <Col span={24} className="system-table-data-container" data-testid="jvm-thread-table">
          {(loading) ? <><LoadingBar handleClick={() => handleAbort({ setLoading })} /><JvmSkeleton /></>
            : <Table
            data-testid = "jvm-thread-table-component"
              dataSource={
                jvmThreadDataSource === null && loading
                  ? [...Array(6).map(() => { })] //to generate dummy data so show skelton when data is null
                  : jvmThreadDataSource
              }
              columns={
                loading
                  ? JVMThreadcolumns.map((column) => {
                    return { ...column, render: renderSkeleton };
                  })
                  : JVMThreadcolumns
              }
              pagination={false}
              scroll={{ y: 430 }}
              components={vComponents}
              {...jvmTableVirtualProps}
              rowClassName={(record, index) => {
                let className = index % 2 && "table-row-color";
                return className;
              }}
            />}
        </Col>
      </Row>
    </Col>
  );
};

export default JvmThreadTable;
