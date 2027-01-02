import argon2 from "argon2";
import { Router } from "express";
import { z } from "zod";

import { getPrisma } from "../../config/prisma.js";
import { databaseIdSchema } from "../../database/database.schemas.js";
import { requireAdmin, requireAuth } from "../../middleware/auth.middleware.js";
import { ApiError } from "../../utils/api-error.js";
import { asyncHandler } from "../../utils/async-handler.js";
import { sendData } from "../../utils/http-response.js";
import { getSchoolScopeFromRequest, requireSchoolMembership } from "../../utils/school-scope.js";
import { listTeachersController } from "./teachers.controller.js";

export const teachersRouter = Router();

const createTeacherSchema = z.object({
  fullName: z.string().trim().min(2).max(160),
  // School-assigned Employee/Staff ID (manual, max 6 alphanumeric uppercase)
  employeeCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{1,6}$/, "Employee/Staff ID must be 1–6 alphanumeric characters."),
  // Separate 3-character alphabetic code
  alphaCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{3}$/, "Alpha code must be exactly 3 letters.")
    .optional(),
  department: z.string().trim().min(1).max(120),
  email: z.string().trim().email().optional(),
  phone: z.string().trim().max(40).optional(),
  whatsappNumber: z.string().trim().max(40).optional(),
  color: z.string().trim().max(24).optional(),
});

const updateTeacherSchema = createTeacherSchema.partial();

/** Allocate next collision-free 3-digit numeric system code (001–999) for a school. */
async function allocateNextNumericCode(schoolId: string): Promise<string> {
  const prisma = await getPrisma();
  const existing = await prisma.teacher.findMany({
    where: { schoolId, numericCode: { not: null } },
    select: { numericCode: true },
  });
  const used = new Set(existing.map((t) => t.numericCode).filter(Boolean));
  for (let i = 1; i <= 999; i++) {
    const code = String(i).padStart(3, "0");
    if (!used.has(code)) return code;
  }
  throw new ApiError(409, "TEACHER_CODE_EXHAUSTED", "All 3-digit numeric teacher codes (001–999) are in use for this school.");
}

teachersRouter.get("/", requireAuth, listTeachersController);

teachersRouter.post(
  "/",
  requireAdmin,
  asyncHandler(async (request, response) => {
    const scope = getSchoolScopeFromRequest(request);
    if (!scope.schoolId || !request.auth) {
      throw new ApiError(400, "SCHOOL_REQUIRED", "School context is required.");
    }
    await requireSchoolMembership({
      schoolId: scope.schoolId,
      userId: request.auth.userId,
      allowedRoles: ["SchoolOwner", "SchoolAdmin"],
    });

    const input = createTeacherSchema.parse(request.body);
    const prisma = await getPrisma();

    // Prevent duplicate manual employeeCode within the same school
    const dupEmp = await prisma.teacher.findFirst({
      where: { schoolId: scope.schoolId, employeeCode: input.employeeCode },
      select: { id: true },
    });
    if (dupEmp) {
      throw new ApiError(409, "DUPLICATE_EMPLOYEE_CODE", `Employee ID "${input.employeeCode}" already exists in this school.`);
    }

    // Derive default 3-letter alphaCode if omitted
    const alphaCode =
      input.alphaCode ??
      input.fullName.replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase().padEnd(3, "X");

    const dupAlpha = await prisma.teacher.findFirst({
      where: { schoolId: scope.schoolId, alphaCode },
      select: { id: true },
    });
    if (dupAlpha) {
      throw new ApiError(409, "DUPLICATE_ALPHA_CODE", `Alpha code "${alphaCode}" is already used in this school. Please provide a unique 3-letter code.`);
    }

    const numericCode = await allocateNextNumericCode(scope.schoolId);

    const email =
      input.email ??
      `${input.fullName.toLowerCase().replace(/[^a-z0-9]+/g, ".")}.${numericCode}@school.local`;

    // Teacher.email is unique at the database level — surface a friendly error first.
    const dupEmail = await prisma.teacher.findFirst({
      where: { email },
      select: { id: true },
    });
    if (dupEmail) {
      throw new ApiError(409, "DUPLICATE_TEACHER_EMAIL", `Email "${email}" is already used by another teacher.`);
    }

    if (input.phone) {
      const dupPhone = await prisma.teacher.findFirst({
        where: { schoolId: scope.schoolId, phone: input.phone },
        select: { id: true },
      });
      if (dupPhone) {
        throw new ApiError(409, "DUPLICATE_TEACHER_PHONE", `Phone "${input.phone}" is already used by another teacher in this school.`);
      }
    }

    const existingUser = await prisma.user.findUnique({ where: { email } });
    const tempPasswordHash = await argon2.hash("Teacher@2026!", {
      memoryCost: 19456,
      parallelism: 1,
      timeCost: 2,
      type: argon2.argon2id,
    });

    const created = await prisma.$transaction(async (tx) => {
      const user =
        existingUser ??
        (await tx.user.create({
          data: { email, role: "Teacher", passwordHash: tempPasswordHash, isActive: true },
        }));

      await tx.schoolMembership.upsert({
        where: { schoolId_userId: { schoolId: scope.schoolId!, userId: user.id } },
        update: {},
        create: { schoolId: scope.schoolId!, userId: user.id, role: "Teacher" },
      });

      return tx.teacher.create({
        data: {
          schoolId: scope.schoolId!,
          userId: user.id,
          fullName: input.fullName,
          employeeCode: input.employeeCode,
          email,
          numericCode,
          alphaCode,
          department: input.department,
          phone: input.phone ?? null,
          whatsappNumber: input.whatsappNumber ?? null,
          color: input.color ?? "#2563EB",
        },
        include: { user: { select: { id: true, email: true, role: true, isActive: true } } },
      });
    });

    sendData(response, request, created, 201);
  }),
);

