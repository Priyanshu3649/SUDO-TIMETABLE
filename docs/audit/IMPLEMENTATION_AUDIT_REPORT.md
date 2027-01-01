# PRD-to-Code Implementation Audit Report

**Project:** SUDO TIMETABLE
**Authoritative PRD:** `/Users/priyanshupandey/Downloads/timetable-studio-main/Official Product Requirement.md` (Version `1.0 — Initial consolidated specification`)
**Status source of truth:** `/Users/priyanshupandey/Downloads/timetable-studio-main/docs/PRD.md` (v1.2, re-verified 2026-12-30)
**Supplementary references:** `docs/audit/FUNCTIONAL_TEST_REPORT.md`, `docs/PROGRESS.md`
**Audit Date (this pass):** 2026-12-30
**Prior pass:** 2026-12-29 (superseded — see §7)
**Audit Mode:** Strictly read-only / evidence-based (no application code modified during this audit).

> **Method:** All statuses below are derived from **static inspection** of `server/src`, `client/src`, `solver/main.py`, and `server/prisma/schema.prisma`, cross-checked against the current `docs/PRD.md`. Unit-test pass/fail results are carried from `docs/audit/FUNCTIONAL_TEST_REPORT.md`; they were not re-executed in this pass.

---

## 1. Executive Summary

The platform has moved from a "solid core with many stubs" (2026-12-29 assessment) to a **broadly implemented core with a remaining long tail of advanced/optional features**. The 2026-12-29 audit under-reported several modules that are now confirmed real in code, and it contained three findings that are now **provably false**:

1. **Email delivery is real, not a stub.** `sendEmailNotification` in `server/src/modules/notifications/delivery.service.ts` uses real `nodemailer` SMTP transport (with cached transporter). The earlier "returns `status: "sent"` without sending" finding no longer holds.
2. **A working interactive timetable editor exists.** `client/src/pages/InteractiveTimetable.tsx` implements click-to-edit subject/teacher/room, atomic swap (`POST /api/schedules/swap`), cancel-with-reason (`POST /api/schedules/:id/cancel`), and slot locking (`Schedule.isLocked`). The "no UI / FullCalendar `editable={false}`" finding is obsolete.
3. **Timetable versioning has a UI.** `client/src/pages/TimetableVersions.tsx` + `PendingApprovals.tsx` back the 6-state lifecycle; the "backend only, no UI" finding is obsolete.

Additionally confirmed real this pass: **AI tool-calling** (`ai.tools.ts`, 5 read-only tools), **notification outbox + retry worker** (`outbox.worker.ts`), **student/parent portal API** (`portals.routes.ts`), **minimum-disruption solver `/repair`** with `disruption_score`, and **RBAC override enforcement** (`permission.middleware.ts`) on core master-data modules.

**Remaining systemic gaps:** universal tenant write-scoping (IDOR), drag-and-drop editing, configurable constraint registry, shifts / A-B rotation, bulk absence upload, web-push, PDF/Excel exports, job queue (Redis/BullMQ), and the advanced/optional module surface (exams & duties UI, campus flow, collaboration).

---

## 2. Actual Discovered Architecture

- **Frontend (`client/`):** React 19, Vite 6, TypeScript 5.9, TailwindCSS v4, TanStack Query v5, React Router v7, Socket.IO Client v4. **~51 page files** in `client/src/pages/`. Timetable rendering uses a **custom Mon–Sun grid** (`Schedule.tsx`, `InteractiveTimetable.tsx`) — FullCalendar is a dependency but the primary timetable UX is the custom grid. All static `<select>` dropdowns have been replaced by ComboBox/Typeahead inputs. Service worker (`client/public/sw.js`) caches GET responses; registered in dev it can serve a stale shell (see §6).
- **Backend (`server/`):** Node.js, Express 4, TypeScript, Passport.js (JWT + Google OAuth 2.0), Argon2id, Zod, Socket.IO 4, Helmet, `express-rate-limit` (auth endpoints). **~40 module folders** under `server/src/modules/`, mounted in `server/src/routes/index.ts`.
- **Database:** MySQL 8 via Prisma Client. **45 models** in `server/prisma/schema.prisma` (was reported as 36). Includes `Section`, `StudentGroup`, `ElectiveBasket`, `Student`, `Parent`, `ParentStudentLink`, `NotificationOutbox`, `NotificationDeliveryLog`, `AbsenceUploadBatch`, `PasswordResetToken`, `AiExecutionLog`, `RbacOverride`. **No** `Shift` and **no** `TimetableConstraint`/`ConstraintConfiguration` models.
- **Optimization Service (`solver/`):** Python FastAPI + Google OR-Tools CP-SAT (`solver/main.py`). Implements **11 hard constraints + 3 soft constraints**, exposed via `POST /solve` and `POST /repair` (minimum-disruption with `disruption_score`).
- **Generation engine (backend):** **Dual-engine** — OR-Tools CP-SAT primary with a **built-in TypeScript deterministic fallback** (`orToolsReachable()` health probe in `generator.service.ts`). `autoGenerate()` **persists** results to the `Schedule` table inside a Prisma transaction.
- **AI Gateway:** `server/src/modules/ai/ai.service.ts` calls self-hosted Ollama (`qwen3:8b`), read-only, with **tool-calling** (`ai.tools.ts`, 5 authorized DB tools). Verified live end-to-end this session (returns `source: "ollama"`).
- **Notifications:** in-app (Notification + Socket.IO) **plus** real WhatsApp Cloud API (`delivery.service.ts`), real email (nodemailer), and a background **outbox retry worker** (`outbox.worker.ts`, 15 s poll, batch 20, max 5 retries) writing `NotificationDeliveryLog`.
- **Queue / Cache / Monitoring:** No Redis / BullMQ (planned). No WebPush. No automated MySQL backup scripts identified.

