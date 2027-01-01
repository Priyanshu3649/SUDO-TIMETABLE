import { z } from "zod";

import { getPrisma } from "../../config/prisma.js";
import { ApiError } from "../../utils/api-error.js";
import type { SchoolScope } from "../../utils/school-scope.js";

/** Maximum distinct class-sections a single teacher may be assigned to. */
export const MAX_SECTIONS_PER_TEACHER = 8;

export const teacherAssignmentSchema = z.object({
  teacherId: z.string().uuid(),
  subjectId: z.string().uuid(),
  classId: z.string().uuid().nullable().optional(),
});

function requireSchool(scope: SchoolScope): string {
  if (!scope.schoolId) throw new ApiError(400, "SCHOOL_REQUIRED", "School context required.");
  return scope.schoolId;
}

/** Teacher fields surfaced by the Assignment UI (incl. Sys/Alpha code columns). */
const teacherSummarySelect = {
  id: true,
  fullName: true,
  employeeCode: true,
  department: true,
  numericCode: true,
  alphaCode: true,
} as const;

export const teacherAssignmentsService = {
  listByTeacher: async (teacherId: string, scope: SchoolScope) => {
    const schoolId = requireSchool(scope);
    const prisma = await getPrisma();
    return prisma.teacherAssignment.findMany({
      where: { schoolId, teacherId },
      include: { subject: true, class: true },
    });
  },

  listByClass: async (classId: string, scope: SchoolScope) => {
    const schoolId = requireSchool(scope);
    const prisma = await getPrisma();
    return prisma.teacherAssignment.findMany({
      where: { schoolId, classId },
      include: {
        teacher: { select: teacherSummarySelect },
        subject: true,
      },
    });
  },

  listAll: async (scope: SchoolScope) => {
    const schoolId = requireSchool(scope);
    const prisma = await getPrisma();
    return prisma.teacherAssignment.findMany({
      where: { schoolId },
      include: {
        teacher: { select: teacherSummarySelect },
        subject: true,
        class: true,
      },
    });
  },

  create: async (input: z.infer<typeof teacherAssignmentSchema>, scope: SchoolScope) => {
    const schoolId = requireSchool(scope);
    const prisma = await getPrisma();

    const subject = await prisma.subject.findFirst({
      where: { id: input.subjectId, schoolId },
      select: { category: true },
    });
    // Shared subjects (Library, PE/Games, Music…) intentionally use one teacher
    // across many sections — the per-teacher section cap applies to Academic only.
    const isSharedSubject = subject != null && subject.category !== "Academic";

    if (input.classId && !isSharedSubject) {
      const existing = await prisma.teacherAssignment.findMany({
        select: { classId: true },
        where: { schoolId, teacherId: input.teacherId, classId: { not: null } },
      });
      const sections = new Set(existing.map((a) => a.classId));
      if (!sections.has(input.classId) && sections.size >= MAX_SECTIONS_PER_TEACHER) {
        throw new ApiError(
          400,
          "TEACHER_SECTION_LIMIT",
          `A teacher can be assigned to at most ${MAX_SECTIONS_PER_TEACHER} class sections.`,
        );
      }
    }

    return prisma.teacherAssignment.create({
      data: { ...input, schoolId },
      include: {
        teacher: { select: teacherSummarySelect },
        subject: true,
        class: true,
      },
    });
  },

  update: async (
    id: string,
    input: z.infer<typeof teacherAssignmentSchema>,
    scope: SchoolScope,
  ) => {
    const schoolId = requireSchool(scope);
    const prisma = await getPrisma();
    const existing = await prisma.teacherAssignment.findFirst({ where: { id, schoolId } });
    if (!existing) throw new ApiError(404, "NOT_FOUND", "Teacher assignment not found.");

    const subject = await prisma.subject.findFirst({
      where: { id: input.subjectId, schoolId },
      select: { category: true },
    });
    const isSharedSubject = subject != null && subject.category !== "Academic";

    if (input.classId && !isSharedSubject && input.teacherId !== existing.teacherId) {
      const others = await prisma.teacherAssignment.findMany({
        select: { classId: true },
        where: { schoolId, teacherId: input.teacherId, classId: { not: null }, id: { not: id } },
      });
      const sections = new Set(others.map((a) => a.classId));
      if (!sections.has(input.classId) && sections.size >= MAX_SECTIONS_PER_TEACHER) {
        throw new ApiError(
          400,
          "TEACHER_SECTION_LIMIT",
          `A teacher can be assigned to at most ${MAX_SECTIONS_PER_TEACHER} class sections.`,
        );
      }
    }

    return prisma.teacherAssignment.update({
      where: { id },
      data: {
        teacherId: input.teacherId,
        subjectId: input.subjectId,
        classId: input.classId ?? null,
      },
      include: {
        teacher: { select: teacherSummarySelect },
        subject: true,
        class: true,
      },
    });
  },

  delete: async (id: string, scope: SchoolScope) => {
    const schoolId = requireSchool(scope);
    const prisma = await getPrisma();
    const existing = await prisma.teacherAssignment.findFirst({ where: { id, schoolId } });
    if (!existing) throw new ApiError(404, "NOT_FOUND", "Teacher assignment not found.");
    await prisma.teacherAssignment.delete({ where: { id } });
    return { deleted: true };
  },
};
