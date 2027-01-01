/**
 * Holy Angel School — Full Demo Seed
 * Run: cd server && node_modules/.bin/tsx prisma/seed-holy-angel.ts
 *
 * Truncates all data, then seeds one real school with:
 *   - 105 teachers (numericCode 001–105, unique alphaCodes)
 *   - 50+ classes (Nursery/PP/KG + Grades 1–12 with streams for 11–12)
 *   - 40+ subjects (Academic, Sports, Lab, Library)
 *   - Rooms (classrooms, labs, library, sports ground)
 *   - Bell schedule: Assembly + 8 periods + breaks
 *   - SubjectAllocations & TeacherAssignments (totaling 42 periods/week)
 *   - Library maxConcurrentClasses=3, Sports maxConcurrentClasses=4
 */

import {
  DayOfWeek,
  PrismaClient,
  ScheduleStatus,
  UserRole,
  SchoolMemberRole,
  type SubjectCategory,
} from "@prisma/client";
import argon2 from "argon2";

const prisma = new PrismaClient();

const SCHOOL_NAME = "Holy Angel School";
const ACADEMIC_YEAR = "2025-2026";
const SUPER_ADMIN_EMAIL = "super.admin@sudott.com";
const SUPER_ADMIN_PASSWORD = "Admin@2025!";
const DEMO_PASSWORD = "Angel@2025!";

const hash = (p: string) =>
  argon2.hash(p, { memoryCost: 19456, parallelism: 1, timeCost: 2, type: argon2.argon2id });
const time = (v: string) => new Date(`1970-01-01T${v}.000Z`);

/* ─── Teacher profiles: 105 total ─── */
const DEPARTMENTS = [
  "Mathematics", "English", "Science", "Hindi", "Social Studies",
  "Computer Science", "Physics", "Chemistry", "Biology",
  "Physical Education", "Art", "Music", "Commerce", "Accountancy",
  "Economics", "History", "Political Science", "Sanskrit", "Psychology", "Sociology",
];
const FIRST_NAMES = [
  "Aarav","Priya","Rahul","Sunita","Vikram","Meera","Arjun","Deepa","Nitin","Kavitha",
  "Suresh","Anjali","Rohit","Lakshmi","Manish","Pooja","Sanjay","Divya","Amit","Rekha",
  "Rajan","Geeta","Vinod","Nisha","Prakash","Sarla","Kamal","Jyoti","Dinesh","Kamala",
  "Ramesh","Seema","Mahesh","Usha","Naresh","Sudha","Bharat","Asha","Girish","Mala",
  "Pawan","Poonam","Sunil","Renu","Ajay","Alka","Vijay","Vandana","Ashok","Sushma",
  "Hemant","Rashmi","Govind","Pushpa","Rajiv","Anita","Santosh","Shanti","Vishal","Meena",
  "Deepak","Reena","Anil","Sonal","Sachin","Sapna","Nikhil","Nita","Gaurav","Swati",
  "Sumit","Shilpa","Alok","Smita","Vivek","Neha","Ritesh","Ritu","Tushar","Tina",
  "Kunal","Kiran","Mohit","Mona","Yash","Yashika","Dhruv","Diksha","Rishabh","Riya",
  "Harsh","Hema","Kartik","Komal","Siddhant","Simran","Tanmay","Tanisha","Pranav","Prachi",
  "Ayush","Ayesha","Veer","Vidhi","Naman","Naina","Kabir","Kanchan",
];
const LAST_NAMES = [
  "Sharma","Verma","Patel","Singh","Kumar","Nair","Gupta","Reddy","Joshi","Rao",
  "Iyer","Mehta","Desai","Shah","Pillai","Khanna","Malhotra","Kapoor","Chopra","Bose",
  "Das","Roy","Ghosh","Mukherjee","Banerjee","Chandra","Mishra","Pandey","Tripathi","Shukla",
];

function genAlphaCode(index: number): string {
  const A = 65;
  const i = index;
  const c1 = String.fromCharCode(A + Math.floor(i / 676));
  const c2 = String.fromCharCode(A + Math.floor((i % 676) / 26));
  const c3 = String.fromCharCode(A + (i % 26));
  return `${c1}${c2}${c3}`;
}

