import { describe, expect, it } from "vitest";

import { hasModulePermission } from "./permissions";

describe("hasModulePermission", () => {
  it("denies when the override explicitly sets the action to false, even for admins", () => {
    expect(hasModulePermission("SchoolAdmin", "departments", "edit", { departments: { edit: false } })).toBe(false);
  });

  it("allows when the override explicitly sets the action to true", () => {
    expect(hasModulePermission("Teacher", "departments", "edit", { departments: { edit: true } })).toBe(true);
  });

  it("inherits the admin default when no decision is present", () => {
    expect(hasModulePermission("SchoolAdmin", "departments", "edit", {})).toBe(true);
  });

  it("inherits a read-only default for teachers on write actions", () => {
    expect(hasModulePermission("Teacher", "departments", "edit", {})).toBe(false);
  });

  it("allows view actions by default for any authenticated role", () => {
    expect(hasModulePermission("Teacher", "departments", "view", {})).toBe(true);
  });
});
