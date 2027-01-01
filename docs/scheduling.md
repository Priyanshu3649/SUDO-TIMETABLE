# Scheduling

> Status verified against code: 2026-12-29

The scheduling module separates published timetables from teacher-submitted change requests. Automatic timetable generation (via the OR-Tools solver) and analytics summaries are now implemented. Approval gating is driven by `SchoolSettings.requireApprovalForTeacherEdits`: when set (default `true`) teachers must submit change requests instead of writing schedules directly.

## Schedule Model

`Schedule` is the published timetable table. Each row links:

- Teacher
- Subject
- Class
- Room
- Time slot
- Day of week
- Optional notes
- Status

The backend includes related records in schedule responses so the frontend can render calendar events without making per-event lookups.

## Permissions

`GET /api/schedules` and `GET /api/schedules/:id` are read endpoints scoped by tenant context. `POST`, `PUT`, and `DELETE` require authentication.

In a school workspace, when `requireApprovalForTeacherEdits` is `true` teachers cannot write directly and receive HTTP `403` `SCHEDULE_REQUIRES_APPROVAL`; they create `ScheduleRequest` records for their own schedules, edit pending requests, or cancel pending requests instead. Teachers can only edit entries whose teacher profile belongs to them. Admins and SuperAdmins review all requests and can approve, reject, or override conflicts. `PersonalTeacher` personal-mode writes are not approval-gated.

## Frontend Architecture

Schedule-specific frontend code lives in `client/src/features/schedules`.

- `schedule-api.ts`: request functions for schedules and supporting resources.
- `schedule-hooks.ts`: TanStack Query hooks for schedules, requests, notifications, conflicts, and audit reads.
- `ScheduleDialog.tsx`: reusable create/edit/details dialog with React Hook Form and Zod validation.
- `DeleteScheduleDialog.tsx`: delete confirmation dialog.
- `schedule-utils.ts`: date, day, time slot, and FullCalendar event mapping helpers.
- `schedule-types.ts`: typed API shapes used by the page and hooks.

`client/src/pages/Schedule.tsx` owns the page-level state for view mode, filters, selected schedule, and responsive rendering.

## Calendar Rendering

FullCalendar is used as the scheduling engine for desktop week view. Drag and resize are disabled in Phase 4A.

The app overrides FullCalendar’s default styles in `client/src/styles/globals.css` so the calendar follows the same surface, border, text, and accent tokens as the rest of the UI.

Desktop behavior:

- Week view from Monday to Friday.
- Click an empty time cell to create a schedule entry.
- Click an event to edit or view details.

Mobile behavior:

- Day-card layout instead of a compressed calendar grid.
- Swipe or arrow controls move between weekdays.
- Large touch targets open the same edit/details dialog.

## Filters And Views

The page supports three schedule views:

- Teacher schedule
- Class schedule
- Room schedule

Quick filters are available for teacher, class, room, and subject. The selected view determines the primary query filter, and the subject filter can be combined with any view.

## Conflict Detection

Server-side conflict checks live in `server/src/modules/schedules/conflicts.service.ts` and run before direct writes (`createSchedule`/`updateSchedule`) and before schedule requests are approved. They can also be invoked directly via `POST /api/schedule-requests/conflicts/check`.

The service loads `SchoolSettings` and `TimeSlot` for the scope and the existing `Schedule` rows matching the target day, time slot, and tenant. **Only `Published` schedules are considered** for overlap detection.

Detected conflict types (`ScheduleConflictType`):

- `TeacherOverlap` — the teacher is already assigned at this time.
- `RoomOverlap` — the room is already occupied at this time.
- `ClassOverlap` — the class already has a schedule at this time.
- `DuplicateEntry` — the exact same teacher/class/subject/room entry already exists.
- `SchoolClosed` — the day is not in `SchoolSettings.workingDays`.
- `BreakPeriod` — the target `TimeSlot.isBreak` is `true`.

Each conflict carries `{ type, message, scheduleId?, entity? }` where `entity` is `{ id, label, kind }` and `kind` is one of `teacher | room | class | timeSlot | school`. On a direct write, any conflict causes the request to fail with HTTP `409` and code `SCHEDULE_CONFLICT` (`error.details.conflicts`). Teachers cannot override conflicts; admin override (via request approval with `overrideConflicts`) is explicit.

## Timetable Versioning

`server/src/modules/timetable-versions` implements a version state machine:

`Draft → Generated → UnderReview → Approved → Published → Archived`

Actions are `submit`, `approve`, `publish`, `archive`, and `revert` (revert returns `UnderReview`/`Approved` back to `Draft`). Publishing auto-archives any prior `Published` version for the same class. There is no dedicated UI for this, the `Generated` state is currently unreachable through the API, there is no version-compare feature, and transitions are not role-gated.

## Generation (Solver)

Generation is exposed through `POST /api/generator/solve` (and the `POST /api/generator/repair` wrapper). The server (`generator.service.ts`) POSTs `{ school_id, time_slots[], requirements[], max_time_seconds }` (snake_case) to `${SOLVER_SERVICE_URL ?? "http://127.0.0.1:8001"}/solve`. There is no solver authentication and results are **not persisted** — the caller receives the raw assignments. `/repair` is a thin wrapper that issues the same solve call and tags the response with `mode: "minimum-disruption-repair"`.

`server/solver/main.py` runs an OR-Tools CP-SAT model:

- Hard constraints: no teacher/class/room clash per slot, exact weekly period counts, and only the provided (non-closed/non-break) slots are used.
- Soft constraint: minimize more-than-one lecture of the same subject per class per day.
- Capacity pre-checks and unsatisfiable problems return `status: "INFEASIBLE"` with `diagnostics[]`; hard constraints are never silently relaxed.

## Future Generation Integration

A natural next step is to persist solver output as `TimetableVersion` candidates (state `Generated`) instead of returning assignments only, run the same conflict service against them, and publish selected entries through an audited action.
