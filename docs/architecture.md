# Architecture

> Status verified against code: 2026-12-29

The repository is a pnpm workspace with four packages:

- `client`: React application served by Vite in development and Nginx in production.
- `server`: Express API managed by PM2 in production.
- `shared`: Type-safe constants, roles, route names, and API response contracts.
- `solver`: Python FastAPI microservice wrapping the OR-Tools CP-SAT timetable solver.

## Boundaries

The application now supports personal timetable mode and school workspaces. School is the tenant boundary; service modules receive the active school scope through `X-School-Id`.

The Express API mounts 35 module routers under `/api` (see `server/src/routes/index.ts`). Highlights:

- `auth`: email/password, Google OAuth, JWT, refresh tokens (Argon2 password hashing).
- `users`, `schools`, `settings`, `rbac`: identity, tenant administration, configuration, overrides.
- `schedules`, `schedule-requests`, `timetable-versions`: timetable surface, change requests, version lifecycle.
- `teachers`, `classes`, `rooms`, `subjects`, `timeslots`, `subject-allocations`, `teacher-assignments`, `departments`, `academic-years`: master data and allocation.
- `generator`, `ai`, `analytics`, `reports`, `health-index`, `syllabus`: generation, assistant, and operational reporting.
- `notifications`, `substitutions`, `duties`, `exams`, `calendar`, `holidays`, `extra-lectures`, `teacher-absences`, `teacher-leaves`, `teacher-availability`, `bell-schedules`, `audit`: operations, scheduling overlays, and audit history.

## Runtime

Nginx serves `client/dist` and proxies API plus Socket.IO traffic to the Express process on port `4000`. PM2 keeps the API process online with a single forked instance for small VPS memory limits.

The `solver` FastAPI service runs separately (default `http://127.0.0.1:8001`) and is called server-side by the generator module; it uses OR-Tools CP-SAT and returns assignments plus diagnostics.

## Client Runtime

The React app includes:

- `SchoolProvider` for active school context.
- `RealtimeProvider` for Socket.IO cache invalidation.
- PWA service worker registration.
- Browser reminder helpers for class notifications while the app is open.
