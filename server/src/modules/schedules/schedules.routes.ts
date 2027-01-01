import { AuditAction, DayOfWeek, ScheduleStatus } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";

import { getPrisma } from "../../config/prisma.js";
import { databaseIdSchema } from "../../database/database.schemas.js";
import { requireAuth } from "../../middleware/auth.middleware.js";
import { requirePermission } from "../../middleware/permission.middleware.js";
import { ApiError } from "../../utils/api-error.js";
import { asyncHandler } from "../../utils/async-handler.js";
import { sendData } from "../../utils/http-response.js";
import {
  getSchoolScopeFromRequest,
  requireSchoolMembership,
  requireScopedResource,
} from "../../utils/school-scope.js";
import {
  createScheduleController,
  deleteScheduleController,
  getScheduleController,
  listSchedulesController,
  updateScheduleController,
} from "./schedules.controller.js";

const requireScopedSchedule = asyncHandler(async (request, _response, next) => {
  const scope = getSchoolScopeFromRequest(request);
  const scheduleId = databaseIdSchema.parse(request.params.id);
  const prisma = await getPrisma();

  await requireScopedResource(
    () => prisma.schedule.findUnique({ where: { id: scheduleId } }),
    scope,
  );

  next();
});

const availableSubjectsQuerySchema = z.object({
  classId: z.string().uuid(),
  dayOfWeek: z.nativeEnum(DayOfWeek),
  timeSlotId: z.string().uuid(),
  excludeScheduleId: z.string().uuid().optional(),
});

const cancelScheduleSchema = z.object({
  reason: z.string().trim().min(1).max(255),
});

const swapSchedulesSchema = z.object({
  firstScheduleId: z.string().uuid(),
  secondScheduleId: z.string().uuid(),
});

/** Check whether two Date-encoded SQL TIME values overlap. */
function timeIntervalsOverlap(aStart: Date, aEnd: Date, bStart: Date, bEnd: Date): boolean {
  const toMin = (d: Date) => d.getUTCHours() * 60 + d.getUTCMinutes();
  return toMin(aStart) < toMin(bEnd) && toMin(bStart) < toMin(aEnd);
}

export const schedulesRouter = Router();

/**
 * Smart subject lookup for a specific class-section, day, and time slot.
 * Filters strictly to allocated subjects (SubjectAllocation) that have assigned
 * teachers (TeacherAssignment) and checks actual time-interval overlap + availability.
 */
