import {
  DayOfWeek,
  PrismaClient,
  SchoolMemberRole,
  SubjectCategory,
  UserRole,
} from "@prisma/client";
import type { Prisma } from "@prisma/client";
import argon2 from "argon2";

/**
 * Seeds two isolated synthetic test tenants used for timetable-generation
 * verification. Sports (`PE`) and Lab lectures are configured as consecutive
 * double blocks, and sports is pinned to a single weekday per class group:
 *   - "designated" group (grades 1–5)  -> Wednesday only
 *   - "alternate"  group (grades 6+)   -> Saturday only
 *
 * Reset safely via reset-comprehensive-test.ts (same slugs) without touching any
 * other school records.
 */

const prisma = new PrismaClient();

const ACADEMIC_YEAR = "2025-2026";
const PASSWORD = "School@2025!";

const hash = (p: string) =>
  argon2.hash(p, { memoryCost: 19456, parallelism: 1, timeCost: 2, type: argon2.argon2id });

const time = (v: string) => new Date(`1970-01-01T${v}.000Z`);

const DAYS: DayOfWeek[] = [
  DayOfWeek.Monday,
  DayOfWeek.Tuesday,
  DayOfWeek.Wednesday,
  DayOfWeek.Thursday,
  DayOfWeek.Friday,
  DayOfWeek.Saturday,
];

const COLORS = ["#2563EB", "#16A34A", "#DC2626", "#9333EA", "#0891B2", "#CA8A04", "#DB2777", "#4F46E5"];

/* ───────────────────────────── Static catalogs ───────────────────────────── */

const SLOT_DEFS = [
  { label: "Period 1", slotType: "Period", periodNumber: 1, start: "08:00:00", end: "08:45:00", isBreak: false },
  { label: "Period 2", slotType: "Period", periodNumber: 2, start: "08:50:00", end: "09:35:00", isBreak: false },
  { label: "Period 3", slotType: "Period", periodNumber: 3, start: "09:40:00", end: "10:25:00", isBreak: false },
  { label: "Period 4", slotType: "Period", periodNumber: 4, start: "10:30:00", end: "11:15:00", isBreak: false },
  { label: "Lunch", slotType: "Lunch", periodNumber: 5, start: "11:15:00", end: "12:00:00", isBreak: true },
  { label: "Period 5", slotType: "Period", periodNumber: 6, start: "12:00:00", end: "12:45:00", isBreak: false },
  { label: "Period 6", slotType: "Period", periodNumber: 7, start: "12:50:00", end: "13:35:00", isBreak: false },
  { label: "Period 7", slotType: "Period", periodNumber: 8, start: "13:40:00", end: "14:25:00", isBreak: false },
  { label: "Period 8", slotType: "Period", periodNumber: 9, start: "14:30:00", end: "15:15:00", isBreak: false },
];

type SubjectDef = {
  name: string;
  shortCode: string;
  category: SubjectCategory;
  color: string;
  periods: number;
};

