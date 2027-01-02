import type { DayOfWeek } from "@prisma/client";
import { z } from "zod";

import { getPrisma } from "../../config/prisma.js";
import { ApiError } from "../../utils/api-error.js";
import type { SchoolScope } from "../../utils/school-scope.js";
import {
  resetUserUiPreferences,
  saveUserUiPreferences,
  type UserUiPreferences,
} from "../auth/user-prefs.store.js";
import type { AiToolDefinition } from "./ai.providers.js";

export type GroundedToolContext = {
  userId: string;
  role: string;
  scope: SchoolScope;
};

const PLATFORM_ROLES = new Set(["PlatformAdmin", "SuperAdmin"]);
const SCHOOL_ADMIN_ROLES = new Set([
  "PlatformAdmin",
  "SuperAdmin",
  "SchoolOwner",
  "SchoolAdmin",
  "Admin",
  "Principal",
  "VicePrincipal",
]);
const PERSONAL_ROLES = new Set(["PersonalTeacher", "Teacher"]);

export function getRoleTier(role: string): "platform" | "school_admin" | "personal" | "restricted" {
  if (PLATFORM_ROLES.has(role)) return "platform";
  if (SCHOOL_ADMIN_ROLES.has(role)) return "school_admin";
  if (PERSONAL_ROLES.has(role)) return "personal";
  return "restricted";
}

function assertSchoolScope(ctx: GroundedToolContext): string {
  if (!ctx.scope.schoolId) {
    throw new ApiError(400, "SCHOOL_REQUIRED", "Select a school workspace to query school records.");
  }
  return ctx.scope.schoolId;
}

function assertAdminOrOwner(ctx: GroundedToolContext): string {
  if (!SCHOOL_ADMIN_ROLES.has(ctx.role)) {
    throw new ApiError(403, "AI_FORBIDDEN", "You do not have permission to access this information.");
  }
  return assertSchoolScope(ctx);
}

function parseDayOfWeek(raw?: string): DayOfWeek | undefined {
  if (!raw) return undefined;
  const norm = raw.trim().toLowerCase();
  const map: Record<string, DayOfWeek> = {
    monday: "Monday",
    tuesday: "Tuesday",
    wednesday: "Wednesday",
    thursday: "Thursday",
    friday: "Friday",
    saturday: "Saturday",
    sunday: "Sunday",
  };
  return map[norm];
}

export interface GroundedTool {
  definition: AiToolDefinition;
  allowedTiers: Array<"platform" | "school_admin" | "personal">;
  execute: (args: Record<string, unknown>, ctx: GroundedToolContext) => Promise<unknown>;
}

