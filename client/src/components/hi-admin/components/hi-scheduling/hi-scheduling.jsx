import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSelector, useDispatch } from "react-redux";
import { VList } from "virtuallist-antd";
import {
  Row,
  Col,
  Button,
  Table,
  Popconfirm,
  Tooltip,
  Skeleton,
  Card,
  Popover,
} from "antd";
import requests from "../../../../base/requests";
import { updateScheduledList } from "../../../../redux/actions/admin.actions";
import notify from "../../../hi-notifications/notify";
import moment from "moment";
import "./hi-scheduling.scss";
import { getRtlPlacement } from "../../../../i18n/direction";

import {
  InfoCircleOutlined,
  PauseOutlined,
  DeleteOutlined,
  CaretRightOutlined,
  ForwardOutlined,
  DownOutlined,
  ReloadOutlined,
  SyncOutlined,
} from "@ant-design/icons";
import MoreSchedulingInfo from "./MoreSchedulingInfo";
import LoadingBar from "../../../common/components/hi-loading-bar";
import PopconfirmBody from "../../../common/components/Hi-Popconfirm";
import ScheduleSkeleton from "../../../common/custom-icons/CustomSkeletons/schedule/ScheduleSkeleton";
import {
  SystemScheduleActionsCard,
  SystemScheduleRowActions,
  SystemScheduleToggle,
} from "./SystemScheduleActions";
import { useSystemScheduleEditors } from "./SystemScheduleEditors";
import {
  fetchSystemScheduledList,
  friendlyScheduleName,
  isSystemScheduleRecord,
  runSystemScheduleAction,
  scheduleDescription,
} from "./system-schedule.utils";

let tableVirtualProps = {};

const icons = {
  pause: <PauseOutlined />,
  resume: <ForwardOutlined />,
  start: <CaretRightOutlined className="hi-no-rtl-flip" />,
  shutdown: <DownOutlined />,
  refresh: <SyncOutlined />,
};

const dateFormat = "DD/MM/YYYY hh:mm A";

