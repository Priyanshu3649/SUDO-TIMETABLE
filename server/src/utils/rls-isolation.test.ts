import { describe, expect, it } from "vitest";

import {
  assertSameSchool,
  createWorkspaceWhere,
  requireScopedResource,
} from "./school-scope.js";

describe("Row-Level Security & 2-Account Tenant Isolation", () => {
  const schoolA = "11111111-1111-4111-8111-111111111111";
  const schoolB = "22222222-2222-4222-8222-222222222222";
  const userA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  const userB = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

  it("isolates School A and School B read queries", () => {
    expect(createWorkspaceWhere({ schoolId: schoolA, ownerId: userA })).toEqual({ schoolId: schoolA });
    expect(createWorkspaceWhere({ schoolId: schoolB, ownerId: userB })).toEqual({ schoolId: schoolB });
    expect(createWorkspaceWhere({ schoolId: null, ownerId: userA })).toEqual({ ownerId: userA });
  });

  it("blocks School A from reading, modifying, or deleting School B resources", async () => {
    const scopeA = { schoolId: schoolA, ownerId: null };
    const schoolBRecord = { id: "rec-b-1", schoolId: schoolB, ownerId: userB };

    await expect(requireScopedResource(async () => schoolBRecord, scopeA)).rejects.toThrow(
      "Resource was not found.",
    );

    expect(() => assertSameSchool(schoolB, scopeA)).toThrow(
      "Resource was not found.",
    );
  });

  it("allows School A to access its own resources", async () => {
    const scopeA = { schoolId: schoolA, ownerId: null };
    const schoolARecord = { id: "rec-a-1", schoolId: schoolA, ownerId: userA };

    await expect(requireScopedResource(async () => schoolARecord, scopeA)).resolves.toEqual(
      schoolARecord,
    );
  });
});
