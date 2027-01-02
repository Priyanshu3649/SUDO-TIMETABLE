import type { RequestHandler } from "express";
import { z } from "zod";

import { ApiError } from "../../utils/api-error.js";
import { asyncHandler } from "../../utils/async-handler.js";
import { sendData } from "../../utils/http-response.js";
import { getSchoolScopeFromRequest } from "../../utils/school-scope.js";
import { substitutionsService } from "./substitutions.service.js";

export const listByAbsenceController: RequestHandler = asyncHandler(async (req, res) => {
  const data = await substitutionsService.listByAbsence(req.params.absenceId!, getSchoolScopeFromRequest(req));
  sendData(res, req, data);
});

export const listByDateController: RequestHandler = asyncHandler(async (req, res) => {
  const date =
    typeof req.query.date === "string" ? req.query.date : new Date().toISOString().split("T")[0]!;
  const data = await substitutionsService.listByDate(
    date,
    getSchoolScopeFromRequest(req),
    req.auth ? { userId: req.auth.userId, role: req.auth.role } : undefined,
  );
  sendData(res, req, data);
});

export const generateForAbsenceController: RequestHandler = asyncHandler(async (req, res) => {
  if (!req.auth) throw new ApiError(401, "AUTH_REQUIRED", "Authentication required.");
  const { autoAssign } = z.object({ autoAssign: z.boolean().default(true) }).parse(req.body);
  const data = await substitutionsService.generateForAbsence(
    req.params.absenceId!,
    autoAssign,
    req.auth.userId,
    getSchoolScopeFromRequest(req),
  );
  sendData(res, req, data, 201);
});

export const assignController: RequestHandler = asyncHandler(async (req, res) => {
  if (!req.auth) throw new ApiError(401, "AUTH_REQUIRED", "Authentication required.");
  const { substituteTeacherId, notes } = substitutionsService.parseAssign(req.body);
  const data = await substitutionsService.assign(
    req.params.id!,
    substituteTeacherId,
    req.auth.userId,
    notes,
    getSchoolScopeFromRequest(req),
  );
  sendData(res, req, data);
});

export const assignBatchController: RequestHandler = asyncHandler(async (req, res) => {
  if (!req.auth) throw new ApiError(401, "AUTH_REQUIRED", "Authentication required.");
  const { items } = z
    .object({
      items: z
        .array(
          z.object({
            substitutionId: z.string().uuid(),
            substituteTeacherId: z.string().uuid(),
            notes: z.string().trim().max(500).nullable().optional(),
          }),
        )
        .min(1)
        .max(200),
    })
    .parse(req.body);
  const data = await substitutionsService.assignBatch(
    items,
    req.auth.userId,
    getSchoolScopeFromRequest(req),
  );
  sendData(res, req, data);
});

export const getSuggestionsController: RequestHandler = asyncHandler(async (req, res) => {
  const data = await substitutionsService.getSuggestedSubstitutes(
    req.params.id!,
    getSchoolScopeFromRequest(req),
  );
  sendData(res, req, data);
});
