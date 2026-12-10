import { useEffect, useMemo, useRef, useState } from "react";
import { Button, Drawer, Tag, Tooltip, message } from "antd";
import { CheckOutlined, CopyOutlined } from "@ant-design/icons";
import { useTranslation } from "react-i18next";
import "./stream-console.scss";
import { getRtlPlacement } from "../../../i18n/direction";

const { CheckableTag } = Tag;
const COPY_FEEDBACK_MS = 3000;

const LEVELS = [
  { key: "log", labelKey: "settings:CONSOLE_LEVEL_LOG", tag: "LOG", color: "default" },
  { key: "info", labelKey: "common:INFO", tag: "INFO", color: "blue" },
  { key: "warning", labelKey: "common:WARNING", tag: "WARNING", color: "orange" },
  { key: "error", labelKey: "common:ERROR", tag: "ERROR", color: "red" },
  { key: "debug", labelKey: "settings:CONSOLE_LEVEL_DEBUG", tag: "DEBUG", color: "purple" },
];

const LEVEL_META = LEVELS.reduce((acc, level) => {
  acc[level.key] = level;
  return acc;
}, {});

const formatTs = (ts) => {
  if (ts == null || ts === "") return "";
  const d = new Date(typeof ts === "number" ? ts : Number(ts));
  if (Number.isNaN(d.getTime())) return "";
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  const ss = String(d.getSeconds()).padStart(2, "0");
  const ms = String(d.getMilliseconds()).padStart(3, "0");
  return `${hh}:${mm}:${ss}.${ms}`;
};

const entryBody = (entry) => {
  if (entry.path && entry.message) return `${entry.path}: ${entry.message}`;
  return entry.message || entry.path || entry.text || "";
};

const StreamConsole = ({
  open,
  onClose,
  title,
  consoleState = { entries: [] },
  counts: countsProp,
}) => {
  const { t } = useTranslation();
  const resolvedTitle = title ?? t("settings:CONSOLE_TITLE");
  const entries = consoleState.entries || [];
  const [activeLevels, setActiveLevels] = useState([]);
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef(null);
  const bodyRef = useRef(null);
  const stickToBottomRef = useRef(true);

  const counts = useMemo(() => {
    if (countsProp) return countsProp;
    const next = { log: 0, debug: 0, info: 0, warning: 0, error: 0, total: 0 };
    entries.forEach((e) => {
      if (next[e.level] != null) next[e.level] += 1;
      next.total += 1;
    });
    return next;
  }, [countsProp, entries]);

  const visibleEntries = useMemo(() => {
    if (!activeLevels.length) return entries;
    const allowed = new Set(activeLevels);
    return entries.filter((e) => allowed.has(e.level));
  }, [entries, activeLevels]);

  useEffect(() => {
    const el = bodyRef.current;
    if (!el || !stickToBottomRef.current) return;
    el.scrollTop = el.scrollHeight;
  }, [visibleEntries]);

  const onBodyScroll = () => {
    const el = bodyRef.current;
    if (!el) return;
    stickToBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 24;
  };

  const toggleLevel = (key, checked) => {
    setActiveLevels((prev) => {
      if (checked) return prev.includes(key) ? prev : [...prev, key];
      return prev.filter((k) => k !== key);
    });
  };

  const selectAll = () => setActiveLevels([]);

  const copyVisible = async () => {
    const text = visibleEntries
      .map((e) => {
        const meta = LEVEL_META[e.level];
        const tag = meta?.tag || e.level.toUpperCase();
        const ts = formatTs(e.ts);
        const body = entryBody(e);
        return ts ? `${tag}\t${ts}\t${body}` : `${tag}\t${body}`;
      })
      .join("\n");
    if (!text) {
      message.info(t("settings:NO_ENTRIES_TO_COPY"));
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      clearTimeout(copyTimerRef.current);
      setCopied(true);
      copyTimerRef.current = setTimeout(() => setCopied(false), COPY_FEEDBACK_MS);
    } catch {
      message.error(t("settings:FAILED_TO_COPY"));
    }
  };

  return (
    <Drawer placement={getRtlPlacement("right")} title={resolvedTitle} open={open} onClose={onClose} width={720} destroyOnClose={false}>
      <div className="hi-stream-console">
        <div className="hi-stream-console-toolbar">
          <div className="hi-stream-console-filters">
            <CheckableTag
              checked={!activeLevels.length}
              onChange={(checked) => {
                if (checked) selectAll();
              }}
            >
              {t("common:ALL")} {counts.total || 0}
            </CheckableTag>
            {LEVELS.map(({ key, labelKey }) => (
              <CheckableTag
                key={key}
                checked={activeLevels.includes(key)}
                onChange={(checked) => toggleLevel(key, checked)}
              >
                {t(labelKey)} {counts[key] || 0}
              </CheckableTag>
            ))}
          </div>
          <Tooltip title={copied ? t("settings:COPIED_TO_CLIPBOARD") : t("common:COPY")}>
            <Button
              size="small"
              type="text"
              icon={copied ? <CheckOutlined /> : <CopyOutlined />}
              onClick={copyVisible}
              aria-label={copied ? t("common:COPIED") : t("common:COPY")}
              className={
                copied
                  ? "hi-stream-console-copy hi-stream-console-copy-done"
                  : "hi-stream-console-copy"
              }
            />
          </Tooltip>
        </div>
        <div
          ref={bodyRef}
          className="hi-stream-console-body"
          onScroll={onBodyScroll}
        >
          {visibleEntries.length ? (
            visibleEntries.map((entry) => {
              const meta = LEVEL_META[entry.level] || LEVELS[0];
              return (
                <div
                  key={entry.id}
                  className={`hi-stream-console-row hi-stream-console-row-${entry.level}`}
                >
                  <Tag color={meta.color} className="hi-stream-console-tag">
                    {meta.tag}
                  </Tag>
                  <span className="hi-stream-console-ts">{formatTs(entry.ts)}</span>
                  <span className="hi-stream-console-msg">{entryBody(entry)}</span>
                </div>
              );
            })
          ) : (
            <div className="hi-stream-console-empty">{t("settings:NO_ENTRIES")}</div>
          )}
        </div>
      </div>
    </Drawer>
  );
};

export default StreamConsole;