/* ─── Subject definitions ─── */
const SUBJECTS_DEF = [
  // Academic — core (summing to 42 slots/week = 7 slots × 6 days)
  { name: "Mathematics",         code: "MATH", color: "#2563EB", cat: "Academic",    maxCC: 99, weekly: 5, double: false, lab: false, maxPerDay: 2 },
  { name: "English",             code: "ENG",  color: "#16A34A", cat: "Academic",    maxCC: 99, weekly: 5, double: false, lab: false, maxPerDay: 2 },
  { name: "Science",             code: "SCI",  color: "#DC2626", cat: "Academic",    maxCC: 99, weekly: 4, double: false, lab: false, maxPerDay: 2 },
  { name: "Hindi",               code: "HIN",  color: "#9333EA", cat: "Academic",    maxCC: 99, weekly: 4, double: false, lab: false, maxPerDay: 2 },
  { name: "Social Studies",      code: "SST",  color: "#0891B2", cat: "Academic",    maxCC: 99, weekly: 4, double: false, lab: false, maxPerDay: 2 },
  { name: "Computer Science",    code: "CS",   color: "#CA8A04", cat: "Lab",         maxCC: 1,  weekly: 2, double: true,  lab: true,  maxPerDay: 2 },
  { name: "Physics",             code: "PHY",  color: "#DB2777", cat: "Academic",    maxCC: 99, weekly: 4, double: false, lab: false, maxPerDay: 2 },
  { name: "Chemistry",           code: "CHEM", color: "#4F46E5", cat: "Academic",    maxCC: 99, weekly: 4, double: false, lab: false, maxPerDay: 2 },
  { name: "Biology",             code: "BIO",  color: "#059669", cat: "Academic",    maxCC: 99, weekly: 4, double: false, lab: false, maxPerDay: 2 },
  { name: "Physical Education",  code: "PE",   color: "#D97706", cat: "Sports",      maxCC: 4,  weekly: 2, double: true,  lab: false, maxPerDay: 2 },
  { name: "Art & Craft",         code: "ART",  color: "#7C3AED", cat: "Academic",    maxCC: 99, weekly: 2, double: false, lab: false, maxPerDay: 2 },
  { name: "Music",               code: "MUS",  color: "#1D4ED8", cat: "NonAcademic", maxCC: 99, weekly: 2, double: false, lab: false, maxPerDay: 2 },
  // Senior secondary stream subjects
  { name: "Physics Lab",         code: "PHYL", color: "#F43F5E", cat: "Lab",         maxCC: 1,  weekly: 2, double: true,  lab: true,  maxPerDay: 2 },
  { name: "Chemistry Lab",       code: "CHML", color: "#8B5CF6", cat: "Lab",         maxCC: 1,  weekly: 2, double: true,  lab: true,  maxPerDay: 2 },
  { name: "Biology Lab",         code: "BIOL", color: "#10B981", cat: "Lab",         maxCC: 1,  weekly: 2, double: true,  lab: true,  maxPerDay: 2 },
  { name: "CS Lab",              code: "CSL",  color: "#F59E0B", cat: "Lab",         maxCC: 1,  weekly: 2, double: true,  lab: true,  maxPerDay: 2 },
  { name: "Library",             code: "LIB",  color: "#64748B", cat: "NonAcademic", maxCC: 3,  weekly: 1, double: false, lab: false, maxPerDay: 1 },
  { name: "Accountancy",         code: "ACC",  color: "#0EA5E9", cat: "Academic",    maxCC: 99, weekly: 5, double: false, lab: false, maxPerDay: 2 },
  { name: "Business Studies",    code: "BST",  color: "#22C55E", cat: "Academic",    maxCC: 99, weekly: 4, double: false, lab: false, maxPerDay: 2 },
  { name: "Economics",           code: "ECO",  color: "#EF4444", cat: "Academic",    maxCC: 99, weekly: 4, double: false, lab: false, maxPerDay: 2 },
  { name: "History",             code: "HIST", color: "#A855F7", cat: "Academic",    maxCC: 99, weekly: 4, double: false, lab: false, maxPerDay: 2 },
  { name: "Political Science",   code: "POL",  color: "#06B6D4", cat: "Academic",    maxCC: 99, weekly: 4, double: false, lab: false, maxPerDay: 2 },
  { name: "Geography",           code: "GEO",  color: "#84CC16", cat: "Academic",    maxCC: 99, weekly: 3, double: false, lab: false, maxPerDay: 2 },
  { name: "Sanskrit",            code: "SKT",  color: "#F97316", cat: "Academic",    maxCC: 99, weekly: 3, double: false, lab: false, maxPerDay: 2 },
  { name: "Psychology",          code: "PSY",  color: "#EC4899", cat: "Academic",    maxCC: 99, weekly: 3, double: false, lab: false, maxPerDay: 2 },
];

/* ─── Bell schedule ─── */
const BELL_SLOTS = [
  { label: "Assembly",  type: "Assembly", pn: 100, start: "08:00", end: "08:25", isBreak: true  },
  { label: "Period 1",  type: "Period",   pn: 1,   start: "08:25", end: "09:05", isBreak: false },
  { label: "Period 2",  type: "Period",   pn: 2,   start: "09:05", end: "09:45", isBreak: false },
  { label: "Period 3",  type: "Period",   pn: 3,   start: "09:45", end: "10:25", isBreak: false },
  { label: "Break",     type: "Break",    pn: 101, start: "10:25", end: "10:45", isBreak: true  },
  { label: "Period 4",  type: "Period",   pn: 4,   start: "10:45", end: "11:25", isBreak: false },
  { label: "Period 5",  type: "Period",   pn: 5,   start: "11:25", end: "12:05", isBreak: false },
  { label: "Lunch",     type: "Lunch",    pn: 102, start: "12:05", end: "12:45", isBreak: true  },
  { label: "Period 6",  type: "Period",   pn: 6,   start: "12:45", end: "13:25", isBreak: false },
  { label: "Period 7",  type: "Period",   pn: 7,   start: "13:25", end: "14:05", isBreak: false },
];
const DAYS: DayOfWeek[] = [
  DayOfWeek.Monday, DayOfWeek.Tuesday, DayOfWeek.Wednesday,
  DayOfWeek.Thursday, DayOfWeek.Friday, DayOfWeek.Saturday,
];
// 7 teaching slots × 6 days = 42 cells/week

