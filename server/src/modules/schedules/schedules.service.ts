import type { Prisma } from "@prisma/client";
import type { z } from "zod";

import { getPrisma } from "../../config/prisma.js";
import type {
  ScheduleListQueryInput,
  scheduleCreateSchema,
  scheduleUpdateSchema,
} from "../../database/database.schemas.js";
import { ApiError } from "../../utils/api-error.js";
import type { SchoolScope } from "../../utils/school-scope.js";
import { assertSameSchool, emptyUuid } from "../../utils/school-scope.js";
import { conflictsService } from "./conflicts.service.js";

type AuthActor = {
  email: string;
  role:
    | "PersonalTeacher"
    | "Teacher"
    | "SchoolAdmin"
    | "SchoolOwner"
    | "PlatformAdmin"
    | "Admin"
    | "SuperAdmin"
    | "Principal"
    | "VicePrincipal"
    | "Student"
    | "Parent";
  userId: string;
};

type ScheduleCreateInput = z.infer<typeof scheduleCreateSchema>;
type ScheduleUpdateInput = z.infer<typeof scheduleUpdateSchema>;

const SCHEDULE_CONFLICT_FIELDS = [
  "classId",
  "dayOfWeek",
  "roomId",
  "subjectId",
  "teacherId",
  "timeSlotId",
] as const;

const scheduleInclude = {
  teacher: {
    select: {
      id: true,
      fullName: true,
      employeeCode: true,
      alphaCode: true,
      numericCode: true,
      department: true,
      color: true,
      userId: true,
    },
  },
  class: true,
  subject: true,
  room: true,
  timeSlot: true,
} as const satisfies Prisma.ScheduleInclude;

const schedulePublicInclude = {
  teacher: {
    select: {
      id: true,
      fullName: true,
      employeeCode: true,
      alphaCode: true,
      numericCode: true,
      department: true,
      color: true,
    },
  },
  class: true,
  subject: true,
  room: true,
  timeSlot: true,
} as const satisfies Prisma.ScheduleInclude;

const getTeacherProfile = async (userId: string) => {
  const prisma = await getPrisma();

  return prisma.teacher.findUnique({
    select: {
      id: true,
    },
    where: {
      userId,
    },
  });
};

const ensureTeacherCanUseTeacherId = async (
  actor: AuthActor,
  teacherId: string,
): Promise<void> => {
  if (actor.role !== "Teacher" && actor.role !== "PersonalTeacher") {
    return;
  }

  const teacher = await getTeacherProfile(actor.userId);

  if (!teacher || teacher.id !== teacherId) {
    throw new ApiError(403, "SCHEDULE_FORBIDDEN", "Teachers can only edit their own schedule.");
  }
};

const ensureCanPublishDirectly = async (
  actor: AuthActor,
  scope: SchoolScope,
): Promise<void> => {
  if (actor.role !== "Teacher" && actor.role !== "PersonalTeacher") {
    return;
  }

  if (!scope.schoolId) {
    return;
  }

  const prisma = await getPrisma();
  const settings = await prisma.schoolSettings.findFirst({
    select: {
      requireApprovalForTeacherEdits: true,
    },
    where: {
      schoolId: scope.schoolId,
    },
  });

  if (settings?.requireApprovalForTeacherEdits ?? true) {
    throw new ApiError(
      403,
      "SCHEDULE_REQUIRES_APPROVAL",
      "Teachers must submit schedule requests for admin approval.",
    );
  }
};

const ensureNoScheduleConflicts = async (
  input: ScheduleCreateInput,
  scope: SchoolScope,
  scheduleId?: string,
): Promise<void> => {
  const conflicts = await conflictsService.checkScheduleConflicts({
    classId: input.classId,
    dayOfWeek: input.dayOfWeek,
    roomId: input.roomId,
    scheduleId,
    schoolId: scope.schoolId,
    ownerId: scope.ownerId,
    subjectId: input.subjectId,
    teacherId: input.teacherId,
    timeSlotId: input.timeSlotId,
  });

  if (conflicts.length > 0) {
    throw new ApiError(
      409,
      "SCHEDULE_CONFLICT",
      "The schedule has conflicts.",
      { conflicts },
    );
  }
};