teachersRouter.put(
  "/:id",
  requireAdmin,
  asyncHandler(async (request, response) => {
    const scope = getSchoolScopeFromRequest(request);
    if (!scope.schoolId || !request.auth) {
      throw new ApiError(400, "SCHOOL_REQUIRED", "School context is required.");
    }
    await requireSchoolMembership({
      schoolId: scope.schoolId,
      userId: request.auth.userId,
      allowedRoles: ["SchoolOwner", "SchoolAdmin"],
    });

    const teacherId = databaseIdSchema.parse(request.params.id);
    const input = updateTeacherSchema.parse(request.body);
    const prisma = await getPrisma();

    const existing = await prisma.teacher.findFirst({
      where: { id: teacherId, schoolId: scope.schoolId },
    });
    if (!existing) {
      throw new ApiError(404, "TEACHER_NOT_FOUND", "Teacher not found in this school.");
    }

    if (input.employeeCode && input.employeeCode !== existing.employeeCode) {
      const dupEmp = await prisma.teacher.findFirst({
        where: { schoolId: scope.schoolId, employeeCode: input.employeeCode, id: { not: teacherId } },
      });
      if (dupEmp) {
        throw new ApiError(409, "DUPLICATE_EMPLOYEE_CODE", `Employee ID "${input.employeeCode}" already exists.`);
      }
    }

    if (input.alphaCode && input.alphaCode !== existing.alphaCode) {
      const dupAlpha = await prisma.teacher.findFirst({
        where: { schoolId: scope.schoolId, alphaCode: input.alphaCode, id: { not: teacherId } },
      });
      if (dupAlpha) {
        throw new ApiError(409, "DUPLICATE_ALPHA_CODE", `Alpha code "${input.alphaCode}" already exists.`);
      }
    }

    if (input.email && input.email !== existing.email) {
      const dupEmail = await prisma.teacher.findFirst({
        where: { email: input.email, id: { not: teacherId } },
        select: { id: true },
      });
      if (dupEmail) {
        throw new ApiError(409, "DUPLICATE_TEACHER_EMAIL", `Email "${input.email}" is already used by another teacher.`);
      }
    }

    // IMPORTANT: numericCode and internal id are NEVER mutated on update.
    const updated = await prisma.teacher.update({
      where: { id: teacherId },
      data: {
        ...(input.fullName !== undefined ? { fullName: input.fullName } : {}),
        ...(input.employeeCode !== undefined ? { employeeCode: input.employeeCode } : {}),
        ...(input.alphaCode !== undefined ? { alphaCode: input.alphaCode } : {}),
        ...(input.email !== undefined ? { email: input.email } : {}),
        ...(input.department !== undefined ? { department: input.department } : {}),
        ...(input.phone !== undefined ? { phone: input.phone } : {}),
        ...(input.whatsappNumber !== undefined ? { whatsappNumber: input.whatsappNumber } : {}),
        ...(input.color !== undefined ? { color: input.color } : {}),
      },
      include: { user: { select: { id: true, email: true, role: true, isActive: true } } },
    });

    sendData(response, request, updated);
  }),
);

