# Platform

> Status verified against code: 2026-12-29

Platform administration is separate from school timetable administration.

## PlatformAdmin

Platform admins (`PlatformAdmin` / `SuperAdmin`) can:

- View all tenants via `GET /api/schools/platform` (read-only list).
- Deactivate a school via `POST /api/schools/:schoolId/deactivate`.

The Platform page (`client/src/pages/Platform.tsx`) is a read-only tenant list with stat cards: total schools, active schools, and a "Reported issues" card hardcoded to `0` (placeholder — there is no issue-tracking module).

Not implemented: activating/reactivating, editing tenants, subscriptions/billing, and per-tenant module activation.

Platform admins cannot edit school timetables. School timetable writes remain scoped to the active `schoolId` and school membership roles.

## School Owner

School owners can:

- Manage their school workspace.
- Invite teachers and school admins.
- Review approvals.
- Override conflicts.

## School Admin

School admins can:

- Manage timetable resources.
- Review approvals.
- Override conflicts.

## Organic Adoption

The product defaults to personal timetable mode. A teacher can start alone, then create a school and invite colleagues when collaboration is needed.
