import { Router } from "express";

import { authenticateJwtMiddleware, requireAdmin } from "../../middleware/auth.middleware.js";
import { ApiError } from "../../utils/api-error.js";
import { asyncHandler } from "../../utils/async-handler.js";
import { getSchoolScopeFromRequest, requireSchoolMembership } from "../../utils/school-scope.js";
import {
  autoGenerateSchema,
  generateTimetableSchema,
  generatorService,
} from "./generator.service.js";

export const generatorRouter = Router();

generatorRouter.use(authenticateJwtMiddleware);

generatorRouter.get(
  "/readiness",
  asyncHandler(async (request, response) => {
    const scope = getSchoolScopeFromRequest(request);
    if (!scope.schoolId || !request.auth) {
      throw new ApiError(400, "SCHOOL_REQUIRED", "School context is required.");
    }
    await requireSchoolMembership({ schoolId: scope.schoolId, userId: request.auth.userId });
    const data = await generatorService.checkReadiness(scope.schoolId);
    response.json({ data });
  }),
);

generatorRouter.post(
  "/generate",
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
    const payload = autoGenerateSchema.parse(request.body ?? {});
    const result = await generatorService.autoGenerate(scope.schoolId, payload);
    response.json({ data: result });
  }),
);

generatorRouter.post("/solve", async (request, response, next) => {
  try {
    const payload = generateTimetableSchema.parse(request.body);
    const result = await generatorService.solve(payload);
    response.json({ data: result });
  } catch (error) {
    next(error);
  }
});

generatorRouter.post("/repair", async (request, response, next) => {
  try {
    const payload = generateTimetableSchema.parse(request.body);
    const result = await generatorService.solve(payload);
    response.json({
      data: { mode: "minimum-disruption-repair", ...(result as Record<string, unknown>) },
    });
  } catch (error) {
    next(error);
  }
});