teachersRouter.delete(
  "/:id",
  requireAdmin,
  asyncHandler(async (request, response) => {
    const scope = getSchoolScopeFromRequest(request);
    if (!scope.schoolId || !request.auth) {
      throw new ApiError(400, "SCHOOL_REQUIRED", "School context is required.");
    }
    await requireSchoolMembership({
      schoolId: scope.schoolId,
      userId: request.auth.userId,
      allowedRoles: ["SchoolOwner", "SchoolAdmin"],
    });

    const teacherId = databaseIdSchema.parse(request.params.id);
    const prisma = await getPrisma();
    const existing = await prisma.teacher.findFirst({
      where: { id: teacherId, schoolId: scope.schoolId },
    });
    if (!existing) {
      throw new ApiError(404, "TEACHER_NOT_FOUND", "Teacher not found in this school.");
    }

    await prisma.teacher.delete({ where: { id: teacherId } });
    sendData(response, request, { deleted: true });
  }),
);

const replaceTeacherSchema = z.object({
  mode: z.enum(["replace", "swap"]).default("replace"),
  fromTeacherId: databaseIdSchema,
  toTeacherId: databaseIdSchema.optional(),
  deactivateDeparting: z.boolean().default(false),
  newTeacher: createTeacherSchema.optional(),
});

