import { Router } from "express";
import { z } from "zod";

import { getPrisma } from "../../config/prisma.js";
import { authenticateJwtMiddleware, requireAdmin } from "../../middleware/auth.middleware.js";
import { getSchoolScopeFromRequest } from "../../utils/school-scope.js";

export const examsRouter = Router();
examsRouter.use(authenticateJwtMiddleware);

const examEntrySchema = z.object({
  subjectId: z.string().min(1),
  classId: z.string().min(1),
  roomId: z.string().min(1),
  invigilatorId: z.string().min(1),
  examDate: z.string().min(1),
  startTime: z.string().min(1),
  durationMinutes: z.number().int().min(15).max(360),
});

examsRouter.get("/", async (request, response, next) => {
  try {
    const prisma = await getPrisma();
    const scope = getSchoolScopeFromRequest(request);
    const data = await prisma.examSchedule.findMany({
      where: scope.schoolId ? { schoolId: scope.schoolId } : {},
      orderBy: { examDate: "asc" },
    });
    response.json({ data });
  } catch (error) {
    next(error);
  }
});

examsRouter.post("/", requireAdmin, async (request, response, next) => {
  try {
    const payload = examEntrySchema.parse(request.body);
    const prisma = await getPrisma();
    const scope = getSchoolScopeFromRequest(request);
    const data = await prisma.examSchedule.create({
      data: { ...payload, schoolId: scope.schoolId },
    });
    response.status(201).json({ data });
  } catch (error) {
    next(error);
  }
});