schedulesRouter.get(
  "/available-subjects",
  requireAuth,
  asyncHandler(async (request, response) => {
    const scope = getSchoolScopeFromRequest(request);
    if (!scope.schoolId || !request.auth) {
      throw new ApiError(400, "SCHOOL_REQUIRED", "School context is required.");
    }
    await requireSchoolMembership({
      schoolId: scope.schoolId,
      userId: request.auth.userId,
    });

    const query = availableSubjectsQuerySchema.parse(request.query);
    const prisma = await getPrisma();

    const targetSlot = await prisma.timeSlot.findFirst({
      where: { id: query.timeSlotId, schoolId: scope.schoolId },
    });
    if (!targetSlot) {
      throw new ApiError(404, "TIMESLOT_NOT_FOUND", "Selected time slot not found.");
    }

    const [allocations, assignments, daySchedules, unavailabilities] = await Promise.all([
      prisma.subjectAllocation.findMany({
        where: { schoolId: scope.schoolId, classId: query.classId },
        include: { subject: true },
      }),
      prisma.teacherAssignment.findMany({
        where: {
          schoolId: scope.schoolId,
          OR: [{ classId: query.classId }, { classId: null }],
        },
        include: { teacher: true },
      }),
      prisma.schedule.findMany({
        where: {
          schoolId: scope.schoolId,
          dayOfWeek: query.dayOfWeek,
          status: ScheduleStatus.Published,
          ...(query.excludeScheduleId ? { id: { not: query.excludeScheduleId } } : {}),
        },
        include: { timeSlot: true, class: { select: { name: true } } },
      }),
      prisma.teacherAvailability.findMany({
        where: {
          schoolId: scope.schoolId,
          dayOfWeek: query.dayOfWeek,
          available: false,
        },
      }),
    ]);

    // Identify busy teachers using actual startTime–endTime interval overlap
    const busyTeacherMap = new Map<string, string>();
    for (const sch of daySchedules) {
      if (
        timeIntervalsOverlap(
          targetSlot.startTime,
          targetSlot.endTime,
          sch.timeSlot.startTime,
          sch.timeSlot.endTime,
        )
      ) {
        busyTeacherMap.set(sch.teacherId, sch.class.name);
      }
    }

    const unavailableTeacherIds = new Set(
      unavailabilities
        .filter((u) => !u.timeSlotId || u.timeSlotId === targetSlot.id)
        .map((u) => u.teacherId),
    );

    const results = allocations.map((alloc) => {
      // Exact class-specific assignments take precedence over school-wide assignments
      const matchingAssignments = assignments.filter((a) => a.subjectId === alloc.subjectId);
      const classSpecific = matchingAssignments.filter((a) => a.classId === query.classId);
      const candidates = classSpecific.length > 0 ? classSpecific : matchingAssignments;

      const eligibleTeachers = candidates
        .filter((c) => !busyTeacherMap.has(c.teacherId) && !unavailableTeacherIds.has(c.teacherId))
        .map((c) => ({
          id: c.teacher.id,
          fullName: c.teacher.fullName,
          employeeCode: c.teacher.employeeCode,
          numericCode: c.teacher.numericCode,
          alphaCode: c.teacher.alphaCode,
        }));

      let unavailableReason: string | undefined;
      if (candidates.length === 0) {
        unavailableReason = "No teacher assigned to this subject";
      } else if (eligibleTeachers.length === 0) {
        const busyClass = candidates
          .map((c) => busyTeacherMap.get(c.teacherId))
          .find(Boolean);
        unavailableReason = busyClass
          ? `Assigned teacher already teaching ${busyClass}`
          : "Assigned teacher marked unavailable";
      }

      return {
        subjectId: alloc.subjectId,
        name: alloc.subject.name,
        shortCode: alloc.subject.shortCode,
        color: alloc.subject.color,
        available: eligibleTeachers.length > 0,
        unavailableReason,
        eligibleTeachers,
        recommendedTeacher: eligibleTeachers[0] ?? null,
      };
    });

    sendData(response, request, results);
  }),
);

/** Non-destructive lecture cancellation preserving full history. */
schedulesRouter.post(
  "/:id/cancel",
  requireAuth,
  requirePermission("timetable", "edit"),
  requireScopedSchedule,
  asyncHandler(async (request, response) => {
    const scope = getSchoolScopeFromRequest(request);
    if (!scope.schoolId || !request.auth) {
      throw new ApiError(400, "SCHOOL_REQUIRED", "School context is required.");
    }
    const scheduleId = databaseIdSchema.parse(request.params.id);
    const { reason } = cancelScheduleSchema.parse(request.body);
    const prisma = await getPrisma();

    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.schedule.findUniqueOrThrow({ where: { id: scheduleId } });
      if (existing.isLocked) {
        throw new ApiError(409, "SCHEDULE_LOCKED", "Cannot cancel a locked lecture. Unlock it first.");
      }

      const cancelled = await tx.schedule.update({
        where: { id: scheduleId },
        data: {
          status: ScheduleStatus.Cancelled,
          cancelReason: reason,
          cancelledAt: new Date(),
          cancelledById: request.auth!.userId,
        },
      });

      await tx.auditLog.create({
        data: {
          schoolId: scope.schoolId,
          actorId: request.auth!.userId,
          action: AuditAction.Update,
          entity: "Schedule",
          entityId: scheduleId,
          previousData: { status: existing.status },
          newData: { status: ScheduleStatus.Cancelled, reason },
        },
      });

      return cancelled;
    });

    sendData(response, request, updated);
  }),
);

