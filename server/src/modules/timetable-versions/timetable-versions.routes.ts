import { requireAuth } from "../../middleware/auth.middleware.js";
import { Router } from "express";
import {
  cloneVersionController,
  createVersionController,
  listVersionsController,
  transitionVersionController,
} from "./timetable-versions.controller.js";

export const timetableVersionsRouter = Router();

timetableVersionsRouter.get("/", requireAuth, listVersionsController);
timetableVersionsRouter.post("/", requireAuth, createVersionController);
timetableVersionsRouter.post("/:id/transition", requireAuth, transitionVersionController);
timetableVersionsRouter.post("/:id/clone", requireAuth, cloneVersionController);
