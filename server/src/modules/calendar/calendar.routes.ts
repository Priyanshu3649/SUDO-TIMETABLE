import { Router } from "express";
import { z } from "zod";

import { getPrisma } from "../../config/prisma.js";
import { authenticateJwtMiddleware, requireAdmin } from "../../middleware/auth.middleware.js";
import { getSchoolScopeFromRequest } from "../../utils/school-scope.js";

export const calendarRouter = Router();
calendarRouter.use(authenticateJwtMiddleware);

const dayOrderOverrideSchema = z.object({
  date: z.string().min(1),
  followDayOfWeek: z.enum([
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
  ]),
  reason: z.string().min(1),
});

calendarRouter.get("/overrides", async (request, response, next) => {
  try {
    const prisma = await getPrisma();
    const scope = getSchoolScopeFromRequest(request);
    const data = await prisma.calendarOverride.findMany({
      where: scope.schoolId ? { schoolId: scope.schoolId } : {},
      orderBy: { date: "asc" },
    });
    response.json({ data });
  } catch (error) {
    next(error);
  }
});

calendarRouter.post("/overrides", requireAdmin, async (request, response, next) => {
  try {
    const payload = dayOrderOverrideSchema.parse(request.body);
    const prisma = await getPrisma();
    const scope = getSchoolScopeFromRequest(request);
    const data = await prisma.calendarOverride.create({
      data: { ...payload, schoolId: scope.schoolId },
    });
    response.status(201).json({ data });
  } catch (error) {
    next(error);
  }
});
