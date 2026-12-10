import React, { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useDispatch, useSelector } from "react-redux";
import {
  Form,
  Input,
  Checkbox,
  Row,
  Tooltip,
  Select,
  DatePicker,
  Radio,
  InputNumber,
} from "antd";
import moment from "moment";
import mtz from "moment-timezone";
import requests from "../../../base/requests";
import notify from "../../hi-notifications/notify";
import { InfoCircleOutlined } from "@ant-design/icons";
import { fileBrowserActions } from "../../../redux/actions";
import "../hi-user-module.scss";
const { Option } = Select;
const timezones = mtz.tz.names();
const dateFormat = "DD/MM/YYYY hh:mm A";

const getOrdinalSuffix = (num, t) => {
  switch (num % 10) {
      case 1: return t('users:ORDINAL_FIRST');
      case 2: return t('users:ORDINAL_SECOND');
      case 3: return t('users:ORDINAL_THIRD');
      case 4: return t('users:ORDINAL_FOURTH');
      case 5: return t('users:ORDINAL_FIFTH');
      default: return '';
  }
};

const getNthWeekday = (date, t) => {
  const nthWeekday = Math.floor((date.date() - 1) / 7) + 1;
  const ordinalSuffix = getOrdinalSuffix(nthWeekday, t);
  const weekdayName = date.format('dddd');

  return `${ordinalSuffix} ${weekdayName}`;
};

