import { Prisma } from "@prisma/client";
import { z } from "zod";

import { getPrisma } from "../../config/prisma.js";
import { dayOfWeekSchema } from "../../database/database.schemas.js";
import { ApiError } from "../../utils/api-error.js";
import type { SchoolScope } from "../../utils/school-scope.js";

export const subjectAllocationSchema = z.object({
  subjectId: z.string().uuid(),
  classId: z.string().uuid(),
  weeklyMinPeriods: z.number().int().min(0).max(30).optional(),
  weeklyTargetPeriods: z.number().int().min(1).max(30).optional(),
  weeklyMaxPeriods: z.number().int().min(1).max(30).optional(),
  isExactQuota: z.boolean().default(false),
  exactQuota: z.number().int().min(1).max(30).nullable().optional(),
  requiresLab: z.boolean().default(false),
  requiresDouble: z.boolean().default(false),
  requiresTriple: z.boolean().default(false),
  preferMorning: z.boolean().default(false),
  maxPerDay: z.number().int().min(1).max(5).default(2),
  allowedDays: z.array(dayOfWeekSchema).nullable().optional(),
});

function requireSchool(scope: SchoolScope): string {
  if (!scope.schoolId) throw new ApiError(400, "SCHOOL_REQUIRED", "School context required.");
  return scope.schoolId;
}

/**
 * Sports and Lab lectures are always delivered as a single continuous double block.
 * This derives the effective allocation flags/quotas from the subject category and
 * rejects configurations that would allow a single period (a DB CHECK enforces the
 * same invariant as a second line of defence).
 */
export function normalizeAllocation(
  category: "Academic" | "Sports" | "Lab" | "NonAcademic",
  input: z.infer<typeof subjectAllocationSchema>,
) {
  const isLab = category === "Lab";
  const isSports = category === "Sports";
  const requiresDouble = input.requiresDouble || isLab || isSports;
  const requiresLab = input.requiresLab || isLab;

  if (requiresDouble) {
    if (input.weeklyTargetPeriods !== undefined && (input.weeklyTargetPeriods < 2 || input.weeklyTargetPeriods % 2 !== 0)) {
      throw new ApiError(
        400,
        "INVALID_DOUBLE_ALLOCATION",
        "Sports/Lab lectures require consecutive double periods: weeklyTargetPeriods must be an even number ≥ 2.",
      );
    }
    if (input.weeklyMinPeriods !== undefined && input.weeklyMinPeriods < 2) {
      throw new ApiError(
        400,
        "INVALID_DOUBLE_ALLOCATION",
        "Sports/Lab lectures cannot be scheduled as single periods: weeklyMinPeriods must be ≥ 2.",
      );
    }
    if (input.weeklyMaxPeriods !== undefined && input.weeklyMaxPeriods < 2) {
      throw new ApiError(
        400,
        "INVALID_DOUBLE_ALLOCATION",
        "Sports/Lab lectures cannot be scheduled as single periods: weeklyMaxPeriods must be ≥ 2.",
      );
    }
    if (input.exactQuota != null && (input.exactQuota < 2 || input.exactQuota % 2 !== 0)) {
      throw new ApiError(
        400,
        "INVALID_DOUBLE_ALLOCATION",
        "Sports/Lab lectures require an even exactQuota ≥ 2.",
      );
    }
  }

  // Resolve defaults: double lectures default to one block (2 periods) per week.
  let weeklyMinPeriods = input.weeklyMinPeriods ?? (requiresDouble ? 2 : 1);
  let weeklyTargetPeriods = input.weeklyTargetPeriods ?? (requiresDouble ? 2 : 5);
  let weeklyMaxPeriods = input.weeklyMaxPeriods ?? (requiresDouble ? 2 : 7);

  if (requiresDouble) {
    weeklyMinPeriods = Math.max(2, weeklyMinPeriods);
    weeklyMaxPeriods = Math.max(2, weeklyMaxPeriods);
    if (weeklyTargetPeriods % 2 !== 0) weeklyTargetPeriods += 1;
    weeklyTargetPeriods = Math.max(2, weeklyTargetPeriods);
  }
  weeklyTargetPeriods = Math.min(weeklyTargetPeriods, weeklyMaxPeriods);
  weeklyMinPeriods = Math.min(weeklyMinPeriods, weeklyTargetPeriods);

  return {
    weeklyMinPeriods,
    weeklyTargetPeriods,
    weeklyMaxPeriods,
    isExactQuota: input.isExactQuota,
    exactQuota: input.exactQuota ?? null,
    requiresLab,
    requiresDouble,
    requiresTriple: input.requiresTriple,
    preferMorning: input.preferMorning,
    maxPerDay: input.maxPerDay,
    allowedDays: input.allowedDays && input.allowedDays.length > 0 ? input.allowedDays : null,
  };
}

export const subjectAllocationsService = {
  listByClass: async (classId: string, scope: SchoolScope) => {
    const schoolId = requireSchool(scope);
    const prisma = await getPrisma();
    return prisma.subjectAllocation.findMany({
      where: { schoolId, classId },
      include: { subject: true },
    });
  },

  listBySchool: async (scope: SchoolScope) => {
    const schoolId = requireSchool(scope);
    const prisma = await getPrisma();
    return prisma.subjectAllocation.findMany({
      where: { schoolId },
      include: { subject: true, class: true },
    });
  },

  upsert: async (input: z.infer<typeof subjectAllocationSchema>, scope: SchoolScope) => {
    const schoolId = requireSchool(scope);
    const prisma = await getPrisma();

    const subject = await prisma.subject.findFirst({
      where: { id: input.subjectId, schoolId },
      select: { id: true, category: true },
    });
    if (!subject) throw new ApiError(404, "SUBJECT_NOT_FOUND", "Subject not found in this school.");

    const data = normalizeAllocation(subject.category, input);
    const { allowedDays, ...rest } = data;
    // MySQL nullable JSON column: SQL NULL (DbNull) clears the restriction.
    const allowedDaysValue =
      allowedDays === null ? Prisma.DbNull : (allowedDays as Prisma.InputJsonValue);

    return prisma.subjectAllocation.upsert({
      where: {
        schoolId_subjectId_classId: {
          schoolId,
          subjectId: input.subjectId,
          classId: input.classId,
        },
      },
      create: {
        ...rest,
        allowedDays: allowedDaysValue,
        schoolId,
        subjectId: input.subjectId,
        classId: input.classId,
      },
      update: { ...rest, allowedDays: allowedDaysValue },
      include: { subject: true, class: true },
    });
  },

  delete: async (id: string, scope: SchoolScope) => {
    const schoolId = requireSchool(scope);
    const prisma = await getPrisma();
    const existing = await prisma.subjectAllocation.findFirst({ where: { id, schoolId } });
    if (!existing) throw new ApiError(404, "NOT_FOUND", "Subject allocation not found.");
    await prisma.subjectAllocation.delete({ where: { id } });
    return { deleted: true };
  },
};