const HIScheduling = ({ apiRef, handleAbort }) => {
  const { t, i18n } = useTranslation();
  const content = (
    <p className="scheduling-alert">
      {t("admin:DELETE_SCHEDULE_TEMPORARY_ALERT")}
    </p>
  );
  const typeFilters = [
    { text: t("admin:HELICAL_REPORT"), value: "hr" },
    { text: t("admin:DASHBOARD"), value: "efwdd" },
    { text: t("admin:OTHER"), value: "hwf" },
    { text: t("admin:CANNED_REPORT"), value: "hcr" },
    { text: t("admin:REPORT"), value: "efw" },
  ];
  const scheduleTypes = {
    hr: t("admin:HELICAL_REPORT"),
    efwdd: t("admin:DASHBOARD"),
    efw: t("admin:REPORT"),
    hwf: t("admin:OTHER"),
    hcr: t("admin:CANNED_REPORT"),
    system: t("admin:SYSTEM"),
  };
  const schedulingData = useSelector((store) => store.admin.schedulingList);
  const { organization } =
    useSelector((store) => store.app?.applicationSettingsData?.userData?.user) || {};
  const isSuperAdmin = !organization;
  const [visible, setVisible] = useState(false);
  const [moreInfo, setMoreInfo] = useState([]);
  const [loading, setLoading] = useState(schedulingData === null ? true : false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [clickedRowId, setclickedRowId] = useState("");
  const [schedulingList, setSchedulingList] = useState(schedulingData);
  const [showSystemSchedules, setShowSystemSchedules] = useState(false);

  const dispatch = useDispatch();
  const Notify = notify(dispatch);

  const uri = "monitor/scheduling/schedule";

  const {
    editorsUi,
    openAdd,
    openEdit,
    openScriptEditor,
    openJsonEditor,
  } = useSystemScheduleEditors({
    dispatch,
    Notify,
    onSaved: () => fetchSchedulingDetails(true),
  });

  useEffect(() => {
    if (process.env.NODE_ENV === "test") {
      return null;
    }
    fetchSchedulingDetails(true);
  }, [showSystemSchedules]);

  useEffect(() => {
    if (!showSystemSchedules && schedulingData && schedulingData.length > 0) {
      setSchedulingList(schedulingData);
    }
  }, [schedulingData, showSystemSchedules]);

  if (schedulingList !== null) {
    if (schedulingList.length >= 8) {
      tableVirtualProps = {
        scroll: { y: 415 },
        components: VList({
          height: 425,
          vid: "scheduling",
        }),
      };
    }
  } else {
    tableVirtualProps = {};
  }

  const onCloseDrawer = () => {
    setVisible(false);
  };

  const fetchSchedulingDetails = (refresh = false) => {
    if (schedulingList === null || refresh) {
      dispatch(updateScheduledList(null));
      setLoading(true);
      if (showSystemSchedules) {
        fetchSystemScheduledList({
          dispatch,
          apiRef,
          onSuccess: (list) => {
            setSchedulingList(list);
            setLoading(false);
          },
          onError: () => setLoading(false),
        });
        return;
      }
      apiRef.current = requests.admin(dispatch).postSchedulingData(
        { action: "list" },
        uri,
        (res) => {
          dispatch(updateScheduledList(res.scheduledList));
          setSchedulingList(res.scheduledList || []);
          setLoading(false);
        },
        () => setLoading(false)
      );
    }
  };

  const getData = (record, type) => {
    const data = schedulingList.map((eachData) => {
      if (!type && eachData.jobId === record.jobId) {
        return {
          ...eachData,
          triggerState: eachData.triggerState === "PAUSED" ? "NORMAL" : "PAUSED",
          paused: eachData.triggerState !== "PAUSED",
        };
      }
      if (type) {
        return {
          ...eachData,
          triggerState: type,
        };
      }
      return eachData;
    });
    setSchedulingList(data);
  };

  const schedulingActions = (formData) => {
    requests.admin(dispatch).postSchedulingData(formData, uri, () => {}, () => {});
  };

  const handleSystemAction = (formData, record) => {
    if (record?.jobId) {
      setclickedRowId(record.jobId);
    }
    setDeleteLoading(true);
    runSystemScheduleAction({
      dispatch,
      formData,
      onSuccess: (res) => {
        setDeleteLoading(false);
        fetchSchedulingDetails(true);
      },
      onError: () => setDeleteLoading(false),
    });
  };

  const onPauseAll = () => {
    requests.admin(dispatch).postSchedulingData(
      { action: "pauseAll" },
      uri,
      () => getData("", "NORMAL"),
      () => {}
    );
  };

  const onResumeAll = () => {
    requests.admin(dispatch).postSchedulingData(
      { action: "resumeAll" },
      uri,
      () => getData("", "NORMAL"),
      () => {}
    );
  };

  const onClickMoreInfo = (record) => {
    let convertedMoreDetails = [];
    let schedulingValue;
    setVisible(true);

    Object.keys(record).map((key) => {
      const schedulingKey =
        key.charAt(0).toUpperCase() +
        key
          .slice(1)
          .replace(/([A-Z])/g, " $1")
          .trim();
      if (schedulingKey === "Next Fire Time" || schedulingKey === "Start Date") {
        schedulingValue = moment(new Date(record[key])).format("ddd MMM Do YYYY, hh:mm:ss a");
      } else if (schedulingKey === "Last Executed On") {
        if (record[key] === "") {
          schedulingValue = moment(new Date(), dateFormat);
        }
      } else if (schedulingKey === "Report Parameters") {
        schedulingValue = JSON.stringify(record[key]);
      } else {
        schedulingValue = record[key]?.toString?.() ?? String(record[key]);
      }

      convertedMoreDetails = [...convertedMoreDetails, { schedulingKey, schedulingValue }];
      setMoreInfo(convertedMoreDetails);
    });
  };

  const onDeleteSingleTask = (record) => {
    setclickedRowId(record.jobId);
    setDeleteLoading(true);
    requests.admin(dispatch).postSchedulingData(
      { action: "delete", jobId: record.jobId },
      uri,
      () => {
        setDeleteLoading(false);
        fetchSchedulingDetails(true);
      },
      () => setDeleteLoading(false)
    );
  };

  const onExecuteSingleTask = (record) => {
    setclickedRowId(record.jobId);
    requests.admin(dispatch).postSchedulingData(
      { action: "execute", jobId: record.jobId },
      uri,
      () => {
        setDeleteLoading(false);
        fetchSchedulingDetails(true);
      },
      () => {}
    );
  };

  const onPauseSingleTask = (record) => {
    requests.admin(dispatch).postSchedulingData(
      { action: "pause", jobId: record.jobId },
      uri,
      () => {
        setDeleteLoading(false);
        getData(record);
      },
      () => {}
    );
  };

  const onResumeSingleTask = (record) => {
    requests.admin(dispatch).postSchedulingData(
      { action: "resume", jobId: record.jobId },
      uri,
      () => {
        setDeleteLoading(false);
        getData(record);
      },
      () => {}
    );
  };

  const renderUserActions = (record) => {
    if (!record.inMemoryStatus) {
      return (
        <Popconfirm
          title={
            <PopconfirmBody
              intent="delete"
              description={t("admin:CONFIRM_DELETE_SCHEDULE_PERMANENTLY")}
            />
          }
          placement="left"
          onConfirm={() => onDeleteSingleTask(record)}
        >
          <Tooltip title={t("admin:DELETE_PERMANENTLY")} placement="right">
            <Button
              type="text"
              icon={<DeleteOutlined />}
              loading={clickedRowId === record.jobId && deleteLoading}
            />
          </Tooltip>
        </Popconfirm>
      );
    }
    return schedulingList.length >= 1 ? (
      <div style={{ display: "flex", flexWrap: "wrap" }}>
        {record.triggerState === "PAUSED" ? (
          <Tooltip title={t("admin:RESUME_THIS_JOB")} placement={getRtlPlacement("left", i18n.language)}>
            <Button
              type="text"
              icon={<CaretRightOutlined className="hi-no-rtl-flip" />}
              onClick={() => {
                setclickedRowId(record.jobId);
                onResumeSingleTask(record);
              }}
            />
          </Tooltip>
        ) : (
          <Tooltip title={t("admin:PAUSE_THIS_JOB")} placement={getRtlPlacement("left", i18n.language)}>
            <Button
              type="text"
              icon={<PauseOutlined />}
              onClick={() => {
                setclickedRowId(record.jobId);
                onPauseSingleTask(record);
              }}
              className="scheduling-more-info"
            />
          </Tooltip>
        )}

        <Tooltip title={t("admin:EXECUTE_THIS_JOB")}>
          <Button
            type="text"
            icon={<ReloadOutlined />}
            onClick={() => onExecuteSingleTask(record)}
          />
        </Tooltip>

        <Popconfirm
          title={
            <PopconfirmBody width="300px" intent="delete" description={t("admin:DELETE_JOB_TEMPORARY_DESC")} />
          }
          placement="left"
          onConfirm={() => onDeleteSingleTask(record)}
        >
          <Tooltip title={t("admin:DELETE_THIS_JOB")} placement="right">
            <Button
              type="text"
              icon={<DeleteOutlined />}
              loading={clickedRowId === record.jobId && deleteLoading}
            />
          </Tooltip>
        </Popconfirm>
      </div>
    ) : null;
  };

  const schedulingDataColumns = [
    {
      title: t("admin:S_NO"),
      dataIndex: "slno",
      width: 70,
      className: "table-ellipsis",
      sorter: (a, z) => a.slno - z.slno,
    },
    {
      title: t("common:TYPE"),
      dataIndex: "type",
      className: "table-ellipsis",
      width: 150,
      render: (_, record) => {
        return record.type ? <span>{scheduleTypes[record.type] || record.type}</span> : "";
      },
      ...(!showSystemSchedules
        ? {
            filters: typeFilters,
            onFilter: (value, record) => (record.type || "").indexOf(value) === 0,
          }
        : {}),
    },
    {
      title: showSystemSchedules ? t("common:NAME") : t("admin:JOB_ID"),
      dataIndex: "jobId",
      className: "table-ellipsis",
      width: showSystemSchedules ? 240 : 160,
      sorter: (a, z) => {
        if (showSystemSchedules || isSystemScheduleRecord(a) || isSystemScheduleRecord(z)) {
          return friendlyScheduleName(a).localeCompare(friendlyScheduleName(z));
        }
        return String(a.jobId).localeCompare(String(z.jobId));
      },
      render: (jobId, record) => {
        if (!showSystemSchedules && !isSystemScheduleRecord(record)) {
          return jobId;
        }
        const name = friendlyScheduleName(record);
        const description = scheduleDescription(record);
        return (
          <span className="scheduling-job-name" title={jobId}>
            <span className="scheduling-job-name__text">{name}</span>
            {description ? (
              <Tooltip title={description} placement="topLeft">
                <InfoCircleOutlined
                  className="scheduling-job-name__info"
                  aria-label={description}
                  onClick={(event) => event.stopPropagation()}
                />
              </Tooltip>
            ) : null}
          </span>
        );
      },
    },
    ...(!showSystemSchedules
      ? [
          {
            title: t("common:ACTIONS"),
            className: "table-ellipsis",
            render: (_, record) => {
              if (isSystemScheduleRecord(record)) {
                return null;
              }
              if (record.inMemoryStatus === true) {
                return renderUserActions(record);
              }
              return (
                <>
                  <span className="expired"> {t("admin:SCHEDULE_EXPIRED")} </span>
                  {renderUserActions(record)}
                </>
              );
            },
          },
        ]
      : []),
    {
      title: t("admin:DAYS_OF_WEEK"),
      dataIndex: "daysofWeek",
      className: "table-ellipsis",
      render: (text, record) => {
        const days = record.daysofWeek || [];
        const is_days_present = days.length > 0;
        return (
          <Tooltip title={is_days_present ? days : record.frequency} placement="topLeft">
            {is_days_present ? (
              days.map((eachDay) => <span key={eachDay}> {eachDay} </span>)
            ) : (
              <span>{record.frequency}</span>
            )}
          </Tooltip>
        );
      },
    },
    {
      title: t("admin:EMAIL_RECIPIENTS"),
      dataIndex: "emailRecipients",
      className: "table-ellipsis scheduling-email-recipients",
      render: (text) => (
        <Tooltip placement="topLeft" title={text?.join?.("") || ""}>
          <span>{text?.join?.("") || null}</span>
        </Tooltip>
      ),
    },
    {
      title: showSystemSchedules ? t("common:ACTIONS") : t("admin:SCHEDULE_DETAILS"),
      className: "table-ellipsis",
      render: (_, record) => {
        if (showSystemSchedules || isSystemScheduleRecord(record)) {
          if (!record.inMemoryStatus && record.expired) {
            return (
              <>
                <span className="expired"> {t("admin:SCHEDULE_EXPIRED")} </span>
                <SystemScheduleRowActions
                  record={record}
                  loading={deleteLoading}
                  clickedRowId={clickedRowId}
                  onAction={handleSystemAction}
                  onEdit={openEdit}
                  onEditScript={openScriptEditor}
                />
              </>
            );
          }
          return (
            <SystemScheduleRowActions
              record={record}
              loading={deleteLoading}
              clickedRowId={clickedRowId}
              onAction={handleSystemAction}
              onEdit={openEdit}
              onEditScript={openScriptEditor}
            />
          );
        }
        return (
          <Tooltip data-testid="hi-scheduling-more-info" title={t("admin:MORE_INFO")}>
            <Button type="link" onClick={() => onClickMoreInfo(record)}>
              {t("admin:MORE_INFO")}
            </Button>
          </Tooltip>
        );
      },
    },
  ];

  const ActionsCard = () => {
    if (showSystemSchedules) {
      return (
        <SystemScheduleActionsCard
          onRefresh={() => fetchSchedulingDetails(true)}
          onAdd={openAdd}
          onEditJson={openJsonEditor}
        />
      );
    }
    return (
      <Card hoverable className="actions-card">
        <Row justify="center" align="middle">
          <Col span={5}>
            <Button data-testid="pause-all" type="text" icon={icons.pause} onClick={() => onPauseAll()}>
              {t("admin:PAUSE_ALL")}
            </Button>
          </Col>
          <Col span={5}>
            <Button
              data-testid="resume-all"
              type="text"
              icon={icons.resume}
              onClick={() => onResumeAll()}
            >
              {t("admin:RESUME_ALL")}
            </Button>
          </Col>
          <Col span={4}>
            <Button
              data-testid="start"
              type="text"
              icon={icons.start}
              onClick={() => schedulingActions({ action: "start" })}
            >
              {t("common:START")}
            </Button>
          </Col>
          <Col span={5}>
            <Button
              type="text"
              data-testid="shutdown"
              icon={icons.shutdown}
              onClick={() => schedulingActions({ action: "shutdown" })}
            >
              {t("admin:SHUTDOWN")}
            </Button>
          </Col>
          <Col span={4}>
            <Tooltip title={t("admin:CLICK_REFRESH_UPDATED_DATA")}>
              <Button
                data-testid="refresh"
                type="text"
                icon={icons.refresh}
                onClick={() => fetchSchedulingDetails(true)}
              >
                {t("common:REFRESH")}
              </Button>
            </Tooltip>
          </Col>
        </Row>
      </Card>
    );
  };

  const renderSkeleton = () => <Skeleton title={true} paragraph={false} />;

  return (
    <>
      <Row className="hi-admin-scheduling-container">
        <Col span={24} className="scheduling-header-container">
          <Row className="scheduling-header-data-container">
            <Col span={isSuperAdmin ? 8 : 4}>
              <Row align="middle" gutter={12}>
                <Col className="scheduling-title">
                  <span data-testid="hi-scheduling-text">{t("common:SCHEDULE")}</span>
                </Col>
                <Col>
                  <Popover
                    content={content}
                    placement="right"
                    trigger="hover"
                    overlayStyle={{ width: "70vw" }}
                  >
                    <span>
                      <InfoCircleOutlined className="scheduling-alert-icon" />
                    </span>
                  </Popover>
                </Col>
                {isSuperAdmin && (
                  <Col>
                    <SystemScheduleToggle
                      checked={showSystemSchedules}
                      onChange={setShowSystemSchedules}
                    />
                  </Col>
                )}
              </Row>
            </Col>
            <Col lg={isSuperAdmin ? 16 : 14} sm={20}>
              <ActionsCard />
            </Col>
          </Row>
        </Col>
        <Col span={24} className="scheduling-table-container">
          <Card bordered={false} hoverable>
            {loading && !["test"].includes(process.env.NODE_ENV) ? (
              <>
                <LoadingBar handleClick={handleAbort} />
                <ScheduleSkeleton />
              </>
            ) : (
              <Table
                data-testid="scheduling-table"
                dataSource={schedulingList}
                size="small"
                columns={
                  loading
                    ? schedulingDataColumns.map((column) => {
                        return { ...column, render: renderSkeleton };
                      })
                    : schedulingDataColumns
                }
                pagination={false}
                rowKey="jobId"
                bordered
                {...tableVirtualProps}
                rowClassName={(record, index) => {
                  let className = index % 2 && "table-row-color";
                  return className;
                }}
              />
            )}
          </Card>
        </Col>
      </Row>
      <MoreSchedulingInfo visible={visible} moreInfo={moreInfo} onCloseDrawer={onCloseDrawer} />
      {showSystemSchedules ? editorsUi : null}
    </>
  );
};

export { HIScheduling };
