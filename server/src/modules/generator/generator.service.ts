import { DayOfWeek, ScheduleStatus } from "@prisma/client";
import { z } from "zod";

import { getPrisma } from "../../config/prisma.js";
import { MAX_SECTIONS_PER_TEACHER } from "../teacher-assignments/teacher-assignments.service.js";
import { ApiError } from "../../utils/api-error.js";

const requirementSchema = z.object({
  classId: z.string().min(1),
  subjectId: z.string().min(1),
  teacherId: z.string().min(1),
  roomId: z.string().optional().nullable(),
  weeklyPeriods: z.number().int().min(1).max(30),
  minPeriods: z.number().int().min(0).max(30).optional(),
  maxPeriods: z.number().int().min(1).max(30).optional(),
  maxPerDay: z.number().int().min(1).max(10).optional(),
  requiresDouble: z.boolean().optional(),
  requiresTriple: z.boolean().optional(),
  preferMorning: z.boolean().optional(),
  allowedDays: z.array(z.string()).optional().nullable(),
  maxConcurrentClasses: z.number().int().min(1).max(99).optional(),
});

const roomCapacitySchema = z.object({
  id: z.string().min(1),
  maxConcurrentClasses: z.number().int().min(1).max(99).default(1),
});

const timeSlotSchema = z.object({
  id: z.string().min(1),
  dayOfWeek: z.string().min(1),
  periodNumber: z.number().int().min(0),
});

export const generateTimetableSchema = z.object({
  schoolId: z.string().optional().nullable(),
  timeSlots: z.array(timeSlotSchema).min(1),
  requirements: z.array(requirementSchema).min(1),
  rooms: z.array(roomCapacitySchema).optional(),
  maxTimeSeconds: z.number().int().min(1).max(120).default(15),
  teacherUnavailable: z
    .array(
      z.object({
        teacherId: z.string().min(1),
        dayOfWeek: z.string().min(1),
        periodNumber: z.number().int().min(0),
      }),
    )
    .optional(),
  teacherMaxConsecutive: z
    .array(
      z.object({
        teacherId: z.string().min(1),
        maxConsecutive: z.number().int().min(1),
      }),
    )
    .optional(),
});

export const repairTimetableSchema = generateTimetableSchema.extend({
  lockedAssignments: z
    .array(
      z.object({
        classId: z.string().min(1),
        subjectId: z.string().min(1),
        teacherId: z.string().min(1),
        roomId: z.string().optional().nullable(),
        timeSlotId: z.string().min(1),
        dayOfWeek: z.string().min(1),
      }),
    )
    .default([]),
  affected: z
    .array(
      z.object({
        classId: z.string().optional(),
        teacherId: z.string().optional(),
        roomId: z.string().optional(),
      }),
    )
    .optional(),
});

export type RepairTimetableInput = z.infer<typeof repairTimetableSchema>;

export const autoGenerateSchema = z.object({
  classIds: z.array(z.string().uuid()).optional(),
  days: z
    .array(z.nativeEnum(DayOfWeek))
    .min(1)
    .default([
      DayOfWeek.Monday,
      DayOfWeek.Tuesday,
      DayOfWeek.Wednesday,
      DayOfWeek.Thursday,
      DayOfWeek.Friday,
      DayOfWeek.Saturday,
    ]),
  preserveLocked: z.boolean().default(true),
  replaceExisting: z.boolean().default(true),
  /** Pin the first teaching period of every weekday to the class teacher. */
  firstPeriodClassTeacher: z.boolean().default(false),
  /** Honour each class's configured weekly games day/period as a shared games slot. */
  gamesPeriods: z.boolean().default(false),
  /** Schedule elective-basket subjects simultaneously in the same slot per class. */
  electiveBaskets: z.boolean().default(false),
});

export type GenerateTimetableInput = z.infer<typeof generateTimetableSchema>;

/* ───────────────────────────── Room resolution helpers ───────────────────────────── */

type RoomLike = {
  id: string;
  roomNumber: string;
  roomType: string;
  maxConcurrentClasses?: number;
};
type ClassLike = { id: string; name: string; section?: string | null };
type SubjectLike = {
  name: string;
  shortCode?: string | null;
  category?: string | null;
};

const roomCapacityOf = (room: RoomLike): number =>
  Math.max(1, room.maxConcurrentClasses ?? 1);

const occupancyKey = (day: string, slotId: string, roomId: string): string =>
  `${day}|${slotId}|${roomId}`;

const isRoomFree = (
  room: RoomLike | null | undefined,
  busyRoom: Map<string, number>,
  day: string,
  slotId: string,
): boolean => {
  if (!room) return false;
  const used = busyRoom.get(occupancyKey(day, slotId, room.id)) ?? 0;
  return used < roomCapacityOf(room);
};

const occupyRoom = (
  room: RoomLike,
  busyRoom: Map<string, number>,
  day: string,
  slotId: string,
): void => {
  const key = occupancyKey(day, slotId, room.id);
  busyRoom.set(key, (busyRoom.get(key) ?? 0) + 1);
};

/**
 * Dedicated shared facility (Library, Sports ground) or matching lab for a subject.
 * Returns `null` for ordinary academic subjects — their room is the per-class home
 * room, which is resolved by the caller and must NOT be pooled as a shared facility
 * (doing so would aggregate every class's demand onto that one room).
 */
export function resolveFacilityRoom(
  subject: SubjectLike,
  rooms: RoomLike[],
): RoomLike | null {
  const haystack = `${subject.name} ${subject.shortCode ?? ""} ${subject.category ?? ""}`.toLowerCase();
  if (/lib/.test(haystack)) {
    return (
      rooms.find(
        (room) => /lib/i.test(room.roomType) || /lib/i.test(room.roomNumber),
      ) ?? null
    );
  }
  if (subject.category === "Sports" || /sport|games|\bpe\b|physical/.test(haystack)) {
    return (
      rooms.find((room) => /sport|ground|play|games/i.test(`${room.roomType} ${room.roomNumber}`)) ??
      null
    );
  }
  if (subject.category === "Lab" || /lab/.test(haystack)) {
    return resolveLabRoom(subject, rooms);
  }
  return null;
}

const roomKey = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, "");
const isLabRoom = (room: RoomLike) => /lab/i.test(room.roomType);

/** Subject categories whose lectures are always delivered as consecutive double blocks. */
const DOUBLE_BLOCK_CATEGORIES = new Set(["Sports", "Lab"]);

const isDoubleBlockCategory = (category: string | null | undefined): boolean =>
  typeof category === "string" && DOUBLE_BLOCK_CATEGORIES.has(category);

/** Round a weekly period count up to the nearest even number ≥ 2 (double-block requirement). */
const toEvenDoublePeriods = (periods: number): number =>
  Math.max(2, Math.ceil(periods / 2) * 2);

/**
 * Ordered teaching-slot ids (by period number) together with the pairs that are
 * truly adjacent in the daily timeline (period numbers differing by exactly one).
 */
function adjacentSlotPairs(
  slots: Array<{ id: string; periodNumber: number }>,
): { ordered: string[]; pairs: Array<[string, string]> } {
  const ordered = [...slots].sort((a, b) => a.periodNumber - b.periodNumber);
  const pairs: Array<[string, string]> = [];
  for (let i = 0; i + 1 < ordered.length; i += 1) {
    const current = ordered[i]!;
    const next = ordered[i + 1]!;
    if (next.periodNumber - current.periodNumber === 1) {
      pairs.push([current.id, next.id]);
    }
  }
  return { ordered: ordered.map((slot) => slot.id), pairs };
}

const LAB_KEYWORDS: Array<{ match: RegExp; tokens: string[] }> = [
  { match: /phys|phy\b/i, tokens: ["phy", "physics"] },
  { match: /chem/i, tokens: ["chm", "chem"] },
  { match: /bio/i, tokens: ["bio"] },
  { match: /comput|\bcs\b|\bit\b|coding|informatic/i, tokens: ["cs", "comp", "comput"] },
  { match: /sci/i, tokens: ["sci"] },
];

/**
 * Assign every class a stable "home" room. Prefers a room whose number matches the
 * class name/section (e.g. Class 7A -> "7-A"), otherwise distributes the classroom pool.
 */
export function assignHomeRooms(
  classes: ClassLike[],
  rooms: RoomLike[],
): Map<string, RoomLike> {
  const classroomPool = rooms.filter((room) => /class/i.test(room.roomType));
  const pool = classroomPool.length > 0 ? classroomPool : rooms;
  const map = new Map<string, RoomLike>();
  const used = new Set<string>();

  for (const cls of classes) {
    const combined = roomKey(`${cls.name}${cls.section ?? ""}`);
    const nameToken = roomKey(cls.name);
    const match =
      pool.find((room) => !used.has(room.id) && roomKey(room.roomNumber) === combined) ??
      (nameToken.length >= 3
        ? pool.find((room) => !used.has(room.id) && roomKey(room.roomNumber).includes(nameToken))
        : undefined);
    if (match) {
      map.set(cls.id, match);
      used.add(match.id);
    }
  }

  const remaining = pool.filter((room) => !used.has(room.id));
  if (remaining.length > 0) {
    let cursor = 0;
    for (const cls of classes) {
      if (map.has(cls.id)) continue;
      map.set(cls.id, remaining[cursor % remaining.length]!);
      cursor += 1;
    }
  }

  return map;
}

/** Pick the most appropriate laboratory room for a subject (Physics -> PHY lab, etc.). */
export function resolveLabRoom(
  subject: SubjectLike,
  rooms: RoomLike[],
): RoomLike | null {
  const labs = rooms.filter(isLabRoom);
  if (labs.length === 0) return null;
  const haystack = `${subject.name} ${subject.shortCode ?? ""}`;
  const entry = LAB_KEYWORDS.find((k) => k.match.test(haystack));
  if (entry) {
    const match = labs.find((room) => {
      const key = roomKey(room.roomNumber);
      return entry.tokens.some((token) => key.includes(token));
    });
    if (match) return match;
  }
  return labs[0] ?? null;
}

