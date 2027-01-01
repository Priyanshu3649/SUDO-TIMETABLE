import { beforeEach, describe, expect, it, vi } from "vitest";

import { getPrisma } from "../../config/prisma.js";
import type { ConflictCheckInput } from "../../database/database.schemas.js";
import { conflictsService } from "./conflicts.service.js";

vi.mock("../../config/prisma.js", () => ({
  getPrisma: vi.fn(),
}));

const mockedGetPrisma = vi.mocked(getPrisma);

const baseInput: ConflictCheckInput = {
  classId: "class-new",
  dayOfWeek: "Monday",
  roomId: "room-1",
  schoolId: "school-1",
  subjectId: "subject-1",
  teacherId: "teacher-new",
  timeSlotId: "slot-1",
};

const makeSchedule = ({
  classId,
  roomId = null,
  subjectId = "subject-1",
  teacherId,
}: {
  classId: string;
  roomId?: string | null;
  subjectId?: string;
  teacherId: string;
}) => ({
  class: { name: `Class ${classId}` },
  classId,
  id: `schedule-${classId}`,
  room: roomId ? { roomNumber: `Room ${roomId}` } : null,
  roomId,
  subject: { name: "Shared Subject" },
  subjectId,
  teacher: { fullName: `Teacher ${teacherId}` },
  teacherId,
  timeSlot: { label: "Period 1" },
});

const mockPrisma = ({
  room,
  schedules,
  subject,
}: {
  room?: { id: string; maxConcurrentClasses: number; roomNumber: string } | null;
  schedules: ReturnType<typeof makeSchedule>[];
  subject?: {
    category: string;
    id: string;
    maxConcurrentClasses: number;
    name: string;
  } | null;
}) => {
  mockedGetPrisma.mockResolvedValue({
    room: {
      findUnique: vi.fn().mockResolvedValue(room ?? null),
    },
    schedule: {
      findMany: vi.fn().mockResolvedValue(schedules),
    },
    schoolSettings: {
      findFirst: vi.fn().mockResolvedValue(null),
    },
    subject: {
      findUnique: vi.fn().mockResolvedValue(subject ?? null),
    },
    timeSlot: {
      findUnique: vi.fn().mockResolvedValue({ id: "slot-1", isBreak: false, periodNumber: 1 }),
    },
  } as unknown as Awaited<ReturnType<typeof getPrisma>>);
};

describe("conflictsService concurrency caps", () => {
  beforeEach(() => {
    mockedGetPrisma.mockReset();
  });

  it("rejects a room once maxConcurrentClasses occupants are already booked", async () => {
    mockPrisma({
      room: { id: "room-1", maxConcurrentClasses: 2, roomNumber: "LIB-001" },
      schedules: [
        makeSchedule({ classId: "class-1", roomId: "room-1", teacherId: "teacher-1" }),
        makeSchedule({ classId: "class-2", roomId: "room-1", teacherId: "teacher-2" }),
      ],
      subject: { category: "Academic", id: "subject-1", maxConcurrentClasses: 1, name: "Math" },
    });

    const conflicts = await conflictsService.checkScheduleConflicts(baseInput);

    expect(conflicts).toEqual([
      expect.objectContaining({ type: "RoomOverlap" }),
    ]);
  });

  it("rejects a shared subject once maxConcurrentClasses classes are booked", async () => {
    mockPrisma({
      schedules: [1, 2, 3].map((index) =>
        makeSchedule({
          classId: `class-${index}`,
          roomId: `room-${index}`,
          subjectId: "subject-library",
          teacherId: `teacher-${index}`,
        }),
      ),
      subject: {
        category: "NonAcademic",
        id: "subject-library",
        maxConcurrentClasses: 3,
        name: "Library",
      },
    });

    const conflicts = await conflictsService.checkScheduleConflicts({
      ...baseInput,
      classId: "class-4",
      roomId: "room-4",
      subjectId: "subject-library",
      teacherId: "teacher-4",
    });

    expect(conflicts).toEqual([
      expect.objectContaining({ type: "RoomOverlap" }),
    ]);
    expect(conflicts[0]?.message).toContain("max 3");
  });

  it("does not cap Academic subjects by maxConcurrentClasses", async () => {
    mockPrisma({
      schedules: [1, 2, 3].map((index) =>
        makeSchedule({
          classId: `class-${index}`,
          roomId: null,
          subjectId: "subject-math",
          teacherId: `teacher-${index}`,
        }),
      ),
      subject: {
        category: "Academic",
        id: "subject-math",
        maxConcurrentClasses: 1,
        name: "Mathematics",
      },
    });

    const conflicts = await conflictsService.checkScheduleConflicts({
      ...baseInput,
      classId: "class-4",
      roomId: null,
      subjectId: "subject-math",
      teacherId: "teacher-4",
    });

    expect(conflicts).toEqual([]);
  });
});