teachersRouter.post(
  "/replace",
  requireAdmin,
  asyncHandler(async (request, response) => {
    const scope = getSchoolScopeFromRequest(request);
    if (!scope.schoolId || !request.auth) {
      throw new ApiError(400, "SCHOOL_REQUIRED", "School context is required.");
    }
    const schoolId = scope.schoolId;
    await requireSchoolMembership({
      schoolId,
      userId: request.auth.userId,
      allowedRoles: ["SchoolOwner", "SchoolAdmin"],
    });

    const input = replaceTeacherSchema.parse(request.body);
    if (!input.toTeacherId && !input.newTeacher) {
      throw new ApiError(400, "REPLACEMENT_REQUIRED", "Select a replacement teacher or provide new teacher details.");
    }
    if (input.toTeacherId && input.toTeacherId === input.fromTeacherId) {
      throw new ApiError(400, "SAME_TEACHER", "Departing teacher and replacement teacher must be different.");
    }

    const prisma = await getPrisma();
    const fromTeacher = await prisma.teacher.findFirst({
      where: { id: input.fromTeacherId, schoolId },
    });
    if (!fromTeacher) {
      throw new ApiError(404, "TEACHER_NOT_FOUND", "Departing teacher not found in this school.");
    }

    let targetTeacherId = input.toTeacherId ?? "";
    let createdNewTeacher: { id: string; fullName: string } | null = null;

    if (!targetTeacherId && input.newTeacher) {
      const nt = input.newTeacher;
      const dupEmp = await prisma.teacher.findFirst({
        where: { schoolId, employeeCode: nt.employeeCode },
        select: { id: true },
      });
      if (dupEmp) {
        throw new ApiError(409, "DUPLICATE_EMPLOYEE_CODE", `Employee ID "${nt.employeeCode}" already exists in this school.`);
      }
      const numericCode = await allocateNextNumericCode(schoolId);
      const email = (nt.email ?? `${nt.employeeCode.toLowerCase()}@teacher.local`).toLowerCase();
      const existingUser = await prisma.user.findUnique({ where: { email } });
      if (existingUser) {
        throw new ApiError(409, "EMAIL_IN_USE", `User email "${email}" already exists.`);
      }
      const passwordHash = await argon2.hash("Teacher@123!", {
        memoryCost: 19456,
        parallelism: 1,
        timeCost: 2,
        type: argon2.argon2id,
      });
      const created = await prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            email,
            passwordHash,
            name: nt.fullName,
            role: "Teacher",
            isActive: true,
          },
        });
        await tx.schoolMembership.create({
          data: { schoolId, userId: user.id, role: "Teacher" },
        });
        return tx.teacher.create({
          data: {
            schoolId,
            userId: user.id,
            fullName: nt.fullName,
            employeeCode: nt.employeeCode,
            numericCode,
            alphaCode: nt.alphaCode ?? null,
            department: nt.department,
            email: nt.email ?? null,
            phone: nt.phone ?? null,
            whatsappNumber: nt.whatsappNumber ?? null,
          },
          select: { id: true, fullName: true },
        });
      });
      targetTeacherId = created.id;
      createdNewTeacher = created;
    }

    const toTeacher = await prisma.teacher.findFirst({
      where: { id: targetTeacherId, schoolId },
    });
    if (!toTeacher) {
      throw new ApiError(404, "TEACHER_NOT_FOUND", "Replacement teacher not found in this school.");
    }

    const summary = await prisma.$transaction(async (tx) => {
      if (input.mode === "swap") {
        const [
          schedA, schedB,
          assignA, assignB,
          clsA, clsB,
          secA, secB,
          dutyA, dutyB,
          examA, examB,
          extraA, extraB,
          reqA, reqB,
          leaveA, leaveB,
          availA, availB,
          absA, absB,
          subOrigA, subOrigB,
          subSubA, subSubB,
        ] = await Promise.all([
          tx.schedule.findMany({ where: { schoolId, teacherId: fromTeacher.id }, select: { id: true } }),
          tx.schedule.findMany({ where: { schoolId, teacherId: toTeacher.id }, select: { id: true } }),
          tx.teacherAssignment.findMany({ where: { schoolId, teacherId: fromTeacher.id }, select: { id: true } }),
          tx.teacherAssignment.findMany({ where: { schoolId, teacherId: toTeacher.id }, select: { id: true } }),
          tx.class.findMany({ where: { schoolId, classTeacherId: fromTeacher.id }, select: { id: true } }),
          tx.class.findMany({ where: { schoolId, classTeacherId: toTeacher.id }, select: { id: true } }),
          tx.section.findMany({ where: { schoolId, classTeacherId: fromTeacher.id }, select: { id: true } }),
          tx.section.findMany({ where: { schoolId, classTeacherId: toTeacher.id }, select: { id: true } }),
          tx.dutyAllocation.findMany({ where: { schoolId, teacherId: fromTeacher.id }, select: { id: true } }),
          tx.dutyAllocation.findMany({ where: { schoolId, teacherId: toTeacher.id }, select: { id: true } }),
          tx.examSchedule.findMany({ where: { schoolId, invigilatorId: fromTeacher.id }, select: { id: true } }),
          tx.examSchedule.findMany({ where: { schoolId, invigilatorId: toTeacher.id }, select: { id: true } }),
          tx.extraLectureRequest.findMany({ where: { schoolId, teacherId: fromTeacher.id }, select: { id: true } }),
          tx.extraLectureRequest.findMany({ where: { schoolId, teacherId: toTeacher.id }, select: { id: true } }),
          tx.scheduleRequest.findMany({ where: { schoolId, teacherId: fromTeacher.id }, select: { id: true } }),
          tx.scheduleRequest.findMany({ where: { schoolId, teacherId: toTeacher.id }, select: { id: true } }),
          tx.teacherLeave.findMany({ where: { schoolId, teacherId: fromTeacher.id }, select: { id: true } }),
          tx.teacherLeave.findMany({ where: { schoolId, teacherId: toTeacher.id }, select: { id: true } }),
          tx.teacherAvailability.findMany({ where: { schoolId, teacherId: fromTeacher.id }, select: { id: true } }),
          tx.teacherAvailability.findMany({ where: { schoolId, teacherId: toTeacher.id }, select: { id: true } }),
          tx.teacherAbsence.findMany({ where: { schoolId, teacherId: fromTeacher.id }, select: { id: true } }),
          tx.teacherAbsence.findMany({ where: { schoolId, teacherId: toTeacher.id }, select: { id: true } }),
          tx.substitution.findMany({ where: { schoolId, originalTeacherId: fromTeacher.id }, select: { id: true } }),
          tx.substitution.findMany({ where: { schoolId, originalTeacherId: toTeacher.id }, select: { id: true } }),
          tx.substitution.findMany({ where: { schoolId, substituteTeacherId: fromTeacher.id }, select: { id: true } }),
          tx.substitution.findMany({ where: { schoolId, substituteTeacherId: toTeacher.id }, select: { id: true } }),
        ]);

        const ids = (arr: Array<{ id: string }>) => arr.map((x) => x.id);

        // Clear unique-constrained tables briefly or swap via id sets:
        // TeacherAssignment & TeacherAvailability & TeacherAbsence have unique keys on teacherId;
        // delete A's & B's colliding rows isn't needed if we update A -> B only after moving B -> temp?
        // Actually in MySQL, updating by explicit IDs: delete & recreate or update if disjoint.
        // For assignments/availability/absences, move A -> B where not colliding, or swap disjoint sets:
        if (schedA.length) await tx.schedule.updateMany({ where: { id: { in: ids(schedA) } }, data: { teacherId: toTeacher.id } });
        if (schedB.length) await tx.schedule.updateMany({ where: { id: { in: ids(schedB) } }, data: { teacherId: fromTeacher.id } });
        if (clsA.length) await tx.class.updateMany({ where: { id: { in: ids(clsA) } }, data: { classTeacherId: toTeacher.id } });
        if (clsB.length) await tx.class.updateMany({ where: { id: { in: ids(clsB) } }, data: { classTeacherId: fromTeacher.id } });
        if (secA.length) await tx.section.updateMany({ where: { id: { in: ids(secA) } }, data: { classTeacherId: toTeacher.id } });
        if (secB.length) await tx.section.updateMany({ where: { id: { in: ids(secB) } }, data: { classTeacherId: fromTeacher.id } });
        if (dutyA.length) await tx.dutyAllocation.updateMany({ where: { id: { in: ids(dutyA) } }, data: { teacherId: toTeacher.id } });
        if (dutyB.length) await tx.dutyAllocation.updateMany({ where: { id: { in: ids(dutyB) } }, data: { teacherId: fromTeacher.id } });
        if (examA.length) await tx.examSchedule.updateMany({ where: { id: { in: ids(examA) } }, data: { invigilatorId: toTeacher.id } });
        if (examB.length) await tx.examSchedule.updateMany({ where: { id: { in: ids(examB) } }, data: { invigilatorId: fromTeacher.id } });
        if (extraA.length) await tx.extraLectureRequest.updateMany({ where: { id: { in: ids(extraA) } }, data: { teacherId: toTeacher.id } });
        if (extraB.length) await tx.extraLectureRequest.updateMany({ where: { id: { in: ids(extraB) } }, data: { teacherId: fromTeacher.id } });
        if (reqA.length) await tx.scheduleRequest.updateMany({ where: { id: { in: ids(reqA) } }, data: { teacherId: toTeacher.id } });
        if (reqB.length) await tx.scheduleRequest.updateMany({ where: { id: { in: ids(reqB) } }, data: { teacherId: fromTeacher.id } });
        if (leaveA.length) await tx.teacherLeave.updateMany({ where: { id: { in: ids(leaveA) } }, data: { teacherId: toTeacher.id } });
        if (leaveB.length) await tx.teacherLeave.updateMany({ where: { id: { in: ids(leaveB) } }, data: { teacherId: fromTeacher.id } });
        if (subOrigA.length) await tx.substitution.updateMany({ where: { id: { in: ids(subOrigA) } }, data: { originalTeacherId: toTeacher.id } });
        if (subOrigB.length) await tx.substitution.updateMany({ where: { id: { in: ids(subOrigB) } }, data: { originalTeacherId: fromTeacher.id } });
        if (subSubA.length) await tx.substitution.updateMany({ where: { id: { in: ids(subSubA) } }, data: { substituteTeacherId: toTeacher.id } });
        if (subSubB.length) await tx.substitution.updateMany({ where: { id: { in: ids(subSubB) } }, data: { substituteTeacherId: fromTeacher.id } });

        // Unique-keyed mappings: swap via deleteMany + createMany
        const [fullAssignA, fullAssignB] = await Promise.all([
          tx.teacherAssignment.findMany({ where: { id: { in: ids(assignA) } } }),
          tx.teacherAssignment.findMany({ where: { id: { in: ids(assignB) } } }),
        ]);
        if (assignA.length + assignB.length > 0) {
          await tx.teacherAssignment.deleteMany({ where: { id: { in: [...ids(assignA), ...ids(assignB)] } } });
          await tx.teacherAssignment.createMany({
            data: [
              ...fullAssignA.map((a) => ({ schoolId, teacherId: toTeacher.id, subjectId: a.subjectId, classId: a.classId })),
              ...fullAssignB.map((a) => ({ schoolId, teacherId: fromTeacher.id, subjectId: a.subjectId, classId: a.classId })),
            ],
            skipDuplicates: true,
          });
        }
        const [fullAvailA, fullAvailB] = await Promise.all([
          tx.teacherAvailability.findMany({ where: { id: { in: ids(availA) } } }),
          tx.teacherAvailability.findMany({ where: { id: { in: ids(availB) } } }),
        ]);
        if (availA.length + availB.length > 0) {
          await tx.teacherAvailability.deleteMany({ where: { id: { in: [...ids(availA), ...ids(availB)] } } });
          await tx.teacherAvailability.createMany({
            data: [
              ...fullAvailA.map((a) => ({ schoolId, teacherId: toTeacher.id, dayOfWeek: a.dayOfWeek, timeSlotId: a.timeSlotId, available: a.available, isProtected: a.isProtected, notes: a.notes })),
              ...fullAvailB.map((a) => ({ schoolId, teacherId: fromTeacher.id, dayOfWeek: a.dayOfWeek, timeSlotId: a.timeSlotId, available: a.available, isProtected: a.isProtected, notes: a.notes })),
            ],
            skipDuplicates: true,
          });
        }
        void absA;
        void absB;

        return {
          mode: "swap",
          schedulesUpdated: schedA.length + schedB.length,
          assignmentsUpdated: assignA.length + assignB.length,
          classesUpdated: clsA.length + clsB.length,
          sectionsUpdated: secA.length + secB.length,
        };
      }

      // Mode: replace (fromTeacher -> toTeacher everywhere)
      const existingToAssigns = await tx.teacherAssignment.findMany({
        where: { schoolId, teacherId: toTeacher.id },
        select: { subjectId: true, classId: true },
      });
      const existingAssignKeys = new Set(existingToAssigns.map((a) => `${a.subjectId}:${a.classId ?? "*"}`));
      const fromAssigns = await tx.teacherAssignment.findMany({ where: { schoolId, teacherId: fromTeacher.id } });
      const dupAssignIds = fromAssigns
        .filter((a) => existingAssignKeys.has(`${a.subjectId}:${a.classId ?? "*"}`))
        .map((a) => a.id);
      if (dupAssignIds.length > 0) {
        await tx.teacherAssignment.deleteMany({ where: { id: { in: dupAssignIds } } });
      }
      const assignRes = await tx.teacherAssignment.updateMany({
        where: { schoolId, teacherId: fromTeacher.id },
        data: { teacherId: toTeacher.id },
      });

      const existingToAvail = await tx.teacherAvailability.findMany({
        where: { schoolId, teacherId: toTeacher.id },
        select: { dayOfWeek: true, timeSlotId: true },
      });
      const existingAvailKeys = new Set(existingToAvail.map((a) => `${a.dayOfWeek}:${a.timeSlotId ?? "*"}`));
      const fromAvail = await tx.teacherAvailability.findMany({ where: { schoolId, teacherId: fromTeacher.id } });
      const dupAvailIds = fromAvail
        .filter((a) => existingAvailKeys.has(`${a.dayOfWeek}:${a.timeSlotId ?? "*"}`))
        .map((a) => a.id);
      if (dupAvailIds.length > 0) {
        await tx.teacherAvailability.deleteMany({ where: { id: { in: dupAvailIds } } });
      }
      await tx.teacherAvailability.updateMany({
        where: { schoolId, teacherId: fromTeacher.id },
        data: { teacherId: toTeacher.id },
      });

      const existingToAbs = await tx.teacherAbsence.findMany({
        where: { schoolId, teacherId: toTeacher.id },
        select: { absenceDate: true },
      });
      const existingAbsDates = new Set(existingToAbs.map((a) => a.absenceDate.toISOString().slice(0, 10)));
      const fromAbs = await tx.teacherAbsence.findMany({ where: { schoolId, teacherId: fromTeacher.id } });
      const dupAbsIds = fromAbs
        .filter((a) => existingAbsDates.has(a.absenceDate.toISOString().slice(0, 10)))
        .map((a) => a.id);
      if (dupAbsIds.length > 0) {
        await tx.teacherAbsence.deleteMany({ where: { id: { in: dupAbsIds } } });
      }
      await tx.teacherAbsence.updateMany({
        where: { schoolId, teacherId: fromTeacher.id },
        data: { teacherId: toTeacher.id },
      });

      const [schedRes, clsRes, secRes] = await Promise.all([
        tx.schedule.updateMany({ where: { schoolId, teacherId: fromTeacher.id }, data: { teacherId: toTeacher.id } }),
        tx.class.updateMany({ where: { schoolId, classTeacherId: fromTeacher.id }, data: { classTeacherId: toTeacher.id } }),
        tx.section.updateMany({ where: { schoolId, classTeacherId: fromTeacher.id }, data: { classTeacherId: toTeacher.id } }),
        tx.dutyAllocation.updateMany({ where: { schoolId, teacherId: fromTeacher.id }, data: { teacherId: toTeacher.id } }),
        tx.examSchedule.updateMany({ where: { schoolId, invigilatorId: fromTeacher.id }, data: { invigilatorId: toTeacher.id } }),
        tx.extraLectureRequest.updateMany({ where: { schoolId, teacherId: fromTeacher.id }, data: { teacherId: toTeacher.id } }),
        tx.scheduleRequest.updateMany({ where: { schoolId, teacherId: fromTeacher.id }, data: { teacherId: toTeacher.id } }),
        tx.teacherLeave.updateMany({ where: { schoolId, teacherId: fromTeacher.id }, data: { teacherId: toTeacher.id } }),
        tx.substitution.updateMany({ where: { schoolId, originalTeacherId: fromTeacher.id }, data: { originalTeacherId: toTeacher.id } }),
        tx.substitution.updateMany({ where: { schoolId, substituteTeacherId: fromTeacher.id }, data: { substituteTeacherId: toTeacher.id } }),
        tx.teacherSwapRequest.updateMany({ where: { schoolId, requesterTeacherId: fromTeacher.id }, data: { requesterTeacherId: toTeacher.id } }),
        tx.teacherSwapRequest.updateMany({ where: { schoolId, targetTeacherId: fromTeacher.id }, data: { targetTeacherId: toTeacher.id } }),
      ]);

      if (input.deactivateDeparting) {
        await tx.user.update({ where: { id: fromTeacher.userId }, data: { isActive: false } });
      }

      return {
        mode: "replace",
        schedulesUpdated: schedRes.count,
        assignmentsUpdated: assignRes.count,
        classesUpdated: clsRes.count,
        sectionsUpdated: secRes.count,
      };
    });

    await prisma.auditLog
      .create({
        data: {
          schoolId,
          actorId: request.auth.userId,
          action: "Update",
          entity: "Teacher",
          entityId: toTeacher.id,
          previousData: { fromTeacherId: fromTeacher.id, fromTeacherName: fromTeacher.fullName },
          newData: { toTeacherId: toTeacher.id, toTeacherName: toTeacher.fullName, ...summary },
        },
      })
      .catch(() => {});

    sendData(response, request, {
      fromTeacher: { id: fromTeacher.id, fullName: fromTeacher.fullName },
      toTeacher: { id: toTeacher.id, fullName: toTeacher.fullName },
      createdNewTeacher,
      ...summary,
    });
  }),
);
