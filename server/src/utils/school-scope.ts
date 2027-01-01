import type { Request } from "express";

import { getPrisma } from "../config/prisma.js";
import { databaseIdSchema } from "../database/database.schemas.js";
import { ApiError } from "./api-error.js";

export type SchoolScope = {
  ownerId?: string | null;
  schoolId: string | null;
};

export type SchoolRole =
  | "SchoolOwner"
  | "SchoolAdmin"
  | "Teacher"
  | "Principal"
  | "VicePrincipal"
  | "Student"
  | "Parent";
export type WorkspaceRole = SchoolRole | "PersonalTeacher";
export const emptyUuid = "00000000-0000-4000-8000-000000000000";

export const getSchoolScopeFromRequest = (request: Request): SchoolScope => {
  const rawSchoolId = request.header("x-school-id");

  if (!rawSchoolId) {
    return { ownerId: request.auth?.userId ?? null, schoolId: null };
  }

  return { ownerId: null, schoolId: databaseIdSchema.parse(rawSchoolId) };
};

export const createWorkspaceWhere = (scope: SchoolScope) =>
  scope.schoolId
    ? { schoolId: scope.schoolId }
    : { ownerId: scope.ownerId ?? emptyUuid };

/**
 * Platform-level roles that may operate on every school without an explicit
 * `SchoolMembership`. These accounts are granted unrestricted read/write access
 * to all tenant data (see docs/PRD.md — default Super Admin accounts).
 */
const platformSuperRoles: readonly string[] = ["SuperAdmin", "PlatformAdmin"];

export const requireSchoolMembership = async ({
  allowedRoles,
  schoolId,
  userId,
}: {
  allowedRoles?: SchoolRole[];
  schoolId: string;
  userId: string;
}) => {
  const prisma = await getPrisma();
  const membership = await prisma.schoolMembership.findUnique({
    where: {
      schoolId_userId: {
        schoolId,
        userId,
      },
    },
  });

  if (!membership) {
    const user = await prisma.user.findUnique({
      select: { role: true },
      where: { id: userId },
    });

    if (user && platformSuperRoles.includes(user.role)) {
      return {
        createdAt: new Date(),
        id: emptyUuid,
        role: "SchoolOwner" as SchoolRole,
        schoolId,
        updatedAt: new Date(),
        userId,
      };
    }

    throw new ApiError(403, "SCHOOL_FORBIDDEN", "You do not belong to this school.");
  }

  if (allowedRoles && !allowedRoles.includes(membership.role)) {
    throw new ApiError(403, "SCHOOL_FORBIDDEN", "Your school role cannot perform this action.");
  }

  return membership;
};

export const requireWorkspaceWriteAccess = async ({
  allowedRoles = ["SchoolOwner", "SchoolAdmin"],
  schoolId,
  userId,
}: {
  allowedRoles?: SchoolRole[];
  schoolId: string | null;
  userId: string;
}) => {
  if (!schoolId) {
    if (!userId) {
      throw new ApiError(401, "AUTH_REQUIRED", "Authentication is required.");
    }

    return null;
  }

  return requireSchoolMembership({
    allowedRoles,
    schoolId,
    userId,
  });
};

export const resolveWorkspaceRole = async ({
  schoolId,
  userId,
}: {
  schoolId: string | null;
  userId: string;
}): Promise<WorkspaceRole> => {
  if (!schoolId) {
    return "PersonalTeacher";
  }

  const membership = await requireSchoolMembership({
    schoolId,
    userId,
  });

  return membership.role;
};

export const assertSameSchool = (
  actualSchoolId: string | null,
  scope: SchoolScope,
): void => {
  if (actualSchoolId !== scope.schoolId) {
    throw new ApiError(404, "TENANT_RESOURCE_NOT_FOUND", "Resource was not found.");
  }
};

/**
 * Fetches a tenant-scoped record and asserts it belongs to the active school
 * scope. Returns 404 (not 403) when the record is missing or belongs to another
 * tenant so cross-tenant ids cannot be probed.
 */
export const requireScopedResource = async <T extends { schoolId: string | null }>(
  lookup: () => Promise<T | null>,
  scope: SchoolScope,
): Promise<T> => {
  const record = await lookup();

  if (!record) {
    throw new ApiError(404, "TENANT_RESOURCE_NOT_FOUND", "Resource was not found.");
  }

  assertSameSchool(record.schoolId, scope);

  return record;
};

export const assertSameWorkspace = (
  actual: { ownerId?: string | null; schoolId: string | null },
  scope: SchoolScope,
): void => {
  if (actual.schoolId !== scope.schoolId) {
    throw new ApiError(404, "TENANT_RESOURCE_NOT_FOUND", "Resource was not found.");
  }

  if (!scope.schoolId && actual.ownerId !== scope.ownerId) {
    throw new ApiError(404, "TENANT_RESOURCE_NOT_FOUND", "Resource was not found.");
  }
};
