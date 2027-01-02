import { randomUUID } from "node:crypto";
import { z } from "zod";

import { getPrisma } from "../../config/prisma.js";
import { ApiError } from "../../utils/api-error.js";
import type { SchoolScope } from "../../utils/school-scope.js";
import {
  getGroundedToolsForRole,
  getRoleTier,
  runGroundedTool,
} from "./ai.grounded-tools.js";
import {
  getActiveAiProvider,
  isAiEnabled,
  type AiChatMessage,
} from "./ai.providers.js";

export const aiChatSchema = z.object({
  message: z.string().trim().min(1, "Message is required").max(2000),
  conversationId: z.string().trim().min(1).max(120).optional(),
  language: z.string().trim().max(24).optional(),
  voiceMode: z.boolean().optional(),
});

export interface ConversationMessage {
  role: "user" | "assistant";
  content: string;
  createdAt: string;
  sources?: Array<{ type: "database"; description: string; count?: number }>;
}

interface StoredConversation {
  id: string;
  userId: string;
  schoolId: string | null;
  messages: ConversationMessage[];
  updatedAt: string;
}

const MAX_HISTORY_MESSAGES = 12;
const conversations = new Map<string, StoredConversation>();

export function getSuggestionsForRole(role: string): string[] {
  const tier = getRoleTier(role);
  if (tier === "platform") {
    return [
      "How many schools are registered on the platform?",
      "Show school-wise teacher and student statistics.",
      "How many teachers are registered in my active school?",
      "Which teachers have the highest teaching workload?",
    ];
  }
  if (tier === "school_admin") {
    if (role === "SchoolOwner") {
      return [
        "How many teachers are registered in my school?",
        "Give me an overview of my school.",
        "Which teachers are absent today?",
        "Which teachers have the highest teaching workload?",
      ];
    }
    return [
      "Show today's substitutions.",
      "Which teachers have overlapping lectures?",
      "Show pending timetable requests.",
      "What is the timetable for Class 11A?",
    ];
  }
  if (tier === "personal") {
    return [
      "Show my teaching timetable.",
      "What is my weekly teaching workload?",
      "Show my pending schedule requests.",
    ];
  }
  return [];
}

function getOrCreateConversation(
  userId: string,
  schoolId: string | null,
  conversationId?: string,
): StoredConversation {
  if (conversationId) {
    const existing = conversations.get(conversationId);
    if (!existing) {
      throw new ApiError(404, "CONVERSATION_NOT_FOUND", "Conversation was not found.");
    }
    if (existing.userId !== userId || existing.schoolId !== schoolId) {
      throw new ApiError(403, "AI_FORBIDDEN", "You do not have permission to access this conversation.");
    }
    return existing;
  }
  const id = randomUUID();
  const created: StoredConversation = {
    id,
    userId,
    schoolId,
    messages: [],
    updatedAt: new Date().toISOString(),
  };
  conversations.set(id, created);
  return created;
}

