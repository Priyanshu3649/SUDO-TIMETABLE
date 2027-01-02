import { Router } from "express";
import { getPrisma } from "../../config/prisma.js";
import { redisCache, schoolCacheKey } from "../../config/redis.js";
import { authenticateJwtMiddleware } from "../../middleware/auth.middleware.js";
import { getSchoolScopeFromRequest } from "../../utils/school-scope.js";
import { createWorkspaceWhere } from "../../utils/school-scope.js";

export const analyticsRouter = Router();
analyticsRouter.use(authenticateJwtMiddleware);

const isTeacherRole = (role?: string) => role === "Teacher" || role === "PersonalTeacher";

// Legacy /summary endpoint (keep for backwards compat)
analyticsRouter.get("/summary", async (req, res, next) => {
  try {
    const scope = getSchoolScopeFromRequest(req);
    const cacheKey = schoolCacheKey(scope.schoolId, "analytics:summary");
    const cached = await redisCache.get<Record<string, number>>(cacheKey);
    if (cached) {
      res.json({ data: cached });
      return;
    }
    const prisma = await getPrisma();
    const where = createWorkspaceWhere(scope);
    const [teachers, classes, rooms, subjects, schedules] = await Promise.all([
      prisma.teacher.count({ where: scope.schoolId ? { schoolId: scope.schoolId } : {} }),
      prisma.class.count({ where }),
      prisma.room.count({ where }),
      prisma.subject.count({ where }),
      prisma.schedule.count({ where: { ...(scope.schoolId ? { schoolId: scope.schoolId } : {}), status: "Published" } }),
    ]);
    const payload = { teachers, classes, rooms, subjects, publishedSchedules: schedules };
    await redisCache.set(cacheKey, payload, 15_000);
    res.json({ data: payload });
  } catch (e) { next(e); }
});