/** Atomic exchange/swap of two lectures inside a single database transaction. */
schedulesRouter.post(
  "/swap",
  requireAuth,
  requirePermission("timetable", "edit"),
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

    const { firstScheduleId, secondScheduleId } = swapSchedulesSchema.parse(request.body);
    if (firstScheduleId === secondScheduleId) {
      throw new ApiError(400, "SAME_SCHEDULE", "Please choose two different lectures to swap.");
    }

    const prisma = await getPrisma();

    const result = await prisma.$transaction(async (tx) => {
      const [first, second] = await Promise.all([
        tx.schedule.findFirst({ where: { id: firstScheduleId, schoolId: scope.schoolId! } }),
        tx.schedule.findFirst({ where: { id: secondScheduleId, schoolId: scope.schoolId! } }),
      ]);

      if (!first || !second) {
        throw new ApiError(404, "SCHEDULE_NOT_FOUND", "One or both selected lectures were not found.");
      }
      if (first.isLocked || second.isLocked) {
        throw new ApiError(409, "SCHEDULE_LOCKED", "Cannot swap locked lectures. Unlock them first.");
      }

      // Check teacher clashes at destination slots (ignore the two swapped records)
      const [teacher1Conflict, teacher2Conflict] = await Promise.all([
        tx.schedule.findFirst({
          where: {
            schoolId: scope.schoolId!,
            status: ScheduleStatus.Published,
            dayOfWeek: second.dayOfWeek,
            timeSlotId: second.timeSlotId,
            teacherId: first.teacherId,
            id: { notIn: [first.id, second.id] },
          },
        }),
        tx.schedule.findFirst({
          where: {
            schoolId: scope.schoolId!,
            status: ScheduleStatus.Published,
            dayOfWeek: first.dayOfWeek,
            timeSlotId: first.timeSlotId,
            teacherId: second.teacherId,
            id: { notIn: [first.id, second.id] },
          },
        }),
      ]);

      if (teacher1Conflict || teacher2Conflict) {
        throw new ApiError(
          409,
          "SWAP_TEACHER_CONFLICT",
          "Swapping these lectures would create a teacher double-booking in one of the destination slots.",
        );
      }

      const [updatedFirst, updatedSecond] = await Promise.all([
        tx.schedule.update({
          where: { id: first.id },
          data: {
            subjectId: second.subjectId,
            teacherId: second.teacherId,
            roomId: second.roomId,
          },
        }),
        tx.schedule.update({
          where: { id: second.id },
          data: {
            subjectId: first.subjectId,
            teacherId: first.teacherId,
            roomId: first.roomId,
          },
        }),
      ]);

      await tx.auditLog.create({
        data: {
          schoolId: scope.schoolId,
          actorId: request.auth!.userId,
          action: AuditAction.Override,
          entity: "Schedule",
          entityId: first.id,
          previousData: {
            first: { subjectId: first.subjectId, teacherId: first.teacherId, roomId: first.roomId },
            second: { id: second.id, subjectId: second.subjectId, teacherId: second.teacherId, roomId: second.roomId },
          },
          newData: {
            operation: "swap",
            firstId: first.id,
            secondId: second.id,
          },
        },
      });

      return { first: updatedFirst, second: updatedSecond };
    });

    sendData(response, request, result);
  }),
);

schedulesRouter.get("/", listSchedulesController);
schedulesRouter.get("/:id", getScheduleController);
schedulesRouter.post("/", requireAuth, requirePermission("timetable", "create"), createScheduleController);
schedulesRouter.put(
  "/:id",
  requireAuth,
  requirePermission("timetable", "edit"),
  requireScopedSchedule,
  updateScheduleController,
);
schedulesRouter.delete(
  "/:id",
  requireAuth,
  requirePermission("timetable", "delete"),
  requireScopedSchedule,
  deleteScheduleController,
);
