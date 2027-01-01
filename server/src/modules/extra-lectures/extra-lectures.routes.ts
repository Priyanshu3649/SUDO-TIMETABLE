import { Router } from "express";
import { z } from "zod";

import { getPrisma } from "../../config/prisma.js";
import { authenticateJwtMiddleware, requireApprover } from "../../middleware/auth.middleware.js";
import { getSchoolScopeFromRequest, requireScopedResource } from "../../utils/school-scope.js";
import { ApiError } from "../../utils/api-error.js";

export const extraLecturesRouter = Router();
extraLecturesRouter.use(authenticateJwtMiddleware);

const createExtraLectureSchema = z.object({
  teacherId: z.string().min(1),
  classId: z.string().min(1),
  subjectId: z.string().min(1),
  proposedDate: z.string().min(1),
  proposedSlotId: z.string().min(1),
  reason: z.string().min(1).max(255),
});

extraLecturesRouter.get("/", async (request, response, next) => {
  try {
    const prisma = await getPrisma();
    const scope = getSchoolScopeFromRequest(request);
    const data = await prisma.extraLectureRequest.findMany({
      where: scope.schoolId ? { schoolId: scope.schoolId } : {},
      orderBy: { createdAt: "desc" },
    });
    response.json({ data });
  } catch (error) {
    next(error);
  }
});

extraLecturesRouter.post("/", async (request, response, next) => {
  try {
    const payload = createExtraLectureSchema.parse(request.body);
    const prisma = await getPrisma();
    const scope = getSchoolScopeFromRequest(request);
    const data = await prisma.extraLectureRequest.create({
      data: { ...payload, schoolId: scope.schoolId, status: "Pending" },
    });
    response.status(201).json({ data });
  } catch (error) {
    next(error);
  }
});

extraLecturesRouter.patch("/:id/status", requireApprover, async (request, response, next) => {
  try {
    const { status } = z.object({ status: z.enum(["Approved", "Rejected"]) }).parse(request.body);
    const prisma = await getPrisma();
    const scope = getSchoolScopeFromRequest(request);
    if (!scope.schoolId) throw new ApiError(400, "SCHOOL_REQUIRED", "School context required.");
    await requireScopedResource(
      () => prisma.extraLectureRequest.findUnique({ where: { id: String(request.params.id) } }),
      scope,
    );
    const data = await prisma.extraLectureRequest.update({
      where: { id: String(request.params.id) },
      data: { status },
    });
    response.json({ data });
  } catch (error) {
    next(error);
  }
});
