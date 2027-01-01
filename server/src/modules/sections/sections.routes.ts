import { Router } from "express";
import { z } from "zod";
import { getPrisma } from "../../config/prisma.js";
import { databaseIdSchema } from "../../database/database.schemas.js";
import { requireAdmin, requireAuth } from "../../middleware/auth.middleware.js";
import { requirePermission } from "../../middleware/permission.middleware.js";
import { ApiError } from "../../utils/api-error.js";
import { getSchoolScopeFromRequest, requireScopedResource } from "../../utils/school-scope.js";

export const sectionsRouter = Router();

export const sectionCreateSchema = z.object({
  classId: databaseIdSchema,
  name: z.string().trim().min(1).max(40),
  capacity: z.number().int().min(1).max(1000).default(40),
  classTeacherId: databaseIdSchema.nullable().optional(),
  roomNumber: z.string().trim().max(64).nullable().optional(),
});

export const sectionUpdateSchema = sectionCreateSchema.partial();

export const sectionListQuerySchema = z.object({
  classId: databaseIdSchema.optional(),
});

sectionsRouter.get("/", requireAuth, requirePermission("classes", "view"), async (req, res, next) => {
  try {
    const scope = getSchoolScopeFromRequest(req);
    if (!scope.schoolId) throw new ApiError(400, "SCHOOL_REQUIRED", "School context required.");
    const query = sectionListQuerySchema.parse(req.query);
    const prisma = await getPrisma();
    const data = await prisma.section.findMany({
      where: { schoolId: scope.schoolId, ...(query.classId ? { classId: query.classId } : {}) },
      orderBy: { name: "asc" },
    });
    res.json({ data });
  } catch (e) { next(e); }
});

sectionsRouter.post("/", requireAdmin, requirePermission("classes", "create"), async (req, res, next) => {
  try {
    const scope = getSchoolScopeFromRequest(req);
    if (!scope.schoolId) throw new ApiError(400, "SCHOOL_REQUIRED", "School context required.");
    const input = sectionCreateSchema.parse(req.body);
    const prisma = await getPrisma();
    await requireScopedResource(() => prisma.class.findUnique({ where: { id: input.classId } }), scope);
    const data = await prisma.section.create({ data: { ...input, schoolId: scope.schoolId } });
    res.status(201).json({ data });
  } catch (e) { next(e); }
});

sectionsRouter.put("/:id", requireAdmin, requirePermission("classes", "edit"), async (req, res, next) => {
  try {
    const scope = getSchoolScopeFromRequest(req);
    if (!scope.schoolId) throw new ApiError(400, "SCHOOL_REQUIRED", "School context required.");
    const input = sectionUpdateSchema.parse(req.body);
    const prisma = await getPrisma();
    await requireScopedResource(() => prisma.section.findUnique({ where: { id: req.params.id! } }), scope);
    if (input.classId) {
      await requireScopedResource(() => prisma.class.findUnique({ where: { id: input.classId! } }), scope);
    }
    const data = await prisma.section.update({ where: { id: req.params.id! }, data: input });
    res.json({ data });
  } catch (e) { next(e); }
});

sectionsRouter.delete("/:id", requireAdmin, requirePermission("classes", "delete"), async (req, res, next) => {
  try {
    const scope = getSchoolScopeFromRequest(req);
    if (!scope.schoolId) throw new ApiError(400, "SCHOOL_REQUIRED", "School context required.");
    const prisma = await getPrisma();
    await requireScopedResource(() => prisma.section.findUnique({ where: { id: req.params.id! } }), scope);
    await prisma.section.delete({ where: { id: req.params.id! } });
    res.json({ data: { deleted: true } });
  } catch (e) { next(e); }
});
