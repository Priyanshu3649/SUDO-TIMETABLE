import type { NextFunction, Request, Response } from "express";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { getPrisma } from "../config/prisma.js";
import { ApiError } from "../utils/api-error.js";
import { requirePermission } from "./permission.middleware.js";

vi.mock("../config/prisma.js", () => ({
  getPrisma: vi.fn(),
}));

const mockedGetPrisma = vi.mocked(getPrisma);

const userId = "11111111-1111-4111-8111-111111111111";

const buildRequest = (options: { auth?: Request["auth"] | null; schoolId?: string } = {}): Request => {
  const auth =
    options.auth === undefined
      ? { email: "admin@example.com", role: "SchoolAdmin", userId }
      : options.auth;
  const request = {
    auth,
    header: (() => options.schoolId) as Request["header"],
  };

  return request as unknown as Request;
};

const run = async (
  handler: ReturnType<typeof requirePermission>,
  request: Request,
): Promise<ReturnType<typeof vi.fn>> => {
  const nextSpy = vi.fn();
  const next = nextSpy as unknown as NextFunction;
  const response = {} as Response;

  await handler(request, response, next);

  return nextSpy;
};

describe("requirePermission", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("allows the request when no override exists (Inherit)", async () => {
    mockedGetPrisma.mockResolvedValue({
      rbacOverride: { findUnique: vi.fn().mockResolvedValue(null) },
    } as never);

    const next = await run(requirePermission("departments", "edit"), buildRequest());

    expect(next).toHaveBeenCalledWith();
  });

  it("denies the request when the override explicitly sets the action to false (Deny)", async () => {
    mockedGetPrisma.mockResolvedValue({
      rbacOverride: {
        findUnique: vi
          .fn()
          .mockResolvedValue({ actions: { edit: false }, module: "departments", schoolId: null }),
      },
    } as never);

    const next = await run(requirePermission("departments", "edit"), buildRequest());
    const error = next.mock.calls[0]?.[0] as unknown as ApiError;

    expect(error).toBeInstanceOf(ApiError);
    expect(error.statusCode).toBe(403);
    expect(error.code).toBe("PERMISSION_DENIED");
  });

  it("allows the request when the override explicitly sets the action to true (Allow)", async () => {
    mockedGetPrisma.mockResolvedValue({
      rbacOverride: {
        findUnique: vi
          .fn()
          .mockResolvedValue({ actions: { edit: true }, module: "departments", schoolId: null }),
      },
    } as never);

    const next = await run(requirePermission("departments", "edit"), buildRequest());

    expect(next).toHaveBeenCalledWith();
  });

  it("inherits (allows) when the override omits the requested action", async () => {
    mockedGetPrisma.mockResolvedValue({
      rbacOverride: {
        findUnique: vi
          .fn()
          .mockResolvedValue({ actions: { view: false }, module: "departments", schoolId: null }),
      },
    } as never);

    const next = await run(requirePermission("departments", "edit"), buildRequest());

    expect(next).toHaveBeenCalledWith();
  });

  it("ignores overrides belonging to a different school tenant", async () => {
    mockedGetPrisma.mockResolvedValue({
      rbacOverride: {
        findUnique: vi.fn().mockResolvedValue({
          actions: { edit: false },
          module: "departments",
          schoolId: "22222222-2222-4222-8222-222222222222",
        }),
      },
    } as never);

    const next = await run(
      requirePermission("departments", "edit"),
      buildRequest({ schoolId: "33333333-3333-4333-8333-333333333333" }),
    );

    expect(next).toHaveBeenCalledWith();
  });

  it("requires authentication", async () => {
    const next = await run(
      requirePermission("departments", "edit"),
      buildRequest({ auth: null }),
    );
    const error = next.mock.calls[0]?.[0] as unknown as ApiError;

    expect(error.statusCode).toBe(401);
  });
});
