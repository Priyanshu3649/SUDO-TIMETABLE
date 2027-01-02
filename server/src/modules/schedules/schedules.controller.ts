import type { Request, RequestHandler } from "express";

import {
  databaseIdSchema,
  scheduleCreateSchema,
  scheduleListQuerySchema,
  scheduleUpdateSchema,
} from "../../database/database.schemas.js";
import { ApiError } from "../../utils/api-error.js";
import { asyncHandler } from "../../utils/async-handler.js";
import { sendData } from "../../utils/http-response.js";
import {
  getSchoolScopeFromRequest,
  resolveWorkspaceRole,
  type SchoolScope,
} from "../../utils/school-scope.js";
import { schedulesService } from "./schedules.service.js";

const getActor = async (request: Request, scope: SchoolScope) => {
  if (!request.auth || request.auth.role === "Visitor") {
    throw new ApiError(401, "AUTH_REQUIRED", "Authentication is required.");
  }

  return {
    email: request.auth.email,
    role: await resolveWorkspaceRole({
      schoolId: scope.schoolId,
      userId: request.auth.userId,
    }),
    userId: request.auth.userId,
  };
};

export const listSchedulesController: RequestHandler = asyncHandler(
  async (request, response) => {
    const query = scheduleListQuerySchema.parse(request.query);
    const schedules = await schedulesService.listSchedules(
      query,
      getSchoolScopeFromRequest(request),
      request.auth ? { userId: request.auth.userId, role: request.auth.role } : undefined,
    );

    sendData(response, request, schedules);
  },
);

export const getScheduleController: RequestHandler = asyncHandler(
  async (request, response) => {
    const scheduleId = databaseIdSchema.parse(request.params.id);
    const schedule = await schedulesService.getSchedule(
      scheduleId,
      getSchoolScopeFromRequest(request),
    );

    sendData(response, request, schedule);
  },
);

export const createScheduleController: RequestHandler = asyncHandler(
  async (request, response) => {
    const scope = getSchoolScopeFromRequest(request);
    const actor = await getActor(request, scope);
    // `doubleBlock` is a transport-only hint (Lab/Sports double lecture); strip it
    // before the strict schema parse and forward it to the service.
    const { doubleBlock, ...body } = (request.body ?? {}) as Record<string, unknown>;
    const input = scheduleCreateSchema.parse(body);
    const schedule = await schedulesService.createSchedule(actor, input, scope, {
      doubleBlock: doubleBlock === true,
    });

    sendData(response, request, schedule, 201);
  },
);

export const updateScheduleController: RequestHandler = asyncHandler(
  async (request, response) => {
    const scope = getSchoolScopeFromRequest(request);
    const actor = await getActor(request, scope);
    const scheduleId = databaseIdSchema.parse(request.params.id);
    const input = scheduleUpdateSchema.parse(request.body);
    const schedule = await schedulesService.updateSchedule(
      actor,
      scheduleId,
      input,
      scope,
    );

    sendData(response, request, schedule);
  },
);

export const deleteScheduleController: RequestHandler = asyncHandler(
  async (request, response) => {
    const scope = getSchoolScopeFromRequest(request);
    const actor = await getActor(request, scope);
    const scheduleId = databaseIdSchema.parse(request.params.id);
    const unlock =
      (request.body as { isLocked?: boolean } | undefined)?.isLocked === false;
    const result = await schedulesService.deleteSchedule(
      actor,
      scheduleId,
      scope,
      { unlock },
    );

    sendData(response, request, result);
  },
);
