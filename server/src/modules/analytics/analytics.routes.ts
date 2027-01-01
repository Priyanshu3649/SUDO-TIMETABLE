import { Router } from "express";
import { getPrisma } from "../../config/prisma.js";
import { authenticateJwtMiddleware } from "../../middleware/auth.middleware.js";
import { getSchoolScopeFromRequest } from "../../utils/school-scope.js";
import { createWorkspaceWhere } from "../../utils/school-scope.js";

export const analyticsRouter = Router();
analyticsRouter.use(authenticateJwtMiddleware);

// Legacy /summary endpoint (keep for backwards compat)
analyticsRouter.get("/summary", async (req, res, next) => {
  try {
    const prisma = await getPrisma();
    const scope = getSchoolScopeFromRequest(req);
    const where = createWorkspaceWhere(scope);
    const [teachers, classes, rooms, subjects, schedules] = await Promise.all([
      prisma.teacher.count({ where: scope.schoolId ? { schoolId: scope.schoolId } : {} }),
      prisma.class.count({ where }),
      prisma.room.count({ where }),
      prisma.subject.count({ where }),
      prisma.schedule.count({ where: { ...(scope.schoolId ? { schoolId: scope.schoolId } : {}), status: "Published" } }),
    ]);
    res.json({ data: { teachers, classes, rooms, subjects, publishedSchedules: schedules } });
  } catch (e) { next(e); }
});

// Full dashboard stats used by DashboardPage
analyticsRouter.get("/dashboard", async (req, res, next) => {
  try {
    const prisma = await getPrisma();
    const scope = getSchoolScopeFromRequest(req);
    const sid = scope.schoolId;
    const today = new Date(); today.setHours(0, 0, 0, 0);

    const [teachers, classes, subjects, rooms, scheduledPeriods,
      absencesToday, substitutionsAssigned, pendingSubstitutions,
      unresolvedSubstitutions, pendingApprovals, publishedTimetables] = await Promise.all([
      prisma.teacher.count({ where: sid ? { schoolId: sid } : {} }),
      prisma.class.count({ where: sid ? { schoolId: sid } : {} }),
      prisma.subject.count({ where: sid ? { schoolId: sid } : {} }),
      prisma.room.count({ where: sid ? { schoolId: sid } : {} }),
      prisma.schedule.count({ where: { ...(sid ? { schoolId: sid } : {}), status: "Published" } }),
      prisma.teacherAbsence.count({ where: { ...(sid ? { schoolId: sid } : {}), absenceDate: today, isCancelled: false } }),
      prisma.substitution.count({ where: { ...(sid ? { schoolId: sid } : {}), substitutionDate: today, status: "Assigned" } }),
      prisma.substitution.count({ where: { ...(sid ? { schoolId: sid } : {}), status: "Pending" } }),
      prisma.substitution.count({ where: { ...(sid ? { schoolId: sid } : {}), status: "Unresolved" } }),
      prisma.scheduleRequest.count({ where: { ...(sid ? { schoolId: sid } : {}), requestStatus: "Pending" } }),
      prisma.timetableVersion.count({ where: { ...(sid ? { schoolId: sid } : {}), status: "Published" } }),
    ]);

    res.json({ data: { teachers, classes, subjects, rooms, scheduledPeriods, absencesToday, substitutionsAssigned, pendingSubstitutions, unresolvedSubstitutions, pendingApprovals, publishedTimetables } });
  } catch (e) { next(e); }
});

analyticsRouter.get("/teacher-workload", async (req, res, next) => {
  try {
    const prisma = await getPrisma();
    const scope = getSchoolScopeFromRequest(req);
    const sid = scope.schoolId;
    const teachers = await prisma.teacher.findMany({
      where: sid ? { schoolId: sid } : {},
      select: { id: true, fullName: true, department: true, employeeCode: true, numericCode: true, alphaCode: true,
        _count: { select: { schedules: { where: { status: "Published" } }, originalSubstitutions: true, substituteSubstitutions: { where: { status: { in: ["Assigned", "Completed"] } } } } } },
    });
    res.json({ data: teachers.map(t => ({ id: t.id, fullName: t.fullName, department: t.department, employeeCode: t.employeeCode, numericCode: t.numericCode, alphaCode: t.alphaCode, scheduledPeriods: t._count.schedules, substitutionsGiven: t._count.originalSubstitutions, substitutionsTaken: t._count.substituteSubstitutions })) });
  } catch (e) { next(e); }
});

