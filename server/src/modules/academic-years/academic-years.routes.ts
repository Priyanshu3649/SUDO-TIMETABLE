import { Router } from "express";
import { z } from "zod";
import { getPrisma } from "../../config/prisma.js";
import { requireAuth, requireAdmin } from "../../middleware/auth.middleware.js";
import { getSchoolScopeFromRequest, requireScopedResource } from "../../utils/school-scope.js";
import { ApiError } from "../../utils/api-error.js";

export const academicYearsRouter = Router();

const schema = z.object({
  name: z.string().trim().min(1).max(24),
  startDate: z.string().min(1),
  endDate: z.string().min(1),
  isActive: z.boolean().default(false),
});

academicYearsRouter.get("/", requireAuth, async (req, res, next) => {
  try {
    const scope = getSchoolScopeFromRequest(req);
    if (!scope.schoolId) throw new ApiError(400, "SCHOOL_REQUIRED", "School context required.");
    const prisma = await getPrisma();
    const data = await prisma.academicYear.findMany({ where: { schoolId: scope.schoolId }, orderBy: { startDate: "desc" } });
    res.json({ data });
  } catch (e) { next(e); }
});

academicYearsRouter.post("/", requireAdmin, async (req, res, next) => {
  try {
    const scope = getSchoolScopeFromRequest(req);
    if (!scope.schoolId) throw new ApiError(400, "SCHOOL_REQUIRED", "School context required.");
    const input = schema.parse(req.body);
    const prisma = await getPrisma();
    if (input.isActive) {
      await prisma.academicYear.updateMany({ where: { schoolId: scope.schoolId, isActive: true }, data: { isActive: false } });
    }
    const data = await prisma.academicYear.create({ data: { ...input, schoolId: scope.schoolId } });
    res.status(201).json({ data });
  } catch (e) { next(e); }
});

academicYearsRouter.put("/:id", requireAdmin, async (req, res, next) => {
  try {
    const scope = getSchoolScopeFromRequest(req);
    if (!scope.schoolId) throw new ApiError(400, "SCHOOL_REQUIRED", "School context required.");
    const input = schema.partial().parse(req.body);
    const prisma = await getPrisma();
    await requireScopedResource(() => prisma.academicYear.findUnique({ where: { id: req.params.id! } }), scope);
    if (input.isActive) {
      await prisma.academicYear.updateMany({ where: { schoolId: scope.schoolId, isActive: true, id: { not: req.params.id! } }, data: { isActive: false } });
    }
    const data = await prisma.academicYear.update({ where: { id: req.params.id! }, data: input });
    res.json({ data });
  } catch (e) { next(e); }
});

academicYearsRouter.delete("/:id", requireAdmin, async (req, res, next) => {
  try {
    const scope = getSchoolScopeFromRequest(req);
    if (!scope.schoolId) throw new ApiError(400, "SCHOOL_REQUIRED", "School context required.");
    const prisma = await getPrisma();
    await requireScopedResource(() => prisma.academicYear.findUnique({ where: { id: req.params.id! } }), scope);
    await prisma.academicYear.delete({ where: { id: req.params.id! } });
    res.json({ data: { deleted: true } });
  } catch (e) { next(e); }
});
