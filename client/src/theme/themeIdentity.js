import { normalizeId } from "./themeConfig";

/**
 * Identity used for theme resolution, built ONLY from the session the
 * application already loads (applicationSettings -> userData.user):
 *
 *   userId          user.name           (unique within an organization)
 *   organizationId  user.organization   ("" / null = default organization)
 *   roles           user.roles          (kept for future role assignments)
 *
 * The session exposes no numeric ids, so the (organizationId, userId) pair is
 * the identity key. Administrators see the same values in User Management
 * (user.name / user.orgName), which lets organization admins address users.
 */

export const ROLE_ADMIN = "ROLE_ADMIN";

export function normalizeThemeIdentity(user) {
  const userId = normalizeId(user?.name);
  if (!userId) return null;
  const roles = Array.isArray(user?.roles) ? user.roles.filter((r) => typeof r === "string") : [];
  const organizationId = normalizeId(user?.organization);
  const isAdmin = roles.includes(ROLE_ADMIN);
  return {
    userId,
    organizationId,
    roles,
    isAdmin,
    // Same rule as the Admin tabs: an administrator without organization.
    isSuperAdmin: isAdmin && !organizationId,
  };
}

export const identityKey = (identity) =>
  identity ? `${identity.organizationId || ""}::${identity.userId}` : "";

/* Permission helpers. They mirror the existing admin model (who sees the
 * Admin pages and which organization they administer); they add no new
 * authorization and are enforced again by a backend in the future. */

export const canManageThemes = (identity) => Boolean(identity?.isAdmin);
export const canManageGlobalDefaults = (identity) => Boolean(identity?.isSuperAdmin);
export const canManageOrganization = (identity, organizationId) =>
  Boolean(identity?.isAdmin) &&
  Boolean(normalizeId(organizationId)) &&
  (identity.isSuperAdmin || identity.organizationId === normalizeId(organizationId));
/** Organization admins assign within their organization; super admins within any. */
export const canAssignUserTheme = (identity, organizationId) =>
  Boolean(identity?.isAdmin) && (identity.isSuperAdmin || identity.organizationId === normalizeId(organizationId));
/**
 * Custom themes are owned by the organization that created them (null =
 * global), or by the one user who created them for themselves.
 */
export const canEditTheme = (identity, theme) => {
  if (!identity || !theme || theme.builtIn) return false;
  if (identity.isSuperAdmin) return true;
  if ((theme.ownerOrganizationId || null) !== identity.organizationId) return false;
  return theme.ownerUserId ? theme.ownerUserId === identity.userId : identity.isAdmin;
};
