import { Router } from "express";
import { z } from "zod";

import { getPrisma } from "../../config/prisma.js";
import { authenticateJwtMiddleware, requireAdmin } from "../../middleware/auth.middleware.js";
import { assertSameSchool, getSchoolScopeFromRequest } from "../../utils/school-scope.js";

export const rbacRouter = Router();
rbacRouter.use(authenticateJwtMiddleware, requireAdmin);

const permissionOverrideSchema = z.object({
  userId: z.string().min(1),
  module: z.string().min(1),
  menuVisible: z.boolean().optional(),
  mode: z.enum(["Allow", "Deny", "Inherit"]).optional(),
  // Tri-state: `true` = Allow, `false` = Deny, omitted key = Inherit.
  actions: z.object({
    view: z.boolean().optional(),
    create: z.boolean().optional(),
    edit: z.boolean().optional(),
    delete: z.boolean().optional(),
    approve: z.boolean().optional(),
    publish: z.boolean().optional(),
    export: z.boolean().optional(),
  }),
});

rbacRouter.get("/overrides", async (request, response, next) => {
  try {
    const prisma = await getPrisma();
    const scope = getSchoolScopeFromRequest(request);
    const data = await prisma.rbacOverride.findMany({
      where: scope.schoolId ? { schoolId: scope.schoolId } : {},
    });
    response.json({ data });
  } catch (error) {
    next(error);
  }
});

rbacRouter.put("/overrides", async (request, response, next) => {
  try {
    const payload = permissionOverrideSchema.parse(request.body);
    const prisma = await getPrisma();
    const scope = getSchoolScopeFromRequest(request);
    const existing = await prisma.rbacOverride.findUnique({
      where: { userId_module: { userId: payload.userId, module: payload.module } },
    });
    if (existing) {
      assertSameSchool(existing.schoolId, scope);
    }
    const data = await prisma.rbacOverride.upsert({
      where: { userId_module: { userId: payload.userId, module: payload.module } },
      update: {
        actions: payload.actions,
        schoolId: scope.schoolId,
        ...(payload.menuVisible !== undefined ? { menuVisible: payload.menuVisible } : {}),
        ...(payload.mode !== undefined ? { mode: payload.mode } : {}),
      },
      create: {
        schoolId: scope.schoolId,
        userId: payload.userId,
        module: payload.module,
        actions: payload.actions,
        menuVisible: payload.menuVisible ?? true,
        mode: payload.mode ?? "Allow",
      },
    });
    response.json({ data });
  } catch (error) {
    next(error);
  }
});

rbacRouter.post("/copy", async (request, response, next) => {
  try {
    const { fromUserId, toUserId } = z
      .object({ fromUserId: z.string().min(1), toUserId: z.string().min(1) })
      .parse(request.body);
    const prisma = await getPrisma();
    const scope = getSchoolScopeFromRequest(request);
    const sourceRows = await prisma.rbacOverride.findMany({
      where: { userId: fromUserId, ...(scope.schoolId ? { schoolId: scope.schoolId } : {}) },
    });
    for (const row of sourceRows) {
      await prisma.rbacOverride.upsert({
        where: { userId_module: { userId: toUserId, module: row.module } },
        update: {
          actions: row.actions as object,
          menuVisible: row.menuVisible,
          mode: row.mode,
          schoolId: scope.schoolId,
        },
        create: {
          schoolId: scope.schoolId,
          userId: toUserId,
          module: row.module,
          actions: row.actions as object,
          menuVisible: row.menuVisible,
          mode: row.mode,
        },
      });
    }
    response.json({ data: { copiedCount: sourceRows.length } });
  } catch (error) {
    next(error);
  }
});