analyticsRouter.get("/room-utilization", async (req, res, next) => {
  try {
    const prisma = await getPrisma();
    const scope = getSchoolScopeFromRequest(req);
    const sid = scope.schoolId;
    const rooms = await prisma.room.findMany({ where: sid ? { schoolId: sid } : {} });
    const totalSlots = await prisma.schedule.count({ where: { ...(sid ? { schoolId: sid } : {}), status: "Published" } });
    const data = await Promise.all(rooms.map(async r => {
      const used = await prisma.schedule.count({ where: { ...(sid ? { schoolId: sid } : {}), roomId: r.id, status: "Published" } });
      return { ...r, scheduledPeriods: used, utilizationPct: totalSlots > 0 ? Math.round(used / totalSlots * 100) : 0 };
    }));
    res.json({ data });
  } catch (e) { next(e); }
});

analyticsRouter.get("/substitution-fairness", async (req, res, next) => {
  try {
    const prisma = await getPrisma();
    const scope = getSchoolScopeFromRequest(req);
    const sid = scope.schoolId;
    const teachers = await prisma.teacher.findMany({
      where: sid ? { schoolId: sid } : {},
      select: { id: true, fullName: true, department: true, numericCode: true, alphaCode: true },
    });
    const now = new Date();
    const weekStart = new Date(now); weekStart.setDate(now.getDate() - now.getDay()); weekStart.setHours(0,0,0,0);
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const data = await Promise.all(teachers.map(async t => {
      const [week, month, total] = await Promise.all([
        prisma.substitution.count({ where: { ...(sid ? { schoolId: sid } : {}), substituteTeacherId: t.id, substitutionDate: { gte: weekStart }, status: { in: ["Assigned","Completed"] } } }),
        prisma.substitution.count({ where: { ...(sid ? { schoolId: sid } : {}), substituteTeacherId: t.id, substitutionDate: { gte: monthStart }, status: { in: ["Assigned","Completed"] } } }),
        prisma.substitution.count({ where: { ...(sid ? { schoolId: sid } : {}), substituteTeacherId: t.id, status: { in: ["Assigned","Completed"] } } }),
      ]);
      return { ...t, thisWeek: week, thisMonth: month, allTime: total };
    }));
    res.json({ data: data.sort((a, b) => b.allTime - a.allTime) });
  } catch (e) { next(e); }
});

analyticsRouter.get("/quality-audit", async (req, res, next) => {
  try {
    const prisma = await getPrisma();
    const scope = getSchoolScopeFromRequest(req);
    const sid = scope.schoolId;
    const [schedules, classes, teachers, slots] = await Promise.all([
      prisma.schedule.findMany({
        where: { ...(sid ? { schoolId: sid } : {}), status: "Published" },
        include: { subject: true, timeSlot: true, class: true },
      }),
      prisma.class.count({ where: sid ? { schoolId: sid } : {} }),
      prisma.teacher.count({ where: sid ? { schoolId: sid } : {} }),
      prisma.timeSlot.count({ where: { ...(sid ? { schoolId: sid } : {}), isBreak: false } }),
    ]);

    // Check same-subject >2/day, teacher clashes, and cognitive balance
    const subjDayMap = new Map<string, number>();
    const teacherSlotMap = new Map<string, number>();
    let heavyAfternoonCount = 0;
    for (const s of schedules) {
      const sdk = `${s.classId}:${s.subjectId}:${s.dayOfWeek}`;
      subjDayMap.set(sdk, (subjDayMap.get(sdk) ?? 0) + 1);
      const tsk = `${s.teacherId}:${s.dayOfWeek}:${s.timeSlotId}`;
      teacherSlotMap.set(tsk, (teacherSlotMap.get(tsk) ?? 0) + 1);
      if (s.subject.category === "Academic" && s.timeSlot.periodNumber >= 6) {
        heavyAfternoonCount += 1;
      }
    }
    const repeatedSubjectDays = [...subjDayMap.values()].filter((c) => c > 2).length;
    const teacherClashes = [...teacherSlotMap.values()].filter((c) => c > 1).length;
    const expectedSlots = classes * slots * 6;
    const coveragePct = expectedSlots > 0 ? Math.min(100, Math.round((schedules.length / expectedSlots) * 100)) : 100;
    const studentBalanceScore = Math.max(0, 100 - repeatedSubjectDays * 5 - Math.round((heavyAfternoonCount / Math.max(1, schedules.length)) * 20));
    const overallScore = Math.max(0, Math.round((coveragePct * 0.4) + (studentBalanceScore * 0.4) + ((teacherClashes === 0 ? 100 : 60) * 0.2)));

    res.json({
      data: {
        overallScore,
        coveragePct,
        studentBalanceScore,
        teacherClashes,
        repeatedSubjectDays,
        totalPublished: schedules.length,
        classes,
        teachers,
        recommendations: [
          ...(teacherClashes > 0 ? [`Resolve ${teacherClashes} teacher double-booking(s) via Minimum-Disruption Repair.`] : ["Zero teacher double-bookings detected."]),
          ...(repeatedSubjectDays > 0 ? [`${repeatedSubjectDays} class-day(s) have >2 periods of the same subject.`] : ["Daily subject spread is well balanced (<=2 periods/day)."]),
          ...(coveragePct < 95 ? [`Timetable coverage is ${coveragePct}%; run Auto-Generate with Zero-Vacancy enabled.`] : ["Full timetable slot coverage achieved."]),
        ],
      },
    });
  } catch (e) { next(e); }
});