---

## 3. Overall Implementation Statistics

Counts are derived from the **feature rows in `docs/PRD.md` §3** (the authoritative, re-verified status catalog), which is the finest granularity currently tracked.

- **Total auditable feature rows:** **175**
- **IMPLEMENTED:** **85** (**48.6%**)
- **PARTIALLY IMPLEMENTED:** **39** (**22.3%**)
- **PENDING:** **51** (**29.1%**)

> **Implemented %** = `(85 / 175) × 100 = 48.6%`
> Partial implementations are excluded from the IMPLEMENTED figure.
> **Note on denominators:** the 2026-12-29 report used a coarser **106-requirement** atomic-req matrix (13.2% verified). The two numbers are not directly comparable because the granularity differs; this report adopts the PRD §3 feature-row catalog as the single source of truth to avoid two divergent baselines.

---

## 4. Module-by-Module Status

| Area | Scope | Implemented | Partial | Pending | PRD Row |
|---|---|---|---|---|---|
| A | Core Platform & Multi-Tenancy | 4 | 3 | 4 | §3 Part A |
| B | Authentication, Users & Dynamic RBAC | 8 | 5 | 5 | §3 Part B |
| C | Academic Structure & Configuration | 7 | 4 | 4 | §3 Part C |
| D | Bell Schedules, Time Blocks & Shifts | 3 | 2 | 4 | §3 Part D |
| E | Teacher Management & Availability | 7 | 2 | 3 | §3 Part E |
| F | Classroom & Resource Management | 4 | 2 | 0 | §3 Part F |
| G | Constraint Registry & Validation Engine | 7 | 2 | 1 | §3 Part G |
| H | Automatic Generation & Optimization | 8 | 3 | 2 | §3 Part H |
| I | Student-Centric Workload Optimizer | 1 | 0 | 3 | §3 Part I |
| J | Manual Timetable Editor | 8 | 2 | 2 | §3 Part J |
| K | Minimum-Disruption Repair | 1 | 2 | 2 | §3 Part K |
| L | Substitution Management | 4 | 2 | 1 | §3 Part L |
| M | Extra Lecture Requests | 3 | 0 | 1 | §3 Part M |
| N | Syllabus Progress & Academic Planning | 1 | 1 | 1 | §3 Part N |
| O | School Calendar & Special Operations | 2 | 0 | 1 | §3 Part O |
| P | Teacher Portal | 0 | 2 | 2 | §3 Part P |
| Q | Student & Parent Portals | 0 | 2 | 1 | §3 Part Q |
| R | Reports, Analytics & Exports | 4 | 1 | 1 | §3 Part R |
| S | Notifications & Communication | 5 | 1 | 4 | §3 Part S |
| T | Timetable Versioning & Governance | 2 | 2 | 2 | §3 Part T |
| U–Z | AI & Intelligence Features | 3 | 0 | 5 | §3 Part U–Z |
| AG | PWA & Mobile | 2 | 1 | 0 | §3 Part AG |
| AH | Bulk Data Import | 1 | 0 | 2 | §3 Part AH |
| **TOTAL** | | **85** | **39** | **51** | |

---

## 5. Corrected Findings (previously flagged — now verified)

