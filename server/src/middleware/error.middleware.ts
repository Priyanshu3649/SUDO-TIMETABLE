import type { ApiFailure } from "@school-scheduler/shared";
import { Prisma } from "@prisma/client";
import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod";

import { env } from "../config/env.js";
import { ApiError } from "../utils/api-error.js";
import { createMeta } from "../utils/http-response.js";
import { recordServerError } from "../utils/resilience.js";

const toApiError = (error: unknown): ApiError => {
  if (error instanceof ApiError) {
    return error;
  }

  if (error instanceof ZodError) {
    return new ApiError(
      400,
      "VALIDATION_ERROR",
      "Request validation failed.",
      error.flatten(),
    );
  }

  if (error instanceof SyntaxError && "body" in error) {
    return new ApiError(400, "INVALID_JSON", "Malformed JSON request payload.");
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      return new ApiError(409, "DUPLICATE_RECORD", "A record with this unique value already exists.");
    }
    if (error.code === "P2025") {
      return new ApiError(404, "NOT_FOUND", "The requested record was not found.");
    }
    if (error.code === "P2003") {
      return new ApiError(400, "INVALID_REFERENCE", "Referenced record does not exist.");
    }
  }

  return new ApiError(500, "INTERNAL_SERVER_ERROR", "An unexpected error occurred.");
};

export const errorMiddleware: ErrorRequestHandler = (error, request, response, _next) => {
  const apiError = toApiError(error);
  if (apiError.statusCode >= 500) {
    const meta = createMeta(request);
    const msg = error instanceof Error ? error.message : String(error);
    recordServerError({
      requestId: meta.requestId ?? null,
      method: request.method,
      path: request.path,
      message: msg,
    });
    console.error("[error]", {
      requestId: meta.requestId,
      path: request.path,
      method: request.method,
      error: msg,
    });
  }
  const payload: ApiFailure = {
    error: {
      code: apiError.code,
      message: apiError.message,
      details: env.NODE_ENV === "production" ? undefined : apiError.details,
    },
    meta: createMeta(request),
  };

  response.status(apiError.statusCode).json(payload);
};
