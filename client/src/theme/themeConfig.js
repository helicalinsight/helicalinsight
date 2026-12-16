import { BUILT_IN_SYSTEM_THEMES, DEFAULT_SYSTEM_THEME_ID, isBuiltInThemeId } from "./presets";
import { dataThemeIdFor } from "./branding";
import { BUILT_IN_CHART_THEMES, DEFAULT_CHART_THEME_ID, isBuiltInChartThemeId, validateChartTheme } from "./chartThemes";
import { chartThemeFromLegacy, generateThemeId, validateTheme } from "./themeIO";
import { generateUniqueThemeSlug } from "./themeRouting";

/**
 * Theme configuration contract (schema version 2).
 *
 * This is the JSON document a theme repository loads and saves. It is the
 * same shape a future backend API is expected to return / accept, so the
 * local adapter and an API adapter can share every function in this file.
 *
 * {
 *   schemaVersion: 2,
 *   globalDefaults: { systemThemeId, chartThemeId, followBrandingTheme, overrideReportPalettes },
 *     // overrideReportPalettes (optional, default false): the Data Theme's
 *     // palette also replaces palettes chosen inside reports / dashboards.
 *   systemThemes: [ <custom System Theme> ],     // built-ins are not stored
 *   chartThemes:  [ <custom Chart Theme> ],
 *   organizations: {
 *     <organizationId>: { organizationId, defaultSystemThemeId, defaultChartThemeId, followBrandingTheme, allowUserOverride }
 *     // allowUserOverride (optional, default true): false makes the
 *     // organization's System Theme mandatory for its users.
 *   },
 *   users: {
 *     <userKey>: { userId, organizationId, personalSystemThemeId, personalChartThemeId, followBrandingTheme }
 *   },
 *     // followBrandingTheme: true = the Data Theme is the one that belongs to
 *     // the System Theme in effect; false = the chart theme id next to it;
 *     // null (organizations, users) = nothing chosen, the next level decides.
 *   assignments: [
 *     { assignmentId, scope: "USER" | "ORGANIZATION" | "ROLE", organizationId,
 *       userId, roleId, themeType: "SYSTEM" | "CHART", themeId, isActive,
 *       createdAt, updatedAt }
 *   ],
 *   updatedAt
 * }
 *
 * A custom System Theme is { id, name, base, paletteId?, dataThemeId, colors
 * (primary, secondary, tertiary, surfaceBg, ...), appearance, ownerOrganizationId, ownerUserId?,
 * createdAt, updatedAt }. Its scope follows from the owner fields: both empty
 * = application, organization only = organization, with ownerUserId = that
 * user's own. What applies to whom is not stored on the theme but in
 * globalDefaults, organizations, users and assignments above.
 *
 * organizationId / userId are the values the application session already
 * exposes (user.organization and user.name); nothing here invents ids. The
 * default organization (super administrators) has organizationId null and
 * uses the global defaults.
 */

export const THEME_CONFIG_SCHEMA_VERSION = 2;

export const THEME_TYPES = Object.freeze({ SYSTEM: "SYSTEM", CHART: "CHART" });
export const ASSIGNMENT_SCOPES = Object.freeze({ ORGANIZATION: "ORGANIZATION", USER: "USER", ROLE: "ROLE" });

/** Passed instead of a Data Theme id: "Follow Branding Theme". */
export const FOLLOW_BRANDING = "follow-branding";

/** Stored fields for a Data Theme choice: an id, FOLLOW_BRANDING or null (no choice). */
const chartChoice = (field, themeId, none = null) =>
  themeId === FOLLOW_BRANDING
    ? { [field]: none, followBrandingTheme: true }
    : { [field]: idOrNull(themeId) || none, followBrandingTheme: idOrNull(themeId) ? false : null };

export const isThemeType = (value) => value === THEME_TYPES.SYSTEM || value === THEME_TYPES.CHART;

const MAX_THEMES_PER_TYPE = 200;
const MAX_ASSIGNMENTS = 5000;
const MAX_ID_LENGTH = 200;

/** Ids are strings from the session / backend; empty and "Null" mean "none". */
export function normalizeId(value) {
  if (value === null || value === undefined) return null;
  const text = String(value).trim();
  if (!text || text === "Null" || text === "null" || text === "undefined") return null;
  return text.slice(0, MAX_ID_LENGTH);
}

