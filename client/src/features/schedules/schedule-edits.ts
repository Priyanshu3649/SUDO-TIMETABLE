import type {
  ScheduleEntry,
  ScheduleEntryUpdate,
  TimeSlotOption,
} from "./schedule-types";

export const isScheduleDraggable = (
  schedule: Pick<ScheduleEntry, "isLocked">,
): boolean => !schedule.isLocked;

/**
 * Captures the current values of the fields touched by an update so an entry
 * can be reverted (undo) or re-applied (redo) through the API.
 */
export const snapshotScheduleUpdate = (
  schedule: ScheduleEntry,
  update: ScheduleEntryUpdate,
): ScheduleEntryUpdate => {
  const snapshot: ScheduleEntryUpdate = {};

  if (update.teacherId !== undefined) {
    snapshot.teacherId = schedule.teacherId;
  }

  if (update.classId !== undefined) {
    snapshot.classId = schedule.classId;
  }

  if (update.subjectId !== undefined) {
    snapshot.subjectId = schedule.subjectId;
  }

  if (update.roomId !== undefined) {
    snapshot.roomId = schedule.roomId;
  }

  if (update.timeSlotId !== undefined) {
    snapshot.timeSlotId = schedule.timeSlotId;
  }

  if (update.dayOfWeek !== undefined) {
    snapshot.dayOfWeek = schedule.dayOfWeek;
  }

  if (update.status !== undefined) {
    snapshot.status = schedule.status;
  }

  if (update.isLocked !== undefined) {
    snapshot.isLocked = schedule.isLocked;
  }

  if (update.notes !== undefined) {
    snapshot.notes = schedule.notes;
  }

  return snapshot;
};

/**
 * Applies a partial update to a cached schedule entry. Relationships that are
 * derived (room, timeSlot) are resolved from the supplied time slot list so the
 * calendar can re-render an optimistically moved session.
 */
export const applyScheduleUpdate = (
  schedule: ScheduleEntry,
  update: ScheduleEntryUpdate,
  timeSlots: TimeSlotOption[] = [],
): ScheduleEntry => {
  const next: ScheduleEntry = { ...schedule };

  if (update.teacherId !== undefined) {
    next.teacherId = update.teacherId;
  }

  if (update.classId !== undefined) {
    next.classId = update.classId;
  }

  if (update.subjectId !== undefined) {
    next.subjectId = update.subjectId;
  }

  if (update.dayOfWeek !== undefined) {
    next.dayOfWeek = update.dayOfWeek;
  }

  if (update.status !== undefined) {
    next.status = update.status;
  }

  if (update.isLocked !== undefined) {
    next.isLocked = update.isLocked;
  }

  if (update.notes !== undefined) {
    next.notes = update.notes;
  }

  if (update.roomId !== undefined) {
    next.roomId = update.roomId;
    next.room = update.roomId ? schedule.room : null;
  }

  if (update.timeSlotId !== undefined) {
    next.timeSlotId = update.timeSlotId;

    const timeSlot = timeSlots.find((slot) => slot.id === update.timeSlotId);

    if (timeSlot) {
      next.timeSlot = timeSlot;
    }
  }

  return next;
};
