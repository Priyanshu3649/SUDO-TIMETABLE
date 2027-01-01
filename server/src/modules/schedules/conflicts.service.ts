import type { Prisma } from "@prisma/client";

import { getPrisma } from "../../config/prisma.js";
import type { ConflictCheckInput } from "../../database/database.schemas.js";
import { emptyUuid } from "../../utils/school-scope.js";

export type ScheduleConflictType =
  | "SchoolClosed"
  | "BreakPeriod"
  | "DuplicateEntry"
  | "TeacherOverlap"
  | "RoomOverlap"
  | "ClassOverlap";

export type ScheduleConflict = {
  type: ScheduleConflictType;
  message: string;
  scheduleId?: string;
  entity?: {
    id: string;
    label: string;
    kind: "teacher" | "room" | "class" | "timeSlot" | "school";
  };
};

const conflictScheduleInclude = {
  class: true,
  room: true,
  subject: true,
  teacher: true,
  timeSlot: true,
} as const satisfies Prisma.ScheduleInclude;

const isDifferentSchedule = (
  scheduleId: string,
  currentScheduleId: string | null | undefined,
): boolean => !currentScheduleId || scheduleId !== currentScheduleId;

export const conflictsService = {
  checkScheduleConflicts: async (
    input: ConflictCheckInput,
  ): Promise<ScheduleConflict[]> => {
    const prisma = await getPrisma();
    const [settings, timeSlot, schedules, room, subject] = await Promise.all([
      prisma.schoolSettings.findFirst({
        where: {
          schoolId: input.schoolId ?? null,
        },
      }),
      prisma.timeSlot.findUnique({
        where: {
          id: input.timeSlotId,
        },
      }),
      prisma.schedule.findMany({
        include: conflictScheduleInclude,
        where: {
          dayOfWeek: input.dayOfWeek,
          schoolId: input.schoolId ?? null,
          status: "Published",
          timeSlotId: input.timeSlotId,
          ...(input.schoolId
            ? {}
            : {
                teacher: {
                  userId: input.ownerId ?? emptyUuid,
                },
              }),
        },
      }),
      input.roomId
        ? prisma.room.findUnique({
            where: { id: input.roomId },
          })
        : Promise.resolve(null),
      prisma.subject.findUnique({
        where: { id: input.subjectId },
      }),
    ]);
    const conflicts: ScheduleConflict[] = [];

    if (
      settings &&
      Array.isArray(settings.workingDays) &&
      !settings.workingDays.includes(input.dayOfWeek)
    ) {
      conflicts.push({
        entity: {
          id: settings.id,
          kind: "school",
          label: settings.schoolName,
        },
        message: `${input.dayOfWeek} is not a working day.`,
        type: "SchoolClosed",
      });
    }

    if (timeSlot?.isBreak) {
      conflicts.push({
        entity: {
          id: timeSlot.id,
          kind: "timeSlot",
          label: `Period ${timeSlot.periodNumber}`,
        },
        message: "Schedules cannot be assigned to break periods.",
        type: "BreakPeriod",
      });
    }

    for (const schedule of schedules) {
      if (!isDifferentSchedule(schedule.id, input.scheduleId)) {
        continue;
      }

      if (
        schedule.teacherId === input.teacherId &&
        schedule.classId === input.classId &&
        schedule.subjectId === input.subjectId &&
        schedule.roomId === input.roomId
      ) {
        conflicts.push({
          message: "This exact schedule entry already exists.",
          scheduleId: schedule.id,
          type: "DuplicateEntry",
        });
      }

      if (schedule.teacherId === input.teacherId) {
        conflicts.push({
          entity: {
            id: schedule.teacherId,
            kind: "teacher",
            label: schedule.teacher.fullName,
          },
          message: `${schedule.teacher.fullName} is already assigned at this time.`,
          scheduleId: schedule.id,
          type: "TeacherOverlap",
        });
      }

      if (schedule.classId === input.classId) {
        conflicts.push({
          entity: {
            id: schedule.classId,
            kind: "class",
            label: schedule.class.name,
          },
          message: `${schedule.class.name} already has a schedule at this time.`,
          scheduleId: schedule.id,
          type: "ClassOverlap",
        });
      }
    }

    const otherSchedules = schedules.filter((schedule) =>
      isDifferentSchedule(schedule.id, input.scheduleId),
    );

    const roomCapacity = Math.max(1, room?.maxConcurrentClasses ?? 1);
    if (input.roomId) {
      const roomOccupants = otherSchedules.filter(
        (schedule) => schedule.roomId === input.roomId,
      );
      if (roomOccupants.length >= roomCapacity) {
        const occupant = roomOccupants[0];
        conflicts.push({
          entity: {
            id: input.roomId,
            kind: "room",
            label: room?.roomNumber ?? occupant?.room?.roomNumber ?? "Room",
          },
          message: `Room ${room?.roomNumber ?? "resource"} already has ${roomOccupants.length} class(es) at this time (max ${roomCapacity}).`,
          scheduleId: occupant?.id,
          type: "RoomOverlap",
        });
      }
    }

    const isSharedSubjectResource =
      subject !== null && subject.category !== "Academic";
    const subjectCapacity = Math.max(1, subject?.maxConcurrentClasses ?? 1);
    const subjectOccupants = otherSchedules.filter(
      (schedule) => schedule.subjectId === input.subjectId,
    );
    if (isSharedSubjectResource && subjectOccupants.length >= subjectCapacity) {
      const occupant = subjectOccupants[0];
      conflicts.push({
        entity: {
          id: input.subjectId,
          kind: "room",
          label: subject?.name ?? occupant?.subject.name ?? "Subject",
        },
        message: `${subject?.name ?? "Subject"} already has ${subjectOccupants.length} class(es) at this time (max ${subjectCapacity}).`,
        scheduleId: occupant?.id,
        type: "RoomOverlap",
      });
    }

    return conflicts;
  },
};