/** Storage key of a user entry: organization and user stay separate fields. */
export const userKey = (organizationId, userId) =>
  `${encodeURIComponent(normalizeId(organizationId) || "")}::${encodeURIComponent(normalizeId(userId) || "")}`;

export function createDefaultThemeConfig() {
  return {
    schemaVersion: THEME_CONFIG_SCHEMA_VERSION,
    globalDefaults: { systemThemeId: DEFAULT_SYSTEM_THEME_ID, chartThemeId: DEFAULT_CHART_THEME_ID, followBrandingTheme: true, overrideReportPalettes: false },
    systemThemes: [],
    chartThemes: [],
    organizations: {},
    users: {},
    assignments: [],
    updatedAt: null,
  };
}

const builtInIds = (themeType) =>
  (themeType === THEME_TYPES.CHART ? BUILT_IN_CHART_THEMES : BUILT_IN_SYSTEM_THEMES).map((t) => t.id);

export const isBuiltInId = (themeType, id) =>
  themeType === THEME_TYPES.CHART ? isBuiltInChartThemeId(id) : isBuiltInThemeId(id);

export const themeListKey = (themeType) => (themeType === THEME_TYPES.CHART ? "chartThemes" : "systemThemes");

function normalizeThemeList(list, themeType) {
  const seen = new Set(builtInIds(themeType));
  const validate =
    themeType === THEME_TYPES.CHART
      ? (entry) => validateChartTheme(entry, { requireName: false }).theme
      : (entry) => validateTheme(entry, { requireName: false }).theme;
  const normalized = (Array.isArray(list) ? list : [])
    .filter((entry) => entry && typeof entry === "object" && typeof entry.id === "string" && entry.id)
    .slice(0, MAX_THEMES_PER_TYPE)
    .map(validate)
    .filter((theme) => theme && !seen.has(theme.id) && seen.add(theme.id));

  if (themeType !== THEME_TYPES.SYSTEM) return normalized;

  const assigned = [];
  normalized.forEach((theme) => {
    const slug = generateUniqueThemeSlug(theme.slug || theme.name, assigned);
    assigned.push(theme.slug === slug ? theme : { ...theme, slug });
  });
  return assigned;
}

function idOrNull(value) {
  return typeof value === "string" && value ? value.slice(0, MAX_ID_LENGTH) : null;
}

function normalizeOrganizations(raw) {
  const out = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  Object.values(raw).forEach((entry) => {
    const organizationId = normalizeId(entry?.organizationId);
    if (!organizationId) return;
    out[organizationId] = {
      organizationId,
      defaultSystemThemeId: idOrNull(entry.defaultSystemThemeId),
      ...chartChoice("defaultChartThemeId", entry.followBrandingTheme === true ? FOLLOW_BRANDING : entry.defaultChartThemeId),
      allowUserOverride: entry.allowUserOverride !== false,
    };
  });
  return out;
}

function normalizeUsers(raw) {
  const out = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  Object.values(raw).forEach((entry) => {
    const userId = normalizeId(entry?.userId);
    if (!userId) return;
    const organizationId = normalizeId(entry.organizationId);
    out[userKey(organizationId, userId)] = {
      userId,
      organizationId,
      personalSystemThemeId: idOrNull(entry.personalSystemThemeId),
      ...chartChoice("personalChartThemeId", entry.followBrandingTheme === true ? FOLLOW_BRANDING : entry.personalChartThemeId),
    };
  });
  return out;
}

export function normalizeAssignment(entry) {
  if (!entry || typeof entry !== "object") return null;
  const scope = Object.values(ASSIGNMENT_SCOPES).includes(entry.scope) ? entry.scope : null;
  const themeType = isThemeType(entry.themeType) ? entry.themeType : null;
  const themeId = idOrNull(entry.themeId);
  if (!scope || !themeType || !themeId) return null;
  const assignment = {
    assignmentId: idOrNull(entry.assignmentId) || generateThemeId("assignment"),
    scope,
    organizationId: normalizeId(entry.organizationId),
    userId: normalizeId(entry.userId),
    roleId: normalizeId(entry.roleId),
    themeType,
    themeId,
    isActive: entry.isActive !== false,
    createdAt: typeof entry.createdAt === "string" ? entry.createdAt : null,
    updatedAt: typeof entry.updatedAt === "string" ? entry.updatedAt : null,
  };
  if (scope === ASSIGNMENT_SCOPES.USER && !assignment.userId) return null;
  if (scope === ASSIGNMENT_SCOPES.ROLE && !assignment.roleId) return null;
  if (scope === ASSIGNMENT_SCOPES.ORGANIZATION && !assignment.organizationId) return null;
  return assignment;
}

