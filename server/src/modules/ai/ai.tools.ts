import type { Prisma } from "@prisma/client";
import { DayOfWeek } from "@prisma/client";
import { z } from "zod";

import { getPrisma } from "../../config/prisma.js";
import { ApiError } from "../../utils/api-error.js";
import type { SchoolScope } from "../../utils/school-scope.js";
import { createWorkspaceWhere, emptyUuid } from "../../utils/school-scope.js";

/**
 * Context handed to every read-only tool. Tools are strictly tenant-scoped via
 * `scope`; `role` gates which tools a caller is allowed to run.
 */
export type ToolContext = {
  role: string;
  scope: SchoolScope;
  userId: string;
};

export type OllamaTool = {
  type: "function";
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
};

type AnyTool = {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
  parse: (rawArgs: unknown) => unknown;
  run: (parsedArgs: unknown, context: ToolContext) => Promise<unknown>;
};

const defineTool = <TSchema extends z.ZodTypeAny>(definition: {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
  schema: TSchema;
  handler: (args: z.infer<TSchema>, context: ToolContext) => Promise<unknown>;
}): AnyTool => ({
  description: definition.description,
  name: definition.name,
  parameters: definition.parameters,
  parse: (rawArgs) => definition.schema.parse(rawArgs),
  run: (parsedArgs, context) =>
    definition.handler(parsedArgs as z.infer<TSchema>, context),
});

/**
 * Roles permitted to view analytics. Reporting / audit tools are only exposed
 * to these roles so students and parents cannot enumerate tenant data.
 */
export const ANALYTICS_ROLES: ReadonlySet<string> = new Set([
  "Admin",
  "PersonalTeacher",
  "PlatformAdmin",
  "Principal",
  "SchoolAdmin",
  "SchoolOwner",
  "SuperAdmin",
  "Teacher",
  "VicePrincipal",
]);

export const canViewAnalytics = (role: string): boolean => ANALYTICS_ROLES.has(role);

const dayOfWeekValues: DayOfWeek[] = [
  DayOfWeek.Monday,
  DayOfWeek.Tuesday,
  DayOfWeek.Wednesday,
  DayOfWeek.Thursday,
  DayOfWeek.Friday,
  DayOfWeek.Saturday,
];

const optionalId = z.string().uuid().optional();

/**
 * Schedules carry `schoolId`; personal workspaces instead scope schedules
 * through the owning teacher's user id.
 */
const buildScheduleWhere = (scope: SchoolScope): Prisma.ScheduleWhereInput =>
  scope.schoolId
    ? { schoolId: scope.schoolId }
    : { teacher: { userId: scope.ownerId ?? emptyUuid } };

const teacherWorkloadSchema = z.object({
  department: z.string().trim().min(1).max(120).optional(),
});

const emptyArgsSchema = z.object({}).strict();

const auditTimetableSchema = z.object({
  maxPeriodsPerDay: z.number().int().min(1).max(20).optional(),
});

const simulateScenarioSchema = z.object({
  whatIf: z
    .object({
      addSubjectId: optionalId,
      classId: optionalId,
      extraPeriods: z.number().int().min(0).max(20).optional(),
      moveTeacherId: optionalId,
    })
    .optional(),
});

const getTeacherWorkload = defineTool({
  description:
    "Count published timetable periods per teacher (optionally filtered by department).",
  handler: async (args, { scope }) => {
    const prisma = await getPrisma();
    const teachers = await prisma.teacher.findMany({
      select: {
        _count: { select: { schedules: { where: { status: "Published" } } } },
        department: true,
        employeeCode: true,
        fullName: true,
        id: true,
      },
      where: {
        ...(scope.schoolId ? { schoolId: scope.schoolId } : {}),
        ...(args.department ? { department: args.department } : {}),
      },
    });

    return {
      teachers: teachers.map((teacher) => ({
        department: teacher.department,
        employeeCode: teacher.employeeCode,
        fullName: teacher.fullName,
        id: teacher.id,
        publishedPeriods: teacher._count.schedules,
      })),
      totalTeachers: teachers.length,
    };
  },
  name: "get_teacher_workload",
  parameters: {
    additionalProperties: false,
    properties: {
      department: {
        description: "Optional department name to filter teachers by.",
        type: "string",
      },
    },
    required: [],
    type: "object",
  },
  schema: teacherWorkloadSchema,
});