/** Choose a free room for a lecture: lab rooms for lab subjects, home room otherwise. */
function pickRoom(options: {
  requiresLab: boolean;
  homeRoom?: RoomLike | null;
  labRoom?: RoomLike | null;
  facilityRoom?: RoomLike | null;
  preferredRoom?: RoomLike | null;
  rooms: RoomLike[];
  busyRoom: Map<string, number>;
  day: string;
  slotId: string;
}): RoomLike | null {
  const {
    requiresLab,
    homeRoom,
    labRoom,
    facilityRoom,
    preferredRoom,
    rooms,
    busyRoom,
    day,
    slotId,
  } = options;

  // Dedicated shared facilities (Library, Sports ground) must use their facility
  // rooms — never a class home room — and honour the room's concurrent-class cap.
  if (facilityRoom && !requiresLab) {
    const sameTypeRooms = rooms.filter(
      (room) => room.roomType === facilityRoom.roomType && room.id !== facilityRoom.id,
    );
    for (const candidate of [preferredRoom, facilityRoom, ...sameTypeRooms]) {
      if (candidate && isRoomFree(candidate, busyRoom, day, slotId)) {
        occupyRoom(candidate, busyRoom, day, slotId);
        return candidate;
      }
    }
    return null;
  }

  const candidates = requiresLab
    ? [preferredRoom, labRoom, facilityRoom, ...rooms.filter(isLabRoom), homeRoom]
    : [preferredRoom, homeRoom, ...rooms];

  for (const candidate of candidates) {
    if (candidate && isRoomFree(candidate, busyRoom, day, slotId)) {
      occupyRoom(candidate, busyRoom, day, slotId);
      return candidate;
    }
  }
  return null;
}

/* ───────────────────────────── OR-Tools client ───────────────────────────── */

type SolverAssignment = {
  class_id: string;
  subject_id: string;
  teacher_id: string;
  room_id?: string | null;
  time_slot_id: string;
  day_of_week: string;
};

type SolverResult = {
  status: string;
  assignments: SolverAssignment[];
  diagnostics?: string[];
};

const solverBaseUrl = () => process.env.SOLVER_SERVICE_URL ?? "http://127.0.0.1:8001";

async function orToolsReachable(timeoutMs = 1200): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${solverBaseUrl()}/health`, { signal: controller.signal });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

async function callOrToolsSolver(
  payload: Record<string, unknown>,
  timeoutMs: number,
): Promise<SolverResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${solverBaseUrl()}/solve`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new ApiError(502, "SOLVER_UNAVAILABLE", `OR-Tools solver returned HTTP ${res.status}.`);
    }
    return (await res.json()) as SolverResult;
  } finally {
    clearTimeout(timer);
  }
}