/** v1 (frontend-only, one theme list with embedded chart palettes). */
function migrateV1(raw) {
  const config = createDefaultThemeConfig();
  const legacyThemes = Array.isArray(raw.customThemes) ? raw.customThemes : [];
  config.systemThemes = normalizeThemeList(legacyThemes, THEME_TYPES.SYSTEM);
  const chartByLegacyId = {};
  legacyThemes.forEach((legacy) => {
    const chartTheme = chartThemeFromLegacy(legacy);
    if (chartTheme && typeof legacy?.id === "string") {
      config.chartThemes.push(chartTheme);
      chartByLegacyId[legacy.id] = chartTheme.id;
    }
  });
  const active = typeof raw.activeThemeId === "string" ? raw.activeThemeId : null;
  if (active && (isBuiltInThemeId(active) || config.systemThemes.some((t) => t.id === active))) {
    // v1 had one browser-wide active theme; keep that look as the global default.
    config.globalDefaults.systemThemeId = active;
  }
  if (active && chartByLegacyId[active]) {
    config.globalDefaults.chartThemeId = chartByLegacyId[active];
    config.globalDefaults.followBrandingTheme = false;
  }
  return config;
}

/**
 * Normalize anything read from storage (or a backend) into a valid config.
 * Returns { config, status } where status is "ok", "migrated", "reset"
 * (unreadable input) or "unsupported" (newer schema; defaults returned).
 */
export function normalizeThemeConfig(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { config: createDefaultThemeConfig(), status: raw == null ? "ok" : "reset" };
  }
  const version = Number(raw.schemaVersion);
  if (!raw.schemaVersion && (raw.version === 1 || Array.isArray(raw.customThemes) || raw.activeThemeId)) {
    return { config: migrateV1(raw), status: "migrated" };
  }
  if (Number.isFinite(version) && version > THEME_CONFIG_SCHEMA_VERSION) {
    return { config: createDefaultThemeConfig(), status: "unsupported" };
  }
  const config = createDefaultThemeConfig();
  config.systemThemes = normalizeThemeList(raw.systemThemes, THEME_TYPES.SYSTEM);
  config.chartThemes = normalizeThemeList(raw.chartThemes, THEME_TYPES.CHART);
  const chartThemeId = idOrNull(raw.globalDefaults?.chartThemeId) || DEFAULT_CHART_THEME_ID;
  const follow = raw.globalDefaults?.followBrandingTheme;
  config.globalDefaults = {
    systemThemeId: idOrNull(raw.globalDefaults?.systemThemeId) || DEFAULT_SYSTEM_THEME_ID,
    chartThemeId,
    // Saved before the option existed: a Data Theme that was chosen is kept.
    followBrandingTheme: typeof follow === "boolean" ? follow : chartThemeId === DEFAULT_CHART_THEME_ID,
    overrideReportPalettes: raw.globalDefaults?.overrideReportPalettes === true,
  };
  config.organizations = normalizeOrganizations(raw.organizations);
  config.users = normalizeUsers(raw.users);
  config.assignments = (Array.isArray(raw.assignments) ? raw.assignments : [])
    .slice(0, MAX_ASSIGNMENTS)
    .map(normalizeAssignment)
    .filter(Boolean);
  config.updatedAt = typeof raw.updatedAt === "string" ? raw.updatedAt : null;
  return { config, status: "ok" };
}

/* ---------------------------------------------------------------------------
 * Pure mutations. Each returns a NEW config; none touches storage. Repository
 * adapters call these and persist the result (an API adapter may instead send
 * the equivalent request and reload).
 * ------------------------------------------------------------------------- */

const now = () => new Date().toISOString();
const touch = (config) => ({ ...config, updatedAt: now() });

