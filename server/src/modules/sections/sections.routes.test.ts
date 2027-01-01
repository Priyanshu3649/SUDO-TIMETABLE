import { describe, expect, it } from "vitest";

import {
  sectionCreateSchema,
  sectionListQuerySchema,
  sectionUpdateSchema,
} from "./sections.routes.js";

const classId = "11111111-1111-4111-8111-111111111111";

describe("sectionCreateSchema", () => {
  it("applies defaults for capacity and accepts a valid section", () => {
    const parsed = sectionCreateSchema.parse({ classId, name: "A" });

    expect(parsed).toEqual({ classId, capacity: 40, name: "A" });
  });

  it("rejects a missing classId", () => {
    expect(() => sectionCreateSchema.parse({ name: "A" })).toThrow();
  });

  it("rejects a non-uuid classId", () => {
    expect(() => sectionCreateSchema.parse({ classId: "not-a-uuid", name: "A" })).toThrow();
  });

  it("rejects a capacity outside the allowed range", () => {
    expect(() => sectionCreateSchema.parse({ classId, capacity: 0, name: "A" })).toThrow();
    expect(() => sectionCreateSchema.parse({ classId, capacity: 5000, name: "A" })).toThrow();
  });
});

describe("sectionUpdateSchema", () => {
  it("allows partial updates without a classId", () => {
    expect(sectionUpdateSchema.parse({ name: "B" })).toEqual({ name: "B" });
  });

  it("still validates provided fields", () => {
    expect(() => sectionUpdateSchema.parse({ classId: "not-a-uuid" })).toThrow();
  });
});

describe("sectionListQuerySchema", () => {
  it("accepts an optional classId filter", () => {
    expect(sectionListQuerySchema.parse({ classId })).toEqual({ classId });
    expect(sectionListQuerySchema.parse({})).toEqual({});
  });
});
