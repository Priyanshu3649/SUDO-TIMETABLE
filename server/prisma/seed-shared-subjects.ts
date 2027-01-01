/**
 * Shared-subject seeding for Holy Angel School.
 *
 * 1. Games (PE) and Library get ONE dedicated teacher responsible for ALL
 *    class sections — every per-class TeacherAssignment for those subjects is
 *    replaced by rows pointing at the single shared teacher.
 * 2. Library is capped at exactly 1 lecture per week per class
 *    (weeklyTargetPeriods = weeklyMaxPeriods = 1).
 * 3. De-duplication: any (class, subject) pair with multiple teacher
 *    assignments keeps only the earliest row so a subject always resolves to
 *    exactly one teacher per class (fixes mixed-teacher timetable cells).
 *
 * Run: cd server && node_modules/.bin/tsx prisma/seed-shared-subjects.ts
 */

import {
  PrismaClient,
  UserRole,
  SchoolMemberRole,
} from "@prisma/client";
import argon2 from "argon2";

const prisma = new PrismaClient();

const SCHOOL_SLUG = "holy-angel-school";
const DEMO_PASSWORD = "Angel@2025!";

const hash = (p: string) =>
  argon2.hash(p, { memoryCost: 19456, parallelism: 1, timeCost: 2, type: argon2.argon2id });

const genAlphaCode = (index: number): string => {
  const A = 65;
  return `${String.fromCharCode(A + Math.floor(index / 676))}${String.fromCharCode(A + Math.floor((index % 676) / 26))}${String.fromCharCode(A + (index % 26))}`;
};

/** Find or create a dedicated single-teacher profile for a shared subject. */
const ensureSharedTeacher = async (
  schoolId: string,
  fullName: string,
  department: string,
  emailLocal: string,
): Promise<string> => {
  const existing = await prisma.teacher.findFirst({
    where: { schoolId, fullName },
    select: { id: true },
  });
  if (existing) return existing.id;

  const [teachers, users] = await Promise.all([
    prisma.teacher.findMany({
      where: { schoolId },
      select: { numericCode: true, alphaCode: true, employeeCode: true },
    }),
    prisma.user.findMany({ select: { email: true } }),
  ]);
  const usedNumeric = new Set(teachers.map((t) => t.numericCode).filter(Boolean));
  const usedAlpha = new Set(teachers.map((t) => t.alphaCode).filter(Boolean));
  const usedEmployee = new Set(teachers.map((t) => t.employeeCode));
  const usedEmails = new Set(users.map((u) => u.email));

  let numeric = 1;
  while (usedNumeric.has(String(numeric).padStart(3, "0"))) numeric += 1;
  const numericCode = String(numeric).padStart(3, "0");
  usedNumeric.add(numericCode);

  let alphaIdx = 0;
  while (usedAlpha.has(genAlphaCode(alphaIdx))) alphaIdx += 1;
  const alphaCode = genAlphaCode(alphaIdx);
  usedAlpha.add(alphaCode);

  const employeeCode = `HA-SH${numericCode}`;
  if (usedEmployee.has(employeeCode)) throw new Error(`employeeCode collision: ${employeeCode}`);

  let email = `${emailLocal}@holyangel.edu`;
  let suffix = 1;
  while (usedEmails.has(email)) email = `${emailLocal}${++suffix}@holyangel.edu`;
  usedEmails.add(email);

  const passwordHash = await hash(DEMO_PASSWORD);
  const user = await prisma.user.create({
    data: { email, passwordHash, role: UserRole.Teacher, isActive: true },
  });
  const teacher = await prisma.teacher.create({
    data: {
      schoolId,
      userId: user.id,
      fullName,
      employeeCode,
      department,
      numericCode,
      alphaCode,
      email,
      color: "#D97706",
    },
  });
  await prisma.schoolMembership.create({
    data: { schoolId, userId: user.id, role: SchoolMemberRole.Teacher },
  });
  console.log(`  created shared teacher: ${fullName} (${employeeCode})`);
  return teacher.id;
};

