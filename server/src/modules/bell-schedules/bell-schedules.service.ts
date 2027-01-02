import { z } from "zod";
import { getPrisma } from "../../config/prisma.js";
import { ApiError } from "../../utils/api-error.js";
import type { SchoolScope } from "../../utils/school-scope.js";

export const bellScheduleCreateSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().nullable().optional(),
  templateType: z
    .enum(["Regular", "Summer", "Winter", "HalfDay", "ExamDay", "Special", "Custom"])
    .default("Regular"),
  isActive: z.boolean().default(false),
  isDefault: z.boolean().default(false),
  effectiveFrom: z.coerce.date().nullable().optional(),
  effectiveTo: z.coerce.date().nullable().optional(),
  applicableDays: z
    .array(
      z.enum([
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
        "Sunday",
      ]),
    )
    .default([]),
});

export const bellScheduleUpdateSchema = bellScheduleCreateSchema.partial();

export const timeBlockCreateSchema = z.object({
  label: z.string().trim().min(1).max(120),
  blockType: z
    .enum([
      "Assembly",
      "ZeroPeriod",
      "Period",
      "Break",
      "Lunch",
      "Activity",
      "Games",
      "Reserved",
      "Free",
      "Custom",
    ])
    .default("Period"),
  periodNumber: z.number().int().min(1).max(100).nullable().optional(),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, "startTime must be HH:MM"),
  endTime: z.string().regex(/^\d{2}:\d{2}$/, "endTime must be HH:MM"),
  sortOrder: z.number().int().min(0).max(1000).default(0),
  isBreak: z.boolean().default(false),
  isSchedulable: z.boolean().default(true),
  isFixed: z.boolean().default(false),
});

export const timeBlockUpdateSchema = timeBlockCreateSchema.partial();

export type BellScheduleCreateInput = z.infer<typeof bellScheduleCreateSchema>;
export type TimeBlockCreateInput = z.infer<typeof timeBlockCreateSchema>;

