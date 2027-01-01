# API Reference

> Status verified against code: 2026-12-29

The API is served from the Express app under `/api`. Responses use the shared envelope:

```json
{
  "data": {},
  "meta": {
    "requestId": "request-id",
    "timestamp": "2026-06-28T00:00:00.000Z"
  }
}
```

Errors use the shared failure shape with `error.code`, `error.message`, and optional `error.details`.

## Mounted Modules

The router in `server/src/routes/index.ts` mounts 35 module routers under `/api`:

`auth`, `users`, `teachers`, `classes`, `rooms`, `subjects`, `schedules`, `schedule-requests`, `schools`, `settings`, `timeslots`, `notifications`, `rbac`, `substitutions`, `ai`, `analytics`, `generator`, `audit`, `calendar`, `duties`, `extra-lectures`, `exams`, `health-index`, `syllabus`, `reports`, `bell-schedules`, `teacher-absences`, `subject-allocations`, `teacher-assignments`, `timetable-versions`, `departments`, `teacher-availability`, `teacher-leaves`, `academic-years`, `holidays`.

A separate router is served at `/health` (outside `/api`).

## Tenant Scope

All tenant-scoped endpoints read `X-School-Id`.

- `X-School-Id: personal`: personal timetable mode (`schoolId = null`).
- `X-School-Id: <uuid>`: school workspace.

The service layer filters by the active scope and checks membership for school-managed writes.

## Authentication

Schedule write endpoints require `Authorization: Bearer <accessToken>`.

Roles:

- `Teacher`: can submit schedule requests and manage own pending requests.
- `Admin`: can approve, reject, override conflicts, and publish schedules.
- `SuperAdmin`: same schedule workflow access as Admin.
- `PersonalTeacher`: personal timetable management without approval.
- `SchoolOwner` and `SchoolAdmin`: school-managed timetable administration.
- `PlatformAdmin`: platform visibility only; no school timetable edits.

Read endpoints are scoped by the active tenant context.

## School Endpoints

- `GET /api/schools`
- `POST /api/schools`
- `GET /api/schools/platform`
- `POST /api/schools/:schoolId/invitations`
- `POST /api/schools/invitations/accept`
- `POST /api/schools/:schoolId/deactivate`

## Schedule Endpoints

### `GET /api/schedules`

Returns published or archived schedule entries with teacher, class, subject, room, and time slot relations.

Query parameters:

- `teacherId`
- `classId`
- `roomId`
- `subjectId`
- `timeSlotId`
- `dayOfWeek`
- `status`
- `limit`
- `offset`

Example:

```http
GET /api/schedules?teacherId=uuid&status=Published&limit=500
```

### `GET /api/schedules/:id`

Returns one schedule entry by UUID.

### `POST /api/schedules`

Creates a published schedule entry immediately for Admin and SuperAdmin users only. Teachers must use schedule requests.

```json
{
  "teacherId": "uuid",
  "subjectId": "uuid",
  "classId": "uuid",
  "roomId": "uuid",
  "timeSlotId": "uuid",
  "dayOfWeek": "Monday",
  "notes": "Optional note",
  "status": "Published"
}
```

### `PUT /api/schedules/:id`

Updates an existing schedule entry. The body accepts any subset of the create fields.

Teachers cannot publish direct updates. Admin writes run conflict checks.

### `DELETE /api/schedules/:id`

Deletes a schedule entry immediately.

```json
{
  "success": true
}
```

## Supporting Read Endpoints

The timetable editor uses these read-only resource endpoints:

- `GET /api/teachers`
- `GET /api/classes`
- `GET /api/rooms`
- `GET /api/subjects`
- `GET /api/timeslots`

Each endpoint supports the existing list pagination contract with `limit` and `offset`.

## Schedule Request Endpoints

### `GET /api/schedule-requests`

Returns requests visible to the current user. Teachers receive their own requests. Admins receive all requests.

Query parameters:

- `requestStatus`
- `teacherId`
- `limit`
- `offset`

### `GET /api/schedule-requests/:id`

Returns request details.

### `POST /api/schedule-requests`

Creates a pending request.

