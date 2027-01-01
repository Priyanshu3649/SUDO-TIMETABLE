import { Router } from "express";
import { z } from "zod";
import { getPrisma } from "../../config/prisma.js";
import { databaseIdSchema } from "../../database/database.schemas.js";
import { requireAdmin, requireAuth } from "../../middleware/auth.middleware.js";
import { requirePermission } from "../../middleware/permission.middleware.js";
import { ApiError } from "../../utils/api-error.js";
import { getSchoolScopeFromRequest, requireScopedResource } from "../../utils/school-scope.js";

export const studentGroupsRouter = Router();

export const studentGroupCreateSchema = z.object({
  name: z.string().trim().min(1).max(120),
  groupType: z.string().trim().min(1).max(40).default("Elective"),
  classId: databaseIdSchema.nullable().optional(),
  capacity: z.number().int().min(1).max(1000).default(40),
});

export const studentGroupUpdateSchema = studentGroupCreateSchema.partial();

export const studentGroupMemberCreateSchema = z.object({
  studentId: databaseIdSchema,
});

export const studentGroupListQuerySchema = z.object({
  classId: databaseIdSchema.optional(),
});

const memberInclude = {
  members: {
    include: {
      student: {
        select: { id: true, fullName: true, admissionNumber: true, classId: true, sectionId: true },
      },
    },
  },
} as const;

studentGroupsRouter.get("/", requireAuth, requirePermission("student-groups", "view"), async (req, res, next) => {
  try {
    const scope = getSchoolScopeFromRequest(req);
    if (!scope.schoolId) throw new ApiError(400, "SCHOOL_REQUIRED", "School context required.");
    const query = studentGroupListQuerySchema.parse(req.query);
    const prisma = await getPrisma();
    const data = await prisma.studentGroup.findMany({
      where: { schoolId: scope.schoolId, ...(query.classId ? { classId: query.classId } : {}) },
      include: memberInclude,
      orderBy: { name: "asc" },
    });
    res.json({ data });
  } catch (e) { next(e); }
});

studentGroupsRouter.post("/", requireAdmin, requirePermission("student-groups", "create"), async (req, res, next) => {
  try {
    const scope = getSchoolScopeFromRequest(req);
    if (!scope.schoolId) throw new ApiError(400, "SCHOOL_REQUIRED", "School context required.");
    const input = studentGroupCreateSchema.parse(req.body);
    const prisma = await getPrisma();
    if (input.classId) {
      await requireScopedResource(() => prisma.class.findUnique({ where: { id: input.classId! } }), scope);
    }
    const data = await prisma.studentGroup.create({ data: { ...input, schoolId: scope.schoolId } });
    res.status(201).json({ data });
  } catch (e) { next(e); }
});

studentGroupsRouter.put("/:id", requireAdmin, requirePermission("student-groups", "edit"), async (req, res, next) => {
  try {
    const scope = getSchoolScopeFromRequest(req);
    if (!scope.schoolId) throw new ApiError(400, "SCHOOL_REQUIRED", "School context required.");
    const input = studentGroupUpdateSchema.parse(req.body);
    const prisma = await getPrisma();
    await requireScopedResource(() => prisma.studentGroup.findUnique({ where: { id: req.params.id! } }), scope);
    if (input.classId) {
      await requireScopedResource(() => prisma.class.findUnique({ where: { id: input.classId! } }), scope);
    }
    const data = await prisma.studentGroup.update({ where: { id: req.params.id! }, data: input });
    res.json({ data });
  } catch (e) { next(e); }
});

studentGroupsRouter.delete("/:id", requireAdmin, requirePermission("student-groups", "delete"), async (req, res, next) => {
  try {
    const scope = getSchoolScopeFromRequest(req);
    if (!scope.schoolId) throw new ApiError(400, "SCHOOL_REQUIRED", "School context required.");
    const prisma = await getPrisma();
    await requireScopedResource(() => prisma.studentGroup.findUnique({ where: { id: req.params.id! } }), scope);
    await prisma.studentGroup.delete({ where: { id: req.params.id! } });
    res.json({ data: { deleted: true } });
  } catch (e) { next(e); }
});

studentGroupsRouter.post("/:id/members", requireAdmin, requirePermission("student-groups", "edit"), async (req, res, next) => {
  try {
    const scope = getSchoolScopeFromRequest(req);
    if (!scope.schoolId) throw new ApiError(400, "SCHOOL_REQUIRED", "School context required.");
    const input = studentGroupMemberCreateSchema.parse(req.body);
    const prisma = await getPrisma();
    await requireScopedResource(() => prisma.studentGroup.findUnique({ where: { id: req.params.id! } }), scope);
    await requireScopedResource(() => prisma.student.findUnique({ where: { id: input.studentId } }), scope);
    const existing = await prisma.studentGroupMember.findUnique({
      where: { groupId_studentId: { groupId: req.params.id!, studentId: input.studentId } },
    });
    if (existing) {
      throw new ApiError(409, "STUDENT_GROUP_MEMBER_EXISTS", "Student is already a member of this group.");
    }
    const data = await prisma.studentGroupMember.create({ data: { groupId: req.params.id!, studentId: input.studentId } });
    res.status(201).json({ data });
  } catch (e) { next(e); }
});

studentGroupsRouter.delete("/:id/members/:studentId", requireAdmin, requirePermission("student-groups", "edit"), async (req, res, next) => {
  try {
    const scope = getSchoolScopeFromRequest(req);
    if (!scope.schoolId) throw new ApiError(400, "SCHOOL_REQUIRED", "School context required.");
    const prisma = await getPrisma();
    await requireScopedResource(() => prisma.studentGroup.findUnique({ where: { id: req.params.id! } }), scope);
    const member = await prisma.studentGroupMember.findUnique({
      where: { groupId_studentId: { groupId: req.params.id!, studentId: req.params.studentId! } },
    });
    if (!member) {
      throw new ApiError(404, "STUDENT_GROUP_MEMBER_NOT_FOUND", "Group member was not found.");
    }
    await prisma.studentGroupMember.delete({ where: { id: member.id } });
    res.json({ data: { deleted: true } });
  } catch (e) { next(e); }
});
