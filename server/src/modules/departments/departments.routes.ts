import { Router } from "express";
import { z } from "zod";
import { getPrisma } from "../../config/prisma.js";
import { requireAuth, requireAdmin } from "../../middleware/auth.middleware.js";
import { requirePermission } from "../../middleware/permission.middleware.js";
import { getSchoolScopeFromRequest, requireScopedResource } from "../../utils/school-scope.js";
import { ApiError } from "../../utils/api-error.js";

export const departmentsRouter = Router();

const schema = z.object({ name: z.string().trim().min(1).max(120), code: z.string().trim().max(24).optional(), headTeacherId: z.string().uuid().nullable().optional() });

departmentsRouter.get("/", requireAuth, requirePermission("departments", "view"), async (req, res, next) => {
  try {
    const scope = getSchoolScopeFromRequest(req);
    if (!scope.schoolId) throw new ApiError(400, "SCHOOL_REQUIRED", "School context required.");
    const prisma = await getPrisma();
    const data = await prisma.department.findMany({ where: { schoolId: scope.schoolId }, orderBy: { name: "asc" } });
    res.json({ data });
  } catch (e) { next(e); }
});

departmentsRouter.post("/", requireAdmin, requirePermission("departments", "create"), async (req, res, next) => {
  try {
    const scope = getSchoolScopeFromRequest(req);
    if (!scope.schoolId) throw new ApiError(400, "SCHOOL_REQUIRED", "School context required.");
    const input = schema.parse(req.body);
    const prisma = await getPrisma();
    const data = await prisma.department.create({ data: { ...input, schoolId: scope.schoolId } });
    res.status(201).json({ data });
  } catch (e) { next(e); }
});

departmentsRouter.put("/:id", requireAdmin, requirePermission("departments", "edit"), async (req, res, next) => {
  try {
    const scope = getSchoolScopeFromRequest(req);
    if (!scope.schoolId) throw new ApiError(400, "SCHOOL_REQUIRED", "School context required.");
    const input = schema.partial().parse(req.body);
    const prisma = await getPrisma();
    await requireScopedResource(() => prisma.department.findUnique({ where: { id: req.params.id! } }), scope);
    const data = await prisma.department.update({ where: { id: req.params.id! }, data: input });
    res.json({ data });
  } catch (e) { next(e); }
});

departmentsRouter.delete("/:id", requireAdmin, requirePermission("departments", "delete"), async (req, res, next) => {
  try {
    const scope = getSchoolScopeFromRequest(req);
    if (!scope.schoolId) throw new ApiError(400, "SCHOOL_REQUIRED", "School context required.");
    const prisma = await getPrisma();
    await requireScopedResource(() => prisma.department.findUnique({ where: { id: req.params.id! } }), scope);
    await prisma.department.delete({ where: { id: req.params.id! } });
    res.json({ data: { deleted: true } });
  } catch (e) { next(e); }
});
