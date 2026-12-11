import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Form, Input } from "antd";
import { cloneDeep } from "lodash";
import {
  UiFormDrawer,
  UiFormGenerator,
  buildInitialValuesFromLayout,
  getNestedValue,
} from "../../../common/ui-generator";
import {
  DEFAULT_LAYOUT_CONTENT_ID,
  fetchSystemScheduleLayout,
  runSystemScheduleAction,
  toLayoutContentId,
} from "./system-schedule.utils";

const getFieldHelp = (t) => ({
  id: t("admin:SCHED_HELP_ID"),
  enabled: t("admin:SCHED_HELP_ENABLED"),
  paused: t("admin:SCHED_HELP_PAUSED"),
  expireDate: t("admin:SCHED_HELP_EXPIRE_DATE"),
  cron: t("admin:SCHED_HELP_CRON"),
  scheduledTime: t("admin:SCHED_HELP_SCHEDULED_TIME"),
  timeZone: t("admin:SCHED_HELP_TIME_ZONE"),
  "task.class": t("admin:SCHED_HELP_TASK_CLASS"),
  "task.script": t("admin:SCHED_HELP_TASK_SCRIPT"),
  "task.function": t("admin:SCHED_HELP_TASK_FUNCTION"),
});

const getTaskTypeField = (t) => ({
  name: "taskType",
  label: t("admin:SCHED_TASK_TYPE"),
  type: "radio",
  span: 24,
  options: [
    { label: "Java", value: "java" },
    { label: "Groovy", value: "groovy" },
  ],
  description: t("admin:SCHED_TASK_TYPE_DESC"),
});

const NEW_SCHEDULE_TEMPLATE = {
  id: "",
  title: "",
  description: "",
  layout: DEFAULT_LAYOUT_CONTENT_ID,
  enabled: true,
  paused: false,
  expireDate: "never",
  cron: "",
  scheduledTime: "00:00:00",
  timeZone: "",
  task: {
    script: "",
    function: "execute",
  },
  email: {
    enabled: true,
    to: "",
  },
};

const getFallbackLayout = (t) => {
  const fieldHelp = getFieldHelp(t);
  return {
    id: "system-schedule.default",
    title: t("admin:SCHED_SYSTEM_SCHEDULE"),
    description: t("admin:SCHED_SYSTEM_SCHEDULE_DESC"),
    width: 720,
    sections: [
      {
        key: "identity",
        title: t("admin:SCHED_SECTION_IDENTITY"),
        fields: [
          {
            name: "id",
            label: t("admin:SCHED_SCHEDULE_ID"),
            type: "text",
            required: true,
            readOnlyOnEdit: true,
            span: 24,
            description: fieldHelp.id,
          },
          {
            name: "title",
            label: t("common:NAME"),
            type: "text",
            span: 24,
            placeholder: t("admin:SCHED_FRIENDLY_DISPLAY_NAME"),
          },
          {
            name: "description",
            label: t("common:DESCRIPTION"),
            type: "textarea",
            span: 24,
            minRows: 1,
            maxRows: 3,
          },
          {
            name: "enabled",
            label: t("common:ENABLED"),
            type: "boolean",
            span: 12,
            description: fieldHelp.enabled,
          },
          {
            name: "paused",
            label: t("admin:SCHED_PAUSED"),
            type: "boolean",
            span: 12,
            description: fieldHelp.paused,
          },
        ],
      },
      {
        key: "schedule",
        title: t("admin:SCHEDULE"),
        fields: [
          {
            name: "expireDate",
            label: t("admin:SCHED_EXPIRE_DATE"),
            type: "text",
            span: 12,
            placeholder: t("admin:SCHED_EXPIRE_DATE_PLACEHOLDER"),
            description: fieldHelp.expireDate,
          },
          {
            name: "scheduledTime",
            label: t("admin:SCHED_SCHEDULED_TIME"),
            type: "text",
            span: 12,
            placeholder: "HH:mm:ss",
            description: fieldHelp.scheduledTime,
          },
          {
            name: "cron",
            label: t("admin:SCHED_CRON_EXPRESSION"),
            type: "text",
            span: 16,
            placeholder: "0 0 12 * * ?",
            description: fieldHelp.cron,
          },
          {
            name: "timeZone",
            label: t("admin:SCHED_TIME_ZONE"),
            type: "text",
            span: 8,
            placeholder: "Asia/Kolkata",
            description: fieldHelp.timeZone,
          },
        ],
      },
      {
        key: "task",
        title: t("admin:SCHED_SECTION_TASK"),
        fields: [
          getTaskTypeField(t),
          {
            name: "task.class",
            label: t("admin:SCHED_JAVA_CLASS"),
            type: "text",
            span: 24,
            placeholder: "com.example.MyTask",
            description: fieldHelp["task.class"],
            visibleWhen: { field: "taskType", equals: "java" },
          },
          {
            name: "task.script",
            label: t("admin:SCHED_GROOVY_SCRIPT"),
            type: "text",
            span: 16,
            placeholder: "cleanup.groovy",
            description: fieldHelp["task.script"],
            visibleWhen: { field: "taskType", equals: "groovy" },
          },
          {
            name: "task.function",
            label: t("admin:SCHED_FUNCTION"),
            type: "text",
            span: 8,
            placeholder: "execute",
            description: fieldHelp["task.function"],
            visibleWhen: { field: "taskType", equals: "groovy" },
          },
        ],
      },
      {
        key: "email",
        title: t("admin:SCHED_EMAIL_NOTIFICATION"),
        fields: [
          {
            name: "email.enabled",
            label: t("admin:SCHED_SEND_EMAIL"),
            type: "boolean",
            span: 8,
            description: t("admin:SCHED_SEND_EMAIL_DESC"),
          },
          {
            name: "email.to",
            label: t("admin:SCHED_TO"),
            type: "text",
            span: 16,
            placeholder: t("admin:SCHED_EMAIL_TO_PLACEHOLDER"),
          },
        ],
      },
    ],
  };
};