const ALPHA_SUBJECTS: SubjectDef[] = [
  { name: "Mathematics", shortCode: "MATH", category: SubjectCategory.Academic, color: "#2563EB", periods: 6 },
  { name: "English", shortCode: "ENG", category: SubjectCategory.Academic, color: "#16A34A", periods: 5 },
  { name: "Science", shortCode: "SCI", category: SubjectCategory.Academic, color: "#DC2626", periods: 4 },
  { name: "Hindi", shortCode: "HIN", category: SubjectCategory.Academic, color: "#9333EA", periods: 4 },
  { name: "Social Studies", shortCode: "SST", category: SubjectCategory.Academic, color: "#0891B2", periods: 4 },
  { name: "Computer Science", shortCode: "CS", category: SubjectCategory.Academic, color: "#CA8A04", periods: 3 },
  { name: "Physics", shortCode: "PHY", category: SubjectCategory.Academic, color: "#DB2777", periods: 5 },
  { name: "Chemistry", shortCode: "CHEM", category: SubjectCategory.Academic, color: "#4F46E5", periods: 5 },
  { name: "Biology", shortCode: "BIO", category: SubjectCategory.Academic, color: "#059669", periods: 4 },
  { name: "Geography", shortCode: "GEO", category: SubjectCategory.Academic, color: "#0D9488", periods: 3 },
  { name: "History", shortCode: "HIS", category: SubjectCategory.Academic, color: "#B45309", periods: 3 },
  { name: "Economics", shortCode: "ECO", category: SubjectCategory.Academic, color: "#7C3AED", periods: 3 },
  { name: "Business Studies", shortCode: "BST", category: SubjectCategory.Academic, color: "#1D4ED8", periods: 3 },
  { name: "Accountancy", shortCode: "ACC", category: SubjectCategory.Academic, color: "#0E7490", periods: 3 },
  { name: "Physics Lab", shortCode: "PHYL", category: SubjectCategory.Lab, color: "#DB2777", periods: 2 },
  { name: "Chemistry Lab", shortCode: "CHML", category: SubjectCategory.Lab, color: "#4F46E5", periods: 2 },
  { name: "Biology Lab", shortCode: "BIOL", category: SubjectCategory.Lab, color: "#059669", periods: 2 },
  { name: "Computer Lab", shortCode: "CSL", category: SubjectCategory.Lab, color: "#CA8A04", periods: 2 },
  { name: "Games / PE", shortCode: "PE", category: SubjectCategory.Sports, color: "#D97706", periods: 2 },
  { name: "Art", shortCode: "ART", category: SubjectCategory.NonAcademic, color: "#7C3AED", periods: 2 },
  { name: "Music", shortCode: "MUS", category: SubjectCategory.NonAcademic, color: "#1D4ED8", periods: 2 },
  { name: "Library", shortCode: "LIB", category: SubjectCategory.NonAcademic, color: "#475569", periods: 1 },
];

const BETA_SUBJECTS: SubjectDef[] = [
  { name: "Mathematics", shortCode: "MATH", category: SubjectCategory.Academic, color: "#2563EB", periods: 6 },
  { name: "English", shortCode: "ENG", category: SubjectCategory.Academic, color: "#16A34A", periods: 5 },
  { name: "Science", shortCode: "SCI", category: SubjectCategory.Academic, color: "#DC2626", periods: 4 },
  { name: "Hindi", shortCode: "HIN", category: SubjectCategory.Academic, color: "#9333EA", periods: 4 },
  { name: "Social Studies", shortCode: "SST", category: SubjectCategory.Academic, color: "#0891B2", periods: 4 },
  { name: "Computer Science", shortCode: "CS", category: SubjectCategory.Academic, color: "#CA8A04", periods: 3 },
  { name: "Physics", shortCode: "PHY", category: SubjectCategory.Academic, color: "#DB2777", periods: 5 },
  { name: "Chemistry", shortCode: "CHEM", category: SubjectCategory.Academic, color: "#4F46E5", periods: 5 },
  { name: "Biology", shortCode: "BIO", category: SubjectCategory.Academic, color: "#059669", periods: 4 },
  { name: "Geography", shortCode: "GEO", category: SubjectCategory.Academic, color: "#0D9488", periods: 3 },
  { name: "History", shortCode: "HIS", category: SubjectCategory.Academic, color: "#B45309", periods: 3 },
  { name: "Political Science", shortCode: "POL", category: SubjectCategory.Academic, color: "#7C3AED", periods: 3 },
  { name: "Accountancy", shortCode: "ACC", category: SubjectCategory.Academic, color: "#0E7490", periods: 3 },
  { name: "Physics Lab", shortCode: "PHYL", category: SubjectCategory.Lab, color: "#DB2777", periods: 2 },
  { name: "Chemistry Lab", shortCode: "CHML", category: SubjectCategory.Lab, color: "#4F46E5", periods: 2 },
  { name: "Computer Lab", shortCode: "CSL", category: SubjectCategory.Lab, color: "#CA8A04", periods: 2 },
  { name: "Biology Lab", shortCode: "BIOL", category: SubjectCategory.Lab, color: "#059669", periods: 2 },
  { name: "Games / PE", shortCode: "PE", category: SubjectCategory.Sports, color: "#D97706", periods: 2 },
  { name: "Art", shortCode: "ART", category: SubjectCategory.NonAcademic, color: "#7C3AED", periods: 2 },
  { name: "Music", shortCode: "MUS", category: SubjectCategory.NonAcademic, color: "#1D4ED8", periods: 2 },
];

