import { describe, expect, it } from "vitest";

import {
  studentGroupCreateSchema,
  studentGroupMemberCreateSchema,
  studentGroupUpdateSchema,
} from "./student-groups.routes.js";

const classId = "11111111-1111-4111-8111-111111111111";
const studentId = "22222222-2222-4222-8222-222222222222";

describe("studentGroupCreateSchema", () => {
  it("defaults groupType to Elective and capacity to 40", () => {
    const parsed = studentGroupCreateSchema.parse({ name: "Music Elective" });

    expect(parsed).toEqual({ capacity: 40, groupType: "Elective", name: "Music Elective" });
  });

  it("accepts an optional classId", () => {
    const parsed = studentGroupCreateSchema.parse({ classId, name: "Houses" });

    expect(parsed.classId).toBe(classId);
  });

  it("rejects an empty name", () => {
    expect(() => studentGroupCreateSchema.parse({ name: "  " })).toThrow();
  });
});

describe("studentGroupUpdateSchema", () => {
  it("allows partial updates", () => {
    expect(studentGroupUpdateSchema.parse({ groupType: "Sport" })).toEqual({ groupType: "Sport" });
  });
});

describe("studentGroupMemberCreateSchema", () => {
  it("requires a uuid studentId", () => {
    expect(studentGroupMemberCreateSchema.parse({ studentId })).toEqual({ studentId });
    expect(() => studentGroupMemberCreateSchema.parse({ studentId: "nope" })).toThrow();
    expect(() => studentGroupMemberCreateSchema.parse({})).toThrow();
  });
});
