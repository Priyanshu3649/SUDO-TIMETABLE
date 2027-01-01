import { requireAuth } from "../../middleware/auth.middleware.js";
import { Router } from "express";
import {
  addTimeBlockController,
  cloneBellScheduleController,
  createBellScheduleController,
  deleteBellScheduleController,
  deleteTimeBlockController,
  getBellScheduleController,
  listBellSchedulesController,
  reorderTimeBlocksController,
  syncFromTimeSlotsController,
  updateBellScheduleController,
  updateTimeBlockController,
} from "./bell-schedules.controller.js";

export const bellSchedulesRouter = Router();

bellSchedulesRouter.get("/", requireAuth, listBellSchedulesController);
bellSchedulesRouter.post("/", requireAuth, createBellScheduleController);
bellSchedulesRouter.get("/:id", requireAuth, getBellScheduleController);
bellSchedulesRouter.put("/:id", requireAuth, updateBellScheduleController);
bellSchedulesRouter.delete("/:id", requireAuth, deleteBellScheduleController);
bellSchedulesRouter.post("/:id/clone", requireAuth, cloneBellScheduleController);
bellSchedulesRouter.post("/:id/sync-from-timeslots", requireAuth, syncFromTimeSlotsController);
bellSchedulesRouter.post("/:id/time-blocks", requireAuth, addTimeBlockController);
bellSchedulesRouter.put("/:id/time-blocks/reorder", requireAuth, reorderTimeBlocksController);
bellSchedulesRouter.put("/:id/time-blocks/:blockId", requireAuth, updateTimeBlockController);
bellSchedulesRouter.delete("/:id/time-blocks/:blockId", requireAuth, deleteTimeBlockController);