const FIRST_NAMES = [
  "Ananya", "Aarav", "Ishaan", "Diya", "Kabir", "Saanvi", "Reyansh", "Aadhya", "Vivaan", "Myra",
  "Aditya", "Anika", "Arjun", "Navya", "Rudra", "Kiara", "Dhruv", "Riya", "Karthik", "Meera",
  "Rohan", "Zara", "Nikhil", "Tanvi", "Yash", "Pari", "Dev", "Sara", "Manav", "Ira",
];

const LAST_NAMES = [
  "Sharma", "Kulkarni", "Iyer", "Nair", "Verma", "Patel", "Reddy", "Gupta", "Mehta", "Singh",
  "Rao", "Joshi", "Desai", "Pillai", "Tiwari", "Bose", "Chopra", "Menon", "Kapoor", "Bhat",
];

/* ───────────────────────────── Helpers ───────────────────────────── */

type RoomDef = { roomNumber: string; building: string; capacity: number; roomType: string };

function classroomRooms(prefix: string, start: number, count: number): RoomDef[] {
  return Array.from({ length: count }, (_, i) => ({
    roomNumber: `${prefix}${start + i}`,
    building: "Main Block",
    capacity: 40,
    roomType: "Classroom",
  }));
}

/** Deterministic synthetic full name drawn from the static name pools. */
function makeName(seq: number): string {
  const first = FIRST_NAMES[(seq * 3) % FIRST_NAMES.length]!;
  const last = LAST_NAMES[(seq * 7) % LAST_NAMES.length]!;
  return `${first} ${last}`;
}

/* ───────────────────────────── School seeding ───────────────────────────── */

type SchoolSpec = {
  name: string;
  slug: string;
  domain: string;
  /** Distinct prefix so globally-unique employee codes never collide with other tenants. */
  employeePrefix: string;
  ownerEmail: string;
  adminEmail: string;
  principalEmail: string;
  subjects: SubjectDef[];
  seedNamed: Array<{ name: string; code: string }>;
  rooms: RoomDef[];
  classes: Array<{ grade: number; section: string }>;
  seedIdx: number;
};

