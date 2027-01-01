import { requireAuth } from "../../middleware/auth.middleware.js";
import { Router } from "express";
import {
  cancelAbsenceController,
  createAbsenceController,
  getAbsenceController,
  getAffectedSchedulesController,
  listAbsencesController,
} from "./teacher-absences.controller.js";

export const teacherAbsencesRouter = Router();

teacherAbsencesRouter.get("/", requireAuth, listAbsencesController);
teacherAbsencesRouter.post("/", requireAuth, createAbsenceController);
teacherAbsencesRouter.get("/:id", requireAuth, getAbsenceController);
teacherAbsencesRouter.delete("/:id", requireAuth, cancelAbsenceController);
teacherAbsencesRouter.get("/:id/affected-schedules", requireAuth, getAffectedSchedulesController);
