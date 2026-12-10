import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import HcrFilters from "../../../components/hi-canned-reports/hcrFilters/hcrFilters";
import { handleHcrFilterChange } from "../../../components/hi-canned-reports/hcrHelperMethods";

jest.mock("react-redux", () => ({
    useSelector: (selector) =>
        selector({
            cannedReports: {
                present: {
                    hcrTabData: {
                        panes: [{ key: "pane-1", uuid: "report-1" }],
                        activeKey: "pane-1",
                    },
                },
            },
        }),
    useDispatch: () => jest.fn(),
}));

jest.mock(
    "../../../components/hi-reports/hi-editing-area/components/filters/filter",
    () => (props) => (
        <button
            type="button"
            data-testid="hcr-filter"
            data-trigger-on-change={String(props.triggerOnChangeOnMount)}
            onClick={() =>
                props.onChange({
                    value: ["2024-01-01"],
                    filter: props.filter,
                    ...(props.filter.sendRelativeChange
                        ? { relativeChange: true }
                        : {}),
                })
            }
        >
            {props.filter.label}
        </button>
    )
);

jest.mock("../../../components/hi-canned-reports/hcrHelperMethods", () => ({
    handleHcrFilterChange: jest.fn(),
    getFilterValueForHCR: jest.fn(),
    updateHCRFilterValuesList: jest.fn(),
}));

const makeFilter = (overrides = {}) => ({
    uid: "filter-1",
    label: "Start Date",
    show: true,
    sendRelativeChange: false,
    ...overrides,
});

describe("HcrFilters change handling", () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    test("disables mount-time changes and forwards relativeChange", () => {
        const filter = makeFilter({ sendRelativeChange: true });
        const setFilters = jest.fn();

        render(
            <HcrFilters
                filters={[filter]}
                setFilters={setFilters}
                reportMode="view"
            />
        );

        const filterButton = screen.getByTestId("hcr-filter");
        expect(filterButton).toHaveAttribute(
            "data-trigger-on-change",
            "false"
        );

        fireEvent.click(filterButton);

        expect(handleHcrFilterChange).toHaveBeenCalledWith({
            value: ["2024-01-01"],
            filter,
            setFilters,
            relativeChange: true,
        });
    });

    test("defaults relativeChange to false for manual changes", () => {
        const filter = makeFilter();
        const setFilters = jest.fn();

        render(
            <HcrFilters
                filters={[filter]}
                setFilters={setFilters}
                reportMode="view"
            />
        );

        fireEvent.click(screen.getByTestId("hcr-filter"));

        expect(handleHcrFilterChange).toHaveBeenCalledWith({
            value: ["2024-01-01"],
            filter,
            setFilters,
            relativeChange: false,
        });
    });
});