export const GROUNDED_TOOLS: GroundedTool[] = [
  {
    allowedTiers: ["platform"],
    definition: {
      name: "getPlatformStatistics",
      description: "Get platform-wide statistics across all registered schools (Super Admin / PlatformAdmin only).",
      parameters: { type: "object", properties: {} },
    },
    execute: async (_args, ctx) => {
      if (!PLATFORM_ROLES.has(ctx.role)) {
        throw new ApiError(403, "AI_FORBIDDEN", "You do not have permission to access this information.");
      }
      const prisma = await getPrisma();
      const schools = await prisma.school.findMany({
        take: 50,
        select: {
          id: true,
          name: true,
          academicYear: true,
          _count: { select: { teachers: true, classes: true, students: true, schedules: true } },
        },
        orderBy: { name: "asc" },
      });
      return {
        totalSchools: schools.length,
        schools: schools.map((s) => ({
          id: s.id,
          name: s.name,
          academicYear: s.academicYear,
          teachers: s._count.teachers,
          classes: s._count.classes,
          students: s._count.students,
          schedules: s._count.schedules,
        })),
      };
    },
  },
  {
    allowedTiers: ["platform", "school_admin"],
    definition: {
      name: "getSchoolStatistics",
      description: "Get overall counts for the active school: teachers, classes, sections, subjects, rooms, students, published lectures, and active academic year.",
      parameters: { type: "object", properties: {} },
    },
    execute: async (_args, ctx) => {
      const schoolId = assertAdminOrOwner(ctx);
      const prisma = await getPrisma();
      const [school, teachers, classes, sections, subjects, rooms, students, publishedSchedules, activeYear] =
        await Promise.all([
          prisma.school.findUnique({
            where: { id: schoolId },
            select: { name: true, academicYear: true, timezone: true, settings: { select: { workingDays: true } } },
          }),
          prisma.teacher.count({ where: { schoolId } }),
          prisma.class.count({ where: { schoolId } }),
          prisma.section.count({ where: { schoolId } }),
          prisma.subject.count({ where: { schoolId } }),
          prisma.room.count({ where: { schoolId } }),
          prisma.student.count({ where: { schoolId } }),
          prisma.schedule.count({ where: { schoolId, status: "Published" } }),
          prisma.academicYear.findFirst({ where: { schoolId, isActive: true }, select: { name: true, startDate: true, endDate: true } }),
        ]);
      return {
        schoolName: school?.name ?? "Unknown",
        academicYear: activeYear?.name ?? school?.academicYear ?? "Not set",
        workingDays: school?.settings?.workingDays ?? [],
        counts: { teachers, classes, sections, subjects, rooms, students, publishedSchedules },
      };
    },
  },
  {
    allowedTiers: ["platform", "school_admin"],
    definition: {
      name: "getTeachers",
      description: "List registered teachers in the active school with department and employee code.",
      parameters: {
        type: "object",
        properties: {
          department: { type: "string", description: "Optional department filter" },
        },
      },
    },
    execute: async (args, ctx) => {
      const schoolId = assertAdminOrOwner(ctx);
      const { department } = z.object({ department: z.string().trim().optional() }).parse(args);
      const prisma = await getPrisma();
      const [totalTeachers, teachers] = await Promise.all([
        prisma.teacher.count({ where: { schoolId, ...(department ? { department } : {}) } }),
        prisma.teacher.findMany({
          where: { schoolId, ...(department ? { department } : {}) },
          take: 60,
          select: { fullName: true, department: true, employeeCode: true, numericCode: true },
          orderBy: { fullName: "asc" },
        }),
      ]);
      return { totalTeachers, shown: teachers.length, teachers };
    },
  },
  {
    allowedTiers: ["platform", "school_admin", "personal"],
    definition: {
      name: "getTeacherWorkload",
      description: "Get weekly published lecture counts per teacher, sorted from highest workload to lowest. Personal users only see their own workload.",
      parameters: { type: "object", properties: {} },
    },
    execute: async (_args, ctx) => {
      const prisma = await getPrisma();
      if (PERSONAL_ROLES.has(ctx.role)) {
        const me = await prisma.teacher.findUnique({
          where: { userId: ctx.userId },
          select: {
            fullName: true,
            department: true,
            _count: { select: { schedules: { where: { status: "Published" } } } },
          },
        });
        if (!me) return { note: "No teacher profile linked to your account.", teachers: [] };
        return {
          totalTeachers: 1,
          teachers: [{ fullName: me.fullName, department: me.department, weeklyPeriods: me._count.schedules }],
        };
      }
      const schoolId = assertAdminOrOwner(ctx);
      const teachers = await prisma.teacher.findMany({
        where: { schoolId },
        take: 100,
        select: {
          fullName: true,
          department: true,
          _count: { select: { schedules: { where: { status: "Published" } } } },
        },
      });
      const ranked = teachers
        .map((t) => ({ fullName: t.fullName, department: t.department, weeklyPeriods: t._count.schedules }))
        .sort((a, b) => b.weeklyPeriods - a.weeklyPeriods);
      return {
        totalTeachers: ranked.length,
        highestWorkload: ranked.slice(0, 15),
        zeroLoadCount: ranked.filter((t) => t.weeklyPeriods === 0).length,
      };
    },
  },
  {
    allowedTiers: ["platform", "school_admin"],
    definition: {
      name: "getTeacherAbsences",
      description: "Get teacher absences for today or recent dates in the active school.",
      parameters: {
        type: "object",
        properties: {
          todayOnly: { type: "boolean", description: "True to return only today's absences" },
        },
      },
    },
    execute: async (args, ctx) => {
      const schoolId = assertAdminOrOwner(ctx);
      const { todayOnly } = z.object({ todayOnly: z.boolean().optional() }).parse(args);
      const prisma = await getPrisma();
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const absences = await prisma.teacherAbsence.findMany({
        where: {
          schoolId,
          isCancelled: false,
          ...(todayOnly ? { absenceDate: today } : {}),
        },
        take: 50,
        select: {
          absenceDate: true,
          absenceType: true,
          reason: true,
          teacher: { select: { fullName: true, department: true } },
        },
        orderBy: { absenceDate: "desc" },
      });
      return { count: absences.length, absences };
    },
  },
  {
    allowedTiers: ["platform", "school_admin"],
    definition: {
      name: "getStudentCounts",
      description: "Get total student count and student counts per class and section in the active school.",
      parameters: { type: "object", properties: {} },
    },
    execute: async (_args, ctx) => {
      const schoolId = assertAdminOrOwner(ctx);
      const prisma = await getPrisma();
      const [totalStudents, classes] = await Promise.all([
        prisma.student.count({ where: { schoolId } }),
        prisma.class.findMany({
          where: { schoolId },
          take: 80,
          select: { name: true, section: true, _count: { select: { students: true } } },
          orderBy: [{ name: "asc" }, { section: "asc" }],
        }),
      ]);
      return {
        totalStudents,
        byClassSection: classes.map((c) => ({
          className: `${c.name} ${c.section}`.trim(),
          studentCount: c._count.students,
        })),
      };
    },
  },
  {
    allowedTiers: ["platform", "school_admin"],
    definition: {
      name: "getClassTimetable",
      description: "Get the published timetable for a specific class (e.g. 'Class 10', section 'A' or '10A').",
      parameters: {
        type: "object",
        properties: {
          classQuery: { type: "string", description: "Class name or class-section like '10A' or 'Class 10 A'" },
          dayOfWeek: { type: "string", description: "Optional day filter like 'Monday'" },
        },
        required: ["classQuery"],
      },
    },
    execute: async (args, ctx) => {
      const schoolId = assertAdminOrOwner(ctx);
      const { classQuery, dayOfWeek } = z
        .object({ classQuery: z.string().trim().min(1), dayOfWeek: z.string().optional() })
        .parse(args);
      const prisma = await getPrisma();
      const classes = await prisma.class.findMany({
        where: { schoolId },
        select: { id: true, name: true, section: true },
      });
      const norm = classQuery.toLowerCase().replace(/[\s-]+/g, "");
      const matched = classes.find((c) => {
        const full = `${c.name}${c.section}`.toLowerCase().replace(/[\s-]+/g, "");
        const short = full.replace(/^class/, "");
        return full === norm || short === norm || full.includes(norm);
      });
      if (!matched) {
        return { found: false, message: `No class matching '${classQuery}' found in this school.` };
      }
      const day = parseDayOfWeek(dayOfWeek);
      const rows = await prisma.schedule.findMany({
        where: { schoolId, classId: matched.id, status: "Published", ...(day ? { dayOfWeek: day } : {}) },
        take: 80,
        select: {
          dayOfWeek: true,
          timeSlot: { select: { label: true, periodNumber: true, startTime: true } },
          subject: { select: { name: true, shortCode: true } },
          teacher: { select: { fullName: true } },
          room: { select: { roomNumber: true } },
        },
        orderBy: [{ dayOfWeek: "asc" }, { timeSlot: { startTime: "asc" } }],
      });
      return {
        found: true,
        className: `${matched.name} ${matched.section}`.trim(),
        lectureCount: rows.length,
        lectures: rows.map((r) => ({
          day: r.dayOfWeek,
          period: r.timeSlot.label,
          subject: `${r.subject.name} (${r.subject.shortCode})`,
          teacher: r.teacher.fullName,
          room: r.room?.roomNumber ?? "—",
        })),
      };
    },
  },
  {
    allowedTiers: ["platform", "school_admin", "personal"],
    definition: {
      name: "getMyTimetable",
      description: "Get the authenticated user's own personal teaching timetable and availability.",
      parameters: {
        type: "object",
        properties: {
          dayOfWeek: { type: "string", description: "Optional day filter like 'Monday'" },
        },
      },
    },
    execute: async (args, ctx) => {
      const { dayOfWeek } = z.object({ dayOfWeek: z.string().optional() }).parse(args);
      const day = parseDayOfWeek(dayOfWeek);
      const prisma = await getPrisma();
      const teacher = await prisma.teacher.findUnique({
        where: { userId: ctx.userId },
        select: { id: true, fullName: true, department: true },
      });
      if (!teacher) {
        return { found: false, message: "No personal teacher timetable is linked to your account." };
      }
      const rows = await prisma.schedule.findMany({
        where: { teacherId: teacher.id, status: "Published", ...(day ? { dayOfWeek: day } : {}) },
        take: 60,
        select: {
          dayOfWeek: true,
          timeSlot: { select: { label: true, startTime: true } },
          class: { select: { name: true, section: true } },
          subject: { select: { name: true, shortCode: true } },
          room: { select: { roomNumber: true } },
        },
        orderBy: [{ dayOfWeek: "asc" }, { timeSlot: { startTime: "asc" } }],
      });
      return {
        found: true,
        teacherName: teacher.fullName,
        lectureCount: rows.length,
        lectures: rows.map((r) => ({
          day: r.dayOfWeek,
          period: r.timeSlot.label,
          className: `${r.class.name} ${r.class.section}`.trim(),
          subject: `${r.subject.name} (${r.subject.shortCode})`,
          room: r.room?.roomNumber ?? "—",
        })),
      };
    },
  },
  {
    allowedTiers: ["platform", "school_admin"],
    definition: {
      name: "getScheduleConflicts",
      description: "Detect any overlapping teacher lectures in the active school's published timetable.",
      parameters: { type: "object", properties: {} },
    },
    execute: async (_args, ctx) => {
      const schoolId = assertAdminOrOwner(ctx);
      const prisma = await getPrisma();
      const rows = await prisma.schedule.findMany({
        where: { schoolId, status: "Published" },
        select: {
          dayOfWeek: true,
          timeSlotId: true,
          teacherId: true,
          teacher: { select: { fullName: true } },
          class: { select: { name: true, section: true } },
          timeSlot: { select: { label: true } },
        },
      });
      const buckets = new Map<string, typeof rows>();
      for (const r of rows) {
        const k = `${r.teacherId}:${r.dayOfWeek}:${r.timeSlotId}`;
        const list = buckets.get(k) ?? [];
        list.push(r);
        buckets.set(k, list);
      }
      const overlaps = [...buckets.values()]
        .filter((list) => list.length > 1)
        .slice(0, 25)
        .map((list) => ({
          teacher: list[0]!.teacher.fullName,
          day: list[0]!.dayOfWeek,
          period: list[0]!.timeSlot.label,
          classes: list.map((x) => `${x.class.name}-${x.class.section}`),
        }));
      return { conflictCount: overlaps.length, overlaps };
    },
  },
  {
    allowedTiers: ["platform", "school_admin"],
    definition: {
      name: "getFreePeriods",
      description: "Find classes with empty/free teaching periods on a given day of the week.",
      parameters: {
        type: "object",
        properties: {
          dayOfWeek: { type: "string", description: "Day name like 'Monday' or 'Tuesday'" },
        },
        required: ["dayOfWeek"],
      },
    },
    execute: async (args, ctx) => {
      const schoolId = assertAdminOrOwner(ctx);
      const { dayOfWeek } = z.object({ dayOfWeek: z.string().min(1) }).parse(args);
      const day = parseDayOfWeek(dayOfWeek) ?? "Monday";
      const prisma = await getPrisma();
      const [classes, slots, occupied] = await Promise.all([
        prisma.class.findMany({ where: { schoolId }, select: { id: true, name: true, section: true } }),
        prisma.timeSlot.findMany({ where: { schoolId, isBreak: false }, select: { id: true, label: true }, orderBy: { startTime: "asc" } }),
        prisma.schedule.findMany({ where: { schoolId, dayOfWeek: day, status: "Published" }, select: { classId: true, timeSlotId: true } }),
      ]);
      const occSet = new Set(occupied.map((o) => `${o.classId}:${o.timeSlotId}`));
      const freeByClass = classes
        .map((c) => ({
          className: `${c.name}-${c.section}`,
          freePeriods: slots.filter((s) => !occSet.has(`${c.id}:${s.id}`)).map((s) => s.label),
        }))
        .filter((x) => x.freePeriods.length > 0);
      return { day, classesWithFreePeriods: freeByClass.length, details: freeByClass.slice(0, 30) };
    },
  },
  {
    allowedTiers: ["platform", "school_admin"],
    definition: {
      name: "getSubstitutions",
      description: "Get recent or this week's teacher substitutions in the active school.",
      parameters: { type: "object", properties: {} },
    },
    execute: async (_args, ctx) => {
      const schoolId = assertAdminOrOwner(ctx);
      const prisma = await getPrisma();
      const rows = await prisma.substitution.findMany({
        where: { schoolId },
        take: 40,
        select: {
          substitutionDate: true,
          dayOfWeek: true,
          status: true,
          originalTeacher: { select: { fullName: true } },
          substituteTeacher: { select: { fullName: true } },
        },
        orderBy: { substitutionDate: "desc" },
      });
      return { count: rows.length, substitutions: rows };
    },
  },
  {
    allowedTiers: ["platform", "school_admin"],
    definition: {
      name: "getAvailableRooms",
      description: "Find classrooms that are not booked during a given day and period number.",
      parameters: {
        type: "object",
        properties: {
          dayOfWeek: { type: "string", description: "Day of week like 'Monday'" },
          periodNumber: { type: "number", description: "Period number (e.g. 1..8)" },
        },
        required: ["dayOfWeek", "periodNumber"],
      },
    },
    execute: async (args, ctx) => {
      const schoolId = assertAdminOrOwner(ctx);
      const { dayOfWeek, periodNumber } = z
        .object({ dayOfWeek: z.string(), periodNumber: z.coerce.number().int().min(1).max(20) })
        .parse(args);
      const day = parseDayOfWeek(dayOfWeek) ?? "Monday";
      const prisma = await getPrisma();
      const slot = await prisma.timeSlot.findFirst({ where: { schoolId, periodNumber, isBreak: false } });
      if (!slot) return { found: false, message: `No teaching period ${periodNumber} found.` };
      const [rooms, busy] = await Promise.all([
        prisma.room.findMany({ where: { schoolId }, select: { id: true, roomNumber: true, building: true, roomType: true } }),
        prisma.schedule.findMany({ where: { schoolId, dayOfWeek: day, timeSlotId: slot.id, status: "Published" }, select: { roomId: true } }),
      ]);
      const busyIds = new Set(busy.map((b) => b.roomId).filter(Boolean));
      const freeRooms = rooms.filter((r) => !busyIds.has(r.id));
      return { day, period: slot.label, availableCount: freeRooms.length, rooms: freeRooms.slice(0, 40) };
    },
  },
  {
    allowedTiers: ["platform", "school_admin", "personal"],
    definition: {
      name: "getPendingRequests",
      description: "Get pending timetable change requests (admins see school-wide; personal users see only their own).",
      parameters: { type: "object", properties: {} },
    },
    execute: async (_args, ctx) => {
      const prisma = await getPrisma();
      if (PERSONAL_ROLES.has(ctx.role)) {
        const requests = await prisma.scheduleRequest.findMany({
          where: { teacher: { userId: ctx.userId }, requestStatus: "Pending" },
          take: 25,
          select: { id: true, requestStatus: true, reason: true, createdAt: true },
          orderBy: { createdAt: "desc" },
        });
        return { count: requests.length, requests };
      }
      const schoolId = assertAdminOrOwner(ctx);
      const requests = await prisma.scheduleRequest.findMany({
        where: { schoolId, requestStatus: "Pending" },
        take: 30,
        select: {
          id: true,
          requestStatus: true,
          reason: true,
          createdAt: true,
          teacher: { select: { fullName: true } },
        },
        orderBy: { createdAt: "desc" },
      });
      return { count: requests.length, requests };
    },
  },
  {
    allowedTiers: ["platform", "school_admin", "personal"],
    definition: {
      name: "markTeacherAbsent",
      description:
        "Mark a teacher absent on a given date (defaults to today) and generate pending substitution slots for their scheduled classes. Admins can mark any teacher in the school; teachers can only mark themselves absent.",
      parameters: {
        type: "object",
        properties: {
          teacherName: { type: "string", description: "Teacher full name or employee code (admins only; teachers leave blank to mark themselves)." },
          date: { type: "string", description: "Date in YYYY-MM-DD format (defaults to today)." },
          absenceType: { type: "string", description: "FullDay, HalfDay, or SelectedPeriods (default FullDay)." },
          reason: { type: "string", description: "Reason for absence." },
        },
      },
    },
    execute: async (args, ctx) => {
      const parsed = z
        .object({
          teacherName: z.string().trim().optional(),
          date: z.string().trim().optional(),
          absenceType: z.enum(["FullDay", "HalfDay", "SelectedPeriods"]).default("FullDay"),
          reason: z.string().trim().max(500).optional(),
        })
        .parse(args);

      const prisma = await getPrisma();
      const targetDate = parsed.date ? new Date(`${parsed.date}T00:00:00.000Z`) : new Date();
      targetDate.setUTCHours(0, 0, 0, 0);
      if (Number.isNaN(targetDate.getTime())) {
        throw new ApiError(400, "INVALID_DATE", "Provide date in YYYY-MM-DD format.");
      }

      let teacher: { id: string; schoolId: string | null; fullName: string } | null = null;
      if (PERSONAL_ROLES.has(ctx.role)) {
        teacher = await prisma.teacher.findFirst({
          where: { userId: ctx.userId },
          select: { id: true, schoolId: true, fullName: true },
        });
        if (!teacher) {
          throw new ApiError(404, "TEACHER_NOT_FOUND", "No teacher profile linked to your account.");
        }
        if (
          parsed.teacherName &&
          !teacher.fullName.toLowerCase().includes(parsed.teacherName.toLowerCase())
        ) {
          throw new ApiError(403, "AI_FORBIDDEN", "You only have permission to mark yourself absent.");
        }
      } else {
        const schoolId = assertAdminOrOwner(ctx);
        if (!parsed.teacherName) {
          throw new ApiError(400, "TEACHER_REQUIRED", "Specify teacherName or employeeCode to mark absent.");
        }
        teacher = await prisma.teacher.findFirst({
          where: {
            schoolId,
            OR: [
              { fullName: { contains: parsed.teacherName } },
              { employeeCode: parsed.teacherName },
              { alphaCode: parsed.teacherName.toUpperCase() },
            ],
          },
          select: { id: true, schoolId: true, fullName: true },
        });
        if (!teacher) {
          throw new ApiError(404, "TEACHER_NOT_FOUND", `No teacher found matching "${parsed.teacherName}".`);
        }
      }

      if (!teacher.schoolId) {
        throw new ApiError(400, "SCHOOL_REQUIRED", "Teacher is not linked to a school workspace.");
      }
      const teacherSchoolId = teacher.schoolId;

      const dayNames: DayOfWeek[] = [
        "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday",
      ];
      const dayOfWeek = dayNames[targetDate.getUTCDay()] ?? "Monday";

      const existing = await prisma.teacherAbsence.findFirst({
        where: { teacherId: teacher.id, absenceDate: targetDate, isCancelled: false },
      });
      if (existing) {
        return {
          alreadyMarked: true,
          absenceId: existing.id,
          teacherName: teacher.fullName,
          date: targetDate.toISOString().slice(0, 10),
        };
      }

      const affectedSchedules = await prisma.schedule.findMany({
        where: {
          schoolId: teacherSchoolId,
          teacherId: teacher.id,
          dayOfWeek,
          status: "Published",
        },
        select: { id: true, classId: true, subjectId: true, roomId: true, timeSlotId: true },
      });

      const absence = await prisma.$transaction(async (tx) => {
        const created = await tx.teacherAbsence.create({
          data: {
            schoolId: teacherSchoolId,
            teacherId: teacher.id,
            absenceDate: targetDate,
            absenceType: parsed.absenceType,
            reason: parsed.reason ?? "Marked via AI Assistant",
            markedById: ctx.userId,
          },
        });

        if (affectedSchedules.length > 0) {
          await tx.substitution.createMany({
            data: affectedSchedules.map((s) => ({
              schoolId: teacherSchoolId,
              absenceId: created.id,
              originalScheduleId: s.id,
              originalTeacherId: teacher.id,
              classId: s.classId,
              subjectId: s.subjectId,
              roomId: s.roomId,
              timeSlotId: s.timeSlotId,
              dayOfWeek,
              substitutionDate: targetDate,
              status: "Pending",
            })),
          });
        }

        await tx.auditLog.create({
          data: {
            schoolId: teacherSchoolId,
            actorId: ctx.userId,
            entity: "TeacherAbsence",
            entityId: created.id,
            action: "Create",
            newData: {
              teacherName: teacher.fullName,
              date: targetDate.toISOString().slice(0, 10),
              substitutionsCreated: affectedSchedules.length,
              via: "AI_Assistant",
            },
          },
        });

        return created;
      });

      return {
        success: true,
        absenceId: absence.id,
        teacherName: teacher.fullName,
        date: targetDate.toISOString().slice(0, 10),
        dayOfWeek,
        pendingSubstitutionsCreated: affectedSchedules.length,
      };
    },
  },
  {
    allowedTiers: ["platform", "school_admin"],
    definition: {
      name: "assignSubstitution",
      description: "Assign a free substitute teacher to a pending substitution slot (School Admin / Super Admin only).",
      parameters: {
        type: "object",
        properties: {
          substitutionId: { type: "string", description: "UUID of the pending substitution record." },
          substituteTeacherName: { type: "string", description: "Name or employee code of the substitute teacher." },
        },
        required: ["substitutionId", "substituteTeacherName"],
      },
    },
    execute: async (args, ctx) => {
      const schoolId = assertAdminOrOwner(ctx);
      const parsed = z
        .object({
          substitutionId: z.string().uuid(),
          substituteTeacherName: z.string().trim().min(1),
        })
        .parse(args);

      const prisma = await getPrisma();
      const sub = await prisma.substitution.findFirst({
        where: { id: parsed.substitutionId, schoolId },
      });
      if (!sub) {
        throw new ApiError(404, "SUBSTITUTION_NOT_FOUND", "Pending substitution not found in this school.");
      }

      const subTeacher = await prisma.teacher.findFirst({
        where: {
          schoolId,
          OR: [
            { fullName: { contains: parsed.substituteTeacherName } },
            { employeeCode: parsed.substituteTeacherName },
          ],
        },
        select: { id: true, fullName: true },
      });
      if (!subTeacher) {
        throw new ApiError(404, "TEACHER_NOT_FOUND", `Substitute teacher "${parsed.substituteTeacherName}" not found.`);
      }

      const busy = await prisma.schedule.findFirst({
        where: {
          schoolId,
          teacherId: subTeacher.id,
          dayOfWeek: sub.dayOfWeek,
          timeSlotId: sub.timeSlotId,
          status: "Published",
        },
      });
      if (busy) {
        throw new ApiError(409, "TEACHER_BUSY", `${subTeacher.fullName} already has a scheduled lecture in that period.`);
      }

      const updated = await prisma.substitution.update({
        where: { id: sub.id },
        data: {
          substituteTeacherId: subTeacher.id,
          status: "Assigned",
          assignmentMethod: "AI_Assistant",
          assignedById: ctx.userId,
          assignedAt: new Date(),
        },
      });

      await prisma.auditLog.create({
        data: {
          schoolId,
          actorId: ctx.userId,
          entity: "Substitution",
          entityId: updated.id,
          action: "Update",
          newData: { substituteTeacherId: subTeacher.id, substituteTeacherName: subTeacher.fullName, via: "AI_Assistant" },
        },
      });

      return {
        success: true,
        substitutionId: updated.id,
        substituteTeacherName: subTeacher.fullName,
        status: updated.status,
      };
    },
  },
  {
    allowedTiers: ["platform", "school_admin", "personal"],
    definition: {
      name: "customizeMyWorkspace",
      description:
        "Customize the logged-in user's own UI layout, field size, font size, accent color, subject colors, or timetable grid preferences (applies only to the current user's login).",
      parameters: {
        type: "object",
        properties: {
          sidebarWidth: { type: "number", description: "Left sidebar width in pixels (140 to 420)." },
          rightPanelWidth: { type: "number", description: "Right side panel width in pixels (180 to 460)." },
          fieldSize: { type: "string", description: "Input/dropdown field size: compact, normal, or large." },
          fontSize: {
            type: "string",
            description:
              "Font size preset: xs (Extra Small), sm (Small), md (Medium - default), lg (Large), xl (Extra Large), or 2xl (Huge). If the user doesn't specify which size, ask them to choose from these 6 options.",
          },
          cellPadding: { type: "string", description: "Timetable cell padding: compact, normal, or spacious." },
          accentColor: { type: "string", description: "Primary accent hex color like #2454D7 or #059669." },
          subjectNameOrCode: { type: "string", description: "Optional subject name or short code to recolor for this user." },
          subjectColor: { type: "string", description: "Hex color for the specified subject (e.g. #16A34A)." },
          showTeacherCodes: { type: "boolean", description: "Show or hide teacher short codes in timetable cells." },
          showSunday: { type: "boolean", description: "Show or hide Sunday row in Interactive Grid." },
          showFreeLabel: { type: "boolean", description: "Show or hide 'Free' text in empty timetable cells." },
          defaultTimetableView: { type: "string", description: "/timetable-grid or /schedule" },
          reset: { type: "boolean", description: "Set true to reset all personal UI customizations to default." },
        },
      },
    },
    execute: async (args, ctx) => {
      const parsed = z
        .object({
          sidebarWidth: z.number().min(140).max(420).optional(),
          rightPanelWidth: z.number().min(180).max(460).optional(),
          fieldSize: z.enum(["compact", "normal", "large"]).optional(),
          fontSize: z.enum(["xs", "sm", "md", "lg", "xl", "2xl"]).optional(),
          cellPadding: z.enum(["compact", "normal", "spacious"]).optional(),
          accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
          subjectNameOrCode: z.string().trim().optional(),
          subjectColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
          showTeacherCodes: z.boolean().optional(),
          showSunday: z.boolean().optional(),
          showFreeLabel: z.boolean().optional(),
          defaultTimetableView: z.enum(["/timetable-grid", "/schedule"]).optional(),
          reset: z.boolean().optional(),
        })
        .parse(args);

      if (parsed.reset) {
        const cleared = await resetUserUiPreferences(ctx.userId);
        return { success: true, reset: true, preferences: cleared };
      }

      const patch: UserUiPreferences = {};
      if (parsed.sidebarWidth !== undefined) patch.sidebarWidth = Math.round(parsed.sidebarWidth);
      if (parsed.rightPanelWidth !== undefined) patch.rightPanelWidth = Math.round(parsed.rightPanelWidth);
      if (parsed.fieldSize !== undefined) patch.fieldSize = parsed.fieldSize;
      if (parsed.fontSize !== undefined) patch.fontSize = parsed.fontSize;
      if (parsed.cellPadding !== undefined) patch.cellPadding = parsed.cellPadding;
      if (parsed.accentColor !== undefined) patch.accentColor = parsed.accentColor;
      if (parsed.showTeacherCodes !== undefined) patch.showTeacherCodes = parsed.showTeacherCodes;
      if (parsed.showSunday !== undefined) patch.showSunday = parsed.showSunday;
      if (parsed.showFreeLabel !== undefined) patch.showFreeLabel = parsed.showFreeLabel;
      if (parsed.defaultTimetableView !== undefined) patch.defaultTimetableView = parsed.defaultTimetableView;

      if (parsed.subjectNameOrCode && parsed.subjectColor) {
        const prisma = await getPrisma();
        const subject = await prisma.subject.findFirst({
          where: {
            ...(ctx.scope.schoolId ? { schoolId: ctx.scope.schoolId } : {}),
            OR: [
              { name: { contains: parsed.subjectNameOrCode } },
              { shortCode: parsed.subjectNameOrCode.toUpperCase() },
            ],
          },
          select: { id: true, name: true, shortCode: true },
        });
        if (!subject) {
          throw new ApiError(404, "SUBJECT_NOT_FOUND", `No subject found matching "${parsed.subjectNameOrCode}".`);
        }
        patch.customSubjectColors = { [subject.id]: parsed.subjectColor };
      }

      const updated = await saveUserUiPreferences(ctx.userId, patch);
      return { success: true, preferences: updated };
    },
  },
  {
    allowedTiers: ["platform", "school_admin", "personal"],
    definition: {
      name: "navigateToPage",
      description:
        "Navigate the user's browser to a specific page in Sudo Timetable when they say 'go to timetable', 'open teachers', 'show dashboard', etc.",
      parameters: {
        type: "object",
        properties: {
          page: {
            type: "string",
            description:
              "Target page name or route, e.g. dashboard, timetable, interactive grid, timetable editor, bell schedules, teachers, classes, subjects, rooms, absences, substitutions, reports, analytics, profile, import data, admin, rbac.",
          },
        },
        required: ["page"],
      },
    },
    execute: async (args, ctx) => {
      const raw = String(args.page ?? "").trim().toLowerCase();
      const tier = getRoleTier(ctx.role);
      const routes: Array<{
        match: string[];
        route: string;
        label: string;
        minTier: "personal" | "school_admin" | "platform";
      }> = [
        { match: ["interactive", "grid", "timetable", "schedule"], route: "/timetable-grid", label: "Interactive Timetable Grid", minTier: "personal" },
        { match: ["editor"], route: "/schedule", label: "Timetable Editor", minTier: "personal" },
        { match: ["request"], route: "/requests", label: "My Requests", minTier: "personal" },
        { match: ["profile", "preference"], route: "/profile", label: "Profile", minTier: "personal" },
        { match: ["notification"], route: "/notifications", label: "Notifications", minTier: "personal" },
        { match: ["dashboard", "home"], route: "/dashboard", label: "Dashboard", minTier: "personal" },
        { match: ["bell"], route: "/bell-schedules", label: "Bell Schedules", minTier: "school_admin" },
        { match: ["version"], route: "/timetable-versions", label: "Timetable Versions", minTier: "school_admin" },
        { match: ["teacher", "staff"], route: "/teachers", label: "Teachers", minTier: "school_admin" },
        { match: ["class", "section"], route: "/classes", label: "Classes & Sections", minTier: "school_admin" },
        { match: ["subject allocation", "allocation"], route: "/subject-allocations", label: "Subject Allocations", minTier: "school_admin" },
        { match: ["teacher assignment", "assignment"], route: "/teacher-assignments", label: "Teacher Assignments", minTier: "school_admin" },
        { match: ["subject"], route: "/subjects", label: "Subjects", minTier: "school_admin" },
        { match: ["time slot", "slot"], route: "/time-slots", label: "Time Slots", minTier: "school_admin" },
        { match: ["room"], route: "/rooms", label: "Rooms", minTier: "school_admin" },
        { match: ["absent", "absence"], route: "/absences", label: "Absences", minTier: "school_admin" },
        { match: ["sub", "substitution"], route: "/substitutions", label: "Substitutions", minTier: "school_admin" },
        { match: ["report"], route: "/reports", label: "Reports", minTier: "school_admin" },
        { match: ["analytic"], route: "/analytics", label: "Analytics", minTier: "school_admin" },
        { match: ["import", "excel"], route: "/import-data", label: "Import Data", minTier: "school_admin" },
        { match: ["rbac", "permission"], route: "/rbac", label: "Permissions (RBAC)", minTier: "school_admin" },
        { match: ["constraint"], route: "/constraints", label: "Constraint Registry", minTier: "school_admin" },
        { match: ["repair", "audit"], route: "/repair", label: "Repair & Quality Audit", minTier: "school_admin" },
        { match: ["exam"], route: "/exams", label: "Exam Timetable", minTier: "school_admin" },
        { match: ["dut"], route: "/duties", label: "Break Duties", minTier: "school_admin" },
        { match: ["swap"], route: "/swaps", label: "Peer Swaps", minTier: "school_admin" },
        { match: ["admin"], route: "/admin", label: "Admin Panel", minTier: "school_admin" },
        { match: ["platform"], route: "/platform", label: "Platform Overview", minTier: "platform" },
        { match: ["user management"], route: "/user-management", label: "User Management", minTier: "platform" },
        { match: ["system setting"], route: "/system-settings", label: "System Settings", minTier: "platform" },
      ];
      const found = routes.find((r) => r.match.some((m) => raw.includes(m)));
      const target = found ?? { route: "/dashboard", label: "Dashboard", minTier: "personal" as const };
      if (
        (target.minTier === "platform" && tier !== "platform") ||
        (target.minTier === "school_admin" && tier !== "platform" && tier !== "school_admin")
      ) {
        throw new ApiError(403, "AI_FORBIDDEN", "Sorry, you don't have the permission.");
      }
      return {
        success: true,
        navigationTarget: target.route,
        pageLabel: target.label,
      };
    },
  },
];

export function getGroundedToolsForRole(role: string): GroundedTool[] {
  const tier = getRoleTier(role);
  if (tier === "restricted") return [];
  return GROUNDED_TOOLS.filter((t) => t.allowedTiers.includes(tier));
}

export async function runGroundedTool(
  toolName: string,
  args: Record<string, unknown>,
  ctx: GroundedToolContext,
): Promise<unknown> {
  const tool = GROUNDED_TOOLS.find((t) => t.definition.name === toolName);
  if (!tool) {
    throw new ApiError(404, "AI_TOOL_NOT_FOUND", `Unknown database tool: ${toolName}`);
  }
  const tier = getRoleTier(ctx.role);
  if (tier === "restricted" || !tool.allowedTiers.includes(tier)) {
    throw new ApiError(403, "AI_FORBIDDEN", "You do not have permission to access this information.");
  }
  return tool.execute(args, ctx);
}
