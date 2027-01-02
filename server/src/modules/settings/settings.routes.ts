import { Router } from "express";
import { z } from "zod";

import { requireAdmin, requireAuth } from "../../middleware/auth.middleware.js";
import { readFeatureFlags, updateFeatureFlags } from "./feature-flags.js";
import {
  getSchoolSettingsController,
  updateSchoolSettingsController,
} from "./settings.controller.js";

export const settingsRouter = Router();

settingsRouter.get("/school", requireAuth, getSchoolSettingsController);
settingsRouter.put("/school", requireAuth, updateSchoolSettingsController);

settingsRouter.get("/feature-flags", requireAuth, (_req, res) => {
  res.json({ data: readFeatureFlags() });
});

settingsRouter.patch("/feature-flags", requireAuth, requireAdmin, (req, res, next) => {
  try {
    const patch = z
      .object({
        aiAssistant: z.boolean().optional(),
        voiceAssistant: z.boolean().optional(),
        twoFactorAuth: z.boolean().optional(),
        setupReadiness: z.boolean().optional(),
        commandPalette: z.boolean().optional(),
      })
      .parse(req.body);
    res.json({ data: updateFeatureFlags(patch) });
  } catch (e) {
    next(e);
  }
});
