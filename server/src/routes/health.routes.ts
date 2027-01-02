import { Router } from "express";

import { env } from "../config/env.js";
import { getPrisma } from "../config/prisma.js";
import { redisCache } from "../config/redis.js";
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
    redis: redisCache.isConfigured() ? (redisCache.isConnected() ? "connected" : "fallback") : "in-memory",
  });
});

healthRouter.get("/ready", async (request, response) => {
  try {
    const prisma = await getPrisma();
    await prisma.$queryRawUnsafe("SELECT 1");

    const solverUrl = process.env.SOLVER_URL?.trim() || "http://127.0.0.1:8001";
    let solverStatus: "ok" | "unreachable" = "unreachable";
    try {
      const res = await fetch(`${solverUrl}/health`, { signal: AbortSignal.timeout(1500) });
      if (res.ok) solverStatus = "ok";
    } catch {
      solverStatus = "unreachable";
    }

    sendData(response, request, {
      status: "ready",
      database: "ok",
      redis: redisCache.isConfigured() ? (redisCache.isConnected() ? "ok" : "fallback") : "in-memory",
      solver: solverStatus,
    });
  } catch {
    response.status(503).json({
      error: { code: "DB_UNAVAILABLE", message: "Database readiness check failed." },
    });
  }
});
