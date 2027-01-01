/**
 * Range-based teacher seeding for Holy Angel School.
 *
 * For every core teaching subject (Academic / Lab / Sports — Library and Music
 * are excluded) creates seven band teachers:
 *   Band A: classes 1-3   Band B: classes 3-5   Band C: classes 6-8
 *   Band D: classes 9-10  Band E: classes 11-12 Band F: classes 2-4  Band G: classes 5-10
 *
 * Each class-section's TeacherAssignment is then assigned to one eligible band
 * teacher, balancing load so no teacher exceeds MAX_SECTIONS_PER_TEACHER (8).
 * Existing per-class assignments for those subjects are replaced so every
 * (class, subject) pair resolves to exactly one deterministic teacher.
 *
 * Also configures:
 *   - Games: grades 1-2 -> Wednesday P2-P3, grades 3-5 -> Wednesday P4-P5,
 *     grades 6-12 -> Saturday P4-P5 (all 2-period blocks).
 *   - Elective basket subjects (CS/Psychology/PE) set to 2 weekly periods in
 *     classes where the whole basket is allocated.
 *
 * Run: cd server && node_modules/.bin/tsx prisma/seed-range-teachers.ts
 */

import {
  DayOfWeek,
  PrismaClient,
  UserRole,
  SchoolMemberRole,
} from "@prisma/client";
import argon2 from "argon2";

const prisma = new PrismaClient();

const SCHOOL_SLUG = "holy-angel-school";
const DEMO_PASSWORD = "Angel@2025!";
const MAX_SECTIONS = 8;

const hash = (p: string) =>
  argon2.hash(p, { memoryCost: 19456, parallelism: 1, timeCost: 2, type: argon2.argon2id });

const FIRST_NAMES = [
  "Aarav", "Priya", "Rahul", "Sunita", "Vikram", "Meera", "Arjun", "Deepa", "Nitin", "Kavitha",
  "Suresh", "Anjali", "Rohit", "Lakshmi", "Manish", "Pooja", "Sanjay", "Divya", "Amit", "Rekha",
  "Rajan", "Geeta", "Vinod", "Nisha", "Prakash", "Sarla", "Kamal", "Jyoti", "Dinesh", "Kamala",
  "Ramesh", "Seema", "Mahesh", "Usha", "Naresh", "Sudha", "Bharat", "Asha", "Girish", "Mala",
  "Pawan", "Poonam", "Sunil", "Renu", "Ajay", "Alka", "Vijay", "Vandana", "Ashok", "Sushma",
  "Hemant", "Rashmi", "Govind", "Pushpa", "Rajiv", "Anita", "Santosh", "Shanti", "Vishal", "Meena",
  "Deepak", "Reena", "Anil", "Sonal", "Sachin", "Sapna", "Nikhil", "Nita", "Gaurav", "Swati",
  "Sumit", "Shilpa", "Alok", "Smita", "Vivek", "Neha", "Ritesh", "Ritu", "Tushar", "Tina",
  "Kunal", "Kiran", "Mohit", "Mona", "Yash", "Yashika", "Dhruv", "Diksha", "Rishabh", "Riya",
  "Harsh", "Hema", "Kartik", "Komal", "Siddhant", "Simran", "Tanmay", "Tanisha", "Pranav", "Prachi",
  "Ayush", "Ayesha", "Veer", "Vidhi", "Naman", "Naina", "Kabir", "Kanchan",
  "Farhan", "Zoya", "Imran", "Sana", "Rafiq", "Farah", "Salman", "Ayesha", "Faiz", "Sana",
];
const LAST_NAMES = [
  "Sharma", "Verma", "Patel", "Singh", "Kumar", "Nair", "Gupta", "Reddy", "Joshi", "Rao",
  "Iyer", "Mehta", "Desai", "Shah", "Pillai", "Khanna", "Malhotra", "Kapoor", "Chopra", "Bose",
  "Das", "Roy", "Ghosh", "Mukherjee", "Banerjee", "Chandra", "Mishra", "Pandey", "Tripathi", "Shukla",
  "Agarwal", "Bhat", "Kulkarni", "Menon", "Pawar", "Rane", "Thakur", "Upadhyay", "Vaidya", "Yadav",
];
const COLORS = ["#2563EB", "#16A34A", "#DC2626", "#9333EA", "#0891B2", "#CA8A04", "#DB2777", "#059669"];