analyticsRouter.get("/stability", async (req, res, next) => {
  try {
    const prisma = await getPrisma();
    const scope = getSchoolScopeFromRequest(req);
    const sid = scope.schoolId;
    const [versions, cancelled, swaps, subs] = await Promise.all([
      prisma.timetableVersion.count({ where: sid ? { schoolId: sid } : {} }),
      prisma.schedule.count({ where: { ...(sid ? { schoolId: sid } : {}), status: "Cancelled" } }),
      prisma.teacherSwapRequest.count({ where: sid ? { schoolId: sid } : {} }),
      prisma.substitution.count({ where: sid ? { schoolId: sid } : {} }),
    ]);
    const stabilityScore = Math.max(0, 100 - cancelled * 2 - swaps - Math.round(subs / 5));
    res.json({ data: { stabilityScore, versions, cancelledSessions: cancelled, peerSwaps: swaps, substitutions: subs } });
  } catch (e) { next(e); }
});

analyticsRouter.get("/forecast", async (req, res, next) => {
  try {
    const prisma = await getPrisma();
    const scope = getSchoolScopeFromRequest(req);
    const sid = scope.schoolId;
    const syllabus = await prisma.syllabusProgress.findMany({ where: sid ? { schoolId: sid } : {} });
    const behind = syllabus.filter((s) => s.totalChapters > 0 && s.completedChapters / s.totalChapters < 0.5);
    res.json({
      data: {
        trackedSubjects: syllabus.length,
        laggingCount: behind.length,
        recommendedExtraLectures: behind.length * 2,
        items: behind.slice(0, 20),
      },
    });
  } catch (e) { next(e); }
});

analyticsRouter.post("/impact-predict", async (req, res, next) => {
  try {
    const prisma = await getPrisma();
    const scope = getSchoolScopeFromRequest(req);
    const { teacherId, classId, dayOfWeek, timeSlotId } = req.body as Record<string, string>;
    const [teacherClash, classClash, teacherLoad] = await Promise.all([
      teacherId && dayOfWeek && timeSlotId
        ? prisma.schedule.count({ where: { ...(scope.schoolId ? { schoolId: scope.schoolId } : {}), teacherId, dayOfWeek: dayOfWeek as never, timeSlotId, status: "Published" } })
        : Promise.resolve(0),
      classId && dayOfWeek && timeSlotId
        ? prisma.schedule.count({ where: { ...(scope.schoolId ? { schoolId: scope.schoolId } : {}), classId, dayOfWeek: dayOfWeek as never, timeSlotId, status: "Published" } })
        : Promise.resolve(0),
      teacherId
        ? prisma.schedule.count({ where: { ...(scope.schoolId ? { schoolId: scope.schoolId } : {}), teacherId, status: "Published" } })
        : Promise.resolve(0),
    ]);
    res.json({
      data: {
        safeToApply: teacherClash === 0 && classClash === 0,
        teacherClashCount: teacherClash,
        classClashCount: classClash,
        projectedTeacherWeeklyLoad: teacherLoad + 1,
        riskLevel: teacherClash > 0 || classClash > 0 ? "High" : teacherLoad >= 34 ? "Medium" : "Low",
      },
    });
  } catch (e) { next(e); }
});
