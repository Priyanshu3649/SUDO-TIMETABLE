import type { AuthRole } from "./auth-types";

export type Permission =
  "manage:school" | "manage:users" | "view:analytics" | "view:schedule";

export type RbacPermissionAction =
  | "view"
  | "create"
  | "edit"
  | "delete"
  | "approve"
  | "publish"
  | "export";

export type RbacOverrideActions = Partial<Record<RbacPermissionAction, boolean>>;
/** Module name → per-action override. `true` = Allow, `false` = Deny, absent = Inherit. */
export type RbacOverrideMap = Record<string, RbacOverrideActions>;

const rolePermissions: Record<AuthRole, Permission[]> = {
  Admin: ["manage:school", "view:analytics", "view:schedule"],
  PersonalTeacher: ["view:schedule"],
  PlatformAdmin: ["manage:school", "manage:users", "view:analytics", "view:schedule"],
  Principal: ["view:analytics", "view:schedule"],
  SchoolAdmin: ["manage:school", "view:analytics", "view:schedule"],
  SchoolOwner: ["manage:school", "manage:users", "view:analytics", "view:schedule"],
  SuperAdmin: ["manage:school", "manage:users", "view:analytics", "view:schedule"],
  Teacher: ["view:schedule"],
  VicePrincipal: ["view:analytics", "view:schedule"],
  Student: ["view:schedule"],
  Parent: ["view:schedule"],
};

export const hasRole = (
  role: AuthRole | null | undefined,
  allowedRoles: AuthRole[],
): boolean => Boolean(role && allowedRoles.includes(role));

export const hasPermission = (
  role: AuthRole | null | undefined,
  permission: Permission,
): boolean => Boolean(role && rolePermissions[role].includes(permission));

export const isAdminRole = (role: AuthRole | null | undefined): boolean =>
  hasRole(role, ["SchoolAdmin", "SchoolOwner", "Admin", "SuperAdmin"]);

export const isPlatformAdminRole = (role: AuthRole | null | undefined): boolean =>
  hasRole(role, ["PlatformAdmin", "SuperAdmin"]);

/**
 * Resolves a granular module/action permission by combining the role default
 * with per-user RBAC overrides. Mirrors the backend `requirePermission`
 * middleware so the UI hides exactly what the API would reject:
 *  - explicit `false` → Deny (always denies, even for admins)
 *  - explicit `true`  → Allow
 *  - absent           → Inherit (fall back to the role default)
 */
export const hasModulePermission = (
  role: AuthRole | null | undefined,
  module: string,
  action: RbacPermissionAction,
  overrides: RbacOverrideMap = {},
): boolean => {
  const decision = overrides[module]?.[action];

  if (decision === false) {
    return false;
  }

  if (decision === true) {
    return true;
  }

  if (!role) {
    return false;
  }

  if (action === "view") {
    return true;
  }

  return isAdminRole(role) || isPlatformAdminRole(role);
};

