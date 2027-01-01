import { Router } from "express";

import { requireAdmin, requireAuth } from "../../middleware/auth.middleware.js";
import { asyncHandler } from "../../utils/async-handler.js";
import { sendData } from "../../utils/http-response.js";
import { getSchoolScopeFromRequest, requireSchoolMembership } from "../../utils/school-scope.js";
import { ApiError } from "../../utils/api-error.js";
import { bulkImportSchema, importService } from "./import.service.js";

export const importRouter = Router();

importRouter.post(
  "/bulk",
  requireAuth,
  requireAdmin,
  asyncHandler(async (request, response) => {
    const scope = getSchoolScopeFromRequest(request);
    if (!scope.schoolId || !request.auth) {
      throw new ApiError(400, "SCHOOL_REQUIRED", "School context is required.");
    }
    await requireSchoolMembership({
      schoolId: scope.schoolId,
      userId: request.auth.userId,
      allowedRoles: ["SchoolOwner", "SchoolAdmin"],
    });
    const input = bulkImportSchema.parse(request.body);
    const data = await importService.bulk(input, scope);
    sendData(response, request, data, 201);
  }),
);
