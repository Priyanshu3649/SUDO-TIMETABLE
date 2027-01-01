import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const TEST_SLUGS = ["alpha-sunrise-test", "beta-greenfield-test"];

async function main() {
  for (const slug of TEST_SLUGS) {
    const school = await prisma.school.findUnique({ where: { slug } });
    if (!school) {
      console.log(`Skipped ${slug} (not found)`);
      continue;
    }
    await prisma.schedule.deleteMany({ where: { schoolId: school.id } });
    await prisma.teacherAbsence.deleteMany({ where: { schoolId: school.id } });
    await prisma.teacherAvailability.deleteMany({ where: { schoolId: school.id } });
    await prisma.teacherLeave.deleteMany({ where: { schoolId: school.id } });
    await prisma.teacherAssignment.deleteMany({ where: { schoolId: school.id } });
    await prisma.subjectAllocation.deleteMany({ where: { schoolId: school.id } });
    await prisma.class.deleteMany({ where: { schoolId: school.id } });
    await prisma.subject.deleteMany({ where: { schoolId: school.id } });
    await prisma.room.deleteMany({ where: { schoolId: school.id } });
    await prisma.timeSlot.deleteMany({ where: { schoolId: school.id } });
    await prisma.schoolSettings.deleteMany({ where: { schoolId: school.id } });
    await prisma.schoolMembership.deleteMany({ where: { schoolId: school.id } });
    await prisma.teacher.deleteMany({ where: { schoolId: school.id } });
    await prisma.school.delete({ where: { id: school.id } });
    console.log(`Deleted synthetic test tenant: ${slug}`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
