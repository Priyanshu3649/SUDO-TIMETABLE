import { requireAdmin, requireAuth } from "../../middleware/auth.middleware.js";
import { Router } from "express";
import {
  createController,
  deleteController,
  listAllController,
  listByClassController,
  listByTeacherController,
  updateController,
} from "./teacher-assignments.controller.js";

export const teacherAssignmentsRouter = Router();

teacherAssignmentsRouter.get("/", requireAuth, listAllController);
teacherAssignmentsRouter.get("/teacher/:teacherId", requireAuth, listByTeacherController);
teacherAssignmentsRouter.get("/class/:classId", requireAuth, listByClassController);
teacherAssignmentsRouter.post("/", requireAdmin, createController);
teacherAssignmentsRouter.put("/:id", requireAdmin, updateController);
teacherAssignmentsRouter.delete("/:id", requireAdmin, deleteController);
