import { InfoCircleOutlined, SettingOutlined } from "@ant-design/icons";
import { Button, Checkbox, Input, Popover, Switch, Tooltip } from "antd";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import "./preview-column-settings.scss";

function PreviewColumnSettings({
  columnNames,
  selectedColumnNames,
  horizontalScroll,
  onApply,
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [draftColumnNames, setDraftColumnNames] = useState([]);
  const [draftHorizontalScroll, setDraftHorizontalScroll] = useState(false);

  useEffect(() => {
    setDraftColumnNames(columnNames);
  }, [columnNames]);

  const allColumnsSelected =
    columnNames.length > 0 &&
    columnNames.every((name) => draftColumnNames.includes(name));
  const filteredColumns = columnNames.filter((name) =>
    name.toLowerCase().includes(search.trim().toLowerCase()),
  );

  return (
    <Popover
      trigger="click"
      placement="bottomRight"
      visible={open}
      onVisibleChange={(visible) => {
        if (visible) {
          setDraftColumnNames(selectedColumnNames);
          setDraftHorizontalScroll(horizontalScroll);
          setSearch("");
        }
        setOpen(visible);
      }}
      content={
        <div className="data-preview-settings">
          <Input.Search
            allowClear
            placeholder={t("common:PREVIEW_SEARCH_COLUMNS")}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <div className="data-preview-column-header">
            <span>{t("common:PREVIEW_COLUMNS")}</span>
            <Button
              type="link"
              size="small"
              disabled={!columnNames.length}
              onClick={() =>
                setDraftColumnNames(allColumnsSelected ? [] : columnNames)
              }
            >
              {allColumnsSelected
                ? t("common:PREVIEW_DESELECT_ALL")
                : t("common:PREVIEW_SELECT_ALL")}
            </Button>
          </div>
          <div className="data-preview-column-list">
            {filteredColumns.map((name, index) => (
              <Checkbox
                key={`${name}-${index}`}
                checked={draftColumnNames.includes(name)}
                onChange={(event) => {
                  const selected = event.target.checked;
                  setDraftColumnNames((current) =>
                    selected
                      ? [...current, name]
                      : current.filter((columnName) => columnName !== name),
                  );
                }}
              >
                {name}
              </Checkbox>
            ))}
            {!filteredColumns.length && (
              <span className="data-preview-no-columns">
                {t("common:PREVIEW_NO_COLUMNS_FOUND")}
              </span>
            )}
          </div>
          <Tooltip title={t("common:PREVIEW_FIT_COLUMNS_TOOLTIP")}>
            <div className="data-preview-scroll-setting">
              <span>
                {t("common:PREVIEW_FIT_ALL_COLUMNS")} <InfoCircleOutlined />
              </span>
              <Switch
                size="small"
                aria-label={t("common:PREVIEW_FIT_ALL_COLUMNS")}
                checked={!draftHorizontalScroll}
                onChange={(checked) => setDraftHorizontalScroll(!checked)}
              />
            </div>
          </Tooltip>
          <Button
            type="primary"
            block
            disabled={!columnNames.length}
            onClick={() => {
              onApply(draftColumnNames, draftHorizontalScroll);
              setOpen(false);
            }}
          >
            {t("common:APPLY")}
          </Button>
        </div>
      }
    >
      <Tooltip title={t("common:PREVIEW_SETTINGS")}>
        <Button
          type="text"
          aria-label={t("common:PREVIEW_SETTINGS")}
          icon={<SettingOutlined />}
        />
      </Tooltip>
    </Popover>
  );
}

export default PreviewColumnSettings;
