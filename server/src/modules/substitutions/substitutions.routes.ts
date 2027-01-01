import { Router } from "express";
import { z } from "zod";

import { getPrisma } from "../../config/prisma.js";
import { authenticateJwtMiddleware, requireApprover } from "../../middleware/auth.middleware.js";
import { getSchoolScopeFromRequest } from "../../utils/school-scope.js";
import {
  assignBatchController,
  assignController,
  generateForAbsenceController,
  getSuggestionsController,
  listByAbsenceController,
  listByDateController,
} from "./substitutions.controller.js";

export const substitutionsRouter = Router();

substitutionsRouter.use(authenticateJwtMiddleware);

const rankQuerySchema = z.object({
  dayOfWeek: z.enum(["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]),
  timeSlotId: z.string().min(1),
  absentTeacherId: z.string().min(1),
});

// Keep /candidates endpoint for direct slot lookup (must be before /:id routes)
substitutionsRouter.get("/candidates", async (request, response, next) => {
  try {
    const query = rankQuerySchema.parse(request.query);
    const prisma = await getPrisma();
    const scope = getSchoolScopeFromRequest(request);

    const busyTeachers = await prisma.schedule.findMany({
      where: {
        dayOfWeek: query.dayOfWeek,
        timeSlotId: query.timeSlotId,
        status: "Published",
        ...(scope.schoolId ? { schoolId: scope.schoolId } : {}),
      },
      select: { teacherId: true },
    });

    const busyIds = new Set(busyTeachers.map((b) => b.teacherId));
    busyIds.add(query.absentTeacherId);

    const available = await prisma.teacher.findMany({
      where: {
        ...(scope.schoolId ? { schoolId: scope.schoolId } : {}),
        id: { notIn: Array.from(busyIds) },
      },
      select: {
        id: true,
        fullName: true,
        department: true,
        numericCode: true,
        alphaCode: true,
        _count: { select: { schedules: { where: { status: "Published" } } } },
      },
    });

    const ranked = available
      .map((t) => ({
        id: t.id,
        fullName: t.fullName,
        department: t.department,
        numericCode: t.numericCode,
        alphaCode: t.alphaCode,
        weeklyLoad: t._count.schedules,
      }))
      .sort((a, b) => a.weeklyLoad - b.weeklyLoad);

    response.json({ data: ranked });
  } catch (error) {
    next(error);
  }
});

// Full substitutions workflow endpoints wired to substitutions.controller.ts
substitutionsRouter.get("/", listByDateController);
substitutionsRouter.get("/by-absence/:absenceId", listByAbsenceController);
substitutionsRouter.post("/generate/:absenceId", requireApprover, generateForAbsenceController);
substitutionsRouter.post("/save-assignments", requireApprover, assignBatchController);
substitutionsRouter.put("/:id/assign", requireApprover, assignController);
substitutionsRouter.get("/:id/suggestions", getSuggestionsController);
