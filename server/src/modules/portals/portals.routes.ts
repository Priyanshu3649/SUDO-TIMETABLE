import { Router } from "express";
import { z } from "zod";
import { getPrisma } from "../../config/prisma.js";
import { databaseIdSchema } from "../../database/database.schemas.js";
import { requireAuth } from "../../middleware/auth.middleware.js";
import { ApiError } from "../../utils/api-error.js";

export const portalsRouter = Router();

export const portalScheduleQuerySchema = z.object({
  studentId: databaseIdSchema.optional(),
});

const resolvePortalProfile = async (userId: string) => {
  const prisma = await getPrisma();
  const student = await prisma.student.findUnique({ where: { userId } });

  if (student) {
    return { parent: null, student };
  }

  const parent = await prisma.parent.findUnique({ where: { userId } });

  return { parent, student: null };
};

portalsRouter.get("/me", requireAuth, async (req, res, next) => {
  try {
    const profile = await resolvePortalProfile(req.auth!.userId);

    if (!profile.student && !profile.parent) {
      throw new ApiError(404, "PORTAL_PROFILE_NOT_FOUND", "No student or parent profile is linked to this account.");
    }

    res.json({ data: profile });
  } catch (e) { next(e); }
});

portalsRouter.get("/me/students", requireAuth, async (req, res, next) => {
  try {
    const profile = await resolvePortalProfile(req.auth!.userId);

    if (profile.student) {
      res.json({ data: [profile.student] });
      return;
    }

    if (!profile.parent) {
      throw new ApiError(404, "PORTAL_PROFILE_NOT_FOUND", "No student or parent profile is linked to this account.");
    }

    const prisma = await getPrisma();
    const links = await prisma.parentStudentLink.findMany({
      where: { parentId: profile.parent.id },
      include: { student: true },
      orderBy: { createdAt: "asc" },
    });

    res.json({ data: links.map((link) => link.student) });
  } catch (e) { next(e); }
});

portalsRouter.get("/me/schedule", requireAuth, async (req, res, next) => {
  try {
    const query = portalScheduleQuerySchema.parse(req.query);
    const profile = await resolvePortalProfile(req.auth!.userId);
    const prisma = await getPrisma();

    let targetStudent = profile.student;

    if (profile.parent) {
      if (!query.studentId) {
        throw new ApiError(400, "STUDENT_ID_REQUIRED", "A studentId query parameter is required for parent accounts.");
      }

      const link = await prisma.parentStudentLink.findUnique({
        where: { parentId_studentId: { parentId: profile.parent.id, studentId: query.studentId } },
        include: { student: true },
      });

      if (!link) {
        throw new ApiError(404, "STUDENT_NOT_LINKED", "This student is not linked to your account.");
      }

      targetStudent = link.student;
    }

    if (!targetStudent) {
      throw new ApiError(404, "PORTAL_PROFILE_NOT_FOUND", "No student or parent profile is linked to this account.");
    }

    if (!targetStudent.classId) {
      res.json({ data: [] });
      return;
    }

    const data = await prisma.schedule.findMany({
      where: { classId: targetStudent.classId, schoolId: targetStudent.schoolId },
      include: { subject: true, teacher: true, room: true, timeSlot: true },
      orderBy: [{ dayOfWeek: "asc" }, { timeSlot: { periodNumber: "asc" } }],
    });

    res.json({ data });
  } catch (e) { next(e); }
});
