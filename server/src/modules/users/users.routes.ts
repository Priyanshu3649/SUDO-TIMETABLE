import { Router } from "express";
import { z } from "zod";

import { getPrisma } from "../../config/prisma.js";
import { requireAuth, requireSuperAdmin } from "../../middleware/auth.middleware.js";
import { ApiError } from "../../utils/api-error.js";
import { listUsersController } from "./users.controller.js";

export const usersRouter = Router();

usersRouter.get("/", listUsersController);

usersRouter.patch("/:id/status", requireAuth, requireSuperAdmin, async (req, res, next) => {
  try {
    const { isActive } = z.object({ isActive: z.boolean() }).parse(req.body);
    const targetId = req.params.id!;
    if (req.auth?.userId === targetId && !isActive) {
      throw new ApiError(400, "SELF_SUSPEND_FORBIDDEN", "You cannot suspend your own account.");
    }
    const prisma = await getPrisma();
    const user = await prisma.user.update({
      where: { id: targetId },
      data: { isActive },
      select: { id: true, email: true, name: true, role: true, isActive: true },
    });
    if (!isActive) {
      await prisma.refreshToken.updateMany({
        where: { userId: targetId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    res.json({ data: user });
  } catch (e) {
    next(e);
  }
});
