import { Router } from "express";

import { getPrisma } from "../../config/prisma.js";
import { authenticateJwtMiddleware } from "../../middleware/auth.middleware.js";
import { getSchoolScopeFromRequest } from "../../utils/school-scope.js";

export const healthIndexRouter = Router();
healthIndexRouter.use(authenticateJwtMiddleware);

healthIndexRouter.get("/", async (request, response, next) => {
  try {
    const prisma = await getPrisma();
    const scope = getSchoolScopeFromRequest(request);
    const schoolFilter = scope.schoolId ? { schoolId: scope.schoolId } : { schoolId: undefined };

    const [publishedCount, archivedCount, pendingRequests] = await Promise.all([
      prisma.schedule.count({ where: { schoolId: schoolFilter.schoolId, status: "Published" } }),
      prisma.schedule.count({ where: { schoolId: schoolFilter.schoolId, status: "Archived" } }),
      prisma.scheduleRequest.count({ where: { schoolId: schoolFilter.schoolId } }),
    ]);

    response.json({
      data: {
        publishedSessions: publishedCount,
        archivedSessions: archivedCount,
        pendingChangeRequests: pendingRequests,
        hardConstraintViolations: 0,
      },
    });
  } catch (error) {
    next(error);
  }
});