async function resetTenant(slug: string): Promise<void> {
  const school = await prisma.school.findUnique({ where: { slug } });
  if (!school) return;
  const schoolId = school.id;

  const bellSchedules = await prisma.bellSchedule.findMany({ where: { schoolId }, select: { id: true } });
  const bellIds = bellSchedules.map((b) => b.id);
  const groups = await prisma.studentGroup.findMany({ where: { schoolId }, select: { id: true } });
  const groupIds = groups.map((g) => g.id);
  const students = await prisma.student.findMany({ where: { schoolId }, select: { id: true } });
  const studentIds = students.map((s) => s.id);
  const parents = await prisma.parent.findMany({ where: { schoolId }, select: { id: true } });
  const parentIds = parents.map((p) => p.id);

  // Children before parents, in FK-safe order.
  await prisma.notificationDeliveryLog.deleteMany({ where: { schoolId } });
  await prisma.substitution.deleteMany({ where: { schoolId } });
  await prisma.teacherAbsence.deleteMany({ where: { schoolId } });
  await prisma.absenceUploadBatch.deleteMany({ where: { schoolId } });
  await prisma.scheduleRequest.deleteMany({ where: { schoolId } });
  await prisma.schedule.deleteMany({ where: { schoolId } });
  await prisma.notification.deleteMany({ where: { schoolId } });
  await prisma.auditLog.deleteMany({ where: { schoolId } });
  await prisma.timetableVersion.deleteMany({ where: { schoolId } });
  if (bellIds.length > 0) await prisma.bellTimeBlock.deleteMany({ where: { bellScheduleId: { in: bellIds } } });
  await prisma.bellSchedule.deleteMany({ where: { schoolId } });
  await prisma.subjectAllocation.deleteMany({ where: { schoolId } });
  await prisma.teacherAssignment.deleteMany({ where: { schoolId } });
  await prisma.teacherAvailability.deleteMany({ where: { schoolId } });
  await prisma.teacherLeave.deleteMany({ where: { schoolId } });
  await prisma.schoolHoliday.deleteMany({ where: { schoolId } });
  await prisma.extraLectureRequest.deleteMany({ where: { schoolId } });
  await prisma.syllabusProgress.deleteMany({ where: { schoolId } });
  await prisma.calendarOverride.deleteMany({ where: { schoolId } });
  await prisma.examSchedule.deleteMany({ where: { schoolId } });
  await prisma.dutyAllocation.deleteMany({ where: { schoolId } });
  await prisma.electiveBasket.deleteMany({ where: { schoolId } });
  if (groupIds.length > 0) await prisma.studentGroupMember.deleteMany({ where: { groupId: { in: groupIds } } });
  await prisma.studentGroup.deleteMany({ where: { schoolId } });
  if (studentIds.length > 0 || parentIds.length > 0) {
    await prisma.parentStudentLink.deleteMany({
      where: { OR: [{ studentId: { in: studentIds } }, { parentId: { in: parentIds } }] },
    });
  }
  await prisma.student.deleteMany({ where: { schoolId } });
  await prisma.parent.deleteMany({ where: { schoolId } });
  await prisma.section.deleteMany({ where: { schoolId } });
  await prisma.department.deleteMany({ where: { schoolId } });
  await prisma.academicYear.deleteMany({ where: { schoolId } });
  await prisma.rbacOverride.deleteMany({ where: { schoolId } });
  await prisma.aiExecutionLog.deleteMany({ where: { schoolId } });
  await prisma.class.deleteMany({ where: { schoolId } });
  await prisma.subject.deleteMany({ where: { schoolId } });
  await prisma.room.deleteMany({ where: { schoolId } });
  await prisma.timeSlot.deleteMany({ where: { schoolId } });
  await prisma.schoolSettings.deleteMany({ where: { schoolId } });

  const memberships = await prisma.schoolMembership.findMany({ where: { schoolId } });
  const userIds = memberships.map((m) => m.userId);
  await prisma.schoolMembership.deleteMany({ where: { schoolId } });
  await prisma.teacher.deleteMany({ where: { schoolId } });
  await prisma.school.delete({ where: { id: schoolId } });
  if (userIds.length > 0) await prisma.user.deleteMany({ where: { id: { in: userIds } } });
}

/** Designated group (grades ≤ 5) -> Wednesday, alternate group (grades ≥ 6) -> Saturday. */
function sportsAllowedDays(grade: number): DayOfWeek[] {
  return grade <= 5 ? [DayOfWeek.Wednesday] : [DayOfWeek.Saturday];
}

/** Deterministic 3-letter alphabetic code (AAA, AAB, …) for a non-negative index. */
function threeLetterCode(index: number): string {
  let n = index % (26 * 26 * 26);
  const chars: string[] = [];
  for (let k = 0; k < 3; k += 1) {
    chars.push(String.fromCharCode(65 + (n % 26)));
    n = Math.floor(n / 26);
  }
  return chars.reverse().join("");
}

