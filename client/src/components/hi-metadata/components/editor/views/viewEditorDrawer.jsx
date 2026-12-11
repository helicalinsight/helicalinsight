import React, { useEffect, useMemo, useState } from "react";
import { useTranslation, Trans } from "react-i18next";
import { Col, Drawer, Row, Space, Table, Tooltip } from "antd";
import { EyeOutlined } from "@ant-design/icons";
import { useSelector } from "react-redux";
import { isEqual } from "lodash";
import { getRtlPlacement } from "../../../../../i18n/direction";
import PreviewColumnSettings from "../../../../common/components/preview-column-settings";
const ViewEditorDrawer = () => {
  const { t, i18n } = useTranslation();
  const [visible, setVisible] = useState(false);
  const activeView = useSelector((state) => state.metadata.present.activeView);
  const editViewsTempData = useSelector(
    (state) => state.metadata.present.editViewsTempData,
    isEqual
  );
  const labels = editViewsTempData[activeView].labels;
  const data = editViewsTempData[activeView].data;
  const columnNames = useMemo(
    () => labels?.map((label) => label.name) || [],
    [labels]
  );
  const [selectedColumnNames, setSelectedColumnNames] = useState(columnNames);
  const [horizontalScroll, setHorizontalScroll] = useState(false);
  const viewName = useSelector((state) => state.metadata.present.viewName);
  // const isExecuted =
  //   editViewsTempData[activeView].isExecuted && data && data.length > 0;
  const isExecuted =
    editViewsTempData[activeView].isExecuted;

  useEffect(() => {
    setSelectedColumnNames(columnNames);
  }, [activeView, columnNames]);

  const showLargeDrawer = () => {
    setVisible(true);
  };
  const onClose = () => {
    setVisible(false);
  };

  const columns = labels
    ?.filter((label) => selectedColumnNames.includes(label.name))
    .map((label) => ({
      title: <Tooltip title={label.name}> {label.name} </Tooltip>,
      dataIndex: label.name,
      key: label.name,
      render: (value) => {
        const content =
          typeof value === "object" && value !== null
            ? JSON.stringify(value)
            : value;
        return (
          <Tooltip placement="top" title={content}>
            <span>{content}</span>
          </Tooltip>
        );
      },
    }));

  return (
    <>
      <Space style={{ marginInlineStart: "auto" }} data-testid="view-editor-drawer">
        <Tooltip
          title={
            isExecuted
              ? t("metadata:PREVIEW_THE_DATA")
              : t("metadata:EXECUTE_QUERY_TO_PREVIEW")
          }
          style={{ marginBottom: "0px" }}
          placement={getRtlPlacement("left", i18n.language)}
        >
          <EyeOutlined
            style={{
              fontSize: "15px",
              marginInlineStart: "4px",
              marginInlineEnd: "4px",
              cursor: isExecuted ? "pointer" : "not-allowed",
            }}
            onClick={() => {
              if (isExecuted) 
                showLargeDrawer();
            }}
          />
        </Tooltip>
      </Space>
      <Drawer
        title={
          <p style={{ margin: "0px" }}>
            <Trans i18nKey="metadata:PREVIEWING_DATA_OF" values={{ viewName }} components={{ strong: <strong /> }} />
          </p>
        }
        placement={getRtlPlacement("right", i18n.language)}
        width={"100%"}
        onClose={onClose}
        visible={visible}
        extra={
          <PreviewColumnSettings
            columnNames={columnNames}
            selectedColumnNames={selectedColumnNames}
            horizontalScroll={horizontalScroll}
            onApply={(columns, scroll) => {
              setSelectedColumnNames(columns);
              setHorizontalScroll(scroll);
            }}
          />
        }
      >
        <Row gutter={[16, 16]}>
          <Col span={24}>
            <Table
              size="small"
              className={`fb-table metadata-view-preview-table ${horizontalScroll ? "metadata-view-preview-scroll" : "metadata-view-preview-wrap"}`}
              showSorterTooltip={false}
              scroll={horizontalScroll ? { x: "max-content" } : undefined}
              rowKey="id"
              tableLayout={horizontalScroll ? "auto" : "fixed"}
              columns={columns}
              dataSource={data}
            />
          </Col>
        </Row>
      </Drawer>
    </>
  );
};
export default ViewEditorDrawer;
