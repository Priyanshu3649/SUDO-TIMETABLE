import { beforeEach, describe, expect, it, vi } from "vitest";

import { getPrisma } from "../../config/prisma.js";
import type { ApiError } from "../../utils/api-error.js";
import type { AiStreamEvent } from "./ai.service.js";
import { aiService } from "./ai.service.js";

vi.mock("../../config/prisma.js", () => ({
  getPrisma: vi.fn(),
}));

const mockedGetPrisma = vi.mocked(getPrisma);

const schoolId = "22222222-2222-4222-8222-222222222222";
const userId = "11111111-1111-4111-8111-111111111111";

const schoolScope = { ownerId: null, schoolId };

type PrismaMock = {
  aiExecutionLog: { create: ReturnType<typeof vi.fn> };
  room: { findMany: ReturnType<typeof vi.fn> };
  schedule: { count: ReturnType<typeof vi.fn>; findMany: ReturnType<typeof vi.fn> };
  subject: { findMany: ReturnType<typeof vi.fn> };
  teacher: { findFirst: ReturnType<typeof vi.fn>; findMany: ReturnType<typeof vi.fn> };
};

const createPrismaMock = (): PrismaMock => ({
  aiExecutionLog: { create: vi.fn(async () => ({})) },
  room: { findMany: vi.fn(async () => []) },
  schedule: { count: vi.fn(async () => 0), findMany: vi.fn(async () => []) },
  subject: { findMany: vi.fn(async () => []) },
  teacher: { findFirst: vi.fn(async () => null), findMany: vi.fn(async () => []) },
});

/** Builds a fake Ollama streaming response from newline-delimited JSON chunks. */
const streamResponse = (chunks: unknown[], status = 200): Response =>
  ({
    body: new ReadableStream({
      start(controller) {
        const payload = chunks.map((chunk) => JSON.stringify(chunk)).join("\n") + "\n";
        controller.enqueue(new TextEncoder().encode(payload));
        controller.close();
      },
    }),
    ok: status >= 200 && status < 300,
    status,
  }) as unknown as Response;

const collectStream = async (
  stream: AsyncGenerator<AiStreamEvent>,
): Promise<AiStreamEvent[]> => {
  const events: AiStreamEvent[] = [];
  for await (const event of stream) {
    events.push(event);
  }
  return events;
};

describe("aiService tool calling", () => {
  let prismaMock: PrismaMock;

  beforeEach(() => {
    mockedGetPrisma.mockReset();
    prismaMock = createPrismaMock();
    mockedGetPrisma.mockResolvedValue(
      prismaMock as unknown as Awaited<ReturnType<typeof getPrisma>>,
    );
  });

  it("runs an authorized tool scoped to the request tenant and logs execution", async () => {
    prismaMock.teacher.findMany.mockResolvedValue([
      {
        _count: { schedules: 4 },
        department: "Science",
        employeeCode: "EMP-1",
        fullName: "Ada Lovelace",
        id: "33333333-3333-4333-8333-333333333333",
      },
    ]);

    const result = (await aiService.runTool({
      args: {},
      role: "SchoolAdmin",
      scope: schoolScope,
      toolName: "get_teacher_workload",
      userId,
    })) as {
      teachers: Array<{ publishedPeriods: number; fullName: string }>;
      totalTeachers: number;
    };

    expect(result.totalTeachers).toBe(1);
    expect(result.teachers[0]?.publishedPeriods).toBe(4);

    const where = prismaMock.teacher.findMany.mock.calls[0]?.[0]?.where;
    expect(where).toMatchObject({ schoolId });

    expect(prismaMock.aiExecutionLog.create).toHaveBeenCalledTimes(1);
    expect(prismaMock.aiExecutionLog.create.mock.calls[0]?.[0]).toMatchObject({
      data: { schoolId, succeeded: true, toolName: "get_teacher_workload", userId },
    });
  });

  it("rejects a tool the role is not authorized to run", async () => {
    await expect(
      aiService.runTool({
        args: {},
        role: "Parent",
        scope: schoolScope,
        toolName: "get_teacher_workload",
        userId,
      }),
    ).rejects.toMatchObject({
      code: "AI_TOOL_FORBIDDEN",
      statusCode: 403,
    } satisfies Partial<ApiError>);

    expect(prismaMock.teacher.findMany).not.toHaveBeenCalled();
  });

  it("rejects an unknown tool name", async () => {
    await expect(
      aiService.runTool({
        args: {},
        role: "SchoolAdmin",
        scope: schoolScope,
        toolName: "drop_all_tables",
        userId,
      }),
    ).rejects.toMatchObject({
      code: "AI_TOOL_NOT_FOUND",
      statusCode: 404,
    } satisfies Partial<ApiError>);
  });
});

describe("aiService streamAsk", () => {
  let prismaMock: PrismaMock;

  beforeEach(() => {
    mockedGetPrisma.mockReset();
    prismaMock = createPrismaMock();
    mockedGetPrisma.mockResolvedValue(
      prismaMock as unknown as Awaited<ReturnType<typeof getPrisma>>,
    );
  });

  const withFetch = async (
    fetchMock: ReturnType<typeof vi.fn>,
    run: () => Promise<void>,
  ): Promise<void> => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    try {
      await run();
    } finally {
      globalThis.fetch = originalFetch;
    }
  };

  it("streams Ollama content as delta events and finishes available", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      streamResponse([
        { message: { content: "Hello" } },
        { message: { content: " world" } },
        { message: { content: "" }, done: true },
      ]),
    );

    await withFetch(fetchMock, async () => {
      const events = await collectStream(
        aiService.streamAsk({ prompt: "Hi", role: "SchoolAdmin", schoolId }),
      );

      const text = events
        .filter((event): event is Extract<AiStreamEvent, { type: "delta" }> => event.type === "delta")
        .map((event) => event.text)
        .join("");

      expect(text).toBe("Hello world");
      expect(events.at(-1)).toMatchObject({ type: "done", available: true, source: "ollama" });
    });
  });

  it("streams the request with streaming enabled and no abort timeout", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      streamResponse([{ message: { content: "ok" } }, { done: true }]),
    );

    await withFetch(fetchMock, async () => {
      await collectStream(aiService.streamAsk({ prompt: "Hi", role: "Teacher", schoolId }));

      const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
      expect(init.signal).toBeUndefined();
      const body = JSON.parse(init.body as string) as { stream: boolean; think: boolean };
      expect(body.stream).toBe(true);
      expect(body.think).toBe(false);
    });
  });

  it("emits an error event instead of throwing when Ollama is unreachable", async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error("ECONNREFUSED"));

    await withFetch(fetchMock, async () => {
      const events = await collectStream(
        aiService.streamAsk({ prompt: "Hi", role: "Teacher", schoolId: null }),
      );

      expect(events[0]?.type).toBe("error");
      expect(events.at(-1)).toMatchObject({ type: "done", available: false });
    });
  });
});
