import type { RequestHandler } from "express";
import { z } from "zod";

import { asyncHandler } from "../../utils/async-handler.js";
import { sendData } from "../../utils/http-response.js";
import { getSchoolScopeFromRequest } from "../../utils/school-scope.js";
import {
  bellScheduleCreateSchema,
  bellScheduleUpdateSchema,
  bellSchedulesService,
  timeBlockCreateSchema,
  timeBlockUpdateSchema,
} from "./bell-schedules.service.js";

export const listBellSchedulesController: RequestHandler = asyncHandler(async (req, res) => {
  const data = await bellSchedulesService.list(getSchoolScopeFromRequest(req));
  sendData(res, req, data);
});

export const getBellScheduleController: RequestHandler = asyncHandler(async (req, res) => {
  const data = await bellSchedulesService.get(req.params.id!, getSchoolScopeFromRequest(req));
  sendData(res, req, data);
});

export const createBellScheduleController: RequestHandler = asyncHandler(async (req, res) => {
  const input = bellScheduleCreateSchema.parse(req.body);
  const data = await bellSchedulesService.create(input, getSchoolScopeFromRequest(req));
  sendData(res, req, data, 201);
});

export const updateBellScheduleController: RequestHandler = asyncHandler(async (req, res) => {
  const input = bellScheduleUpdateSchema.parse(req.body);
  const data = await bellSchedulesService.update(req.params.id!, input, getSchoolScopeFromRequest(req));
  sendData(res, req, data);
});

export const deleteBellScheduleController: RequestHandler = asyncHandler(async (req, res) => {
  const data = await bellSchedulesService.delete(req.params.id!, getSchoolScopeFromRequest(req));
  sendData(res, req, data);
});

export const addTimeBlockController: RequestHandler = asyncHandler(async (req, res) => {
  const input = timeBlockCreateSchema.parse(req.body);
  const data = await bellSchedulesService.addTimeBlock(req.params.id!, input, getSchoolScopeFromRequest(req));
  sendData(res, req, data, 201);
});

export const updateTimeBlockController: RequestHandler = asyncHandler(async (req, res) => {
  const input = timeBlockUpdateSchema.parse(req.body);
  const data = await bellSchedulesService.updateTimeBlock(
    req.params.blockId!,
    req.params.id!,
    input,
    getSchoolScopeFromRequest(req),
  );
  sendData(res, req, data);
});

export const deleteTimeBlockController: RequestHandler = asyncHandler(async (req, res) => {
  const data = await bellSchedulesService.deleteTimeBlock(
    req.params.blockId!,
    req.params.id!,
    getSchoolScopeFromRequest(req),
  );
  sendData(res, req, data);
});

export const reorderTimeBlocksController: RequestHandler = asyncHandler(async (req, res) => {
  const schema = z.object({
    blocks: z.array(z.object({ id: z.string().uuid(), sortOrder: z.number().int().min(0) })),
  });
  const { blocks } = schema.parse(req.body);
  const data = await bellSchedulesService.reorderTimeBlocks(
    req.params.id!,
    blocks,
    getSchoolScopeFromRequest(req),
  );
  sendData(res, req, data);
});

export const cloneBellScheduleController: RequestHandler = asyncHandler(async (req, res) => {
  const schema = z.object({ name: z.string().trim().min(1).max(120) });
  const { name } = schema.parse(req.body);
  const data = await bellSchedulesService.clone(req.params.id!, name, getSchoolScopeFromRequest(req));
  sendData(res, req, data, 201);
});

export const syncFromTimeSlotsController: RequestHandler = asyncHandler(async (req, res) => {
  const data = await bellSchedulesService.syncFromTimeSlots(req.params.id!, getSchoolScopeFromRequest(req));
  sendData(res, req, data);
});
