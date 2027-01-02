import { Router } from "express";
import { z } from "zod";
import { getPrisma } from "../../config/prisma.js";
import { requireAuth, requireApprover } from "../../middleware/auth.middleware.js";
import { getSchoolScopeFromRequest, requireSchoolMembership, requireScopedResource } from "../../utils/school-scope.js";
import { ApiError } from "../../utils/api-error.js";

export const teacherLeavesRouter = Router();

const isTeacherRole = (role?: string) => role === "Teacher" || role === "PersonalTeacher";

const createSchema = z.object({
  teacherId: z.string().uuid().optional(),
  leaveType: z.enum(["SickLeave", "CasualLeave", "EarnedLeave", "MaternityLeave", "EmergencyLeave", "Other"]).default("CasualLeave"),
  fromDate: z.string().min(1),
  toDate: z.string().min(1),
  reason: z.string().trim().min(1).max(500),
});

teacherLeavesRouter.get("/", requireAuth, async (req, res, next) => {
  try {
    const scope = getSchoolScopeFromRequest(req);
    if (!scope.schoolId) throw new ApiError(400, "SCHOOL_REQUIRED", "School context required.");
    if (!req.auth) throw new ApiError(401, "AUTH_REQUIRED", "Authentication required.");
    await requireSchoolMembership({ schoolId: scope.schoolId, userId: req.auth.userId });

    const prisma = await getPrisma();
    const { status, teacherId } = req.query as Record<string, string>;
    const isTeacher = isTeacherRole(req.auth.role);

    const data = await prisma.teacherLeave.findMany({
      where: {
        schoolId: scope.schoolId,
        ...(status ? { status } : {}),
        ...(isTeacher ? { teacher: { userId: req.auth.userId } } : teacherId ? { teacherId } : {}),
      },
      include: { teacher: { select: { id: true, fullName: true, employeeCode: true, department: true } } },
      orderBy: { createdAt: "desc" },
    });
    res.json({ data });
  } catch (e) { next(e); }
});

teacherLeavesRouter.post("/", requireAuth, async (req, res, next) => {
  try {
    const scope = getSchoolScopeFromRequest(req);
    if (!scope.schoolId) throw new ApiError(400, "SCHOOL_REQUIRED", "School context required.");
    if (!req.auth) throw new ApiError(401, "AUTH_REQUIRED", "Authentication required.");
    await requireSchoolMembership({ schoolId: scope.schoolId, userId: req.auth.userId });

    const input = createSchema.parse(req.body);
    if (input.fromDate > input.toDate) {
      throw new ApiError(400, "INVALID_DATE_RANGE", "To Date must be on or after From Date.");
    }

    const prisma = await getPrisma();
    let resolvedTeacherId = input.teacherId;

    if (isTeacherRole(req.auth.role)) {
      const myTeacher = await prisma.teacher.findFirst({
        where: { schoolId: scope.schoolId, userId: req.auth.userId },
        select: { id: true },
      });
      if (!myTeacher) {
        throw new ApiError(404, "TEACHER_PROFILE_NOT_FOUND", "No teacher profile is linked to your account in this school.");
      }
      if (resolvedTeacherId && resolvedTeacherId !== myTeacher.id) {
        throw new ApiError(403, "FORBIDDEN", "Teachers can only submit leave requests for themselves.");
      }
      resolvedTeacherId = myTeacher.id;
    } else {
      if (!resolvedTeacherId) {
        throw new ApiError(400, "TEACHER_REQUIRED", "Please select a teacher.");
      }
      const teacher = await prisma.teacher.findFirst({
        where: { id: resolvedTeacherId, schoolId: scope.schoolId },
        select: { id: true },
      });
      if (!teacher) {
        throw new ApiError(404, "TEACHER_NOT_FOUND", "Selected teacher was not found in this school.");
      }
    }

    const data = await prisma.teacherLeave.create({
      data: {
        teacherId: resolvedTeacherId,
        leaveType: input.leaveType,
        fromDate: input.fromDate,
        toDate: input.toDate,
        reason: input.reason,
        schoolId: scope.schoolId,
      },
      include: { teacher: { select: { id: true, fullName: true, employeeCode: true, department: true } } },
    });
    res.status(201).json({ data });
  } catch (e) { next(e); }
});

teacherLeavesRouter.patch("/:id/status", requireApprover, async (req, res, next) => {
  try {
    const scope = getSchoolScopeFromRequest(req);
    if (!scope.schoolId) throw new ApiError(400, "SCHOOL_REQUIRED", "School context required.");
    const { status, reviewNotes } = z.object({ status: z.enum(["Approved", "Rejected"]), reviewNotes: z.string().optional() }).parse(req.body);
    if (!req.auth) throw new ApiError(401, "AUTH_REQUIRED", "Authentication required.");
    await requireSchoolMembership({ schoolId: scope.schoolId, userId: req.auth.userId });

    const prisma = await getPrisma();
    await requireScopedResource(() => prisma.teacherLeave.findUnique({ where: { id: req.params.id! } }), scope);
    const data = await prisma.teacherLeave.update({
      where: { id: req.params.id! },
      data: { status, reviewNotes: reviewNotes ?? null, reviewedById: req.auth.userId },
      include: { teacher: { select: { id: true, fullName: true, employeeCode: true, department: true } } },
    });
    res.json({ data });
  } catch (e) { next(e); }
});

teacherLeavesRouter.delete("/:id", requireAuth, async (req, res, next) => {
  try {
    const scope = getSchoolScopeFromRequest(req);
    if (!scope.schoolId) throw new ApiError(400, "SCHOOL_REQUIRED", "School context required.");
    if (!req.auth) throw new ApiError(401, "AUTH_REQUIRED", "Authentication required.");
    await requireSchoolMembership({ schoolId: scope.schoolId, userId: req.auth.userId });

    const prisma = await getPrisma();
    const existing = await requireScopedResource(
      () => prisma.teacherLeave.findUnique({
        where: { id: req.params.id! },
        include: { teacher: { select: { userId: true } } },
      }),
      scope,
    );

    if (isTeacherRole(req.auth.role)) {
      if (existing.teacher.userId !== req.auth.userId) {
        throw new ApiError(403, "FORBIDDEN", "You can only cancel your own leave requests.");
      }
      if (existing.status !== "Pending") {
        throw new ApiError(400, "LEAVE_ALREADY_REVIEWED", "Only pending leave requests can be cancelled.");
      }
    }

    await prisma.teacherLeave.delete({ where: { id: req.params.id! } });
    res.json({ data: { deleted: true } });
  } catch (e) { next(e); }
});
