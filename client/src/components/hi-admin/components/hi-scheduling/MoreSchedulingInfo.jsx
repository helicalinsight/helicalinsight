import { Drawer, Table } from "antd";
import "codemirror/mode/xml/xml";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { getRtlPlacement } from "../../../../i18n/direction";

const RenderEmailBody = ({ value }) => {
  useEffect(() => {
    document.getElementById(`html-body`).innerHTML = value ? value : "";
  }, [value]);

  return <div id={`html-body`} />;
};

const RenderReportParameters = ({ value }) => {
  const { t } = useTranslation();
  const parametersColumn = [
    {
      title: t("common:KEY"),
      id: "paramKey",
      dataIndex: "paramKey",
      width: "50%",
    },
    {
      title: t("common:VALUE"),
      id: "paramValue",
      dataIndex: "paramValue",
    },
  ];
  let parsedData = null;
  const [paramData, setParamData] = useState([]);

  useEffect(() => {
    if (value) {
      parsedData = JSON.parse(value);
      if (parsedData.hasOwnProperty("adhocFormData")) {
        delete parsedData.adhocFormData;
      }
    }

    if (parsedData) {
      const dataLength = Object.entries(parsedData).length;
      let updatedData = [];
      if (dataLength) {
        Object.entries(parsedData).map(([key, value]) => {
          updatedData = [
            ...updatedData,
            {
              paramKey: key,
              paramValue: Array.isArray(value) ? value.join(", ") : value,
            },
          ];
        });
      }
      setParamData(updatedData);
    }
  }, [value]);

  if (!value) return null; // If there is no value

  return paramData.length ? (
    <Table
      columns={parametersColumn}
      dataSource={paramData}
      pagination={false}
    />
  ) : null;
};

const MoreSchedulingInfo = ({ visible, moreInfo, onCloseDrawer }) => {
  const { t } = useTranslation();
  const moreInfoColumns = [
    {
      title: t("common:KEY"),
      id: "schedulingKey",
      dataIndex: "schedulingKey",
    },
    {
      title: t("common:VALUE"),
      id: "schedulingValue",
      dataIndex: "schedulingValue",
      className: "scheduling-more-info-table-cell",
      render: (text, record) => {
        const { schedulingKey, schedulingValue } = record;
        if (schedulingKey === "Email Body") {
          return <RenderEmailBody value={schedulingValue} />;
        }
        if (schedulingKey === "Report Parameters") {
          return <RenderReportParameters value={schedulingValue} />;
        }
        return <span>{schedulingValue.toString()}</span>;
      },
    },
  ];
  return (
    <Drawer
      title={t("admin:SCHEDULE_DETAILS")}
      placement={getRtlPlacement("right")}
      size="large"
      onClose={onCloseDrawer}
      visible={visible}
      className="more-info-drawer"
    >
      <Table
        columns={moreInfoColumns}
        dataSource={moreInfo}
        bordered
        size="small"
        pagination={false}
        rowClassName={({ index }) => {
          let className = index % 2 && "table-row-color";
          return className;
        }}
      />
    </Drawer>
  );
};

export default MoreSchedulingInfo;
