import React, { useEffect, useState } from "react";
import { Button, Input, Modal, Typography } from "antd";
import { useTranslation } from "react-i18next";
import i18n from "../../../i18n";
import { namesByItemIdFromDrafts } from "../utils/save-instant-dashboard";

export const InstantChartSaveConfirmBody = ({ location, drafts, namesRef }) => {
  const { t } = useTranslation();
  const [showNames, setShowNames] = useState(false);
  const [rows, setRows] = useState(drafts || []);

  useEffect(() => {
    if (namesRef) {
      namesRef.current = rows;
    }
  }, [namesRef, rows]);

  const updateName = (id, name) => {
    setRows((current) => {
      const next = current.map((row) => (row.id === id ? { ...row, name } : row));
      if (namesRef) {
        namesRef.current = next;
      }
      return next;
    });
  };

  return (
    <div style={{ padding: "8px 6px 0" }}>
      <Typography.Paragraph style={{ marginBottom: 8 }}>
        {t("instantBi:REPORTS_SAVING_IN_LOCATION", { count: (drafts || []).length })}
      </Typography.Paragraph>
      {location ? (
        <Typography.Text type="secondary" style={{ display: "block", marginBottom: 8 }}>
          {location}
        </Typography.Text>
      ) : null}
      <Button type="link" style={{ paddingInlineStart: 0 }} onClick={() => setShowNames((value) => !value)}>
        {showNames ? t("instantBi:HIDE_NAMES") : t("instantBi:SHOW_NAMES")}
      </Button>
      {showNames ? (
        <div style={{ maxHeight: 240, overflowY: "auto", marginTop: 4 }}>
          {rows.map((row, index) => (
            <Input
              key={row.id}
              value={row.name}
              style={{ marginBottom: 8 }}
              placeholder={t("instantBi:REPORT_PLACEHOLDER", { index: index + 1 })}
              onChange={(event) => updateName(row.id, event.target.value)}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
};

export const confirmInstantInlineChartSaves = ({ location, drafts = [] }) =>
  new Promise((resolve) => {
    if (!drafts.length) {
      resolve({ ok: true, namesByItemId: {} });
      return;
    }
    const namesRef = { current: drafts };
    Modal.confirm({
      title: i18n.t("instantBi:REPORTS_SAVING_IN_LOCATION_TITLE", { count: drafts.length }),
      icon: <></>,
      closable: true,
      width: 520,
      okText: i18n.t("common:SAVE"),
      cancelText: i18n.t("common:CANCEL"),
      bodyStyle: { padding: "14px 10px" },
      content: (
        <InstantChartSaveConfirmBody
          location={location}
          drafts={drafts}
          namesRef={namesRef}
        />
      ),
      onOk: () => {
        resolve({
          ok: true,
          namesByItemId: namesByItemIdFromDrafts(namesRef.current),
        });
      },
      onCancel: () => {
        resolve({ ok: false, namesByItemId: {} });
      },
    });
  });
