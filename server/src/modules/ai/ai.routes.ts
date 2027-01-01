import { Router } from "express";

import { authenticateJwtMiddleware } from "../../middleware/auth.middleware.js";
import { getSchoolScopeFromRequest } from "../../utils/school-scope.js";
import { aiAskSchema, aiService, aiToolRequestSchema } from "./ai.service.js";

export const aiRouter = Router();

aiRouter.use(authenticateJwtMiddleware);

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
