import type { RequestHandler } from "express";
import { z } from "zod";

import { ApiError } from "../../utils/api-error.js";
import { asyncHandler } from "../../utils/async-handler.js";
import { sendData } from "../../utils/http-response.js";
import { getSchoolScopeFromRequest } from "../../utils/school-scope.js";
import {
  timetableVersionCreateSchema,
  timetableVersionsService,
} from "./timetable-versions.service.js";

export const listVersionsController: RequestHandler = asyncHandler(async (req, res) => {
  const classId = typeof req.query.classId === "string" ? req.query.classId : undefined;
  const academicYear =
    typeof req.query.academicYear === "string" ? req.query.academicYear : undefined;
  const data = await timetableVersionsService.list(
    getSchoolScopeFromRequest(req),
    classId,
    academicYear,
  );
  sendData(res, req, data);
});

export const createVersionController: RequestHandler = asyncHandler(async (req, res) => {
  const input = timetableVersionCreateSchema.parse(req.body);
  const data = await timetableVersionsService.create(input, getSchoolScopeFromRequest(req));
  sendData(res, req, data, 201);
});

export const transitionVersionController: RequestHandler = asyncHandler(async (req, res) => {
  if (!req.auth) throw new ApiError(401, "AUTH_REQUIRED", "Authentication required.");
  const { action } = z
    .object({ action: z.enum(["submit", "approve", "publish", "archive", "revert"]) })
    .parse(req.body);
  const data = await timetableVersionsService.transition(
    req.params.id!,
    action,
    req.auth.userId,
    getSchoolScopeFromRequest(req),
  );
  sendData(res, req, data);
});

export const cloneVersionController: RequestHandler = asyncHandler(async (req, res) => {
  const { name } = z.object({ name: z.string().trim().min(1).max(120) }).parse(req.body);
  const data = await timetableVersionsService.clone(
    req.params.id!,
    name,
    getSchoolScopeFromRequest(req),
  );
  sendData(res, req, data, 201);
});
