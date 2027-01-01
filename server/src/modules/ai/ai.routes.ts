import { Router } from "express";
import { z } from "zod";

import { authenticateJwtMiddleware } from "../../middleware/auth.middleware.js";
import { ApiError } from "../../utils/api-error.js";
import { sendData } from "../../utils/http-response.js";
import { getSchoolScopeFromRequest } from "../../utils/school-scope.js";
import {
  aiChatSchema,
  aiOrchestrator,
  getSuggestionsForRole,
} from "./ai.orchestrator.js";
import { GeminiProviderAdapter } from "./ai.providers.js";
import { aiAskSchema, aiService, aiToolRequestSchema } from "./ai.service.js";

export const aiRouter = Router();

aiRouter.use(authenticateJwtMiddleware);

aiRouter.get("/status", async (request, response, next) => {
  try {
    const status = await aiOrchestrator.getStatus();
    sendData(response, request, status);
  } catch (error) {
    next(error);
  }
});

aiRouter.get("/suggestions", (request, response) => {
  const role = request.auth?.role ?? "Teacher";
  sendData(response, request, { suggestions: getSuggestionsForRole(role), role });
});

aiRouter.get("/history", (request, response, next) => {
  try {
    if (!request.auth) throw new ApiError(401, "AUTH_REQUIRED", "Authentication required.");
    const scope = getSchoolScopeFromRequest(request);
    const conversationId =
      typeof request.query.conversationId === "string" ? request.query.conversationId : undefined;
    const data = aiOrchestrator.getHistory(request.auth.userId, scope.schoolId, conversationId);
    sendData(response, request, data);
  } catch (error) {
    next(error);
  }
});

aiRouter.delete("/history", (request, response, next) => {
  try {
    if (!request.auth) throw new ApiError(401, "AUTH_REQUIRED", "Authentication required.");
    const scope = getSchoolScopeFromRequest(request);
    const conversationId =
      typeof request.query.conversationId === "string" ? request.query.conversationId : undefined;
    const data = aiOrchestrator.clearHistory(request.auth.userId, scope.schoolId, conversationId);
    sendData(response, request, data);
  } catch (error) {
    next(error);
  }
});

aiRouter.post("/chat", async (request, response, next) => {
  try {
    if (!request.auth) throw new ApiError(401, "AUTH_REQUIRED", "Authentication required.");
    const body = aiChatSchema.parse(request.body);
    const scope = getSchoolScopeFromRequest(request);
    const result = await aiOrchestrator.chat({
      message: body.message,
      conversationId: body.conversationId,
      language: body.language,
      voiceMode: body.voiceMode,
      userId: request.auth.userId,
      role: request.auth.role,
      scope,
    });
    sendData(response, request, result);
  } catch (error) {
    next(error);
  }
});

aiRouter.post("/voice", async (request, response, next) => {
  try {
    if (!request.auth) throw new ApiError(401, "AUTH_REQUIRED", "Authentication required.");
    const body = z
      .object({
        audioBase64: z.string().min(10).max(900_000),
        mimeType: z.string().min(3).max(80).default("audio/webm"),
        conversationId: z.string().trim().min(1).max(120).optional(),
        language: z.string().trim().max(24).optional(),
      })
      .parse(request.body);

    const gemini = new GeminiProviderAdapter();
    const { transcript, detectedLanguage } = await gemini.transcribeAudio(
      body.audioBase64,
      body.mimeType.split(";")[0] ?? "audio/webm",
      body.language,
    );

    if (!transcript) {
      throw new ApiError(400, "EMPTY_AUDIO", "Could not hear any speech. Please speak clearly and try again.");
    }

    const scope = getSchoolScopeFromRequest(request);
    const result = await aiOrchestrator.chat({
      message: transcript,
      conversationId: body.conversationId,
      language: detectedLanguage,
      voiceMode: true,
      userId: request.auth.userId,
      role: request.auth.role,
      scope,
    });

    sendData(response, request, {
      transcript,
      ...result,
    });
  } catch (error) {
    next(error);
  }
});

aiRouter.post("/ask", async (request, response, next) => {
  try {
    const body = aiAskSchema.parse(request.body);
    const scope = getSchoolScopeFromRequest(request);

    response.setHeader("Content-Type", "text/event-stream");
    response.setHeader("Cache-Control", "no-cache, no-transform");
    response.setHeader("Connection", "keep-alive");
    response.setHeader("X-Accel-Buffering", "no");
    response.flushHeaders();

    for await (const event of aiService.streamAsk({
      context: body.context,
      prompt: body.prompt,
      role: request.auth?.role ?? "Teacher",
      schoolId: scope.schoolId,
    })) {
      response.write(`data: ${JSON.stringify(event)}\n\n`);
    }
    response.end();
  } catch (error) {
    // Once streaming has begun the status line is already sent, so surface the
    // failure as a stream event instead of handing it to the error middleware.
    if (response.headersSent) {
      response.write(`data: ${JSON.stringify({ type: "error", message: "The AI request failed." })}\n\n`);
      response.end();
      return;
    }
    next(error);
  }
});

aiRouter.post("/tools/:toolName", async (request, response, next) => {
  try {
    const toolName = request.params.toolName ?? "";
    const body = aiToolRequestSchema.parse(request.body ?? {});
    const scope = getSchoolScopeFromRequest(request);
    const result = await aiService.runTool({
      args: body.arguments,
      role: request.auth?.role ?? "Teacher",
      scope,
      toolName,
      userId: request.auth?.userId ?? "",
    });
    response.json({ data: result });
  } catch (error) {
    next(error);
  }
});
