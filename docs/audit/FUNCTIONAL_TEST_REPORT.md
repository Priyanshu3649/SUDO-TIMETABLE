# Functional Test Report

> Re-verified against code: 2026-12-30

**Audit Date:** 2026-12-29
**Environment:** macOS, Node.js v26.8.2, npm 11.19.1, MySQL 8 (`127.0.0.1:3306/school_scheduler`).

> **Re-verification note (2026-12-30):** Static re-inspection confirmed the following prior findings/blockers are now **resolved or stale** — see `IMPLEMENTATION_AUDIT_REPORT.md` §5:
> - `T-BLK-03` (Ollama) — **RESOLVED**: Ollama `qwen3:8b` confirmed live end-to-end (`/api/ai/ask` → `source: "ollama"`).
> - **Email delivery** — no longer a stub; real `nodemailer` SMTP transport.
> - **Manual editor** — `InteractiveTimetable.tsx` provides click-edit/swap/cancel + slot locking (not a read-only FullCalendar grid).
> - **Timetable versioning** — UI now exists (`TimetableVersions.tsx`, `PendingApprovals.tsx`).
> - `T-BLK-01` (solver) and `T-BLK-02` (WhatsApp credentials) remain environment-dependent / not re-run in this pass.
> - `T-SEC-01` (cross-tenant IDOR) **remains OPEN**.


> **Re-verification note (2026-12-29):** This pass was a **static code inspection only** — the Vitest/build commands below were **not re-executed** during re-verification. The pass/fail results recorded here are the original run results; any status below that depends on runtime services (solver, WhatsApp, Ollama) remains historical/inspection-based, not newly confirmed at runtime.

## Executed Tests

| Test ID | Req ID | Scenario | Exact Command | Expected | Actual | Result |
|---|---|---|---|---|---|---|
| `T-SRV-01` | `TENANT-004`, `NFR-002` | Server client-origins tests | `npm --prefix server run test` | Pass | 5/5 passed | **PASS** |
| `T-SRV-02` | `AUTH-001`, `AUTH-003` | Auth service tests (Argon2/JWT/refresh) | `npm --prefix server run test` | Pass | 8/8 passed | **PASS** |
| `T-SRV-03` | `AUTH-002` | Google OAuth service & redirect tests | `npm --prefix server run test` | Pass | 2/2 passed | **PASS** |
| `T-SRV-04` | `TENANT-001` | Schools & school-scope tests | `npm --prefix server run test` | Pass | 8/8 passed | **PASS** |
| `T-SRV-05` | `BELL-002` | Timeslots service tests | `npm --prefix server run test` | Pass | 6/6 passed | **PASS** |
| `T-SRV-06` | `TT-001`, `CONST-003` | Schedules service tests | `npm --prefix server run test` | Pass | 10/10 passed | **PASS** |
| `T-SRV-07` | `PORTAL-001` | Schedule requests & auth middleware tests | `npm --prefix server run test` | Pass | 6/6 passed | **PASS** |
| `T-CLI-01` | `NFR-004` | Full client Vitest suite (14 files) | `npm --prefix client run test` | Pass | 33/33 passed | **PASS** |
| `T-BLD-01` | `NFR-004` | Server/Client `tsc` + `tsup` + `vite build` | `npm --prefix server run typecheck && npm --prefix client run typecheck && ...` | 0 errors | Passed (prior turn) | **PASS** |
| `T-DB-01` | `TEACH-002` | Prisma schema push to MySQL 8 | `prisma db push --accept-data-loss` | Synced | Synced (37 models) | **PASS** |

## Blocked / Not Run Tests

| Test ID | Req ID | Scenario | Blocker | Result |
|---|---|---|---|---|
| `T-BLK-01` | `SOLVER-001` | Live HTTP `POST /api/generator/solve` -> FastAPI OR-Tools | `uvicorn` on port `8001` not running during audit | **BLOCKED** |
| `T-BLK-02` | `NOTIF-003` | Live WhatsApp Business Cloud API delivery | `WHATSAPP_TOKEN` / `WHATSAPP_PHONE_NUMBER_ID` not configured | **BLOCKED** |
| `T-BLK-03` | `AI-001` | Live Ollama `qwen3:8b` chat completion | Ollama daemon not running / model not verified in audit | **BLOCKED** |
| `T-SEC-01` | `TENANT-002` | Cross-tenant IDOR exploit test against live DB | Static code inspection confirmed missing `schoolId` filter in `PUT`/`DELETE` | **FAIL (Static)** |

## Static Inspection Confirmations (Re-verified 2026-12-29)

> Status based on **static code inspection** (not executed tests).

| Area | Requirement | Finding |
|---|---|---|
| Analytics | `RPT-001` | **RESOLVED** — `analytics.routes.ts` implements `/dashboard`, `/teacher-workload`, `/room-utilization`, `/substitution-fairness` as real Prisma queries. |
| Reports | `RPT-001` | **RESOLVED** — `reports.routes.ts` implements teacher-workload, substitutions, room-utilization, subject-distribution, extra-lectures, syllabus-progress. |
| Substitutions | `SUB-002` | **RESOLVED** — candidate ranking, suggestions, and assign (with double-booking 409 conflict) are implemented. |
| Bell schedules | `BELL-001` | **RESOLVED** — `bell-schedules` module (schedules + time blocks + clone/reorder) is real. |
| Extra lectures / Syllabus / Teacher leaves / Academic years / Departments | `EXTRA-001`, `SYLL-001`, `TEACH-005`, `ACAD-001`, `ACAD-008` | **RESOLVED** — modules are real (CRUD + status flows present). |
| Timetable versioning | `TT-005` | **RESOLVED (backend only)** — state machine real; **no UI**. |
| Manual timetable editor | `TT-002` | **OPEN** — `Schedule.tsx` uses FullCalendar `editable={false}` (no drag-and-drop). |
| Email delivery | `NOTIF-002` | **OPEN** — `sendEmailNotification` is a stub returning `"sent"`. |
