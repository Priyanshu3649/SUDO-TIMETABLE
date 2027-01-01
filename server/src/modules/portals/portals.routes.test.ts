import { describe, expect, it } from "vitest";

import { portalScheduleQuerySchema } from "./portals.routes.js";

const studentId = "11111111-1111-4111-8111-111111111111";

describe("portalScheduleQuerySchema", () => {
  it("allows an empty query for student accounts", () => {
    expect(portalScheduleQuerySchema.parse({})).toEqual({});
  });

  it("accepts a uuid studentId for parent accounts", () => {
    expect(portalScheduleQuerySchema.parse({ studentId })).toEqual({ studentId });
  });

  it("rejects a non-uuid studentId", () => {
    expect(() => portalScheduleQuerySchema.parse({ studentId: "not-a-uuid" })).toThrow();
  });
});