// Full dashboard stats used by DashboardPage
analyticsRouter.get("/dashboard", async (req, res, next) => {
  try {
    const prisma = await getPrisma();
    const scope = getSchoolScopeFromRequest(req);
    const sid = scope.schoolId;
    const today = new Date(); today.setHours(0, 0, 0, 0);

    if (isTeacherRole(req.auth?.role)) {
      const teacher = await prisma.teacher.findFirst({
        where: { userId: req.auth!.userId, ...(sid ? { schoolId: sid } : {}) },
        select: { id: true },
      });
      if (!teacher) {
        res.json({
          data: {
            teachers: 0, classes: 0, subjects: 0, rooms: 0, scheduledPeriods: 0,
            absencesToday: 0, substitutionsAssigned: 0, pendingSubstitutions: 0,
            unresolvedSubstitutions: 0, pendingApprovals: 0, publishedTimetables: 0,
            isTeacherView: true,
          },
        });
        return;
      }
      const [mySchedules, absencesToday, substitutionsAssigned, pendingSubstitutions, pendingApprovals] =
        await Promise.all([
          prisma.schedule.findMany({
            where: { ...(sid ? { schoolId: sid } : {}), teacherId: teacher.id, status: "Published" },
            select: { classId: true, subjectId: true, roomId: true },
          }),
          prisma.teacherAbsence.count({
            where: { ...(sid ? { schoolId: sid } : {}), teacherId: teacher.id, absenceDate: today, isCancelled: false },
          }),
          prisma.substitution.count({
            where: {
              ...(sid ? { schoolId: sid } : {}),
              substitutionDate: today,
              status: "Assigned",
              OR: [{ originalTeacherId: teacher.id }, { substituteTeacherId: teacher.id }],
            },
          }),
          prisma.substitution.count({
            where: {
              ...(sid ? { schoolId: sid } : {}),
              status: "Pending",
              originalTeacherId: teacher.id,
            },
          }),
          prisma.scheduleRequest.count({
            where: { ...(sid ? { schoolId: sid } : {}), teacherId: teacher.id, requestStatus: "Pending" },
          }),
        ]);
      const distinctClasses = new Set(mySchedules.map((s) => s.classId));
      const distinctSubjects = new Set(mySchedules.map((s) => s.subjectId));
      const distinctRooms = new Set(mySchedules.map((s) => s.roomId).filter(Boolean));
      res.json({
        data: {
          teachers: 1,
          classes: distinctClasses.size,
          subjects: distinctSubjects.size,
          rooms: distinctRooms.size,
          scheduledPeriods: mySchedules.length,
          absencesToday,
          substitutionsAssigned,
          pendingSubstitutions,
          unresolvedSubstitutions: 0,
          pendingApprovals,
          publishedTimetables: distinctClasses.size,
          isTeacherView: true,
        },
      });
      return;
    }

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
      where: {
        ...(sid ? { schoolId: sid } : {}),
        ...(isTeacherRole(req.auth?.role) ? { userId: req.auth!.userId } : {}),
      },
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
    let teacherRoomIds: string[] | null = null;
    if (isTeacherRole(req.auth?.role)) {
      const myScheds = await prisma.schedule.findMany({
        where: { ...(sid ? { schoolId: sid } : {}), status: "Published", teacher: { userId: req.auth!.userId }, roomId: { not: null } },
        select: { roomId: true },
      });
      teacherRoomIds = Array.from(new Set(myScheds.map((s) => s.roomId!).filter(Boolean)));
    }
    const rooms = await prisma.room.findMany({
      where: {
        ...(sid ? { schoolId: sid } : {}),
        ...(teacherRoomIds ? { id: { in: teacherRoomIds } } : {}),
      },
    });

    const studentCounts = await prisma.student.groupBy({
      by: ["classId"],
      where: { ...(sid ? { schoolId: sid } : {}), isActive: true, classId: { not: null } },
      _count: { _all: true },
    });
    const studentsByClass = new Map<string, number>();
    for (const row of studentCounts) {
      if (row.classId) studentsByClass.set(row.classId, row._count._all);
    }

    const schedules = await prisma.schedule.findMany({
      where: { ...(sid ? { schoolId: sid } : {}), status: "Published", roomId: { not: null } },
      select: { roomId: true, classId: true },
    });
    const classesByRoom = new Map<string, Set<string>>();
    const periodCountByRoom = new Map<string, number>();
    for (const s of schedules) {
      if (!s.roomId) continue;
      periodCountByRoom.set(s.roomId, (periodCountByRoom.get(s.roomId) ?? 0) + 1);
      const set = classesByRoom.get(s.roomId) ?? new Set<string>();
      set.add(s.classId);
      classesByRoom.set(s.roomId, set);
    }

    const data = rooms.map((r) => {
      const used = periodCountByRoom.get(r.id) ?? 0;
      const clsSet = classesByRoom.get(r.id);
      let occupiedSeats = 0;
      if (clsSet && clsSet.size > 0) {
        let sum = 0;
        for (const cid of clsSet) {
          sum += studentsByClass.get(cid) ?? 0;
        }
        occupiedSeats = Math.round(sum / clsSet.size);
      }
      const utilizationPct =
        r.capacity > 0 ? Math.min(100, Math.round((occupiedSeats / r.capacity) * 100)) : 0;
      return {
        ...r,
        scheduledPeriods: used,
        occupiedSeats,
        utilizationPct,
      };
    });
    res.json({ data });
  } catch (e) { next(e); }
});

analyticsRouter.get("/substitution-fairness", async (req, res, next) => {
  try {
    const prisma = await getPrisma();
    const scope = getSchoolScopeFromRequest(req);
    const sid = scope.schoolId;
    const teachers = await prisma.teacher.findMany({
      where: {
        ...(sid ? { schoolId: sid } : {}),
        ...(isTeacherRole(req.auth?.role) ? { userId: req.auth!.userId } : {}),
      },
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