/* ─── Class structure ─── */
const CLASSES_DEF: Array<{ name: string; sections: string[]; stream?: string; subStream?: string }> = [
  // Pre-primary
  { name: "Nursery", sections: ["A", "B"] },
  { name: "Pre-Primary", sections: ["A", "B"] },
  { name: "KG", sections: ["A", "B"] },
  // Primary 1–5
  { name: "Class 1", sections: ["A", "B", "C"] },
  { name: "Class 2", sections: ["A", "B", "C"] },
  { name: "Class 3", sections: ["A", "B", "C"] },
  { name: "Class 4", sections: ["A", "B", "C"] },
  { name: "Class 5", sections: ["A", "B", "C"] },
  // Middle 6–8
  { name: "Class 6", sections: ["A", "B", "C"] },
  { name: "Class 7", sections: ["A", "B", "C"] },
  { name: "Class 8", sections: ["A", "B", "C"] },
  // Secondary 9–10
  { name: "Class 9",  sections: ["A", "B", "C", "D"] },
  { name: "Class 10", sections: ["A", "B", "C", "D"] },
  // Senior secondary 11
  { name: "Class 11", sections: ["A"], stream: "Science",  subStream: "Non-Medical" },
  { name: "Class 11", sections: ["B"], stream: "Science",  subStream: "Medical" },
  { name: "Class 11", sections: ["C"], stream: "Commerce", subStream: "General" },
  { name: "Class 11", sections: ["D"], stream: "Arts",     subStream: "General" },
  // Senior secondary 12
  { name: "Class 12", sections: ["A"], stream: "Science",  subStream: "Non-Medical" },
  { name: "Class 12", sections: ["B"], stream: "Science",  subStream: "Medical" },
  { name: "Class 12", sections: ["C"], stream: "Commerce", subStream: "General" },
  { name: "Class 12", sections: ["D"], stream: "Arts",     subStream: "General" },
];

/* ─── Rooms ─── */
const ROOMS_DEF = [
  ...Array.from({ length: 54 }, (_, i) => ({ rn: `CR-${String(i+101).padStart(3,"0")}`, building: "Main Block", cap: 40, type: "Classroom", maxCC: 1 })),
  { rn: "PHYL-001", building: "Science Wing", cap: 30, type: "Physics Lab", maxCC: 1 },
  { rn: "CHML-001", building: "Science Wing", cap: 30, type: "Chemistry Lab", maxCC: 1 },
  { rn: "BIOL-001", building: "Science Wing", cap: 30, type: "Biology Lab", maxCC: 1 },
  { rn: "CSL-001",  building: "Tech Block",   cap: 35, type: "Computer Lab", maxCC: 1 },
  { rn: "CSL-002",  building: "Tech Block",   cap: 35, type: "Computer Lab", maxCC: 1 },
  { rn: "LIB-001",  building: "Main Block",   cap: 120, type: "Library",    maxCC: 3 },
  { rn: "GY-001",   building: "Sports Block", cap: 500, type: "Sports Ground", maxCC: 4 },
];

/* ─── Allocation plan per level ─── */
// Subjects for each level (codes must match SUBJECTS_DEF)
const LEVEL_SUBJECTS: Record<string, string[]> = {
  "pre-primary": ["ENG","HIN","MATH","SCI","ART","MUS","PE","LIB"],       // 42 total
  "primary":     ["MATH","ENG","HIN","SCI","SST","CS","PE","ART","MUS","LIB"], // 42
  "middle":      ["MATH","ENG","HIN","SCI","SST","CS","PHY","CHEM","BIO","PE","ART","LIB"], // 42
  "secondary":   ["MATH","ENG","HIN","SCI","SST","CS","PHY","CHEM","BIO","PE","ART","MUS"], // 42
  "ss-science-nonmedical": ["MATH","ENG","PHY","CHEM","CS","PHYL","CHML","CSL","PE","LIB","HIN","GEO"],
  "ss-science-medical":    ["ENG","PHY","CHEM","BIO","HIN","PHYL","CHML","BIOL","PE","LIB","PSY","GEO"],
  "ss-commerce":           ["MATH","ENG","ACC","BST","ECO","CS","HIN","CSL","PE","LIB","PSY","GEO"],
  "ss-arts":               ["ENG","HIST","POL","ECO","HIN","PSY","GEO","SKT","PE","LIB","ART","MUS"],
};

