import argon2 from "argon2";
import { z } from "zod";

import { getPrisma } from "../../config/prisma.js";
import { ApiError } from "../../utils/api-error.js";
import type { SchoolScope } from "../../utils/school-scope.js";

/**
 * Bulk import for teachers, classes, subjects, subject allocations and
 * teacher assignments. The client parses CSV/XLSX files into these arrays;
 * every row is validated independently — invalid rows are reported and
 * skipped, valid rows are persisted.
 */

const rowError = (sheet: string, row: number, message: string) => ({ sheet, row, message });

type ImportError = { sheet: string; row: number; message: string };
type Counters = { teachers: number; classes: number; subjects: number; allocations: number; assignments: number };

const teacherRowSchema = z.object({
  fullName: z.string().trim().min(2).max(160),
  employeeCode: z.string().trim().max(24).optional(),
  department: z.string().trim().max(120).optional(),
  email: z.string().trim().email().optional(),
  phone: z.string().trim().max(40).optional(),
  whatsappNumber: z.string().trim().max(40).optional(),
});

const classRowSchema = z.object({
  name: z.string().trim().min(1).max(80),
  section: z.string().trim().max(16).optional(),
  academicYear: z.string().trim().max(24).optional(),
  stream: z.string().trim().max(80).optional(),
  subStream: z.string().trim().max(80).optional(),
});

const subjectRowSchema = z.object({
  name: z.string().trim().min(1).max(160),
  shortCode: z.string().trim().max(32).optional(),
  category: z.enum(["Academic", "Lab", "Sports", "NonAcademic"]).optional(),
  maxConcurrentClasses: z.coerce.number().int().min(1).max(50).optional(),
});

const allocationRowSchema = z.object({
  classRef: z.string().trim().min(1),
  subjectRef: z.string().trim().min(1),
  weeklyMinPeriods: z.coerce.number().int().min(0).max(60).optional(),
  weeklyTargetPeriods: z.coerce.number().int().min(0).max(60).optional(),
  weeklyMaxPeriods: z.coerce.number().int().min(0).max(60).optional(),
  requiresDouble: z.coerce.boolean().optional(),
});

const assignmentRowSchema = z.object({
  classRef: z.string().trim().min(1),
  subjectRef: z.string().trim().min(1),
  teacherRef: z.string().trim().min(1),
});

export const bulkImportSchema = z.object({
  teachers: z.array(z.unknown()).max(2000).default([]),
  classes: z.array(z.unknown()).max(1000).default([]),
  subjects: z.array(z.unknown()).max(1000).default([]),
  allocations: z.array(z.unknown()).max(5000).default([]),
  assignments: z.array(z.unknown()).max(10000).default([]),
});

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");

function requireSchool(scope: SchoolScope): string {
  if (!scope.schoolId) throw new ApiError(400, "SCHOOL_REQUIRED", "School context required.");
  return scope.schoolId;
}

