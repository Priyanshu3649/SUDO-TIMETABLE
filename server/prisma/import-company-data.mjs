#!/usr/bin/env node
/**
 * Import company data (Assam Valley School) from the 5 Excel exports in docs/ into the DB.
 *
 * Source files (all in --xlsx-dir, default <repo>/docs):
 *   Subjects (1).xlsx            -> subjects
 *   Teachers (1).xlsx            -> users + teachers
 *   Class_Sections.xlsx          -> classes
 *   Class_subject.xlsx           -> subject_allocations
 *   Class_Teacher_Subject.xlsx   -> teacher_assignments
 *
 * Also provisions the school's daily timetable structure (time slots):
 *   Assembly 08:00-08:25, Period 1..8 (40 min each, first at 08:25), a 20-min
 *   short break, and a 20-min Lunch starting 12:05 (see TIME_SLOT_DEFS).
 *
 * Design goals:
 *   - No new npm dependencies (xlsx is parsed as a zip of XML; UUIDs are RFC-4122 v5 via crypto).
 *   - Idempotent: deterministic UUIDs + natural-key lookups, so it can be re-run safely.
 *   - FK-safe: creates the school + owner user + any missing referenced entities.
 *   - Safety: runs as a DRY RUN by default. Pass --apply to actually write.
 *
 * Usage (from the repo root or server/):
 *   node server/prisma/import-company-data.mjs                 # dry run (no writes)
 *   node server/prisma/import-company-data.mjs --report        # also write gap-report CSVs (auto-populated)
 *   node server/prisma/import-company-data.mjs --apply         # perform the import
 *   node server/prisma/import-company-data.mjs --apply --refresh-placeholders  # re-sync derived placeholder values
 *   node server/prisma/import-company-data.mjs --apply --xlsx-dir=/path/to/docs
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { inflateRawSync } from "node:zlib";

import argon2 from "argon2";
import dotenv from "dotenv";
import { PrismaClient } from "@prisma/client";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(HERE, "../..");

// ── CLI args ────────────────────────────────────────────────────────────────
const args = new Map(
  process.argv.slice(2).map((a) => {
    const m = a.match(/^--([^=]+)(?:=(.*))?$/);
    return m ? [m[1], m[2] ?? "true"] : [a, "true"];
  }),
);
const APPLY = args.has("apply");
const VERIFY = args.has("verify");
const XLSX_DIR = args.get("xlsx-dir") ?? resolve(REPO_ROOT, "docs");
/** When set, writes CSV gap reports (placeholders needing company master data). */
const REPORT_DIR = args.get("report") ?? null;
/** When set (with --apply), re-syncs derived values onto already-imported placeholder rows. */
const REFRESH_PLACEHOLDERS = args.has("refresh-placeholders");

// ── Config (env-overridable) ────────────────────────────────────────────────
const SCHOOL_NAME = process.env.AVS_SCHOOL_NAME ?? "Assam Valley School";
const SCHOOL_SLUG = process.env.AVS_SCHOOL_SLUG ?? "assam-valley-school";
const ACADEMIC_YEAR = process.env.AVS_ACADEMIC_YEAR ?? "2026";
const OWNER_EMAIL = process.env.AVS_OWNER_EMAIL ?? "owner@assamvalleyschool.com";
const EMAIL_DOMAIN = process.env.AVS_EMAIL_DOMAIN ?? "assamvalleyschool.com";
const OWNER_PASSWORD = process.env.AVS_OWNER_PASSWORD ?? "School@2025!";
const ADMIN_EMAIL = process.env.AVS_ADMIN_EMAIL ?? `admin@${EMAIL_DOMAIN}`;
const ADMIN_PASSWORD = process.env.AVS_ADMIN_PASSWORD ?? "School@2025!";

/** Argon2id hashing matching server/src/modules/auth/password.service.ts. */
const hashPassword = (password) =>
  argon2.hash(password, { memoryCost: 19_456, parallelism: 1, timeCost: 2, type: argon2.argon2id });

// ── Daily timetable structure (school-wide time slots) ───────────────────────
// Spec: 25-min Assembly at 08:00, then 8 x 40-min periods starting 08:25, and a
// 20-min Lunch starting 12:05.
//
// 12:05 is NOT reachable by stacking 40-min periods from 08:25 (08:25 + n*40
// lands on 09:05, 09:45, 10:25, 11:05, 11:45, 12:25, ...). To keep every period
// exactly 40 minutes AND honour "no overlaps" AND start Lunch at 12:05, one
// extra 20-min gap is required before Lunch, so it is placed as a mid-morning
// short break (after Period 3).
//
// Periods carry periodNumber 1..8; Assembly/Short Break/Lunch use 10/11/12 so
// periodNumber stays unique within the school (same convention as prisma/seed.ts).
const TIME_SLOT_DEFS = [
  { label: "Assembly",    slotType: "Assembly", periodNumber: 10, start: "08:00:00", end: "08:25:00", isBreak: true  },
  { label: "Period 1",    slotType: "Period",   periodNumber: 1,  start: "08:25:00", end: "09:05:00", isBreak: false },
  { label: "Period 2",    slotType: "Period",   periodNumber: 2,  start: "09:05:00", end: "09:45:00", isBreak: false },
  { label: "Period 3",    slotType: "Period",   periodNumber: 3,  start: "09:45:00", end: "10:25:00", isBreak: false },
  { label: "Short Break", slotType: "Break",    periodNumber: 11, start: "10:25:00", end: "10:45:00", isBreak: true  },
  { label: "Period 4",    slotType: "Period",   periodNumber: 4,  start: "10:45:00", end: "11:25:00", isBreak: false },
  { label: "Period 5",    slotType: "Period",   periodNumber: 5,  start: "11:25:00", end: "12:05:00", isBreak: false },
  { label: "Lunch",       slotType: "Lunch",    periodNumber: 12, start: "12:05:00", end: "12:25:00", isBreak: true  },
  { label: "Period 6",    slotType: "Period",   periodNumber: 6,  start: "12:25:00", end: "13:05:00", isBreak: false },
  { label: "Period 7",    slotType: "Period",   periodNumber: 7,  start: "13:05:00", end: "13:45:00", isBreak: false },
  { label: "Period 8",    slotType: "Period",   periodNumber: 8,  start: "13:45:00", end: "14:25:00", isBreak: false },
];
/** Prisma MySQL TIME columns: build a fixed-epoch Date, same as prisma/seed.ts. */
const timeValue = (v) => new Date(`1970-01-01T${v}.000Z`);