const enhanceSystemScheduleLayout = (layout, t) => {
  const fallbackLayout = getFallbackLayout(t);
  const fieldHelp = getFieldHelp(t);
  const next = cloneDeep(layout && layout.sections ? layout : fallbackLayout);
  const walk = (sections = []) => {
    sections.forEach((section) => {
      const key = String(section.key || section.title || "").toLowerCase();
      if (key === "task") {
        const extras = (section.fields || []).filter((field) => {
          const name = field?.name;
          return (
            name &&
            name !== "taskType" &&
            name !== "task.class" &&
            name !== "task.script" &&
            name !== "task.function"
          );
        });
        const classField = (section.fields || []).find((field) => field.name === "task.class");
        const scriptField = (section.fields || []).find((field) => field.name === "task.script");
        const functionField = (section.fields || []).find(
          (field) => field.name === "task.function"
        );
        section.fields = [
          getTaskTypeField(t),
          {
            ...(classField || {}),
            name: "task.class",
            label: classField?.label || t("admin:SCHED_JAVA_CLASS"),
            type: classField?.type || "text",
            span: 24,
            placeholder: classField?.placeholder || "com.example.MyTask",
            description: classField?.description || fieldHelp["task.class"],
            visibleWhen: { field: "taskType", equals: "java" },
          },
          {
            ...(scriptField || {}),
            name: "task.script",
            label: scriptField?.label || t("admin:SCHED_GROOVY_SCRIPT"),
            type: scriptField?.type || "text",
            span: 16,
            placeholder: scriptField?.placeholder || "cleanup.groovy",
            description: scriptField?.description || fieldHelp["task.script"],
            visibleWhen: { field: "taskType", equals: "groovy" },
          },
          {
            ...(functionField || {}),
            name: "task.function",
            label: functionField?.label || t("admin:SCHED_FUNCTION"),
            type: functionField?.type || "text",
            span: 8,
            placeholder: functionField?.placeholder || "execute",
            description: functionField?.description || fieldHelp["task.function"],
            visibleWhen: { field: "taskType", equals: "groovy" },
          },
          ...extras,
        ];
      }
      (section.fields || []).forEach((field) => {
        if (fieldHelp[field.name] && !field.description && !field.help) {
          field.description = fieldHelp[field.name];
        }
        if (field.name === "cron" && !field.placeholder) {
          field.placeholder = "0 0 12 * * ?";
        }
        if (field.name === "expireDate" && !field.placeholder) {
          field.placeholder = t("admin:SCHED_EXPIRE_DATE_PLACEHOLDER");
        }
      });
      if (Array.isArray(section.sections) && section.sections.length) {
        walk(section.sections);
      }
    });
  };
  walk(next.sections || []);
  return next;
};