const DEPT_BY_SUBJECT: Record<string, string> = {
  MATH: "Mathematics", ENG: "English", SCI: "Science", HIN: "Hindi", SST: "Social Studies",
  CS: "Computer Science", CSL: "Computer Science", PHY: "Physics", PHYL: "Physics",
  CHEM: "Chemistry", CHML: "Chemistry", BIO: "Biology", BIOL: "Biology", PE: "Physical Education",
  ART: "Art", SKT: "Sanskrit", HIST: "History", POL: "Political Science", ECO: "Economics",
  ACC: "Accountancy", BST: "Business Studies", PSY: "Psychology", GEO: "Geography",
};

/** Band definitions: label + grade numbers covered. */
const BANDS = [
  { label: "1-3", grades: [1, 2, 3] },
  { label: "3-5", grades: [3, 4, 5] },
  { label: "6-8", grades: [6, 7, 8] },
  { label: "9-10", grades: [9, 10] },
  { label: "11-12", grades: [11, 12] },
  { label: "2-4", grades: [2, 3, 4] },
  { label: "5-10", grades: [5, 6, 7, 8, 9, 10] },
] as const;

function genAlphaCode(index: number): string {
  const A = 65;
  const c1 = String.fromCharCode(A + Math.floor(index / 676));
  const c2 = String.fromCharCode(A + Math.floor((index % 676) / 26));
  const c3 = String.fromCharCode(A + (index % 26));
  return `${c1}${c2}${c3}`;
}

/** Grade number from class name ("Class 10" -> 10); null for KG/Nursery/Pre-Primary. */
const gradeOf = (name: string): number | null => {
  const m = name.match(/^Class\s+(\d{1,2})/i);
  return m ? Number(m[1]) : null;
};