const ensureCanEditExistingSchedule = async (
  actor: AuthActor,
  scheduleId: string,
  scope: SchoolScope,
  nextTeacherId?: string,
) => {
  const prisma = await getPrisma();
  const schedule = await prisma.schedule.findUnique({
    include: scheduleInclude,
    where: {
      id: scheduleId,
    },
  });

  if (!schedule) {
    throw new ApiError(404, "SCHEDULE_NOT_FOUND", "Schedule entry was not found.");
  }

  assertSameSchool(schedule.schoolId, scope);

  if (actor.role === "Teacher" || actor.role === "PersonalTeacher") {
    if (schedule.teacher.userId !== actor.userId) {
      throw new ApiError(
        403,
        "SCHEDULE_FORBIDDEN",
        "Teachers can only edit their own schedule.",
      );
    }

    if (nextTeacherId && nextTeacherId !== schedule.teacherId) {
      throw new ApiError(
        403,
        "SCHEDULE_FORBIDDEN",
        "Teachers cannot assign schedules to another teacher.",
      );
    }
  }

  return schedule;
};

/** Resolve the next non-break period after a slot — the second half of a double lecture. */
const resolveNextTeachingSlotId = async (
  timeSlotId: string,
  scope: SchoolScope,
): Promise<string> => {
  const prisma = await getPrisma();
  const schoolId = scope.schoolId ?? emptyUuid;

  const current = await prisma.timeSlot.findFirst({
    select: { sortOrder: true },
    where: { id: timeSlotId, schoolId },
  });

  if (!current) {
    throw new ApiError(404, "TIMESLOT_NOT_FOUND", "Selected time slot was not found.");
  }

  const next = await prisma.timeSlot.findFirst({
    orderBy: { sortOrder: "asc" },
    select: { id: true },
    where: { isBreak: false, schoolId, sortOrder: { gt: current.sortOrder } },
  });

  if (!next) {
    throw new ApiError(
      400,
      "DOUBLE_BLOCK_NO_CONSECUTIVE_PERIOD",
      "No consecutive period is available for this double lecture.",
    );
  }

  return next.id;
};

