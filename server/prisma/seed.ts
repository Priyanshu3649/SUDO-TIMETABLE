import {
  DayOfWeek,
  PrismaClient,
  ScheduleStatus,
  UserRole,
  SchoolMemberRole,
} from "@prisma/client";
import argon2 from "argon2";

const prisma = new PrismaClient();

const ACADEMIC_YEAR = "2025-2026";
const SUPER_ADMIN_EMAIL = "super.admin@sudott.com";
const DEMO_PASSWORD = "School@2025!";
const SUPER_ADMIN_PASSWORD = "Admin@2025!";

const hash = (p: string) =>
  argon2.hash(p, { memoryCost: 19456, parallelism: 1, timeCost: 2, type: argon2.argon2id });

const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]/g, "");

const time = (v: string) => new Date(`1970-01-01T${v}.000Z`);

const COLORS = [
  "#2563EB", "#16A34A", "#DC2626", "#9333EA", "#0891B2",
  "#CA8A04", "#DB2777", "#4F46E5", "#059669", "#D97706",
  "#7C3AED", "#1D4ED8",
];

const SUBJECTS = [
  { name: "Mathematics",        shortCode: "MATH", color: "#2563EB", weeklyPeriods: 5, requiresDouble: false, requiresLab: false, maxPerDay: 2 },
  { name: "English",            shortCode: "ENG",  color: "#16A34A", weeklyPeriods: 5, requiresDouble: false, requiresLab: false, maxPerDay: 2 },
  { name: "Science",            shortCode: "SCI",  color: "#DC2626", weeklyPeriods: 4, requiresDouble: false, requiresLab: false, maxPerDay: 2 },
  { name: "Hindi",              shortCode: "HIN",  color: "#9333EA", weeklyPeriods: 4, requiresDouble: false, requiresLab: false, maxPerDay: 2 },
  { name: "Social Studies",     shortCode: "SST",  color: "#0891B2", weeklyPeriods: 4, requiresDouble: false, requiresLab: false, maxPerDay: 2 },
  { name: "Computer Science",   shortCode: "CS",   color: "#CA8A04", weeklyPeriods: 2, requiresDouble: true,  requiresLab: true,  maxPerDay: 2 },
  { name: "Physics",            shortCode: "PHY",  color: "#DB2777", weeklyPeriods: 4, requiresDouble: false, requiresLab: false, maxPerDay: 2 },
  { name: "Chemistry",          shortCode: "CHEM", color: "#4F46E5", weeklyPeriods: 4, requiresDouble: false, requiresLab: false, maxPerDay: 2 },
  { name: "Biology",            shortCode: "BIO",  color: "#059669", weeklyPeriods: 4, requiresDouble: false, requiresLab: false, maxPerDay: 2 },
  { name: "Physical Education", shortCode: "PE",   color: "#D97706", weeklyPeriods: 2, requiresDouble: true,  requiresLab: false, maxPerDay: 2 },
  { name: "Art",                shortCode: "ART",  color: "#7C3AED", weeklyPeriods: 2, requiresDouble: false, requiresLab: false, maxPerDay: 2 },
  { name: "Music",              shortCode: "MUS",  color: "#1D4ED8", weeklyPeriods: 2, requiresDouble: false, requiresLab: false, maxPerDay: 2 },
];
// Total: 42 periods = 7 slots × 6 days → every cell filled

const TEACHER_PROFILES = [
  { name: "Aarav Sharma",   dept: "Mathematics",         alpha: "AAS" },
  { name: "Priya Nair",     dept: "English",             alpha: "PRN" },
  { name: "Rahul Verma",    dept: "Science",             alpha: "RHV" },
  { name: "Sunita Patel",   dept: "Hindi",               alpha: "SNP" },
  { name: "Vikram Singh",   dept: "Social Studies",      alpha: "VKS" },
  { name: "Meera Joshi",    dept: "Computer Science",    alpha: "MRJ" },
  { name: "Arjun Kumar",    dept: "Physics",             alpha: "ARK" },
  { name: "Deepa Reddy",    dept: "Chemistry",           alpha: "DPR" },
  { name: "Nitin Gupta",    dept: "Biology",             alpha: "NTG" },
  { name: "Kavitha Rao",    dept: "Physical Education",  alpha: "KVR" },
  { name: "Suresh Iyer",    dept: "Mathematics",         alpha: "SRI" },
  { name: "Anjali Mehta",   dept: "English",             alpha: "ANM" },
  { name: "Rohit Desai",    dept: "Science",             alpha: "RHD" },
  { name: "Lakshmi Pillai", dept: "Art",                 alpha: "LKP" },
  { name: "Manish Tiwari",  dept: "Music",               alpha: "MNT" },
];

