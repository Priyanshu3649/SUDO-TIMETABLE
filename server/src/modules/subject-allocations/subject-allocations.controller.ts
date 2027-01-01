import type { RequestHandler } from "express";

import { asyncHandler } from "../../utils/async-handler.js";
import { sendData } from "../../utils/http-response.js";
import { getSchoolScopeFromRequest } from "../../utils/school-scope.js";
import {
  subjectAllocationSchema,
  subjectAllocationsService,
} from "./subject-allocations.service.js";

export const listByClassController: RequestHandler = asyncHandler(async (req, res) => {
  const data = await subjectAllocationsService.listByClass(
    req.params.classId!,
    getSchoolScopeFromRequest(req),
  );
  sendData(res, req, data);
});

export const listAllController: RequestHandler = asyncHandler(async (req, res) => {
  const data = await subjectAllocationsService.listBySchool(getSchoolScopeFromRequest(req));
  sendData(res, req, data);
});

export const upsertController: RequestHandler = asyncHandler(async (req, res) => {
  const input = subjectAllocationSchema.parse(req.body);
  const data = await subjectAllocationsService.upsert(input, getSchoolScopeFromRequest(req));
  sendData(res, req, data, 201);
});

export const deleteController: RequestHandler = asyncHandler(async (req, res) => {
  const data = await subjectAllocationsService.delete(req.params.id!, getSchoolScopeFromRequest(req));
  sendData(res, req, data);
});
