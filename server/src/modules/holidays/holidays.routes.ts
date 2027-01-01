import { Router } from "express";
import { z } from "zod";
import { getPrisma } from "../../config/prisma.js";
import { requireAuth, requireAdmin } from "../../middleware/auth.middleware.js";
import { getSchoolScopeFromRequest, requireScopedResource } from "../../utils/school-scope.js";
import { ApiError } from "../../utils/api-error.js";

export const holidaysRouter = Router();

const schema = z.object({
  name: z.string().trim().min(1).max(160),
  date: z.string().min(1),
  endDate: z.string().optional(),
  holidayType: z.enum(["Holiday", "HalfDay", "Event", "Exam", "PTM", "Sports", "Special"]).default("Holiday"),
  description: z.string().optional(),
});

holidaysRouter.get("/", requireAuth, async (req, res, next) => {
  try {
    const scope = getSchoolScopeFromRequest(req);
    if (!scope.schoolId) throw new ApiError(400, "SCHOOL_REQUIRED", "School context required.");
    const prisma = await getPrisma();
    const data = await prisma.schoolHoliday.findMany({ where: { schoolId: scope.schoolId }, orderBy: { date: "asc" } });
    res.json({ data });
  } catch (e) { next(e); }
});

holidaysRouter.post("/", requireAdmin, async (req, res, next) => {
  try {
    const scope = getSchoolScopeFromRequest(req);
    if (!scope.schoolId) throw new ApiError(400, "SCHOOL_REQUIRED", "School context required.");
    const input = schema.parse(req.body);
    const prisma = await getPrisma();
    const data = await prisma.schoolHoliday.create({ data: { ...input, schoolId: scope.schoolId } });
    res.status(201).json({ data });
  } catch (e) { next(e); }
});

holidaysRouter.put("/:id", requireAdmin, async (req, res, next) => {
  try {
    const scope = getSchoolScopeFromRequest(req);
    if (!scope.schoolId) throw new ApiError(400, "SCHOOL_REQUIRED", "School context required.");
    const input = schema.partial().parse(req.body);
    const prisma = await getPrisma();
    await requireScopedResource(() => prisma.schoolHoliday.findUnique({ where: { id: req.params.id! } }), scope);
    const data = await prisma.schoolHoliday.update({ where: { id: req.params.id! }, data: input });
    res.json({ data });
  } catch (e) { next(e); }
});

holidaysRouter.delete("/:id", requireAdmin, async (req, res, next) => {
  try {
    const scope = getSchoolScopeFromRequest(req);
    if (!scope.schoolId) throw new ApiError(400, "SCHOOL_REQUIRED", "School context required.");
    const prisma = await getPrisma();
    await requireScopedResource(() => prisma.schoolHoliday.findUnique({ where: { id: req.params.id! } }), scope);
    await prisma.schoolHoliday.delete({ where: { id: req.params.id! } });
    res.json({ data: { deleted: true } });
  } catch (e) { next(e); }
});
