import { describe, expect, it } from "vitest";

import {
  emptyScheduleHistory,
  recordScheduleChange,
  redo,
  undo,
  type ScheduleEntryChange,
} from "./schedule-history";

const makeChange = (
  overrides: Partial<ScheduleEntryChange> = {},
): ScheduleEntryChange => ({
  after: { dayOfWeek: "Tuesday" },
  before: { dayOfWeek: "Monday" },
  scheduleId: "11111111-1111-4111-8111-111111111111",
  ...overrides,
});

describe("schedule history stack", () => {
  it("records a change and clears the redo stack", () => {
    const history = recordScheduleChange(emptyScheduleHistory, makeChange());

    expect(history.past).toHaveLength(1);
    expect(history.future).toHaveLength(0);
  });

  it("returns nothing to undo or redo when empty", () => {
    expect(undo(emptyScheduleHistory).change).toBeNull();
    expect(redo(emptyScheduleHistory).change).toBeNull();
  });

  it("undoes and then redoes a change", () => {
    const history = recordScheduleChange(emptyScheduleHistory, makeChange());
    const undone = undo(history);

    expect(undone.change?.before).toEqual({ dayOfWeek: "Monday" });
    expect(undone.history.past).toHaveLength(0);
    expect(undone.history.future).toHaveLength(1);

    const redone = redo(undone.history);

    expect(redone.change?.after).toEqual({ dayOfWeek: "Tuesday" });
    expect(redone.history.past).toHaveLength(1);
    expect(redone.history.future).toHaveLength(0);
  });

  it("drops the redo stack when a new change is recorded", () => {
    const history = recordScheduleChange(emptyScheduleHistory, makeChange());
    const branched = recordScheduleChange(
      undo(history).history,
      makeChange({ after: { dayOfWeek: "Friday" } }),
    );

    expect(branched.past).toHaveLength(1);
    expect(branched.future).toHaveLength(0);
  });
});