const TIME_SLOT_DEFS = [
  { label: "Assembly", slotType: "Assembly", periodNumber: 10, start: "07:45:00", end: "08:00:00", isBreak: true  },
  { label: "Period 1", slotType: "Period",   periodNumber: 1,  start: "08:00:00", end: "08:45:00", isBreak: false },
  { label: "Period 2", slotType: "Period",   periodNumber: 2,  start: "08:50:00", end: "09:35:00", isBreak: false },
  { label: "Period 3", slotType: "Period",   periodNumber: 3,  start: "09:40:00", end: "10:25:00", isBreak: false },
  { label: "Break",    slotType: "Break",    periodNumber: 11, start: "10:25:00", end: "10:40:00", isBreak: true  },
  { label: "Period 4", slotType: "Period",   periodNumber: 4,  start: "10:40:00", end: "11:25:00", isBreak: false },
  { label: "Period 5", slotType: "Period",   periodNumber: 5,  start: "11:30:00", end: "12:15:00", isBreak: false },
  { label: "Lunch",    slotType: "Lunch",    periodNumber: 12, start: "12:15:00", end: "12:55:00", isBreak: true  },
  { label: "Period 6", slotType: "Period",   periodNumber: 6,  start: "12:55:00", end: "13:40:00", isBreak: false },
  { label: "Period 7", slotType: "Period",   periodNumber: 7,  start: "13:45:00", end: "14:30:00", isBreak: false },
];

const DAYS: DayOfWeek[] = [
  DayOfWeek.Monday,
  DayOfWeek.Tuesday,
  DayOfWeek.Wednesday,
  DayOfWeek.Thursday,
  DayOfWeek.Friday,
  DayOfWeek.Saturday,
];

async function resetDatabase() {
  // Delete in correct FK-safe order (children before parents)
  await prisma.auditLog.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.notificationDeliveryLog.deleteMany();
  await prisma.scheduleRequest.deleteMany();
  await prisma.schedule.deleteMany();
  await prisma.substitution.deleteMany();
  await prisma.teacherAbsence.deleteMany();
  await prisma.absenceUploadBatch.deleteMany();
  await prisma.extraLectureRequest.deleteMany();
  await prisma.syllabusProgress.deleteMany();
  await prisma.calendarOverride.deleteMany();
  await prisma.timetableVersion.deleteMany();
  await prisma.bellTimeBlock.deleteMany();
  await prisma.bellSchedule.deleteMany();
  await prisma.subjectAllocation.deleteMany();
  await prisma.teacherAssignment.deleteMany();
  await prisma.teacher.deleteMany();
  await prisma.refreshToken.deleteMany();
  await prisma.invitation.deleteMany();
  await prisma.schoolMembership.deleteMany();
  await prisma.schoolSettings.deleteMany();
  await prisma.timeSlot.deleteMany();
  await prisma.subject.deleteMany();
  await prisma.room.deleteMany();
  await prisma.class.deleteMany();
  // Delete schools — this cascades cleanly now
  await prisma.school.deleteMany();
  await prisma.user.deleteMany();
}