/** Per-class weekly allocation plan. Subjects absent from the catalog are skipped. */
function allocationPlan(
  spec: SchoolSpec,
  grade: number,
  classIndex: number,
): Array<{ shortCode: string; periods: number }> {
  const present = new Set(spec.subjects.map((s) => s.shortCode));
  const base: Array<{ shortCode: string; periods: number }> = [];

  if (grade >= 11) {
    // Stream classes
    base.push({ shortCode: "ENG", periods: 5 });
    base.push({ shortCode: "PHY", periods: 5 });
    base.push({ shortCode: "CHEM", periods: 5 });
    base.push({ shortCode: "MATH", periods: 5 });
    base.push({ shortCode: "BIO", periods: 4 });
  } else if (grade >= 9) {
    base.push({ shortCode: "MATH", periods: 6 });
    base.push({ shortCode: "ENG", periods: 5 });
    base.push({ shortCode: "PHY", periods: 4 });
    base.push({ shortCode: "CHEM", periods: 4 });
    base.push({ shortCode: "BIO", periods: 4 });
    base.push({ shortCode: "HIN", periods: 3 });
    base.push({ shortCode: "SST", periods: 3 });
  } else {
    base.push({ shortCode: "MATH", periods: 6 });
    base.push({ shortCode: "ENG", periods: 5 });
    base.push({ shortCode: "SCI", periods: 4 });
    base.push({ shortCode: "HIN", periods: 4 });
    base.push({ shortCode: "SST", periods: 4 });
    base.push({ shortCode: "CS", periods: 3 });
  }

  const plan = base.filter((entry) => present.has(entry.shortCode));

  // One double-block lab per class (rotate through the available labs).
  const labs = spec.subjects.filter((s) => s.category === SubjectCategory.Lab);
  if (labs.length > 0) {
    const lab = labs[classIndex % labs.length]!;
    plan.push({ shortCode: lab.shortCode, periods: 2 });
  }

  // Sports (double block, day-pinned) + non-academic enrichment.
  if (present.has("PE")) plan.push({ shortCode: "PE", periods: 2 });
  if (present.has("ART")) plan.push({ shortCode: "ART", periods: 2 });
  if (present.has("MUS")) plan.push({ shortCode: "MUS", periods: 2 });
  if (present.has("LIB")) plan.push({ shortCode: "LIB", periods: 1 });

  return plan;
}

