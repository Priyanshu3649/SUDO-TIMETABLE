import { Router } from "express";
import { z } from "zod";

import { getPrisma } from "../../config/prisma.js";
import { authenticateJwtMiddleware, requireAdmin } from "../../middleware/auth.middleware.js";
import { ApiError } from "../../utils/api-error.js";
import { asyncHandler } from "../../utils/async-handler.js";
import { sendData } from "../../utils/http-response.js";
import { getSchoolScopeFromRequest } from "../../utils/school-scope.js";

export const collaborationRouter = Router();
collaborationRouter.use(authenticateJwtMiddleware);

// ── Draft Comments ───────────────────────────────────────────────────────────
collaborationRouter.get(
  "/comments",
  asyncHandler(async (request, response) => {
    const scope = getSchoolScopeFromRequest(request);
    if (!scope.schoolId) throw new ApiError(400, "SCHOOL_REQUIRED", "Select a school workspace.");
    const prisma = await getPrisma();
    const comments = await prisma.timetableComment.findMany({
      where: { schoolId: scope.schoolId },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    sendData(response, request, comments);
  }),
);

collaborationRouter.post(
  "/comments",
  asyncHandler(async (request, response) => {
    const scope = getSchoolScopeFromRequest(request);
    if (!scope.schoolId || !request.auth) throw new ApiError(400, "SCHOOL_REQUIRED", "School workspace required.");
    const { body, versionId, scheduleId } = z
      .object({
        body: z.string().trim().min(1).max(1000),
        versionId: z.string().optional(),
        scheduleId: z.string().optional(),
      })
      .parse(request.body);
    const prisma = await getPrisma();
    const user = await prisma.user.findUnique({
      where: { id: request.auth.userId },
      select: { name: true, email: true },
    });
    const comment = await prisma.timetableComment.create({
      data: {
        schoolId: scope.schoolId,
        versionId: versionId ?? null,
        scheduleId: scheduleId ?? null,
        authorId: request.auth.userId,
        authorName: user?.name ?? user?.email ?? "Staff",
        body,
      },
    });
    sendData(response, request, comment, 201);
  }),
);

collaborationRouter.delete(
  "/comments/:id",
  asyncHandler(async (request, response) => {
    const scope = getSchoolScopeFromRequest(request);
    if (!scope.schoolId) throw new ApiError(400, "SCHOOL_REQUIRED", "School workspace required.");
    const prisma = await getPrisma();
    await prisma.timetableComment.deleteMany({
      where: { id: request.params.id, schoolId: scope.schoolId },
    });
    sendData(response, request, { deleted: true });
  }),
);

// ── Teacher Peer Swap Requests ───────────────────────────────────────────────
collaborationRouter.get(
  "/swaps",
  asyncHandler(async (request, response) => {
    const scope = getSchoolScopeFromRequest(request);
    if (!scope.schoolId) throw new ApiError(400, "SCHOOL_REQUIRED", "School workspace required.");
    const prisma = await getPrisma();
    const swaps = await prisma.teacherSwapRequest.findMany({
      where: { schoolId: scope.schoolId },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    sendData(response, request, swaps);
  }),
);

collaborationRouter.post(
  "/swaps",
  asyncHandler(async (request, response) => {
    const scope = getSchoolScopeFromRequest(request);
    if (!scope.schoolId) throw new ApiError(400, "SCHOOL_REQUIRED", "School workspace required.");
    const input = z
      .object({
        sourceScheduleId: z.string().min(1),
        targetScheduleId: z.string().min(1),
        reason: z.string().trim().max(500).optional(),
      })
      .parse(request.body);

    const prisma = await getPrisma();
    const [src, tgt] = await Promise.all([
      prisma.schedule.findFirst({ where: { id: input.sourceScheduleId, schoolId: scope.schoolId } }),
      prisma.schedule.findFirst({ where: { id: input.targetScheduleId, schoolId: scope.schoolId } }),
    ]);
    if (!src || !tgt) throw new ApiError(404, "SCHEDULE_NOT_FOUND", "One or both schedule entries not found.");

    const swap = await prisma.teacherSwapRequest.create({
      data: {
        schoolId: scope.schoolId,
        requesterTeacherId: src.teacherId,
        targetTeacherId: tgt.teacherId,
        sourceScheduleId: src.id,
        targetScheduleId: tgt.id,
        reason: input.reason ?? null,
      },
    });
    sendData(response, request, swap, 201);
  }),
);

collaborationRouter.patch(
  "/swaps/:id",
  requireAdmin,
  asyncHandler(async (request, response) => {
    const scope = getSchoolScopeFromRequest(request);
    if (!scope.schoolId || !request.auth) throw new ApiError(400, "SCHOOL_REQUIRED", "School workspace required.");
    const { status } = z.object({ status: z.enum(["Approved", "Rejected"]) }).parse(request.body);
    const prisma = await getPrisma();
    const swap = await prisma.teacherSwapRequest.findFirst({
      where: { id: request.params.id, schoolId: scope.schoolId },
    });
    if (!swap) throw new ApiError(404, "NOT_FOUND", "Swap request not found.");

    if (status === "Approved") {
      const [src, tgt] = await Promise.all([
        prisma.schedule.findUnique({ where: { id: swap.sourceScheduleId } }),
        prisma.schedule.findUnique({ where: { id: swap.targetScheduleId } }),
      ]);
      if (src && tgt) {
        await prisma.$transaction([
          prisma.schedule.update({ where: { id: src.id }, data: { teacherId: tgt.teacherId, subjectId: tgt.subjectId } }),
          prisma.schedule.update({ where: { id: tgt.id }, data: { teacherId: src.teacherId, subjectId: src.subjectId } }),
          prisma.teacherSwapRequest.update({ where: { id: swap.id }, data: { status, reviewedById: request.auth.userId } }),
        ]);
      }
    } else {
      await prisma.teacherSwapRequest.update({
        where: { id: swap.id },
        data: { status, reviewedById: request.auth.userId },
      });
    }
    const updated = await prisma.teacherSwapRequest.findUnique({ where: { id: swap.id } });
    sendData(response, request, updated);
  }),
);

// ── Campus Buildings & Walking Transition Distances ──────────────────────────
collaborationRouter.get(
  "/buildings",
  asyncHandler(async (request, response) => {
    const scope = getSchoolScopeFromRequest(request);
    if (!scope.schoolId) throw new ApiError(400, "SCHOOL_REQUIRED", "School workspace required.");
    const prisma = await getPrisma();
    const buildings = await prisma.campusBuilding.findMany({
      where: { schoolId: scope.schoolId },
      orderBy: { name: "asc" },
    });
    sendData(response, request, buildings);
  }),
);

collaborationRouter.post(
  "/buildings",
  requireAdmin,
  asyncHandler(async (request, response) => {
    const scope = getSchoolScopeFromRequest(request);
    if (!scope.schoolId) throw new ApiError(400, "SCHOOL_REQUIRED", "School workspace required.");
    const { name, walkingMinutesMap } = z
      .object({
        name: z.string().trim().min(1).max(120),
        walkingMinutesMap: z.record(z.string(), z.number().min(0).max(60)).optional(),
      })
      .parse(request.body);
    const prisma = await getPrisma();
    const building = await prisma.campusBuilding.upsert({
      where: { schoolId_name: { schoolId: scope.schoolId, name } },
      update: { walkingMinutesMap: walkingMinutesMap ?? {} },
      create: { schoolId: scope.schoolId, name, walkingMinutesMap: walkingMinutesMap ?? {} },
    });
    sendData(response, request, building, 201);
  }),
);
