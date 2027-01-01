import { afterEach, describe, expect, it, vi } from "vitest";

import {
  generateTimetableSchema,
  generatorService,
  repairTimetableSchema,
} from "./generator.service.js";

type FetchInit = {
  method: string;
  headers: Record<string, string>;
  body: string;
};

type FetchResponse = {
  ok: boolean;
  status: number;
  json: () => Promise<unknown>;
};

const baseRequest = {
  schoolId: "school-1",
  timeSlots: [
    { id: "slot-1", dayOfWeek: "Monday", periodNumber: 1 },
    { id: "slot-2", dayOfWeek: "Monday", periodNumber: 2 },
  ],
  requirements: [
    {
      classId: "class-1",
      subjectId: "subject-1",
      teacherId: "teacher-1",
      roomId: null,
      weeklyPeriods: 2,
      requiresDouble: true,
      requiresTriple: false,
      preferMorning: true,
      maxPerDay: 1,
      minPeriods: 1,
      maxPeriods: 3,
      maxConcurrentClasses: 3,
    },
  ],
  rooms: [{ id: "room-lib", maxConcurrentClasses: 3 }],
  teacherUnavailable: [
    { teacherId: "teacher-1", dayOfWeek: "Monday", periodNumber: 1 },
  ],
  teacherMaxConsecutive: [{ teacherId: "teacher-1", maxConsecutive: 2 }],
};

const stubFetch = () => {
  const fetchMock = vi.fn<(url: string, init: FetchInit) => Promise<FetchResponse>>();
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
};

describe("generatorService", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("sends the extended requirement and teacher constraints to /solve", async () => {
    const fetchMock = stubFetch();
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ status: "OPTIMAL" }),
    });

    const input = generateTimetableSchema.parse(baseRequest);

    await generatorService.solve(input);

    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toContain("/solve");

    const body = JSON.parse(init.body) as {
      requirements: Array<Record<string, unknown>>;
      rooms: Array<Record<string, unknown>>;
      teacher_unavailable: Array<Record<string, unknown>>;
      teacher_max_consecutive: Array<Record<string, unknown>>;
    };

    expect(body.requirements[0]).toMatchObject({
      class_id: "class-1",
      subject_id: "subject-1",
      teacher_id: "teacher-1",
      weekly_periods: 2,
      requires_double: true,
      requires_triple: false,
      prefer_morning: true,
      max_per_day: 1,
      min_periods: 1,
      max_periods: 3,
      max_concurrent_classes: 3,
    });
    expect(body.rooms).toEqual([
      { id: "room-lib", max_concurrent_classes: 3 },
    ]);
    expect(body.teacher_unavailable).toEqual([
      { teacher_id: "teacher-1", day_of_week: "Monday", period_number: 1 },
    ]);
    expect(body.teacher_max_consecutive).toEqual([
      { teacher_id: "teacher-1", max_consecutive: 2 },
    ]);
  });

  it("posts to /repair with locked assignments and affected filters", async () => {
    const fetchMock = stubFetch();
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ status: "OPTIMAL", disruption_score: 0 }),
    });

    const input = repairTimetableSchema.parse({
      ...baseRequest,
      lockedAssignments: [
        {
          classId: "class-1",
          subjectId: "subject-1",
          teacherId: "teacher-1",
          timeSlotId: "slot-1",
          dayOfWeek: "Monday",
        },
      ],
      affected: [{ teacherId: "teacher-1" }],
    });

    await generatorService.repair(input);

    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toContain("/repair");

    const body = JSON.parse(init.body) as {
      locked_assignments: Array<Record<string, unknown>>;
      affected: Array<Record<string, unknown>> | null;
    };

    expect(body.locked_assignments).toEqual([
      {
        class_id: "class-1",
        subject_id: "subject-1",
        teacher_id: "teacher-1",
        time_slot_id: "slot-1",
        room_id: null,
        day_of_week: "Monday",
      },
    ]);
    expect(body.affected).toEqual([
      { teacher_id: "teacher-1", class_id: null },
    ]);
  });

  it("sends a null affected list when repair omits it", async () => {
    const fetchMock = stubFetch();
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ status: "OPTIMAL" }),
    });

    const input = repairTimetableSchema.parse(baseRequest);

    await generatorService.repair(input);

    const [, init] = fetchMock.mock.calls[0]!;
    const body = JSON.parse(init.body) as {
      locked_assignments: Array<Record<string, unknown>>;
      affected: unknown;
    };

    expect(body.locked_assignments).toEqual([]);
    expect(body.affected).toBeNull();
  });

  it("throws ApiError SOLVER_UNAVAILABLE when the solver responds with an error", async () => {
    const fetchMock = stubFetch();
    fetchMock.mockResolvedValue({
      ok: false,
      status: 503,
      json: async () => ({}),
    });

    const input = generateTimetableSchema.parse(baseRequest);

    await expect(generatorService.solve(input)).rejects.toMatchObject({
      code: "SOLVER_UNAVAILABLE",
      statusCode: 502,
    });
  });
});
