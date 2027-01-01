import { Router } from "express";
import { z } from "zod";

import { getPrisma } from "../../config/prisma.js";
import { authenticateJwtMiddleware } from "../../middleware/auth.middleware.js";
import {
  getSchoolScopeFromRequest,
  requireScopedResource,
} from "../../utils/school-scope.js";

export const syllabusRouter = Router();
syllabusRouter.use(authenticateJwtMiddleware);

const syllabusUpdateSchema = z.object({
  subjectId: z.string().min(1),
  classId: z.string().min(1),
  totalChapters: z.number().int().min(1),
  completedChapters: z.number().int().min(0),
});

syllabusRouter.get("/", async (request, response, next) => {
  try {
    const prisma = await getPrisma();
    const scope = getSchoolScopeFromRequest(request);
    const data = await prisma.syllabusProgress.findMany({
      where: scope.schoolId ? { schoolId: scope.schoolId } : {},
    });
    response.json({ data });
  } catch (error) {
    next(error);
  }
});

syllabusRouter.put("/", async (request, response, next) => {
  try {
    const payload = syllabusUpdateSchema.parse(request.body);
    const prisma = await getPrisma();
    const scope = getSchoolScopeFromRequest(request);
    await requireScopedResource(
      () => prisma.class.findUnique({ where: { id: payload.classId } }),
      scope,
    );
    await requireScopedResource(
      () => prisma.subject.findUnique({ where: { id: payload.subjectId } }),
      scope,
    );
    const data = await prisma.syllabusProgress.upsert({
      where: { classId_subjectId: { classId: payload.classId, subjectId: payload.subjectId } },
      update: {
        totalChapters: payload.totalChapters,
        completedChapters: payload.completedChapters,
        schoolId: scope.schoolId,
      },
      create: { ...payload, schoolId: scope.schoolId },
    });
    response.json({ data });
  } catch (error) {
    next(error);
  }
});
