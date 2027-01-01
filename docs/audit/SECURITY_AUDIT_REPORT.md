# Security & Data Integrity Audit Report

> Re-verified against code: 2026-12-29

**Audit Date:** 2026-12-29
**Scope:** Static source inspection of `server/src/`, `client/src/`, `client/public/sw.js`, and `server/prisma/schema.prisma`. (All secrets redacted.)

> **Re-verification note (2026-12-29):** Statuses re-checked by static inspection. `SEC-001` is still **OPEN**; note that `departments` and `academic-years` `PUT`/`DELETE` are `requireAdmin` (not `requireAuth` only) but remain **not school-scoped**, so cross-tenant write by an admin of another school is still possible. `SEC-002` (`teacher-leaves DELETE /:id`), `SEC-006` (email stub), and `SEC-004` (service-worker cache) remain **OPEN**.

| ID | Severity | Category | Affected File(s) | Issue & Impact | Remediation |
|---|---|---|---|---|---|
| `SEC-001` | **CRITICAL** | Cross-Tenant IDOR | `server/src/modules/departments/departments.routes.ts` (`PUT /:id`, `DELETE /:id`), `holidays/holidays.routes.ts`, `academic-years/academic-years.routes.ts`, `teacher-leaves/teacher-leaves.routes.ts`, `teacher-availability/teacher-availability.routes.ts` | `update`/`delete` queries filter only by `id`, without `schoolId` or `requireSchoolMembership`. An authenticated admin (or any user on `teacher-leaves` `DELETE /:id`!) from School A can modify or delete School B's records. | Always validate `requireSchoolMembership` and include `schoolId: scope.schoolId` in `where` (or use `findFirstOrThrow` with `schoolId`). |
| `SEC-002` | **HIGH** | Broken Access Control | `server/src/modules/teacher-leaves/teacher-leaves.routes.ts:60` | `DELETE /:id` uses `requireAuth` only (not `requireAdmin` or ownership check). Any teacher can delete any leave record. | Enforce owner or `requireAdmin` + `schoolId` check. |
| `SEC-003` | **HIGH** | Unenforced RBAC | `server/src/modules/rbac/rbac.routes.ts`, `server/src/middleware/auth.middleware.ts` | `RbacOverride` permissions are stored in MySQL but never read or enforced by any backend authorization middleware. | Implement permission-checking middleware reading role defaults + `RbacOverride` (`Allow`/`Deny`/`Inherit`). |
| `SEC-004` | **HIGH** | Sensitive Data Cache Risk | `client/public/sw.js:12-21` | Service worker caches every `GET` response (including authenticated `/api/*` JSON responses) in Cache Storage, risking cross-user data leakage on shared devices. | Exclude `/api/` and authenticated requests from runtime cache, or clear cache on logout. |
| `SEC-005` | **MEDIUM** | Socket.IO Tenant Auth | `server/src/config/socket.ts:49-52` | Joins `school:<schoolId>` based on client-supplied `socket.handshake.auth.schoolId` without verifying `SchoolMembership` in MySQL. | Query `prisma.schoolMembership` before calling `socket.join(...)`. |
| `SEC-006` | **MEDIUM** | False Delivery Status | `server/src/modules/notifications/delivery.service.ts:95-104` | `sendEmailNotification` returns `status: "sent"` with a fabricated `providerMessageId` without sending any email. | Integrate real SMTP (`nodemailer`) or return `status: "skipped"` until configured. |
| `SEC-007` | **MEDIUM** | Single-Process State | `server/src/modules/auth/google-auth-code.service.ts:11` | `authCodes` is stored in an in-memory `Map`, breaking OAuth redirect exchange across restarts or multiple instances. | Store short-lived codes in Redis or MySQL. |
| `SEC-008` | **MEDIUM** | Missing Rate Limits | `server/src/app.ts`, `server/src/modules/auth/auth.rate-limit.ts` | Rate limiting applies only to auth endpoints; `/api/ai/ask`, `/api/generator/solve`, and write APIs have no rate limiting. | Add global/tiered `express-rate-limit` middleware. |
| `SEC-009` | **LOW** | Nullable Unique Upsert Bug | `server/src/modules/teacher-availability/teacher-availability.routes.ts:35` | `timeSlotId: input.timeSlotId ?? ""` passes an empty string to a nullable `@db.Char(36)` unique key lookup. | Handle null `timeSlotId` via `findFirst` + `create`/`update`. |
| `SEC-010` | **LOW** | Missing Backup/RTO | Repository root / ops | No automated daily MySQL backup or restore verification scripts exist. | Add scheduled `mysqldump` + checksum verification job. |
| `SEC-011` | **HIGH** | Missing Role Restriction | `server/src/modules/bell-schedules/bell-schedules.routes.ts`, `subject-allocations/subject-allocations.routes.ts`, `teacher-assignments/teacher-assignments.routes.ts`, `teacher-availability/teacher-availability.routes.ts` | Create/update/delete write endpoints are guarded by `requireAuth` only (no `requireAdmin`), so any authenticated teacher can mutate master-data/config records. | Apply `requireAdmin` (or a dedicated permission check) to all write routes. |
| `SEC-012` | **HIGH** | Unauthenticated Solver | `solver/main.py` (FastAPI) / `server/src/modules/generator/generator.service.ts` | The OR-Tools solver HTTP endpoint (`POST /solve`) has **no API-key/token authentication**; `generator.service.ts` calls it with only `Content-Type`. Anyone able to reach the solver port can invoke it. | Require a shared API key header on the solver, validated by `generator.service.ts`. |
| `SEC-013` | **LOW** | Audit Log Filtering | `server/src/modules/audit/audit.service.ts` (`listAuditLogs`) | Audit listing supports only `entity`/`entityId` filters — no filter by **action**, **date range**, or **actor**. Limits forensic use. | Add `action`, `from`/`to`, and `actorId` query filters. |

## Backup & Recovery

**Finding addressed:** `SEC-010` (Missing Backup/RTO).

An automated daily MySQL 8 backup and a tested restore procedure have been
implemented under `scripts/`:

- `scripts/backup-mysql.sh` — runs
  `mysqldump --single-transaction --routines --triggers --events` against the
  database named in `DATABASE_URL` (or `DB_*` env vars), gzip-compresses the
  output to a timestamped `<BACKUP_DIR>/<db>-YYYYmmdd-HHMMSS.sql.gz`, verifies
  the archive is non-empty and passes `gzip -t`, then prunes `.sql.gz` files
  older than `RETENTION_DAYS` (default **14**). Exits non-zero on any failure.
- `scripts/restore-mysql.sh` — restores a `.sql.gz` dump via
  `gzip -dc | mysql`, requires an explicit `--yes` flag, prints the target
  database before acting, and reports next steps.

**Security properties:** credentials are never hardcoded or committed; they are
read from `DATABASE_URL`/`DB_*` and passed to the client through a temporary
`--defaults-extra-file` (mode `600`, removed on exit), so they never appear on
the process command line. `mysqldump` uses `--single-transaction` for a
consistent, lock-free InnoDB snapshot.

**Scheduling & verification:** daily execution via cron (`0 2 * * *`) or a
systemd timer is documented in `scripts/README.md`, together with the restore
drill that validates a backup by restoring it into a throwaway scratch
database.
