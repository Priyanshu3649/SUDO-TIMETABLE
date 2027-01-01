import { describe, expect, it } from "vitest";

import {
  applyScheduleUpdate,
  isScheduleDraggable,
  snapshotScheduleUpdate,
} from "./schedule-edits";
import type { ScheduleEntry, TimeSlotOption } from "./schedule-types";

const baseTimeSlot: TimeSlotOption = {
  endTime: "10:15",
  id: "66666666-6666-4666-8666-666666666666",
  isBreak: false,
  label: "Period 1",
  periodNumber: 1,
  slotType: "Period",
  sortOrder: 1,
  startTime: "09:30",
};

const alternativeTimeSlot: TimeSlotOption = {
  ...baseTimeSlot,
  endTime: "11:15",
  id: "77777777-7777-4777-8777-777777777777",
  label: "Period 2",
  periodNumber: 2,
  sortOrder: 2,
  startTime: "10:30",
};

const makeSchedule = (overrides: Partial<ScheduleEntry> = {}): ScheduleEntry => ({
  class: {
    academicYear: "2026-2027",
    id: "22222222-2222-4222-8222-222222222222",
    name: "Class A",
    section: "A",
  },
  classId: "22222222-2222-4222-8222-222222222222",
  createdAt: "2026-06-01T00:00:00.000Z",
  dayOfWeek: "Monday",
  id: "11111111-1111-4111-8111-111111111111",
  isLocked: false,
  notes: null,
  room: null,
  roomId: null,
  status: "Published",
  subject: {
    color: null,
    id: "55555555-5555-4555-8555-555555555555",
    name: "Mathematics",
    shortCode: "MATH",
  },
  subjectId: "55555555-5555-4555-8555-555555555555",
  teacher: {
    color: null,
    department: "Science",
    employeeCode: "T-1",
    fullName: "Ada Lovelace",
    id: "33333333-3333-4333-8333-333333333333",
  },
  teacherId: "33333333-3333-4333-8333-333333333333",
  timeSlot: baseTimeSlot,
  timeSlotId: baseTimeSlot.id,
  updatedAt: "2026-06-01T00:00:00.000Z",
  ...overrides,
});

describe("isScheduleDraggable", () => {
  it("allows unlocked sessions and blocks locked ones", () => {
    expect(isScheduleDraggable({ isLocked: false })).toBe(true);
    expect(isScheduleDraggable({ isLocked: true })).toBe(false);
  });
});

describe("applyScheduleUpdate", () => {
  it("moves a session to a new day and resolves the new time slot", () => {
    const next = applyScheduleUpdate(
      makeSchedule(),
      { dayOfWeek: "Tuesday", timeSlotId: alternativeTimeSlot.id },
      [baseTimeSlot, alternativeTimeSlot],
    );

    expect(next.dayOfWeek).toBe("Tuesday");
    expect(next.timeSlotId).toBe(alternativeTimeSlot.id);
    expect(next.timeSlot).toEqual(alternativeTimeSlot);
  });

  it("toggles the locked flag without mutating the source entry", () => {
    const schedule = makeSchedule();
    const next = applyScheduleUpdate(schedule, { isLocked: true });

    expect(next.isLocked).toBe(true);
    expect(schedule.isLocked).toBe(false);
  });
});

describe("snapshotScheduleUpdate", () => {
  it("captures only the fields touched by the update", () => {
    expect(
      snapshotScheduleUpdate(makeSchedule(), {
        dayOfWeek: "Wednesday",
        timeSlotId: alternativeTimeSlot.id,
      }),
    ).toEqual({ dayOfWeek: "Monday", timeSlotId: baseTimeSlot.id });
  });

  it("captures the previous lock flag so it can be reverted", () => {
    expect(snapshotScheduleUpdate(makeSchedule({ isLocked: true }), {
      isLocked: false,
    })).toEqual({ isLocked: true });
  });
});
