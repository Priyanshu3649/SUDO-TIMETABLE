import type { AuthRole } from "./auth-types";

/**
 * The three views a full-access account (Super Admin) can switch between.
 * Stored as `AuthRole` values so the existing navigation + guards can filter
 * against them without a second permission model.
 */
export const VIEW_ROLE_OPTIONS = ["SuperAdmin", "SchoolAdmin", "Teacher"] as const;

export type ViewRole = (typeof VIEW_ROLE_OPTIONS)[number];

export const VIEW_ROLE_LABELS: Record<ViewRole, string> = {
  SchoolAdmin: "Admin",
  SuperAdmin: "Super Admin",
  Teacher: "Teacher",
};

const viewRoleStorageKey = "school-scheduler-view-role";

export const isViewRole = (value: unknown): value is ViewRole =>
  typeof value === "string" && (VIEW_ROLE_OPTIONS as readonly string[]).includes(value);

export const readStoredViewRole = (): ViewRole | null => {
  const value = window.localStorage.getItem(viewRoleStorageKey);

  return isViewRole(value) ? value : null;
};

export const writeStoredViewRole = (role: ViewRole | null): void => {
  if (role) {
    window.localStorage.setItem(viewRoleStorageKey, role);
    return;
  }

  window.localStorage.removeItem(viewRoleStorageKey);
};

/** Only platform-level accounts may switch between the super admin / admin / teacher views. */
export const canSwitchView = (role: AuthRole | null | undefined): boolean =>
  role === "SuperAdmin" || role === "PlatformAdmin" || role === "Admin";