function toMinutes(hhmm: string): number {
  const [h = 0, m = 0] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

function parseDuration(start: string, end: string): number {
  return toMinutes(end) - toMinutes(start);
}

async function assertNoTimeBlockOverlap(
  bellScheduleId: string,
  startTime: string,
  endTime: string,
  excludeBlockId?: string,
): Promise<void> {
  const prisma = await getPrisma();
  const blocks = await prisma.bellTimeBlock.findMany({
    where: { bellScheduleId, ...(excludeBlockId ? { id: { not: excludeBlockId } } : {}) },
    select: { id: true, label: true, startTime: true, endTime: true },
  });
  const startMin = toMinutes(startTime);
  const endMin = toMinutes(endTime);
  for (const b of blocks) {
    if (startMin < toMinutes(b.endTime) && endMin > toMinutes(b.startTime)) {
      throw new ApiError(
        409,
        "TIME_BLOCK_OVERLAP",
        `Time block ${startTime}–${endTime} overlaps with "${b.label}" (${b.startTime}–${b.endTime}).`,
      );
    }
  }
}

function requireSchool(scope: SchoolScope): string {
  if (!scope.schoolId) throw new ApiError(400, "SCHOOL_REQUIRED", "School context required.");
  return scope.schoolId;
}

export const bellSchedulesService = {
  list: async (scope: SchoolScope) => {
    const schoolId = requireSchool(scope);
    const prisma = await getPrisma();
    return prisma.bellSchedule.findMany({
      where: { schoolId },
      include: { timeBlocks: { orderBy: { sortOrder: "asc" } } },
      orderBy: { createdAt: "desc" },
    });
  },

  get: async (id: string, scope: SchoolScope) => {
    const schoolId = requireSchool(scope);
    const prisma = await getPrisma();
    const bs = await prisma.bellSchedule.findFirst({
      where: { id, schoolId },
      include: { timeBlocks: { orderBy: { sortOrder: "asc" } } },
    });
    if (!bs) throw new ApiError(404, "NOT_FOUND", "Bell schedule not found.");
    return bs;
  },

  create: async (input: BellScheduleCreateInput, scope: SchoolScope) => {
    const schoolId = requireSchool(scope);
    const prisma = await getPrisma();
    if (input.isDefault) {
      await prisma.bellSchedule.updateMany({
        where: { schoolId, isDefault: true },
        data: { isDefault: false },
      });
    }
    return prisma.bellSchedule.create({
      data: {
        name: input.name,
        description: input.description,
        templateType: input.templateType,
        isActive: input.isActive,
        isDefault: input.isDefault,
        effectiveFrom: input.effectiveFrom,
        effectiveTo: input.effectiveTo,
        applicableDays: JSON.stringify(input.applicableDays),
        schoolId,
      },
      include: { timeBlocks: true },
    });
  },

  update: async (id: string, input: Partial<BellScheduleCreateInput>, scope: SchoolScope) => {
    const schoolId = requireSchool(scope);
    const prisma = await getPrisma();
    const existing = await prisma.bellSchedule.findFirst({ where: { id, schoolId } });
    if (!existing) throw new ApiError(404, "NOT_FOUND", "Bell schedule not found.");
    if (input.isDefault) {
      await prisma.bellSchedule.updateMany({
        where: { schoolId, isDefault: true, id: { not: id } },
        data: { isDefault: false },
      });
    }
    const updateData: Record<string, unknown> = { ...input };
    if (input.applicableDays) updateData.applicableDays = JSON.stringify(input.applicableDays);
    return prisma.bellSchedule.update({
      where: { id },
      data: updateData,
      include: { timeBlocks: { orderBy: { sortOrder: "asc" } } },
    });
  },

  delete: async (id: string, scope: SchoolScope) => {
    const schoolId = requireSchool(scope);
    const prisma = await getPrisma();
    const existing = await prisma.bellSchedule.findFirst({ where: { id, schoolId } });
    if (!existing) throw new ApiError(404, "NOT_FOUND", "Bell schedule not found.");
    await prisma.bellSchedule.delete({ where: { id } });
    return { deleted: true };
  },

  addTimeBlock: async (bellScheduleId: string, input: TimeBlockCreateInput, scope: SchoolScope) => {
    const schoolId = requireSchool(scope);
    const prisma = await getPrisma();
    const bs = await prisma.bellSchedule.findFirst({ where: { id: bellScheduleId, schoolId } });
    if (!bs) throw new ApiError(404, "NOT_FOUND", "Bell schedule not found.");
    const duration = parseDuration(input.startTime, input.endTime);
    if (duration <= 0) throw new ApiError(400, "INVALID_TIME", "endTime must be after startTime.");
    await assertNoTimeBlockOverlap(bellScheduleId, input.startTime, input.endTime);
    return prisma.bellTimeBlock.create({
      data: { ...input, bellScheduleId, durationMinutes: duration },
    });
  },

  updateTimeBlock: async (
    blockId: string,
    bellScheduleId: string,
    input: Partial<TimeBlockCreateInput>,
    scope: SchoolScope,
  ) => {
    const schoolId = requireSchool(scope);
    const prisma = await getPrisma();
    const bs = await prisma.bellSchedule.findFirst({ where: { id: bellScheduleId, schoolId } });
    if (!bs) throw new ApiError(404, "NOT_FOUND", "Bell schedule not found.");
    const existing = await prisma.bellTimeBlock.findFirst({ where: { id: blockId, bellScheduleId } });
    if (!existing) throw new ApiError(404, "NOT_FOUND", "Time block not found.");
    const nextStart = input.startTime ?? existing.startTime;
    const nextEnd = input.endTime ?? existing.endTime;
    const duration = parseDuration(nextStart, nextEnd);
    if (duration <= 0) throw new ApiError(400, "INVALID_TIME", "endTime must be after startTime.");
    if (input.startTime !== undefined || input.endTime !== undefined) {
      await assertNoTimeBlockOverlap(bellScheduleId, nextStart, nextEnd, blockId);
    }
    const updateData: Record<string, unknown> = { ...input, durationMinutes: duration };
    return prisma.bellTimeBlock.update({ where: { id: blockId }, data: updateData });
  },

  deleteTimeBlock: async (blockId: string, bellScheduleId: string, scope: SchoolScope) => {
    const schoolId = requireSchool(scope);
    const prisma = await getPrisma();
    const bs = await prisma.bellSchedule.findFirst({ where: { id: bellScheduleId, schoolId } });
    if (!bs) throw new ApiError(404, "NOT_FOUND", "Bell schedule not found.");
    await prisma.bellTimeBlock.deleteMany({ where: { id: blockId, bellScheduleId } });
    return { deleted: true };
  },

  reorderTimeBlocks: async (
    bellScheduleId: string,
    blockOrders: { id: string; sortOrder: number }[],
    scope: SchoolScope,
  ) => {
    const schoolId = requireSchool(scope);
    const prisma = await getPrisma();
    const bs = await prisma.bellSchedule.findFirst({ where: { id: bellScheduleId, schoolId } });
    if (!bs) throw new ApiError(404, "NOT_FOUND", "Bell schedule not found.");
    await Promise.all(
      blockOrders.map(({ id, sortOrder }) =>
        prisma.bellTimeBlock.updateMany({ where: { id, bellScheduleId }, data: { sortOrder } }),
      ),
    );
    return prisma.bellSchedule.findUnique({
      where: { id: bellScheduleId },
      include: { timeBlocks: { orderBy: { sortOrder: "asc" } } },
    });
  },

  clone: async (id: string, newName: string, scope: SchoolScope) => {
    const schoolId = requireSchool(scope);
    const prisma = await getPrisma();
    const original = await prisma.bellSchedule.findFirst({
      where: { id, schoolId },
      include: { timeBlocks: { orderBy: { sortOrder: "asc" } } },
    });
    if (!original) throw new ApiError(404, "NOT_FOUND", "Bell schedule not found.");
    const cloned = await prisma.bellSchedule.create({
      data: {
        name: newName,
        description: original.description,
        templateType: original.templateType,
        isActive: false,
        isDefault: false,
        applicableDays: original.applicableDays ?? JSON.stringify([]),
        schoolId,
      },
    });
    if (original.timeBlocks.length > 0) {
      await prisma.bellTimeBlock.createMany({
        data: original.timeBlocks.map(
          ({ id: _id, bellScheduleId: _bsid, createdAt: _ca, updatedAt: _ua, ...rest }) => ({
            ...rest,
            bellScheduleId: cloned.id,
          }),
        ),
      });
    }
    return prisma.bellSchedule.findUnique({
      where: { id: cloned.id },
      include: { timeBlocks: { orderBy: { sortOrder: "asc" } } },
    });
  },

  syncFromTimeSlots: async (id: string, scope: SchoolScope) => {
    const schoolId = requireSchool(scope);
    const prisma = await getPrisma();
    const bs = await prisma.bellSchedule.findFirst({ where: { id, schoolId } });
    if (!bs) throw new ApiError(404, "NOT_FOUND", "Bell schedule not found.");

    const slots = await prisma.timeSlot.findMany({
      where: { schoolId },
      orderBy: [{ sortOrder: "asc" }, { periodNumber: "asc" }],
    });
    if (slots.length === 0) {
      throw new ApiError(400, "NO_TIMESLOTS", "No timetable period slots found for this school.");
    }

    const ALLOWED_TYPES = new Set([
      "Assembly", "ZeroPeriod", "Period", "Break", "Lunch",
      "Activity", "Games", "Reserved", "Free", "Custom",
    ]);

    const toHHMM = (d: Date) => d.toISOString().slice(11, 16);

    await prisma.$transaction(async (tx) => {
      await tx.bellTimeBlock.deleteMany({ where: { bellScheduleId: id } });
      await tx.bellTimeBlock.createMany({
        data: slots.map((slot, idx) => {
          const startTime = toHHMM(slot.startTime);
          const endTime = toHHMM(slot.endTime);
          const lower = slot.label.toLowerCase();
          let blockType: "Assembly" | "ZeroPeriod" | "Period" | "Break" | "Lunch" | "Activity" | "Games" | "Reserved" | "Free" | "Custom" = "Period";
          if (ALLOWED_TYPES.has(slot.slotType)) {
            blockType = slot.slotType as typeof blockType;
          } else if (lower.includes("lunch")) {
            blockType = "Lunch";
          } else if (slot.isBreak || lower.includes("break")) {
            blockType = "Break";
          } else if (lower.includes("assembly")) {
            blockType = "Assembly";
          }
          const isBreak = slot.isBreak || blockType === "Break" || blockType === "Lunch";
          return {
            bellScheduleId: id,
            label: slot.label,
            blockType,
            periodNumber: isBreak || blockType === "Assembly" ? null : slot.periodNumber,
            startTime,
            endTime,
            durationMinutes: Math.max(1, parseDuration(startTime, endTime)),
            sortOrder: idx,
            isBreak,
            isSchedulable: !isBreak && blockType !== "Assembly",
            isFixed: blockType === "Assembly" || isBreak,
          };
        }),
      });
    });

    return prisma.bellSchedule.findUnique({
      where: { id },
      include: { timeBlocks: { orderBy: { sortOrder: "asc" } } },
    });
  },
};