/** Create or update a custom theme; built-in ids are rejected. */
export function upsertTheme(config, themeType, theme) {
  if (!isThemeType(themeType)) throw new Error("THEME_INVALID_TYPE");
  if (!theme || isBuiltInId(themeType, theme.id)) throw new Error("THEME_BUILT_IN_READ_ONLY");
  const { theme: valid, errors } =
    themeType === THEME_TYPES.CHART
      ? validateChartTheme(theme, { generateId: () => generateThemeId("chart") })
      : validateTheme(theme);
  if (!valid || errors.length) {
    const error = new Error("THEME_INVALID");
    error.details = errors;
    throw error;
  }
  const key = themeListKey(themeType);
  const existing = config[key].find((t) => t.id === valid.id);
  const stamp = now();
  const next = {
    ...valid,
    createdAt: existing?.createdAt || valid.createdAt || stamp,
    updatedAt: stamp,
  };
  // A custom System Theme belongs to its own Data Theme unless another one is named.
  if (themeType === THEME_TYPES.SYSTEM) {
    if (!next.dataThemeId || next.dataThemeId.startsWith(dataThemeIdFor(""))) {
      next.dataThemeId = dataThemeIdFor(next.id);
    }
    const nameChanged = existing && existing.name !== next.name;
    const slugSeed = nameChanged ? next.name : existing?.slug || next.slug || next.name;
    next.slug = generateUniqueThemeSlug(slugSeed, config[key], {
      excludeThemeId: existing ? existing.id : null,
    });
  }
  const list = existing ? config[key].map((t) => (t.id === next.id ? next : t)) : [...config[key], next];
  return touch({ ...config, [key]: list });
}

/** Delete a custom theme and every default, preference and assignment using it. */
export function removeTheme(config, themeType, themeId) {
  if (isBuiltInId(themeType, themeId)) throw new Error("THEME_BUILT_IN_READ_ONLY");
  const key = themeListKey(themeType);
  const next = clearThemeReferences({ ...config, [key]: config[key].filter((t) => t.id !== themeId) }, themeType, themeId);
  // The Data Theme that belongs to a System Theme goes with it.
  return touch(themeType === THEME_TYPES.SYSTEM ? clearThemeReferences(next, THEME_TYPES.CHART, dataThemeIdFor(themeId)) : next);
}

function clearThemeReferences(config, themeType, themeId) {
  const chart = themeType === THEME_TYPES.CHART;
  const orgField = chart ? "defaultChartThemeId" : "defaultSystemThemeId";
  const userField = chart ? "personalChartThemeId" : "personalSystemThemeId";
  const globalField = chart ? "chartThemeId" : "systemThemeId";
  const clearOrg = (entries, field) =>
    Object.fromEntries(
      Object.entries(entries).map(([k, v]) => [
        k,
        v[field] === themeId ? { ...v, ...(chart ? chartChoice(field, null) : { [field]: null }) } : v,
      ])
    );
  const base = config.globalDefaults[globalField] === themeId ? setGlobalDefault(config, themeType, null) : config;
  return {
    ...base,
    organizations: clearOrg(config.organizations, orgField),
    users: clearOrg(config.users, userField),
    assignments: config.assignments.filter((a) => !(a.themeType === themeType && a.themeId === themeId)),
  };
}

/** themeId null = the built-in default (for Data: follow the Branding theme). */
export function setGlobalDefault(config, themeType, themeId) {
  const changes =
    themeType === THEME_TYPES.CHART
      ? chartChoice("chartThemeId", themeId || FOLLOW_BRANDING, DEFAULT_CHART_THEME_ID)
      : { systemThemeId: idOrNull(themeId) || DEFAULT_SYSTEM_THEME_ID };
  return touch({ ...config, globalDefaults: { ...config.globalDefaults, ...changes } });
}

/** Whether the Data Theme palette also replaces report / dashboard palettes. */
export function setReportPaletteOverride(config, enabled) {
  return touch({ ...config, globalDefaults: { ...config.globalDefaults, overrideReportPalettes: enabled === true } });
}

const updateOrganization = (config, orgId, changes) => {
  const current = config.organizations[orgId] || {
    organizationId: orgId,
    defaultSystemThemeId: null,
    defaultChartThemeId: null,
    followBrandingTheme: null,
    allowUserOverride: true,
  };
  return touch({ ...config, organizations: { ...config.organizations, [orgId]: { ...current, ...changes } } });
};

