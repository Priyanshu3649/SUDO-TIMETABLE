import { describe, expect, it } from "vitest";

import {
  electiveBasketCreateSchema,
  electiveBasketUpdateSchema,
} from "./elective-baskets.routes.js";

const subjectA = "11111111-1111-4111-8111-111111111111";
const subjectB = "22222222-2222-4222-8222-222222222222";

describe("electiveBasketCreateSchema", () => {
  it("accepts a valid basket and applies choice defaults", () => {
    const parsed = electiveBasketCreateSchema.parse({
      name: "Third Language",
      subjectIds: [subjectA, subjectB],
    });

    expect(parsed).toMatchObject({ maxChoices: 1, minChoices: 1, name: "Third Language" });
    expect(parsed.subjectIds).toEqual([subjectA, subjectB]);
  });

  it("requires at least one subject", () => {
    expect(() => electiveBasketCreateSchema.parse({ name: "Empty", subjectIds: [] })).toThrow();
  });

  it("rejects when maxChoices is lower than minChoices", () => {
    expect(() =>
      electiveBasketCreateSchema.parse({
        maxChoices: 1,
        minChoices: 2,
        name: "Bad",
        subjectIds: [subjectA],
      }),
    ).toThrow();
  });
});

describe("electiveBasketUpdateSchema", () => {
  it("allows a partial update touching only one choice bound", () => {
    expect(electiveBasketUpdateSchema.parse({ maxChoices: 3 })).toEqual({ maxChoices: 3 });
  });

  it("enforces the ordering when both bounds are provided", () => {
    expect(() => electiveBasketUpdateSchema.parse({ maxChoices: 1, minChoices: 2 })).toThrow();
    expect(electiveBasketUpdateSchema.parse({ maxChoices: 2, minChoices: 2 })).toEqual({
      maxChoices: 2,
      minChoices: 2,
    });
  });
});