| # | Prior finding (2026-12-29) | Current evidence | Status |
|---|---|---|---|
| 1 | Email delivery is a stub returning `"sent"` | `delivery.service.ts` `sendEmailNotification` uses real `nodemailer` SMTP transport | **RESOLVED** |
| 2 | Manual editor is read-only FullCalendar (`editable={false}`) | `InteractiveTimetable.tsx` — click-edit, atomic `/swap`, `/:id/cancel`, `isLocked` | **RESOLVED** |
| 3 | Versioning backend only, no UI | `TimetableVersions.tsx` + `PendingApprovals.tsx` + `timetable-versions` module | **RESOLVED** |
| 4 | Generator does not persist results | `autoGenerate()` persists to `Schedule` in a Prisma transaction | **RESOLVED** |
| 5 | RBAC overrides saved but never enforced | `permission.middleware.ts` `requirePermission` (Allow/Deny/Inherit via `RbacOverride`) applied to core master-data modules (rooms, classes, subjects, departments, schedules, sections, student-groups, elective-baskets) | **RESOLVED (partial coverage)** |
| 6 | `/generator/repair` is a fake alias of `solve()` | Route still aliases `solve()`, **but** solver `POST /repair` and `generator.service.repair()` are real with `disruption_score` | **PARTIALLY RESOLVED** |
| 7 | `NotificationOutbox` / `NotificationDeliveryLog` unused | `outbox.worker.ts` consumes outbox and writes delivery logs | **RESOLVED** |
| 8 | No AI tool-calling | `ai.tools.ts` exposes 5 authorized read-only DB tools | **RESOLVED** |
| 9 | Student/Parent portals absent | `Student`/`Parent`/`ParentStudentLink` models + `portals.routes.ts` (`/me`, `/me/students`, `/me/schedule`) + `StudentPortal` page | **RESOLVED (read-only)** |
| 10 | Sections / electives only scaffolded | `Section` model + `sections` module; `StudentGroup` + `ElectiveBasket` modules (no dedicated elective UI) | **RESOLVED (partial)** |

---

## 6. Open Findings (current gaps)

1. **[OPEN · Critical] Cross-tenant write scoping (IDOR):** some `PUT`/`DELETE` handlers in `departments`, `holidays`, `academic-years`, `teacher-leaves`, `teacher-availability`, and the legacy `bell-schedules`/`subject-allocations`/`teacher-assignments` routes update by `id` without `schoolId` filtering or `requireSchoolMembership`. `T-SEC-01` in `FUNCTIONAL_TEST_REPORT.md` documents this as a static FAIL.
2. **[OPEN · High] `/generator/repair` HTTP route is unwired:** `generator.routes.ts` aliases `solve()`; the real repair engine (`solver POST /repair`, `generator.service.repair()`) is not reachable through the API.
3. **[OPEN · High] Configurable constraint registry:** no `ConstraintConfiguration` model; hard/soft constraints are hard-coded in the solver.
4. **[OPEN · High] Shifts & A/B week rotation:** no `Shift` model; only a single weekly pattern.
5. **[OPEN · Medium] Bulk absence upload:** `AbsenceUploadBatch` model exists but no upload endpoint/flow.
6. **[OPEN · Medium] Notification producers:** delivery services + outbox worker are real, but no event currently enqueues outbox messages, and delivery logs have no UI.
7. **[OPEN · Medium] Exports:** CSV only — no PDF / Excel / PNG.
8. **[OPEN · Medium] Drag-and-drop editing:** editing is click/modal-based; no drag-and-drop and no inline conflict highlighting.
9. **[OPEN · Medium] Advanced/optional modules:** exams & duties have GET/POST backends only (no UI); health-index returns a hard-coded `hardConstraintViolations: 0`; campus flow, collaboration, and multi-week simulation not implemented.
10. **[OPEN · Low] Job queue:** no Redis/BullMQ; generation runs synchronously.
11. **[OPEN · Low] Service worker:** `client/public/sw.js` is registered in dev and can serve a stale shell (`ERR_CONNECTION_REFUSED` symptom); should be registered only in production.

---

## 7. Revision Notes

- **Supersedes:** the 2026-12-29 snapshot of this report (which scored 106 atomic requirements, 14 verified / 13.2%, and listed the resolved items in §5 as open).
- **Baseline change:** this pass uses the PRD §3 feature-row catalog (175 rows) as the single status source of truth, kept in lockstep with `docs/PRD.md` v1.2.
- **Verification limit:** runtime services (solver `uvicorn`, WhatsApp credentials, SMTP) were not exercised in this pass except Ollama, which was confirmed live. Items marked `[IMPLEMENTED]` are code-confirmed; end-to-end runtime confirmation is tracked separately in `docs/audit/FUNCTIONAL_TEST_REPORT.md`.

---

## 8. PRD Ambiguities Recorded

- **AMBIG-001 (Part IX / Part VIII):** PRD lists both "Prisma or Sequelize" and multi-campus isolation without specifying whether teacher `numericCode` (3 digits, max 1,000 values) uniqueness is global or per-school, nor exact RTO/RPO/performance SLA thresholds.

See companion documents in `/docs/audit/` for the traceability matrix, test log, and prioritized gap register.