async function seedSchool(opts: {
  name: string;
  emailDomain: string;
  ownerEmail: string;
  adminEmail: string;
  idx: number;
}) {
  const { name, emailDomain, ownerEmail, adminEmail, idx } = opts;

  // Owner
  const ownerUser = await prisma.user.create({
    data: {
      email: ownerEmail,
      passwordHash: await hash(DEMO_PASSWORD),
      role: UserRole.SchoolOwner,
      isActive: true,
    },
  });

  // School
  const school = await prisma.school.create({
    data: {
      name,
      slug: `${slugify(name)}-${idx}`,
      timezone: "Asia/Kolkata",
      academicYear: ACADEMIC_YEAR,
      ownerId: ownerUser.id,
      isActive: true,
      country: "India",
    },
  });

  // Admin
  const adminUser = await prisma.user.create({
    data: {
      email: adminEmail,
      passwordHash: await hash(DEMO_PASSWORD),
      role: UserRole.SchoolAdmin,
      isActive: true,
    },
  });

  await prisma.schoolMembership.createMany({
    data: [
      { schoolId: school.id, userId: ownerUser.id, role: SchoolMemberRole.SchoolOwner },
      { schoolId: school.id, userId: adminUser.id, role: SchoolMemberRole.SchoolAdmin },
    ],
  });

  // Subjects — only store name/shortCode/color; periods go on SubjectAllocation
  const subjects = await Promise.all(
    SUBJECTS.map((s) =>
      prisma.subject.create({
        data: { name: s.name, shortCode: s.shortCode, color: s.color, schoolId: school.id },
      }),
    ),
  );

  // Rooms
  const roomDefs = [
    ...Array.from({ length: 12 }, (_, i) => ({
      roomNumber: `CR-${String(i + 101).padStart(3, "0")}`,
      building: "Main Block",
      capacity: 40,
      roomType: "Classroom",
    })),
    ...Array.from({ length: 3 }, (_, i) => ({
      roomNumber: `SL-${String(i + 201).padStart(3, "0")}`,
      building: "Science Wing",
      capacity: 30,
      roomType: "Science Lab",
    })),
    ...Array.from({ length: 2 }, (_, i) => ({
      roomNumber: `CL-${String(i + 301).padStart(3, "0")}`,
      building: "Tech Block",
      capacity: 35,
      roomType: "Computer Lab",
    })),
    { roomNumber: "GY-001", building: "Sports Block", capacity: 100, roomType: "Gymnasium" },
  ];
  const rooms = await Promise.all(
    roomDefs.map((r) => prisma.room.create({ data: { ...r, schoolId: school.id } })),
  );
  const classrooms = rooms.filter((r) => r.roomType === "Classroom");

  // Time slots
  const timeSlots = await Promise.all(
    TIME_SLOT_DEFS.map((ts, sortOrder) =>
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
  const teachingSlots = timeSlots.filter((ts) => !ts.isBreak);

  // Teachers
  const teachers = [];
  for (let i = 0; i < TEACHER_PROFILES.length; i++) {
    const tp = TEACHER_PROFILES[i]!;
    const emailLocal = tp.name.toLowerCase().replace(/\s+/g, ".");
    const tUser = await prisma.user.create({
      data: {
        email: `${emailLocal}@${emailDomain}`,
        passwordHash: await hash(DEMO_PASSWORD),
        role: UserRole.Teacher,
        isActive: true,
      },
    });
    const teacher = await prisma.teacher.create({
      data: {
        schoolId: school.id,
        userId: tUser.id,
        fullName: tp.name,
        employeeCode: `T${String(idx).padStart(1, "0")}${String(i + 1).padStart(3, "0")}`,
        department: tp.dept,
        numericCode: String(i + 1).padStart(3, "0"),
        alphaCode: tp.alpha,
        phone: `+91-9${String(800000000 + idx * 100 + i)}`,
        whatsappNumber: `+91-9${String(800000000 + idx * 100 + i)}`,
        color: COLORS[i % COLORS.length]!,
      },
    });
    await prisma.schoolMembership.create({
      data: { schoolId: school.id, userId: tUser.id, role: SchoolMemberRole.Teacher },
    });
    teachers.push(teacher);
  }

  // Classes: Class 1–10, sections A B C
  const classes = [];
  const classTeacherMap = new Map<string, (typeof teachers)[0]>();
  let ctIdx = 0;
  for (let grade = 1; grade <= 10; grade++) {
    for (const section of ["A", "B", "C"]) {
      const cls = await prisma.class.create({
        data: {
          schoolId: school.id,
          name: `Class ${grade}`,
          section,
          academicYear: ACADEMIC_YEAR,
        },
      });
      classTeacherMap.set(cls.id, teachers[ctIdx % teachers.length]!);
      ctIdx++;
      classes.push(cls);
    }
  }

  // Build a dept→subject map for teacher-subject matching
  const deptSubjectMap: Record<string, (typeof subjects)[0]> = {
    Mathematics:        subjects.find((s) => s.shortCode === "MATH")!,
    English:            subjects.find((s) => s.shortCode === "ENG")!,
    Science:            subjects.find((s) => s.shortCode === "SCI")!,
    Hindi:              subjects.find((s) => s.shortCode === "HIN")!,
    "Social Studies":   subjects.find((s) => s.shortCode === "SST")!,
    "Computer Science": subjects.find((s) => s.shortCode === "CS")!,
    Physics:            subjects.find((s) => s.shortCode === "PHY")!,
    Chemistry:          subjects.find((s) => s.shortCode === "CHEM")!,
    Biology:            subjects.find((s) => s.shortCode === "BIO")!,
    "Physical Education": subjects.find((s) => s.shortCode === "PE")!,
    Art:                subjects.find((s) => s.shortCode === "ART")!,
    Music:              subjects.find((s) => s.shortCode === "MUS")!,
  };

  // Build teacher→primary subject map
  const teacherSubjectMap = new Map<string, (typeof subjects)[0]>();
  for (const t of teachers) {
    const subj = deptSubjectMap[t.department];
    if (subj) teacherSubjectMap.set(t.id, subj);
  }

  // Create SubjectAllocations and TeacherAssignments for every class × subject
  // These are what the generator uses — weekly targets sum to 42 (7 slots × 6 days)
  for (const cls of classes) {
    for (const subjectDef of SUBJECTS) {
      const subj = subjects.find((s) => s.shortCode === subjectDef.shortCode)!;
      // Find best teacher for this subject
      const teacher =
        teachers.find((t) => deptSubjectMap[t.department]?.id === subj.id) ??
        teachers[classes.indexOf(cls) % teachers.length]!;

      await prisma.subjectAllocation.upsert({
        where: { schoolId_subjectId_classId: { schoolId: school.id, subjectId: subj.id, classId: cls.id } },
        update: {},
        create: {
          schoolId: school.id,
          subjectId: subj.id,
          classId: cls.id,
          weeklyMinPeriods: subjectDef.requiresDouble ? 2 : Math.max(1, subjectDef.weeklyPeriods - 1),
          weeklyTargetPeriods: subjectDef.weeklyPeriods,
          weeklyMaxPeriods: subjectDef.weeklyPeriods + 1,
          isExactQuota: true,
          exactQuota: subjectDef.weeklyPeriods,
          requiresDouble: subjectDef.requiresDouble,
          requiresLab: subjectDef.requiresLab,
          maxPerDay: subjectDef.maxPerDay,
          preferMorning: ["MATH", "ENG", "PHY", "CHEM"].includes(subjectDef.shortCode),
        },
      });

      await prisma.teacherAssignment.upsert({
        where: { schoolId_teacherId_subjectId_classId: { schoolId: school.id, teacherId: teacher.id, subjectId: subj.id, classId: cls.id } },
        update: {},
        create: { schoolId: school.id, teacherId: teacher.id, subjectId: subj.id, classId: cls.id },
      });
    }
  }

  // Generate timetable
  const occupiedTeacher = new Set<string>();
  const occupiedRoom    = new Set<string>();
  const occupiedClass   = new Set<string>();

  const scheduleRows: {
    schoolId: string;
    classId: string;
    subjectId: string;
    teacherId: string;
    roomId: string;
    timeSlotId: string;
    dayOfWeek: DayOfWeek;
    status: ScheduleStatus;
  }[] = [];

  for (let ci = 0; ci < classes.length; ci++) {
    const cls = classes[ci]!;
    const classTeacher = classTeacherMap.get(cls.id)!;
    const homeRoom = classrooms[ci % classrooms.length]!;

    for (const day of DAYS) {
      for (let si = 0; si < teachingSlots.length; si++) {
        const slot = teachingSlots[si]!;
        const ck = `${cls.id}:${day}:${slot.id}`;
        if (occupiedClass.has(ck)) continue;

        let teacher: (typeof teachers)[0];
        let subject: (typeof subjects)[0];
        let room = homeRoom;

        if (si === 0) {
          // Period 1: class teacher always
          teacher = classTeacher;
          subject = deptSubjectMap[classTeacher.department] ?? subjects[0]!;
        } else {
          // Rotate subjects for variety
          const subjectIdx = (ci * 7 + si + DAYS.indexOf(day) * 3) % subjects.length;
          subject = subjects[subjectIdx]!;

          // Find teacher qualified for this subject
          const preferredTeacher = teachers.find(
            (t) => t.department === subject.name ||
                   deptSubjectMap[t.department]?.id === subject.id,
          );
          const candidateTeacher = preferredTeacher ?? teachers[(ci + si) % teachers.length]!;

          // Pick free teacher
          let chosenTeacher: (typeof teachers)[0] | undefined;
          for (let attempt = 0; attempt < teachers.length; attempt++) {
            const t = teachers[(teachers.indexOf(candidateTeacher) + attempt) % teachers.length]!;
            if (!occupiedTeacher.has(`${t.id}:${day}:${slot.id}`)) {
              chosenTeacher = t;
              break;
            }
          }
          if (!chosenTeacher) continue;
          teacher = chosenTeacher;

          // Lab rooms for science subjects
          if (["PHY", "CHEM", "BIO", "SCI"].includes(subject.shortCode)) {
            const lab = rooms.find(
              (r) => r.roomType === "Science Lab" &&
                     !occupiedRoom.has(`${r.id}:${day}:${slot.id}`),
            );
            if (lab) room = lab;
          } else if (subject.shortCode === "CS") {
            const lab = rooms.find(
              (r) => r.roomType === "Computer Lab" &&
                     !occupiedRoom.has(`${r.id}:${day}:${slot.id}`),
            );
            if (lab) room = lab;
          }
        }

        const tk = `${teacher.id}:${day}:${slot.id}`;
        const rk = `${room.id}:${day}:${slot.id}`;

        if (occupiedTeacher.has(tk)) continue;
        if (occupiedRoom.has(rk)) continue;

        occupiedTeacher.add(tk);
        occupiedRoom.add(rk);
        occupiedClass.add(ck);

        scheduleRows.push({
          schoolId: school.id,
          classId: cls.id,
          subjectId: subject.id,
          teacherId: teacher.id,
          roomId: room.id,
          timeSlotId: slot.id,
          dayOfWeek: day,
          status: ScheduleStatus.Published,
        });
      }
    }
  }

  // Insert in batches
  for (let i = 0; i < scheduleRows.length; i += 100) {
    await prisma.schedule.createMany({ data: scheduleRows.slice(i, i + 100) });
  }

  // Create a default bell schedule
  const bellSchedule = await prisma.bellSchedule.create({
    data: {
      schoolId: school.id,
      name: "Regular Day Schedule",
      templateType: "Regular",
      isActive: true,
      isDefault: true,
      applicableDays: JSON.stringify(["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"]),
    },
  });
  for (let i = 0; i < TIME_SLOT_DEFS.length; i++) {
    const ts = TIME_SLOT_DEFS[i]!;
    const startParts = ts.start.split(":").map(Number);
    const endParts   = ts.end.split(":").map(Number);
    const duration   = ((endParts[0]! * 60 + endParts[1]!) - (startParts[0]! * 60 + startParts[1]!));
    await prisma.bellTimeBlock.create({
      data: {
        bellScheduleId: bellSchedule.id,
        label: ts.label,
        blockType: ts.isBreak ? (ts.slotType === "Lunch" ? "Lunch" : "Break") : "Period",
        periodNumber: ts.periodNumber > 0 ? ts.periodNumber : null,
        startTime: ts.start.slice(0, 5),
        endTime: ts.end.slice(0, 5),
        durationMinutes: duration,
        sortOrder: i,
        isBreak: ts.isBreak,
        isSchedulable: !ts.isBreak,
        isFixed: ts.isBreak,
      },
    });
  }

  console.log(
    `  ✅ ${name}: ${classes.length} classes × ${DAYS.length} days = ${scheduleRows.length} scheduled periods`,
  );

  return school;
}

async function main() {
  console.log("🌱 Seeding Sudo Timetable demo data...\n");
  await resetDatabase();
  console.log("  ✅ Database reset\n");

  // Super admin
  await prisma.user.create({
    data: {
      email: SUPER_ADMIN_EMAIL,
      passwordHash: await hash(SUPER_ADMIN_PASSWORD),
      role: UserRole.SuperAdmin,
      isActive: true,
    },
  });
  console.log(`  ✅ SuperAdmin: ${SUPER_ADMIN_EMAIL} / ${SUPER_ADMIN_PASSWORD}\n`);

  await seedSchool({
    name: "Greenfield Academy",
    emailDomain: "greenfield.edu",
    ownerEmail: "owner@greenfield.edu",
    adminEmail: "admin@greenfield.edu",
    idx: 1,
  });

  await seedSchool({
    name: "Sunrise International School",
    emailDomain: "sunrise.edu",
    ownerEmail: "owner@sunrise.edu",
    adminEmail: "admin@sunrise.edu",
    idx: 2,
  });

  console.log("\n🎉 Seed complete!");
  console.log("──────────────────────────────────────────────");
  console.log("LOGIN ACCOUNTS:");
  console.log(`  SuperAdmin : ${SUPER_ADMIN_EMAIL}  /  ${SUPER_ADMIN_PASSWORD}`);
  console.log(`  Owner 1    : owner@greenfield.edu  /  ${DEMO_PASSWORD}`);
  console.log(`  Admin 1    : admin@greenfield.edu  /  ${DEMO_PASSWORD}`);
  console.log(`  Teacher 1  : aarav.sharma@greenfield.edu  /  ${DEMO_PASSWORD}`);
  console.log(`  Owner 2    : owner@sunrise.edu  /  ${DEMO_PASSWORD}`);
  console.log(`  Admin 2    : admin@sunrise.edu  /  ${DEMO_PASSWORD}`);
  console.log(`  Teacher 2  : aarav.sharma@sunrise.edu  /  ${DEMO_PASSWORD}`);
  console.log("──────────────────────────────────────────────");
}

main()
  .catch((e) => { console.error(e); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
