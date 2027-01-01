import type { ScheduleEntryUpdate } from "./schedule-types";

export type ScheduleEntryChange = {
  scheduleId: string;
  before: ScheduleEntryUpdate;
  after: ScheduleEntryUpdate;
};

export type ScheduleHistory = {
  future: ScheduleEntryChange[];
  past: ScheduleEntryChange[];
};

export const emptyScheduleHistory: ScheduleHistory = { future: [], past: [] };

export const recordScheduleChange = (
  history: ScheduleHistory,
  change: ScheduleEntryChange,
): ScheduleHistory => ({
  future: [],
  past: [...history.past, change],
});

export const undo = (
  history: ScheduleHistory,
): { change: ScheduleEntryChange | null; history: ScheduleHistory } => {
  const change = history.past.at(-1) ?? null;

  if (!change) {
    return { change: null, history };
  }

  return {
    change,
    history: {
      future: [change, ...history.future],
      past: history.past.slice(0, -1),
    },
  };
};

export const redo = (
  history: ScheduleHistory,
): { change: ScheduleEntryChange | null; history: ScheduleHistory } => {
  const change = history.future[0] ?? null;

  if (!change) {
    return { change: null, history };
  }

  return {
    change,
    history: {
      future: history.future.slice(1),
      past: [...history.past, change],
    },
  };
};
