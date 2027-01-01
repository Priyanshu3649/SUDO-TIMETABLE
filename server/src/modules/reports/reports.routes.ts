import { Router } from "express";
import { getPrisma } from "../../config/prisma.js";
import { authenticateJwtMiddleware } from "../../middleware/auth.middleware.js";
import { getSchoolScopeFromRequest } from "../../utils/school-scope.js";

export const reportsRouter = Router();
reportsRouter.use(authenticateJwtMiddleware);

reportsRouter.get("/teacher-workload", async (req, res, next) => {
  try {
    const prisma = await getPrisma();
    const scope = getSchoolScopeFromRequest(req);
    const teachers = await prisma.teacher.findMany({
      where: scope.schoolId ? { schoolId: scope.schoolId } : {},
      select: {
        id: true, fullName: true, department: true, numericCode: true, alphaCode: true,
        _count: { select: { schedules: { where: { status: "Published" } } } },
      },
    });
    res.json({ data: teachers.map(t => ({ id: t.id, fullName: t.fullName, department: t.department, numericCode: t.numericCode, alphaCode: t.alphaCode, assignedPeriods: t._count.schedules })) });
  } catch (e) { next(e); }
});

reportsRouter.get("/substitutions", async (req, res, next) => {
  try {
    const prisma = await getPrisma();
    const scope = getSchoolScopeFromRequest(req);
    const { from, to } = req.query as Record<string, string>;
    const dateFilter: Record<string, Date> = {};
    if (from) dateFilter.gte = new Date(from);
    if (to) dateFilter.lte = new Date(to);
    const data = await prisma.substitution.findMany({
      where: { ...(scope.schoolId ? { schoolId: scope.schoolId } : {}), ...(from || to ? { substitutionDate: dateFilter } : {}) },
      include: {
        originalTeacher: { select: { fullName: true, employeeCode: true } },
        substituteTeacher: { select: { fullName: true, employeeCode: true } },
        absence: { select: { absenceDate: true, reason: true } },
      },
      orderBy: { substitutionDate: "desc" },
    });
    res.json({ data });
  } catch (e) { next(e); }
});

reportsRouter.get("/room-utilization", async (req, res, next) => {
  try {
    const prisma = await getPrisma();
    const scope = getSchoolScopeFromRequest(req);
    const sid = scope.schoolId;
    const rooms = await prisma.room.findMany({ where: sid ? { schoolId: sid } : {} });
    const days = ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
    const data = await Promise.all(rooms.map(async r => {
      const byDay = await Promise.all(days.map(async day => {
        const count = await prisma.schedule.count({ where: { ...(sid ? { schoolId: sid } : {}), roomId: r.id, dayOfWeek: day as never, status: "Published" } });
        return { day, count };
      }));
      return { ...r, utilizationByDay: byDay, totalScheduledPeriods: byDay.reduce((s,d) => s + d.count, 0) };
    }));
    res.json({ data });
  } catch (e) { next(e); }
});

reportsRouter.get("/subject-distribution", async (req, res, next) => {
  try {
    const prisma = await getPrisma();
    const scope = getSchoolScopeFromRequest(req);
    const sid = scope.schoolId;
    const subjects = await prisma.subject.findMany({ where: sid ? { schoolId: sid } : {} });
    const days = ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
    const data = await Promise.all(subjects.map(async s => {
      const byDay = await Promise.all(days.map(async day => {
        const count = await prisma.schedule.count({ where: { ...(sid ? { schoolId: sid } : {}), subjectId: s.id, dayOfWeek: day as never, status: "Published" } });
        return { day, count };
      }));
      return { ...s, distributionByDay: byDay, totalScheduledPeriods: byDay.reduce((sum, d) => sum + d.count, 0) };
    }));
    res.json({ data });
  } catch (e) { next(e); }
});

reportsRouter.get("/extra-lectures", async (req, res, next) => {
  try {
    const prisma = await getPrisma();
    const scope = getSchoolScopeFromRequest(req);
    const { status } = req.query as Record<string, string>;
    const data = await prisma.extraLectureRequest.findMany({
      where: { ...(scope.schoolId ? { schoolId: scope.schoolId } : {}), ...(status ? { status } : {}) },
      orderBy: { createdAt: "desc" },
    });
    res.json({ data });
  } catch (e) { next(e); }
});

reportsRouter.get("/syllabus-progress", async (req, res, next) => {
  try {
    const prisma = await getPrisma();
    const scope = getSchoolScopeFromRequest(req);
    const data = await prisma.syllabusProgress.findMany({
      where: scope.schoolId ? { schoolId: scope.schoolId } : {},
    });
    const enriched = await Promise.all(data.map(async row => {
      const [cls, subj] = await Promise.all([
        prisma.class.findUnique({ where: { id: row.classId }, select: { name: true, section: true } }),
        prisma.subject.findUnique({ where: { id: row.subjectId }, select: { name: true } }),
      ]);
      return { ...row, className: cls ? `${cls.name} ${cls.section}` : row.classId, subjectName: subj?.name ?? row.subjectId, pct: row.totalChapters > 0 ? Math.round(row.completedChapters / row.totalChapters * 100) : 0 };
    }));
    res.json({ data: enriched });
  } catch (e) { next(e); }
});

reportsRouter.get("/timetable/csv", async (req, res, next) => {
  try {
    const prisma = await getPrisma();
    const scope = getSchoolScopeFromRequest(req);
    const { classId } = req.query as { classId?: string };
    const rows = await prisma.schedule.findMany({
      where: {
        ...(scope.schoolId ? { schoolId: scope.schoolId } : {}),
        ...(classId ? { classId } : {}),
        status: "Published",
      },
      include: {
        class: { select: { name: true, section: true } },
        subject: { select: { name: true, shortCode: true } },
        teacher: { select: { fullName: true, employeeCode: true } },
        room: { select: { roomNumber: true } },
        timeSlot: { select: { label: true, periodNumber: true } },
      },
      orderBy: [{ class: { name: "asc" } }, { dayOfWeek: "asc" }, { timeSlot: { periodNumber: "asc" } }],
    });
    const escapeCsv = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const header = ["Class", "Section", "Day", "Period", "Subject", "Code", "Teacher", "Room"].join(",");
    const lines = rows.map((r) =>
      [
        escapeCsv(r.class.name),
        escapeCsv(r.class.section),
        escapeCsv(r.dayOfWeek),
        escapeCsv(r.timeSlot.label),
        escapeCsv(r.subject.name),
        escapeCsv(r.subject.shortCode),
        escapeCsv(r.teacher.fullName),
        escapeCsv(r.room?.roomNumber ?? ""),
      ].join(","),
    );
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", 'attachment; filename="sudo-timetable.csv"');
    res.send([header, ...lines].join("\n"));
  } catch (e) { next(e); }
});
