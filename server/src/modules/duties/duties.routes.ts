import { Router } from "express";
import { z } from "zod";

import { getPrisma } from "../../config/prisma.js";
import { authenticateJwtMiddleware, requireAdmin } from "../../middleware/auth.middleware.js";
import { getSchoolScopeFromRequest } from "../../utils/school-scope.js";

export const dutiesRouter = Router();
dutiesRouter.use(authenticateJwtMiddleware);

const dutySchema = z.object({
  teacherId: z.string().min(1),
  dutyType: z.enum(["Break", "Corridor", "Playground", "Gate", "Assembly"]),
  dayOfWeek: z.string().min(1),
  location: z.string().min(1),
});

dutiesRouter.get("/", async (request, response, next) => {
  try {
    const prisma = await getPrisma();
    const scope = getSchoolScopeFromRequest(request);
    const data = await prisma.dutyAllocation.findMany({
      where: scope.schoolId ? { schoolId: scope.schoolId } : {},
    });
    response.json({ data });
  } catch (error) {
    next(error);
  }
});

dutiesRouter.post("/", requireAdmin, async (request, response, next) => {
  try {
    const payload = dutySchema.parse(request.body);
    const prisma = await getPrisma();
    const scope = getSchoolScopeFromRequest(request);
    const data = await prisma.dutyAllocation.create({
      data: { ...payload, schoolId: scope.schoolId },
    });
    response.status(201).json({ data });
  } catch (error) {
    next(error);
  }
});