/** themeId null clears the organization's default (falls back to global). */
export function setOrganizationDefault(config, organizationId, themeType, themeId) {
  const orgId = normalizeId(organizationId);
  if (!orgId) throw new Error("THEME_ORGANIZATION_REQUIRED");
  return updateOrganization(
    config,
    orgId,
    themeType === THEME_TYPES.CHART ? chartChoice("defaultChartThemeId", themeId) : { defaultSystemThemeId: idOrNull(themeId) }
  );
}

/** false: every user of the organization gets its System Theme. */
export function setOrganizationUserOverride(config, organizationId, allowed) {
  const orgId = normalizeId(organizationId);
  if (!orgId) throw new Error("THEME_ORGANIZATION_REQUIRED");
  return updateOrganization(config, orgId, { allowUserOverride: allowed !== false });
}

export const allowsUserOverride = (config, organizationId) =>
  config?.organizations?.[normalizeId(organizationId)]?.allowUserOverride !== false;

/** themeId null clears the personal selection. */
export function setUserPreference(config, organizationId, userId, themeType, themeId) {
  const uid = normalizeId(userId);
  if (!uid) throw new Error("THEME_USER_REQUIRED");
  const orgId = normalizeId(organizationId);
  const key = userKey(orgId, uid);
  const changes =
    themeType === THEME_TYPES.CHART ? chartChoice("personalChartThemeId", themeId) : { personalSystemThemeId: idOrNull(themeId) };
  const current = config.users[key] || {
    userId: uid,
    organizationId: orgId,
    personalSystemThemeId: null,
    personalChartThemeId: null,
    followBrandingTheme: null,
  };
  return touch({ ...config, users: { ...config.users, [key]: { ...current, ...changes } } });
}

const sameUserAssignment = (a, orgId, uid, themeType) =>
  a.scope === ASSIGNMENT_SCOPES.USER && a.organizationId === orgId && a.userId === uid && a.themeType === themeType;

/** Organization-admin assignment of a theme to one user (replaces any previous one). */
export function setUserAssignment(config, { organizationId, userId, themeType, themeId }) {
  const uid = normalizeId(userId);
  if (!uid) throw new Error("THEME_USER_REQUIRED");
  if (!isThemeType(themeType) || !idOrNull(themeId)) throw new Error("THEME_INVALID");
  const orgId = normalizeId(organizationId);
  const existing = config.assignments.find((a) => sameUserAssignment(a, orgId, uid, themeType));
  const stamp = now();
  const assignment = normalizeAssignment({
    assignmentId: existing?.assignmentId,
    scope: ASSIGNMENT_SCOPES.USER,
    organizationId: orgId,
    userId: uid,
    roleId: null,
    themeType,
    themeId,
    isActive: true,
    createdAt: existing?.createdAt || stamp,
    updatedAt: stamp,
  });
  return touch({
    ...config,
    assignments: [...config.assignments.filter((a) => !sameUserAssignment(a, orgId, uid, themeType)), assignment],
  });
}

export function removeUserAssignment(config, { organizationId, userId, themeType }) {
  const orgId = normalizeId(organizationId);
  const uid = normalizeId(userId);
  return touch({
    ...config,
    assignments: config.assignments.filter((a) => !sameUserAssignment(a, orgId, uid, themeType)),
  });
}

/** Back to the built-in defaults; custom themes are kept unless asked. */
export function resetConfiguration(config, { clearCustomThemes = false } = {}) {
  const fresh = createDefaultThemeConfig();
  return touch({
    ...fresh,
    systemThemes: clearCustomThemes ? [] : config.systemThemes,
    chartThemes: clearCustomThemes ? [] : config.chartThemes,
  });
}

/** Clear one organization's defaults and the user assignments made in it. */
export function resetOrganization(config, organizationId) {
  const orgId = normalizeId(organizationId);
  if (!orgId) throw new Error("THEME_ORGANIZATION_REQUIRED");
  const organizations = { ...config.organizations };
  delete organizations[orgId];
  return touch({
    ...config,
    organizations,
    assignments: config.assignments.filter((a) => a.organizationId !== orgId),
  });
}
