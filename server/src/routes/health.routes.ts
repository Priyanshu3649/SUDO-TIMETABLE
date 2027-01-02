import { Router } from "express";

import { env } from "../config/env.js";
import { getPrisma } from "../config/prisma.js";
import { sendData } from "../utils/http-response.js";
import { getLatencyMetrics, getRecentServerErrors } from "../utils/resilience.js";

export const healthRouter = Router();

healthRouter.get("/", (request, response) => {
  sendData(response, request, {
    status: "ok",
    environment: env.NODE_ENV,
    uptime: process.uptime(),
    latency: getLatencyMetrics(),
    recentErrorCount: getRecentServerErrors().length,
  });
});

healthRouter.get("/ready", async (request, response) => {
  try {
    const prisma = await getPrisma();
    await prisma.$queryRawUnsafe("SELECT 1");
    sendData(response, request, { status: "ready", database: "ok" });
  } catch {
    response.status(503).json({
      error: { code: "DB_UNAVAILABLE", message: "Database readiness check failed." },
    });
  }
});