async function seedSchool(spec: SchoolSpec): Promise<void> {
  const { name, slug, subjects, seedNamed, rooms, classes, seedIdx, employeePrefix } = spec;

  await resetTenant(slug);

  /* Schools + owner/admin/principal accounts */
  const mkUser = async (email: string, role: UserRole) => {
    const passwordHash = await hash(PASSWORD);
    return prisma.user.upsert({
      where: { email },
      create: { email, passwordHash, role, isActive: true },
      update: { passwordHash, role, isActive: true },
    });
  };

  const owner = await mkUser(spec.ownerEmail, UserRole.SchoolOwner);
  const school = await prisma.school.create({
    data: {
      name,
      slug,
      timezone: "Asia/Kolkata",
      academicYear: ACADEMIC_YEAR,
      ownerId: owner.id,
      isActive: true,
      country: "India",
    },
  });
  const admin = await mkUser(spec.adminEmail, UserRole.SchoolAdmin);
  const principal = await mkUser(spec.principalEmail, UserRole.Principal);
  await prisma.schoolMembership.createMany({
    data: [
      { schoolId: school.id, userId: owner.id, role: SchoolMemberRole.SchoolOwner },
      { schoolId: school.id, userId: admin.id, role: SchoolMemberRole.SchoolAdmin },
      { schoolId: school.id, userId: principal.id, role: SchoolMemberRole.Principal },
    ],
  });

  // Settings (working days Mon–Sat). singletonKey must be globally unique per tenant.
  await prisma.schoolSettings.create({
    data: {
      schoolId: school.id,
      singletonKey: school.id.replace(/-/g, ""),
      schoolName: name,
      workingDays: JSON.stringify(DAYS),
      academicYear: ACADEMIC_YEAR,
      defaultPeriodLength: 45,
      timezone: "Asia/Kolkata",
    },
  });

  /* Subjects (with category) */
  const subjectRows = await Promise.all(
    subjects.map((s, i) =>
      prisma.subject.create({
        data: {
          schoolId: school.id,
          name: s.name,
          shortCode: s.shortCode,
          category: s.category,
          color: s.color ?? COLORS[i % COLORS.length],
        },
      }),
    ),
  );
  const subjectByCode = new Map(subjectRows.map((s) => [s.shortCode, s]));

  /* Rooms */
  const roomRows = await Promise.all(
    rooms.map((r) => prisma.room.create({ data: { ...r, schoolId: school.id } })),
  );
  void roomRows;

  /* Time slots (Mon–Sat) */
  await Promise.all(
    SLOT_DEFS.map((ts, sortOrder) =>
      prisma.timeSlot.create({
        data: {
          schoolId: school.id,
          label: ts.label,
          slotType: ts.slotType,
          periodNumber: ts.periodNumber,
          startTime: time(ts.start),
          endTime: time(ts.end),
          isBreak: ts.isBreak,
          sortOrder,
        },
      }),
    ),
  );

  /* Classes */
  const classRows: Array<{ id: string; grade: number; index: number }> = [];
  for (let i = 0; i < classes.length; i += 1) {
    const c = classes[i]!;
    const created = await prisma.class.create({
      data: {
        schoolId: school.id,
        name: `Class ${c.grade}`,
        section: c.section,
        academicYear: ACADEMIC_YEAR,
      },
    });
    classRows.push({ id: created.id, grade: c.grade, index: i });
  }

  /* ── Allocation plan (also drives per-subject teacher demand) ── */
  const classPlans: Array<{
    cls: { id: string; grade: number; index: number };
    plan: Array<{ shortCode: string; periods: number }>;
  }> = [];
  const subjectDemand = new Map<string, number>(); // shortCode -> total weekly periods across classes
  for (const cls of classRows) {
    const plan = allocationPlan(spec, cls.grade, cls.index).filter((e) => subjectByCode.has(e.shortCode));
    classPlans.push({ cls, plan });
    for (const entry of plan) {
      subjectDemand.set(entry.shortCode, (subjectDemand.get(entry.shortCode) ?? 0) + entry.periods);
    }
  }

  /* ── Teachers: demand-aware provisioning so every subject has enough qualified staff ── */
  // A teacher shoulders at most ~24 weekly periods. Sports lectures are pinned to a single
  // weekday per class group, so they need far more parallel staff to remain feasible.
  const specialistTarget = (shortCode: string, demand: number): number => {
    const subject = subjectByCode.get(shortCode);
    if (!subject) return 1;
    if (subject.category === SubjectCategory.Sports) return Math.max(4, Math.ceil(demand / 8));
    return Math.max(1, Math.ceil(demand / 24));
  };

  const teacherRows: Array<{ id: string; specializations: string[]; load: number }> = [];
  const usedAlpha = new Set<string>();
  const usedEmail = new Set<string>();
  const namedByCode = new Map(seedNamed.map((n) => [n.code, n.name]));
  let alphaSeq = 0;
  let teacherSeq = 0;

  const createTeacher = async (fullName: string, primary: string): Promise<void> => {
    teacherSeq += 1;
    const i = teacherSeq - 1;
    let local = fullName.toLowerCase().replace(/[^a-z]+/g, ".");
    if (usedEmail.has(local)) local = `${local}.${teacherSeq}`;
    usedEmail.add(local);
    const email = `${local}@${spec.domain}`;

    let alphaCode = fullName.replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase().padEnd(3, "X");
    if (usedAlpha.has(alphaCode)) {
      do {
        alphaCode = threeLetterCode(alphaSeq);
        alphaSeq += 1;
      } while (usedAlpha.has(alphaCode));
    }
    usedAlpha.add(alphaCode);

    const phone = `+91-9${String(800000000 + seedIdx * 1000 + i).padStart(9, "0")}`;
    const user = await mkUser(email, UserRole.Teacher);
    const teacher = await prisma.teacher.create({
      data: {
        schoolId: school.id,
        userId: user.id,
        fullName,
        employeeCode: `${employeePrefix}-${String(teacherSeq).padStart(3, "0")}`,
        email,
        department: subjectByCode.get(primary)?.name ?? primary,
        numericCode: String(teacherSeq).padStart(3, "0"),
        alphaCode,
        phone,
        whatsappNumber: phone,
        color: COLORS[i % COLORS.length],
      },
    });
    await prisma.schoolMembership.create({
      data: { schoolId: school.id, userId: user.id, role: SchoolMemberRole.Teacher },
    });
    teacherRows.push({ id: teacher.id, specializations: [primary], load: 0 });
  };

  for (const [shortCode, demand] of [...subjectDemand.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    const target = specialistTarget(shortCode, demand);
    for (let k = 0; k < target; k += 1) {
      const named = k === 0 ? namedByCode.get(shortCode) : undefined;
      await createTeacher(named ?? makeName(teacherSeq), shortCode);
    }
  }

  /* ── Teacher assignment: lowest-load qualified teacher (keeps loads even) ── */
  const pickTeacher = (shortCode: string): { id: string; load: number } | null => {
    const pool = teacherRows.filter((t) => t.specializations.includes(shortCode));
    if (pool.length === 0) return null;
    return pool.reduce((best, t) => (t.load < best.load ? t : best));
  };

  const allocationRows: Prisma.SubjectAllocationCreateManyInput[] = [];
  const assignmentRows: Prisma.TeacherAssignmentCreateManyInput[] = [];

  for (const { cls, plan } of classPlans) {
    const allowedDays = sportsAllowedDays(cls.grade);
    for (const entry of plan) {
      const subject = subjectByCode.get(entry.shortCode)!;

      const isLab = subject.category === SubjectCategory.Lab;
      const isSports = subject.category === SubjectCategory.Sports;
      const requiresDouble = isLab || isSports;

      const weeklyPeriods = requiresDouble ? Math.max(2, Math.ceil(entry.periods / 2) * 2) : entry.periods;

      allocationRows.push({
        schoolId: school.id,
        subjectId: subject.id,
        classId: cls.id,
        weeklyMinPeriods: requiresDouble ? 2 : 1,
        weeklyTargetPeriods: weeklyPeriods,
        weeklyMaxPeriods: requiresDouble ? weeklyPeriods : weeklyPeriods + 1,
        isExactQuota: false,
        exactQuota: null,
        requiresLab: isLab,
        requiresDouble,
        requiresTriple: false,
        preferMorning: subject.category === SubjectCategory.Academic && subject.shortCode === "MATH",
        maxPerDay: 2,
        ...(isSports ? { allowedDays: allowedDays as unknown as Prisma.InputJsonValue } : {}),
      });

      const teacher = pickTeacher(entry.shortCode);
      if (teacher) {
        teacher.load += weeklyPeriods;
        assignmentRows.push({
          schoolId: school.id,
          teacherId: teacher.id,
          subjectId: subject.id,
          classId: cls.id,
        });
      }
    }
  }

  await prisma.subjectAllocation.createMany({ data: allocationRows });
  await prisma.teacherAssignment.createMany({ data: assignmentRows });

  console.log(
    `  ✅ ${name} (${slug}): ${classRows.length} classes, ${subjects.length} subjects, ` +
      `${teacherRows.length} teachers, ${allocationRows.length} allocations, ${assignmentRows.length} assignments`,
  );
}

/* ───────────────────────────── Specs ───────────────────────────── */

const ALPHA_CLASSES: Array<{ grade: number; section: string }> = [
  ...Array.from({ length: 10 }, (_, i) => [
    { grade: i + 1, section: "A" },
    { grade: i + 1, section: "B" },
  ]).flat(),
  { grade: 11, section: "Sci" },
  { grade: 11, section: "Com" },
  { grade: 12, section: "Sci" },
  { grade: 12, section: "Com" },
];

const BETA_CLASSES: Array<{ grade: number; section: string }> = [
  { grade: 1, section: "A" },
  { grade: 1, section: "B" },
  { grade: 1, section: "C" },
  ...Array.from({ length: 9 }, (_, i) => [
    { grade: i + 2, section: "A" },
    { grade: i + 2, section: "B" },
  ]).flat(),
  { grade: 11, section: "Sci" },
  { grade: 11, section: "Hum" },
  { grade: 12, section: "Sci" },
  { grade: 12, section: "Hum" },
];

const ALPHA_SPEC: SchoolSpec = {
  name: "Sunrise International",
  slug: "alpha-sunrise-test",
  domain: "alpha.sunrise.test",
  employeePrefix: "SA",
  ownerEmail: "owner@alpha.sunrise.test",
  adminEmail: "admin@alpha.sunrise.test",
  principalEmail: "principal@alpha.sunrise.test",
  subjects: ALPHA_SUBJECTS,
  seedNamed: [
    { name: "Ananya Sharma", code: "MATH" },
    { name: "Rahul Verma", code: "PHY" },
    { name: "Priya Nair", code: "ENG" },
  ],
  rooms: [
    ...classroomRooms("SA-R", 101, 24),
    { roomNumber: "SA-PHYLAB1", building: "Science Wing", capacity: 30, roomType: "Physics Lab" },
    { roomNumber: "SA-CHMLAB1", building: "Science Wing", capacity: 30, roomType: "Chemistry Lab" },
    { roomNumber: "SA-BIOLAB1", building: "Science Wing", capacity: 30, roomType: "Biology Lab" },
    { roomNumber: "SA-SCILAB1", building: "Science Wing", capacity: 30, roomType: "Science Lab" },
    { roomNumber: "SA-CSLAB1", building: "Tech Block", capacity: 35, roomType: "Computer Lab" },
    { roomNumber: "SA-BASKETBALL", building: "Sports Block", capacity: 100, roomType: "Sports" },
    { roomNumber: "SA-PLAYGROUND", building: "Sports Block", capacity: 200, roomType: "Sports" },
    { roomNumber: "SA-ACTIVITY", building: "Arts Block", capacity: 60, roomType: "Activity" },
  ],
  classes: ALPHA_CLASSES,
  seedIdx: 1,
};

const BETA_SPEC: SchoolSpec = {
  name: "Greenfield Public",
  slug: "beta-greenfield-test",
  domain: "beta.greenfield.test",
  employeePrefix: "BG",
  ownerEmail: "owner@beta.greenfield.test",
  adminEmail: "admin@beta.greenfield.test",
  principalEmail: "principal@beta.greenfield.test",
  subjects: BETA_SUBJECTS,
  seedNamed: [
    { name: "Aarav Kulkarni", code: "MATH" },
    { name: "Ishita Reddy", code: "BIO" },
    { name: "Kabir Menon", code: "ENG" },
  ],
  rooms: [
    ...classroomRooms("BG-R", 201, 25),
    { roomNumber: "BG-PHYLABA", building: "Science Wing", capacity: 30, roomType: "Physics Lab" },
    { roomNumber: "BG-CHMLABA", building: "Science Wing", capacity: 30, roomType: "Chemistry Lab" },
    { roomNumber: "BG-BIOLABA", building: "Science Wing", capacity: 30, roomType: "Biology Lab" },
    { roomNumber: "BG-CSLABA", building: "Tech Block", capacity: 35, roomType: "Computer Lab" },
    { roomNumber: "BG-PLAYGROUND", building: "Sports Field", capacity: 200, roomType: "Sports" },
    { roomNumber: "BG-HALL", building: "Main Block", capacity: 120, roomType: "Activity" },
  ],
  classes: BETA_CLASSES,
  seedIdx: 2,
};

async function main(): Promise<void> {
  console.log("🌱 Seeding comprehensive test tenants...\n");
  await seedSchool(ALPHA_SPEC);
  await seedSchool(BETA_SPEC);
  console.log("\n🎉 Test-tenant seed complete!");
  console.log("  Alpha admin : admin@alpha.sunrise.test / School@2025!");
  console.log("  Beta  admin : admin@beta.greenfield.test / School@2025!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
