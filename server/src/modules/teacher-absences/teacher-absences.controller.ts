import type { RequestHandler } from "express";

import { ApiError } from "../../utils/api-error.js";
import { asyncHandler } from "../../utils/async-handler.js";
import { sendData } from "../../utils/http-response.js";
import { getSchoolScopeFromRequest } from "../../utils/school-scope.js";
import { absenceCreateSchema, teacherAbsencesService } from "./teacher-absences.service.js";

export const listAbsencesController: RequestHandler = asyncHandler(async (req, res) => {
  const date = typeof req.query.date === "string" ? req.query.date : undefined;
  const data = await teacherAbsencesService.list(
    getSchoolScopeFromRequest(req),
    date,
    req.auth ? { userId: req.auth.userId, role: req.auth.role } : undefined,
  );
  sendData(res, req, data);
});

export const getAbsenceController: RequestHandler = asyncHandler(async (req, res) => {
  const data = await teacherAbsencesService.get(req.params.id!, getSchoolScopeFromRequest(req));
  sendData(res, req, data);
});

export const createAbsenceController: RequestHandler = asyncHandler(async (req, res) => {
  if (!req.auth) throw new ApiError(401, "AUTH_REQUIRED", "Authentication required.");
  const input = absenceCreateSchema.parse(req.body);
  const data = await teacherAbsencesService.create(
    input,
    req.auth.userId,
    getSchoolScopeFromRequest(req),
  );
  sendData(res, req, data, 201);
});

export const cancelAbsenceController: RequestHandler = asyncHandler(async (req, res) => {
  const data = await teacherAbsencesService.cancel(req.params.id!, getSchoolScopeFromRequest(req));
  sendData(res, req, data);
});

export const getAffectedSchedulesController: RequestHandler = asyncHandler(async (req, res) => {
  const data = await teacherAbsencesService.findAffectedSchedules(
    req.params.id!,
    getSchoolScopeFromRequest(req),
  );
  sendData(res, req, data);
});
