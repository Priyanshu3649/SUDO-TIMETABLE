import { PrismaClient, SubjectCategory } from "@prisma/client";

/**
 * Idempotent demo seeder for the Academic Setup module.
 *
 * Populates the two live demonstration schools ("Sunrise International School"
 * and "Greenfield Academy") with the supporting records required by:
 *   - Subject–Class Mapping  (subject_allocations)
 *   - Teacher Assignment     (teacher_assignments)
 *
 * It also guarantees each school owns the double-lecture subjects used by the
 * "Add Session" subject dropdown:
 *   - Physics Lab / Chemistry Lab / Biology Lab / Computer Lab  (category Lab)
 *   - Physical Education (PE) reclassified to category Sports
 *
 * Every write is an upsert keyed on the table's unique constraints, so the
 * script is safe to re-run without duplicating rows.
 */

const prisma = new PrismaClient();

/** Stable ids for the two demo tenants created by prisma/seed.ts. */
const TARGET_SCHOOL_IDS = [
  "57bc933a-2a65-4972-8327-364c87e9b702", // Sunrise International School
  "2f859632-32a7-48a2-9e33-0b415e738507", // Greenfield Academy
];

const TARGET_SCHOOL_NAMES = ["Sunrise International School", "Greenfield Academy"];

const LAB_SUBJECTS = [
  { name: "Physics Lab", shortCode: "PHYL", color: "#DB2777" },
  { name: "Chemistry Lab", shortCode: "CHML", color: "#4F46E5" },
  { name: "Biology Lab", shortCode: "BIOL", color: "#059669" },
  { name: "Computer Lab", shortCode: "CSL", color: "#CA8A04" },
];

/** Maps a lab subject code to the department keyword of a suitable teacher. */
const LAB_DEPARTMENT_KEYWORD: Record<string, string> = {
  PHYL: "physics",
  CHML: "chemistry",
  BIOL: "biology",
  CSL: "computer",
};

type Quota = {
  weeklyMinPeriods: number;
  weeklyTargetPeriods: number;
  weeklyMaxPeriods: number;
  requiresLab: boolean;
  requiresDouble: boolean;
};

/** Per-category weekly quota. Lab/Sports are forced to consecutive double blocks. */
function quotaFor(category: SubjectCategory): Quota {
  switch (category) {
    case SubjectCategory.Lab:
      return {
        requiresDouble: true,
        requiresLab: true,
        weeklyMaxPeriods: 2,
        weeklyMinPeriods: 2,
        weeklyTargetPeriods: 2,
      };
    case SubjectCategory.Sports:
      return {
        requiresDouble: true,
        requiresLab: false,
        weeklyMaxPeriods: 2,
        weeklyMinPeriods: 2,
        weeklyTargetPeriods: 2,
      };
    case SubjectCategory.NonAcademic:
      return {
        requiresDouble: false,
        requiresLab: false,
        weeklyMaxPeriods: 2,
        weeklyMinPeriods: 1,
        weeklyTargetPeriods: 2,
      };
    default:
      return {
        requiresDouble: false,
        requiresLab: false,
        weeklyMaxPeriods: 6,
        weeklyMinPeriods: 3,
        weeklyTargetPeriods: 5,
      };
  }
}

type TeacherRow = { id: string; fullName: string; department: string };
type SubjectRow = { id: string; name: string; shortCode: string; category: SubjectCategory };

/**
 * Deterministically pick a teacher for a subject within a class, preferring an
 * exact department match, then a lab-related department, then round-robin.
 */
function pickTeacher(teachers: TeacherRow[], subject: SubjectRow, classIndex: number): TeacherRow {
  const name = subject.name.toLowerCase();
  const exact = teachers.filter((t) => t.department.toLowerCase() === name);
  if (exact.length > 0) return exact[classIndex % exact.length]!;

  const keyword = LAB_DEPARTMENT_KEYWORD[subject.shortCode];
  if (keyword) {
    const related = teachers.filter((t) => t.department.toLowerCase().includes(keyword));
    if (related.length > 0) return related[classIndex % related.length]!;
  }

  return teachers[classIndex % teachers.length]!;
}

