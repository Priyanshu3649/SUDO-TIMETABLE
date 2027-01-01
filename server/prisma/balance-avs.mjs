#!/usr/bin/env node
import dotenv from "dotenv";
import { PrismaClient } from "@prisma/client";
import { createHash } from "node:crypto";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: resolve(HERE, "../.env") });

const prisma = new PrismaClient();
const AVS_SLUG = "assam-valley-school";

const uuid5 = (name) => {
  const bytes = createHash("sha1").update(`avs-balance:${name}`).digest();
  bytes[6] = (bytes[6] & 0x0f) | 0x50;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const h = bytes.subarray(0, 16).toString("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`;
};

async function main() {
  const school = await prisma.school.findFirst({ where: { slug: AVS_SLUG } });
  if (!school) {
    console.error("Assam Valley School not found.");
    process.exit(1);
  }
  const schoolId = school.id;

  // 1. Provision rooms if missing
  const existingRooms = await prisma.room.findMany({ where: { schoolId } });
  const existingRoomNums = new Set(existingRooms.map((r) => r.roomNumber));
  const classes = await prisma.class.findMany({ where: { schoolId }, orderBy: [{ name: "asc" }, { section: "asc" }] });

  const roomsToCreate = [];
  classes.forEach((c, idx) => {
    const roomNumber = `CR-${101 + idx}`;
    if (!existingRoomNums.has(roomNumber)) {
      roomsToCreate.push({
        id: uuid5(`room:${schoolId}:${roomNumber}`),
        schoolId,
        roomNumber,
        building: "Main Block",
        capacity: 40,
        roomType: "Classroom",
      });
    }
  });
  const specialRooms = [
    { roomNumber: "PHY-LAB-1", building: "Science Block", capacity: 35, roomType: "Lab" },
    { roomNumber: "CHM-LAB-1", building: "Science Block", capacity: 35, roomType: "Lab" },
    { roomNumber: "BIO-LAB-1", building: "Science Block", capacity: 35, roomType: "Lab" },
    { roomNumber: "CS-LAB-1", building: "Tech Block", capacity: 40, roomType: "Lab" },
    { roomNumber: "CS-LAB-2", building: "Tech Block", capacity: 40, roomType: "Lab" },
    { roomNumber: "LIBRARY-1", building: "Main Block", capacity: 80, roomType: "Library" },
    { roomNumber: "SPORTS-GROUND", building: "Campus", capacity: 120, roomType: "Sports" },
  ];
  for (const sr of specialRooms) {
    if (!existingRoomNums.has(sr.roomNumber)) {
      roomsToCreate.push({ id: uuid5(`room:${schoolId}:${sr.roomNumber}`), schoolId, ...sr });
    }
  }
  if (roomsToCreate.length > 0) {
    await prisma.room.createMany({ data: roomsToCreate, skipDuplicates: true });
  }

  // 2. Ensure Activity subject exists for zero-vacancy fallback
  let activitySub = await prisma.subject.findFirst({
    where: { schoolId, OR: [{ shortCode: "ACT" }, { name: { contains: "ACTIVITY" } }] },
  });
  if (!activitySub) {
    activitySub = await prisma.subject.create({
      data: {
        id: uuid5(`subject:${schoolId}:ACT`),
        schoolId,
        name: "ACTIVITY",
        shortCode: "ACT",
        category: "Academic",
        maxConcurrentClasses: 10,
      },
    });
  }

  // 3. Balance teacher assignments for all subject_allocations without a teacher
  const [teachers, allocations, assignments] = await Promise.all([
    prisma.teacher.findMany({ where: { schoolId }, orderBy: { fullName: "asc" } }),
    prisma.subjectAllocation.findMany({ where: { schoolId }, include: { subject: true, class: true } }),
    prisma.teacherAssignment.findMany({ where: { schoolId } }),
  ]);

  const loadByTeacher = new Map(teachers.map((t) => [t.id, 0]));
  const teachersBySubject = new Map();
  const assignedPairs = new Set();

  for (const a of assignments) {
    loadByTeacher.set(a.teacherId, (loadByTeacher.get(a.teacherId) ?? 0) + 1);
    const list = teachersBySubject.get(a.subjectId) ?? new Set();
    list.add(a.teacherId);
    teachersBySubject.set(a.subjectId, list);
    assignedPairs.add(`${a.classId ?? "*"}:${a.subjectId}`);
  }

  const newAssignments = [];
  for (const alloc of allocations) {
    if (assignedPairs.has(`${alloc.classId}:${alloc.subjectId}`) || assignedPairs.has(`*:${alloc.subjectId}`)) {
      continue;
    }
    const qualified = [...(teachersBySubject.get(alloc.subjectId) ?? [])];
    const pool = qualified.length > 0 ? qualified : teachers.map((t) => t.id);
    pool.sort((a, b) => (loadByTeacher.get(a) ?? 0) - (loadByTeacher.get(b) ?? 0));
    const chosenId = pool[0];
    if (!chosenId) continue;

    newAssignments.push({
      id: uuid5(`assign:${schoolId}:${chosenId}:${alloc.subjectId}:${alloc.classId}`),
      schoolId,
      teacherId: chosenId,
      subjectId: alloc.subjectId,
      classId: alloc.classId,
    });
    loadByTeacher.set(chosenId, (loadByTeacher.get(chosenId) ?? 0) + 1);
    const set = teachersBySubject.get(alloc.subjectId) ?? new Set();
    set.add(chosenId);
    teachersBySubject.set(alloc.subjectId, set);
    assignedPairs.add(`${alloc.classId}:${alloc.subjectId}`);
  }

  // 4. Ensure every teacher has >= 1 assignment (assign any remaining 0-load teacher to Activity for a class)
  const zeroTeachers = teachers.filter((t) => (loadByTeacher.get(t.id) ?? 0) === 0);
  zeroTeachers.forEach((t, idx) => {
    const cls = classes[idx % classes.length];
    if (!cls) return;
    newAssignments.push({
      id: uuid5(`assign-zero:${schoolId}:${t.id}:${activitySub.id}:${cls.id}`),
      schoolId,
      teacherId: t.id,
      subjectId: activitySub.id,
      classId: cls.id,
    });
    loadByTeacher.set(t.id, 1);
  });

  if (newAssignments.length > 0) {
    await prisma.teacherAssignment.createMany({ data: newAssignments, skipDuplicates: true });
  }

  const finalZero = [...loadByTeacher.values()].filter((c) => c === 0).length;
  console.log(
    JSON.stringify(
      {
        schoolId,
        roomsAdded: roomsToCreate.length,
        assignmentsAdded: newAssignments.length,
        totalTeachers: teachers.length,
        teachersWithZeroAssignments: finalZero,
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
