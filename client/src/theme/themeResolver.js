import { BUILT_IN_SYSTEM_THEMES, DEFAULT_SYSTEM_THEME_ID } from "./presets";
import { BUILT_IN_CHART_THEMES, DEFAULT_CHART_THEME_ID } from "./chartThemes";
import { ASSIGNMENT_SCOPES, FOLLOW_BRANDING, THEME_TYPES, allowsUserOverride, normalizeId, userKey } from "./themeConfig";
import { dataThemeOf } from "./branding";

/**
 * Central theme resolution. Pure functions: (config, identity) -> theme.
 * Nothing else in the application decides which theme applies.
 *
 * System and Chart Themes are resolved with the same order. A Chart step can
 * also answer "follow Branding" (the default); the Chart Theme is then the one
 * that belongs to the System Theme in effect for the same user:
 *
 *   1. "userAssignment"  organization-admin assignment to the signed-in user
 *   2. "personal"        the user's own selection
 *   3. "roleAssignment"  a theme assigned to one of the user's roles (stored
 *                        assignments with scope "ROLE"; no screen creates them yet)
 *   4. "organization"    the signed-in organization's default
 *   5. "global"          application-wide default
 *   (6. built-in Light / Default if everything above is missing or invalid)
 *
 * When an organization switches off user overrides, its System Theme is
 * mandatory: steps 1-3 are skipped for its users. Of the Chart steps only the
 * user's own choice (2) is skipped, so that Data keeps to the same policy.
 *
 * A step only wins when its theme exists AND is available to the user's
 * organization (built-in, global, or owned by that organization), so a
 * theme deleted or owned by another organization can never apply.
 * Without a userId (organization-only context) steps 1-2 are skipped. A theme
 * a user created for themselves is available to that user only.
 */

export const SOURCES = Object.freeze({
  USER_ASSIGNMENT: "userAssignment",
  PERSONAL: "personal",
  ORGANIZATION: "organization",
  GLOBAL: "global",
  FALLBACK: "fallback",
  ROLE_ASSIGNMENT: "roleAssignment",
});

const typeFields = (themeType) =>
  themeType === THEME_TYPES.CHART
    ? {
        list: "chartThemes",
        builtIns: BUILT_IN_CHART_THEMES,
        fallbackId: DEFAULT_CHART_THEME_ID,
        globalField: "chartThemeId",
        orgField: "defaultChartThemeId",
        userField: "personalChartThemeId",
      }
    : {
        list: "systemThemes",
        builtIns: BUILT_IN_SYSTEM_THEMES,
        fallbackId: DEFAULT_SYSTEM_THEME_ID,
        globalField: "systemThemeId",
        orgField: "defaultSystemThemeId",
        userField: "personalSystemThemeId",
      };

/**
 * Themes of one type an organization may use (null = default organization).
 * With a userId, also the ones that user created for themselves.
 */
export function getAvailableThemes(config, themeType, organizationId, userId = null) {
  const { list, builtIns } = typeFields(themeType);
  const orgId = normalizeId(organizationId);
  const custom = (config?.[list] || []).filter((theme) =>
    theme.ownerUserId
      ? theme.ownerUserId === userId && (theme.ownerOrganizationId || null) === orgId
      : !theme.ownerOrganizationId || theme.ownerOrganizationId === orgId
  );
  if (themeType !== THEME_TYPES.CHART) return [...builtIns, ...custom];
  // Every custom System Theme brings its Data Theme along.
  const derived = getAvailableThemes(config, THEME_TYPES.SYSTEM, organizationId, userId)
    .filter((theme) => !theme.builtIn)
    .map(dataThemeOf);
  return [...builtIns, ...custom, ...derived];
}

export const findAvailableTheme = (config, themeType, organizationId, themeId, userId = null) =>
  themeId ? getAvailableThemes(config, themeType, organizationId, userId).find((t) => t.id === themeId) || null : null;

/** The Data Theme that belongs to a System Theme. */
function linkedDataTheme(config, systemTheme, organizationId, userId) {
  return (
    findAvailableTheme(config, THEME_TYPES.CHART, organizationId, systemTheme.dataThemeId, userId) ||
    (systemTheme.builtIn ? null : dataThemeOf(systemTheme))
  );
}

/* Resolution steps. Each returns a candidate theme id, FOLLOW_BRANDING or null. */

