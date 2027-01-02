import { z } from "zod";

import { getPrisma } from "../../config/prisma.js";
import { ApiError } from "../../utils/api-error.js";
import type { SchoolScope } from "../../utils/school-scope.js";

export const absenceCreateSchema = z.object({
  teacherId: z.string().uuid(),
  absenceDate: z.coerce.date(),
  absenceType: z.enum(["FullDay", "HalfDay", "SelectedPeriods"]).default("FullDay"),
  affectedPeriods: z.array(z.string()).optional(),
  reason: z.string().trim().max(500).nullable().optional(),
});

function requireSchool(scope: SchoolScope): string {
  if (!scope.schoolId) throw new ApiError(400, "SCHOOL_REQUIRED", "School context required.");
  return scope.schoolId;
}

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export const teacherAbsencesService = {
  list: async (
    scope: SchoolScope,
    date?: string,
    auth?: { userId: string; role: string },
  ) => {
    const schoolId = requireSchool(scope);
    const prisma = await getPrisma();
    const isTeacher = auth?.role === "Teacher" || auth?.role === "PersonalTeacher";
    const where: Record<string, unknown> = { schoolId, isCancelled: false };
    if (date) where.absenceDate = new Date(date);
    if (isTeacher && auth?.userId) {
      where.teacher = { userId: auth.userId };
    }
    return prisma.teacherAbsence.findMany({
      where,
      include: {
        teacher: {
          select: {
            id: true,
            fullName: true,
            employeeCode: true,
            numericCode: true,
            alphaCode: true,
            department: true,
            phone: true,
            whatsappNumber: true,
          },
        },
      },
      orderBy: [{ absenceDate: "desc" }, { createdAt: "desc" }],
    });
  },

  get: async (id: string, scope: SchoolScope) => {
    const schoolId = requireSchool(scope);
    const prisma = await getPrisma();
    const absence = await prisma.teacherAbsence.findFirst({
      where: { id, schoolId },
      include: {
        teacher: { select: { id: true, fullName: true, employeeCode: true, department: true } },
        substitutions: { include: { substituteTeacher: { select: { id: true, fullName: true } } } },
      },
    });
    if (!absence) throw new ApiError(404, "NOT_FOUND", "Absence not found.");
    return absence;
  },

  create: async (
    input: z.infer<typeof absenceCreateSchema>,
    markedById: string,
    scope: SchoolScope,
  ) => {
    const schoolId = requireSchool(scope);
    const prisma = await getPrisma();

    const teacher = await prisma.teacher.findFirst({ where: { id: input.teacherId, schoolId } });
    if (!teacher) throw new ApiError(404, "TEACHER_NOT_FOUND", "Teacher not found in this school.");

    const existing = await prisma.teacherAbsence.findFirst({
      where: {
        schoolId,
        teacherId: input.teacherId,
        absenceDate: input.absenceDate,
        isCancelled: false,
      },
    });
    if (existing)
      throw new ApiError(409, "DUPLICATE_ABSENCE", "Absence already recorded for this teacher on this date.");

    return prisma.teacherAbsence.create({
      data: {
        schoolId,
        teacherId: input.teacherId,
        absenceDate: input.absenceDate,
        absenceType: input.absenceType,
        affectedPeriods: input.affectedPeriods ? JSON.stringify(input.affectedPeriods) : undefined,
        reason: input.reason ?? null,
        markedById,
      },
      include: {
        teacher: { select: { id: true, fullName: true, employeeCode: true, department: true } },
      },
    });
  },

  cancel: async (id: string, scope: SchoolScope) => {
    const schoolId = requireSchool(scope);
    const prisma = await getPrisma();
    const existing = await prisma.teacherAbsence.findFirst({ where: { id, schoolId } });
    if (!existing) throw new ApiError(404, "NOT_FOUND", "Absence not found.");
    return prisma.$transaction(async (tx) => {
      await tx.substitution.deleteMany({
        where: { absenceId: id, schoolId },
      });
      return tx.teacherAbsence.update({
        where: { id },
        data: { isCancelled: true },
      });
    });
  },

  findAffectedSchedules: async (absenceId: string, scope: SchoolScope) => {
    const schoolId = requireSchool(scope);
    const prisma = await getPrisma();
    const absence = await prisma.teacherAbsence.findFirst({ where: { id: absenceId, schoolId } });
    if (!absence) throw new ApiError(404, "NOT_FOUND", "Absence not found.");

    const dayOfWeek = DAY_NAMES[absence.absenceDate.getDay()] as
      | "Monday"
      | "Tuesday"
      | "Wednesday"
      | "Thursday"
      | "Friday"
      | "Saturday"
      | "Sunday";

    return prisma.schedule.findMany({
      where: { schoolId, teacherId: absence.teacherId, dayOfWeek, status: "Published" },
      include: {
        class: true,
        subject: true,
        room: true,
        timeSlot: true,
        teacher: { select: { id: true, fullName: true, employeeCode: true } },
      },
      orderBy: { timeSlot: { sortOrder: "asc" } },
    });
  },
};