export const generatorService = {
  solve: async (input: GenerateTimetableInput) => {
    const solverUrl = process.env.SOLVER_SERVICE_URL ?? "http://127.0.0.1:8001";

    const response = await fetch(`${solverUrl}/solve`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        school_id: input.schoolId ?? null,
        max_time_seconds: input.maxTimeSeconds,
        time_slots: input.timeSlots.map((s) => ({
          id: s.id,
          day_of_week: s.dayOfWeek,
          period_number: s.periodNumber,
        })),
        rooms: (input.rooms ?? []).map((room) => ({
          id: room.id,
          max_concurrent_classes: room.maxConcurrentClasses,
        })),
        requirements: input.requirements.map((r) => ({
          class_id: r.classId,
          subject_id: r.subjectId,
          teacher_id: r.teacherId,
          room_id: r.roomId ?? null,
          weekly_periods: r.weeklyPeriods,
          max_concurrent_classes: r.maxConcurrentClasses ?? 99,
          ...(r.minPeriods !== undefined ? { min_periods: r.minPeriods } : {}),
          ...(r.maxPeriods !== undefined ? { max_periods: r.maxPeriods } : {}),
          ...(r.maxPerDay !== undefined ? { max_per_day: r.maxPerDay } : {}),
          ...(r.requiresDouble !== undefined ? { requires_double: r.requiresDouble } : {}),
          ...(r.requiresTriple !== undefined ? { requires_triple: r.requiresTriple } : {}),
          ...(r.preferMorning !== undefined ? { prefer_morning: r.preferMorning } : {}),
          ...(r.allowedDays && r.allowedDays.length > 0 ? { allowed_days: r.allowedDays } : {}),
        })),
        teacher_unavailable: (input.teacherUnavailable ?? []).map((u) => ({
          teacher_id: u.teacherId,
          day_of_week: u.dayOfWeek,
          period_number: u.periodNumber,
        })),
        teacher_max_consecutive: (input.teacherMaxConsecutive ?? []).map((c) => ({
          teacher_id: c.teacherId,
          max_consecutive: c.maxConsecutive,
        })),
      }),
    });

    if (!response.ok) {
      throw new ApiError(
        502,
        "SOLVER_UNAVAILABLE",
        `OR-Tools solver returned HTTP ${response.status}.`,
      );
    }

    return response.json();
  },

  repair: async (input: RepairTimetableInput) => {
    const solverUrl = process.env.SOLVER_SERVICE_URL ?? "http://127.0.0.1:8001";
    const response = await fetch(`${solverUrl}/repair`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        school_id: input.schoolId ?? null,
        max_time_seconds: input.maxTimeSeconds,
        time_slots: input.timeSlots.map((s) => ({
          id: s.id,
          day_of_week: s.dayOfWeek,
          period_number: s.periodNumber,
        })),
        rooms: (input.rooms ?? []).map((room) => ({
          id: room.id,
          max_concurrent_classes: room.maxConcurrentClasses,
        })),
        requirements: input.requirements.map((r) => ({
          class_id: r.classId,
          subject_id: r.subjectId,
          teacher_id: r.teacherId,
          room_id: r.roomId ?? null,
          weekly_periods: r.weeklyPeriods,
          max_concurrent_classes: r.maxConcurrentClasses ?? 99,
          ...(r.minPeriods !== undefined ? { min_periods: r.minPeriods } : {}),
          ...(r.maxPeriods !== undefined ? { max_periods: r.maxPeriods } : {}),
          ...(r.maxPerDay !== undefined ? { max_per_day: r.maxPerDay } : {}),
          ...(r.requiresDouble !== undefined ? { requires_double: r.requiresDouble } : {}),
          ...(r.requiresTriple !== undefined ? { requires_triple: r.requiresTriple } : {}),
          ...(r.preferMorning !== undefined ? { prefer_morning: r.preferMorning } : {}),
        })),
        locked_assignments: input.lockedAssignments.map((a) => ({
          class_id: a.classId,
          subject_id: a.subjectId,
          teacher_id: a.teacherId,
          room_id: a.roomId ?? null,
          time_slot_id: a.timeSlotId,
          day_of_week: a.dayOfWeek,
        })),
        affected: input.affected
          ? input.affected.map((a) => ({
              teacher_id: a.teacherId ?? null,
              class_id: a.classId ?? null,
            }))
          : null,
      }),
    });

    if (!response.ok) {
      throw new ApiError(502, "SOLVER_UNAVAILABLE", `OR-Tools repair returned HTTP ${response.status}.`);
    }

    return response.json();
  },

  /** Check actual MySQL readiness for automatic timetable generation. */
  checkReadiness: async (schoolId: string) => {
    const prisma = await getPrisma();
    const [classes, allocations, assignments, slots, rooms, teachers] = await Promise.all([
      prisma.class.findMany({ where: { schoolId }, select: { id: true, name: true } }),
      prisma.subjectAllocation.findMany({
        where: { schoolId },
        include: { subject: { select: { name: true } }, class: { select: { name: true } } },
      }),
      prisma.teacherAssignment.findMany({ where: { schoolId } }),
      prisma.timeSlot.findMany({ where: { schoolId, isBreak: false } }),
      prisma.room.findMany({ where: { schoolId } }),
      prisma.teacher.findMany({ where: { schoolId } }),
    ]);

    const issues: string[] = [];
    if (classes.length === 0) issues.push("No classes/sections configured.");
    if (slots.length === 0) issues.push("No teaching time slots configured.");
    if (teachers.length === 0) issues.push("No teachers configured.");
    if (rooms.length === 0) issues.push("No rooms configured.");

    const allocByClass = new Set(allocations.map((a) => a.classId));
    for (const c of classes) {
      if (!allocByClass.has(c.id)) {
        issues.push(`${c.name}: no subjects allocated in Subject Allocation.`);
      }
    }

    const assignedSet = new Set(
      assignments.map((a) => `${a.classId ?? "*"}:${a.subjectId}`),
    );
    const missingTeachers: string[] = [];
    for (const a of allocations) {
      if (!assignedSet.has(`${a.classId}:${a.subjectId}`) && !assignedSet.has(`*:${a.subjectId}`)) {
        missingTeachers.push(`${a.class.name} — ${a.subject.name} has no assigned teacher.`);
      }
    }

    return {
      ready: issues.length === 0 && missingTeachers.length === 0,
      counts: {
        classes: classes.length,
        subjectsAllocated: allocations.length,
        teacherAssignments: assignments.length,
        teachingSlots: slots.length,
        rooms: rooms.length,
        teachers: teachers.length,
      },
      issues,
      missingTeachers: missingTeachers.slice(0, 20),
    };
  },

  /**
   * Automatically generate & persist a conflict-free timetable from actual MySQL
   * SubjectAllocation, TeacherAssignment, TimeSlot, Room, and TeacherAvailability records.
   * Attempts Python OR-Tools CP-SAT first if running, otherwise uses a deterministic
   * built-in constraint scheduler honouring weekly quotas (honestly reporting which engine ran).
   */
  autoGenerate: async (
    schoolId: string,
    opts: z.infer<typeof autoGenerateSchema>,
  ) => {
    const prisma = await getPrisma();
    const classWhere = {
      schoolId,
      ...(opts.classIds && opts.classIds.length > 0 ? { id: { in: opts.classIds } } : {}),
    };

    const [classes, allocations, assignments, slots, rooms, unavailabilities, existingLocked, electiveBaskets, allTeachers, schoolSubjects] =
      await Promise.all([
        prisma.class.findMany({ where: classWhere, orderBy: { name: "asc" } }),
        prisma.subjectAllocation.findMany({
          where: { schoolId, ...(opts.classIds?.length ? { classId: { in: opts.classIds } } : {}) },
          include: { subject: true, class: true },
        }),
        prisma.teacherAssignment.findMany({ where: { schoolId } }),
        prisma.timeSlot.findMany({
          where: { schoolId, isBreak: false },
          orderBy: { periodNumber: "asc" },
        }),
        prisma.room.findMany({ where: { schoolId }, orderBy: { roomNumber: "asc" } }),
        prisma.teacherAvailability.findMany({ where: { schoolId, available: false } }),
        opts.preserveLocked
          ? prisma.schedule.findMany({ where: { schoolId, isLocked: true } })
          : Promise.resolve([]),
        opts.electiveBaskets
          ? prisma.electiveBasket.findMany({ where: { schoolId } })
          : Promise.resolve([]),
        prisma.teacher.findMany({ where: { schoolId }, select: { id: true, fullName: true } }),
        prisma.subject.findMany({
          where: { schoolId },
          select: { id: true, name: true, shortCode: true, category: true, maxConcurrentClasses: true },
        }),
      ]);

    if (classes.length === 0 || slots.length === 0 || allocations.length === 0) {
      throw new ApiError(
        400,
        "NOT_READY",
        "Configure classes, teaching time slots, and subject–class allocations before generating.",
      );
    }

    /* ── Resolve which teacher teaches which subject for each class ── */
    const assignMap = new Map<string, string>();
    for (const a of assignments) {
      if (a.classId) {
        assignMap.set(`${a.classId}:${a.subjectId}`, a.teacherId);
      } else if (!assignMap.has(`*:${a.subjectId}`)) {
        assignMap.set(`*:${a.subjectId}`, a.teacherId);
      }
    }
    const resolveTeacher = (classId: string, subjectId: string): string | null =>
      assignMap.get(`${classId}:${subjectId}`) ?? assignMap.get(`*:${subjectId}`) ?? null;

    /* Every teacher qualified for a subject — games periods may share a slot
     * across classes, so the pin picks an unbooked qualified teacher. */
    const teachersBySubjectId = new Map<string, string[]>();
    for (const a of assignments) {
      const list = teachersBySubjectId.get(a.subjectId) ?? [];
      if (!list.includes(a.teacherId)) list.push(a.teacherId);
      teachersBySubjectId.set(a.subjectId, list);
    }

    /* ── Default (home) rooms per class + lab room per lab subject ── */
    const homeRooms = assignHomeRooms(classes, rooms);

    type Req = {
      classId: string;
      subjectId: string;
      teacherId: string;
      weeklyPeriods: number;
      maxPerDay: number;
      requiresLab: boolean;
      requiresDouble: boolean;
      requiresTriple: boolean;
      preferMorning: boolean;
      allowedDays: string[];
      className: string;
      subjectName: string;
      subjectCode: string | null;
      subjectCategory: string;
      maxConcurrentClasses: number;
      roomId: string | null;
      /** For a lab lecture, the subject id of its theory counterpart (same class). */
      pairedSubjectId: string | null;
    };
    const reqKey = (classId: string, subjectId: string) => `${classId}:${subjectId}`;
    let requirements: Req[] = [];
    const diagnostics: string[] = [];

    for (const alloc of allocations) {
      const teacherId = resolveTeacher(alloc.classId, alloc.subjectId);
      if (!teacherId) {
        diagnostics.push(
          `${alloc.class.name} — ${alloc.subject.name}: no teacher assigned, skipped.`,
        );
        continue;
      }
      const exact = alloc.isExactQuota && alloc.exactQuota ? alloc.exactQuota : null;
      // Sports/Lab subjects are always consecutive double blocks, so the weekly
      // period count must be an even number of at least 2.
      const forcedDouble = alloc.requiresDouble || isDoubleBlockCategory(alloc.subject.category);
      const basePeriods = exact ?? alloc.weeklyTargetPeriods;
      const weeklyPeriods = forcedDouble ? toEvenDoublePeriods(basePeriods) : basePeriods;
      const rawAllowedDays = Array.isArray(alloc.allowedDays)
        ? (alloc.allowedDays as unknown[]).filter((d): d is string => typeof d === "string")
        : [];
      const isSportsSubject =
        alloc.subject.category === "Sports" ||
        /\b(sport|games|pe)\b/i.test(`${alloc.subject.name} ${alloc.subject.shortCode ?? ""}`);
      const wedSat = (["Wednesday", "Saturday"] as DayOfWeek[]).filter((d) => opts.days.includes(d));
      const allowedDays =
        rawAllowedDays.length > 0
          ? rawAllowedDays
          : isSportsSubject && wedSat.length > 0
            ? wedSat
            : [];
      const isShared =
        alloc.subject.category !== "Academic" ||
        /lib|sport|games|\bpe\b/i.test(`${alloc.subject.name} ${alloc.subject.shortCode}`);
      const subjectCap = isShared
        ? Math.max(1, alloc.subject.maxConcurrentClasses)
        : 99;
      requirements.push({
        classId: alloc.classId,
        subjectId: alloc.subjectId,
        teacherId,
        weeklyPeriods,
        maxPerDay: alloc.maxPerDay,
        requiresLab: alloc.requiresLab,
        requiresDouble: forcedDouble,
        requiresTriple: alloc.requiresTriple && !forcedDouble,
        preferMorning: alloc.preferMorning,
        allowedDays,
        className: alloc.class.name,
        subjectName: alloc.subject.name,
        subjectCode: alloc.subject.shortCode ?? null,
        subjectCategory: alloc.subject.category,
        maxConcurrentClasses: subjectCap,
        roomId: null,
        pairedSubjectId: null,
      });
    }

    /* ── Link each lab subject to its theory counterpart in the same class ── */
    const labScoreOf = (r: Req): number =>
      (/lab/i.test(r.subjectName) ? 2 : 0) +
      (/l$/i.test(r.subjectCode ?? "") ? 1 : 0) +
      (r.subjectCategory === "Lab" ? 1 : 0) +
      (r.requiresLab ? 1 : 0);
    const familyOf = (r: Req): string | null => {
      if (r.subjectCategory === "Sports") return null;
      const code = (r.subjectCode ?? "").toUpperCase();
      const name = r.subjectName;
      // Match on the stable subject code prefix first; fall back to the name.
      // Anchored patterns avoid false positives such as "Geography" matching /phy\b/.
      if (/^PHY/.test(code) || /physic/i.test(name)) return "physics";
      if (/^CHM/.test(code) || /chem/i.test(name)) return "chemistry";
      if (/^BIO/.test(code) || /biolog/i.test(name)) return "biology";
      if (/^CS/.test(code) || /comput|informatic/i.test(name)) return "cs";
      return null;
    };
    const reqsByClassFamily = new Map<string, Req[]>();
    for (const r of requirements) {
      const family = familyOf(r);
      if (!family) continue;
      const key = `${r.classId}:${family}`;
      const list = reqsByClassFamily.get(key) ?? [];
      list.push(r);
      reqsByClassFamily.set(key, list);
    }
    for (const list of reqsByClassFamily.values()) {
      if (list.length < 2) continue;
      const ranked = [...list].sort((a, b) => labScoreOf(b) - labScoreOf(a));
      const lab = ranked[0]!;
      const theory = ranked[ranked.length - 1]!;
      if (lab === theory || labScoreOf(lab) <= labScoreOf(theory)) continue;
      lab.pairedSubjectId = theory.subjectId;
    }

    /* ── Elective baskets: a (class, subject) pair covered by a basket leaves the
     * engine and is placed by the post-pass so every basket subject shares the
     * same slot across all sections of that basket (e.g. Class 11 A/B/C/D all
     * have PE/CS/PSY simultaneously in 3 distinct rooms with 3 teachers). ── */
    const basketReqs = new Map<string, Req>();
    const basketGroups: Array<{ name: string; classIds: string[]; subjectIds: string[] }> = [];
    if (opts.electiveBaskets && electiveBaskets.length > 0) {
      const reqsByClassId = new Map<string, Req[]>();
      for (const r of requirements) {
        const list = reqsByClassId.get(r.classId) ?? [];
        list.push(r);
        reqsByClassId.set(r.classId, list);
      }
      for (const basket of electiveBaskets) {
        const subjectIds = [
          ...new Set(
            (basket.subjectIds as unknown[]).filter((s): s is string => typeof s === "string"),
          ),
        ];
        if (subjectIds.length === 0) continue;
        const basketClassIds = Array.isArray(basket.classIds)
          ? new Set(
              (basket.classIds as unknown[]).filter((c): c is string => typeof c === "string"),
            )
          : null;
        const matchedClassIds: string[] = [];
        for (const cls of classes) {
          if (basketClassIds) {
            if (!basketClassIds.has(cls.id)) continue;
          } else if (basket.classId && basket.classId !== cls.id) continue;
          const classReqs = reqsByClassId.get(cls.id) ?? [];
          const classSubjectIds = new Set(classReqs.map((r) => r.subjectId));
          if (!subjectIds.every((sid) => classSubjectIds.has(sid))) continue;
          matchedClassIds.push(cls.id);
          for (const r of classReqs) {
            if (subjectIds.includes(r.subjectId)) {
              basketReqs.set(reqKey(r.classId, r.subjectId), r);
            }
          }
        }
        if (matchedClassIds.length > 0) {
          basketGroups.push({ name: basket.name, classIds: matchedClassIds, subjectIds });
        }
      }
      if (basketReqs.size > 0) {
        requirements = requirements.filter(
          (r) => !basketReqs.has(reqKey(r.classId, r.subjectId)),
        );
      }
    }
    const allReqs = [...requirements, ...basketReqs.values()];

    if (allReqs.length === 0) {
      throw new ApiError(
        400,
        "NOT_READY",
        "No allocated subject has an assigned teacher. Add Teacher Assignments (per class or per subject) first.",
      );
    }

    const reqByKey = new Map(allReqs.map((r) => [reqKey(r.classId, r.subjectId), r]));

    /* ── Workload guard: warn when a teacher is assigned beyond the section cap ── */
    {
      const teacherSections = new Map<string, Set<string>>();
      for (const r of allReqs) {
        const set = teacherSections.get(r.teacherId) ?? new Set<string>();
        set.add(r.classId);
        teacherSections.set(r.teacherId, set);
      }
      for (const [teacherId, sections] of teacherSections) {
        if (sections.size > MAX_SECTIONS_PER_TEACHER) {
          diagnostics.push(
            `Teacher ${teacherId} is assigned to ${sections.size} class sections (max ${MAX_SECTIONS_PER_TEACHER}).`,
          );
        }
      }
    }

    const labRoomBySubject = new Map<string, RoomLike>();
    const facilityRoomBySubject = new Map<string, RoomLike>();
    for (const r of allReqs) {
      const facility = resolveFacilityRoom(
        { name: r.subjectName, category: r.subjectCategory },
        rooms,
      );
      if (facility) facilityRoomBySubject.set(r.subjectId, facility);
      if (r.requiresLab && !labRoomBySubject.has(r.subjectId)) {
        const lab = resolveLabRoom({ name: r.subjectName }, rooms);
        if (lab) labRoomBySubject.set(r.subjectId, lab);
      }
      const pinned =
        facility ?? labRoomBySubject.get(r.subjectId) ?? homeRooms.get(r.classId) ?? null;
      r.roomId = pinned?.id ?? null;
    }

    /* ── Pre-generation validation: reject provably infeasible hard constraints ── */
    const requestedDays = new Set<string>(opts.days);
    /**
     * Even-spread daily ceiling for single-period subjects: at most one period per
     * day when the weekly quota fits inside the working days, otherwise the quota is
     * split evenly (ceil of weekly/days). An explicit SubjectAllocation.maxPerDay can
     * only tighten the ceiling, never loosen it.
     */
    const dailySpreadCap = (r: Req): number => {
      if (r.requiresDouble || r.requiresTriple) return r.maxPerDay;
      const days = Math.max(
        1,
        r.allowedDays.length > 0
          ? r.allowedDays.filter((d) => requestedDays.has(d)).length
          : opts.days.length,
      );
      const spread = r.weeklyPeriods <= days ? 1 : Math.ceil(r.weeklyPeriods / days);
      return Math.min(spread, r.maxPerDay);
    };
    const preViolations: string[] = [];
    for (const r of requirements) {
      if (r.allowedDays.length > 0) {
        const usableDays = r.allowedDays.filter((d) => requestedDays.has(d));
        if (usableDays.length === 0) {
          preViolations.push(
            `${r.className} — ${r.subjectName}: allowed day(s) [${r.allowedDays.join(", ")}] fall outside the requested generation days.`,
          );
          continue;
        }
        const capacity = usableDays.length * slots.length;
        if (r.weeklyPeriods > capacity) {
          preViolations.push(
            `${r.className} — ${r.subjectName}: needs ${r.weeklyPeriods} periods but only ${capacity} are available on [${usableDays.join(", ")}].`,
          );
        }
      }
      if (r.requiresDouble) {
        if (r.weeklyPeriods % 2 !== 0) {
          preViolations.push(
            `${r.className} — ${r.subjectName}: sports/lab lectures must occupy an even number of periods.`,
          );
        }
        if (r.maxPerDay < 2) {
          preViolations.push(
            `${r.className} — ${r.subjectName}: maxPerDay must allow 2 periods so the double block fits on one day.`,
          );
        }
      }
    }
    const roomById = new Map(rooms.map((room) => [room.id, room]));
    const weeklySlotCapacity = opts.days.length * slots.length;

    // Laboratories are interchangeable within the school, so practicals are compared
    // against the combined lab capacity instead of being pinned to a single lab room.
    const labRooms = rooms.filter(isLabRoom);
    const labCapacityTotal =
      labRooms.reduce((sum, room) => sum + roomCapacityOf(room), 0) * weeklySlotCapacity;

    /**
     * Effective per-slot concurrency cap for a requirement. Lab subjects are bounded
     * by the matching laboratory rooms (Physics Lab -> PHY lab, CS -> computer labs)
     * rather than the subject's own maxConcurrentClasses=1 flag, which would
     * serialise every class through a single slot. Non-lab subjects keep their
     * configured shared-resource cap (Academic = 99).
     */
    const labCapForReq = (r: Req): number => {
      if (!r.requiresLab && r.subjectCategory !== "Lab") {
        return Math.max(1, r.maxConcurrentClasses);
      }
      if (labRooms.length === 0) return 99;
      const haystack = `${r.subjectName} ${r.subjectCode ?? ""}`;
      const entry = LAB_KEYWORDS.find((k) => k.match.test(haystack));
      const matching = entry
        ? labRooms.filter((room) => {
            const key = roomKey(room.roomNumber);
            return entry.tokens.some((token) => key.includes(token));
          })
        : [];
      const pool = matching.length > 0 ? matching : labRooms;
      return pool.reduce((sum, room) => sum + roomCapacityOf(room), 0);
    };
    const effectiveSubjectCap = (r: Req): number => labCapForReq(r);
    let labDemandTotal = 0;

    // Dedicated single-room shared facilities (Library, Sports ground).
    const facilityDemand = new Map<string, number>();
    const demandBySharedSubject = new Map<string, { name: string; demand: number; cap: number }>();
    for (const r of requirements) {
      if (r.requiresLab || r.subjectCategory === "Lab") {
        // Laboratory practicals share the interchangeable lab pool; their demand is
        // validated against the aggregated lab capacity below, not per-subject.
        labDemandTotal += r.weeklyPeriods;
      } else {
        const facility = facilityRoomBySubject.get(r.subjectId);
        if (facility && r.subjectCategory !== "Sports") {
          facilityDemand.set(facility.id, (facilityDemand.get(facility.id) ?? 0) + r.weeklyPeriods);
        }
        if (r.maxConcurrentClasses < 99) {
          const current = demandBySharedSubject.get(r.subjectId) ?? {
            name: r.subjectName,
            demand: 0,
            cap: r.maxConcurrentClasses,
          };
          current.demand += r.weeklyPeriods;
          demandBySharedSubject.set(r.subjectId, current);
        }
      }
    }
    if (labRooms.length > 0 && labDemandTotal > labCapacityTotal) {
      preViolations.push(
        `${labDemandTotal} laboratory periods exceed the ${labCapacityTotal} concurrent capacity of the ${labRooms.length} lab room(s).`,
      );
    }
    for (const [roomId, demand] of facilityDemand) {
      const room = roomById.get(roomId);
      const capacity = (room ? roomCapacityOf(room) : 1) * weeklySlotCapacity;
      if (demand > capacity) {
        preViolations.push(
          `Room ${room?.roomNumber ?? roomId}: ${demand} requested periods exceed ${capacity} concurrent capacity.`,
        );
      }
    }
    for (const shared of demandBySharedSubject.values()) {
      if (shared.demand > weeklySlotCapacity * shared.cap) {
        preViolations.push(
          `${shared.name}: ${shared.demand} requested periods exceed ${weeklySlotCapacity * shared.cap} concurrent capacity.`,
        );
      }
    }
    if (preViolations.length > 0) {
      throw new ApiError(
        400,
        "INFEASIBLE_CONSTRAINTS",
        `Hard scheduling constraints cannot be satisfied before generation: ${preViolations.slice(0, 10).join(" ")}`,
      );
    }

    /* ── Busy sets seeded from preserved locked lectures ── */
    const busyTeacher = new Set<string>();
    const busyClass = new Set<string>();
    const busyRoom = new Map<string, number>();
    const lockedByReq = new Map<string, number>();
    for (const l of existingLocked) {
      busyTeacher.add(`${l.dayOfWeek}:${l.timeSlotId}:${l.teacherId}`);
      busyClass.add(`${l.dayOfWeek}:${l.timeSlotId}:${l.classId}`);
      if (l.roomId) {
        const key = occupancyKey(l.dayOfWeek, l.timeSlotId, l.roomId);
        busyRoom.set(key, (busyRoom.get(key) ?? 0) + 1);
      }
      const key = reqKey(l.classId, l.subjectId);
      lockedByReq.set(key, (lockedByReq.get(key) ?? 0) + 1);
    }

    const unavailSet = new Set(
      unavailabilities.map((u) => `${u.teacherId}:${u.dayOfWeek}:${u.timeSlotId ?? "*"}`),
    );
    const isUnavailable = (teacherId: string, day: string, slotId: string) =>
      unavailSet.has(`${teacherId}:${day}:${slotId}`) || unavailSet.has(`${teacherId}:${day}:*`);

    /* ── Cells = cross product of requested days × teaching slots ── */
    const cells: Array<{ day: DayOfWeek; slotId: string }> = [];
    for (const day of opts.days) {
      for (const slot of slots) {
        cells.push({ day, slotId: slot.id });
      }
    }

    /* ── Attempt OR-Tools CP-SAT first ── */
    type Placement = {
      classId: string;
      subjectId: string;
      teacherId: string;
      day: DayOfWeek;
      slotId: string;
      roomId: string | null;
      /** "first-period" | "games" | "fill" | "basket" marks pinned/fallback/elective lectures. */
      kind?: "first-period" | "games" | "fill" | "basket";
    };

    /* ── Pinned placements: first-period class teacher + per-class games period.
     * These are extra lectures placed by the generator itself; busy sets are
     * seeded so neither engine nor the fill pass can collide with them. ── */
    const pins: Placement[] = [];
    const pinNotes: string[] = [];
    const firstSlot = slots.reduce((a, b) => (a.periodNumber <= b.periodNumber ? a : b));
    const reqsByClassId = new Map<string, Req[]>();
    for (const r of allReqs) {
      const list = reqsByClassId.get(r.classId) ?? [];
      list.push(r);
      reqsByClassId.set(r.classId, list);
    }

    if (opts.firstPeriodClassTeacher) {
      for (const cls of classes) {
        const label = `${cls.name}${cls.section ? `-${cls.section}` : ""}`;
        if (!cls.classTeacherId) {
          pinNotes.push(`${label}: no class teacher configured — first-period rule skipped.`);
          continue;
        }
        const classReqs = reqsByClassId.get(cls.id) ?? [];
        // Only subjects actually assigned to the class teacher may be pinned —
        // using any other subject would break the one-teacher-per-subject rule.
        const ctReqs = classReqs.filter((r) => r.teacherId === cls.classTeacherId);
        if (ctReqs.length === 0) {
          pinNotes.push(
            `${label}: class teacher has no subject assignment for this class — first-period rule skipped.`,
          );
          continue;
        }
        const pool = ctReqs;
        let dayIndex = 0;
        for (const day of opts.days) {
          const slotId = firstSlot.id;
          if (busyClass.has(`${day}:${slotId}:${cls.id}`)) {
            pinNotes.push(`${label}: ${day} P${firstSlot.periodNumber} already locked — skipped.`);
            continue;
          }
          if (busyTeacher.has(`${day}:${slotId}:${cls.classTeacherId}`)) {
            pinNotes.push(
              `${label}: class teacher already pinned elsewhere at ${day} P${firstSlot.periodNumber} — skipped.`,
            );
            continue;
          }
          if (isUnavailable(cls.classTeacherId, day, slotId)) {
            pinNotes.push(
              `${label}: class teacher unavailable at ${day} P${firstSlot.periodNumber} — skipped.`,
            );
            continue;
          }
          const req = pool[dayIndex % pool.length]!;
          dayIndex += 1;
          pins.push({
            classId: cls.id,
            subjectId: req.subjectId,
            teacherId: cls.classTeacherId,
            day,
            slotId,
            roomId: null,
            kind: "first-period",
          });
          busyClass.add(`${day}:${slotId}:${cls.id}`);
          busyTeacher.add(`${day}:${slotId}:${cls.classTeacherId}`);
        }
      }
    }

    if (opts.gamesPeriods) {
      const basketSubjectIds = new Set(basketGroups.flatMap((g) => g.subjectIds));
      const schoolSportsReq =
        allReqs.find((r) => r.subjectCategory === "Sports" && !basketSubjectIds.has(r.subjectId)) ??
        allReqs.find((r) => r.subjectCategory === "Sports");
      for (const cls of classes) {
        const label = `${cls.name}${cls.section ? `-${cls.section}` : ""}`;
        if (!cls.gamesDayOfWeek || cls.gamesPeriodNumber == null) continue;
        const day = cls.gamesDayOfWeek;
        if (!opts.days.includes(day)) {
          pinNotes.push(`${label}: games day ${day} is outside the requested generation days — skipped.`);
          continue;
        }
        const periodCount = Math.max(1, cls.gamesPeriodCount ?? 1);
        const gameSlots = slots.filter(
          (s) =>
            s.periodNumber >= cls.gamesPeriodNumber! &&
            s.periodNumber < cls.gamesPeriodNumber! + periodCount,
        );
        if (gameSlots.length !== periodCount) {
          pinNotes.push(
            `${label}: games needs ${periodCount} consecutive slots from period ${cls.gamesPeriodNumber} — only ${gameSlots.length} available, skipped.`,
          );
          continue;
        }
        const ownSports = (reqsByClassId.get(cls.id) ?? []).find(
          (r) => r.subjectCategory === "Sports" && !basketSubjectIds.has(r.subjectId),
        );
        const subjectId = ownSports?.subjectId ?? schoolSportsReq?.subjectId ?? null;
        if (!subjectId) {
          pinNotes.push(`${label}: no Sports subject available for games period — skipped.`);
          continue;
        }
        if (gameSlots.some((s) => busyClass.has(`${day}:${s.id}:${cls.id}`))) {
          pinNotes.push(
            `${label}: games cell ${day} P${cls.gamesPeriodNumber} already occupied — skipped.`,
          );
          continue;
        }
        const preferredTeacher =
          ownSports?.teacherId ??
          resolveTeacher(cls.id, subjectId) ??
          schoolSportsReq?.teacherId ??
          null;
        const candidates = [
          ...(preferredTeacher ? [preferredTeacher] : []),
          ...(teachersBySubjectId.get(subjectId) ?? []),
        ].filter((t, i, arr) => arr.indexOf(t) === i);
        // Games is a shared activity: prefer an unbooked qualified teacher, but
        // reuse one when the school has fewer PE staff than simultaneous classes.
        // The same teacher supervises the whole consecutive block.
        const teacherId =
          candidates.find((t) =>
            gameSlots.every(
              (s) => !busyTeacher.has(`${day}:${s.id}:${t}`) && !isUnavailable(t, day, s.id),
            ),
          ) ??
          candidates.find((t) =>
            gameSlots.every((s) => !isUnavailable(t, day, s.id)),
          ) ??
          null;
        if (!teacherId) {
          pinNotes.push(
            `${label}: no Sports teacher available at ${day} P${cls.gamesPeriodNumber} — games skipped.`,
          );
          continue;
        }
        for (const slot of gameSlots) {
          pins.push({
            classId: cls.id,
            subjectId,
            teacherId,
            day,
            slotId: slot.id,
            roomId: null,
            kind: "games",
          });
          busyClass.add(`${day}:${slot.id}:${cls.id}`);
          busyTeacher.add(`${day}:${slot.id}:${teacherId}`);
        }
      }
    }

    /* ── Elective basket placement: runs BEFORE the engines so basket subjects
     * get first pick of cells. Every class in the basket (e.g. all sections of
     * Class 11) is scheduled at the SAME (day, slotId) simultaneously, with 1
     * teacher & 1 distinct room per elective subject. ── */
    if (basketGroups.length > 0) {
      const basketClassCell = new Set<string>();
      const basketTeacherCell = new Set<string>();
      for (const l of existingLocked) {
        basketClassCell.add(`${l.dayOfWeek}:${l.timeSlotId}:${l.classId}`);
        basketTeacherCell.add(`${l.dayOfWeek}:${l.timeSlotId}:${l.teacherId}`);
      }
      for (const p of pins) {
        basketClassCell.add(`${p.day}:${p.slotId}:${p.classId}`);
        basketTeacherCell.add(`${p.day}:${p.slotId}:${p.teacherId}`);
      }

      for (const group of basketGroups) {
        const anchorClassId = group.classIds[0]!;
        const reqs = group.subjectIds
          .map((sid) => basketReqs.get(reqKey(anchorClassId, sid)))
          .filter((r): r is Req => Boolean(r));
        if (reqs.length !== group.subjectIds.length) continue;

        const teacherIds = reqs.map((r) => r.teacherId);
        if (new Set(teacherIds).size !== teacherIds.length) {
          diagnostics.push(
            `${group.name}: elective subjects share a teacher; cannot run simultaneously.`,
          );
          continue;
        }
        const periodsNeeded = Math.min(
          ...reqs.map(
            (r) =>
              Math.max(
                0,
                r.weeklyPeriods - (lockedByReq.get(reqKey(r.classId, r.subjectId)) ?? 0),
              ),
          ),
        );
        if (periodsNeeded <= 0) continue;

        const picksPerDay = new Map<string, number>();
        let placedSlots = 0;
        for (let k = 0; k < periodsNeeded; k += 1) {
          let bestCell: { day: DayOfWeek; slotId: string } | null = null;
          let bestScore = Number.POSITIVE_INFINITY;
          for (const day of opts.days) {
            for (const slot of slots) {
              if (group.classIds.some((cid) => basketClassCell.has(`${day}:${slot.id}:${cid}`))) {
                continue;
              }
              let usable = true;
              for (const r of reqs) {
                if (basketTeacherCell.has(`${day}:${slot.id}:${r.teacherId}`)) {
                  usable = false;
                  break;
                }
                if (isUnavailable(r.teacherId, day, slot.id)) {
                  usable = false;
                  break;
                }
              }
              if (!usable) continue;
              const score = (picksPerDay.get(day) ?? 0) * 1000 + slot.periodNumber;
              if (score < bestScore) {
                bestScore = score;
                bestCell = { day, slotId: slot.id };
              }
            }
          }
          if (!bestCell) break;
          for (const cid of group.classIds) {
            basketClassCell.add(`${bestCell.day}:${bestCell.slotId}:${cid}`);
            busyClass.add(`${bestCell.day}:${bestCell.slotId}:${cid}`);
            for (const r of reqs) {
              pins.push({
                classId: cid,
                subjectId: r.subjectId,
                teacherId: r.teacherId,
                day: bestCell.day,
                slotId: bestCell.slotId,
                roomId: null,
                kind: "basket",
              });
            }
          }
          for (const r of reqs) {
            basketTeacherCell.add(`${bestCell.day}:${bestCell.slotId}:${r.teacherId}`);
            busyTeacher.add(`${bestCell.day}:${bestCell.slotId}:${r.teacherId}`);
          }
          picksPerDay.set(bestCell.day, (picksPerDay.get(bestCell.day) ?? 0) + 1);
          placedSlots += 1;
        }
        if (placedSlots < periodsNeeded) {
          diagnostics.push(
            `${group.name}: placed ${placedSlots}/${periodsNeeded} simultaneous elective slot(s).`,
          );
        }
      }
    }

    // Pinned lectures (first-period class teacher, games, baskets) satisfy part of a
    // requirement's weekly quota — count them so the engines don't place the
    // same subject again on top. Basket requirements are exempt: they were
    // already placed above and must keep their full recorded quota.
    for (const p of pins) {
      const key = reqKey(p.classId, p.subjectId);
      if (basketReqs.has(key)) continue;
      lockedByReq.set(key, (lockedByReq.get(key) ?? 0) + 1);
    }

    let placements: Placement[] = [];
    let engine = "builtin-constraint-scheduler";
    const engineNotes: string[] = [];

    const effectivePeriods = (r: Req) =>
      Math.max(0, r.weeklyPeriods - (lockedByReq.get(reqKey(r.classId, r.subjectId)) ?? 0));

    if (await orToolsReachable()) {
      try {
        const solverRequirements = requirements
          .filter((r) => effectivePeriods(r) > 0)
          .map((r) => {
            const facilityRoom = facilityRoomBySubject.get(r.subjectId) ?? null;
            return {
              class_id: r.classId,
              subject_id: r.subjectId,
              teacher_id: r.teacherId,
              room_id:
                facilityRoom && !isLabRoom(facilityRoom) ? facilityRoom.id : null,
              weekly_periods: effectivePeriods(r),
              requires_double: r.requiresDouble,
              requires_triple: r.requiresTriple,
              prefer_morning: r.preferMorning,
              max_per_day: r.maxPerDay,
              max_concurrent_classes: effectiveSubjectCap(r),
              ...(r.allowedDays.length > 0 ? { allowed_days: r.allowedDays } : {}),
              ...(r.pairedSubjectId ? { paired_subject_id: r.pairedSubjectId } : {}),
            };
          });
        const solverSlots = cells.map((cell) => ({
          id: `${cell.day}|${cell.slotId}`,
          day_of_week: cell.day,
          period_number: slots.find((s) => s.id === cell.slotId)?.periodNumber ?? 0,
        }));
        const result = await callOrToolsSolver(
          {
            school_id: schoolId,
            max_time_seconds: 20,
            enforce_lab_theory_separation: true,
            time_slots: solverSlots,
            requirements: solverRequirements,
            rooms: rooms.map((room) => ({
              id: room.id,
              max_concurrent_classes: roomCapacityOf(room),
            })),
            teacher_unavailable: unavailabilities
              .filter((u) => u.timeSlotId)
              .map((u) => ({
                teacher_id: u.teacherId,
                day_of_week: u.dayOfWeek,
                period_number:
                  slots.find((s) => s.id === u.timeSlotId)?.periodNumber ?? 0,
              })),
          },
          30_000,
        );

        if (
          (result.status === "OPTIMAL" || result.status === "FEASIBLE") &&
          result.assignments.length > 0
        ) {
          engine = "ortools-cp-sat";
          placements = result.assignments
            .map((a): Placement | null => {
              const [day, slotId] = a.time_slot_id.split("|");
              const req = reqByKey.get(reqKey(a.class_id, a.subject_id));
              if (!req || !day || !slotId) return null;
              return {
                classId: a.class_id,
                subjectId: a.subject_id,
                teacherId: a.teacher_id,
                day: day as DayOfWeek,
                slotId,
                roomId: null,
              };
            })
            .filter((p): p is Placement => p !== null);
          if (result.diagnostics?.length) engineNotes.push(...result.diagnostics);
        } else {
          engineNotes.push(
            `OR-Tools returned ${result.status}; fell back to built-in scheduler.`,
          );
          if (result.diagnostics?.length) engineNotes.push(...result.diagnostics);
        }
      } catch (error) {
        engineNotes.push(
          `OR-Tools unreachable (${(error as Error).message}); used built-in scheduler.`,
        );
      }
    } else {
      engineNotes.push("OR-Tools service not running; used built-in scheduler.");
    }

    /* ── Built-in scheduler fallback (honours quotas, clashes, allowed days, double blocks) ── */
    if (engine !== "ortools-cp-sat") {
      const classBusy = new Map<string, Set<string>>();
      for (const l of existingLocked) {
        const set = classBusy.get(l.classId) ?? new Set<string>();
        set.add(`${l.dayOfWeek}:${l.timeSlotId}`);
        classBusy.set(l.classId, set);
      }
      const teacherBusy = new Set<string>();
      for (const l of existingLocked) {
        teacherBusy.add(`${l.dayOfWeek}:${l.timeSlotId}:${l.teacherId}`);
      }
      const subjectDayCount = new Map<string, number>();
      // Per-slot subject concurrency (shared facilities, lab pools).
      const subjectSlotOccupants = new Map<string, Map<string, Set<string>>>();
      const addSubjectOccupant = (
        subjectId: string,
        day: string,
        slotId: string,
        classId: string,
      ): void => {
        const bySlot = subjectSlotOccupants.get(subjectId) ?? new Map<string, Set<string>>();
        const occupants = bySlot.get(`${day}|${slotId}`) ?? new Set<string>();
        occupants.add(classId);
        bySlot.set(`${day}|${slotId}`, occupants);
        subjectSlotOccupants.set(subjectId, bySlot);
      };
      for (const l of existingLocked) {
        addSubjectOccupant(l.subjectId, l.dayOfWeek, l.timeSlotId, l.classId);
      }
      // Pinned lectures (first-period class teacher, games) occupy their cells.
      for (const p of pins) {
        const set = classBusy.get(p.classId) ?? new Set<string>();
        set.add(`${p.day}:${p.slotId}`);
        classBusy.set(p.classId, set);
        teacherBusy.add(`${p.day}:${p.slotId}:${p.teacherId}`);
        addSubjectOccupant(p.subjectId, p.day, p.slotId, p.classId);
        const dayKey = `${p.classId}:${p.subjectId}:${p.day}`;
        subjectDayCount.set(dayKey, (subjectDayCount.get(dayKey) ?? 0) + 1);
      }
      const { pairs } = adjacentSlotPairs(slots);

      // Even-spread daily ceiling, mirroring the OR-Tools hard cap via dailySpreadCap.
      const canUse = (r: Req, day: DayOfWeek, slotId: string): boolean => {
        const classSet = classBusy.get(r.classId) ?? new Set<string>();
        if (classSet.has(`${day}:${slotId}`)) return false;
        if (isUnavailable(r.teacherId, day, slotId)) return false;
        if (teacherBusy.has(`${day}:${slotId}:${r.teacherId}`)) return false;
        const occupants = subjectSlotOccupants.get(r.subjectId)?.get(`${day}|${slotId}`);
        if ((occupants?.size ?? 0) >= effectiveSubjectCap(r)) return false;
        if (
          (subjectDayCount.get(`${r.classId}:${r.subjectId}:${day}`) ?? 0) >=
          dailySpreadCap(r)
        ) {
          return false;
        }
        return true;
      };
      const commit = (r: Req, day: DayOfWeek, slotId: string): void => {
        const classSet = classBusy.get(r.classId) ?? new Set<string>();
        classSet.add(`${day}:${slotId}`);
        classBusy.set(r.classId, classSet);
        teacherBusy.add(`${day}:${slotId}:${r.teacherId}`);
        addSubjectOccupant(r.subjectId, day, slotId, r.classId);
        const dayKey = `${r.classId}:${r.subjectId}:${day}`;
        subjectDayCount.set(dayKey, (subjectDayCount.get(dayKey) ?? 0) + 1);
        placements.push({
          classId: r.classId,
          subjectId: r.subjectId,
          teacherId: r.teacherId,
          day,
          slotId,
          roomId: null,
        });
      };

      // Place the most constrained requirements first: day-pinned > double > lab > rest.
      const constrainedScore = (r: Req): number =>
        (r.allowedDays.length > 0 ? 4 : 0) + (r.requiresDouble ? 2 : 0) + (r.requiresLab ? 1 : 0);
      const ordered = [...requirements].sort((a, b) => constrainedScore(b) - constrainedScore(a));

      const failed = new Set<string>();
      for (const r of ordered) {
        const remaining = effectivePeriods(r);
        if (remaining <= 0) continue;
        const usableDays = opts.days.filter(
          (day) => r.allowedDays.length === 0 || r.allowedDays.includes(day),
        );

        if (r.requiresDouble) {
          const targetPairs = Math.floor(remaining / 2);
          let placedPairs = 0;
          for (const day of usableDays) {
            if (placedPairs >= targetPairs) break;
            for (const [slotA, slotB] of pairs) {
              if (placedPairs >= targetPairs) break;
              if (!canUse(r, day, slotA) || !canUse(r, day, slotB)) continue;
              const dayKey = `${r.classId}:${r.subjectId}:${day}`;
              if ((subjectDayCount.get(dayKey) ?? 0) + 2 > r.maxPerDay) continue;
              commit(r, day, slotA);
              commit(r, day, slotB);
              placedPairs += 1;
            }
          }
          if (placedPairs < targetPairs) failed.add(reqKey(r.classId, r.subjectId));
        } else {
          let placed = 0;
          const cap = dailySpreadCap(r);
          const exhausted = new Set<DayOfWeek>();
          while (placed < remaining) {
            // Prefer the day with the fewest periods of this subject so lectures
            // spread evenly instead of filling one day at a time.
            let bestDay: DayOfWeek | null = null;
            let bestCount = Number.POSITIVE_INFINITY;
            for (const day of usableDays) {
              if (exhausted.has(day)) continue;
              const count = subjectDayCount.get(`${r.classId}:${r.subjectId}:${day}`) ?? 0;
              if (count >= cap) continue;
              if (count < bestCount) {
                bestCount = count;
                bestDay = day;
              }
            }
            if (!bestDay) break;
            const targetDay = bestDay;
            const slot = slots.find((s) => canUse(r, targetDay, s.id));
            if (!slot) {
              exhausted.add(targetDay);
              continue;
            }
            commit(r, targetDay, slot.id);
            placed += 1;
          }
          if (placed < remaining) failed.add(reqKey(r.classId, r.subjectId));
        }
      }
      for (const key of failed) {
        const req = reqByKey.get(key);
        if (req) {
          diagnostics.push(
            `${req.className} — ${req.subjectName}: could not place every required period (teacher/slot conflicts).`,
          );
        }
      }
    }

    /* ── Drop any placement colliding with a preserved locked lecture, pin, or subject concurrency cap ── */
    const mergedSubjectCount = new Map<string, number>();
    for (const l of existingLocked) {
      const k = `${l.subjectId}|${l.dayOfWeek}|${l.timeSlotId}`;
      mergedSubjectCount.set(k, (mergedSubjectCount.get(k) ?? 0) + 1);
    }
    for (const p of pins) {
      if (p.kind) continue;
      const k = `${p.subjectId}|${p.day}|${p.slotId}`;
      mergedSubjectCount.set(k, (mergedSubjectCount.get(k) ?? 0) + 1);
    }
    placements = placements.filter((p) => {
      if (busyClass.has(`${p.day}:${p.slotId}:${p.classId}`)) return false;
      if (busyTeacher.has(`${p.day}:${p.slotId}:${p.teacherId}`)) return false;
      const req = reqByKey.get(reqKey(p.classId, p.subjectId));
      const cap = req ? effectiveSubjectCap(req) : 99;
      const k = `${p.subjectId}|${p.day}|${p.slotId}`;
      const used = mergedSubjectCount.get(k) ?? 0;
      if (used >= cap) return false;
      mergedSubjectCount.set(k, used + 1);
      return true;
    });

    /* ── Merge pinned lectures (first-period class teacher, games period) ── */
    placements.push(...pins);
    if (pinNotes.length > 0) {
      diagnostics.push(...pinNotes.slice(0, 10));
    }

    /* ── Pre-fill double-block repair: drop any unpaired double-block periods
     * left by pinned/locked collisions BEFORE the fill pass so the fill pass
     * can fill the freed cell with a valid lecture (zero-vacancy). ── */
    {
      const preSlotPeriodById = new Map(slots.map((s) => [s.id, s.periodNumber]));
      const preDropped = new Set<Placement>();
      for (const r of requirements) {
        if (!r.requiresDouble) continue;
        const list = placements.filter(
          (p) => !p.kind && p.classId === r.classId && p.subjectId === r.subjectId,
        );
        const periodsByDay = new Map<string, number[]>();
        const byDayPeriod = new Map<string, Placement>();
        for (const p of list) {
          const period = preSlotPeriodById.get(p.slotId);
          if (period === undefined) continue;
          const arr = periodsByDay.get(p.day) ?? [];
          arr.push(period);
          periodsByDay.set(p.day, arr);
          byDayPeriod.set(`${p.day}|${period}`, p);
        }
        for (const [day, periods] of periodsByDay) {
          const sorted = [...periods].sort((a, b) => a - b);
          const paired = new Set<number>();
          for (let i = 0; i + 1 < sorted.length; i += 1) {
            if (sorted[i + 1]! - sorted[i]! === 1) {
              paired.add(sorted[i]!);
              paired.add(sorted[i + 1]!);
              i += 1;
            }
          }
          for (const period of sorted) {
            if (!paired.has(period)) {
              const orphan = byDayPeriod.get(`${day}|${period}`);
              if (orphan) {
                preDropped.add(orphan);
                diagnostics.push(
                  `${r.className} — ${r.subjectName}: repaired unpaired double-block P${period} on ${day}.`,
                );
              }
            }
          }
        }
      }
      if (preDropped.size > 0) {
        placements = placements.filter((p) => !preDropped.has(p));
      }
    }


    /* ── Fill pass: leave no teaching slot empty ──
     * After quota-driven placement, some cells may still be empty.
     * Fill them round-robin: try every class req's teacher, relaxing maxPerDay.
     * If no teacher is free for any subject, pick the least-loaded teacher to
     * cover it — a lecture is always better than an empty cell. */
    const fillClassCell = new Set<string>();
    const fillTeacherCell = new Set<string>();
    const fillSubjectDay = new Map<string, number>();
    const fillSubjectWeek = new Map<string, number>();
    const fillSubjectSlot = new Map<string, Map<string, Set<string>>>();
    const markFilled = (
      classId: string,
      subjectId: string,
      teacherId: string,
      day: DayOfWeek,
      slotId: string,
    ): void => {
      fillClassCell.add(`${day}:${slotId}:${classId}`);
      fillTeacherCell.add(`${day}:${slotId}:${teacherId}`);
      const bySlot = fillSubjectSlot.get(subjectId) ?? new Map<string, Set<string>>();
      const occupants = bySlot.get(`${day}|${slotId}`) ?? new Set<string>();
      occupants.add(classId);
      bySlot.set(`${day}|${slotId}`, occupants);
      fillSubjectSlot.set(subjectId, bySlot);
      const dayKey = `${classId}:${subjectId}:${day}`;
      fillSubjectDay.set(dayKey, (fillSubjectDay.get(dayKey) ?? 0) + 1);
      const weekKey = `${classId}:${subjectId}`;
      fillSubjectWeek.set(weekKey, (fillSubjectWeek.get(weekKey) ?? 0) + 1);
    };
    const subjectSlotFull = (r: Req, day: DayOfWeek, slotId: string): boolean => {
      const occupants = fillSubjectSlot.get(r.subjectId)?.get(`${day}|${slotId}`);
      return (occupants?.size ?? 0) >= effectiveSubjectCap(r);
    };
    // Shared subjects (Library, Games/PE, …) have a hard weekly quota — the fill
    // pass must not push them past it (e.g. "Library max 1 lecture per week").
    // Academic subjects may still be used to fill leftover cells.
    const fillWeekFull = (r: Req, classId: string): boolean =>
      r.maxConcurrentClasses < 99 &&
      (fillSubjectWeek.get(`${classId}:${r.subjectId}`) ?? 0) >= r.weeklyPeriods;
    const teacherTotalLoad = new Map<string, number>(allTeachers.map((t) => [t.id, 0]));
    const markFilledWithLoad = (
      classId: string,
      subjectId: string,
      teacherId: string,
      day: DayOfWeek,
      slotId: string,
    ): void => {
      markFilled(classId, subjectId, teacherId, day, slotId);
      teacherTotalLoad.set(teacherId, (teacherTotalLoad.get(teacherId) ?? 0) + 1);
    };
    for (const p of placements) markFilledWithLoad(p.classId, p.subjectId, p.teacherId, p.day, p.slotId);
    for (const l of existingLocked) {
      markFilledWithLoad(l.classId, l.subjectId, l.teacherId, l.dayOfWeek as DayOfWeek, l.timeSlotId);
    }

    const reqsByClass = new Map<string, Req[]>();
    for (const r of requirements) {
      const list = reqsByClass.get(r.classId) ?? [];
      list.push(r);
      reqsByClass.set(r.classId, list);
    }

    // Fallback subjects (Activity / Library) for zero-vacancy policy when class quotas are full.
    const fallbackSubject =
      schoolSubjects.find((s) => /^act/i.test(s.shortCode ?? "") || /activity/i.test(s.name)) ??
      schoolSubjects.find((s) => /^lib/i.test(s.shortCode ?? "") || /library/i.test(s.name)) ??
      null;

    let filledCount = 0;
    const emptySlotReasons: string[] = [];
    const classesWithNoTeacher = new Set<string>();
    for (const cls of classes) {
      const classLabel = `${cls.name}${cls.section ? `-${cls.section}` : ""}`;
      // Non-double reqs for this class (double blocks are already placed as pairs)
      const classReqs = (reqsByClass.get(cls.id) ?? []).filter((r) => !r.requiresDouble);
      if (classReqs.length === 0 && !fallbackSubject) {
        classesWithNoTeacher.add(classLabel);
        continue;
      }

      for (const day of opts.days) {
        for (const slot of slots) {
          if (fillClassCell.has(`${day}:${slot.id}:${cls.id}`)) continue;

          // Pass 1: ideal req — teacher free, allowedDays respected, under dailySpreadCap(r),
          // preferring fewest periods on this day, fewest this week, and lowest teacher load.
          let best: Req | null = null;
          let bestWeek = Number.POSITIVE_INFINITY;
          let bestDayCount = Number.POSITIVE_INFINITY;
          let bestTeacherLoad = Number.POSITIVE_INFINITY;
          for (const r of classReqs) {
            if (r.allowedDays.length > 0 && !r.allowedDays.includes(day)) continue;
            if (isUnavailable(r.teacherId, day, slot.id)) continue;
            if (fillTeacherCell.has(`${day}:${slot.id}:${r.teacherId}`)) continue;
            if (subjectSlotFull(r, day, slot.id)) continue;
            if (fillWeekFull(r, cls.id)) continue;
            const dayCount = fillSubjectDay.get(`${cls.id}:${r.subjectId}:${day}`) ?? 0;
            if (dayCount >= dailySpreadCap(r)) continue;
            const week = fillSubjectWeek.get(`${cls.id}:${r.subjectId}`) ?? 0;
            const tLoad = teacherTotalLoad.get(r.teacherId) ?? 0;
            if (
              dayCount < bestDayCount ||
              (dayCount === bestDayCount && (week < bestWeek || (week === bestWeek && tLoad < bestTeacherLoad)))
            ) {
              best = r;
              bestWeek = week;
              bestDayCount = dayCount;
              bestTeacherLoad = tLoad;
            }
          }

          // Pass 2: Academic/core subjects relaxing dailySpreadCap up to max 2 periods/day
          // (never 3 lectures of the same core subject on the same day).
          if (!best) {
            bestDayCount = Number.POSITIVE_INFINITY;
            bestWeek = Number.POSITIVE_INFINITY;
            bestTeacherLoad = Number.POSITIVE_INFINITY;
            for (const r of classReqs) {
              if (r.subjectCategory !== "Academic") continue;
              if (r.allowedDays.length > 0 && !r.allowedDays.includes(day)) continue;
              if (isUnavailable(r.teacherId, day, slot.id)) continue;
              if (fillTeacherCell.has(`${day}:${slot.id}:${r.teacherId}`)) continue;
              if (subjectSlotFull(r, day, slot.id)) continue;
              const dayCount = fillSubjectDay.get(`${cls.id}:${r.subjectId}:${day}`) ?? 0;
              if (dayCount >= Math.min(2, Math.max(2, r.maxPerDay))) continue;
              const week = fillSubjectWeek.get(`${cls.id}:${r.subjectId}`) ?? 0;
              const tLoad = teacherTotalLoad.get(r.teacherId) ?? 0;
              if (
                dayCount < bestDayCount ||
                (dayCount === bestDayCount && (week < bestWeek || (week === bestWeek && tLoad < bestTeacherLoad)))
              ) {
                best = r;
                bestWeek = week;
                bestDayCount = dayCount;
                bestTeacherLoad = tLoad;
              }
            }
          }

          if (best) {
            markFilledWithLoad(cls.id, best.subjectId, best.teacherId, day, slot.id);
            placements.push({
              classId: cls.id,
              subjectId: best.subjectId,
              teacherId: best.teacherId,
              day,
              slotId: slot.id,
              roomId: null,
              kind: "fill",
            });
            filledCount += 1;
            continue;
          }

          // Pass 3: Zero-vacancy fallback — assign Activity / Library with the least-loaded
          // free teacher in the school so no teaching slot is left blank.
          if (fallbackSubject) {
            const freeTeacher = [...allTeachers]
              .filter(
                (t) =>
                  !isUnavailable(t.id, day, slot.id) &&
                  !fillTeacherCell.has(`${day}:${slot.id}:${t.id}`),
              )
              .sort(
                (a, b) =>
                  (teacherTotalLoad.get(a.id) ?? 0) - (teacherTotalLoad.get(b.id) ?? 0),
              )[0];
            if (freeTeacher) {
              markFilledWithLoad(cls.id, fallbackSubject.id, freeTeacher.id, day, slot.id);
              placements.push({
                classId: cls.id,
                subjectId: fallbackSubject.id,
                teacherId: freeTeacher.id,
                day,
                slotId: slot.id,
                roomId: null,
                kind: "fill",
              });
              filledCount += 1;
              continue;
            }
          }

          emptySlotReasons.push(
            `${classLabel} — ${day} P${slot.periodNumber}: empty because all teachers are busy or unavailable at this slot.`,
          );
        }
      }
    }
    if (filledCount > 0) {
      diagnostics.push(`Filled ${filledCount} additional teaching slot(s) under zero-vacancy policy.`);
    }
    if (emptySlotReasons.length > 0) {
      diagnostics.push(...emptySlotReasons.slice(0, 15));
    }
    for (const name of classesWithNoTeacher) {
      diagnostics.push(`${name}: no teacher assigned — could not schedule.`);
    }

    /* ── Post-generation validation: guarantee hard constraints in the solution ── */
    const slotPeriodById = new Map(slots.map((s) => [s.id, s.periodNumber]));
    const placementsByReq = new Map<string, Placement[]>();
    for (const p of placements) {
      const key = reqKey(p.classId, p.subjectId);
      const list = placementsByReq.get(key) ?? [];
      list.push(p);
      placementsByReq.set(key, list);
    }
    const postViolations: string[] = [];
    const droppedPlacements = new Set<Placement>();
    const dropNotes: string[] = [];
    for (const r of requirements) {
      // Pinned lectures (first-period class teacher, games) are intentional extras
      // and are exempt from quota / double-block / allowed-day validation.
      const list = (placementsByReq.get(reqKey(r.classId, r.subjectId)) ?? []).filter(
        (p) => !p.kind,
      );
      if (r.allowedDays.length > 0) {
        const stray = list.find((p) => !r.allowedDays.includes(p.day));
        if (stray) {
          postViolations.push(
            `${r.className} — ${r.subjectName}: scheduled on ${stray.day} outside allowed day(s) [${r.allowedDays.join(", ")}].`,
          );
        }
      }
      if (r.requiresDouble) {
        const periodsByDay = new Map<string, number[]>();
        const placementByPeriod = new Map<string, Placement>();
        for (const p of list) {
          const period = slotPeriodById.get(p.slotId);
          if (period === undefined) continue;
          const arr = periodsByDay.get(p.day) ?? [];
          arr.push(period);
          periodsByDay.set(p.day, arr);
          placementByPeriod.set(`${p.day}|${period}`, p);
        }
        // Repair rather than fail: a locked/pinned lecture may have collided with
        // one half of a double block, leaving an odd remainder. Drop the unpaired
        // periods so the surviving lectures still form valid consecutive pairs.
        for (const [day, periods] of periodsByDay) {
          const sorted = [...periods].sort((a, b) => a - b);
          const paired = new Set<number>();
          for (let i = 0; i + 1 < sorted.length; i += 1) {
            if (sorted[i + 1]! - sorted[i]! === 1) {
              paired.add(sorted[i]!);
              paired.add(sorted[i + 1]!);
              i += 1;
            }
          }
          for (const period of sorted) {
            if (!paired.has(period)) {
              const orphan = placementByPeriod.get(`${day}|${period}`);
              if (orphan) {
                droppedPlacements.add(orphan);
                dropNotes.push(
                  `${r.className} — ${r.subjectName}: dropped unpaired period ${period} on ${day} (double-block conflict).`,
                );
              }
            }
          }
        }
      } else if (!r.requiresTriple) {
        // Normal single-period subjects must respect their even-spread daily cap.
        const dayCap = dailySpreadCap(r);
        const countByDay = new Map<string, number>();
        for (const p of list) countByDay.set(p.day, (countByDay.get(p.day) ?? 0) + 1);
        for (const [day, count] of countByDay) {
          if (count > dayCap) {
            postViolations.push(
              `${r.className} — ${r.subjectName}: ${count} periods on ${day} exceed the daily cap of ${dayCap}.`,
            );
          }
        }
      }
    }
    if (droppedPlacements.size > 0) {
      placements = placements.filter((p) => !droppedPlacements.has(p));
      diagnostics.push(
        ...dropNotes.slice(0, 10),
        `Repaired ${droppedPlacements.size} unpaired double-block placement(s) left by pinned lectures.`,
      );
    }
    if (postViolations.length > 0) {
      throw new ApiError(
        409,
        "CONSTRAINT_VIOLATION",
        `Generated timetable violates hard constraints: ${postViolations.slice(0, 10).join(" ")}`,
      );
    }

    /* ── Report any first-period class-teacher cells that could not be pinned ── */
    if (opts.firstPeriodClassTeacher) {
      const misses: string[] = [];
      for (const cls of classes) {
        if (!cls.classTeacherId) continue;
        for (const day of opts.days) {
          const placed = placements.some(
            (p) =>
              p.day === day &&
              p.slotId === firstSlot.id &&
              p.classId === cls.id &&
              p.teacherId === cls.classTeacherId,
          );
          if (!placed) {
            misses.push(`${cls.name}${cls.section ? `-${cls.section}` : ""} ${day}`);
          }
        }
      }
      if (misses.length > 0) {
        diagnostics.push(
          `First-period class teacher missing for ${misses.length} class-day(s): ${misses.slice(0, 10).join(", ")}.`,
        );
      }
    }

    /* ── Assign rooms: default home room for classes, labs for lab subjects,
     * and 1 shared distinct room per elective subject in a simultaneous basket ── */
    const basketRoomCache = new Map<string, string | null>();
    for (const p of placements) {
      const req = reqByKey.get(reqKey(p.classId, p.subjectId));
      if (p.kind === "basket") {
        const cacheKey = `${p.day}:${p.slotId}:${p.subjectId}:${req?.className ?? ""}`;
        if (!basketRoomCache.has(cacheKey)) {
          const room = pickRoom({
            requiresLab: req?.requiresLab ?? false,
            homeRoom: homeRooms.get(p.classId) ?? null,
            labRoom: req ? labRoomBySubject.get(p.subjectId) ?? null : null,
            facilityRoom: req ? facilityRoomBySubject.get(p.subjectId) ?? null : null,
            rooms,
            busyRoom,
            day: p.day,
            slotId: p.slotId,
          });
          basketRoomCache.set(cacheKey, room?.id ?? null);
        }
        p.roomId = basketRoomCache.get(cacheKey) ?? null;
        continue;
      }
      const room = pickRoom({
        requiresLab: req?.requiresLab ?? false,
        homeRoom: homeRooms.get(p.classId) ?? null,
        labRoom: req ? labRoomBySubject.get(p.subjectId) ?? null : null,
        facilityRoom: req ? facilityRoomBySubject.get(p.subjectId) ?? null : null,
        rooms,
        busyRoom,
        day: p.day,
        slotId: p.slotId,
      });
      p.roomId = room?.id ?? null;
    }

    /* ── Post-generation validation: shared subject & room concurrency caps ── */
    const addOccupant = (
      outer: Map<string, Map<string, Set<string>>>,
      outerKey: string,
      slotKey: string,
      classId: string,
    ): void => {
      const bySlot = outer.get(outerKey) ?? new Map<string, Set<string>>();
      const occupants = bySlot.get(slotKey) ?? new Set<string>();
      occupants.add(classId);
      bySlot.set(slotKey, occupants);
      outer.set(outerKey, bySlot);
    };
    const subjectOccupancy = new Map<string, Map<string, Set<string>>>();
    const roomOccupancy = new Map<string, Map<string, Set<string>>>();
    for (const locked of existingLocked) {
      const slotKey = `${locked.dayOfWeek}|${locked.timeSlotId}`;
      addOccupant(subjectOccupancy, locked.subjectId, slotKey, locked.classId);
      if (locked.roomId) {
        addOccupant(roomOccupancy, locked.roomId, slotKey, locked.classId);
      }
    }
    for (const placement of placements) {
      const slotKey = `${placement.day}|${placement.slotId}`;
      // Pinned lectures (first-period class teacher, games) are mandatory extras:
      // games are shared ground activities and first-period pins are homeroom
      // lectures, so neither counts against the shared-subject concurrency cap.
      if (!placement.kind) {
        addOccupant(subjectOccupancy, placement.subjectId, slotKey, placement.classId);
      }
      if (placement.roomId && placement.kind !== "basket") {
        addOccupant(roomOccupancy, placement.roomId, slotKey, placement.classId);
      }
    }

    const subjectCapById = new Map(
      allReqs.map((requirement) => [
        requirement.subjectId,
        effectiveSubjectCap(requirement),
      ]),
    );
    const capacityViolations: string[] = [];
    for (const [subjectId, bySlot] of subjectOccupancy) {
      const cap = subjectCapById.get(subjectId) ?? 99;
      for (const [slotKey, occupants] of bySlot) {
        if (occupants.size > cap) {
          capacityViolations.push(
            `Subject ${subjectId}: ${occupants.size} class(es) at ${slotKey} exceed concurrent cap ${cap}.`,
          );
        }
      }
    }
    const roomCapById = new Map(rooms.map((room) => [room.id, roomCapacityOf(room)]));
    for (const [roomId, bySlot] of roomOccupancy) {
      const cap = roomCapById.get(roomId) ?? 1;
      for (const [slotKey, occupants] of bySlot) {
        if (occupants.size > cap) {
          const room = roomById.get(roomId);
          capacityViolations.push(
            `Room ${room?.roomNumber ?? roomId}: ${occupants.size} class(es) at ${slotKey} exceed concurrent cap ${cap}.`,
          );
        }
      }
    }
    if (capacityViolations.length > 0) {
      throw new ApiError(
        409,
        "CONSTRAINT_VIOLATION",
        `Generated timetable violates concurrency constraints: ${capacityViolations.slice(0, 10).join(" ")}`,
      );
    }

    const notes =
      engine === "ortools-cp-sat"
        ? "Auto-generated (OR-Tools CP-SAT)"
        : "Auto-generated (built-in scheduler)";
    const newRows = placements.map((p) => ({
      schoolId,
      classId: p.classId,
      subjectId: p.subjectId,
      teacherId: p.teacherId,
      roomId: p.roomId,
      timeSlotId: p.slotId,
      dayOfWeek: p.day,
      status: ScheduleStatus.Published,
      notes,
    }));

    await prisma.$transaction(async (tx) => {
      if (opts.replaceExisting) {
        await tx.schedule.deleteMany({
          where: {
            schoolId,
            ...(opts.classIds?.length ? { classId: { in: opts.classIds } } : {}),
            ...(opts.preserveLocked ? { isLocked: false } : {}),
          },
        });
      }
      if (newRows.length > 0) {
        await tx.schedule.createMany({ data: newRows });
      }
    });

    const allDiagnostics = [...engineNotes, ...diagnostics];
    return {
      engine,
      status:
        newRows.length === 0
          ? "INFEASIBLE"
          : emptySlotReasons.length === 0 && diagnostics.length === 0
            ? "FEASIBLE"
            : "PARTIAL",
      createdCount: newRows.length,
      preservedLockedCount: existingLocked.length,
      unplacedCount: emptySlotReasons.length,
      emptySlotReasons: emptySlotReasons.slice(0, 50),
      diagnostics: allDiagnostics.slice(0, 30),
    };
  },
};