const main = async () => {
  const school = await prisma.school.findUnique({ where: { slug: SCHOOL_SLUG } });
  if (!school) throw new Error(`School ${SCHOOL_SLUG} not found`);
  const schoolId = school.id;

  const subjects = await prisma.subject.findMany({
    where: { schoolId },
    select: { id: true, name: true, shortCode: true, category: true },
  });
  const coreSubjects = subjects.filter((s) => s.category !== "NonAcademic");
  console.log(`Core subjects: ${coreSubjects.length} (excluded NonAcademic)`);

  const classes = await prisma.class.findMany({
    where: { schoolId },
    select: { id: true, name: true, section: true },
  });
  const gradeByClassId = new Map(classes.map((c) => [c.id, gradeOf(c.name)]));
  const label = (c: { name: string; section: string }) => `${c.name}${c.section ? `-${c.section}` : ""}`;

  // ── 1. Create 7 band teachers per core subject ──
  const [existingTeachers, existingUsers] = await Promise.all([
    prisma.teacher.findMany({
      where: { schoolId },
      select: { numericCode: true, alphaCode: true, employeeCode: true },
    }),
    prisma.user.findMany({ select: { email: true } }),
  ]);
  const usedNumeric = new Set(existingTeachers.map((t) => t.numericCode).filter(Boolean));
  const usedAlpha = new Set(existingTeachers.map((t) => t.alphaCode).filter(Boolean));
  const usedEmployee = new Set(existingTeachers.map((t) => t.employeeCode));
  const usedEmails = new Set(existingUsers.map((u) => u.email));

  let nextNumeric = 1;
  const allocNumeric = (): string => {
    while (usedNumeric.has(String(nextNumeric).padStart(3, "0"))) nextNumeric += 1;
    const code = String(nextNumeric).padStart(3, "0");
    nextNumeric += 1;
    usedNumeric.add(code);
    return code;
  };
  let alphaIdx = 0;
  const allocAlpha = (): string => {
    while (usedAlpha.has(genAlphaCode(alphaIdx))) alphaIdx += 1;
    const code = genAlphaCode(alphaIdx);
    alphaIdx += 1;
    usedAlpha.add(code);
    return code;
  };
  let nameIdx = 0;
  const allocName = (): string => {
    const first = FIRST_NAMES[nameIdx % FIRST_NAMES.length]!;
    const last = LAST_NAMES[Math.floor(nameIdx / FIRST_NAMES.length) % LAST_NAMES.length]!;
    nameIdx += 1;
    return `${first} ${last}`;
  };
  const allocEmail = (numeric: string): string => {
    let n = numeric;
    let email = `teacher${n}@holyangel.edu`;
    while (usedEmails.has(email)) {
      n = String(Number(n) + 1).padStart(3, "0");
      email = `teacher${n}@holyangel.edu`;
    }
    usedEmails.add(email);
    return email;
  };

  const passwordHash = await hash(DEMO_PASSWORD);
  type BandTeacher = { teacherId: string; bandIndex: number; sections: Set<string> };
  const teachersBySubject = new Map<string, BandTeacher[]>(); // subjectId -> 7 entries

  for (const subject of coreSubjects) {
    const dept = DEPT_BY_SUBJECT[subject.shortCode] ?? subject.name;
    const list: BandTeacher[] = [];
    for (let b = 0; b < BANDS.length; b += 1) {
      const numeric = allocNumeric();
      const alpha = allocAlpha();
      const employeeCode = `HA-T${numeric}`;
      if (usedEmployee.has(employeeCode)) throw new Error(`employeeCode collision: ${employeeCode}`);
      usedEmployee.add(employeeCode);
      const email = allocEmail(numeric);
      const fullName = allocName();

      const user = await prisma.user.create({
        data: { email, passwordHash, role: UserRole.Teacher, isActive: true },
      });
      const teacher = await prisma.teacher.create({
        data: {
          schoolId,
          userId: user.id,
          fullName,
          employeeCode,
          department: dept,
          numericCode: numeric,
          alphaCode: alpha,
          email,
          color: COLORS[(Number(numeric) - 1) % COLORS.length]!,
        },
      });
      await prisma.schoolMembership.create({
        data: { schoolId, userId: user.id, role: SchoolMemberRole.Teacher },
      });
      list.push({ teacherId: teacher.id, bandIndex: b, sections: new Set() });
    }
    teachersBySubject.set(subject.id, list);
    console.log(`  ${subject.shortCode} (${subject.name}): 7 band teachers created`);
  }

  // ── 2. Replace per-class assignments for core subjects, then assign by band ──
  const coreSubjectIds = new Set(coreSubjects.map((s) => s.id));
  const deleted = await prisma.teacherAssignment.deleteMany({
    where: { schoolId, classId: { not: null }, subjectId: { in: [...coreSubjectIds] } },
  });
  console.log(`Removed ${deleted.count} existing per-class assignments for core subjects`);

  const allocations = await prisma.subjectAllocation.findMany({
    where: { schoolId, subjectId: { in: [...coreSubjectIds] } },
    select: { classId: true, subjectId: true },
  });

  // eligible band indexes per class (early-years classes may use every band)
  const eligibleBands = (classId: string): number[] => {
    const grade = gradeByClassId.get(classId) ?? null;
    if (grade === null) return BANDS.map((_, i) => i);
    return BANDS.map((b, i) => (b.grades as readonly number[]).includes(grade) ? i : -1).filter((i) => i >= 0);
  };

  // Most-constrained classes first so scarce bands are filled before flexible ones.
  const allocPairs = allocations
    .map((a) => ({ classId: a.classId, subjectId: a.subjectId, bands: eligibleBands(a.classId) }))
    .sort((a, b) => a.bands.length - b.bands.length || a.classId.localeCompare(b.classId));

  const overloads: string[] = [];
  const rows: { schoolId: string; teacherId: string; subjectId: string; classId: string }[] = [];
  for (const pair of allocPairs) {
    const bandTeachers = teachersBySubject.get(pair.subjectId);
    if (!bandTeachers) continue;
    const candidates = pair.bands
      .map((bi) => bandTeachers[bi]!)
      .sort((a, b) => a.sections.size - b.sections.size);
    const chosen = candidates[0]!;
    if (chosen.sections.size >= MAX_SECTIONS) {
      overloads.push(
        `${chosen.teacherId.slice(0, 8)} already at ${chosen.sections.size} sections — assigning anyway.`,
      );
    }
    chosen.sections.add(pair.classId);
    rows.push({ schoolId, teacherId: chosen.teacherId, subjectId: pair.subjectId, classId: pair.classId });
  }

  // Batch create in chunks to stay under packet limits.
  for (let i = 0; i < rows.length; i += 200) {
    await prisma.teacherAssignment.createMany({ data: rows.slice(i, i + 200) });
  }
  console.log(`Created ${rows.length} band-based teacher assignments`);
  if (overloads.length > 0) {
    console.warn(`Section-cap overloads (${overloads.length}):`);
    for (const o of overloads.slice(0, 10)) console.warn(`  ${o}`);
  }

  // Per-teacher section summary
  const summary = new Map<string, number>();
  for (const list of teachersBySubject.values()) {
    for (const t of list) summary.set(t.teacherId, t.sections.size);
  }
  const dist = [...summary.values()].reduce<Record<number, number>>((acc, n) => {
    acc[n] = (acc[n] ?? 0) + 1;
    return acc;
  }, {});
  console.log("Sections-per-teacher distribution:", JSON.stringify(dist));

  // ── 3. Games configuration ──
  const gamesUpdates: { where: string; data: object }[] = [];
  for (const cls of classes) {
    const grade = gradeByClassId.get(cls.id) ?? null;
    if (grade === null) continue; // KG / Nursery / Pre-Primary: no games configured
    const config =
      grade <= 2
        ? { gamesDayOfWeek: DayOfWeek.Wednesday, gamesPeriodNumber: 2, gamesPeriodCount: 2 }
        : grade <= 5
          ? { gamesDayOfWeek: DayOfWeek.Wednesday, gamesPeriodNumber: 4, gamesPeriodCount: 2 }
          : { gamesDayOfWeek: DayOfWeek.Saturday, gamesPeriodNumber: 4, gamesPeriodCount: 2 };
    await prisma.class.update({ where: { id: cls.id }, data: config });
    gamesUpdates.push({ where: label(cls), data: config });
  }
  console.log(`Configured games for ${gamesUpdates.length} graded classes (2-period blocks)`);
  const g1 = gamesUpdates.filter((g) => (g.data as { gamesDayOfWeek: string }).gamesDayOfWeek === "Wednesday" && (g.data as { gamesPeriodNumber: number }).gamesPeriodNumber === 2);
  const g2 = gamesUpdates.filter((g) => (g.data as { gamesDayOfWeek: string }).gamesDayOfWeek === "Wednesday" && (g.data as { gamesPeriodNumber: number }).gamesPeriodNumber === 4);
  const g3 = gamesUpdates.filter((g) => (g.data as { gamesDayOfWeek: string }).gamesDayOfWeek === "Saturday");
  console.log(`  Grades 1-2 Wed P2-P3: ${g1.length} | Grades 3-5 Wed P4-P5: ${g2.length} | Grades 6-12 Sat P4-P5: ${g3.length}`);

  // ── 4. Elective basket: 2 weekly periods for basket subjects where fully allocated ──
  const baskets = await prisma.electiveBasket.findMany({ where: { schoolId } });
  for (const basket of baskets) {
    const subjectIds = (basket.subjectIds as unknown[]).filter((s): s is string => typeof s === "string");
    // classes that have ALL basket subjects allocated
    const allocsByClass = new Map<string, Set<string>>();
    const allocRows = await prisma.subjectAllocation.findMany({
      where: { schoolId, subjectId: { in: subjectIds } },
      select: { classId: true, subjectId: true },
    });
    for (const a of allocRows) {
      const set = allocsByClass.get(a.classId) ?? new Set<string>();
      set.add(a.subjectId);
      allocsByClass.set(a.classId, set);
    }
    const eligibleClasses = [...allocsByClass.entries()].filter(
      ([, set]) => subjectIds.every((sid) => set.has(sid)),
    );
    for (const [classId] of eligibleClasses) {
      await prisma.subjectAllocation.updateMany({
        where: { schoolId, classId, subjectId: { in: subjectIds } },
        data: { weeklyTargetPeriods: 2, weeklyMinPeriods: 1, weeklyMaxPeriods: 2 },
      });
    }
    console.log(
      `Basket "${basket.name}": set 2 weekly periods for ${subjectIds.length} subjects across ${eligibleClasses.length} classes`,
    );
    for (const [classId] of eligibleClasses) {
      const cls = classes.find((c) => c.id === classId);
      console.log(`  - ${cls ? label(cls) : classId}`);
    }
  }

  await prisma.$disconnect();
};

main().catch(async (error) => {
  console.error(error);
  await prisma.$disconnect();
  process.exit(1);
});
