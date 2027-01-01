import { z } from "zod";

import { getPrisma } from "../../config/prisma.js";
import { ApiError } from "../../utils/api-error.js";
import type { SchoolScope } from "../../utils/school-scope.js";

export const timetableVersionCreateSchema = z.object({
  classId: z.string().uuid().nullable().optional(),
  academicYear: z.string().trim().min(1).max(24),
  versionName: z.string().trim().min(1).max(120),
  bellScheduleId: z.string().uuid().nullable().optional(),
  effectiveFrom: z.coerce.date().nullable().optional(),
  effectiveTo: z.coerce.date().nullable().optional(),
  notes: z.string().trim().max(500).nullable().optional(),
});

type TransitionAction = "submit" | "approve" | "publish" | "archive" | "revert";

function requireSchool(scope: SchoolScope): string {
  if (!scope.schoolId) throw new ApiError(400, "SCHOOL_REQUIRED", "School context required.");
  return scope.schoolId;
}

export const timetableVersionsService = {
  list: async (scope: SchoolScope, classId?: string, academicYear?: string) => {
    const schoolId = requireSchool(scope);
    const prisma = await getPrisma();
    const where: Record<string, unknown> = { schoolId };
    if (classId) where.classId = classId;
    if (academicYear) where.academicYear = academicYear;
    return prisma.timetableVersion.findMany({ where, orderBy: { createdAt: "desc" } });
  },

  create: async (
    input: z.infer<typeof timetableVersionCreateSchema>,
    scope: SchoolScope,
  ) => {
    const schoolId = requireSchool(scope);
    const prisma = await getPrisma();
    const count = await prisma.timetableVersion.count({
      where: { schoolId, classId: input.classId ?? null, academicYear: input.academicYear },
    });
    return prisma.timetableVersion.create({
      data: { ...input, schoolId, versionNumber: count + 1, status: "Draft" },
    });
  },

  transition: async (id: string, action: TransitionAction, userId: string, scope: SchoolScope) => {
    const schoolId = requireSchool(scope);
    const prisma = await getPrisma();
    const version = await prisma.timetableVersion.findFirst({ where: { id, schoolId } });
    if (!version) throw new ApiError(404, "NOT_FOUND", "Timetable version not found.");

    type VersionStatus = "Draft" | "Generated" | "UnderReview" | "Approved" | "Published" | "Archived";

    const transitions: Record<
      TransitionAction,
      { from: VersionStatus[]; to: VersionStatus; extraData?: Record<string, unknown> }
    > = {
      submit: { from: ["Draft", "Generated"], to: "UnderReview" },
      approve: {
        from: ["UnderReview"],
        to: "Approved",
        extraData: { approvedAt: new Date(), approvedById: userId },
      },
      publish: {
        from: ["Approved"],
        to: "Published",
        extraData: { publishedAt: new Date(), publishedById: userId },
      },
      archive: { from: ["Published"], to: "Archived" },
      revert: { from: ["UnderReview", "Approved"], to: "Draft" },
    };

    const t = transitions[action];
    if (!t) throw new ApiError(400, "INVALID_ACTION", "Unknown action.");
    if (!t.from.includes(version.status as VersionStatus))
      throw new ApiError(
        409,
        "INVALID_TRANSITION",
        `Cannot ${action} a timetable version in ${version.status} status.`,
      );

    if (action === "publish") {
      await prisma.timetableVersion.updateMany({
        where: {
          schoolId,
          classId: version.classId,
          status: "Published",
          id: { not: id },
        },
        data: { status: "Archived" },
      });
    }

    return prisma.timetableVersion.update({
      where: { id },
      data: { status: t.to, ...t.extraData },
    });
  },

  clone: async (id: string, newName: string, scope: SchoolScope) => {
    const schoolId = requireSchool(scope);
    const prisma = await getPrisma();
    const original = await prisma.timetableVersion.findFirst({ where: { id, schoolId } });
    if (!original) throw new ApiError(404, "NOT_FOUND", "Timetable version not found.");
    const count = await prisma.timetableVersion.count({
      where: { schoolId, classId: original.classId, academicYear: original.academicYear },
    });
    return prisma.timetableVersion.create({
      data: {
        schoolId,
        classId: original.classId,
        academicYear: original.academicYear,
        versionName: newName,
        versionNumber: count + 1,
        bellScheduleId: original.bellScheduleId,
        effectiveFrom: original.effectiveFrom,
        effectiveTo: original.effectiveTo,
        notes: `Cloned from ${original.versionName}`,
        status: "Draft",
      },
    });
  },
};
