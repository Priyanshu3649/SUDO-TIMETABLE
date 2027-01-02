import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import passport from "passport";

import { createCorsOrigin } from "./config/client-origins.js";
import { configurePassport } from "./config/passport.js";
import { env } from "./config/env.js";
import { errorMiddleware } from "./middleware/error.middleware.js";
import { loggingMiddleware } from "./middleware/logging.middleware.js";
import { notFoundMiddleware } from "./middleware/not-found.middleware.js";
import { optionalJwtMiddleware } from "./middleware/auth.middleware.js";
import { requestContextMiddleware } from "./middleware/request-context.middleware.js";
import { apiRateLimiter, csrfProtectionMiddleware, sanitizeInputMiddleware } from "./middleware/security.middleware.js";
import { apiRouter } from "./routes/index.js";
import { healthRouter } from "./routes/health.routes.js";

export const createApp = (): express.Express => {
  configurePassport();

  const app = express();

  app.set("trust proxy", 1);
  app.disable("x-powered-by");
  app.use(
    helmet({
      frameguard: { action: "deny" },
      referrerPolicy: { policy: "strict-origin-when-cross-origin" },
      hsts: env.NODE_ENV === "production" ? { maxAge: 31536000, includeSubDomains: true } : false,
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "https://accounts.google.com"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", "data:", "blob:", "https:"],
          connectSrc: ["'self'", "https:", "wss:", "ws:"],
          frameSrc: ["'self'", "https://accounts.google.com"],
          objectSrc: ["'none'"],
          baseUri: ["'self'"],
        },
      },
    }),
  );
  app.use((request, response, next) => {
    const isLongRunning = request.path.startsWith("/api/generator") || request.path.startsWith("/api/ai");
    const timeoutMs = isLongRunning ? 120_000 : 30_000;
    response.setTimeout(timeoutMs, () => {
      if (!response.headersSent) {
        response.status(504).json({ error: { code: "REQUEST_TIMEOUT", message: "Request timed out." } });
      }
    });
    next();
  });
  app.use(
    cors({
      origin: createCorsOrigin(env.CLIENT_ORIGINS),
      credentials: true,
    }),
  );
  app.use(express.json({ limit: "1mb" }));
  app.use(express.urlencoded({ extended: true, limit: "1mb" }));
  app.use(sanitizeInputMiddleware);
  app.use(cookieParser());
  app.use(csrfProtectionMiddleware);
  app.use(requestContextMiddleware);
  app.use(loggingMiddleware);
  app.use(passport.initialize());
  app.use(optionalJwtMiddleware);

  app.get("/", (_request, response) => {
    response.json({ name: "SUDO TIMETABLE API", status: "ok", health: "/health" });
  });
  app.use("/health", healthRouter);
  app.use("/api", apiRateLimiter, apiRouter);
  app.use(notFoundMiddleware);
  app.use(errorMiddleware);

  return app;
};