```json
{
  "scheduleId": "uuid-or-null",
  "proposedTeacherId": "uuid",
  "proposedSubjectId": "uuid",
  "proposedClassId": "uuid",
  "proposedRoomId": "uuid",
  "proposedTimeSlotId": "uuid",
  "proposedDayOfWeek": "Monday",
  "proposedNotes": "Optional",
  "reason": "Move to a lab room"
}
```

### `PUT /api/schedule-requests/:id`

Updates a pending request. Teachers can update only their own pending requests.

### `POST /api/schedule-requests/:id/cancel`

Cancels a pending request by marking it rejected with a cancellation comment.

### `POST /api/schedule-requests/:id/approve`

Approves a request and updates the published schedule.

```json
{
  "comments": "Approved",
  "overrideConflicts": false
}
```

### `POST /api/schedule-requests/:id/reject`

Rejects a pending request.

## Conflict Endpoint

### `POST /api/schedule-requests/conflicts/check`

Returns structured conflicts before save or approval.

```json
{
  "scheduleId": "uuid-or-null",
  "teacherId": "uuid",
  "subjectId": "uuid",
  "classId": "uuid",
  "roomId": "uuid",
  "timeSlotId": "uuid",
  "dayOfWeek": "Monday"
}
```

Conflict types:

- `SchoolClosed`
- `BreakPeriod`
- `DuplicateEntry`
- `TeacherOverlap`
- `RoomOverlap`
- `ClassOverlap`

Conflict detection only considers `Published` schedules. When a create or update hits a conflict the API responds with HTTP `409` and code `SCHEDULE_CONFLICT`:

```json
{
  "error": {
    "code": "SCHEDULE_CONFLICT",
    "message": "The schedule has conflicts.",
    "details": {
      "conflicts": [
        {
          "type": "TeacherOverlap",
          "message": "… is already assigned at this time.",
          "scheduleId": "uuid",
          "entity": { "id": "uuid", "label": "…", "kind": "teacher" }
        }
      ]
    }
  }
}
```

## Notifications

- `GET /api/notifications`
- `PUT /api/notifications/:id/read`

Notifications are scoped to the authenticated user.

## Audit Logs

- `GET /api/audit`

Audit log reads require Admin or SuperAdmin.

## Generator

Both endpoints require authentication and are mounted at `/api/generator`:

- `POST /api/generator/solve`
- `POST /api/generator/repair`

Request body:

```json
{
  "schoolId": "uuid-or-null",
  "timeSlots": [{ "id": "uuid", "dayOfWeek": "Monday", "periodNumber": 1 }],
  "requirements": [
    { "classId": "uuid", "subjectId": "uuid", "teacherId": "uuid", "roomId": "uuid-or-null", "weeklyPeriods": 4 }
  ],
  "maxTimeSeconds": 15
}
```

The server translates this to snake_case and POSTs to `${SOLVER_SERVICE_URL ?? "http://127.0.0.1:8001"}/solve`. Generation results are not persisted — the caller decides what to do with the assignments. `POST /repair` is a thin wrapper that issues the same solve call and tags the response with `mode: "minimum-disruption-repair"`.

## AI Assistant

- `POST /api/ai/ask`

Body: `{ "prompt": "string", "context": {} }`. The service proxies to a self-hosted Ollama instance (`OLLAMA_BASE_URL`, default `http://127.0.0.1:11434`; `OLLAMA_MODEL`, default `qwen3:8b`) with a read-only system prompt and no tool-calling. If Ollama is unreachable it returns `{ "available": false, "reply": "…" }` without failing the request.

## Timetable Versions

- `GET /api/timetable-versions`
- `POST /api/timetable-versions`

The version lifecycle is not exposed as dedicated publish/archive HTTP routes on `schedules`. Schedule `status` (`Published` | `Archived`) is a field set through the create/update payload; the module-level state machine is described in `docs/scheduling.md`.

## Validation

All schedule writes are validated with Zod:

- IDs must be UUIDs.
- `dayOfWeek` must be one of the configured enum values.
- `status` must be `Published` or `Archived`.
- Unknown properties are rejected.
