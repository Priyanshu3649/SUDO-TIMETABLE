import type { AuthRole } from "@/features/auth/auth-types";

import type { SchoolMembership } from "./school-types";

export const schoolMembershipsQueryKey = (userId: string | undefined) =>
  ["schools", "mine", userId ?? "unauthenticated"] as const;

export const shouldLoadSchoolMemberships = (
  authStatus: "loading" | "authenticated" | "unauthenticated",
): boolean => authStatus === "authenticated";

export const resolveActiveSchoolId = (
  savedSchoolId: string | null,
  memberships: SchoolMembership[],
): string | null => {
  if (memberships.length === 0) return null;
  // No saved preference → auto-select first (covers Teacher/SchoolAdmin single-school login)
  if (!savedSchoolId) {
    return memberships[0]?.schoolId ?? null;
  }
  // Saved ID is valid → keep it
  if (memberships.some((m) => m.schoolId === savedSchoolId)) {
    return savedSchoolId;
  }
  // Saved ID is not in memberships → return null so context can re-resolve
  return null;
};

export const getWorkspaceRole = (
  activeSchoolId: string | null,
  activeMembership: SchoolMembership | null,
  userRole: AuthRole | null | undefined,
): AuthRole | null | undefined =>
  activeSchoolId ? activeMembership?.role : userRole;
