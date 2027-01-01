import { z } from "zod";

import { getPrisma } from "../../config/prisma.js";
import { ApiError } from "../../utils/api-error.js";
import type { SchoolScope } from "../../utils/school-scope.js";

export const aiAskSchema = z.object({
  prompt: z.string().min(1).max(2000),
  context: z.record(z.unknown()).optional(),
});

export const aiToolRequestSchema = z.object({
  toolName: z.string().min(1),
  arguments: z.record(z.unknown()).default({}),
});

const ADMIN_ROLES = new Set(["SchoolAdmin", "SchoolOwner", "Admin", "SuperAdmin", "PlatformAdmin", "Principal", "VicePrincipal"]);

/** Events streamed to the client as Ollama generates the answer. */
export type AiStreamEvent =
  | { type: "delta"; text: string }
  | { type: "error"; message: string }
  | { type: "done"; available: boolean; model: string; source: string };

/** Gather targeted live MySQL facts for the school to answer accurately without guessing. */
async function gatherSchoolContext(prompt: string, schoolId: string | null) {
  if (!schoolId) return { note: "No active school selected." };
  const prisma = await getPrisma();
  if (typeof prisma.teacher?.count !== "function") {
    return { note: "Live summary unavailable in this context." };
  }
  const q = prompt.toLowerCase();

  const facts: Record<string, unknown> = {};

  const [teacherCount, classCount, subjectCount, scheduleCount] = await Promise.all([
    prisma.teacher.count({ where: { schoolId } }),
    prisma.class.count({ where: { schoolId } }),
    prisma.subject.count({ where: { schoolId } }),
    prisma.schedule.count({ where: { schoolId, status: "Published" } }),
  ]);
  facts.summary = { teachers: teacherCount, classes: classCount, subjects: subjectCount, publishedLectures: scheduleCount };

  if (q.includes("teacher") || q.includes("who teaches") || q.includes("free") || q.includes("workload")) {
    facts.teachers = await prisma.teacher.findMany({
      where: { schoolId },
      take: 30,
      select: {
        fullName: true,
        department: true,
        numericCode: true,
        employeeCode: true,
        _count: { select: { schedules: { where: { status: "Published" } } } },
      },
      orderBy: { fullName: "asc" },
    });
  }

  if (q.includes("absent") || q.includes("absence") || q.includes("substitut") || q.includes("leave")) {
    facts.absences = await prisma.teacherAbsence.findMany({
      where: { schoolId, isCancelled: false },
      take: 10,
      include: { teacher: { select: { fullName: true } } },
      orderBy: { absenceDate: "desc" },
    });
    facts.substitutions = await prisma.substitution.findMany({
      where: { schoolId },
      take: 10,
      select: { status: true, dayOfWeek: true, substitutionDate: true },
    });
  }

  if (q.includes("class") || q.includes("allocat") || q.includes("assign") || q.includes("timetable") || q.includes("who teaches")) {
    facts.classes = await prisma.class.findMany({
      where: { schoolId },
      take: 25,
      select: { name: true, section: true },
      orderBy: { name: "asc" },
    });
    facts.sampleAssignments = await prisma.teacherAssignment.findMany({
      where: { schoolId },
      take: 25,
      include: {
        class: { select: { name: true } },
        subject: { select: { name: true } },
        teacher: { select: { fullName: true } },
      },
    });
  }

  return facts;
}

export const aiService = {
  runTool: async ({
    toolName,
    args,
    role,
    scope,
    userId,
  }: {
    toolName: string;
    args: Record<string, unknown>;
    role: string;
    scope: SchoolScope;
    userId: string;
  }) => {
    if (toolName !== "get_teacher_workload") {
      throw new ApiError(404, "AI_TOOL_NOT_FOUND", `Unknown AI tool: ${toolName}`);
    }
    if (!ADMIN_ROLES.has(role)) {
      throw new ApiError(403, "AI_TOOL_FORBIDDEN", "Your role is not authorized to run this AI tool.");
    }
    const prisma = await getPrisma();
    const teachers = await prisma.teacher.findMany({
      where: scope.schoolId ? { schoolId: scope.schoolId } : {},
      select: {
        id: true,
        fullName: true,
        employeeCode: true,
        department: true,
        _count: { select: { schedules: { where: { status: "Published" } } } },
      },
    });
    const result = {
      totalTeachers: teachers.length,
      teachers: teachers.map((t) => ({
        id: t.id,
        fullName: t.fullName,
        employeeCode: t.employeeCode,
        department: t.department,
        publishedPeriods: t._count.schedules,
      })),
    };
    await prisma.aiExecutionLog.create({
      data: {
        schoolId: scope.schoolId,
        userId,
        toolName,
        succeeded: true,
      },
    });
    void args;
    return result;
  },

  /**
   * Streams the model answer token-by-token from the local Ollama service.
   * No response timeout is enforced: the request stays open until Ollama
   * finishes, so the client renders the real, live answer.
   */
  streamAsk: async function* ({
    prompt,
    context,
    schoolId,
    role,
  }: {
    prompt: string;
    context?: Record<string, unknown>;
    schoolId: string | null;
    role: string;
  }): AsyncGenerator<AiStreamEvent> {
    const baseUrl = process.env.OLLAMA_BASE_URL ?? "http://127.0.0.1:11434";
    const model = process.env.OLLAMA_MODEL ?? "qwen3:8b";
    const dbFacts = await gatherSchoolContext(prompt, schoolId);

    const systemPrompt = [
      "You are the Sudo Timetable AI assistant.",
      "Answer strictly using the provided live school database facts.",
      "Be concise. Never execute or invent SQL.",
      `Role: ${role}.`,
    ].join(" ");

    let response: Response;
    try {
      response = await fetch(`${baseUrl}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model,
          stream: true,
          think: false,
          options: { num_ctx: 2048, temperature: 0.2 },
          messages: [
            { role: "system", content: systemPrompt },
            {
              role: "user",
              content: `${prompt}\n\nLive DB Facts:\n${JSON.stringify({ ...dbFacts, ...(context ?? {}) })}`,
            },
          ],
        }),
      });
    } catch {
      yield {
        type: "error",
        message: `Could not reach the local Ollama service at ${baseUrl}. Ensure Ollama is running with the "${model}" model.`,
      };
      yield { type: "done", available: false, model, source: "unreachable" };
      return;
    }

    if (!response.ok || !response.body) {
      yield { type: "error", message: `Ollama returned HTTP ${response.status}.` };
      yield { type: "done", available: false, model, source: "ollama-error" };
      return;
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    try {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        let newlineIndex = buffer.indexOf("\n");
        while (newlineIndex >= 0) {
          const line = buffer.slice(0, newlineIndex).trim();
          buffer = buffer.slice(newlineIndex + 1);
          newlineIndex = buffer.indexOf("\n");
          if (!line) continue;

          let chunk: { message?: { content?: string } };
          try {
            chunk = JSON.parse(line) as { message?: { content?: string } };
          } catch {
            continue;
          }

          const content = chunk.message?.content;
          if (content) {
            yield { type: "delta", text: content };
          }
        }
      }
    } catch {
      yield { type: "error", message: "The connection to Ollama was interrupted." };
      yield { type: "done", available: false, model, source: "interrupted" };
      return;
    }

    yield { type: "done", available: true, model, source: "ollama" };
  },
};
