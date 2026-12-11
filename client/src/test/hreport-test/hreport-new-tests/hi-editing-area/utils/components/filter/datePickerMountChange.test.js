import React from "react";
import { render, waitFor } from "@testing-library/react";
import moment from "moment";
import { HiDatePicker } from "../../../../../../../components/hi-reports/hi-editing-area/components/filters/hi-datepicker";
import DatePicker from "../../../../../../../components/hi-reports/hi-editing-area/components/filters/date-picker";

jest.mock("../../../../../../../utils/filter-utils", () => ({
  getCurrentDate: () => require("moment")("2024-01-15"),
  getFilterDataType: (filter) => filter.dataType
}));

const filter = {
  condition: "EQUALS",
  dataType: "date",
  datePart: "individual",
  values: ["2024-01-15"]
};

describe("Date picker mount-time change behavior", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("HiDatePicker triggers onChange on mount by default", async () => {
    const handleOnChange = jest.fn();

    render(
      <HiDatePicker
        value={moment("2024-01-15")}
        datePart="individual"
        dataType="date"
        onChange={handleOnChange}
      />
    );

    await waitFor(() => expect(handleOnChange).toHaveBeenCalledTimes(1));
  });

  test("HiDatePicker skips onChange on mount when disabled", () => {
    const handleOnChange = jest.fn();

    render(
      <HiDatePicker
        value={moment("2024-01-15")}
        datePart="individual"
        dataType="date"
        triggerOnChangeOnMount={false}
        onChange={handleOnChange}
      />
    );

    expect(handleOnChange).not.toHaveBeenCalled();
  });

  test("DatePicker forwards the disabled mount-time change flag", () => {
    const handleOnChange = jest.fn();

    render(
      <DatePicker
        filter={filter}
        valueDateFunc="individual"
        triggerOnChangeOnMount={false}
        onChange={handleOnChange}
      />
    );

    expect(handleOnChange).not.toHaveBeenCalled();
  });

  test("DatePicker triggers mount-time changes by default", async () => {
    const handleOnChange = jest.fn();

    render(
      <DatePicker
        filter={filter}
        valueDateFunc="individual"
        onChange={handleOnChange}
      />
    );

    await waitFor(() =>
      expect(handleOnChange).toHaveBeenCalledWith("2024-01-15")
    );
  });
});
