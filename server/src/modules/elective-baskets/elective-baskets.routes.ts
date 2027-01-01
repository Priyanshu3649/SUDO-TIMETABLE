import { Router } from "express";
import { z } from "zod";
import { getPrisma } from "../../config/prisma.js";
import { databaseIdSchema } from "../../database/database.schemas.js";
import { requireAdmin, requireAuth } from "../../middleware/auth.middleware.js";
import { requirePermission } from "../../middleware/permission.middleware.js";
import { ApiError } from "../../utils/api-error.js";
import { getSchoolScopeFromRequest, requireScopedResource } from "../../utils/school-scope.js";

export const electiveBasketsRouter = Router();

const electiveBasketBaseSchema = z.object({
  name: z.string().trim().min(1).max(120),
  classId: databaseIdSchema.nullable().optional(),
  classIds: z.array(databaseIdSchema).max(500).optional(),
  subjectIds: z.array(databaseIdSchema).min(1),
  minChoices: z.number().int().min(1).default(1),
  maxChoices: z.number().int().min(1).default(1),
});

const choicesOrdered = (value: { minChoices?: number; maxChoices?: number }) =>
  value.minChoices === undefined ||
  value.maxChoices === undefined ||
  value.maxChoices >= value.minChoices;

export const electiveBasketCreateSchema = electiveBasketBaseSchema.refine(choicesOrdered, {
  message: "maxChoices must be greater than or equal to minChoices.",
  path: ["maxChoices"],
});

export const electiveBasketUpdateSchema = electiveBasketBaseSchema.partial().refine(choicesOrdered, {
  message: "maxChoices must be greater than or equal to minChoices.",
  path: ["maxChoices"],
});

export const electiveBasketListQuerySchema = z.object({
  classId: databaseIdSchema.optional(),
});

electiveBasketsRouter.get("/", requireAuth, requirePermission("elective-baskets", "view"), async (req, res, next) => {
  try {
    const scope = getSchoolScopeFromRequest(req);
    if (!scope.schoolId) throw new ApiError(400, "SCHOOL_REQUIRED", "School context required.");
    const query = electiveBasketListQuerySchema.parse(req.query);
    const prisma = await getPrisma();
    const data = await prisma.electiveBasket.findMany({
      where: { schoolId: scope.schoolId, ...(query.classId ? { classId: query.classId } : {}) },
      orderBy: { name: "asc" },
    });
    res.json({ data });
  } catch (e) { next(e); }
});

electiveBasketsRouter.post("/", requireAdmin, requirePermission("elective-baskets", "create"), async (req, res, next) => {
  try {
    const scope = getSchoolScopeFromRequest(req);
    if (!scope.schoolId) throw new ApiError(400, "SCHOOL_REQUIRED", "School context required.");
    const input = electiveBasketCreateSchema.parse(req.body);
    const prisma = await getPrisma();
    if (input.classId) {
      await requireScopedResource(() => prisma.class.findUnique({ where: { id: input.classId! } }), scope);
    }
    for (const cid of input.classIds ?? []) {
      await requireScopedResource(() => prisma.class.findUnique({ where: { id: cid } }), scope);
    }
    const data = await prisma.electiveBasket.create({ data: { ...input, schoolId: scope.schoolId } });
    res.status(201).json({ data });
  } catch (e) { next(e); }
});

electiveBasketsRouter.put("/:id", requireAdmin, requirePermission("elective-baskets", "edit"), async (req, res, next) => {
  try {
    const scope = getSchoolScopeFromRequest(req);
    if (!scope.schoolId) throw new ApiError(400, "SCHOOL_REQUIRED", "School context required.");
    const input = electiveBasketUpdateSchema.parse(req.body);
    const prisma = await getPrisma();
    await requireScopedResource(() => prisma.electiveBasket.findUnique({ where: { id: req.params.id! } }), scope);
    if (input.classId) {
      await requireScopedResource(() => prisma.class.findUnique({ where: { id: input.classId! } }), scope);
    }
    for (const cid of input.classIds ?? []) {
      await requireScopedResource(() => prisma.class.findUnique({ where: { id: cid } }), scope);
    }
    const data = await prisma.electiveBasket.update({ where: { id: req.params.id! }, data: input });
    res.json({ data });
  } catch (e) { next(e); }
});

electiveBasketsRouter.delete("/:id", requireAdmin, requirePermission("elective-baskets", "delete"), async (req, res, next) => {
  try {
    const scope = getSchoolScopeFromRequest(req);
    if (!scope.schoolId) throw new ApiError(400, "SCHOOL_REQUIRED", "School context required.");
    const prisma = await getPrisma();
    await requireScopedResource(() => prisma.electiveBasket.findUnique({ where: { id: req.params.id! } }), scope);
    await prisma.electiveBasket.delete({ where: { id: req.params.id! } });
    res.json({ data: { deleted: true } });
  } catch (e) { next(e); }
});