// ── Deterministic UUID (RFC 4122 v5) ────────────────────────────────────────
const NS = "1b2c3d4e-5f60-4a7b-8c9d-0e1f2a3b4c5d";
const uuid5 = (name) => {
  const hash = createHash("sha1")
    .update(Buffer.from(NS.replace(/-/g, ""), "hex"))
    .update(Buffer.from(name, "utf8"))
    .digest();
  const b = Buffer.from(hash.subarray(0, 16));
  b[6] = (b[6] & 0x0f) | 0x50;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = b.toString("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`;
};

// ── Minimal xlsx reader (zip + XML), no dependencies ────────────────────────
const decodeXml = (s) =>
  s
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");

const colIndex = (ref) => {
  let n = 0;
  for (const ch of ref.match(/^[A-Z]+/)[0]) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
};

const readZipEntries = (buf) => {
  let eocd = -1;
  for (let i = buf.length - 22; i >= 0; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error("Not a zip/xlsx (EOCD missing)");
  const count = buf.readUInt16LE(eocd + 10);
  let off = buf.readUInt32LE(eocd + 16);
  const entries = new Map();
  for (let i = 0; i < count; i++) {
    if (buf.readUInt32LE(off) !== 0x02014b50) throw new Error("Corrupt zip central directory");
    const method = buf.readUInt16LE(off + 10);
    const compSize = buf.readUInt32LE(off + 20);
    const nameLen = buf.readUInt16LE(off + 28);
    const extraLen = buf.readUInt16LE(off + 30);
    const commentLen = buf.readUInt16LE(off + 32);
    const localOff = buf.readUInt32LE(off + 42);
    const name = buf.toString("utf8", off + 46, off + 46 + nameLen);
    entries.set(name, { method, compSize, localOff });
    off += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
};

const readZipText = (buf, entries, name) => {
  const e = entries.get(name);
  if (!e) return null;
  if (buf.readUInt32LE(e.localOff) !== 0x04034b50) throw new Error("Corrupt zip local header");
  const nameLen = buf.readUInt16LE(e.localOff + 26);
  const extraLen = buf.readUInt16LE(e.localOff + 28);
  const start = e.localOff + 30 + nameLen + extraLen;
  const data = buf.subarray(start, start + e.compSize);
  if (e.method === 0) return data.toString("utf8");
  if (e.method === 8) return inflateRawSync(data).toString("utf8");
  throw new Error(`Unsupported zip compression method ${e.method}`);
};

const parseXlsx = (file) => {
  const buf = readFileSync(file);
  const entries = readZipEntries(buf);

  const sharedXml = readZipText(buf, entries, "xl/sharedStrings.xml") ?? "";
  const shared = [...sharedXml.matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)].map((m) =>
    [...m[1].matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map((x) => decodeXml(x[1])).join(""),
  );

  const sheetXml = readZipText(buf, entries, "xl/worksheets/sheet1.xml");
  if (!sheetXml) throw new Error(`No sheet1.xml in ${file}`);

  const rows = [];
  for (const rm of sheetXml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
    const cells = [];
    for (const cm of rm[1].matchAll(/<c\b([^>]*)\/>|<c\b([^>]*)>([\s\S]*?)<\/c>/g)) {
      const attrs = cm[1] ?? cm[2] ?? "";
      const inner = cm[3] ?? "";
      const ref = (attrs.match(/r="([A-Z]+\d+)"/) || [])[1];
      const type = (attrs.match(/t="([^"]+)"/) || [])[1];
      let value = "";
      if (/<is\b/.test(inner)) {
        const t = inner.match(/<t\b[^>]*>([\s\S]*?)<\/t>/);
        value = t ? decodeXml(t[1]) : "";
      } else {
        const v = inner.match(/<v\b[^>]*>([\s\S]*?)<\/v>/);
        const raw = v ? decodeXml(v[1]) : "";
        value = type === "s" ? shared[Number(raw)] ?? "" : raw;
      }
      cells[ref ? colIndex(ref) : cells.length] = value;
    }
    rows.push(cells);
  }

  const header = rows[0] ?? [];
  return rows
    .slice(1)
    .map((r) => Object.fromEntries(header.map((h, i) => [h, r[i] ?? ""])))
    .filter((r) => Object.values(r).some((v) => v !== ""));
};

// ── Field normalisation helpers ─────────────────────────────────────────────
const tidy = (s) => String(s ?? "").trim().replace(/\s+/g, " ");
const clean = (s) => String(s ?? "").trim();
const mapCategory = (raw) => {
  const v = clean(raw).toLowerCase();
  if (v.startsWith("sport")) return "Sports";
  if (v.startsWith("lab")) return "Lab";
  if (v.startsWith("non")) return "NonAcademic";
  return "Academic"; // "Academics" and anything unknown
};
// ── Best-effort auto-population for entities the company master sheets omit ──
// These never invent a person's identity; they only derive values from data we do
// have (the id, the known email domain, the sheet's own naming conventions).
const autoTeacherName = (id) => `Teacher ${id}`;
const autoTeacherEmail = (id) => `${id}@${EMAIL_DOMAIN}`;
const AUTO_TEACHER_DESIGNATION = "TEACHER"; // dominant value in Teachers (1).xlsx

// Abbreviations seen in Class_subject / Class_Teacher_Subject that are absent from
// the Subjects sheet, expanded using the sheet's own vocabulary. Anything not listed
// falls back to the raw code so we never assert a name we cannot justify.
const SUBJECT_NAME_HINTS = {
  SCIPHY: "SCIENCE - PHYSICS",
  SCICHE: "SCIENCE - CHEMISTRY",
  SCIBIO: "SCIENCE - BIOLOGY",
  ENGLAN: "ENGLISH LANGUAGE",
  ENGLIT: "ENGLISH LITERATURE",
  HAGHIS: "HISTORY AND GEOGRAPHY (HISTORY)",
  HAGGEO: "HISTORY AND GEOGRAPHY (GEOGRAPHY)",
  CHM: "CHEMISTRY",
  BUS: "BUSINESS STUDIES",
  CMP: "COMPUTER",
  CPU: "COMPUTER",
  ASL: "ASSAMESE LANGUAGE",
  DSC: "DANCE",
};
// Pre-primary level codes: <PREFIX><0-9> (e.g. EN1, GM4, ES9) used by KG/NS.
const SUBJECT_PREFIX_HINTS = {
  EN: "ENGLISH",
  HI: "HINDI",
  MA: "MATHEMATICS",
  EV: "EVS",
  AE: "ART",
  ES: "ENVIRONMENTAL SCIENCE",
};
const autoSubjectName = (code) => {
  if (SUBJECT_NAME_HINTS[code]) return SUBJECT_NAME_HINTS[code];
  const m = /^([A-Z]+)(\d)$/.exec(code);
  if (m && SUBJECT_PREFIX_HINTS[m[1]]) return `${SUBJECT_PREFIX_HINTS[m[1]]} - LEVEL ${m[2]}`;
  return code;
};


// ── Load + normalise the exports ────────────────────────────────────────────
const files = {
  subjects: "Subjects (1).xlsx",
  teachers: "Teachers (1).xlsx",
  classSections: "Class_Sections.xlsx",
  classSubject: "Class_subject.xlsx",
  cts: "Class_Teacher_Subject.xlsx",
};
const src = {};
for (const [k, f] of Object.entries(files)) {
  src[k] = parseXlsx(resolve(XLSX_DIR, f));
}

const stats = { warnings: [] };
const warn = (m) => stats.warnings.push(m);

// Subjects: sheet subjects + every code referenced elsewhere.
const sheetSubjects = new Map(); // shortCode -> {name, category}
for (const r of src.subjects) {
  const code = clean(r.short_code);
  if (!code) { warn(`Subject row without short_code skipped: ${JSON.stringify(r)}`); continue; }
  sheetSubjects.set(code, { name: tidy(r.name) || code, category: mapCategory(r.categorry) });
}

// Teachers: sheet teachers + every id referenced in assignments.
const sheetTeachers = new Map(); // companyId -> {...}
for (const r of src.teachers) {
  const id = clean(r.Id);
  if (!id) continue;
  sheetTeachers.set(id, {
    companyId: id,
    name: tidy(r.Name) || `Teacher ${id}`,
    initial: clean(r.Initial).toUpperCase(),
    designation: tidy(r.Designation),
    email: clean(r.email).toLowerCase(),
    phone: clean(r.MobileNo),
  });
}

// Classes: union of Class_Sections and every (Class, Section) referenced in assignments.
const classEntities = new Set();
for (const r of src.classSections) {
  if (clean(r.Class)) classEntities.add(`${clean(r.Class)}|${clean(r.Section)}`);
}
for (const r of src.cts) {
  if (clean(r.Class)) classEntities.add(`${clean(r.Class)}|${clean(r.Section)}`);
}

// Auto-create missing referenced entities.
const referencedSubjectCodes = new Set();
for (const r of src.classSubject) referencedSubjectCodes.add(clean(r.subject_id));
for (const r of src.cts) referencedSubjectCodes.add(clean(r.SubId));
const autoSubjects = new Set();
for (const code of referencedSubjectCodes) {
  if (code && !sheetSubjects.has(code)) autoSubjects.add(code);
}

const referencedTeacherIds = new Set(src.cts.map((r) => clean(r.TeacherId)).filter(Boolean));
const autoTeachers = new Set([...referencedTeacherIds].filter((id) => !sheetTeachers.has(id)));

const classSectionsByClass = new Map(); // "01" -> Set(sections)
for (const key of classEntities) {
  const [c, s] = key.split("|");
  if (!classSectionsByClass.has(c)) classSectionsByClass.set(c, new Set());
  classSectionsByClass.get(c).add(s);
}

// ── Build the row plans ─────────────────────────────────────────────────────
const schoolId = uuid5(`school:${SCHOOL_SLUG}`);
const ownerUserId = uuid5(`user:${OWNER_EMAIL}`);

// Subjects
const subjectPlan = [];
for (const [code, v] of sheetSubjects) {
  subjectPlan.push({ id: uuid5(`subject:${SCHOOL_SLUG}:${code}`), shortCode: code, name: v.name, category: v.category });
}
for (const code of autoSubjects) {
  const key = `subject:${SCHOOL_SLUG}:${code}`;
  if (!subjectPlan.some((s) => s.shortCode === code)) {
    subjectPlan.push({ id: uuid5(key), shortCode: code, name: autoSubjectName(code), category: "Academic" });
  }
}
const subjectByCode = new Map(subjectPlan.map((s) => [s.shortCode, s]));

// Teachers (+ one linked user each) and their codes
const allTeachers = [
  ...[...sheetTeachers.values()].map((t) => ({ ...t, placeholder: false })),
  ...[...autoTeachers].map((id) => ({
    companyId: id, name: autoTeacherName(id), initial: "", designation: AUTO_TEACHER_DESIGNATION, email: "", phone: "", placeholder: true,
  })),
].sort((a, b) => a.companyId.localeCompare(b.companyId));

const seenAlpha = new Set();
const teacherPlan = allTeachers.map((t, i) => {
  const numericCode = String(i + 1).padStart(3, "0"); // 001..999 (unique per school)
  let alphaCode = /^[A-Z]{3}$/.test(t.initial) ? t.initial : null;
  if (alphaCode && seenAlpha.has(alphaCode)) { warn(`alpha_code collision on ${alphaCode} (${t.companyId}) -> set to NULL`); alphaCode = null; }
  if (alphaCode) seenAlpha.add(alphaCode);

  const email = t.email || `${t.companyId}@${EMAIL_DOMAIN}`;
  return {
    companyId: t.companyId,
    userId: uuid5(`user:teacher:${t.companyId}`),
    id: uuid5(`teacher:${t.companyId}`),
    fullName: t.name,
    employeeCode: t.companyId,
    department: t.designation || "General",
    numericCode,
    alphaCode,
    email: t.email || null,
    userEmail: email,
    phone: t.phone || null,
    placeholder: t.placeholder,
  };
});

// Classes
const classPlan = [...classEntities].map((key) => {
  const [name, section] = key.split("|");
  return { id: uuid5(`class:${SCHOOL_SLUG}:${name}:${section}:${ACADEMIC_YEAR}`), name, section, academicYear: ACADEMIC_YEAR };
});
const classByKey = new Map(classPlan.map((c) => [`${c.name}|${c.section}`, c]));

// Subject allocations: (Class, subject) expanded to every section of that Class.
const allocationSeen = new Set();
const allocationPlan = [];
for (const r of src.classSubject) {
  const cls = clean(r.Class);
  const subject = subjectByCode.get(clean(r.subject_id));
  const sections = classSectionsByClass.get(cls);
  if (!subject) { warn(`Class_subject references unknown subject ${r.subject_id}`); continue; }
  if (!sections) { warn(`Class_subject references unknown class ${cls}`); continue; }
  for (const section of sections) {
    const c = classByKey.get(`${cls}|${section}`);
    const k = `${subject.id}|${c.id}`;
    if (allocationSeen.has(k)) continue;
    allocationSeen.add(k);
    allocationPlan.push({ id: uuid5(`alloc:${SCHOOL_SLUG}:${subject.shortCode}:${cls}:${section}`), subjectId: subject.id, classId: c.id });
  }
}

// Teacher assignments: (teacher, class, subject) from the CTS sheet.
const assignmentSeen = new Set();
const assignmentPlan = [];
for (const r of src.cts) {
  const teacher = teacherPlan.find((t) => t.companyId === clean(r.TeacherId));
  const subject = subjectByCode.get(clean(r.SubId));
  const c = classByKey.get(`${clean(r.Class)}|${clean(r.Section)}`);
  if (!teacher) { warn(`CTS references unknown teacher ${r.TeacherId}`); continue; }
  if (!subject) { warn(`CTS references unknown subject ${r.SubId}`); continue; }
  if (!c) { warn(`CTS references unknown class ${r.Class}-${r.Section}`); continue; }
  const k = `${teacher.id}|${subject.id}|${c.id}`;
  if (assignmentSeen.has(k)) continue;
  assignmentSeen.add(k);
  assignmentPlan.push({ id: uuid5(`assign:${teacher.companyId}:${subject.shortCode}:${c.name}:${c.section}`), teacherId: teacher.id, subjectId: subject.id, classId: c.id });
}

// ── Sports + practical (Lab) subjects ───────────────────────────────────────
// The company sheets omitted practical/lab subjects and marked every subject
// "Academics". Sports and practicals are taught as consecutive double periods, so
// they carry the "Sports"/"Lab" category that the generator's double-block logic
// recognises. A practical is created for every class already taking the matching
// theory subject, reusing that subject's teacher (no invented teachers).
const SPORTS_SUBJECT_CODES = new Set(["SPT", "PED"]);
for (const s of subjectPlan) {
  if (SPORTS_SUBJECT_CODES.has(s.shortCode)) s.category = "Sports";
}

const PRACTICAL_BY_PARENT = {
  PHY: { code: "PHP", name: "PHYSICS PRACTICAL" },
  SCIPHY: { code: "PHP", name: "PHYSICS PRACTICAL" },
  CHE: { code: "CHP", name: "CHEMISTRY PRACTICAL" },
  CHM: { code: "CHP", name: "CHEMISTRY PRACTICAL" },
  SCICHE: { code: "CHP", name: "CHEMISTRY PRACTICAL" },
  BIO: { code: "BIP", name: "BIOLOGY PRACTICAL" },
  SCIBIO: { code: "BIP", name: "BIOLOGY PRACTICAL" },
  BTN: { code: "BTP", name: "BIOTECHNOLOGY PRACTICAL" },
  SCI: { code: "SCP", name: "SCIENCE PRACTICAL" },
  CMP: { code: "CSP", name: "COMPUTER PRACTICAL" },
  CPU: { code: "CSP", name: "COMPUTER PRACTICAL" },
  CMS: { code: "CSP", name: "COMPUTER PRACTICAL" },
  CSC: { code: "CSP", name: "COMPUTER PRACTICAL" },
  CTA: { code: "CSP", name: "COMPUTER PRACTICAL" },
};

const codeBySubjectId = new Map(subjectPlan.map((s) => [s.id, s.shortCode]));
const teacherByClassSubject = new Map();
for (const a of assignmentPlan) teacherByClassSubject.set(`${a.classId}:${a.subjectId}`, a.teacherId);

// A practical is created only where its theory subject is actually taught AND has a
// teacher in that class, so we never add an unstaffed practical.
const practicalPlan = []; // { classId, code, name, teacherId }
let practicalSkipped = 0;
for (const a of allocationPlan) {
  const parent = PRACTICAL_BY_PARENT[codeBySubjectId.get(a.subjectId)];
  if (!parent) continue;
  const teacherId = teacherByClassSubject.get(`${a.classId}:${a.subjectId}`);
  if (!teacherId) { practicalSkipped += 1; continue; }
  practicalPlan.push({ classId: a.classId, code: parent.code, name: parent.name, teacherId });
}
if (practicalSkipped > 0) {
  warn(`${practicalSkipped} practical(s) not created: the matching theory subject has no teacher assigned in that class.`);
}
for (const p of practicalPlan) {
  if (subjectByCode.has(p.code)) continue;
  const subject = { id: uuid5(`subject:${SCHOOL_SLUG}:${p.code}`), shortCode: p.code, name: p.name, category: "Lab" };
  subjectPlan.push(subject);
  subjectByCode.set(p.code, subject);
}
for (const p of practicalPlan) {
  const subject = subjectByCode.get(p.code);
  const k = `${subject.id}|${p.classId}`;
  if (!allocationSeen.has(k)) {
    allocationSeen.add(k);
    allocationPlan.push({ id: uuid5(`alloc:${SCHOOL_SLUG}:${p.code}:${p.classId}`), subjectId: subject.id, classId: p.classId });
  }
  const ak = `${p.teacherId}|${subject.id}|${p.classId}`;
  if (!assignmentSeen.has(ak)) {
    assignmentSeen.add(ak);
    assignmentPlan.push({ id: uuid5(`assign:${p.code}:${p.classId}`), teacherId: p.teacherId, subjectId: subject.id, classId: p.classId });
  }
}

// ── Sports for every class ──────────────────────────────────────────────────
// The master sheet has SPORTS (SPT) but it was never allocated to any class, so
// no class had a games period. Allocate SPORTS to every class that has no games
// subject yet, taught by the school's PE / sports-coach staff (real designations
// from the sheet), distributed round-robin so no single coach is over-booked.
const SPORTS_CODES = new Set(["SPT", "PED"]);
const classesWithSports = new Set(
  allocationPlan
    .filter((a) => SPORTS_CODES.has(codeBySubjectId.get(a.subjectId)))
    .map((a) => a.classId),
);
const sportsSubject = subjectByCode.get("SPT");
const SPORTS_TEACHER_RE = /sport|physical education|coach|yoga/i;
const sportsTeachers = teacherPlan.filter((t) => SPORTS_TEACHER_RE.test(t.department ?? ""));
if (sportsSubject && sportsTeachers.length > 0) {
  let sportsIdx = 0;
  for (const c of classPlan) {
    if (classesWithSports.has(c.id)) continue; // class already takes a games subject
    const allocKey = `${sportsSubject.id}|${c.id}`;
    if (!allocationSeen.has(allocKey)) {
      allocationSeen.add(allocKey);
      allocationPlan.push({
        id: uuid5(`alloc:${SCHOOL_SLUG}:SPT:${c.name}:${c.section}`),
        subjectId: sportsSubject.id,
        classId: c.id,
      });
    }
    const teacher = sportsTeachers[sportsIdx % sportsTeachers.length];
    const assignKey = `${teacher.id}|${sportsSubject.id}|${c.id}`;
    if (!assignmentSeen.has(assignKey)) {
      assignmentSeen.add(assignKey);
      assignmentPlan.push({
        id: uuid5(`assign:SPT:${c.name}:${c.section}`),
        teacherId: teacher.id,
        subjectId: sportsSubject.id,
        classId: c.id,
      });
    }
    sportsIdx += 1;
  }
} else {
  warn("Sports: no SPORTS subject or no PE/coach teacher found; sports periods skipped.");
}

// Sports/Lab subjects are double blocks: one pair (2 periods) per week.
const subjectById = new Map(subjectPlan.map((s) => [s.id, s]));
for (const a of allocationPlan) {
  const subj = subjectById.get(a.subjectId);
  if (subj && (subj.category === "Sports" || subj.category === "Lab")) a.weeklyTargetPeriods = 2;
}

// ── Gap report (placeholders that need real master data from the company) ────
// Context: which classes/sections/subjects each missing teacher and subject touches,
// so the company can identify every placeholder without guessing.
const teacherCtx = new Map(); // companyId -> { classes:Set, subjects:Set }
for (const r of src.cts) {
  const tid = clean(r.TeacherId);
  if (!tid) continue;
  if (!teacherCtx.has(tid)) teacherCtx.set(tid, { classes: new Set(), subjects: new Set() });
  const e = teacherCtx.get(tid);
  e.classes.add(`${clean(r.Class)}-${clean(r.Section)}`);
  if (clean(r.SubId)) e.subjects.add(clean(r.SubId));
}

const subjectCtx = new Map(); // code -> { classes:Set, sections:Set, teachers:Set }
const touchSubject = (code) => {
  if (!subjectCtx.has(code)) subjectCtx.set(code, { classes: new Set(), sections: new Set(), teachers: new Set() });
  return subjectCtx.get(code);
};
for (const r of src.classSubject) {
  if (clean(r.subject_id)) touchSubject(clean(r.subject_id)).classes.add(clean(r.Class));
}
for (const r of src.cts) {
  const code = clean(r.SubId);
  if (!code) continue;
  const e = touchSubject(code);
  e.sections.add(`${clean(r.Class)}-${clean(r.Section)}`);
  if (clean(r.TeacherId)) e.teachers.add(clean(r.TeacherId));
}

const csvCell = (v) => {
  const s = String(v ?? "");
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const toCsv = (header, rows) =>
  [header, ...rows].map((r) => r.map(csvCell).join(",")).join("\n") + "\n";

const writeGapReports = (dir) => {
  mkdirSync(dir, { recursive: true });
  const sorted = (set) => [...set].sort().join(" | ");

  // Teachers: referenced in Class_Teacher_Subject but absent from Teachers.xlsx.
  // Auto-populated from available data: placeholder name + id-derived email + the
  // sheet's dominant designation. Company can overwrite any cell before re-import.
  const teacherRows = [...autoTeachers]
    .sort()
    .map((id) => {
      const ctx = teacherCtx.get(id) ?? { classes: new Set(), subjects: new Set() };
      return [id, autoTeacherName(id), autoTeacherEmail(id), AUTO_TEACHER_DESIGNATION, sorted(ctx.classes), sorted(ctx.subjects)];
    });

  // Subjects: referenced anywhere but absent from Subjects.xlsx. Names are best-effort
  // expansions of the code (sheet vocabulary); unknown codes keep the code as the name.
  const subjectRows = [...autoSubjects]
    .sort()
    .map((code) => {
      const ctx = subjectCtx.get(code) ?? { classes: new Set(), sections: new Set(), teachers: new Set() };
      return [code, autoSubjectName(code), "Academic", sorted(ctx.classes), sorted(ctx.sections), sorted(ctx.teachers)];
    });

  const teacherFile = resolve(dir, "company-data-gaps-teachers.csv");
  const subjectFile = resolve(dir, "company-data-gaps-subjects.csv");
  writeFileSync(
    teacherFile,
    toCsv(
      ["company_teacher_id", "full_name", "email", "designation", "assigned_classes", "assigned_subjects"],
      teacherRows,
    ),
  );
  writeFileSync(
    subjectFile,
    toCsv(
      ["subject_code", "subject_name", "category", "used_in_classes", "used_in_class_sections", "taught_by_teacher_ids"],
      subjectRows,
    ),
  );
  return { teacherFile, subjectFile, teacherRows: teacherRows.length, subjectRows: subjectRows.length };
};

// ── DB verification (--verify) ──────────────────────────────────────────────
// Reads every row straight back out of the database and (a) diffs subject
// allocations + teacher assignments against the Excel-derived plans by natural
// key, and (b) checks the time-slot geometry (order, durations, no overlaps,
// lunch at 12:05).
const fmtTime = (t) => new Date(t).toISOString().slice(11, 16);
const durMin = (a, b) => Math.round((new Date(b) - new Date(a)) / 60000);

const verifyAgainstDb = async () => {
  const sid = schoolId;
  const problems = [];
  const expect = (cond, msg) => { if (!cond) problems.push(msg); };

  // Time slots
  const slots = await prisma.timeSlot.findMany({ where: { schoolId: sid }, orderBy: { sortOrder: "asc" } });
  const periods = slots.filter((s) => !s.isBreak);
  expect(slots.length === TIME_SLOT_DEFS.length, `time_slots: expected ${TIME_SLOT_DEFS.length}, found ${slots.length}`);
  expect(periods.length === 8, `periods: expected 8, found ${periods.length}`);
  for (let i = 0; i < slots.length; i++) {
    const s = slots[i];
    const d = TIME_SLOT_DEFS[i];
    if (!d) continue;
    expect(s.label === d.label && s.slotType === d.slotType, `slot ${i}: label/type mismatch (${s.label}/${s.slotType})`);
    expect(fmtTime(s.startTime) === d.start.slice(0, 5) && fmtTime(s.endTime) === d.end.slice(0, 5),
      `slot ${i} (${s.label}): time ${fmtTime(s.startTime)}-${fmtTime(s.endTime)} != ${d.start.slice(0, 5)}-${d.end.slice(0, 5)}`);
    const want = d.isBreak ? (d.slotType === "Assembly" ? 25 : 20) : 40;
    expect(durMin(s.startTime, s.endTime) === want, `slot ${i} (${s.label}): duration ${durMin(s.startTime, s.endTime)} != ${want}`);
  }
  for (let i = 1; i < slots.length; i++) {
    const prev = slots[i - 1], cur = slots[i];
    expect(new Date(cur.startTime) > new Date(prev.startTime), `ordering: ${cur.label} not after ${prev.label}`);
    expect(new Date(cur.startTime) >= new Date(prev.endTime), `overlap: ${prev.label} ends ${fmtTime(prev.endTime)}, ${cur.label} starts ${fmtTime(cur.startTime)}`);
  }
  const asm = slots.find((s) => s.slotType === "Assembly");
  const lunch = slots.find((s) => s.slotType === "Lunch");
  expect(asm && fmtTime(asm.startTime) === "08:00", "assembly does not start at 08:00");
  expect(periods.length > 0 && fmtTime(periods[0].startTime) === "08:25", "Period 1 does not start at 08:25");
  expect(lunch && fmtTime(lunch.startTime) === "12:05", "lunch does not start at 12:05");

  // Subject allocations (natural key: class + subject code)
  const subjectCodeById = new Map(subjectPlan.map((s) => [s.id, s.shortCode]));
  const classKeyById = new Map(classPlan.map((c) => [c.id, `${c.name}|${c.section}`]));
  const empById = new Map(teacherPlan.map((t) => [t.id, t.employeeCode]));

  const expectedAlloc = new Set(allocationPlan.map((a) => `${classKeyById.get(a.classId)}::${subjectCodeById.get(a.subjectId)}`));
  const dbAlloc = await prisma.subjectAllocation.findMany({
    where: { schoolId: sid },
    include: { subject: { select: { shortCode: true } }, class: { select: { name: true, section: true } } },
  });
  const actualAlloc = new Set(dbAlloc.map((a) => `${a.class.name}|${a.class.section}::${a.subject.shortCode}`));
  const missAlloc = [...expectedAlloc].filter((k) => !actualAlloc.has(k));
  const extraAlloc = [...actualAlloc].filter((k) => !expectedAlloc.has(k));
  expect(dbAlloc.length === allocationPlan.length, `subject_allocations: expected ${allocationPlan.length}, found ${dbAlloc.length}`);
  expect(missAlloc.length === 0, `subject_allocations missing ${missAlloc.length} (e.g. ${missAlloc.slice(0, 3).join(" ; ")})`);
  expect(extraAlloc.length === 0, `subject_allocations extra ${extraAlloc.length} (e.g. ${extraAlloc.slice(0, 3).join(" ; ")})`);

  // Teacher assignments (natural key: teacher + subject + class)
  const expectedAssign = new Set(assignmentPlan.map((a) => `${empById.get(a.teacherId)}::${subjectCodeById.get(a.subjectId)}::${classKeyById.get(a.classId)}`));
  const dbAssign = await prisma.teacherAssignment.findMany({
    where: { schoolId: sid },
    include: { teacher: { select: { employeeCode: true } }, subject: { select: { shortCode: true } }, class: { select: { name: true, section: true } } },
  });
  const actualAssign = new Set(dbAssign.map((a) => `${a.teacher.employeeCode}::${a.subject.shortCode}::${a.class.name}|${a.class.section}`));
  const missAssign = [...expectedAssign].filter((k) => !actualAssign.has(k));
  const extraAssign = [...actualAssign].filter((k) => !expectedAssign.has(k));
  expect(dbAssign.length === assignmentPlan.length, `teacher_assignments: expected ${assignmentPlan.length}, found ${dbAssign.length}`);
  expect(missAssign.length === 0, `teacher_assignments missing ${missAssign.length} (e.g. ${missAssign.slice(0, 3).join(" ; ")})`);
  expect(extraAssign.length === 0, `teacher_assignments extra ${extraAssign.length} (e.g. ${extraAssign.slice(0, 3).join(" ; ")})`);

  // Report
  console.log(`\nVerification (school ${sid}):`);
  for (const s of slots) console.log(`  ${fmtTime(s.startTime)}-${fmtTime(s.endTime)}  ${s.label.padEnd(11)} [${s.slotType}${s.isBreak ? ", break" : ""}]`);
  console.log(`  time_slots:          ${slots.length} rows (${periods.length} periods)`);
  console.log(`  subject_allocations: ${dbAlloc.length} rows, ${expectedAlloc.size} expected, missing ${missAlloc.length}, extra ${extraAlloc.length}`);
  console.log(`  teacher_assignments: ${dbAssign.length} rows, ${expectedAssign.size} expected, missing ${missAssign.length}, extra ${extraAssign.length}`);
  if (problems.length) {
    console.log(`\n❌ ${problems.length} problem(s):`);
    for (const p of problems) console.log("  - " + p);
  } else {
    console.log("\n✅ All time slots, subject allocations and teacher assignments match the source data with no discrepancies.");
  }
  return problems.length === 0;
};

// ── Report plan ─────────────────────────────────────────────────────────────
const line = (n) => String(n).padStart(6);
console.log(`\nSource: ${XLSX_DIR}`);
console.log(`School: ${SCHOOL_NAME}  (slug: ${SCHOOL_SLUG}, year: ${ACADEMIC_YEAR})`);
console.log("───────────────────────────────────────────────");
console.log(`${line(1)}  school`);
console.log(`${line(teacherPlan.length)}  teachers  (${allTeachers.length - autoTeachers.size} from sheet, ${autoTeachers.size} auto-created) -> + ${teacherPlan.length} users`);
console.log(`${line(subjectPlan.length)}  subjects  (${sheetSubjects.size} from sheet, ${autoSubjects.size} auto-created)`);
console.log(`${line(classPlan.length)}  classes   (${classEntities.size} unique Class+Section)`);
console.log(`${line(TIME_SLOT_DEFS.length)}  time_slots (1 assembly + 8 periods + 1 short break + 1 lunch)`);
console.log(`${line(allocationPlan.length)}  subject_allocations`);
console.log(`${line(assignmentPlan.length)}  teacher_assignments`);
if (stats.warnings.length) {
  console.log(`\nWarnings (${stats.warnings.length}):`);
  for (const w of stats.warnings.slice(0, 20)) console.log("  - " + w);
  if (stats.warnings.length > 20) console.log(`  ... and ${stats.warnings.length - 20} more`);
}

if (REPORT_DIR) {
  const dir = REPORT_DIR === "true" ? resolve(REPO_ROOT, "docs") : REPORT_DIR;
  const r = writeGapReports(dir);
  console.log(`\nGap reports written (${r.teacherRows} teachers, ${r.subjectRows} subjects):`);
  console.log(`  ${r.teacherFile}`);
  console.log(`  ${r.subjectFile}`);
}

if (!APPLY && !VERIFY) {
  console.log("\nDRY RUN — nothing written. Re-run with --apply to import, or --verify to check the DB.");
  process.exit(0);
}

// ── Apply ───────────────────────────────────────────────────────────────────
dotenv.config({ path: resolve(REPO_ROOT, "server/.env") });
const prisma = new PrismaClient();

const chunk = (arr, n) => Array.from({ length: Math.ceil(arr.length / n) }, (_, i) => arr.slice(i * n, i * n + n));

if (VERIFY && !APPLY) {
  const ok = await verifyAgainstDb();
  await prisma.$disconnect();
  process.exit(ok ? 0 : 1);
}

try {
  // 1. Owner user + admin user + school + their memberships (provision logins)
  const owner = await prisma.user.upsert({
    where: { email: OWNER_EMAIL },
    update: { passwordHash: await hashPassword(OWNER_PASSWORD), isActive: true },
    create: { id: ownerUserId, email: OWNER_EMAIL, role: "SchoolOwner", passwordHash: await hashPassword(OWNER_PASSWORD) },
  });
  let school = await prisma.school.findUnique({ where: { slug: SCHOOL_SLUG } });
  if (!school) {
    school = await prisma.school.create({
      data: { id: schoolId, name: SCHOOL_NAME, slug: SCHOOL_SLUG, academicYear: ACADEMIC_YEAR, ownerId: owner.id, country: "India", timezone: "Asia/Kolkata" },
    });
  }
  const sid = school.id;
  console.log(`\nSchool id: ${sid}`);

  // School memberships drive the client school selector, so provision them explicitly.
  await prisma.schoolMembership.upsert({
    where: { schoolId_userId: { schoolId: sid, userId: owner.id } },
    update: {},
    create: { schoolId: sid, userId: owner.id, role: "SchoolOwner" },
  });

  const admin = await prisma.user.upsert({
    where: { email: ADMIN_EMAIL },
    update: { passwordHash: await hashPassword(ADMIN_PASSWORD), isActive: true },
    create: { email: ADMIN_EMAIL, role: "SchoolAdmin", passwordHash: await hashPassword(ADMIN_PASSWORD) },
  });
  await prisma.schoolMembership.upsert({
    where: { schoolId_userId: { schoolId: sid, userId: admin.id } },
    update: {},
    create: { schoolId: sid, userId: admin.id, role: "SchoolAdmin" },
  });

  // 1b. Daily timetable structure (time slots) — idempotent on (schoolId, periodNumber)
  let tsCreated = 0;
  for (let i = 0; i < TIME_SLOT_DEFS.length; i++) {
    const d = TIME_SLOT_DEFS[i];
    const exists = await prisma.timeSlot.findFirst({ where: { schoolId: sid, periodNumber: d.periodNumber } });
    if (exists) continue;
    await prisma.timeSlot.create({
      data: {
        schoolId: sid, label: d.label, slotType: d.slotType, periodNumber: d.periodNumber,
        startTime: timeValue(d.start), endTime: timeValue(d.end), isBreak: d.isBreak, sortOrder: i,
      },
    });
    tsCreated++;
  }

  // 2. Users for teachers (upsert by email)
  for (const batch of chunk(teacherPlan, 200)) {
    for (const t of batch) {
      await prisma.user.upsert({
        where: { email: t.userEmail },
        update: {},
        create: { id: t.userId, email: t.userEmail, role: "Teacher" },
      });
    }
  }

  // 3. Teachers (natural key: employee_code)
  const existingTeachers = await prisma.teacher.findMany({ where: { employeeCode: { in: teacherPlan.map((t) => t.employeeCode) } } });
  const teacherIdByEmp = new Map(existingTeachers.map((t) => [t.employeeCode, t.id]));
  const existingUsers = await prisma.user.findMany({ where: { email: { in: teacherPlan.map((t) => t.userEmail) } } });
  const userIdByEmail = new Map(existingUsers.map((u) => [u.email, u.id]));
  for (const t of teacherPlan) {
    if (teacherIdByEmp.has(t.employeeCode)) continue;
    await prisma.teacher.create({
      data: {
        id: t.id, schoolId: sid, userId: userIdByEmail.get(t.userEmail) ?? t.userId,
        fullName: t.fullName, employeeCode: t.employeeCode, department: t.department,
        numericCode: t.numericCode, alphaCode: t.alphaCode, email: t.email, phone: t.phone,
      },
    });
  }

  // 4. Subjects (natural key: short_code within school)
  const existingSubjects = await prisma.subject.findMany({ where: { schoolId: sid } });
  const subjectIdByCode = new Map(existingSubjects.map((s) => [s.shortCode, s.id]));
  for (const s of subjectPlan) {
    if (subjectIdByCode.has(s.shortCode)) continue;
    await prisma.subject.create({ data: { id: s.id, schoolId: sid, name: s.name, shortCode: s.shortCode, category: s.category } });
  }
  const finalSubjectId = new Map(subjectPlan.map((s) => [s.shortCode, subjectIdByCode.get(s.shortCode) ?? s.id]));

  // 4a. Keep subject categories in sync (idempotent). Corrects subjects that the
  // company sheet tagged "Academics" but are actually Sports/Lab (e.g. SPORTS).
  let catUpd = 0;
  for (const s of subjectPlan) {
    const res = await prisma.subject.updateMany({
      where: { schoolId: sid, shortCode: s.shortCode, category: { not: s.category } },
      data: { category: s.category },
    });
    catUpd += res.count;
  }
  if (catUpd > 0) console.log(`  corrected ${catUpd} subject category value(s)`);

  // 4b. Optional refresh of derived placeholder values (name/designation, subject name/category)
  if (REFRESH_PLACEHOLDERS) {
    let tUpd = 0;
    for (const t of teacherPlan) {
      if (!t.placeholder) continue;
      const res = await prisma.teacher.updateMany({
        where: { schoolId: sid, employeeCode: t.employeeCode },
        data: { fullName: t.fullName, department: t.department },
      });
      tUpd += res.count;
    }
    let sUpd = 0;
    for (const s of subjectPlan) {
      if (!autoSubjects.has(s.shortCode)) continue;
      const res = await prisma.subject.updateMany({
        where: { schoolId: sid, shortCode: s.shortCode },
        data: { name: s.name, category: s.category },
      });
      sUpd += res.count;
    }
    console.log(`  refreshed ${tUpd} placeholder teachers, ${sUpd} placeholder subjects`);
  }

  // 5. Classes (natural key: name+section+academic_year)
  const existingClasses = await prisma.class.findMany({ where: { schoolId: sid, academicYear: ACADEMIC_YEAR } });
  const classIdByKey = new Map(existingClasses.map((c) => [`${c.name}|${c.section}`, c.id]));
  for (const c of classPlan) {
    const k = `${c.name}|${c.section}`;
    if (classIdByKey.has(k)) continue;
    await prisma.class.create({ data: { id: c.id, schoolId: sid, name: c.name, section: c.section, academicYear: ACADEMIC_YEAR } });
  }
  for (const c of classPlan) classIdByKey.set(`${c.name}|${c.section}`, classIdByKey.get(`${c.name}|${c.section}`) ?? c.id);
  const finalClassId = classIdByKey;

  // 6. Subject allocations
  const finalTeacherId = new Map(teacherPlan.map((t) => [t.employeeCode, teacherIdByEmp.get(t.employeeCode) ?? t.id]));
  const allocCodeById = new Map(subjectPlan.map((s) => [s.id, s.shortCode]));
  const allocData = allocationPlan.map((a) => {
    const code = allocCodeById.get(a.subjectId);
    const subj = subjectByCode.get(code);
    const requiresLab = subj?.category === "Lab";
    const requiresDouble = requiresLab || subj?.category === "Sports";
    return {
      id: a.id,
      schoolId: sid,
      subjectId: finalSubjectId.get(code),
      classId: finalClassId.get(classPlan.find((c) => c.id === a.classId).name + "|" + classPlan.find((c) => c.id === a.classId).section),
      // Sports/Lab are delivered as one consecutive double block (2 periods) per week.
      // DB CHECK constraints require min >= 2 and an even target when requires_double.
      weeklyMinPeriods: requiresDouble ? 2 : 1,
      weeklyTargetPeriods: requiresDouble ? 2 : 5,
      weeklyMaxPeriods: requiresDouble ? 2 : 7,
      requiresDouble,
      requiresLab,
    };
  });
  let allocCreated = 0;
  for (const batch of chunk(allocData, 500)) {
    const res = await prisma.subjectAllocation.createMany({ data: batch, skipDuplicates: true });
    allocCreated += res.count;
  }

  // 7. Teacher assignments
  const assignData = assignmentPlan.map((a) => ({
    id: a.id, schoolId: sid,
    teacherId: finalTeacherId.get(teacherPlan.find((t) => t.id === a.teacherId).companyId),
    subjectId: finalSubjectId.get(subjectPlan.find((s) => s.id === a.subjectId).shortCode),
    classId: finalClassId.get(classPlan.find((c) => c.id === a.classId).name + "|" + classPlan.find((c) => c.id === a.classId).section),
  }));
  let assignCreated = 0;
  for (const batch of chunk(assignData, 500)) {
    const res = await prisma.teacherAssignment.createMany({ data: batch, skipDuplicates: true });
    assignCreated += res.count;
  }

  console.log("\nImport complete:");
  console.log(`  subjects:            ${finalSubjectId.size}`);
  console.log(`  teachers:            ${teacherPlan.length}`);
  console.log(`  classes:             ${finalClassId.size}`);
  console.log(`  time_slots:          ${tsCreated} created (of ${TIME_SLOT_DEFS.length} defined)`);
  console.log(`  subject_allocations: ${allocCreated} inserted (of ${allocationPlan.length} planned)`);
  console.log(`  teacher_assignments: ${assignCreated} inserted (of ${assignmentPlan.length} planned)`);
  console.log("\nDaily schedule (time slots):");
  for (const d of TIME_SLOT_DEFS) {
    console.log(`  ${d.start.slice(0, 5)}-${d.end.slice(0, 5)}  ${d.label.padEnd(11)} [${d.slotType}${d.isBreak ? ", break" : ""}]`);
  }
  console.log("\nLogin credentials for this school:");
  console.log(`  Owner (SchoolOwner) : ${OWNER_EMAIL}  /  ${OWNER_PASSWORD}`);
  console.log(`  Admin (SchoolAdmin) : ${ADMIN_EMAIL}  /  ${ADMIN_PASSWORD}`);
  console.log("\nRe-run this command to confirm idempotency (second run should insert 0).");
} catch (err) {
  console.error("\nImport FAILED:", err.message);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
