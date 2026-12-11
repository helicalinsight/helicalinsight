import React, { useEffect } from "react";
import { Card, Col, Row, Tooltip } from "antd";
import { SyncOutlined } from "@ant-design/icons";
import { useDispatch, useSelector } from "react-redux";
import { Column } from "@ant-design/plots";
import { useTranslation } from "react-i18next";
import "../index.scss";
import requests from "../../../../../base/requests";
import { uriConfig } from "../../../../../base/requests/admin.request";
import {
  storeDataSourceCount,
  storeReportStats,
  updateIsFetched,
} from "../../../../../redux/actions/admin.actions";
import LoadingBar from "../../../../common/components/hi-loading-bar";
import CustomSkeletonCard from "../../../../common/custom-icons/CustomSkeletons/CustomSkeletoncard";
import { getColumnConfig } from "../utils/overview-chart-utils";

const HISystemOverviewChart = ({ handleAbort, apiRef }) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const diskData = useSelector((state) => state.admin?.diskData);
  const jvmData = useSelector((state) => state.admin?.jvmData);
  const cacheSize = useSelector((state) => state.admin?.cacheSize);
  const cachedReports = useSelector((state) => state.admin?.cachedReports);
  const cachedDataSources = useSelector((state) => state.admin?.cachedDataSources);
  const reportStats = useSelector((state) => state.admin?.reportStats);
  const dataSourceCount = useSelector((state) => state.admin?.dataSourceCount);
  const isFetchedReportStats = useSelector(
    (state) => state.admin?.isFetched?.reportStats
  );
  const isFetchedDataSourceCount = useSelector(
    (state) => state.admin?.isFetched?.dataSourceCount
  );

  const isFetchedDisk = useSelector((state) => state.admin?.isFetched?.diskData);
  const isFetchedJvm = useSelector((state) => state.admin?.isFetched?.jvmData);
  const isFetchedCache = useSelector((state) => state.admin?.isFetched?.cacheSize);
  const isFetchedReports = useSelector((state) => state.admin?.isFetched?.cachedReports);
  const isFetchedCachedDs = useSelector(
    (state) => state.admin?.isFetched?.cachedDataSources
  );

  const isSystemDataReady =
    isFetchedDisk &&
    isFetchedJvm &&
    isFetchedCache &&
    isFetchedReports &&
    isFetchedCachedDs;

  useEffect(() => {
    if (!isFetchedReportStats) fetchReportStats();
    if (!isFetchedDataSourceCount) fetchDataSourceCount();
  }, []);

  const fetchReportStats = (refresh = false) => {
    if (!isFetchedReportStats || refresh) {
      return requests.admin(dispatch).postAdminRequest(
        {},
        uriConfig.monitorSystemReportStats,
        (res) => {
          dispatch(storeReportStats(res));
          dispatch(updateIsFetched({ type: "reportStats", value: true }));
        },
        () => {
          dispatch(updateIsFetched({ type: "reportStats", value: true }));
        }
      );
    }
  };

  const fetchDataSourceCount = (refresh = false) => {
    if (!isFetchedDataSourceCount || refresh) {
      return requests.admin(dispatch).postAdminRequest(
        {},
        uriConfig.monitorSystemdatasourceCount,
        (res) => {
          dispatch(storeDataSourceCount(res));
          dispatch(updateIsFetched({ type: "dataSourceCount", value: true }));
        },
        () => {
          dispatch(updateIsFetched({ type: "dataSourceCount", value: true }));
        }
      );
    }
  };

  const refreshDashboard = () => {
    dispatch(updateIsFetched({ type: "reportStats", value: false }));
    dispatch(updateIsFetched({ type: "dataSourceCount", value: false }));
    apiRef.current = Promise.all([
      fetchReportStats({ refresh: true }),
      fetchDataSourceCount({ refresh: true }),
    ]);
  };

  if (!isSystemDataReady) {
    return (
      <>
        <LoadingBar handleClick={handleAbort} />
        <CustomSkeletonCard />
      </>
    );
  }

  const chartData = [
    {
      category: t("admin:DISK_USED_GB"),
      value: parseInt(diskData.usedSpace / 1024) || 0,
      displayValue: `${parseInt(diskData.usedSpace / 1024) || 0} GB`,
    },
    {
      category: t("admin:JVM_USED_MB"),
      value: parseInt(jvmData.usedMemory) || 0,
      displayValue: `${jvmData.usedMemory || 0} ${jvmData.unit || "MB"}`,
    },
    {
      category: t("admin:CACHE_ITEMS"),
      value: parseInt(cacheSize?.size) || 0,
      displayValue: `${cacheSize?.size || 0}`,
    },
    {
      category: t("admin:CACHED_REPORTS"),
      value: cachedReports?.length || 0,
      displayValue: `${cachedReports?.length || 0}`,
    },
    {
      category: t("admin:CACHED_DATA_SOURCES"),
      value: cachedDataSources?.dataSources?.length || 0,
      displayValue: `${cachedDataSources?.dataSources?.length || 0}`,
    },
    {
      category: t("admin:TOTAL_REPORTS"),
      value: parseInt(reportStats?.reportsCount) || 0,
      displayValue: `${reportStats?.reportsCount || 0}`,
    },
    {
      category: t("admin:DATA_SOURCES"),
      value: parseInt(dataSourceCount?.dataSourceCount) || 0,
      displayValue: `${dataSourceCount?.dataSourceCount || 0}`,
    },
  ];

  return (
    <Card
      size="small"
      className="hi-overview hi-overview-dashboard-chart"
      title={<div data-testid="hi-system-overview-chart-title">{t("admin:SYSTEM_OVERVIEW")}</div>}
      extra={
        <Tooltip title={t("admin:REFRESH_DASHBOARD_METRICS")} placement="left">
          <SyncOutlined
            data-testid="hi-system-overview-chart-refresh"
            onClick={refreshDashboard}
          />
        </Tooltip>
      }
    >
      <Row>
        <Col span={24}>
          <Column {...getColumnConfig({ data: chartData, height: 240 })} />
        </Col>
      </Row>
    </Card>
  );
};

export { HISystemOverviewChart };
