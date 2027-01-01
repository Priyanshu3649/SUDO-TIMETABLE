import { Router } from "express";

import { requireAuth } from "../../middleware/auth.middleware.js";
import { requirePermission } from "../../middleware/permission.middleware.js";
import {
  createRoomController,
  deleteRoomController,
  listRoomsController,
  updateRoomController,
} from "./rooms.controller.js";

export const roomsRouter = Router();

roomsRouter.get("/", listRoomsController);
roomsRouter.post("/", requireAuth, requirePermission("rooms", "create"), createRoomController);
roomsRouter.put("/:roomId", requireAuth, requirePermission("rooms", "edit"), updateRoomController);
roomsRouter.delete("/:roomId", requireAuth, requirePermission("rooms", "delete"), deleteRoomController);