const buildScheduleInitialValues = (record, isAdd, layout) => {
  const source = isAdd ? NEW_SCHEDULE_TEMPLATE : record || {};
  const initial = buildInitialValuesFromLayout(source, layout);

  if (!isAdd) {
    Object.keys(source.config || {}).forEach((key) => {
      if (initial[key] === undefined) {
        initial[key] = source.config[key];
      }
    });
  }

  if (initial.id === undefined || initial.id === "") {
    initial.id = source.id || source.jobId || "";
  }
  if (initial.title === undefined) {
    initial.title = source.title || "";
  }
  if (initial.description === undefined) {
    initial.description = source.description || "";
  }
  if (initial.enabled === undefined) {
    initial.enabled = source.enabled !== false;
  }
  if (initial.paused === undefined) {
    initial.paused = !!source.paused;
  }
  if (!initial.expireDate) {
    initial.expireDate = source.expireDate || "never";
  }
  if (!initial.scheduledTime) {
    initial.scheduledTime = source.scheduledTime || "00:00:00";
  }
  if (initial["email.enabled"] === undefined) {
    initial["email.enabled"] = getNestedValue(source, "email.enabled") !== false;
  }
  if (initial["email.to"] === undefined) {
    initial["email.to"] = getNestedValue(source, "email.to") || "";
  }
  if (initial["task.class"] === undefined) {
    initial["task.class"] = getNestedValue(source, "task.class") || "";
  }
  if (initial["task.script"] === undefined) {
    initial["task.script"] = getNestedValue(source, "task.script") || "";
  }
  if (initial["task.function"] === undefined) {
    initial["task.function"] = getNestedValue(source, "task.function") || "execute";
  }
  if (!initial.taskType) {
    initial.taskType = initial["task.class"] ? "java" : "groovy";
  }

  return initial;
};

const valuesToSchedule = (values, selectedRecord, isAdd, layoutId) => {
  const schedule = {
    id: values.id,
    title: values.title || selectedRecord?.title || "",
    description: values.description || selectedRecord?.description || "",
    layout: toLayoutContentId(layoutId || selectedRecord?.layout || DEFAULT_LAYOUT_CONTENT_ID),
    enabled: !!values.enabled,
    paused: !!values.paused,
    expireDate: values.expireDate || "never",
    cron: values.cron || "",
    scheduledTime: values.scheduledTime || "00:00:00",
    timeZone: values.timeZone || "",
    task: {},
    email: {
      enabled: values["email.enabled"] !== false,
      to: values["email.to"] || "",
    },
  };
  if (values.taskType === "java") {
    if (values["task.class"]) {
      schedule.task.class = values["task.class"];
    }
  } else if (values["task.script"]) {
    schedule.task.script = values["task.script"];
    schedule.task.function = values["task.function"] || "execute";
  }
  const skipKeys = new Set([
    "id",
    "title",
    "description",
    "layout",
    "enabled",
    "paused",
    "expireDate",
    "cron",
    "scheduledTime",
    "timeZone",
    "task.class",
    "task.script",
    "task.function",
    "taskType",
    "email.enabled",
    "email.to",
  ]);
  Object.keys(values).forEach((key) => {
    if (!skipKeys.has(key) && values[key] !== undefined) {
      schedule[key] = values[key];
    }
  });
  if (!isAdd && selectedRecord) {
    Object.keys(selectedRecord.config || {}).forEach((key) => {
      if (schedule[key] === undefined) {
        schedule[key] = selectedRecord.config[key];
      }
    });
  }
  return schedule;
};

/**
 * Hook + drawer UI for system schedule add / edit / script / JSON.
 * Add/Edit form UI is generated via common/ui-generator from layout JSON.
 */
