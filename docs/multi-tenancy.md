# Multi-Tenancy

> Status verified against code: 2026-12-29

School is the tenant boundary. All school-managed resources carry a nullable `schoolId`.

- `schoolId = null`: personal timetable mode.
- `schoolId = uuid`: school workspace mode.

The client sends the active context with `X-School-Id`. The server resolves it in `getSchoolScopeFromRequest()` (`server/src/utils/school-scope.ts`); a missing/blank header resolves to the personal scope (`schoolId = null`, scoped by `ownerId`).

## Scoped Resources

These models are tenant-scoped:

- `Teacher`
- `Room`
- `Subject`
- `Class`
- `Schedule`
- `ScheduleRequest`
- `Notification`
- `AuditLog`
- `SchoolSettings`

Service-layer queries filter by the active scope. A resource from another school returns `TENANT_RESOURCE_NOT_FOUND`.

## Memberships

`SchoolMembership` links users to schools with:

- `SchoolOwner`
- `SchoolAdmin`
- `Teacher`

Owners and admins can invite users (`POST /api/schools/:schoolId/invitations`); accepting an invitation creates the membership. Membership and school-role checks are enforced in `requireSchoolMembership()`, which returns `403 SCHOOL_FORBIDDEN` for outsiders or disallowed roles. Platform admins can view schools but cannot edit school timetables.

One school maps to exactly one tenant; there is currently no multi-campus / campus hierarchy.

## Personal Mode

Personal timetable mode is the default. It does not require a school, approval workflow, or admin permissions. Teachers can manage their own personal schedules directly.

```mermaid
sequenceDiagram
  participant Teacher
  participant Client
  participant API
  participant DB

  Teacher->>Client: Select Personal
  Client->>API: X-School-Id: personal
  API->>DB: Query school_id IS NULL
  DB-->>API: Personal timetable data
  API-->>Client: Personal schedules
```