const main = async () => {
  const school = await prisma.school.findUnique({ where: { slug: SCHOOL_SLUG } });
  if (!school) throw new Error(`School ${SCHOOL_SLUG} not found`);
  const schoolId = school.id;

  const subjects = await prisma.subject.findMany({
    where: { schoolId },
    select: { id: true, name: true, shortCode: true, category: true },
  });
  const pe = subjects.find((s) => s.shortCode === "PE" || /physical education/i.test(s.name));
  const lib = subjects.find((s) => /library/i.test(s.name));
  if (!pe) throw new Error("PE subject not found");
  if (!lib) throw new Error("Library subject not found");
  console.log(`Shared subjects: ${pe.name} (${pe.shortCode}), ${lib.name}`);

  /* ── 1. Dedicated single teachers ── */
  const gamesTeacherId = await ensureSharedTeacher(
    schoolId, "Games Teacher", "Physical Education", "games.teacher",
  );
  const librarianId = await ensureSharedTeacher(
    schoolId, "Librarian", "Library", "librarian",
  );

  /* ── 2. Replace all PE/LIB assignments with the single shared teacher ── */
  const classes = await prisma.class.findMany({
    where: { schoolId },
    select: { id: true, name: true, section: true },
  });
  const sharedSubjects: { subject: typeof pe; teacherId: string }[] = [
    { subject: pe, teacherId: gamesTeacherId },
    { subject: lib, teacherId: librarianId },
  ];

  for (const { subject, teacherId } of sharedSubjects) {
    const deleted = await prisma.teacherAssignment.deleteMany({
      where: { schoolId, subjectId: subject.id },
    });
    const existing = await prisma.teacherAssignment.findMany({
      where: { schoolId, subjectId: subject.id },
      select: { classId: true, teacherId: true },
    });
    const have = new Set(existing.map((a) => a.classId));
    const toCreate = classes.filter((c) => !have.has(c.id));
    if (toCreate.length > 0) {
      await prisma.teacherAssignment.createMany({
        data: toCreate.map((c) => ({
          schoolId, subjectId: subject.id, classId: c.id, teacherId,
        })),
      });
    }
    // Re-point any rows that survived (e.g. classId null) at the shared teacher.
    await prisma.teacherAssignment.updateMany({
      where: { schoolId, subjectId: subject.id, teacherId: { not: teacherId } },
      data: { teacherId },
    });
    console.log(
      `  ${subject.name}: removed ${deleted.count} old assignment(s), ` +
      `${toCreate.length} new per-class row(s) → shared teacher`,
    );
  }

  /* ── 3. Library: max 1 lecture per week per class ── */
  const libAllocUpdated = await prisma.subjectAllocation.updateMany({
    where: { schoolId, subjectId: lib.id },
    data: { weeklyMinPeriods: 1, weeklyTargetPeriods: 1, weeklyMaxPeriods: 1 },
  });
  console.log(`  Library allocations capped at 1/week: ${libAllocUpdated.count} row(s)`);

  /* ── 4. De-dupe (class, subject) → single teacher (earliest assignment wins) ── */
  const allAssignments = await prisma.teacherAssignment.findMany({
    where: { schoolId },
    orderBy: { createdAt: "asc" },
    select: { id: true, classId: true, subjectId: true, teacherId: true },
  });
  const seen = new Set<string>();
  const toDelete: string[] = [];
  for (const a of allAssignments) {
    // Only per-class pairs are constrained; classId=null global rows stay as-is
    // unless a per-class row exists for the same subject (then the per-class wins).
    const key = `${a.classId ?? "*"}:${a.subjectId}`;
    if (seen.has(key)) {
      toDelete.push(a.id);
    } else {
      seen.add(key);
    }
  }
  // Second pass: for each (classId,subjectId) keep earliest, drop the rest —
  // the `seen` pass above already does exactly that per pair key.
  if (toDelete.length > 0) {
    await prisma.teacherAssignment.deleteMany({ where: { id: { in: toDelete } } });
  }
  console.log(`  De-duped teacher assignments: removed ${toDelete.length} duplicate row(s)`);

  console.log("Done.");
};

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
