import { Button, Card, Col, Popconfirm, Row, Switch, Tooltip } from "antd";
import { useTranslation } from "react-i18next";
import {
  CaretRightOutlined,
  CodeOutlined,
  DeleteOutlined,
  EditOutlined,
  PauseOutlined,
  PlayCircleOutlined,
  PlusOutlined,
  ReloadOutlined,
  StopOutlined,
  SyncOutlined,
} from "@ant-design/icons";
import PopconfirmBody from "../../../common/components/Hi-Popconfirm";

/**
 * Action buttons for a system schedule row (rendered in the last table cell).
 */
export const SystemScheduleRowActions = ({
  record,
  loading = false,
  clickedRowId,
  onAction,
  onEdit,
  onEditScript,
}) => {
  const { t } = useTranslation();
  const available = record.availableActions || [];

  return (
    <div className="system-schedule-actions" style={{ display: "flex", flexWrap: "wrap" }}>
      {available.includes("edit") && (
        <Tooltip title={t("common:EDIT")}>
          <Button type="text" icon={<EditOutlined />} onClick={() => onEdit?.(record)} />
        </Tooltip>
      )}
      {available.includes("editScript") && (
        <Tooltip title={t("admin:EDIT_SCRIPT")}>
          <Button type="text" icon={<CodeOutlined />} onClick={() => onEditScript?.(record)} />
        </Tooltip>
      )}
      {available.includes("trigger") && (
        <Tooltip title={t("admin:TRIGGER_NOW")}>
          <Button
            type="text"
            icon={<ReloadOutlined />}
            loading={clickedRowId === record.jobId && loading}
            onClick={() => {
              onAction({ action: "trigger", id: record.jobId }, record);
            }}
          />
        </Tooltip>
      )}
      {available.includes("pause") && (
        <Tooltip title={t("common:PAUSE")}>
          <Button
            type="text"
            icon={<PauseOutlined />}
            onClick={() => onAction({ action: "pause", id: record.jobId }, record)}
          />
        </Tooltip>
      )}
      {available.includes("resume") && (
        <Tooltip title={t("common:RESUME")}>
          <Button
            type="text"
            icon={<CaretRightOutlined className="hi-no-rtl-flip" />}
            onClick={() => onAction({ action: "resume", id: record.jobId }, record)}
          />
        </Tooltip>
      )}
      {available.includes("disable") && (
        <Tooltip title={t("admin:DISABLE")}>
          <Button
            type="text"
            icon={<StopOutlined />}
            onClick={() => onAction({ action: "disable", id: record.jobId }, record)}
          />
        </Tooltip>
      )}
      {available.includes("enable") && (
        <Tooltip title={t("admin:ENABLE")}>
          <Button
            type="text"
            icon={<PlayCircleOutlined />}
            onClick={() => onAction({ action: "enable", id: record.jobId }, record)}
          />
        </Tooltip>
      )}
      {available.includes("delete") && (
        <Popconfirm
          title={
            <PopconfirmBody
              intent="delete"
              description={t("admin:CONFIRM_DELETE_SYSTEM_SCHEDULE")}
            />
          }
          placement="left"
          onConfirm={() => onAction({ action: "delete", id: record.jobId }, record)}
        >
          <Tooltip title={t("common:DELETE")}>
            <Button
              type="text"
              icon={<DeleteOutlined />}
              loading={clickedRowId === record.jobId && loading}
            />
          </Tooltip>
        </Popconfirm>
      )}
    </div>
  );
};

/**
 * Header toolbar shown when System Schedules toggle is on.
 */
export const SystemScheduleActionsCard = ({ onRefresh, onAdd, onEditJson }) => {
  const { t } = useTranslation();
  return (
    <Card hoverable className="actions-card">
      <Row justify="end" align="middle">
        <Col>
          <Tooltip title={t("admin:ADD_SYSTEM_SCHEDULE")}>
            <Button data-testid="system-add" type="text" icon={<PlusOutlined />} onClick={onAdd}>
              {t("common:ADD")}
            </Button>
          </Tooltip>
          <Tooltip title={t("admin:EDIT_CONFIG_IN_JSON")}>
            <Button
              data-testid="system-edit-json"
              type="text"
              icon={<EditOutlined />}
              onClick={onEditJson}
            >
              {t("common:EDIT")}
            </Button>
          </Tooltip>
          <Tooltip title={t("admin:REFRESH_SYSTEM_SCHEDULE_LIST")}>
            <Button data-testid="refresh" type="text" icon={<SyncOutlined />} onClick={onRefresh}>
              {t("common:REFRESH")}
            </Button>
          </Tooltip>
        </Col>
      </Row>
    </Card>
  );
};

/**
 * Super-admin toggle to switch the schedule table to system schedules.
 */
export const SystemScheduleToggle = ({ checked, onChange }) => {
  const { t } = useTranslation();
  return (
    <span className="system-schedule-toggle" data-testid="system-schedule-toggle">
      <Switch checked={checked} onChange={onChange} size="small" />
      <span style={{ marginInlineStart: 8 }}>{t("admin:SYSTEM_SCHEDULES")}</span>
    </span>
  );
};