const choiceOf = (entry, field, themeType) =>
  (themeType === THEME_TYPES.CHART && entry?.followBrandingTheme ? FOLLOW_BRANDING : entry?.[field]) || null;

export const userAssignmentStep = ({ config, identity, themeType }) => {
  if (!identity?.userId) return null;
  const match = (config.assignments || []).find(
    (a) =>
      a.isActive &&
      a.scope === ASSIGNMENT_SCOPES.USER &&
      a.themeType === themeType &&
      a.userId === identity.userId &&
      a.organizationId === (identity.organizationId || null)
  );
  return match ? match.themeId : null;
};
userAssignmentStep.source = SOURCES.USER_ASSIGNMENT;

export const personalStep = ({ config, identity, themeType }) => {
  if (!identity?.userId) return null;
  const entry = config.users?.[userKey(identity.organizationId, identity.userId)];
  return choiceOf(entry, typeFields(themeType).userField, themeType);
};
personalStep.source = SOURCES.PERSONAL;

export const organizationStep = ({ config, identity, themeType }) => {
  const orgId = identity?.organizationId || null;
  if (!orgId) return null;
  const entry = config.organizations?.[orgId];
  return choiceOf(entry, typeFields(themeType).orgField, themeType);
};
organizationStep.source = SOURCES.ORGANIZATION;

export const globalStep = ({ config, themeType }) =>
  choiceOf(config.globalDefaults, typeFields(themeType).globalField, themeType);
globalStep.source = SOURCES.GLOBAL;

/**
 * Role-based assignments (scope "ROLE"), for a backend that manages them.
 * When a user has several matching roles the first active assignment in
 * configuration order wins; the backend is expected to order them.
 */
export const roleAssignmentStep = ({ config, identity, themeType }) => {
  const roles = Array.isArray(identity?.roles) ? identity.roles : [];
  if (!roles.length) return null;
  const match = (config.assignments || []).find(
    (a) =>
      a.isActive &&
      a.scope === ASSIGNMENT_SCOPES.ROLE &&
      a.themeType === themeType &&
      roles.includes(a.roleId) &&
      (a.organizationId || null) === (identity.organizationId || null)
  );
  return match ? match.themeId : null;
};
roleAssignmentStep.source = SOURCES.ROLE_ASSIGNMENT;

export const DEFAULT_RESOLUTION_STEPS = Object.freeze([
  userAssignmentStep,
  personalStep,
  roleAssignmentStep,
  organizationStep,
  globalStep,
]);

/** Steps left when the organization's System Theme is mandatory. */
export const MANDATORY_RESOLUTION_STEPS = Object.freeze([organizationStep, globalStep]);

const stepsFor = (themeType, mandatory) => {
  if (!mandatory) return DEFAULT_RESOLUTION_STEPS;
  return themeType === THEME_TYPES.CHART
    ? DEFAULT_RESOLUTION_STEPS.filter((step) => step !== personalStep)
    : MANDATORY_RESOLUTION_STEPS;
};

/**
 * Resolve one theme type. Returns
 * { themeType, themeId, theme, source, organizationId, userId, followsBranding }.
 */
export function resolveEffectiveTheme(config, identity, themeType, { steps } = {}) {
  const { builtIns, fallbackId } = typeFields(themeType);
  const organizationId = identity?.organizationId || null;
  const context = { config: config || {}, identity: identity || null, themeType };
  const userId = identity?.userId || null;
  const order = steps || stepsFor(themeType, organizationId && !allowsUserOverride(config, organizationId));
  for (const step of order) {
    const themeId = step(context);
    const followsBranding = themeId === FOLLOW_BRANDING;
    const theme = followsBranding
      ? linkedDataTheme(context.config, resolveEffectiveTheme(config, identity, THEME_TYPES.SYSTEM).theme, organizationId, userId)
      : findAvailableTheme(context.config, themeType, organizationId, themeId, userId);
    if (theme) return { themeType, themeId: theme.id, theme, source: step.source, organizationId, userId, followsBranding };
  }
  const theme = builtIns.find((t) => t.id === fallbackId) || builtIns[0];
  return { themeType, themeId: theme.id, theme, source: SOURCES.FALLBACK, organizationId, userId, followsBranding: false };
}

/** Both theme types. */
export function resolveEffectiveThemes(config, identity, options) {
  return {
    system: resolveEffectiveTheme(config, identity, THEME_TYPES.SYSTEM, options),
    chart: resolveEffectiveTheme(config, identity, THEME_TYPES.CHART, options),
  };
}