export const schedulesService = {
  listSchedules: async (
    {
      classId,
      dayOfWeek,
      limit,
      offset,
      roomId,
      subjectId,
      status,
      teacherId,
      timeSlotId,
    }: ScheduleListQueryInput,
    scope: SchoolScope,
    auth?: { userId: string; role: string },
  ) => {
    const prisma = await getPrisma();
    const isTeacher = auth?.role === "Teacher" || auth?.role === "PersonalTeacher";

    return prisma.schedule.findMany({
      where: {
        classId,
        dayOfWeek,
        roomId,
        schoolId: scope.schoolId,
        subjectId,
        status,
        teacherId,
        timeSlotId,
        ...(scope.schoolId
          ? {}
          : {
              teacher: {
                userId: scope.ownerId ?? emptyUuid,
              },
            }),
        ...(isTeacher && auth?.userId
          ? {
              OR: [
                { teacher: { userId: auth.userId } },
                {
                  class: {
                    OR: [
                      { classTeacher: { userId: auth.userId } },
                      { schedules: { some: { teacher: { userId: auth.userId } } } },
                      { teacherAssignments: { some: { teacher: { userId: auth.userId } } } },
                    ],
                  },
                },
              ],
            }
          : {}),
      },
      orderBy: [
        { dayOfWeek: "asc" },
        { timeSlot: { periodNumber: "asc" } },
        { class: { name: "asc" } },
      ],
      skip: offset,
      take: limit,
      include: schedulePublicInclude,
    });
  },

  getSchedule: async (scheduleId: string, scope: SchoolScope) => {
    const prisma = await getPrisma();
    const schedule = await prisma.schedule.findUnique({
      include: schedulePublicInclude,
      where: {
        id: scheduleId,
      },
    });

    if (!schedule) {
      throw new ApiError(404, "SCHEDULE_NOT_FOUND", "Schedule entry was not found.");
    }

    assertSameSchool(schedule.schoolId, scope);

    return schedule;
  },

  createSchedule: async (
    actor: AuthActor,
    input: ScheduleCreateInput,
    scope: SchoolScope,
    options: { doubleBlock?: boolean } = {},
  ) => {
    const prisma = await getPrisma();

    await ensureCanPublishDirectly(actor, scope);
    await ensureTeacherCanUseTeacherId(actor, input.teacherId);

    if (!options.doubleBlock) {
      await ensureNoScheduleConflicts(input, scope);

      return prisma.schedule.create({
        data: {
          ...input,
          roomId: input.roomId ?? null,
          schoolId: scope.schoolId,
        },
        include: schedulePublicInclude,
      });
    }

    // Double lecture (Lab/Sports): create the selected period plus the next
    // consecutive teaching period on the same day, atomically.
    const secondTimeSlotId = await resolveNextTeachingSlotId(input.timeSlotId, scope);
    const secondInput: ScheduleCreateInput = { ...input, timeSlotId: secondTimeSlotId };

    await ensureNoScheduleConflicts(input, scope);
    await ensureNoScheduleConflicts(secondInput, scope);

    const [first] = await prisma.$transaction([
      prisma.schedule.create({
        data: {
          ...input,
          roomId: input.roomId ?? null,
          schoolId: scope.schoolId,
        },
        include: schedulePublicInclude,
      }),
      prisma.schedule.create({
        data: {
          ...secondInput,
          roomId: secondInput.roomId ?? null,
          schoolId: scope.schoolId,
        },
        include: schedulePublicInclude,
      }),
    ]);

    return first;
  },

  updateSchedule: async (
    actor: AuthActor,
    scheduleId: string,
    input: ScheduleUpdateInput,
    scope: SchoolScope,
  ) => {
    const prisma = await getPrisma();

    await ensureCanPublishDirectly(actor, scope);
    const existing = await ensureCanEditExistingSchedule(
      actor,
      scheduleId,
      scope,
      input.teacherId,
    );

    if (existing.isLocked && input.isLocked !== false) {
      throw new ApiError(
        409,
        "SCHEDULE_LOCKED",
        "This schedule entry is locked. Unlock it before editing.",
      );
    }

    const schedulingChanged = SCHEDULE_CONFLICT_FIELDS.some(
      (field) => input[field] !== undefined,
    );

    if (schedulingChanged) {
      const mergedInput: ScheduleCreateInput = {
        classId: input.classId ?? existing.classId,
        dayOfWeek: input.dayOfWeek ?? existing.dayOfWeek,
        isLocked: input.isLocked ?? existing.isLocked,
        roomId: input.roomId === undefined ? existing.roomId : input.roomId,
        status: input.status ?? existing.status,
        subjectId: input.subjectId ?? existing.subjectId,
        teacherId: input.teacherId ?? existing.teacherId,
        timeSlotId: input.timeSlotId ?? existing.timeSlotId,
      };

      await ensureNoScheduleConflicts(mergedInput, scope, scheduleId);
    }

    return prisma.schedule.update({
      data: {
        ...input,
        schoolId: undefined,
      },
      include: schedulePublicInclude,
      where: {
        id: scheduleId,
      },
    });
  },

  deleteSchedule: async (
    actor: AuthActor,
    scheduleId: string,
    scope: SchoolScope,
    options: { unlock?: boolean } = {},
  ) => {
    const prisma = await getPrisma();

    await ensureCanPublishDirectly(actor, scope);
    const existing = await ensureCanEditExistingSchedule(actor, scheduleId, scope);

    if (existing.isLocked && options.unlock !== true) {
      throw new ApiError(
        409,
        "SCHEDULE_LOCKED",
        "This schedule entry is locked. Unlock it before deleting.",
      );
    }

    await prisma.schedule.delete({
      where: {
        id: scheduleId,
      },
    });

    return {
      success: true,
    };
  },

  getEditableTeacherId: async (actor: AuthActor): Promise<string | null> => {
    if (actor.role !== "Teacher" && actor.role !== "PersonalTeacher") {
      return null;
    }

    const teacher = await getTeacherProfile(actor.userId);

    return teacher?.id ?? null;
  },
};
