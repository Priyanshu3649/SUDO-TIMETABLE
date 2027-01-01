import { Router } from "express";

import { requireAuth } from "../../middleware/auth.middleware.js";
import { requirePermission } from "../../middleware/permission.middleware.js";
import {
  createClassController,
  deleteClassController,
  listClassesController,
  updateClassController,
} from "./classes.controller.js";

export const classesRouter = Router();

classesRouter.get("/", listClassesController);
classesRouter.post("/", requireAuth, requirePermission("classes", "create"), createClassController);
classesRouter.put("/:classId", requireAuth, requirePermission("classes", "edit"), updateClassController);
classesRouter.delete("/:classId", requireAuth, requirePermission("classes", "delete"), deleteClassController);
