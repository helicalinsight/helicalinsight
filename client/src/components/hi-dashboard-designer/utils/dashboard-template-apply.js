import { resolveDashboardTheme } from "./dashboard-template-catalog";
import {
  gridItemConfigConstants,
  gridSettingsConstants,
} from "./config-dashboard-gridSettings";
// Report-model theming belongs to hreport, so it is delegated to its bridge.
import {
  applyDashboardThemeToReportModel,
  clearDashboardThemeFromReportModel,
} from "../../bridges/hreport/hreport-theme";

/**
 * Dashboard side of the theme.
 *
 * This module only knows about the designer's own settings and tile config.
 * Anything that touches an hreport report is routed through the hreport
 * bridge (`applyDashboardThemeToReportModel`) instead of editing report
 * properties here.
 */

const isObject = (value) =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);

const mergeThemeValues = (values, themeValues) => ({
  ...(isObject(values) ? values : {}),
  ...themeValues,
});

// Filter/reset tiles and the summary never render a tile header. The summary
// heading lives in the dashboard header instead.
const HEADERLESS_TILE_TYPES = new Set([
  "filter-component",
  "filter",
  "apply-reset",
]);
const HEADERLESS_TILE_KINDS = new Set(["filter", "instant.filter", "summary"]);

const itemHasNoHeader = (item = {}) => {
  const kind = String(
    item?.reportInfo?.kind || item?.dashboardKind || item?.kind || ""
  ).toLowerCase();
  return HEADERLESS_TILE_TYPES.has(item?.compType) || HEADERLESS_TILE_KINDS.has(kind);
};

const applyThemeToConfig = (gridItemConfig, theme, noHeader = false) => {
  const next = (Array.isArray(gridItemConfig) ? gridItemConfig : []).map(
    (entry) => {
      const themeValues = theme[entry?.key];
      if (!isObject(themeValues)) return entry;
      return {
        ...entry,
        values: mergeThemeValues(entry.values, themeValues),
      };
    }
  );
  // Old or sparse tile configs may not carry every themed group yet.
  Object.entries(theme).forEach(([key, themeValues]) => {
    if (!isObject(themeValues)) return;
    if (next.some((entry) => entry?.key === key)) return;
    next.push({ key, values: { ...themeValues } });
  });
  if (noHeader) {
    // The catalog header must not re-enable the header on filter/summary tiles.
    const header = next.find((entry) => entry?.key === "header");
    if (header) {
      header.values = { ...header.values, enable: false, title: "" };
    }
  }
  return next;
};

// The tile stores the Instant BI report model in several places. Theme each
// copy through the hreport bridge so a later rebuild keeps the palette.
const applyThemeToFile = (file, themeRef) => {
  if (!isObject(file)) return file;
  const next = { ...file };
  if (isObject(next.report_model)) {
    next.report_model = applyDashboardThemeToReportModel(
      next.report_model,
      themeRef
    );
  }
  const chatModel = next.instant_item?.chat_response?.report_model;
  if (isObject(chatModel)) {
    next.instant_item = {
      ...next.instant_item,
      chat_response: {
        ...next.instant_item.chat_response,
        report_model: applyDashboardThemeToReportModel(chatModel, themeRef),
      },
    };
  }
  return next;
};

const applyThemeToItem = (item, theme, themeRef) => {
  const next = {
    ...item,
    ...(Array.isArray(item.gridItemConfig)
      ? {
        gridItemConfig: applyThemeToConfig(
          item.gridItemConfig,
          theme,
          itemHasNoHeader(item)
        ),
      }
      : {}),
  };
  if (isObject(item.report_model)) {
    next.report_model = applyDashboardThemeToReportModel(
      item.report_model,
      themeRef
    );
  }
  if (isObject(item.reportInfo)) {
    next.reportInfo = {
      ...item.reportInfo,
      ...(isObject(item.reportInfo.file)
        ? { file: applyThemeToFile(item.reportInfo.file, themeRef) }
        : {}),
    };
  }
  if (Array.isArray(item.children) && item.children.length) {
    next.children = item.children.map((child) =>
      applyThemeToItem(child, theme, themeRef)
    );
  }
  return next;
};

/**
 * Apply a catalog theme to both the dashboard settings and the per-tile config.
 * This is what makes the Theme dropdown visible immediately in the designer.
 */
