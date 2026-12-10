import React from "react";
import { useTranslation } from "react-i18next";
import { Drawer, Button } from "antd";
import { useSelector, useDispatch } from "react-redux";
import {
  storeFilterItemsToGridItemsData,
  deleteGridItem,
  updateParameterDrawerStatus,
  applyDashboardFilters,
} from "../../../../redux/actions/dashboard-designer.actions";
import { SortableHandle } from "react-sortable-hoc";
import { MenuOutlined, CloseOutlined } from "@ant-design/icons";
import { HIDashboardWrapper } from "../../../hi-dashboard/components/hi-dashboard-wrapper";
import SortableTable from "./hi-sortable-table";
import "./index.scss";
import { updateDashboardVariables } from "../../../../redux/actions";
import DashboardInstantFilter from "../dashboard-instant-filter";
import { getRtlPlacement } from "../../../../i18n/direction";

const DragHandle = SortableHandle(() => (
  <MenuOutlined style={{ cursor: "grab", color: "#999" }} />
));

const HIReportParametersDrawer = () => {
  const { t, i18n } = useTranslation();
  // variables

  const variables = useSelector((state) => state.dashboard.present.dashboardVariables);
  const dispatch = useDispatch();
  const designerSettings = useSelector(
    (state) => state.designer.present.designerSettings
  );
  const parameterDrawerStatus = useSelector(
    (state) => state.designer.present.parameterDrawerStatus
  );
  const filterItemsData = useSelector((state) =>
    state.designer.present.gridItemsData.filter((item) => item.compType === "filter")
  );
  const parameterSettings = designerSettings?.find(
    (item) => item.key === "parameters"
  )?.values;
  const designerMode = useSelector((state) => state.designer.present.designerMode);
  const previewMode = useSelector((state) => state.designer.present.previewMode);
  const isOpenMode = ["open"].includes(designerMode);
  const columns = [
    ...(!isOpenMode && !previewMode
      ? [
        {
          title: t("common:SORT"),
          dataIndex: "sort",
          width: 10,
          className: "drag-visible",
          render: () => <DragHandle />,
        },
      ]
      : []),
    {
      title: t("common:FILTER"),
      dataIndex: "index",
      width: 80,
      className: "drag-visible",
      render: (_, record) => {
        const instantFilter = record.reportInfo?.filterType === "instant" || record?.reportInfo?.kind === "instant";
        return (
          <div >
            {!instantFilter ?
              <HIDashboardWrapper
                type={record.reportInfo?.extension}
                parameter={record.parameter}
                id={record.id}
                listeners={record.listeners}
                reportInfo={record.reportInfo}
                dashboardVariables={variables}
              />
              :
              <DashboardInstantFilter
                gridItem={record}
                parameter={record.parameter}
                id={record.id}
                listeners={record.listeners}
                reportInfo={record.reportInfo}
                dashboardVariables={variables}
              />
            }
          </div>
        )
      },

    },
    ...(!isOpenMode && !previewMode
      ? [
        {
          title: t("common:CLOSE"),
          dataIndex: "close",
          width: 10,
          className: "drag-visible",
          render: (_, record) => (
            <CloseOutlined
              onClick={() => {
                dispatch(deleteGridItem(record.id));
              }}
            />
          ),
        },
      ]
      : []),
  ];

  // functions

  const updateData = (data) => {
    dispatch(storeFilterItemsToGridItemsData(data));
  };

  // rendering

  return (
    <Drawer
      title={<span className="hi-drawer-title">{t("dashboard:FILTERS")}</span>}
      placement={getRtlPlacement(parameterSettings?.orientation || "right", i18n.language)}
      width={"24%"}
      mask={false}
      zIndex={999}
      getContainer={false}
      // closable={false}
      className="hi-parameter-drawer"
      onClose={() => {
        dispatch(updateParameterDrawerStatus(false));
      }}
      style={{ position: "absolute" }}
      visible={
        parameterDrawerStatus && (isOpenMode ? true : parameterSettings?.enable)
      }
      extra={
        <>
          {parameterSettings?.enableApplyButton && (
            <Button
              size="small"
              type="primary"
              onClick={() => {
                dispatch(applyDashboardFilters(new Date().getTime().toString()));
                if (parameterSettings?.closeOnApply) {
                  dispatch(updateParameterDrawerStatus(false));
                }
              }}
            >
              {t("common:APPLY")}
            </Button>
          )}
          <Button
            size="small"
            style={{ marginInlineStart: 8 }}
            onClick={() => {
              // Reset logic
              dispatch((dispatch, getState) => {
                const baseStateReports = getState().hreport.present.baseStateReports;

                for (let baseReport of baseStateReports) {
                  if (baseReport.mode !== "filter") continue;
                  dispatch(updateDashboardVariables({ key: baseReport.dashboardFilter.columnName, value: baseReport.filters.find(filter => filter.uid === baseReport.dashboardFilter.uid)?.values }))
                }

              }); // Reset the filters
              dispatch(applyDashboardFilters(new Date().getTime().toString()));
            }}
          >
            {t("common:RESET")}
          </Button>
        </>
      }
    >
      <SortableTable
        dataSource={filterItemsData}
        columns={columns}
        onSortEnd={(data) => {
          updateData(data);
        }}
      />
    </Drawer>
  );
};
export { HIReportParametersDrawer };

/* <div>
        {filterItemsData.map((item) => (
          <HIDashboardWrapper
            type={item.reportInfo?.extension}
            parameter={item.parameter}
            id={item.id}
            listeners={item.listeners}
            reportInfo={item.reportInfo}
            dashboardVariables={variables}
          />
        ))}
      </div> */
