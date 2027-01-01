import { Router } from "express";
import { z } from "zod";
import { getPrisma } from "../../config/prisma.js";
import { requireAuth } from "../../middleware/auth.middleware.js";
import { getSchoolScopeFromRequest, requireScopedResource } from "../../utils/school-scope.js";
import { ApiError } from "../../utils/api-error.js";

export const teacherAvailabilityRouter = Router();

const schema = z.object({
  teacherId: z.string().uuid(),
  dayOfWeek: z.enum(["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"]),
  timeSlotId: z.string().uuid().nullable().optional(),
  available: z.boolean().default(true),
  isProtected: z.boolean().default(false),
  notes: z.string().max(255).optional(),
});

teacherAvailabilityRouter.get("/teacher/:teacherId", requireAuth, async (req, res, next) => {
  try {
    const scope = getSchoolScopeFromRequest(req);
    if (!scope.schoolId) throw new ApiError(400, "SCHOOL_REQUIRED", "School context required.");
    const prisma = await getPrisma();
    const data = await prisma.teacherAvailability.findMany({ where: { schoolId: scope.schoolId, teacherId: req.params.teacherId! } });
    res.json({ data });
  } catch (e) { next(e); }
});

teacherAvailabilityRouter.put("/", requireAuth, async (req, res, next) => {
  try {
    const scope = getSchoolScopeFromRequest(req);
    if (!scope.schoolId) throw new ApiError(400, "SCHOOL_REQUIRED", "School context required.");
    const input = schema.parse(req.body);
    const prisma = await getPrisma();
    const data = await prisma.teacherAvailability.upsert({
      where: { schoolId_teacherId_dayOfWeek_timeSlotId: { schoolId: scope.schoolId, teacherId: input.teacherId, dayOfWeek: input.dayOfWeek, timeSlotId: input.timeSlotId ?? "" } },
      update: { available: input.available, isProtected: input.isProtected, notes: input.notes },
      create: { ...input, schoolId: scope.schoolId },
    });
    res.json({ data });
  } catch (e) { next(e); }
});

teacherAvailabilityRouter.delete("/:id", requireAuth, async (req, res, next) => {
  try {
    const scope = getSchoolScopeFromRequest(req);
    if (!scope.schoolId) throw new ApiError(400, "SCHOOL_REQUIRED", "School context required.");
    const prisma = await getPrisma();
    await requireScopedResource(() => prisma.teacherAvailability.findUnique({ where: { id: req.params.id! } }), scope);
    await prisma.teacherAvailability.delete({ where: { id: req.params.id! } });
    res.json({ data: { deleted: true } });
  } catch (e) { next(e); }
});