const getRoomUtilization = defineTool({
  description: "Count scheduled published periods per room.",
  handler: async (_args, { scope }) => {
    const prisma = await getPrisma();
    const rooms = await prisma.room.findMany({
      where: createWorkspaceWhere(scope),
    });

    const data = await Promise.all(
      rooms.map(async (room) => {
        const scheduledPeriods = await prisma.schedule.count({
          where: {
            ...buildScheduleWhere(scope),
            roomId: room.id,
            status: "Published",
          },
        });

        return {
          building: room.building,
          id: room.id,
          roomNumber: room.roomNumber,
          roomType: room.roomType,
          scheduledPeriods,
        };
      }),
    );

    return { rooms: data, totalRooms: data.length };
  },
  name: "get_room_utilization",
  parameters: { additionalProperties: false, properties: {}, required: [], type: "object" },
  schema: emptyArgsSchema,
});

const getSubjectDistribution = defineTool({
  description: "Count published periods per subject, broken down by day of week.",
  handler: async (_args, { scope }) => {
    const prisma = await getPrisma();
    const subjects = await prisma.subject.findMany({
      where: createWorkspaceWhere(scope),
    });

    const data = await Promise.all(
      subjects.map(async (subject) => {
        const byDay = await Promise.all(
          dayOfWeekValues.map(async (day) => {
            const count = await prisma.schedule.count({
              where: {
                ...buildScheduleWhere(scope),
                dayOfWeek: day,
                status: "Published",
                subjectId: subject.id,
              },
            });

            return { count, day };
          }),
        );

        return {
          distributionByDay: byDay,
          id: subject.id,
          name: subject.name,
          shortCode: subject.shortCode,
          totalScheduledPeriods: byDay.reduce((sum, entry) => sum + entry.count, 0),
        };
      }),
    );

    return { subjects: data, totalSubjects: data.length };
  },
  name: "get_subject_distribution",
  parameters: { additionalProperties: false, properties: {}, required: [], type: "object" },
  schema: emptyArgsSchema,
});

type AuditFinding = {
  details: Record<string, unknown>;
  message: string;
  type:
    | "class_double_booked"
    | "room_double_booked"
    | "teacher_double_booked"
    | "teacher_over_daily_limit";
};

