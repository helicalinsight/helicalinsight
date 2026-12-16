import React from 'react'
import { useSelector } from 'react-redux';
import { HIDashboardWrapper } from '../../hi-dashboard/components/hi-dashboard-wrapper';

// Report filter columns may be qualified as "schema.table.column"; compare the
// last segment when resolving a missing filter uid.
const getColumnKey = (filter = {}) => {
    const column = filter?.column;
    const value = column && typeof column === "object"
        ? (column.name || column.id || "")
        : (column || "");
    const text = String(value || "").trim();
    return text ? text.split(".").pop().toLowerCase() : "";
};

const DashboardInstantFilter = (props = {}) => {
    const { gridItem = {} } = props || {}
    const variables = useSelector(
        (state) => state.dashboard.present.dashboardVariables
    );
    const reports = useSelector(
        (state) => state.hreport?.present?.reports || []
    );

    if (!gridItem?.reportInfo?.hreportId) return null;

    // The report may not have existed when the dashboard was assembled, which
    // leaves the filter without a uid. Resolve it from the loaded report so the
    // filter still renders instead of showing FILTER_NOT_AVAILABLE.
    let parameter = gridItem.parameter;
    const dashboardFilter = parameter?.dashboardFilter;
    if (dashboardFilter && !dashboardFilter.uid) {
        const report = reports.find(
            (item) => item.id === gridItem.reportInfo.hreportId
        );
        const wantedColumn = String(
            gridItem.reportInfo?.sharedFilter?.column || ""
        ).toLowerCase();
        const wantedName = String(dashboardFilter.columnName || "").toLowerCase();
        const filter = report?.filters?.find((fltr) => {
            const key = getColumnKey(fltr);
            const alias = String(fltr?.alias || fltr?.label || "").toLowerCase();
            return (wantedColumn && key === wantedColumn)
                || (wantedName && (alias === wantedName || key === wantedName));
        });
        if (filter) {
            parameter = {
                ...parameter,
                dashboardFilter: { ...dashboardFilter, uid: filter.uid },
            };
        }
    }

    const reportInfo = {
        ...(gridItem.reportInfo || {}),
        file: {
            ...(gridItem.reportInfo?.file || {}),
            reportId: gridItem?.reportInfo?.hreportId
        },
        // instant.dashboard.filter: minimalist label-only filter rendering.
        mode: "instant.dashboard.filter"
    }

    return (
        <HIDashboardWrapper
            type={gridItem.reportInfo?.extension}
            parameter={parameter}
            id={gridItem.id}
            listeners={gridItem.listeners}
            reportInfo={reportInfo}
            dashboardVariables={variables}
        />
    )
}

export default DashboardInstantFilter;
