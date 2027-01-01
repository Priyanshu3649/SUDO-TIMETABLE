import { Prisma } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";

import { getPrisma } from "../../config/prisma.js";
import { requireAdmin, requireAuth } from "../../middleware/auth.middleware.js";
import { ApiError } from "../../utils/api-error.js";
import { asyncHandler } from "../../utils/async-handler.js";
import { sendData } from "../../utils/http-response.js";
import { getSchoolScopeFromRequest, requireSchoolMembership } from "../../utils/school-scope.js";
import {
  deleteController,
  listAllController,
  listByClassController,
  upsertController,
} from "./subject-allocations.controller.js";

export const subjectAllocationsRouter = Router();

const copyAllocationsSchema = z.object({
  sourceClassId: z.string().uuid(),
  targetClassIds: z.array(z.string().uuid()).min(1),
});

subjectAllocationsRouter.get("/", requireAuth, listAllController);
subjectAllocationsRouter.get("/class/:classId", requireAuth, listByClassController);
subjectAllocationsRouter.post("/", requireAuth, upsertController);
subjectAllocationsRouter.post(
  "/copy",
  requireAdmin,
  asyncHandler(async (request, response) => {
    const scope = getSchoolScopeFromRequest(request);
    if (!scope.schoolId || !request.auth) {
      throw new ApiError(400, "SCHOOL_REQUIRED", "School context is required.");
    }
    await requireSchoolMembership({
      schoolId: scope.schoolId,
      userId: request.auth.userId,
      allowedRoles: ["SchoolOwner", "SchoolAdmin"],
    });

    const { sourceClassId, targetClassIds } = copyAllocationsSchema.parse(request.body);
    const prisma = await getPrisma();

    const source = await prisma.subjectAllocation.findMany({
      where: { schoolId: scope.schoolId, classId: sourceClassId },
    });
    if (source.length === 0) {
      throw new ApiError(404, "NO_ALLOCATIONS", "Source class has no subject allocations to copy.");
    }

    let copiedCount = 0;
    await prisma.$transaction(async (tx) => {
      for (const targetClassId of targetClassIds) {
        if (targetClassId === sourceClassId) continue;
        for (const row of source) {
          await tx.subjectAllocation.upsert({
            where: {
              schoolId_subjectId_classId: {
                schoolId: scope.schoolId!,
                subjectId: row.subjectId,
                classId: targetClassId,
              },
            },
            update: {
              weeklyMinPeriods: row.weeklyMinPeriods,
              weeklyTargetPeriods: row.weeklyTargetPeriods,
              weeklyMaxPeriods: row.weeklyMaxPeriods,
              isExactQuota: row.isExactQuota,
              exactQuota: row.exactQuota,
              requiresLab: row.requiresLab,
              requiresDouble: row.requiresDouble,
              requiresTriple: row.requiresTriple,
              preferMorning: row.preferMorning,
              maxPerDay: row.maxPerDay,
              allowedDays:
                row.allowedDays === null
                  ? Prisma.DbNull
                  : (row.allowedDays as Prisma.InputJsonValue),
            },
            create: {
              schoolId: scope.schoolId!,
              classId: targetClassId,
              subjectId: row.subjectId,
              weeklyMinPeriods: row.weeklyMinPeriods,
              weeklyTargetPeriods: row.weeklyTargetPeriods,
              weeklyMaxPeriods: row.weeklyMaxPeriods,
              isExactQuota: row.isExactQuota,
              exactQuota: row.exactQuota,
              requiresLab: row.requiresLab,
              requiresDouble: row.requiresDouble,
              requiresTriple: row.requiresTriple,
              preferMorning: row.preferMorning,
              maxPerDay: row.maxPerDay,
              allowedDays:
                row.allowedDays === null
                  ? Prisma.DbNull
                  : (row.allowedDays as Prisma.InputJsonValue),
            },
          });
          copiedCount++;
        }
      }
    });

    sendData(response, request, { copiedCount });
  }),
);
subjectAllocationsRouter.delete("/:id", requireAuth, deleteController);