const auditTimetable = defineTool({
  description:
    "Audit the published timetable for conflicts: a teacher, room, or class double-booked in the same day and period, and teachers exceeding a daily period limit.",
  handler: async (args, { scope }) => {
    const prisma = await getPrisma();
    const maxPeriodsPerDay = args.maxPeriodsPerDay ?? 6;

    const schedules = await prisma.schedule.findMany({
      select: {
        class: { select: { name: true, section: true } },
        classId: true,
        dayOfWeek: true,
        id: true,
        room: { select: { roomNumber: true } },
        roomId: true,
        teacher: { select: { fullName: true } },
        teacherId: true,
        timeSlotId: true,
      },
      where: { ...buildScheduleWhere(scope), status: "Published" },
    });

    const findings: AuditFinding[] = [];
    const teacherSlots = new Map<string, number>();
    const roomSlots = new Map<string, number>();
    const classSlots = new Map<string, number>();
    const teacherDaily = new Map<string, number>();

    for (const schedule of schedules) {
      const slotKey = `${schedule.dayOfWeek}|${schedule.timeSlotId}`;

      const teacherKey = `${schedule.teacherId}|${slotKey}`;
      teacherSlots.set(teacherKey, (teacherSlots.get(teacherKey) ?? 0) + 1);

      const classKey = `${schedule.classId}|${slotKey}`;
      classSlots.set(classKey, (classSlots.get(classKey) ?? 0) + 1);

      if (schedule.roomId) {
        const roomKey = `${schedule.roomId}|${slotKey}`;
        roomSlots.set(roomKey, (roomSlots.get(roomKey) ?? 0) + 1);
      }

      const dailyKey = `${schedule.teacherId}|${schedule.dayOfWeek}`;
      teacherDaily.set(dailyKey, (teacherDaily.get(dailyKey) ?? 0) + 1);
    }

    for (const schedule of schedules) {
      const slotKey = `${schedule.dayOfWeek}|${schedule.timeSlotId}`;
      const classKey = `${schedule.classId}|${slotKey}`;

      if ((classSlots.get(classKey) ?? 0) > 1) {
        findings.push({
          details: {
            className: `${schedule.class.name} ${schedule.class.section}`,
            classId: schedule.classId,
            dayOfWeek: schedule.dayOfWeek,
            timeSlotId: schedule.timeSlotId,
          },
          message: `Class ${schedule.class.name} ${schedule.class.section} is double-booked on ${schedule.dayOfWeek}.`,
          type: "class_double_booked",
        });
        classSlots.set(classKey, 1);
      }
    }

    for (const schedule of schedules) {
      const slotKey = `${schedule.dayOfWeek}|${schedule.timeSlotId}`;
      const teacherKey = `${schedule.teacherId}|${slotKey}`;

      if ((teacherSlots.get(teacherKey) ?? 0) > 1) {
        findings.push({
          details: {
            dayOfWeek: schedule.dayOfWeek,
            teacherId: schedule.teacherId,
            teacherName: schedule.teacher.fullName,
            timeSlotId: schedule.timeSlotId,
          },
          message: `Teacher ${schedule.teacher.fullName} is double-booked on ${schedule.dayOfWeek}.`,
          type: "teacher_double_booked",
        });
        teacherSlots.set(teacherKey, 1);
      }

      if (schedule.roomId && schedule.room) {
        const roomKey = `${schedule.roomId}|${slotKey}`;

        if ((roomSlots.get(roomKey) ?? 0) > 1) {
          findings.push({
            details: {
              dayOfWeek: schedule.dayOfWeek,
              roomId: schedule.roomId,
              roomNumber: schedule.room.roomNumber,
              timeSlotId: schedule.timeSlotId,
            },
            message: `Room ${schedule.room.roomNumber} is double-booked on ${schedule.dayOfWeek}.`,
            type: "room_double_booked",
          });
          roomSlots.set(roomKey, 1);
        }
      }
    }

    for (const [key, count] of teacherDaily) {
      if (count <= maxPeriodsPerDay) {
        continue;
      }

      const [teacherId, dayOfWeek] = key.split("|");
      const teacher = schedules.find((schedule) => schedule.teacherId === teacherId);

      findings.push({
        details: {
          dayOfWeek,
          periods: count,
          teacherId,
          teacherName: teacher?.teacher.fullName ?? null,
        },
        message: `Teacher ${teacher?.teacher.fullName ?? teacherId} has ${count} periods on ${dayOfWeek}, above the ${maxPeriodsPerDay}-period daily limit.`,
        type: "teacher_over_daily_limit",
      });
    }

    return {
      findingCount: findings.length,
      findings,
      summary: { maxPeriodsPerDay, totalSchedules: schedules.length },
    };
  },
  name: "audit_timetable",
  parameters: {
    additionalProperties: false,
    properties: {
      maxPeriodsPerDay: {
        description: "Maximum number of periods a teacher may be scheduled per day (default 6).",
        maximum: 20,
        minimum: 1,
        type: "integer",
      },
    },
    required: [],
    type: "object",
  },
  schema: auditTimetableSchema,
});

