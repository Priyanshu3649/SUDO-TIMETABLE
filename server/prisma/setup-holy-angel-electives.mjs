#!/usr/bin/env node
import dotenv from "dotenv";
import { PrismaClient } from "@prisma/client";
import { createHash } from "node:crypto";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: resolve(HERE, "../.env") });

const prisma = new PrismaClient();
const SCHOOL_ID = "8b80b84b-06ba-405c-9e61-7034b3c3c80b";
const CS_ID = "118eb41b-1319-443a-b999-e46474c3c4b6";
const PSY_ID = "597eb7fb-f09e-4186-873b-edfd829e5faa";
const PE_ID = "e551852b-80dc-4f31-80cc-379481d08837";

const uuid5 = (name) => {
  const bytes = createHash("sha1").update(`ha-electives:${name}`).digest();
  bytes[6] = (bytes[6] & 0x0f) | 0x50;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const h = bytes.subarray(0, 16).toString("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`;
};

async function main() {
  // 1. Ensure "Computers" (COMP) and "Games" (GAM) exist for Classes 1-10
  let compSub = await prisma.subject.findFirst({
    where: { schoolId: SCHOOL_ID, OR: [{ shortCode: "COMP" }, { name: "Computers" }] },
  });
  if (!compSub) {
    compSub = await prisma.subject.create({
      data: {
        id: uuid5("subject:COMP"),
        schoolId: SCHOOL_ID,
        name: "Computers",
        shortCode: "COMP",
        category: "Academic",
        maxConcurrentClasses: 99,
        color: "#0EA5E9",
      },
    });
  }

  let gamesSub = await prisma.subject.findFirst({
    where: { schoolId: SCHOOL_ID, OR: [{ shortCode: "GAM" }, { name: "Games" }] },
  });
  if (!gamesSub) {
    gamesSub = await prisma.subject.create({
      data: {
        id: uuid5("subject:GAM"),
        schoolId: SCHOOL_ID,
        name: "Games",
        shortCode: "GAM",
        category: "Sports",
        maxConcurrentClasses: 6,
        color: "#F97316",
      },
    });
  }

  // 2. Remap non-11/12 classes: CS -> COMP, PE -> GAM, remove PSY
  const allClasses = await prisma.class.findMany({ where: { schoolId: SCHOOL_ID } });
  const nonSeniorIds = allClasses
    .filter((c) => c.name !== "Class 11" && c.name !== "Class 12")
    .map((c) => c.id);

  // Move CS allocations on non-senior classes to COMP (avoiding duplicates)
  const nonSeniorCsAllocs = await prisma.subjectAllocation.findMany({
    where: { schoolId: SCHOOL_ID, classId: { in: nonSeniorIds }, subjectId: CS_ID },
  });
  for (const a of nonSeniorCsAllocs) {
    const exists = await prisma.subjectAllocation.findFirst({
      where: { schoolId: SCHOOL_ID, classId: a.classId, subjectId: compSub.id },
    });
    if (exists) {
      await prisma.subjectAllocation.delete({ where: { id: a.id } });
    } else {
      await prisma.subjectAllocation.update({ where: { id: a.id }, data: { subjectId: compSub.id } });
    }
  }

  const nonSeniorPeAllocs = await prisma.subjectAllocation.findMany({
    where: { schoolId: SCHOOL_ID, classId: { in: nonSeniorIds }, subjectId: PE_ID },
  });
  for (const a of nonSeniorPeAllocs) {
    const exists = await prisma.subjectAllocation.findFirst({
      where: { schoolId: SCHOOL_ID, classId: a.classId, subjectId: gamesSub.id },
    });
    if (exists) {
      await prisma.subjectAllocation.delete({ where: { id: a.id } });
    } else {
      await prisma.subjectAllocation.update({ where: { id: a.id }, data: { subjectId: gamesSub.id } });
    }
  }

  await prisma.subjectAllocation.deleteMany({
    where: { schoolId: SCHOOL_ID, classId: { in: nonSeniorIds }, subjectId: PSY_ID },
  });

  // Ensure teacher assignments exist for COMP & GAM on non-senior classes
  const csTeachers = await prisma.teacherAssignment.findMany({
    where: { schoolId: SCHOOL_ID, subjectId: CS_ID },
    take: 3,
  });
  const peTeachers = await prisma.teacherAssignment.findMany({
    where: { schoolId: SCHOOL_ID, subjectId: PE_ID },
    take: 3,
  });
  const teachers = await prisma.teacher.findMany({ where: { schoolId: SCHOOL_ID }, take: 10 });
  const compTeacherId = csTeachers[0]?.teacherId ?? teachers[0]?.id;
  const gamTeacherId = peTeachers[0]?.teacherId ?? teachers[1]?.id;

  if (compTeacherId) {
    await prisma.teacherAssignment.createMany({
      data: nonSeniorIds.map((cid) => ({
        id: uuid5(`ta:COMP:${cid}`),
        schoolId: SCHOOL_ID,
        teacherId: compTeacherId,
        subjectId: compSub.id,
        classId: cid,
      })),
      skipDuplicates: true,
    });
  }
  if (gamTeacherId) {
    await prisma.teacherAssignment.createMany({
      data: nonSeniorIds.map((cid) => ({
        id: uuid5(`ta:GAM:${cid}`),
        schoolId: SCHOOL_ID,
        teacherId: gamTeacherId,
        subjectId: gamesSub.id,
        classId: cid,
      })),
      skipDuplicates: true,
    });
  }

  // 3. Ensure ALL Class 11 (A,B,C,D) and Class 12 (A,B,C,D) have PE, CS, PSY allocated & assigned
  const c11 = allClasses.filter((c) => c.name === "Class 11").map((c) => c.id);
  const c12 = allClasses.filter((c) => c.name === "Class 12").map((c) => c.id);
  const seniorIds = [...c11, ...c12];

  const psyTeacher = await prisma.teacherAssignment.findFirst({ where: { schoolId: SCHOOL_ID, subjectId: PSY_ID } });
  const peTeacher = peTeachers[0];
  const csTeacher = csTeachers[0];
  const distinctTeacherIds = [
    peTeacher?.teacherId ?? teachers[2]?.id,
    csTeacher?.teacherId ?? teachers[3]?.id,
    psyTeacher?.teacherId ?? teachers[4]?.id,
  ];
  // Guarantee 3 distinct teachers
  for (let i = 0; i < 3; i += 1) {
    if (!distinctTeacherIds[i] || distinctTeacherIds.indexOf(distinctTeacherIds[i]) !== i) {
      const alt = teachers.find((t) => !distinctTeacherIds.includes(t.id));
      if (alt) distinctTeacherIds[i] = alt.id;
    }
  }
  const [tPE, tCS, tPSY] = distinctTeacherIds;

  for (const cid of seniorIds) {
    for (const [sid, tid, weekly, reqLab, reqDbl] of [
      [PE_ID, tPE, 4, false, false],
      [CS_ID, tCS, 4, false, false],
      [PSY_ID, tPSY, 4, false, false],
    ]) {
      const existingAlloc = await prisma.subjectAllocation.findFirst({
        where: { schoolId: SCHOOL_ID, classId: cid, subjectId: sid },
      });
      if (!existingAlloc) {
        await prisma.subjectAllocation.create({
          data: {
            id: uuid5(`alloc:${cid}:${sid}`),
            schoolId: SCHOOL_ID,
            classId: cid,
            subjectId: sid,
            weeklyMinPeriods: weekly,
            weeklyTargetPeriods: weekly,
            weeklyMaxPeriods: weekly,
            maxPerDay: 1,
            requiresLab: reqLab,
            requiresDouble: reqDbl,
          },
        });
      } else {
        await prisma.subjectAllocation.update({
          where: { id: existingAlloc.id },
          data: {
            weeklyMinPeriods: weekly,
            weeklyTargetPeriods: weekly,
            weeklyMaxPeriods: weekly,
            requiresLab: reqLab,
            requiresDouble: reqDbl,
          },
        });
      }

      const existingTa = await prisma.teacherAssignment.findFirst({
        where: { schoolId: SCHOOL_ID, classId: cid, subjectId: sid },
      });
      if (!existingTa && tid) {
        await prisma.teacherAssignment.create({
          data: {
            id: uuid5(`ta:${cid}:${sid}`),
            schoolId: SCHOOL_ID,
            teacherId: tid,
            subjectId: sid,
            classId: cid,
          },
        });
      } else if (existingTa && tid && existingTa.teacherId !== tid) {
        await prisma.teacherAssignment.update({
          where: { id: existingTa.id },
          data: { teacherId: tid },
        });
      }
    }
  }

  // 4. Configure grade-level Elective Baskets for Class 11 and Class 12
  await prisma.electiveBasket.deleteMany({ where: { schoolId: SCHOOL_ID } });
  await prisma.electiveBasket.createMany({
    data: [
      {
        id: uuid5("basket:Class11"),
        schoolId: SCHOOL_ID,
        name: "Class 11 Elective (PE/CS/PSY)",
        classIds: c11,
        subjectIds: [PE_ID, CS_ID, PSY_ID],
      },
      {
        id: uuid5("basket:Class12"),
        schoolId: SCHOOL_ID,
        name: "Class 12 Elective (PE/CS/PSY)",
        classIds: c12,
        subjectIds: [PE_ID, CS_ID, PSY_ID],
      },
    ],
  });

  console.log(
    JSON.stringify(
      {
        compSubjectId: compSub.id,
        gamesSubjectId: gamesSub.id,
        remappedCS: nonSeniorCsAllocs.length,
        remappedPE: nonSeniorPeAllocs.length,
        class11Sections: c11.length,
        class12Sections: c12.length,
        electiveTeachers: { PE: tPE, CS: tCS, PSY: tPSY },
      },
      null,
      2,
    ),
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