// Adjust periods to exactly 42: each subject gets its defined weekly count, then
// the deficit/surplus is spread round-robin across the subjects that can absorb it.
// A subject is only adjustable when it is not a consecutive double block and its
// daily cap allows more than one period per day (otherwise the padding would be
// unschedulable, e.g. Library with maxPerDay=1). "ENG" is excluded because the
// English department already sits near its weekly teaching capacity.
const PAD_PROTECTED = new Set(["ENG"]);
function buildLevelAlloc(codes: string[]): Array<{ code: string; periods: number }> {
  const result = codes.map(c => ({ code: c, periods: SUBJECTS_DEF.find(s => s.code === c)!.weekly }));
  const total = result.reduce((s, r) => s + r.periods, 0);
  let diff = 42 - total;
  const maxWeekly = (code: string): number => {
    const def = SUBJECTS_DEF.find(s => s.code === code)!;
    return def.double ? 0 : def.maxPerDay * 6;
  };
  const adjustable = result
    .filter(r => {
      const def = SUBJECTS_DEF.find(s => s.code === r.code)!;
      return !def.double && def.maxPerDay >= 2 && !PAD_PROTECTED.has(r.code);
    })
    .sort((a, b) => a.periods - b.periods); // fill the smallest subjects first
  let guard = 0;
  while (diff !== 0 && guard < 500) {
    guard++;
    let changed = false;
    for (const r of adjustable) {
      if (diff === 0) break;
      if (diff > 0 && r.periods < maxWeekly(r.code)) { r.periods++; diff--; changed = true; }
      else if (diff < 0 && r.periods > 1) { r.periods--; diff++; changed = true; }
    }
    if (!changed) break;
  }
  if (diff !== 0) console.warn(`  ! ${codes[0]} level: ${Math.abs(diff)} periods could not be reallocated`);
  return result;
}

function getLevel(className: string, stream?: string, subStream?: string): string {
  if (["Nursery","Pre-Primary","KG"].includes(className)) return "pre-primary";
  const n = parseInt(className.replace("Class ", ""));
  if (n >= 1 && n <= 5) return "primary";
  if (n >= 6 && n <= 8) return "middle";
  if (n >= 9 && n <= 10) return "secondary";
  if (n >= 11) {
    if (stream === "Science" && subStream === "Medical")     return "ss-science-medical";
    if (stream === "Science")                                 return "ss-science-nonmedical";
    if (stream === "Commerce")                                return "ss-commerce";
    return "ss-arts";
  }
  return "secondary";
}

/* ─── Wipe database ─── */
async function wipeDatabase() {
  await prisma.$executeRawUnsafe("SET FOREIGN_KEY_CHECKS = 0");
  const tables = [
    "audit_logs","notifications","notification_delivery_logs","notification_outbox",
    "schedule_requests","substitutions","teacher_absences","absence_upload_batches",
    "extra_lecture_requests","syllabus_progress","calendar_overrides",
    "timetable_versions","bell_time_blocks","bell_schedules",
    "subject_allocations","teacher_assignments","teacher_availability","teacher_leaves",
    "academic_years","departments","student_group_members","student_groups",
    "students","sections","schedules","rbac_overrides","invitations",
    "school_memberships","school_settings","refresh_tokens",
    "time_slots","teachers","subjects","rooms","classes","schools","users",
  ];
  for (const t of tables) {
    await prisma.$executeRawUnsafe(`TRUNCATE TABLE \`${t}\``).catch(() => {});
  }
  await prisma.$executeRawUnsafe("SET FOREIGN_KEY_CHECKS = 1");
  console.log("  ✅ Database wiped");
}