const SchedulingOptions = (props) => {
  const { t } = useTranslation();
  const repeatOptions = [
    { title: t("users:DAILY"), value: "daily", text: "day", unitLabel: t("users:UNIT_DAY"), max: 31 },
    { title: t("users:WEEKLY"), value: "weekly", text: "week", unitLabel: t("users:UNIT_WEEK"), max: 4 },
    { title: t("users:MONTHLY"), value: "monthly", text: "month", unitLabel: t("users:UNIT_MONTH"), max: 12 },
    { title: t("users:YEARLY"), value: "yearly", text: "year", unitLabel: t("users:UNIT_YEAR"), max: 31 },
  ];
  const days = [
    { value: "Sunday", title: t("users:DAY_SHORT_SUN"), id: 1 },
    { value: "Monday", title: t("users:DAY_SHORT_MON"), id: 2 },
    { value: "Tuesday", title: t("users:DAY_SHORT_TUE"), id: 3 },
    { value: "Wednesday", title: t("users:DAY_SHORT_WED"), id: 4 },
    { value: "Thursday", title: t("users:DAY_SHORT_THU"), id: 5 },
    { value: "Friday", title: t("users:DAY_SHORT_FRI"), id: 6 },
    { value: "Saturday", title: t("users:DAY_SHORT_SAT"), id: 7 },
  ];
  const repeateByMonthOptions = [
    { value: "dayOfTheMonth", title: t("users:DAY_OF_THE_MONTH") },
    { value: "dayOfTheWeek", title: t("users:DAY_OF_THE_WEEK") },
  ];
  const radioOptions = [
    { value: "never", title: t("users:NEVER") },
    { value: "after", title: t("users:AFTER") },
    { value: "on", title: t("users:ON") },
  ];
  const dispatch = useDispatch();
  const Notify = notify(dispatch);
  const { form, submitClicked, setSubmitClicked, buildScheduleFormData, onClose, apiRef } = props;
  const getRepeatsArray = (num) => new Array(num).fill().map((_, i) => i + 1);
  const [summaryText, setSummaryText] = useState("");
  const { ends, startsOn } = form.getFieldsValue();
  const scheduleDrawerVisible = useSelector(
    (state) => state.app.viewerScheduleModalVisible
  );
  const applicationSettingsData = useSelector(
    (state) => state.app.applicationSettingsData
  );

  useEffect(() => {
    if (submitClicked) {
      form
        .validateFields()
        .then(() => {
          if (scheduleDrawerVisible) form.submit();
        })
        .catch((e) => setSubmitClicked(false));
    }
  }, [submitClicked]);

  useEffect(() => {
    form.setFieldsValue({ endsOn: moment(startsOn).add(1, "minutes") });
  }, [startsOn]);

  // //setting initial form values
  // useEffect(() => {
  //   if (form) {
  //     form.setFieldsValue({
  //       repeats: "weekly",
  //       repeatOn: [],
  //       repeatsEvery: 1,
  //       timezone:
  //         mtz.tz.guess() + ` (GMT ${mtz.tz(mtz.tz.guess()).format("Z")})`,
  //       startsOn: moment(new Date(), dateFormat).add(15, "minutes"),
  //       repeatBy: repeateByMonthOptions[0].value,
  //       ends: radioOptions[0].value,
  //       endsAfter: 35,
  //       endsOn: moment(new Date(), dateFormat),
  //     });
  //   }
  // }, []);

  useEffect(() => {
    updateSummary();
  }, [form]);

  const updateSummary = () => {
    if (form) {
      let summary = "Starting ";
      const {
        repeats,
        repeatsEvery,
        startsOn,
        timezone,
        repeatOn,
        repeatBy,
        ends,
        endsAfter,
        endsOn,
      } = form.getFieldsValue();
      const momentDay = moment(startsOn).calendar();

      //adding 'today', 'tomorrow' if the date is today or tomorrow,if not adding date to summary
      if (momentDay.split(" ")[0] === "Today") {
        summary += "today, ";
      } else if (momentDay.split(" ")[0] == "Tomorrow") {
        summary += "tomorrow, ";
      } else {
        summary += `on ${moment(startsOn).format("Do MMMM, YYYY")}, `;
      }

      // adding logic based on repeats every and repeats itself
      if (repeatsEvery === 1) {
        switch (repeats) {
          case "weekly":
            summary += `repeats every 7 days `;
            break;
          case "daily":
            summary += `repeats daily `;
            break;
          case "monthly":
            summary += `repeats monthly `;
            break;
          case "yearly":
            summary += `repeats yearly `;
            break;
        }
      }

      if (repeatsEvery > 1) {
        switch (repeats) {
          case "weekly":
            summary += `repeats every ${repeatsEvery * 7} days `;
            break;
          case "daily":
            summary += `repeats every ${repeatsEvery} day(s) `;
            break;
          case "monthly":
            summary += `repeats every ${repeatsEvery} month(s) `;
            break;
          case "yearly":
            summary += `repeats every ${repeatsEvery} year(s) `;
            break;
        }
      }

      // adding day names if weekly is selected and repeats every for > 1
      if (repeatsEvery === 1 && repeats === "weekly" && repeatOn) {
        summary += `${days
          .filter((e) => repeatOn.includes(e.value))
          .reduce((acc, val, i) => {
            if (i === 0) return "on "+ val.value;
            return acc + ", " + val.value;
          }, "")} `;
      }

      // adding starting time
      if(repeatBy === "dayOfTheWeek" && repeats === "monthly"){
        summary += `on ${getNthWeekday(moment(startsOn), t)} at ${moment(startsOn).format(  "hh:mm A")}`;
      }else{
        summary += `at ${moment(startsOn).format("Do MMMM, YYYY  hh:mm A")}`;
      }

      // adding ends on if end time is selected
      if (ends === "on") {
        summary += `, until ${moment(endsOn).format("Do MMMM, YYYY  hh:mm A")} `;
      }

      // adding occurences, if any
      if (ends === "after") {
        summary += ` for ${endsAfter} times `;
      }

      // finally adding timezone
      summary += " (" + timezone + ")";

      // form.setFieldsValue({ summaryText: summary });
      setSummaryText(summary);
    }
  };

  const repeateOptionObj = repeatOptions.find(
    (e) => e.value === form.getFieldValue("repeats")
  );
  const repeatsEveryArray = getRepeatsArray(
    repeateOptionObj ? repeateOptionObj.max : 100
  );

  const disabledDate = (current) => {
    // Can not select days before today
    return moment().add(-1, "days") >= current;
  };

  const onSendMail = (formValues) => {
    const sObj = buildScheduleFormData(formValues)
    apiRef.current = requests
      .usermodule(dispatch, applicationSettingsData.settings)
      .postScheduleReport(
        sObj,
        (res) => {
          apiRef.current = null;
          if (res?.data) {
            dispatch(fileBrowserActions.saveFileinFb(res.data));
          }
          // Notify.success({
          //   type: "Network call",
          //   ...res,
          // });
          onClose()
          setSubmitClicked(false);
        },
        (e) => {
          apiRef.current = null;
          // Notify.error({
          //   type: "Network call",
          //   ...e,
          // });
          onClose()
          setSubmitClicked(false);
        }
      );
  };

  const onFinish = (values) => onSendMail(values);

  const layout = {
    labelCol: {
      span: 4,
    }
  };

  return (
    <Form
      {...layout}
      form={form}
      onValuesChange={updateSummary}
      onFinish={onFinish}
      name="control-hooks"
      labelAlign="left"
      initialValues={{
        repeats: "weekly",
        repeatOn: [],
        repeatsEvery: 1,
        timezone:
          mtz.tz.guess() + ` (GMT ${mtz.tz(mtz.tz.guess()).format("Z")})`,
        startsOn: moment(new Date(), dateFormat).add(15, "minutes"),
        repeatBy: repeateByMonthOptions[0].value,
        ends: radioOptions[0].value,
        endsAfter: 35,
        endsOn: moment(new Date(), dateFormat),
      }}
    >
      <Form.Item label={t("users:REPEATS")} name="repeats">
        <Select
          style={{
            width: 120,
          }}
        >
          {repeatOptions.map((option) => (
            <Option value={option.value}>{option.title}</Option>
          ))}
        </Select>
      </Form.Item>
      <Form.Item label={t("users:REPEATS_EVERY")}>
        <Form.Item name="repeatsEvery" noStyle>
          <Select style={{ width: 120 }}>
            {repeatsEveryArray.map((num) => (
              <Option value={num}>{num}</Option>
            ))}
          </Select>
        </Form.Item>
        <span style={{ fontSize: 15, marginInlineStart: 8 }}>
          {repeateOptionObj
            ? repeateOptionObj.unitLabel +
            ` ${repeateOptionObj.text === "week"
              ? "(" + form.getFieldValue("repeatsEvery") + " * 7 " + t("users:DAYS") + ")"
              : ""
            }`
            : ""}
        </span>
      </Form.Item>
      <Form.Item
        label={t("users:REPEAT_ON")}
        name="repeatOn"
        hidden={
          form.getFieldValue("repeats") !== "weekly" ||
          (form.getFieldValue("repeats") === "weekly" &&
            form.getFieldValue("repeatsEvery") > 1)
        }
      >
        <Checkbox.Group>
          <Row>
            {days.map((day) => (
              <Checkbox key={day.value} value={day.value}>
                {day.title}
              </Checkbox>
            ))}
          </Row>
        </Checkbox.Group>
      </Form.Item>
      <Form.Item
        label={t("users:REPEAT_BY")}
        name="repeatBy"
        hidden={form.getFieldValue("repeats") !== "monthly"}
      >
        <Radio.Group>
          {repeateByMonthOptions.map((option) => (
            <Radio value={option.value}>{option.title}</Radio>
          ))}
        </Radio.Group>
      </Form.Item>
      <Form.Item label={t("users:TIMEZONE")} name="timezone">
        <Select showSearch>
          {timezones.map((time) => (
            <Option value={time + " " + `(GMT ${mtz.tz(time).format("Z")})`}>
              {time + " " + `(GMT ${mtz.tz(time).format("Z")})`}
            </Option>
          ))}
        </Select>
      </Form.Item>
      <Form.Item
        label={t("users:STARTS_ON")}
        name="startsOn"
        rules={[
          {
            validator: (_, value) => {
              const minuteDiff = moment(value).diff(
                moment(new Date()),
                "minutes"
              );
              if (minuteDiff < 0)
                return Promise.reject(
                  t("users:START_DATE_BEFORE_CURRENT_ERROR")
                );
              return Promise.resolve();
            },
          },
        ]}
      >
        <DatePicker
          allowClear={false}
          showTime
          format={dateFormat}
          disabledDate={disabledDate}
        />
      </Form.Item>
      <Form.Item
        label={t("users:ENDS")}
        name="ends"
        style={{ marginBottom: ends === "never" ? 24 : 10 }}
      >
        <Radio.Group>
          {radioOptions.map((option) => (
            <Radio value={option.value}>{option.title}</Radio>
          ))}
        </Radio.Group>
      </Form.Item>
      <Row
        align="middle"
        style={{
          marginBottom:
            form.getFieldValue("ends") && form.getFieldValue("ends") === "after"
              ? 24
              : 0,
        }}
      >
        <Form.Item
          style={{ margin: 0 }}
          name="endsAfter"
          hidden={
            !(
              form.getFieldValue("ends") &&
              form.getFieldValue("ends") === "after"
            )
          }
        >
          <InputNumber className="schedule-ends-options" min={1} max={99} />
        </Form.Item>
        {form.getFieldValue("ends") &&
          form.getFieldValue("ends") === "after" && (
            <div style={{ marginInlineStart: 8 }}>{t("users:OCCURRENCES")}</div>
          )}
      </Row>
      <Form.Item
        name="endsOn"
        className="schedule-ends-options"
        hidden={
          !(form.getFieldValue("ends") && form.getFieldValue("ends") === "on")
        }
        rules={[
          {
            validator: (_, value) => {
              const minuteDiff = moment(value).diff(
                form.getFieldValue("startsOn"),
                "minutes"
              );
              if (minuteDiff < 1)
                return Promise.reject(t("users:END_DATE_BEFORE_START_ERROR"));
              return Promise.resolve();
            },
          },
        ]}
      >
        <DatePicker
          // className="schedule-ends-options"
          allowClear={false}
          showTime
          format={dateFormat}
          disabledDate={disabledDate}
        />
      </Form.Item>
      <Form.Item
        label={[
          t("users:SUMMARY"),
          <Tooltip title={t("users:SUMMARY_RESET_TOOLTIP")}>
            <InfoCircleOutlined
              style={{ marginInlineStart: 5, fontSize: 11, cursor: "pointer" }}
            />
          </Tooltip>,
        ]}
        labelWrap={true}
        fontSize={20}
      >
        {summaryText}
      </Form.Item>
    </Form>
  );
};

export { SchedulingOptions };