import { Router } from "express";
import { z } from "zod";
import { getPrisma } from "../../config/prisma.js";
import { requireAuth, requireApprover } from "../../middleware/auth.middleware.js";
import { getSchoolScopeFromRequest, requireScopedResource } from "../../utils/school-scope.js";
import { ApiError } from "../../utils/api-error.js";

export const teacherLeavesRouter = Router();

const createSchema = z.object({
  teacherId: z.string().uuid(),
  leaveType: z.enum(["SickLeave","CasualLeave","EarnedLeave","MaternityLeave","EmergencyLeave","Other"]).default("CasualLeave"),
  fromDate: z.string().min(1),
  toDate: z.string().min(1),
  reason: z.string().min(1).max(500),
});

teacherLeavesRouter.get("/", requireAuth, async (req, res, next) => {
  try {
    const scope = getSchoolScopeFromRequest(req);
    if (!scope.schoolId) throw new ApiError(400, "SCHOOL_REQUIRED", "School context required.");
    const prisma = await getPrisma();
    const { status, teacherId } = req.query as Record<string, string>;
    const data = await prisma.teacherLeave.findMany({
      where: { schoolId: scope.schoolId, ...(status ? { status } : {}), ...(teacherId ? { teacherId } : {}) },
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
    const input = createSchema.parse(req.body);
    const prisma = await getPrisma();
    const data = await prisma.teacherLeave.create({
      data: { ...input, schoolId: scope.schoolId },
      include: { teacher: { select: { id: true, fullName: true } } },
    });
    res.status(201).json({ data });
  } catch (e) { next(e); }
});

teacherLeavesRouter.patch("/:id/status", requireApprover, async (req, res, next) => {
  try {
    const scope = getSchoolScopeFromRequest(req);
    if (!scope.schoolId) throw new ApiError(400, "SCHOOL_REQUIRED", "School context required.");
    const { status, reviewNotes } = z.object({ status: z.enum(["Approved","Rejected"]), reviewNotes: z.string().optional() }).parse(req.body);
    if (!req.auth) throw new ApiError(401, "AUTH_REQUIRED", "Authentication required.");
    const prisma = await getPrisma();
    await requireScopedResource(() => prisma.teacherLeave.findUnique({ where: { id: req.params.id! } }), scope);
    const data = await prisma.teacherLeave.update({
      where: { id: req.params.id! },
      data: { status, reviewNotes: reviewNotes ?? null, reviewedById: req.auth.userId },
    });
    res.json({ data });
  } catch (e) { next(e); }
});

teacherLeavesRouter.delete("/:id", requireAuth, async (req, res, next) => {
  try {
    const scope = getSchoolScopeFromRequest(req);
    if (!scope.schoolId) throw new ApiError(400, "SCHOOL_REQUIRED", "School context required.");
    const prisma = await getPrisma();
    await requireScopedResource(() => prisma.teacherLeave.findUnique({ where: { id: req.params.id! } }), scope);
    await prisma.teacherLeave.delete({ where: { id: req.params.id! } });
    res.json({ data: { deleted: true } });
  } catch (e) { next(e); }
});