export const useSystemScheduleEditors = ({ dispatch, Notify, onSaved }) => {
  const { t } = useTranslation();
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);
  const [editVisible, setEditVisible] = useState(false);
  const [scriptVisible, setScriptVisible] = useState(false);
  const [jsonVisible, setJsonVisible] = useState(false);
  const [isAdd, setIsAdd] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [formLayout, setFormLayout] = useState(() => getFallbackLayout(t));
  const [layoutId, setLayoutId] = useState(DEFAULT_LAYOUT_CONTENT_ID);
  const [scriptContent, setScriptContent] = useState("");
  const [scriptName, setScriptName] = useState("");
  const [jsonContent, setJsonContent] = useState("[]");

  const applyLayoutAndOpen = (layout, record, addMode) => {
    const resolved = enhanceSystemScheduleLayout(
      layout && layout.sections ? layout : getFallbackLayout(t),
      t
    );
    setFormLayout(resolved);
    setLayoutId(
      toLayoutContentId(
        resolved.contentId || resolved.id || record?.layout || DEFAULT_LAYOUT_CONTENT_ID
      )
    );
    setIsAdd(addMode);
    setSelectedRecord(record);
    form.setFieldsValue(buildScheduleInitialValues(record || NEW_SCHEDULE_TEMPLATE, addMode, resolved));
    setEditVisible(true);
  };

  const openAdd = () => {
    setSaving(true);
    fetchSystemScheduleLayout({
      dispatch,
      layout: DEFAULT_LAYOUT_CONTENT_ID,
      onSuccess: (res) => {
        setSaving(false);
        applyLayoutAndOpen(res || getFallbackLayout(t), NEW_SCHEDULE_TEMPLATE, true);
      },
      onError: () => {
        setSaving(false);
        applyLayoutAndOpen(getFallbackLayout(t), NEW_SCHEDULE_TEMPLATE, true);
      },
    });
  };

  const openEdit = (record) => {
    setSaving(true);
    fetchSystemScheduleLayout({
      dispatch,
      layout: record?.layout || DEFAULT_LAYOUT_CONTENT_ID,
      onSuccess: (res) => {
        setSaving(false);
        applyLayoutAndOpen(res || getFallbackLayout(t), record, false);
      },
      onError: () => {
        setSaving(false);
        applyLayoutAndOpen(getFallbackLayout(t), record, false);
      },
    });
  };

  const openScriptEditor = (record) => {
    setSelectedRecord(record);
    setSaving(true);
    runSystemScheduleAction({
      dispatch,
      formData: { action: "getScript", id: record.jobId || record.id },
      onSuccess: (res) => {
        setSaving(false);
        setScriptName(res?.script || getNestedValue(record, "task.script") || "");
        setScriptContent(res?.content || "");
        setScriptVisible(true);
      },
      onError: () => setSaving(false),
    });
  };

  const openJsonEditor = () => {
    setSaving(true);
    runSystemScheduleAction({
      dispatch,
      formData: { action: "getJson" },
      onSuccess: (res) => {
        setSaving(false);
        setJsonContent(res?.content || "[]");
        setJsonVisible(true);
      },
      onError: () => setSaving(false),
    });
  };

  const saveSchedule = () => {
    form.validateFields().then((values) => {
      if (!values.id) {
        Notify.error?.({ type: t("admin:SYSTEM_SCHEDULE"), message: t("admin:ID_IS_REQUIRED") });
        return;
      }
      const schedule = valuesToSchedule(values, selectedRecord, isAdd, layoutId);
      setSaving(true);
      runSystemScheduleAction({
        dispatch,
        formData: { action: "save", schedule },
        onSuccess: (res) => {
          setSaving(false);
          setEditVisible(false);
          onSaved?.();
        },
        onError: () => setSaving(false),
      });
    });
  };

  const saveScript = () => {
    setSaving(true);
    runSystemScheduleAction({
      dispatch,
      formData: {
        action: "saveScript",
        id: selectedRecord?.jobId || selectedRecord?.id,
        script: scriptName,
        content: scriptContent,
      },
      onSuccess: (res) => {
        setSaving(false);
        setScriptVisible(false);
        onSaved?.();
      },
      onError: () => setSaving(false),
    });
  };

  const saveJson = () => {
    setSaving(true);
    runSystemScheduleAction({
      dispatch,
      formData: { action: "saveJson", content: jsonContent },
      onSuccess: (res) => {
        setSaving(false);
        setJsonVisible(false);
        onSaved?.();
      },
      onError: () => setSaving(false),
    });
  };

  const drawerTitle = isAdd
    ? formLayout?.title
      ? `${t("common:ADD")} ${formLayout.title}`
      : t("admin:ADD_SYSTEM_SCHEDULE")
    : `${t("common:EDIT")} ${formLayout?.title || t("common:SCHEDULE")}${
        selectedRecord ? ` — ${selectedRecord.jobId || selectedRecord.id}` : ""
      }`;

  const editorsUi = (
    <>
      <UiFormDrawer
        visible={editVisible}
        onClose={() => setEditVisible(false)}
        onSave={saveSchedule}
        saving={saving}
        title={drawerTitle}
        description={formLayout?.description}
        layout={formLayout}
        form={form}
        isAdd={isAdd}
        className="my-drawer system-schedule-drawer"
      >
        <UiFormGenerator
          form={form}
          layout={formLayout}
          isAdd={isAdd}
          dense
          className="system-schedule-form"
          formProps={{
            layout: "horizontal",
            labelAlign: "left",
            colon: false,
            labelCol: { flex: "140px" },
            wrapperCol: { flex: 1 },
          }}
        />
      </UiFormDrawer>

      <UiFormDrawer
        visible={scriptVisible}
        onClose={() => setScriptVisible(false)}
        onSave={saveScript}
        saving={saving}
        title={`${t("admin:EDIT_SCRIPT")}${scriptName ? ` - ${scriptName}` : ""}`}
        width={800}
        className="my-drawer system-schedule-drawer"
      >
        <Input.TextArea
          rows={18}
          value={scriptContent}
          onChange={(e) => setScriptContent(e.target.value)}
        />
      </UiFormDrawer>

      <UiFormDrawer
        visible={jsonVisible}
        onClose={() => setJsonVisible(false)}
        onSave={saveJson}
        saving={saving}
        title={t("admin:EDIT_SYSTEMSCHEDULE_JSON")}
        width={900}
        className="my-drawer system-schedule-drawer"
      >
        <Input.TextArea
          rows={20}
          value={jsonContent}
          onChange={(e) => setJsonContent(e.target.value)}
        />
      </UiFormDrawer>
    </>
  );

  return {
    editorsUi,
    openAdd,
    openEdit,
    openScriptEditor,
    openJsonEditor,
    saving,
  };
};