export const applyDashboardThemeToDesigner = ({
  gridSettings = [],
  gridItemsData = [],
  themeRef,
} = {}) => {
  const theme = resolveDashboardTheme(themeRef);
  if (!theme) {
    return { gridSettings, gridItemsData };
  }

  const nextGridSettings = (gridSettings || []).map((entry) => {
    const themeValues = theme[entry?.key];
    if (!isObject(themeValues)) return entry;
    return {
      ...entry,
      values: mergeThemeValues(entry.values, themeValues),
    };
  });
  // Ensure older dashboards without these groups still receive the theme.
  Object.entries(theme).forEach(([key, themeValues]) => {
    if (!isObject(themeValues)) return;
    if (nextGridSettings.some((entry) => entry?.key === key)) return;
    nextGridSettings.push({ key, values: { ...themeValues } });
  });

  return {
    gridSettings: nextGridSettings,
    gridItemsData: (gridItemsData || []).map((item) =>
      applyThemeToItem(item, theme, themeRef)
    ),
  };
};

// Chrome groups a catalog theme owns. Everything else is left untouched.
const THEME_CHROME_KEYS = ["header", "border", "background", "shadow"];

const cloneValue = (value) => JSON.parse(JSON.stringify(value));

const chromeDefaults = (constants = []) =>
  new Map(
    constants
      .filter((entry) => THEME_CHROME_KEYS.includes(entry?.key))
      .map((entry) => [entry.key, cloneValue(entry.values)])
  );

const resetThemeInConfig = (gridItemConfig, defaults, noHeader = false) => {
  const next = (Array.isArray(gridItemConfig) ? gridItemConfig : []).map((entry) =>
    defaults.has(entry?.key)
      ? { ...entry, values: cloneValue(defaults.get(entry.key)) }
      : entry
  );
  if (noHeader) {
    const header = next.find((entry) => entry?.key === "header");
    if (header) {
      header.values = { ...header.values, enable: false, title: "" };
    }
  }
  return next;
};

const resetThemeInFile = (file) => {
  if (!isObject(file)) return file;
  const next = { ...file };
  if (isObject(next.report_model)) {
    next.report_model = clearDashboardThemeFromReportModel(next.report_model);
  }
  const chatModel = next.instant_item?.chat_response?.report_model;
  if (isObject(chatModel)) {
    next.instant_item = {
      ...next.instant_item,
      chat_response: {
        ...next.instant_item.chat_response,
        report_model: clearDashboardThemeFromReportModel(chatModel),
      },
    };
  }
  return next;
};

const resetThemeInItem = (item, defaults) => {
  const next = {
    ...item,
    ...(Array.isArray(item.gridItemConfig)
      ? {
        gridItemConfig: resetThemeInConfig(
          item.gridItemConfig,
          defaults,
          itemHasNoHeader(item)
        ),
      }
      : {}),
  };
  if (isObject(item.report_model)) {
    next.report_model = clearDashboardThemeFromReportModel(item.report_model);
  }
  if (isObject(item.reportInfo)) {
    next.reportInfo = {
      ...item.reportInfo,
      ...(isObject(item.reportInfo.file)
        ? { file: resetThemeInFile(item.reportInfo.file) }
        : {}),
    };
  }
  if (Array.isArray(item.children) && item.children.length) {
    next.children = item.children.map((child) =>
      resetThemeInItem(child, defaults)
    );
  }
  return next;
};

/**
 * Put the dashboard back to its unthemed defaults when "None" is selected.
 * Restores the chrome groups and removes the palette from tile report models.
 */
export const resetDashboardThemeInDesigner = ({
  gridSettings = [],
  gridItemsData = [],
} = {}) => {
  const settingsDefaults = chromeDefaults(gridSettingsConstants);
  const itemDefaults = chromeDefaults(gridItemConfigConstants);
  return {
    gridSettings: (gridSettings || []).map((entry) =>
      settingsDefaults.has(entry?.key)
        ? { ...entry, values: cloneValue(settingsDefaults.get(entry.key)) }
        : entry
    ),
    gridItemsData: (gridItemsData || []).map((item) =>
      resetThemeInItem(item, itemDefaults)
    ),
  };
};