async function main() {
  console.log("\n🌱 Holy Angel School — Full Seed\n");
  await wipeDatabase();

  // ── Super admin ──
  await prisma.user.create({
    data: { email: SUPER_ADMIN_EMAIL, passwordHash: await hash(SUPER_ADMIN_PASSWORD), role: UserRole.SuperAdmin, isActive: true },
  });

  // ── School owner ──
  const ownerUser = await prisma.user.create({
    data: { email: "owner@holyangel.edu", passwordHash: await hash(DEMO_PASSWORD), role: UserRole.SchoolOwner, isActive: true },
  });

  // ── School ──
  const school = await prisma.school.create({
    data: { name: SCHOOL_NAME, slug: "holy-angel-school", timezone: "Asia/Kolkata", academicYear: ACADEMIC_YEAR, ownerId: ownerUser.id, isActive: true, country: "India" },
  });

  // ── Admin & Principal ──
  const adminUser = await prisma.user.create({
    data: { email: "admin@holyangel.edu", passwordHash: await hash(DEMO_PASSWORD), role: UserRole.SchoolAdmin, isActive: true },
  });
  const principalUser = await prisma.user.create({
    data: { email: "principal@holyangel.edu", passwordHash: await hash(DEMO_PASSWORD), role: UserRole.SchoolAdmin, isActive: true },
  });

  await prisma.schoolMembership.createMany({
    data: [
      { schoolId: school.id, userId: ownerUser.id,    role: SchoolMemberRole.SchoolOwner },
      { schoolId: school.id, userId: adminUser.id,    role: SchoolMemberRole.SchoolAdmin },
      { schoolId: school.id, userId: principalUser.id,role: SchoolMemberRole.SchoolAdmin },
    ],
  });

  // ── Subjects ──
  const subjectMap = new Map<string, string>(); // code → id
  for (const sd of SUBJECTS_DEF) {
    const s = await prisma.subject.create({
      data: {
        schoolId: school.id,
        name: sd.name,
        shortCode: sd.code,
        color: sd.color,
        category: sd.cat as SubjectCategory,
        maxConcurrentClasses: sd.maxCC,
      },
    });
    subjectMap.set(sd.code, s.id);
  }
  console.log(`  ✅ ${SUBJECTS_DEF.length} subjects created`);

  // ── Rooms ──
  const roomMap = new Map<string, { id: string; type: string; maxCC: number }>();
  for (const rd of ROOMS_DEF) {
    const r = await prisma.room.create({
      data: { schoolId: school.id, roomNumber: rd.rn, building: rd.building, capacity: rd.cap, roomType: rd.type, maxConcurrentClasses: rd.maxCC },
    });
    roomMap.set(rd.type + "-" + rd.rn, { id: r.id, type: rd.type, maxCC: rd.maxCC });
  }
  const allRooms = Array.from(roomMap.values());
  const classroomIds = allRooms.filter(r => r.type === "Classroom").map(r => r.id);
  console.log(`  ✅ ${ROOMS_DEF.length} rooms created (Library maxCC=3, Sports maxCC=4)`);

  // ── 105 Teachers ──
  const teachers: Array<{ id: string; fullName: string; department: string; numericCode: string; alphaCode: string; email: string }> = [];
  for (let i = 0; i < 105; i++) {
    const firstName = FIRST_NAMES[i % FIRST_NAMES.length]!;
    const lastName  = LAST_NAMES[i % LAST_NAMES.length]!;
    const fullName  = `${firstName} ${lastName}`;
    const dept      = DEPARTMENTS[i % DEPARTMENTS.length]!;
    const numCode   = String(i + 1).padStart(3, "0");
    const alpCode   = genAlphaCode(i);
    const emailLocal = `teacher${numCode}`;
    const tUser = await prisma.user.create({
      data: { email: `${emailLocal}@holyangel.edu`, passwordHash: await hash(DEMO_PASSWORD), role: UserRole.Teacher, isActive: true },
    });
    const teacher = await prisma.teacher.create({
      data: {
        schoolId: school.id, userId: tUser.id, fullName,
        employeeCode: `HA-T${numCode}`, department: dept,
        numericCode: numCode, alphaCode: alpCode,
        phone: `+91-9${String(800000000 + i)}`,
        whatsappNumber: `+91-9${String(800000000 + i)}`,
        color: ["#2563EB","#16A34A","#DC2626","#9333EA","#0891B2","#CA8A04","#DB2777"][i % 7]!,
      },
    });
    await prisma.schoolMembership.create({ data: { schoolId: school.id, userId: tUser.id, role: SchoolMemberRole.Teacher } });
    teachers.push({ id: teacher.id, fullName, department: dept, numericCode: numCode, alphaCode: alpCode, email: `${emailLocal}@holyangel.edu` });
  }
  console.log(`  ✅ 105 teachers created (HA-T001 … HA-T105)`);

  // Build dept → teacher list
  const deptTeachers = new Map<string, typeof teachers>();
  for (const t of teachers) {
    const list = deptTeachers.get(t.department) ?? [];
    list.push(t);
    deptTeachers.set(t.department, list);
  }
  const deptCounters = new Map<string, number>();
  const nextTeacherForDept = (dept: string): string => {
    const list = deptTeachers.get(dept) ?? teachers;
    const idx = deptCounters.get(dept) ?? 0;
    deptCounters.set(dept, idx + 1);
    return list[idx % list.length]!.id;
  };

  // Library periods are supervised by a rotating pool of low-demand departments so
  // that a single department is never overloaded — previously every Library period
  // was assigned to the English department, pushing it far past its weekly capacity.
  const LIBRARY_DEPTS = ["Psychology","Economics","Accountancy","Commerce","History","Political Science","Sanskrit","Sociology"];
  const libraryTeachers = LIBRARY_DEPTS.flatMap(d => deptTeachers.get(d) ?? []);
  const libraryTeacherId = (classIndex: number): string =>
    libraryTeachers.length > 0
      ? libraryTeachers[classIndex % libraryTeachers.length]!.id
      : teachers[classIndex % teachers.length]!.id;

  // ── Time slots ──
  const tsMap = new Map<string, string>(); // label → id
  for (let si = 0; si < BELL_SLOTS.length; si++) {
    const bs = BELL_SLOTS[si]!;
    const ts = await prisma.timeSlot.create({
      data: {
        schoolId: school.id, label: bs.label, slotType: bs.type,
        periodNumber: bs.pn, startTime: time(bs.start + ":00"),
        endTime: time(bs.end + ":00"), isBreak: bs.isBreak, sortOrder: si,
      },
    });
    tsMap.set(bs.label, ts.id);
  }
  const teachingSlotIds = BELL_SLOTS.filter(b => !b.isBreak).map(b => tsMap.get(b.label)!);
  console.log(`  ✅ ${BELL_SLOTS.length} time slots (7 teaching + Assembly/Break/Lunch)`);

  // ── Bell schedule ──
  const bell = await prisma.bellSchedule.create({
    data: {
      schoolId: school.id, name: "Regular Day Schedule",
      templateType: "Regular", isActive: true, isDefault: true,
      applicableDays: JSON.stringify(["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"]),
    },
  });
  for (let si = 0; si < BELL_SLOTS.length; si++) {
    const bs = BELL_SLOTS[si]!;
    const startParts = bs.start.split(":").map(Number);
    const endParts   = bs.end.split(":").map(Number);
    const dur = (endParts[0]! * 60 + endParts[1]!) - (startParts[0]! * 60 + startParts[1]!);
    await prisma.bellTimeBlock.create({
      data: {
        bellScheduleId: bell.id, label: bs.label,
        blockType: bs.isBreak ? (bs.type === "Lunch" ? "Lunch" : bs.type === "Assembly" ? "Assembly" : "Break") : "Period",
        periodNumber: bs.pn <= 7 ? bs.pn : null,
        startTime: bs.start, endTime: bs.end, durationMinutes: dur,
        sortOrder: si, isBreak: bs.isBreak, isSchedulable: !bs.isBreak, isFixed: bs.isBreak,
      },
    });
  }
  console.log(`  ✅ Bell schedule created with ${BELL_SLOTS.length} blocks`);

  // ── Classes + allocations + assignments ──
  const classRooms: string[] = classroomIds;
  let crIdx = 0;
  let totalClasses = 0;
  let totalAllocs  = 0;

  const occupiedTeacher = new Set<string>(); // `teacherId:day:slotId`
  const occupiedRoom    = new Set<string>(); // `roomId:day:slotId`
  const occupiedClass   = new Set<string>(); // `classId:day:slotId`
  type ScheduleRow = {
    schoolId: string; classId: string; subjectId: string; teacherId: string;
    roomId: string; timeSlotId: string; dayOfWeek: DayOfWeek; status: ScheduleStatus;
  };
  const scheduleRows: ScheduleRow[] = [];
  const classTeacherMap = new Map<string, string>(); // classId → teacherId for period 1

  for (const classDef of CLASSES_DEF) {
    for (const section of classDef.sections) {
      const cls = await prisma.class.create({
        data: {
          schoolId: school.id, name: classDef.name, section,
          academicYear: ACADEMIC_YEAR,
          stream: classDef.stream ?? null,
          subStream: classDef.subStream ?? null,
        },
      });
      totalClasses++;

      const level = getLevel(classDef.name, classDef.stream, classDef.subStream);
      const levelCodes = LEVEL_SUBJECTS[level] ?? LEVEL_SUBJECTS["secondary"]!;
      const alloc = buildLevelAlloc(levelCodes);
      const homeRoomId = classRooms[crIdx % classRooms.length]!;
      crIdx++;

      // Find class teacher (teacher with lowest load)
      const classTeacherId = teachers[totalClasses % teachers.length]!.id;
      classTeacherMap.set(cls.id, classTeacherId);

      for (const { code, periods } of alloc) {
        const def = SUBJECTS_DEF.find(s => s.code === code)!;
        const subjId = subjectMap.get(code)!;
        // Dept-to-subject mapping
        const deptForSubject: Record<string, string> = {
          MATH:"Mathematics", ENG:"English", HIN:"Hindi", SCI:"Science", SST:"Social Studies",
          CS:"Computer Science", CSL:"Computer Science", PHY:"Physics", PHYL:"Physics",
          CHEM:"Chemistry", CHML:"Chemistry", BIO:"Biology", BIOL:"Biology",
          PE:"Physical Education", ART:"Art", MUS:"Music", LIB:"English",
          ACC:"Accountancy", BST:"Commerce", ECO:"Economics", HIST:"History",
          POL:"Political Science", GEO:"Social Studies", SKT:"Sanskrit", PSY:"Psychology",
        };
        const tDept = deptForSubject[code] ?? "English";
        const tid = code === "LIB" ? libraryTeacherId(totalClasses) : nextTeacherForDept(tDept);

        await prisma.subjectAllocation.upsert({
          where: { schoolId_subjectId_classId: { schoolId: school.id, subjectId: subjId, classId: cls.id } },
          update: {},
          create: {
            schoolId: school.id, subjectId: subjId, classId: cls.id,
            weeklyMinPeriods: def.double ? 2 : Math.max(1, periods - 1),
            weeklyTargetPeriods: periods, weeklyMaxPeriods: periods + 1,
            isExactQuota: true, exactQuota: periods,
            requiresDouble: def.double, requiresLab: def.lab,
            maxPerDay: def.maxPerDay, preferMorning: ["MATH","ENG","PHY","CHEM"].includes(code),
          },
        });

        await prisma.teacherAssignment.upsert({
          where: { schoolId_teacherId_subjectId_classId: { schoolId: school.id, teacherId: tid, subjectId: subjId, classId: cls.id } },
          update: {},
          create: { schoolId: school.id, teacherId: tid, subjectId: subjId, classId: cls.id },
        });
        totalAllocs++;
      }

      // ── Generate timetable for this class ──
      const deptSubjectId = (code: string) => subjectMap.get(code)!;
      const allocMap = new Map<string, { subjectId: string; teacherId: string; periods: number; double: boolean; placed: number; dayCount: Map<string, number> }>();
      for (const { code, periods } of alloc) {
        const def = SUBJECTS_DEF.find(s => s.code === code)!;
        const deptForSubject: Record<string, string> = {
          MATH:"Mathematics", ENG:"English", HIN:"Hindi", SCI:"Science", SST:"Social Studies",
          CS:"Computer Science", CSL:"Computer Science", PHY:"Physics", PHYL:"Physics",
          CHEM:"Chemistry", CHML:"Chemistry", BIO:"Biology", BIOL:"Biology",
          PE:"Physical Education", ART:"Art", MUS:"Music", LIB:"English",
          ACC:"Accountancy", BST:"Commerce", ECO:"Economics", HIST:"History",
          POL:"Political Science", GEO:"Social Studies", SKT:"Sanskrit", PSY:"Psychology",
        };
        const tDept = deptForSubject[code] ?? "English";
        const tid = code === "LIB"
          ? libraryTeacherId(totalClasses)
          : (deptTeachers.get(tDept)?.[totalClasses % (deptTeachers.get(tDept)?.length ?? 1)]?.id ?? teachers[0]!.id);
        allocMap.set(code, { subjectId: deptSubjectId(code), teacherId: tid, periods, double: def.double, placed: 0, dayCount: new Map() });
      }

      // Sort: double blocks first, then by periods desc
      const sortedCodes = [...allocMap.entries()].sort((a, b) => {
        if (a[1].double !== b[1].double) return a[1].double ? -1 : 1;
        return b[1].periods - a[1].periods;
      });

      // Adjacent slot pairs for double blocks
      const slotPairs: [string, string][] = [];
      for (let i = 0; i + 1 < teachingSlotIds.length; i++) {
        slotPairs.push([teachingSlotIds[i]!, teachingSlotIds[i+1]!]);
      }

      for (const [code, entry] of sortedCodes) {
        if (entry.double) {
          const pairsNeeded = Math.floor(entry.periods / 2);
          let placed = 0;
          for (const day of DAYS) {
            if (placed >= pairsNeeded) break;
            for (const [sA, sB] of slotPairs) {
              if (placed >= pairsNeeded) break;
              const ck1 = `${cls.id}:${day}:${sA}`;
              const ck2 = `${cls.id}:${day}:${sB}`;
              if (occupiedClass.has(ck1) || occupiedClass.has(ck2)) continue;
              const tk1 = `${entry.teacherId}:${day}:${sA}`;
              const tk2 = `${entry.teacherId}:${day}:${sB}`;
              if (occupiedTeacher.has(tk1) || occupiedTeacher.has(tk2)) continue;

              // For shared resources (PE/Library), use the shared room
              let roomId: string = homeRoomId;
              if (code === "PE" || code === "PHYL" || code === "CHML" || code === "BIOL" || code === "CSL" || code === "CS") {
                const labTypes: Record<string, string> = { PE:"Sports Ground", PHYL:"Physics Lab", CHML:"Chemistry Lab", BIOL:"Biology Lab", CSL:"Computer Lab", CS:"Computer Lab" };
                const lt = labTypes[code];
                const lab = allRooms.find(r => r.type === lt);
                if (lab) roomId = lab.id;
              }

              [ck1, ck2].forEach(ck => occupiedClass.add(ck));
              [tk1, tk2].forEach(tk => occupiedTeacher.add(tk));
              const rk1 = `${roomId}:${day}:${sA}`;
              const rk2 = `${roomId}:${day}:${sB}`;
              [rk1, rk2].forEach(rk => occupiedRoom.add(rk));

              scheduleRows.push({ schoolId: school.id, classId: cls.id, subjectId: entry.subjectId, teacherId: entry.teacherId, roomId, timeSlotId: sA, dayOfWeek: day, status: ScheduleStatus.Published });
              scheduleRows.push({ schoolId: school.id, classId: cls.id, subjectId: entry.subjectId, teacherId: entry.teacherId, roomId, timeSlotId: sB, dayOfWeek: day, status: ScheduleStatus.Published });
              placed++;
            }
          }
        } else {
          let placed = 0;
          for (const day of DAYS) {
            if (placed >= entry.periods) break;
            for (const slotId of teachingSlotIds) {
              if (placed >= entry.periods) break;
              const ck = `${cls.id}:${day}:${slotId}`;
              if (occupiedClass.has(ck)) continue;
              const tk = `${entry.teacherId}:${day}:${slotId}`;
              if (occupiedTeacher.has(tk)) continue;
              const dayCount = entry.dayCount.get(day) ?? 0;
              if (dayCount >= SUBJECTS_DEF.find(s => s.code === code)!.maxPerDay) continue;
              occupiedClass.add(ck);
              occupiedTeacher.add(tk);
              const rk = `${homeRoomId}:${day}:${slotId}`;
              occupiedRoom.add(rk);
              entry.dayCount.set(day, dayCount + 1);
              scheduleRows.push({ schoolId: school.id, classId: cls.id, subjectId: entry.subjectId, teacherId: entry.teacherId, roomId: homeRoomId, timeSlotId: slotId, dayOfWeek: day, status: ScheduleStatus.Published });
              placed++;
            }
          }
        }
      }

      // Fill remaining empty slots
      const allCodesNonDouble = sortedCodes.filter(([,v]) => !v.double);
      let fillIdx = 0;
      for (const day of DAYS) {
        for (const slotId of teachingSlotIds) {
          const ck = `${cls.id}:${day}:${slotId}`;
          if (occupiedClass.has(ck)) continue;
          // Find any teacher free at this slot
          let filled = false;
          for (let attempt = 0; attempt < allCodesNonDouble.length; attempt++) {
            const [,entry] = allCodesNonDouble[(fillIdx + attempt) % allCodesNonDouble.length]!;
            const tk = `${entry.teacherId}:${day}:${slotId}`;
            if (occupiedTeacher.has(tk)) continue;
            occupiedClass.add(ck);
            occupiedTeacher.add(tk);
            scheduleRows.push({ schoolId: school.id, classId: cls.id, subjectId: entry.subjectId, teacherId: entry.teacherId, roomId: homeRoomId, timeSlotId: slotId, dayOfWeek: day, status: ScheduleStatus.Published });
            filled = true;
            fillIdx = (fillIdx + attempt + 1) % allCodesNonDouble.length;
            break;
          }
          if (!filled) {
            // Last resort: use class teacher with first subject
            const fallback = allCodesNonDouble[0]?.[1];
            if (fallback) {
              occupiedClass.add(ck);
              scheduleRows.push({ schoolId: school.id, classId: cls.id, subjectId: fallback.subjectId, teacherId: classTeacherId, roomId: homeRoomId, timeSlotId: slotId, dayOfWeek: day, status: ScheduleStatus.Published });
            }
          }
        }
      }
    }
  }

  // Insert schedules in batches
  for (let i = 0; i < scheduleRows.length; i += 200) {
    await prisma.schedule.createMany({ data: scheduleRows.slice(i, i + 200) });
  }

  console.log(`  ✅ ${totalClasses} classes/sections created`);
  console.log(`  ✅ ${totalAllocs} subject allocations + teacher assignments`);
  console.log(`  ✅ ${scheduleRows.length} scheduled periods (${totalClasses} classes × 7 slots × 6 days)`);

  // ── Print credentials ──
  console.log("\n──────────────────────────────────────────────────────");
  console.log("🏫 HOLY ANGEL SCHOOL — LOGIN CREDENTIALS");
  console.log("──────────────────────────────────────────────────────");
  console.log(`SuperAdmin    : ${SUPER_ADMIN_EMAIL}             / ${SUPER_ADMIN_PASSWORD}`);
  console.log(`School Owner  : owner@holyangel.edu              / ${DEMO_PASSWORD}`);
  console.log(`Admin         : admin@holyangel.edu              / ${DEMO_PASSWORD}`);
  console.log(`Principal     : principal@holyangel.edu          / ${DEMO_PASSWORD}`);
  console.log(`Teacher 001   : teacher001@holyangel.edu         / ${DEMO_PASSWORD}`);
  console.log(`Teacher 050   : teacher050@holyangel.edu         / ${DEMO_PASSWORD}`);
  console.log(`Teacher 105   : teacher105@holyangel.edu         / ${DEMO_PASSWORD}`);
  console.log("──────────────────────────────────────────────────────");

  // ── DB counts ──
  const counts = await Promise.all([
    prisma.user.count(),
    prisma.school.count(),
    prisma.teacher.count({ where: { schoolId: school.id } }),
    prisma.class.count({ where: { schoolId: school.id } }),
    prisma.subject.count({ where: { schoolId: school.id } }),
    prisma.room.count({ where: { schoolId: school.id } }),
    prisma.timeSlot.count({ where: { schoolId: school.id } }),
    prisma.subjectAllocation.count({ where: { schoolId: school.id } }),
    prisma.schedule.count({ where: { schoolId: school.id } }),
  ]);
  console.log("\n📊 DATABASE COUNTS AFTER SEED:");
  console.log(`  Users: ${counts[0]} | Schools: ${counts[1]} | Teachers: ${counts[2]}`);
  console.log(`  Classes: ${counts[3]} | Subjects: ${counts[4]} | Rooms: ${counts[5]}`);
  console.log(`  TimeSlots: ${counts[6]} | Allocations: ${counts[7]} | Schedules: ${counts[8]}`);
  console.log("\n🎉 Seed complete!\n");
}

main()
  .catch((e) => { console.error(e); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
