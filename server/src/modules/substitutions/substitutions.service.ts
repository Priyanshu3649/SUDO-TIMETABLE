import { z } from "zod";
import type { Prisma, PrismaClient } from "@prisma/client";

import { getPrisma } from "../../config/prisma.js";
import { ApiError } from "../../utils/api-error.js";
import type { SchoolScope } from "../../utils/school-scope.js";

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

type DayOfWeek =
  | "Monday"
  | "Tuesday"
  | "Wednesday"
  | "Thursday"
  | "Friday"
  | "Saturday"
  | "Sunday";

function requireSchool(scope: SchoolScope): string {
  if (!scope.schoolId) throw new ApiError(400, "SCHOOL_REQUIRED", "School context required.");
  return scope.schoolId;
}

export const substitutionsService = {
  listByAbsence: async (absenceId: string, scope: SchoolScope) => {
    const schoolId = requireSchool(scope);
    const prisma = await getPrisma();
    return prisma.substitution.findMany({
      where: { absenceId, schoolId },
      include: {
        originalTeacher: { select: { id: true, fullName: true, employeeCode: true } },
        substituteTeacher: { select: { id: true, fullName: true, employeeCode: true, department: true } },
        absence: { select: { absenceDate: true, absenceType: true } },
      },
      orderBy: { createdAt: "asc" },
    });
  },

  listByDate: async (
    date: string,
    scope: SchoolScope,
    auth?: { userId: string; role: string },
  ) => {
    const schoolId = requireSchool(scope);
    const prisma = await getPrisma();
    const isTeacher = auth?.role === "Teacher" || auth?.role === "PersonalTeacher";
    return prisma.substitution.findMany({
      where: {
        schoolId,
        substitutionDate: new Date(date),
        ...(isTeacher && auth?.userId
          ? {
              OR: [
                { originalTeacher: { userId: auth.userId } },
                { substituteTeacher: { userId: auth.userId } },
              ],
            }
          : {}),
      },
      include: {
        originalTeacher: { select: { id: true, fullName: true, employeeCode: true } },
        substituteTeacher: { select: { id: true, fullName: true, employeeCode: true } },
        absence: { select: { absenceDate: true, reason: true } },
      },
      orderBy: { createdAt: "asc" },
    });
  },

  generateForAbsence: async (
    absenceId: string,
    autoAssign: boolean,
    assignedById: string,
    scope: SchoolScope,
  ) => {
    const schoolId = requireSchool(scope);
    const prisma = await getPrisma();

    const absence = await prisma.teacherAbsence.findFirst({
      where: { id: absenceId, schoolId, isCancelled: false },
    });
    if (!absence) throw new ApiError(404, "NOT_FOUND", "Absence not found.");

    const dayOfWeek = DAY_NAMES[absence.absenceDate.getDay()] as DayOfWeek;

    const affectedSchedules = await prisma.schedule.findMany({
      where: { schoolId, teacherId: absence.teacherId, dayOfWeek, status: "Published" },
      include: { class: true, subject: true, timeSlot: true },
    });

    if (affectedSchedules.length === 0) return { created: 0, substitutions: [] };

    const allTeachers = await prisma.teacher.findMany({
      where: { schoolId, user: { isActive: true } },
      include: {
        user: { select: { id: true, email: true, isActive: true } },
        assignments: { select: { subjectId: true } },
      },
    });

    // Track teachers already committed in this batch so we don't double-book
    const committedThisBatch = new Map<string, string>(); // timeSlotId → teacherId
    const results = [];

    for (const schedule of affectedSchedules) {
      // Skip if substitution already exists for this slot
      const existingSub = await prisma.substitution.findFirst({
        where: {
          absenceId,
          schoolId,
          timeSlotId: schedule.timeSlotId,
          dayOfWeek,
        },
      });
      if (existingSub) {
        results.push(existingSub);
        continue;
      }

      // Build busy set: teachers scheduled at this slot + already assigned subs at this slot
      const busySchedules = await prisma.schedule.findMany({
        where: { schoolId, dayOfWeek, timeSlotId: schedule.timeSlotId, status: "Published" },
        select: { teacherId: true },
      });
      const busySubstitutions = await prisma.substitution.findMany({
        where: {
          schoolId,
          substitutionDate: absence.absenceDate,
          timeSlotId: schedule.timeSlotId,
          status: { in: ["Assigned", "Completed"] },
        },
        select: { substituteTeacherId: true },
      });

      const busySet = new Set<string>([
        ...busySchedules.map((b) => b.teacherId),
        absence.teacherId,
        ...busySubstitutions.map((b) => b.substituteTeacherId).filter((id): id is string => id !== null),
      ]);

      // Also exclude teachers already committed in this batch for the same slot
      for (const [slotId, tid] of committedThisBatch) {
        if (slotId === schedule.timeSlotId) busySet.add(tid);
      }

      const candidates = allTeachers
        .filter((t) => !busySet.has(t.id))
        .map((t) => {
          let score = 0;
          if (t.assignments.some((a) => a.subjectId === schedule.subjectId)) score += 10;
          return { teacher: t, score };
        })
        .sort((a, b) => b.score - a.score);

      const best = candidates[0];
      const shouldAutoAssign = autoAssign && Boolean(best);

      const sub = await prisma.substitution.create({
        data: {
          schoolId,
          absenceId,
          originalScheduleId: schedule.id,
          originalTeacherId: absence.teacherId,
          substituteTeacherId: shouldAutoAssign ? best!.teacher.id : null,
          classId: schedule.classId,
          subjectId: schedule.subjectId,
          roomId: schedule.roomId,
          timeSlotId: schedule.timeSlotId,
          dayOfWeek,
          substitutionDate: absence.absenceDate,
          status: shouldAutoAssign ? "Assigned" : "Pending",
          rankScore: best?.score ?? null,
          assignmentMethod: shouldAutoAssign ? "Auto" : "Manual",
          assignedById: shouldAutoAssign ? assignedById : null,
          assignedAt: shouldAutoAssign ? new Date() : null,
        },
        include: {
          originalTeacher: { select: { id: true, fullName: true } },
          substituteTeacher: { select: { id: true, fullName: true } },
        },
      });

      if (shouldAutoAssign && best) {
        committedThisBatch.set(schedule.timeSlotId, best.teacher.id);
      }
      results.push(sub);
    }

    return { created: results.length, substitutions: results };
  },

  assign: async (
    substitutionId: string,
    substituteTeacherId: string,
    assignedById: string,
    notes: string | null | undefined,
    scope: SchoolScope,
  ) => {
    const schoolId = requireSchool(scope);
    const prisma = await getPrisma();
    const sub = await prisma.substitution.findFirst({ where: { id: substitutionId, schoolId } });
    if (!sub) throw new ApiError(404, "NOT_FOUND", "Substitution not found.");

    // Check for double-booking
    const conflict = await prisma.substitution.findFirst({
      where: {
        schoolId,
        substituteTeacherId,
        substitutionDate: sub.substitutionDate,
        timeSlotId: sub.timeSlotId,
        id: { not: substitutionId },
        status: { in: ["Assigned", "Completed"] },
      },
    });
    if (conflict)
      throw new ApiError(409, "SUBSTITUTE_CONFLICT", "This teacher is already assigned to another substitution at this time.");

    return prisma.substitution.update({
      where: { id: substitutionId },
      data: {
        substituteTeacherId,
        status: "Assigned",
        assignedById,
        assignedAt: new Date(),
        notes: notes ?? null,
      },
      include: {
        originalTeacher: { select: { id: true, fullName: true } },
        substituteTeacher: {
          select: { id: true, fullName: true, phone: true, whatsappNumber: true },
        },
      },
    });
  },

  /**
   * Persist a batch of substitute allotments (the frontend "Save" action) and
   * enqueue Email + WhatsApp notifications for every affected teacher.
   */
  assignBatch: async (
    items: { substitutionId: string; substituteTeacherId: string; notes?: string | null }[],
    assignedById: string,
    scope: SchoolScope,
  ) => {
    const schoolId = requireSchool(scope);
    const prisma = await getPrisma();
    const results: { substitutionId: string; status: "assigned" | "failed"; error?: string }[] = [];
    const assignedIds: string[] = [];

    for (const item of items) {
      try {
        await substitutionsService.assign(
          item.substitutionId,
          item.substituteTeacherId,
          assignedById,
          item.notes,
          scope,
        );
        assignedIds.push(item.substitutionId);
        results.push({ substitutionId: item.substitutionId, status: "assigned" });
      } catch (error) {
        results.push({
          substitutionId: item.substitutionId,
          status: "failed",
          error: error instanceof ApiError ? error.message : "Assignment failed.",
        });
      }
    }

    if (assignedIds.length > 0) {
      await substitutionsService.notifyAssigned(prisma, assignedIds, schoolId);
    }

    return {
      assigned: assignedIds.length,
      failed: results.length - assignedIds.length,
      results,
    };
  },

  /** Enqueue Email + WhatsApp outbox rows for substitute and original teachers. */
  notifyAssigned: async (prisma: PrismaClient, substitutionIds: string[], schoolId: string) => {
    const subs = await prisma.substitution.findMany({
      where: { id: { in: substitutionIds }, schoolId, status: "Assigned" },
      include: {
        originalTeacher: { select: { userId: true, fullName: true } },
        substituteTeacher: { select: { userId: true, fullName: true } },
      },
    });

    const [classes, subjects, timeSlots, rooms] = await Promise.all([
      prisma.class.findMany({
        where: { id: { in: [...new Set(subs.map((s) => s.classId))] } },
        select: { id: true, name: true, section: true },
      }),
      prisma.subject.findMany({
        where: { id: { in: [...new Set(subs.map((s) => s.subjectId))] } },
        select: { id: true, name: true, shortCode: true },
      }),
      prisma.timeSlot.findMany({
        where: { id: { in: [...new Set(subs.map((s) => s.timeSlotId))] } },
        select: { id: true, label: true, startTime: true, endTime: true },
      }),
      prisma.room.findMany({
        where: { id: { in: subs.map((s) => s.roomId).filter((r): r is string => Boolean(r)) } },
        select: { id: true, roomNumber: true },
      }),
    ]);
    const classById = new Map(classes.map((c) => [c.id, c]));
    const subjectById = new Map(subjects.map((s) => [s.id, s]));
    const slotById = new Map(timeSlots.map((t) => [t.id, t]));
    const roomById = new Map(rooms.map((r) => [r.id, r]));

    const fmtTime = (d: Date) =>
      `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
    const classLabel = (c?: { name: string; section: string }) =>
      c ? `${c.name}${c.section ? `-${c.section}` : ""}` : "class";

    const outboxRows: Prisma.NotificationOutboxCreateManyInput[] = [];
    for (const sub of subs) {
      if (!sub.substituteTeacher || !sub.originalTeacher) continue;
      const cls = classById.get(sub.classId);
      const subject = subjectById.get(sub.subjectId);
      const slot = slotById.get(sub.timeSlotId);
      const room = sub.roomId ? roomById.get(sub.roomId) : undefined;
      const subjectName = subject?.name ?? "subject";
      const clsName = classLabel(cls);
      const slotLabel = slot?.label ?? sub.timeSlotId;
      const slotTime = slot ? ` (${fmtTime(slot.startTime)}–${fmtTime(slot.endTime)})` : "";
      const when = `${sub.dayOfWeek}, ${sub.substitutionDate.toISOString().slice(0, 10)} · ${slotLabel}${slotTime}`;
      const plain =
        `Substitution update: ${sub.substituteTeacher.fullName} will take ${subjectName} ` +
        `for ${clsName} on ${when}${room ? ` in Room ${room.roomNumber}` : ""}, ` +
        `in place of ${sub.originalTeacher.fullName}.${sub.notes ? ` Notes: ${sub.notes}` : ""}`;
      const html =
        `<p><strong>Substitution update</strong></p>` +
        `<p>${sub.substituteTeacher.fullName} will take <strong>${subjectName}</strong> ` +
        `for <strong>${clsName}</strong> on ${when}${room ? ` in Room ${room.roomNumber}` : ""}, ` +
        `in place of ${sub.originalTeacher.fullName}.</p>` +
        (sub.notes ? `<p>Notes: ${sub.notes}</p>` : "");

      const recipients = new Set([sub.substituteTeacher.userId, sub.originalTeacher.userId]);
      for (const userId of recipients) {
        outboxRows.push({
          schoolId,
          recipientId: userId,
          channel: "Email",
          subject: `Substitution: ${subjectName} · ${clsName}`,
          body: html,
          status: "Pending",
        });
        outboxRows.push({
          schoolId,
          recipientId: userId,
          channel: "WhatsApp",
          subject: null,
          body: plain.slice(0, 1000),
          templateRef: "notification_update",
          status: "Pending",
        });
      }
    }

    if (outboxRows.length > 0) {
      await prisma.notificationOutbox.createMany({ data: outboxRows });
    }
  },

  getSuggestedSubstitutes: async (substitutionId: string, scope: SchoolScope) => {
    const schoolId = requireSchool(scope);
    const prisma = await getPrisma();
    const sub = await prisma.substitution.findFirst({ where: { id: substitutionId, schoolId } });
    if (!sub) throw new ApiError(404, "NOT_FOUND", "Substitution not found.");

    const busySchedules = await prisma.schedule.findMany({
      where: { schoolId, dayOfWeek: sub.dayOfWeek, timeSlotId: sub.timeSlotId, status: "Published" },
      select: { teacherId: true },
    });
    const busySubstitutions = await prisma.substitution.findMany({
      where: {
        schoolId,
        substitutionDate: sub.substitutionDate,
        timeSlotId: sub.timeSlotId,
        id: { not: substitutionId },
        status: { in: ["Assigned", "Completed"] },
      },
      select: { substituteTeacherId: true },
    });

    const busySet = new Set<string>([
      ...busySchedules.map((b) => b.teacherId),
      sub.originalTeacherId,
      ...busySubstitutions.map((b) => b.substituteTeacherId).filter((id): id is string => id !== null),
    ]);

    const allTeachers = await prisma.teacher.findMany({
      where: {
        schoolId,
        user: { isActive: true },
        id: { notIn: Array.from(busySet) },
      },
      include: { user: { select: { isActive: true } }, assignments: { select: { subjectId: true } } },
    });

    return allTeachers
      .map((t) => {
        const qualifiedForSubject = t.assignments.some((a) => a.subjectId === sub.subjectId);
        const score = qualifiedForSubject ? 10 : 0;
        return {
          teacher: { id: t.id, fullName: t.fullName, employeeCode: t.employeeCode, department: t.department },
          score,
          qualifiedForSubject,
        };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 10);
  },

  parseAssign: (body: unknown) =>
    z
      .object({
        substituteTeacherId: z.string().uuid(),
        notes: z.string().trim().max(500).nullable().optional(),
      })
      .parse(body),
};
