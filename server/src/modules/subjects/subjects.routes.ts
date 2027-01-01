import { Router } from "express";

import { requireAuth } from "../../middleware/auth.middleware.js";
import { requirePermission } from "../../middleware/permission.middleware.js";
import {
  createSubjectController,
  deleteSubjectController,
  listSubjectsController,
  updateSubjectController,
} from "./subjects.controller.js";

export const subjectsRouter = Router();

subjectsRouter.get("/", listSubjectsController);
subjectsRouter.post("/", requireAuth, requirePermission("subjects", "create"), createSubjectController);
subjectsRouter.put("/:subjectId", requireAuth, requirePermission("subjects", "edit"), updateSubjectController);
subjectsRouter.delete("/:subjectId", requireAuth, requirePermission("subjects", "delete"), deleteSubjectController);
