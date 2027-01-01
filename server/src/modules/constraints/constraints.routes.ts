import { Router } from "express";
import { z } from "zod";

import { getPrisma } from "../../config/prisma.js";
import { authenticateJwtMiddleware, requireAdmin } from "../../middleware/auth.middleware.js";
import { ApiError } from "../../utils/api-error.js";
import { asyncHandler } from "../../utils/async-handler.js";
import { sendData } from "../../utils/http-response.js";
import { getSchoolScopeFromRequest } from "../../utils/school-scope.js";

export const constraintsRouter = Router();
constraintsRouter.use(authenticateJwtMiddleware);

const DEFAULT_RULES = [
  { code: "NO_TEACHER_CLASH", name: "No Teacher Double-Booking", category: "Hard", isHard: true, weight: 100, description: "A teacher cannot be scheduled in two classes at the same time slot." },
  { code: "NO_CLASS_CLASH", name: "No Class Double-Booking", category: "Hard", isHard: true, weight: 100, description: "A class section cannot have two subjects in the same time slot." },
  { code: "NO_ROOM_CLASH", name: "Room & Lab Capacity Enforcement", category: "Hard", isHard: true, weight: 100, description: "Shared labs and rooms cannot exceed their concurrent class capacity." },
  { code: "FIRST_PERIOD_CT", name: "First Period Class Teacher", category: "Hard", isHard: true, weight: 90, description: "Every class starts Period 1 daily with its designated class teacher." },
  { code: "DOUBLE_BLOCK_LABS", name: "Consecutive Double Periods for Labs & Sports", category: "Hard", isHard: true, weight: 90, description: "Practical labs and sports occupy 2 consecutive periods." },
  { code: "GAMES_WED_SAT", name: "Games / Sports on Wednesday & Saturday", category: "Policy", isHard: true, weight: 85, description: "Restrict Games and Physical Education periods to Wednesday and Saturday." },
  { code: "ZERO_VACANCY", name: "Zero-Vacancy Policy", category: "Quality", isHard: false, weight: 80, description: "Fill leftover teaching periods with core subjects (max 2/day) or Activity/Library." },
  { code: "EVEN_SUBJECT_SPREAD", name: "Even Weekly Subject Spread", category: "StudentBalance", isHard: false, weight: 75, description: "Avoid stacking the same academic subject into consecutive days or >2/day." },
  { code: "TEACHER_LOAD_BALANCE", name: "Balanced Teacher Workload", category: "TeacherBalance", isHard: false, weight: 70, description: "Distribute teaching periods evenly across eligible teachers." },
  { code: "MORNING_CORE_PREF", name: "Morning Preference for Core Subjects", category: "StudentBalance", isHard: false, weight: 60, description: "Prefer morning periods (P1–P4) for demanding subjects like Mathematics & Science." },
];

constraintsRouter.get(
  "/",
  asyncHandler(async (request, response) => {
    const scope = getSchoolScopeFromRequest(request);
    if (!scope.schoolId) throw new ApiError(400, "SCHOOL_REQUIRED", "Select a school workspace.");
    const prisma = await getPrisma();
    let rules = await prisma.constraintRule.findMany({
      where: { schoolId: scope.schoolId },
      orderBy: [{ isHard: "desc" }, { weight: "desc" }],
    });
    if (rules.length === 0) {
      await prisma.constraintRule.createMany({
        data: DEFAULT_RULES.map((r) => ({ ...r, schoolId: scope.schoolId! })),
        skipDuplicates: true,
      });
      rules = await prisma.constraintRule.findMany({
        where: { schoolId: scope.schoolId },
        orderBy: [{ isHard: "desc" }, { weight: "desc" }],
      });
    }
    sendData(response, request, rules);
  }),
);

constraintsRouter.put(
  "/:id",
  requireAdmin,
  asyncHandler(async (request, response) => {
    const scope = getSchoolScopeFromRequest(request);
    if (!scope.schoolId) throw new ApiError(400, "SCHOOL_REQUIRED", "Select a school workspace.");
    const body = z
      .object({
        isEnabled: z.boolean().optional(),
        isHard: z.boolean().optional(),
        weight: z.number().int().min(1).max(100).optional(),
      })
      .parse(request.body);

    const prisma = await getPrisma();
    const existing = await prisma.constraintRule.findFirst({
      where: { id: request.params.id, schoolId: scope.schoolId },
    });
    if (!existing) throw new ApiError(404, "NOT_FOUND", "Constraint rule not found.");

    const updated = await prisma.constraintRule.update({
      where: { id: existing.id },
      data: body,
    });
    sendData(response, request, updated);
  }),
);