async function seedSchool(schoolId: string, schoolName: string): Promise<void> {
  const [subjects, classes, teachers] = await Promise.all([
    prisma.subject.findMany({ where: { schoolId } }),
    prisma.class.findMany({
      orderBy: [{ name: "asc" }, { section: "asc" }],
      where: { schoolId },
    }),
    prisma.teacher.findMany({ orderBy: { fullName: "asc" }, where: { schoolId } }),
  ]);

  if (classes.length === 0 || teachers.length === 0) {
    console.warn(
      `  ⚠️  ${schoolName}: skipped (classes=${classes.length}, teachers=${teachers.length}).`,
    );
    return;
  }

  const subjectByCode = new Map(subjects.map((s) => [s.shortCode.toUpperCase(), s]));

  // Reclassify an existing "Physical Education" subject as Sports so it becomes
  // a double-lecture subject without creating a duplicate short code.
  const existingPe = subjectByCode.get("PE");
  if (existingPe && existingPe.category !== SubjectCategory.Sports) {
    const updated = await prisma.subject.update({
      data: { category: SubjectCategory.Sports },
      where: { id: existingPe.id },
    });
    subjectByCode.set("PE", updated);
  }

  // Ensure the laboratory subjects exist.
  for (const lab of LAB_SUBJECTS) {
    if (subjectByCode.has(lab.shortCode)) continue;
    const created = await prisma.subject.create({
      data: {
        category: SubjectCategory.Lab,
        color: lab.color,
        name: lab.name,
        schoolId,
        shortCode: lab.shortCode,
      },
    });
    subjectByCode.set(lab.shortCode, created);
  }

  const allSubjects = [...subjectByCode.values()];

  let allocationCount = 0;
  let assignmentCount = 0;

  for (let classIndex = 0; classIndex < classes.length; classIndex += 1) {
    const cls = classes[classIndex]!;

    for (const subject of allSubjects) {
      const quota = quotaFor(subject.category);

      await prisma.subjectAllocation.upsert({
        create: {
          classId: cls.id,
          exactQuota: null,
          isExactQuota: false,
          maxPerDay: 2,
          preferMorning: false,
          requiresTriple: false,
          schoolId,
          subjectId: subject.id,
          ...quota,
        },
        update: quota,
        where: {
          schoolId_subjectId_classId: {
            classId: cls.id,
            schoolId,
            subjectId: subject.id,
          },
        },
      });
      allocationCount += 1;

      const teacher = pickTeacher(teachers, subject, classIndex);
      await prisma.teacherAssignment.upsert({
        create: {
          classId: cls.id,
          schoolId,
          subjectId: subject.id,
          teacherId: teacher.id,
        },
        update: {},
        where: {
          schoolId_teacherId_subjectId_classId: {
            classId: cls.id,
            schoolId,
            subjectId: subject.id,
            teacherId: teacher.id,
          },
        },
      });
      assignmentCount += 1;
    }
  }

  console.log(
    `  ✅ ${schoolName}: ${allocationCount} allocations, ${assignmentCount} assignments ` +
      `(${allSubjects.length} subjects × ${classes.length} classes)`,
  );
}

async function main(): Promise<void> {
  console.log("🌱 Seeding demo allocations & teacher assignments...\n");

  const schools = await prisma.school.findMany({
    select: { id: true, name: true },
    where: {
      OR: [
        { id: { in: TARGET_SCHOOL_IDS } },
        { name: { in: TARGET_SCHOOL_NAMES } },
      ],
    },
  });

  if (schools.length === 0) {
    console.error("❌ No target schools found. Run `pnpm prisma:seed` first.");
    process.exitCode = 1;
    return;
  }

  for (const school of schools) {
    await seedSchool(school.id, school.name);
  }

  console.log("\n🎉 Demo allocation seed complete!");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
