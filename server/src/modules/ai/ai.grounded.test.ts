import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { getPrisma } from "../../config/prisma.js";
import { ApiError } from "../../utils/api-error.js";
import { runGroundedTool } from "./ai.grounded-tools.js";
import { aiOrchestrator } from "./ai.orchestrator.js";
import {
  GeminiProviderAdapter,
  GroqProviderAdapter,
  getActiveAiProvider,
} from "./ai.providers.js";

vi.mock("../../config/prisma.js", () => ({
  getPrisma: vi.fn(),
}));

const mockedGetPrisma = vi.mocked(getPrisma);

const schoolA = "11111111-1111-4111-8111-111111111111";
const userA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const userB = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

describe("Role-aware Grounded AI Assistant", () => {
  const originalEnv = { ...process.env };
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env = { ...originalEnv };
    mockedGetPrisma.mockResolvedValue({
      school: {
        findMany: vi.fn(async () => [
          { id: schoolA, name: "Holy Angel School", academicYear: "2026", _count: { teachers: 269, classes: 46, students: 0, schedules: 2240 } },
        ]),
        findUnique: vi.fn(async () => ({ name: "Holy Angel School", academicYear: "2026", timezone: "UTC", workingDays: ["Monday"] })),
      },
      teacher: {
        count: vi.fn(async () => 42),
        findMany: vi.fn(async () => []),
        findUnique: vi.fn(async () => ({ id: "t-1", fullName: "Ada Lovelace", department: "CS" })),
      },
      class: { count: vi.fn(async () => 12), findMany: vi.fn(async () => []) },
      section: { count: vi.fn(async () => 24) },
      subject: { count: vi.fn(async () => 15) },
      room: { count: vi.fn(async () => 20) },
      student: { count: vi.fn(async () => 0) },
      schedule: { count: vi.fn(async () => 400), findMany: vi.fn(async () => []) },
      academicYear: { findFirst: vi.fn(async () => ({ name: "2026-27", startDate: new Date(), endDate: new Date() })) },
      aiExecutionLog: { create: vi.fn(async () => ({})) },
    } as unknown as Awaited<ReturnType<typeof getPrisma>>);
  });

  afterEach(() => {
    process.env = originalEnv;
    globalThis.fetch = originalFetch;
  });

  it("blocks SchoolAdmin and Personal roles from getPlatformStatistics", async () => {
    await expect(
      runGroundedTool("getPlatformStatistics", {}, { userId: userA, role: "SchoolAdmin", scope: { ownerId: null, schoolId: schoolA } }),
    ).rejects.toMatchObject({ statusCode: 403 });

    await expect(
      runGroundedTool("getPlatformStatistics", {}, { userId: userA, role: "PersonalTeacher", scope: { ownerId: userA, schoolId: null } }),
    ).rejects.toMatchObject({ statusCode: 403 });

    const res = (await runGroundedTool("getPlatformStatistics", {}, { userId: userA, role: "PlatformAdmin", scope: { ownerId: null, schoolId: schoolA } })) as { totalSchools: number };
    expect(res.totalSchools).toBe(1);
  });

  it("allows PersonalTeacher to query own timetable but denies school-wide stats", async () => {
    await expect(
      runGroundedTool("getSchoolStatistics", {}, { userId: userA, role: "PersonalTeacher", scope: { ownerId: userA, schoolId: schoolA } }),
    ).rejects.toMatchObject({ statusCode: 403 });

    const mine = (await runGroundedTool("getMyTimetable", {}, { userId: userA, role: "PersonalTeacher", scope: { ownerId: userA, schoolId: null } })) as { found: boolean; teacherName: string };
    expect(mine.found).toBe(true);
    expect(mine.teacherName).toBe("Ada Lovelace");
  });

  it("returns exact database counts for SchoolOwner", async () => {
    const stats = (await runGroundedTool("getSchoolStatistics", {}, { userId: userA, role: "SchoolOwner", scope: { ownerId: null, schoolId: schoolA } })) as { counts: { teachers: number; classes: number } };
    expect(stats.counts.teachers).toBe(42);
    expect(stats.counts.classes).toBe(12);
  });

  it("switches AI provider via AI_PROVIDER env", () => {
    process.env.AI_PROVIDER = "gemini";
    expect(getActiveAiProvider()).toBeInstanceOf(GeminiProviderAdapter);
    process.env.AI_PROVIDER = "groq";
    expect(getActiveAiProvider()).toBeInstanceOf(GroqProviderAdapter);
  });

  it("handles Gemini tool call -> DB query -> grounded response", async () => {
    process.env.AI_ENABLED = "true";
    process.env.AI_PROVIDER = "gemini";
    process.env.GEMINI_API_KEY = "test-gemini-key";

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ functionCall: { name: "getSchoolStatistics", args: {} } }] } }],
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: "Your school currently has 42 registered teachers." }] } }],
          }),
          { status: 200 },
        ),
      );
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const result = await aiOrchestrator.chat({
      message: "How many teachers are registered?",
      userId: userA,
      role: "SchoolOwner",
      scope: { ownerId: null, schoolId: schoolA },
    });

    expect(result.provider).toBe("gemini");
    expect(result.answer).toContain("42");
    expect(result.sources[0]?.description).toBe("getSchoolStatistics");

    // Cross-user conversation access must be rejected with 403
    expect(() => aiOrchestrator.getHistory(userB, schoolA, result.conversationId)).toThrow(ApiError);
  });

  it("handles Groq tool calls and 429 rate-limit errors cleanly", async () => {
    process.env.AI_ENABLED = "true";
    process.env.AI_PROVIDER = "groq";
    process.env.GROQ_API_KEY = "test-groq-key";

    globalThis.fetch = vi.fn().mockResolvedValueOnce(new Response("rate limited", { status: 429 })) as unknown as typeof fetch;

    await expect(
      aiOrchestrator.chat({
        message: "How many teachers?",
        userId: userA,
        role: "SchoolAdmin",
        scope: { ownerId: null, schoolId: schoolA },
      }),
    ).rejects.toMatchObject({ statusCode: 429, code: "AI_PROVIDER_RATE_LIMIT" });
  });
});