generatorRouter.post(
  "/repair-school",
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
    const { z } = await import("zod");
    const body = z
      .object({
        affectedClassIds: z.array(z.string()).optional(),
        affectedTeacherIds: z.array(z.string()).optional(),
        applyChanges: z.boolean().default(false),
      })
      .parse(request.body ?? {});

    const { getPrisma } = await import("../../config/prisma.js");
    const prisma = await getPrisma();
    const [schedules, slots, teachers, unavailabilities] = await Promise.all([
      prisma.schedule.findMany({
        where: { schoolId: scope.schoolId, status: "Published" },
        include: {
          class: { select: { id: true, name: true, section: true } },
          subject: { select: { id: true, name: true, shortCode: true } },
          teacher: { select: { id: true, fullName: true } },
          timeSlot: { select: { id: true, label: true, periodNumber: true } },
        },
      }),
      prisma.timeSlot.findMany({
        where: { schoolId: scope.schoolId, isBreak: false },
        orderBy: { startTime: "asc" },
      }),
      prisma.teacher.findMany({ where: { schoolId: scope.schoolId }, select: { id: true, fullName: true } }),
      prisma.teacherAvailability.findMany({ where: { schoolId: scope.schoolId, available: false } }),
    ]);

    const affectedClasses = new Set(body.affectedClassIds ?? []);
    const affectedTeachers = new Set(body.affectedTeacherIds ?? []);
    const unavailSet = new Set(unavailabilities.map((u) => `${u.teacherId}:${u.dayOfWeek}:${u.timeSlotId ?? "*"}`));

    // Detect conflicting or unavailable sessions among affected targets
    const teacherSlotMap = new Map<string, typeof schedules>();
    for (const s of schedules) {
      const k = `${s.teacherId}:${s.dayOfWeek}:${s.timeSlotId}`;
      const list = teacherSlotMap.get(k) ?? [];
      list.push(s);
      teacherSlotMap.set(k, list);
    }

    const busyTeacher = new Set<string>(schedules.map((s) => `${s.teacherId}:${s.dayOfWeek}:${s.timeSlotId}`));
    const busyClass = new Set<string>(schedules.map((s) => `${s.classId}:${s.dayOfWeek}:${s.timeSlotId}`));
    const changes: Array<{
      scheduleId: string;
      className: string;
      subjectName: string;
      from: string;
      to: string;
      reason: string;
    }> = [];
    const updates: Array<{ id: string; dayOfWeek: string; timeSlotId: string; teacherId?: string }> = [];

    for (const s of schedules) {
      const isTargeted =
        (affectedClasses.size === 0 && affectedTeachers.size === 0) ||
        affectedClasses.has(s.classId) ||
        affectedTeachers.has(s.teacherId);
      if (!isTargeted) continue;

      const clashList = teacherSlotMap.get(`${s.teacherId}:${s.dayOfWeek}:${s.timeSlotId}`) ?? [];
      const isUnavail =
        unavailSet.has(`${s.teacherId}:${s.dayOfWeek}:${s.timeSlotId}`) ||
        unavailSet.has(`${s.teacherId}:${s.dayOfWeek}:*`);

      if (clashList.length <= 1 && !isUnavail) continue;

      // Minimum-disruption move: try finding a free slot on the same day or another day, or a free teacher
      let repaired = false;
      const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
      for (const day of [s.dayOfWeek, ...days.filter((d) => d !== s.dayOfWeek)]) {
        for (const slot of slots) {
          if (busyClass.has(`${s.classId}:${day}:${slot.id}`)) continue;
          if (busyTeacher.has(`${s.teacherId}:${day}:${slot.id}`)) continue;
          if (unavailSet.has(`${s.teacherId}:${day}:${slot.id}`) || unavailSet.has(`${s.teacherId}:${day}:*`)) continue;

          busyClass.add(`${s.classId}:${day}:${slot.id}`);
          busyTeacher.add(`${s.teacherId}:${day}:${slot.id}`);
          updates.push({ id: s.id, dayOfWeek: day, timeSlotId: slot.id });
          changes.push({
            scheduleId: s.id,
            className: `${s.class.name}-${s.class.section}`,
            subjectName: s.subject.name,
            from: `${s.dayOfWeek} ${s.timeSlot.label} (${s.teacher.fullName})`,
            to: `${day} ${slot.label} (${s.teacher.fullName})`,
            reason: isUnavail ? "Teacher unavailable" : "Teacher double-booking",
          });
          repaired = true;
          break;
        }
        if (repaired) break;
      }

      if (!repaired && isUnavail) {
        const freeTeacher = teachers.find(
          (t) =>
            !busyTeacher.has(`${t.id}:${s.dayOfWeek}:${s.timeSlotId}`) &&
            !unavailSet.has(`${t.id}:${s.dayOfWeek}:${s.timeSlotId}`),
        );
        if (freeTeacher) {
          busyTeacher.add(`${freeTeacher.id}:${s.dayOfWeek}:${s.timeSlotId}`);
          updates.push({ id: s.id, dayOfWeek: s.dayOfWeek, timeSlotId: s.timeSlotId, teacherId: freeTeacher.id });
          changes.push({
            scheduleId: s.id,
            className: `${s.class.name}-${s.class.section}`,
            subjectName: s.subject.name,
            from: `${s.dayOfWeek} ${s.timeSlot.label} (${s.teacher.fullName})`,
            to: `${s.dayOfWeek} ${s.timeSlot.label} (${freeTeacher.fullName})`,
            reason: "Reassigned to available teacher",
          });
        }
      }
    }

    if (body.applyChanges && updates.length > 0) {
      await prisma.$transaction(
        updates.map((u) =>
          prisma.schedule.update({
            where: { id: u.id },
            data: {
              dayOfWeek: u.dayOfWeek as never,
              timeSlotId: u.timeSlotId,
              ...(u.teacherId ? { teacherId: u.teacherId } : {}),
              notes: "Minimum-disruption repair",
            },
          }),
        ),
      );
    }

    response.json({
      data: {
        mode: "minimum-disruption-repair",
        applied: body.applyChanges,
        totalEvaluated: schedules.length,
        preservedCount: schedules.length - updates.length,
        repairedCount: updates.length,
        disruptionPct: schedules.length > 0 ? Math.round((updates.length / schedules.length) * 1000) / 10 : 0,
        changes,
      },
    });
  }),
);
