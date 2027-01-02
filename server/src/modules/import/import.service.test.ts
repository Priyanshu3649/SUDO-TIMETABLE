import { describe, expect, it, vi, beforeEach } from "vitest";

const mockState = {
  subjects: [] as Array<{ id: string; schoolId: string; name: string; shortCode: string; category: string; maxConcurrentClasses: number }>,
  classes: [] as Array<{ id: string; schoolId: string; name: string; section: string; academicYear: string }>,
  teachers: [] as Array<{ id: string; schoolId: string; fullName: string; email: string; phone: string | null; employeeCode: string; alphaCode: string; numericCode: string }>,
  allocations: [] as Array<{ id: string; schoolId: string; classId: string; subjectId: string }>,
  assignments: [] as Array<{ id: string; schoolId: string; classId: string; subjectId: string; teacherId: string }>,
};

vi.mock("../../config/prisma.js", () => ({
  getPrisma: async () => {
    const prismaObj: Record<string, unknown> = {
      subject: {
        findMany: async () => mockState.subjects,
        create: async ({ data }: { data: Record<string, unknown> }) => {
          const rec = { id: `sub-${mockState.subjects.length + 1}`, ...(data as object) } as typeof mockState.subjects[number];
          mockState.subjects.push(rec);
          return rec;
        },
      },
      class: {
        findMany: async () => mockState.classes,
        create: async ({ data }: { data: Record<string, unknown> }) => {
          const rec = { id: `cls-${mockState.classes.length + 1}`, ...(data as object) } as typeof mockState.classes[number];
          mockState.classes.push(rec);
          return rec;
        },
      },
      teacher: {
        findMany: async () => mockState.teachers,
        findFirst: async ({ where }: { where: Record<string, unknown> }) =>
          mockState.teachers.find(
            (t) =>
              (where.employeeCode && t.employeeCode === where.employeeCode) ||
              (where.email && t.email === where.email),
          ) ?? null,
        create: async ({ data }: { data: Record<string, unknown> }) => {
          const rec = { id: `tch-${mockState.teachers.length + 1}`, ...(data as object) } as typeof mockState.teachers[number];
          mockState.teachers.push(rec);
          return rec;
        },
      },
      user: {
        findUnique: async ({ where }: { where: { email: string } }) =>
          mockState.teachers.find((t) => t.email === where.email) ?? null,
        create: async () => ({ id: "usr-1" }),
      },
      schoolMembership: {
        create: async () => ({ id: "mem-1" }),
        upsert: async () => ({ id: "mem-1" }),
      },
      subjectAllocation: {
        findMany: async () => mockState.allocations,
        create: async ({ data }: { data: Record<string, unknown> }) => {
          const rec = { id: `alloc-${mockState.allocations.length + 1}`, ...(data as object) } as typeof mockState.allocations[number];
          mockState.allocations.push(rec);
          return rec;
        },
      },
      teacherAssignment: {
        findMany: async () => mockState.assignments,
        create: async ({ data }: { data: Record<string, unknown> }) => {
          const rec = { id: `asgn-${mockState.assignments.length + 1}`, ...(data as object) } as typeof mockState.assignments[number];
          mockState.assignments.push(rec);
          return rec;
        },
      },
    };
    prismaObj.$transaction = async (fn: (tx: unknown) => Promise<unknown>) => fn(prismaObj);
    return prismaObj;
  },
}));

import { importService } from "./import.service.js";

describe("importService.bulk duplicate prevention", () => {
  beforeEach(() => {
    mockState.subjects = [];
    mockState.classes = [];
    mockState.teachers = [];
    mockState.allocations = [];
    mockState.assignments = [];
  });

  it("imports valid rows and skips duplicate teachers (same phone/email/name/code), classes, and subjects", async () => {
    const result = await importService.bulk(
      {
        subjects: [
          { name: "Accountancy", shortCode: "ACC", category: "Academic" },
          { name: "Accountancy", shortCode: "ACC", category: "Academic" },
        ],
        classes: [
          { name: "Class 11", section: "A", academicYear: "2026-2027" },
          { name: "Class 11", section: "A", academicYear: "2026-2027" },
        ],
        teachers: [
          { fullName: "Riya Sharma", employeeCode: "EMP01", email: "riya@school.edu", phone: "9876543210", department: "Commerce" },
          { fullName: "Riya Sharma", employeeCode: "EMP01", email: "riya@school.edu", phone: "9876543210", department: "Commerce" },
          { fullName: "Riya Duplicate Phone", employeeCode: "EMP02", email: "riya2@school.edu", phone: "9876543210", department: "Commerce" },
        ],
        allocations: [
          { classRef: "Class 11 A", subjectRef: "ACC", weeklyTargetPeriods: 5 },
          { classRef: "Class 11 A", subjectRef: "ACC", weeklyTargetPeriods: 5 },
        ],
        assignments: [
          { classRef: "Class 11 A", subjectRef: "ACC", teacherRef: "Riya Sharma" },
          { classRef: "Class 11 A", subjectRef: "ACC", teacherRef: "Riya Sharma" },
        ],
      },
      { schoolId: "00000000-0000-0000-0000-000000000001" },
    );

    expect(result.created).toEqual({
      subjects: 1,
      classes: 1,
      teachers: 1,
      allocations: 1,
      assignments: 1,
    });
    expect(result.skipped).toEqual({
      subjects: 1,
      classes: 1,
      teachers: 2,
      allocations: 1,
      assignments: 1,
    });
  });
});