export const importService = {
  bulk: async (input: z.infer<typeof bulkImportSchema>, scope: SchoolScope) => {
    const schoolId = requireSchool(scope);
    const prisma = await getPrisma();
    const errors: ImportError[] = [];
    const created: Counters = { teachers: 0, classes: 0, subjects: 0, allocations: 0, assignments: 0 };
    const skipped: Counters = { teachers: 0, classes: 0, subjects: 0, allocations: 0, assignments: 0 };

    /* ---------- Subjects (needed first for allocations/assignments) ---------- */
    const subjectIdByRef = new Map<string, string>();
    const existingSubjects = await prisma.subject.findMany({
      where: { schoolId },
      select: { id: true, name: true, shortCode: true },
    });
    for (const s of existingSubjects) {
      subjectIdByRef.set(norm(s.name), s.id);
      subjectIdByRef.set(norm(s.shortCode), s.id);
    }
    const usedShortCodes = new Set(existingSubjects.map((s) => norm(s.shortCode)));

    const subjectRows = input.subjects.map((raw, i) => ({ raw, row: i + 2 }));
    for (const { raw, row } of subjectRows) {
      const parsed = subjectRowSchema.safeParse(raw);
      if (!parsed.success) {
        errors.push(rowError("Subjects", row, parsed.error.issues[0]?.message ?? "Invalid row"));
        continue;
      }
      const d = parsed.data;
      if (subjectIdByRef.has(norm(d.name))) {
        skipped.subjects += 1;
        continue;
      }
      let shortCode = (d.shortCode ?? d.name.replace(/[^A-Za-z]/g, "").slice(0, 6)).toUpperCase();
      let suffix = 1;
      while (usedShortCodes.has(norm(shortCode))) {
        shortCode = `${shortCode.slice(0, 28)}${suffix++}`.toUpperCase();
      }
      usedShortCodes.add(norm(shortCode));
      const createdSubject = await prisma.subject.create({
        data: {
          schoolId,
          name: d.name,
          shortCode,
          category: d.category ?? "Academic",
          maxConcurrentClasses: d.maxConcurrentClasses ?? 1,
        },
      });
      subjectIdByRef.set(norm(d.name), createdSubject.id);
      subjectIdByRef.set(norm(shortCode), createdSubject.id);
      created.subjects += 1;
    }

    /* ---------- Classes ---------- */
    const existingClasses = await prisma.class.findMany({
      where: { schoolId },
      select: { id: true, name: true, section: true, academicYear: true },
    });
    const classIdByRef = new Map<string, string>();
    const classRefKey = (name: string, section: string, year: string) =>
      norm(`${name} ${section} ${year}`);
    for (const c of existingClasses) {
      classIdByRef.set(classRefKey(c.name, c.section, c.academicYear), c.id);
      classIdByRef.set(norm(`${c.name} ${c.section}`), c.id);
      classIdByRef.set(norm(`${c.name}-${c.section}`), c.id);
      classIdByRef.set(norm(c.name), c.id);
    }
    const defaultYear =
      existingClasses[0]?.academicYear ?? "2025-2026";

    for (const [i, raw] of input.classes.entries()) {
      const parsed = classRowSchema.safeParse(raw);
      if (!parsed.success) {
        errors.push(rowError("Classes", i + 2, parsed.error.issues[0]?.message ?? "Invalid row"));
        continue;
      }
      const d = parsed.data;
      const section = d.section ?? "";
      const academicYear = d.academicYear ?? defaultYear;
      const key = classRefKey(d.name, section, academicYear);
      if (classIdByRef.has(key)) {
        skipped.classes += 1;
        continue;
      }
      const createdClass = await prisma.class.create({
        data: {
          schoolId,
          name: d.name,
          section,
          academicYear,
          stream: d.stream ?? null,
          subStream: d.subStream ?? null,
        },
      });
      classIdByRef.set(key, createdClass.id);
      classIdByRef.set(norm(`${d.name} ${section}`), createdClass.id);
      classIdByRef.set(norm(`${d.name}-${section}`), createdClass.id);
      classIdByRef.set(norm(d.name), createdClass.id);
      created.classes += 1;
    }

    /* ---------- Teachers ---------- */
    const existingTeachers = await prisma.teacher.findMany({
      where: { schoolId },
      select: { id: true, fullName: true, email: true, phone: true, employeeCode: true, alphaCode: true },
    });
    const teacherIdByRef = new Map<string, string>();
    const usedPhones = new Set<string>();
    for (const t of existingTeachers) {
      teacherIdByRef.set(norm(t.fullName), t.id);
      if (t.email) teacherIdByRef.set(norm(t.email), t.id);
      if (t.phone) usedPhones.add(norm(t.phone));
      teacherIdByRef.set(norm(t.employeeCode), t.id);
    }
    const usedEmails = new Set(
      existingTeachers.map((t) => t.email).filter((e): e is string => Boolean(e)).map(norm),
    );
    const usedEmpCodes = new Set(existingTeachers.map((t) => norm(t.employeeCode)));
    const usedAlphaCodes = new Set(
      existingTeachers.map((t) => t.alphaCode).filter((c): c is string => Boolean(c)),
    );
    const numericRows = await prisma.teacher.findMany({
      where: { schoolId, numericCode: { not: null } },
      select: { numericCode: true },
    });
    const usedNumericCodes = new Set(numericRows.map((t) => t.numericCode));

    for (const [i, raw] of input.teachers.entries()) {
      const parsed = teacherRowSchema.safeParse(raw);
      if (!parsed.success) {
        errors.push(rowError("Teachers", i + 2, parsed.error.issues[0]?.message ?? "Invalid row"));
        continue;
      }
      const d = parsed.data;
      const nameKey = norm(d.fullName);
      const empKey = d.employeeCode ? norm(d.employeeCode) : null;
      const emailKey = d.email ? norm(d.email) : null;
      const phoneKey = d.phone ? norm(d.phone) : null;
      if (
        teacherIdByRef.has(nameKey) ||
        (empKey && teacherIdByRef.has(empKey)) ||
        (emailKey && teacherIdByRef.has(emailKey)) ||
        (phoneKey && usedPhones.has(phoneKey))
      ) {
        skipped.teachers += 1;
        continue;
      }
      if (phoneKey) usedPhones.add(phoneKey);

      // Employee code: use provided or derive a unique one.
      let employeeCode = (d.employeeCode ?? "").toUpperCase();
      if (!employeeCode) {
        const base = d.fullName.replace(/[^A-Za-z0-9]/g, "").slice(0, 6).toUpperCase() || "TCH";
        let candidate = base;
        let n = 1;
        while (usedEmpCodes.has(norm(candidate))) candidate = `${base}${++n}`.slice(0, 12);
        employeeCode = candidate;
      }
      // employeeCode is globally unique; email must also be globally unique.
      const globalEmp = await prisma.teacher.findFirst({
        where: { employeeCode },
        select: { id: true },
      });
      if (globalEmp) {
        errors.push(rowError("Teachers", i + 2, `Employee code "${employeeCode}" already exists.`));
        continue;
      }

      const email =
        d.email ??
        `${d.fullName.toLowerCase().replace(/[^a-z0-9]+/g, ".").replace(/^\.|\.$/g, "")}@import.school`;
      const globalEmail = await prisma.teacher.findFirst({
        where: { email },
        select: { id: true },
      });
      const globalUser = await prisma.user.findUnique({ where: { email }, select: { id: true } });
      if (globalEmail || globalUser) {
        errors.push(rowError("Teachers", i + 2, `Email "${email}" already exists.`));
        continue;
      }
      usedEmails.add(norm(email));

      // 3-letter alpha code, unique within the school.
      let alphaCode = d.fullName.replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase().padEnd(3, "X");
      let alphaSuffix = 1;
      while (usedAlphaCodes.has(alphaCode)) {
        alphaCode = `${alphaCode.slice(0, 2)}${String.fromCharCode(65 + (alphaSuffix++ % 26))}`;
      }
      usedAlphaCodes.add(alphaCode);

      // Numeric system code 001-999 unique within the school.
      let numericCode: string | null = null;
      for (let n = 1; n <= 999; n++) {
        const candidate = String(n).padStart(3, "0");
        if (!usedNumericCodes.has(candidate)) {
          numericCode = candidate;
          usedNumericCodes.add(candidate);
          break;
        }
      }

      const tempPasswordHash = await argon2.hash("Teacher@2026!", {
        memoryCost: 19456,
        parallelism: 1,
        timeCost: 2,
        type: argon2.argon2id,
      });

      const createdTeacher = await prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: { email, role: "Teacher", passwordHash: tempPasswordHash, isActive: true },
        });
        await tx.schoolMembership.upsert({
          where: { schoolId_userId: { schoolId, userId: user.id } },
          update: {},
          create: { schoolId, userId: user.id, role: "Teacher" },
        });
        return tx.teacher.create({
          data: {
            schoolId,
            userId: user.id,
            fullName: d.fullName,
            employeeCode,
            alphaCode,
            numericCode,
            department: d.department ?? "General",
            email,
            phone: d.phone ?? null,
            whatsappNumber: d.whatsappNumber ?? null,
            color: "#2563EB",
          },
        });
      });
      teacherIdByRef.set(nameKey, createdTeacher.id);
      if (empKey) teacherIdByRef.set(empKey, createdTeacher.id);
      if (emailKey) teacherIdByRef.set(emailKey, createdTeacher.id);
      created.teachers += 1;
    }

    /* ---------- Allocations ---------- */
    const existingAllocs = await prisma.subjectAllocation.findMany({
      where: { schoolId },
      select: { subjectId: true, classId: true },
    });
    const allocPairs = new Set(existingAllocs.map((a) => `${a.classId}:${a.subjectId}`));

    for (const [i, raw] of input.allocations.entries()) {
      const parsed = allocationRowSchema.safeParse(raw);
      if (!parsed.success) {
        errors.push(rowError("Allocations", i + 2, parsed.error.issues[0]?.message ?? "Invalid row"));
        continue;
      }
      const d = parsed.data;
      const classId = classIdByRef.get(norm(d.classRef));
      const subjectId = subjectIdByRef.get(norm(d.subjectRef));
      if (!classId) {
        errors.push(rowError("Allocations", i + 2, `Class "${d.classRef}" not found.`));
        continue;
      }
      if (!subjectId) {
        errors.push(rowError("Allocations", i + 2, `Subject "${d.subjectRef}" not found.`));
        continue;
      }
      if (allocPairs.has(`${classId}:${subjectId}`)) {
        skipped.allocations += 1;
        continue;
      }
      const target = d.weeklyTargetPeriods ?? 5;
      await prisma.subjectAllocation.create({
        data: {
          schoolId,
          classId,
          subjectId,
          weeklyMinPeriods: d.weeklyMinPeriods ?? 1,
          weeklyTargetPeriods: target,
          weeklyMaxPeriods: d.weeklyMaxPeriods ?? Math.max(target, 7),
          requiresDouble: d.requiresDouble ?? false,
        },
      });
      allocPairs.add(`${classId}:${subjectId}`);
      created.allocations += 1;
    }

    /* ---------- Teacher assignments ---------- */
    const existingAssigns = await prisma.teacherAssignment.findMany({
      where: { schoolId },
      select: { teacherId: true, subjectId: true, classId: true },
    });
    const assignTriples = new Set(
      existingAssigns.map((a) => `${a.teacherId}:${a.subjectId}:${a.classId ?? "*"}`),
    );

    for (const [i, raw] of input.assignments.entries()) {
      const parsed = assignmentRowSchema.safeParse(raw);
      if (!parsed.success) {
        errors.push(rowError("Assignments", i + 2, parsed.error.issues[0]?.message ?? "Invalid row"));
        continue;
      }
      const d = parsed.data;
      const classId = classIdByRef.get(norm(d.classRef));
      const subjectId = subjectIdByRef.get(norm(d.subjectRef));
      const teacherId = teacherIdByRef.get(norm(d.teacherRef));
      if (!classId) {
        errors.push(rowError("Assignments", i + 2, `Class "${d.classRef}" not found.`));
        continue;
      }
      if (!subjectId) {
        errors.push(rowError("Assignments", i + 2, `Subject "${d.subjectRef}" not found.`));
        continue;
      }
      if (!teacherId) {
        errors.push(rowError("Assignments", i + 2, `Teacher "${d.teacherRef}" not found.`));
        continue;
      }
      if (assignTriples.has(`${teacherId}:${subjectId}:${classId}`)) {
        skipped.assignments += 1;
        continue;
      }
      await prisma.teacherAssignment.create({
        data: { schoolId, teacherId, subjectId, classId },
      });
      assignTriples.add(`${teacherId}:${subjectId}:${classId}`);
      created.assignments += 1;
    }

    return { created, skipped, errors };
  },
};