const simulateScenario = defineTool({
  description:
    "Simulate a what-if scenario (moving a teacher, adding a subject, or extra periods for a class) and report the projected impact. Never persists changes.",
  handler: async (args, { scope }) => {
    const prisma = await getPrisma();
    const whatIf = args.whatIf ?? {};
    const baseWhere = buildScheduleWhere(scope);
    const notes: string[] = [];
    const projectedImpact: Record<string, unknown> = {};

    const totalPublishedSchedules = await prisma.schedule.count({
      where: { ...baseWhere, status: "Published" },
    });

    if (whatIf.classId) {
      const currentPeriods = await prisma.schedule.count({
        where: { ...baseWhere, classId: whatIf.classId, status: "Published" },
      });
      const extraPeriods = whatIf.extraPeriods ?? 0;
      const projected = currentPeriods + extraPeriods;

      projectedImpact.class = {
        classId: whatIf.classId,
        currentPeriods,
        extraPeriods,
        projectedPeriods: projected,
      };
      notes.push(
        `Class ${whatIf.classId} would move from ${currentPeriods} to ${projected} published periods.`,
      );
    }

    if (whatIf.moveTeacherId) {
      const teacher = await prisma.teacher.findFirst({
        select: { fullName: true },
        where: {
          ...(scope.schoolId ? { schoolId: scope.schoolId } : {}),
          id: whatIf.moveTeacherId,
        },
      });
      const currentPeriods = await prisma.schedule.count({
        where: { ...baseWhere, status: "Published", teacherId: whatIf.moveTeacherId },
      });
      const extraPeriods = whatIf.extraPeriods ?? 0;

      projectedImpact.teacher = {
        currentPeriods,
        extraPeriods,
        fullName: teacher?.fullName ?? null,
        projectedPeriods: currentPeriods + extraPeriods,
        teacherId: whatIf.moveTeacherId,
      };
      notes.push(
        `Teacher ${teacher?.fullName ?? whatIf.moveTeacherId} currently has ${currentPeriods} periods; projected ${currentPeriods + extraPeriods}.`,
      );
    }

    if (whatIf.addSubjectId) {
      const currentPeriods = await prisma.schedule.count({
        where: { ...baseWhere, status: "Published", subjectId: whatIf.addSubjectId },
      });
      const extraPeriods = whatIf.extraPeriods ?? 0;

      projectedImpact.subject = {
        currentPeriods,
        extraPeriods,
        projectedPeriods: currentPeriods + extraPeriods,
        subjectId: whatIf.addSubjectId,
      };
      notes.push(
        `Subject ${whatIf.addSubjectId} currently has ${currentPeriods} periods; projected ${currentPeriods + extraPeriods}.`,
      );
    }

    return {
      notes,
      persisted: false,
      projectedImpact,
      scenario: whatIf,
      totalPublishedSchedules,
    };
  },
  name: "simulate_scenario",
  parameters: {
    additionalProperties: false,
    properties: {
      whatIf: {
        additionalProperties: false,
        properties: {
          addSubjectId: { description: "Subject id to add.", type: "string" },
          classId: { description: "Class id the change applies to.", type: "string" },
          extraPeriods: {
            description: "Number of extra periods to add.",
            maximum: 20,
            minimum: 0,
            type: "integer",
          },
          moveTeacherId: { description: "Teacher id to move.", type: "string" },
        },
        type: "object",
      },
    },
    required: [],
    type: "object",
  },
  schema: simulateScenarioSchema,
});

export const aiTools: readonly AnyTool[] = [
  getTeacherWorkload,
  getRoomUtilization,
  getSubjectDistribution,
  auditTimetable,
  simulateScenario,
];

export const getToolNames = (): string[] => aiTools.map((tool) => tool.name);

export const getAllowedTools = (role: string): readonly AnyTool[] =>
  canViewAnalytics(role) ? aiTools : [];

export const isToolAllowedForRole = (toolName: string, role: string): boolean =>
  canViewAnalytics(role) && aiTools.some((tool) => tool.name === toolName);

export const getOllamaTools = (role: string): OllamaTool[] =>
  getAllowedTools(role).map((tool) => ({
    function: {
      description: tool.description,
      name: tool.name,
      parameters: tool.parameters,
    },
    type: "function",
  }));

/**
 * Looks up, authorizes, validates and runs a single tool. Throws `ApiError`
 * (403 when the role is not permitted) so callers never touch raw SQL.
 */
export const runToolByName = async ({
  name,
  rawArgs,
  context,
}: {
  name: string;
  rawArgs: unknown;
  context: ToolContext;
}): Promise<unknown> => {
  const tool = aiTools.find((entry) => entry.name === name);

  if (!tool) {
    throw new ApiError(404, "AI_TOOL_NOT_FOUND", `Unknown AI tool: ${name}.`);
  }

  if (!isToolAllowedForRole(name, context.role)) {
    throw new ApiError(
      403,
      "AI_TOOL_FORBIDDEN",
      `Your role cannot run the ${name} tool.`,
    );
  }

  let parsedArgs: unknown;

  try {
    parsedArgs = tool.parse(rawArgs);
  } catch (error) {
    throw new ApiError(400, "AI_TOOL_INVALID_ARGUMENTS", `Invalid arguments for ${name}.`, {
      issues: error instanceof z.ZodError ? error.flatten() : undefined,
    });
  }

  return tool.run(parsedArgs, context);
};
