import type { RequestHandler } from "express";

import { asyncHandler } from "../../utils/async-handler.js";
import { sendData } from "../../utils/http-response.js";
import { getSchoolScopeFromRequest } from "../../utils/school-scope.js";
import {
  teacherAssignmentSchema,
  teacherAssignmentsService,
} from "./teacher-assignments.service.js";

export const listByTeacherController: RequestHandler = asyncHandler(async (req, res) => {
  const data = await teacherAssignmentsService.listByTeacher(
    req.params.teacherId!,
    getSchoolScopeFromRequest(req),
  );
  sendData(res, req, data);
});

export const listByClassController: RequestHandler = asyncHandler(async (req, res) => {
  const data = await teacherAssignmentsService.listByClass(
    req.params.classId!,
    getSchoolScopeFromRequest(req),
  );
  sendData(res, req, data);
});

export const listAllController: RequestHandler = asyncHandler(async (req, res) => {
  const data = await teacherAssignmentsService.listAll(getSchoolScopeFromRequest(req));
  sendData(res, req, data);
});

export const createController: RequestHandler = asyncHandler(async (req, res) => {
  const input = teacherAssignmentSchema.parse(req.body);
  const data = await teacherAssignmentsService.create(input, getSchoolScopeFromRequest(req));
  sendData(res, req, data, 201);
});

export const updateController: RequestHandler = asyncHandler(async (req, res) => {
  const input = teacherAssignmentSchema.parse(req.body);
  const data = await teacherAssignmentsService.update(
    req.params.id!,
    input,
    getSchoolScopeFromRequest(req),
  );
  sendData(res, req, data);
});

export const deleteController: RequestHandler = asyncHandler(async (req, res) => {
  const data = await teacherAssignmentsService.delete(req.params.id!, getSchoolScopeFromRequest(req));
  sendData(res, req, data);
});
