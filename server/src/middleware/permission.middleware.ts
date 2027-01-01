import type { RequestHandler } from "express";

import { getPrisma } from "../config/prisma.js";
import { ApiError } from "../utils/api-error.js";
import { getSchoolScopeFromRequest } from "../utils/school-scope.js";

/**
 * Granular permission actions used by the RBAC override matrix.
 */
export type PermissionAction =
  | "view"
  | "create"
  | "edit"
  | "delete"
  | "approve"
  | "publish"
  | "export";

const readOverrideActions = (raw: unknown): Partial<Record<PermissionAction, boolean>> => {
  if (!raw || typeof raw !== "object") {
    return {};
  }

  return raw as Partial<Record<PermissionAction, boolean>>;
};

/**
 * Enforces per-user, per-module RBAC overrides stored in `RbacOverride`.
 *
 * Semantics (tri-state, using an absent key to represent "Inherit"):
 *  - `actions[action] === true`  → explicit **Allow** (bypasses the route role guard).
 *  - `actions[action] === false` → explicit **Deny** (403, even if the role would allow).
 *  - key absent / no override    → **Inherit** (request continues to the route's role guard).
 *
 * Must be placed after `requireAuth`/`authenticateJwtMiddleware` so `request.auth` is set.
 */
export const requirePermission =
  (module: string, action: PermissionAction): RequestHandler =>
  async (request, _response, next) => {
    try {
      if (!request.auth) {
        next(new ApiError(401, "AUTH_REQUIRED", "Authentication is required."));
        return;
      }

      const prisma = await getPrisma();
      const scope = getSchoolScopeFromRequest(request);

      const override = await prisma.rbacOverride.findUnique({
        where: { userId_module: { userId: request.auth.userId, module } },
      });

      // Override rows are school-scoped; ignore overrides belonging to a different tenant.
      if (override?.schoolId && scope.schoolId && override.schoolId !== scope.schoolId) {
        next();
        return;
      }

      const actions = readOverrideActions(override?.actions);
      const decision = actions[action];

      if (decision === false) {
        next(
          new ApiError(
            403,
            "PERMISSION_DENIED",
            `You do not have ${action} permission for ${module}.`,
          ),
        );
        return;
      }

      // Explicit allow or inherit → continue (inherit still passes through the route role guard).
      next();
    } catch (error) {
      next(error);
    }
  };