export const aiOrchestrator = {
  getStatus: async () => {
    if (!isAiEnabled()) {
      return { enabled: false, available: false, provider: "none", model: "", reason: "AI_ENABLED=false" };
    }
    const provider = getActiveAiProvider();
    const status = await provider.checkAvailability();
    return { enabled: true, ...status };
  },

  getHistory: (userId: string, schoolId: string | null, conversationId?: string) => {
    if (conversationId) {
      const conv = conversations.get(conversationId);
      if (!conv) return { conversationId, messages: [] };
      if (conv.userId !== userId || conv.schoolId !== schoolId) {
        throw new ApiError(403, "AI_FORBIDDEN", "You do not have permission to access this conversation.");
      }
      return { conversationId: conv.id, messages: conv.messages };
    }
    const userConvs = [...conversations.values()]
      .filter((c) => c.userId === userId && c.schoolId === schoolId)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    const latest = userConvs[0];
    return {
      conversationId: latest?.id ?? null,
      messages: latest?.messages ?? [],
    };
  },

  clearHistory: (userId: string, schoolId: string | null, conversationId?: string) => {
    if (conversationId) {
      const conv = conversations.get(conversationId);
      if (!conv) return { cleared: 0 };
      if (conv.userId !== userId || conv.schoolId !== schoolId) {
        throw new ApiError(403, "AI_FORBIDDEN", "You do not have permission to delete this conversation.");
      }
      conversations.delete(conversationId);
      return { cleared: 1 };
    }
    let cleared = 0;
    for (const [id, conv] of conversations) {
      if (conv.userId === userId && conv.schoolId === schoolId) {
        conversations.delete(id);
        cleared += 1;
      }
    }
    return { cleared };
  },

  chat: async ({
    message,
    conversationId,
    language,
    voiceMode,
    userId,
    role,
    scope,
  }: {
    message: string;
    conversationId?: string;
    language?: string;
    voiceMode?: boolean;
    userId: string;
    role: string;
    scope: SchoolScope;
  }) => {
    if (!isAiEnabled()) {
      throw new ApiError(503, "AI_DISABLED", "AI Assistant is currently disabled.");
    }

    const tier = getRoleTier(role);
    if (tier === "restricted") {
      throw new ApiError(403, "AI_FORBIDDEN", "You do not have permission to access this information.");
    }

    const provider = getActiveAiProvider();
    const availability = await provider.checkAvailability();
    if (!availability.available) {
      throw new ApiError(
        503,
        "AI_PROVIDER_UNAVAILABLE",
        availability.reason ?? `Selected AI provider (${provider.name}) is unavailable.`,
      );
    }

    const conv = getOrCreateConversation(userId, scope.schoolId, conversationId);
    const allowedTools = getGroundedToolsForRole(role);
    const toolDefs = allowedTools.map((t) => t.definition);

    const systemPrompt = [
      "You are the SUDO TIMETABLE AI Assistant.",
      `Authenticated user role: ${role} (access tier: ${tier}).`,
      "CRITICAL RULES:",
      "1. The MySQL database (via the provided tools) is the ONLY source of truth.",
      "2. NEVER invent teachers, classes, counts, schedules, or statistics.",
      "3. Always call the appropriate database tool(s) before answering data questions.",
      "4. If a tool returns 0 records or insufficient data, state clearly: \"I couldn't find any matching records in your school's database.\"",
      "5. If the user asks for data, navigation, or an action outside their role or permission scope, reply: \"Sorry, you don't have the permission.\"",
      "6. If the user asks unrelated general internet trivia, politely explain that you only answer questions about SUDO Timetable data.",
      "7. Format lists and timetables cleanly in Markdown.",
      language && language !== "auto"
        ? `8. LANGUAGE REQUIREMENT: Reply strictly in the language/locale "${language}".`
        : "8. LANGUAGE REQUIREMENT: Detect the language of the user's message (e.g. English, Hindi, Hinglish, Assamese, Bengali, Tamil, etc.) and reply in that EXACT same language.",
      ...(voiceMode
        ? ["9. VOICE MODE: Keep the reply concise, natural, and conversational for spoken audio (avoid raw UUIDs or wide tables)."]
        : []),
    ].join("\n");

    const historyMessages: AiChatMessage[] = conv.messages
      .slice(-MAX_HISTORY_MESSAGES)
      .map((m) => ({ role: m.role, content: m.content }));

    const workingMessages: AiChatMessage[] = [
      ...historyMessages,
      { role: "user", content: message },
    ];

    const sources: Array<{ type: "database"; description: string; count?: number }> = [];
    const prisma = await getPrisma();
    let appliedPreferences: Record<string, unknown> | undefined;
    let navigationTarget: string | undefined;
    let finalText = "";
    let usedModel = availability.model;

    for (let step = 0; step < 3; step += 1) {
      const resp = await provider.generateWithTools({
        systemPrompt,
        messages: workingMessages,
        tools: toolDefs,
      });
      usedModel = resp.model;

      if (resp.toolCalls.length === 0) {
        finalText = resp.text?.trim() || "The available database records are insufficient to answer this question accurately.";
        break;
      }

      workingMessages.push({
        role: "assistant",
        content: "",
        assistantToolCalls: resp.toolCalls,
      });

      for (const tc of resp.toolCalls) {
        let toolResult: unknown;
        let succeeded = true;
        try {
          toolResult = await runGroundedTool(tc.name, tc.arguments, { userId, role, scope });
          sources.push({ type: "database", description: tc.name });
          if (
            tc.name === "customizeMyWorkspace" &&
            toolResult &&
            typeof toolResult === "object" &&
            "preferences" in toolResult
          ) {
            appliedPreferences = (toolResult as { preferences: Record<string, unknown> }).preferences;
          }
          if (
            tc.name === "navigateToPage" &&
            toolResult &&
            typeof toolResult === "object" &&
            "navigationTarget" in toolResult
          ) {
            navigationTarget = String((toolResult as { navigationTarget: string }).navigationTarget);
          }
        } catch (err) {
          succeeded = false;
          toolResult = {
            error: err instanceof Error ? err.message : "Tool execution failed.",
          };
        }

        await prisma.aiExecutionLog
          .create({
            data: {
              schoolId: scope.schoolId,
              userId,
              toolName: tc.name,
              succeeded,
            },
          })
          .catch(() => {});

        workingMessages.push({
          role: "tool",
          toolName: tc.name,
          toolCallId: tc.id,
          content: JSON.stringify(toolResult),
        });
      }
    }

    if (!finalText) {
      const synth = await provider.generateResponse({
        systemPrompt,
        messages: workingMessages,
      });
      finalText = synth.text.trim() || "I couldn't find any matching records in your school's database.";
      usedModel = synth.model;
    }

    const now = new Date().toISOString();
    conv.messages.push(
      { role: "user", content: message, createdAt: now },
      { role: "assistant", content: finalText, createdAt: now, sources },
    );
    if (conv.messages.length > MAX_HISTORY_MESSAGES * 2) {
      conv.messages = conv.messages.slice(-MAX_HISTORY_MESSAGES * 2);
    }
    conv.updatedAt = now;

    const hasDevanagari = /[\u0900-\u097F]/.test(finalText);
    const hasBengaliAssamese = /[\u0980-\u09FF]/.test(finalText);
    const detectedLanguage =
      language && language !== "auto"
        ? language
        : hasDevanagari
          ? "hi-IN"
          : hasBengaliAssamese
            ? "bn-IN"
            : "en-IN";

    return {
      answer: finalText,
      conversationId: conv.id,
      provider: provider.name,
      model: usedModel,
      detectedLanguage,
      sources,
      ...(appliedPreferences !== undefined ? { appliedPreferences } : {}),
      ...(navigationTarget !== undefined ? { navigationTarget } : {}),
    };
  },
};
