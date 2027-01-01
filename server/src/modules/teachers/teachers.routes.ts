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
