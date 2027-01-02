import type { NextFunction, Request, Response } from "express";
import morgan from "morgan";

import { env } from "../config/env.js";
import { recordRequestLatency } from "../utils/resilience.js";

const morganMiddleware = morgan(
  env.NODE_ENV === "production" ? "combined" : "dev",
);

export const loggingMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction,
): void => {
  const start = performance.now();
  res.on("finish", () => {
    const durationMs = performance.now() - start;
    recordRequestLatency(durationMs);
    if (env.NODE_ENV === "production") {
      console.info(
        JSON.stringify({
          level: res.statusCode >= 500 ? "error" : "info",
          method: req.method,
          path: req.originalUrl,
          status: res.statusCode,
          durationMs: Math.round(durationMs * 100) / 100,
          requestId: req.requestId ?? null,
        }),
      );
    }
  });
  morganMiddleware(req, res, next);
};
