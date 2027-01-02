# Development Progress Tracker

**Project:** AI-Powered Intelligent School Timetabling and Academic Operations Platform  
**Last updated:** SMTP configured and verified, OR-Tools solver wired into `pnpm dev`, generation options (first-period class teacher, games periods, elective baskets) implemented and verified live, Google login restricted to school members, landing page replaced by auth-aware root redirect, timetable cells show teacher code + lab/theory coding, Elective Baskets admin page added. All tests pass.

> Status verified against code: 2026-12-31

Stack: pnpm monorepo — `shared` (TS types/constants), `server` (Node + Express + Prisma + Zod + Socket.IO + Passport JWT + Google OAuth + Argon2), `client` (React 19 + Vite + TanStack Query + PWA), `solver` (Python FastAPI + OR-Tools CP-SAT). DB: MySQL 8 via Prisma (45 models, 39 API modules, 52 client pages).

---

## Legend

| Symbol           | Meaning                       |
| ---------------- | ----------------------------- |
| ✅ DONE          | Completed and verified        |
| 🔄 IN PROGRESS   | Started but not complete      |
| ⏳ PENDING       | Not yet started               |
| 🐛 BUG / BLOCKER | Known issue blocking progress |

---

## Phase 0 — Codebase Audit and Infrastructure Foundation

**Status: ✅ DONE**

| Task                                                                                                   | Status  | Notes                                                                                                                                   |
| ------------------------------------------------------------------------------------------------------ | ------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Full codebase audit (all modules, schema, components, features)                                        | ✅ DONE | 35 API modules mounted under `/api`, 46 client pages, 36 Prisma models verified                                                         |
| MySQL 8 schema migration (schema.prisma provider=mysql, CHAR(36) UUIDs, Json fields)                   | ✅ DONE | All 36 models present in schema.prisma                                                                                                  |
| Solver microservice (solver/main.py with OR-Tools CP-SAT, /health + /solve endpoints)                  | ✅ DONE | FastAPI + CP-SAT; hard constraints + 1-lecture-per-subject-per-day soft penalty                                                         |
| Generator API bridge (generator.routes.ts + generator.service.ts calling solver at SOLVER_SERVICE_URL) | ✅ DONE | POST /api/generator/generate auto-generates and **persists** results to `schedules`; raw `/generator/solve` returns without persistence |
| YatraSathiShell component (ERP layout with all colour tokens)                                          | ✅ DONE | client/src/components/layout/YatraSathiShell.tsx                                                                                        |
| Design tokens CSS (tokens.css with --ys-* custom properties)                                           | ✅ DONE | client/src/design-system/tokens.css                                                                                                     |
| DataGrid component with ColumnFilterRow (per-column filtering, sorting, status bar)                    | ✅ DONE | client/src/components/data-grid/DataGrid.tsx                                                                                            |
| ClassDetails page using YatraSathiShell + DataGrid                                                     | ✅ DONE | client/src/pages/ClassDetails.tsx                                                                                                       |
| Teacher schema fields: numericCode, alphaCode, whatsappNumber                                          | ✅ DONE | Present in schema.prisma Teacher model                                                                                                  |
| WhatsApp delivery service backend (delivery.service.ts)                                                | ✅ DONE | server/src/modules/notifications/delivery.service.ts — real, but NOT wired into the notification flow                                   |
| Ollama AI gateway backend (ai.service.ts, /api/ai/ask, graceful fallback)                              | ✅ DONE | server/src/modules/ai/ai.service.ts                                                                                                     |
| Socket.IO JWT handshake + school/user room isolation                                                   | ✅ DONE | server/src/config/socket.ts                                                                                                             |
| Six governance docs (PRD, TRD, PROGRESS, CODE_STYLE, AGENTS, CODEBASE_MAP)                             | ✅ DONE | All in docs/                                                                                                                            |

---

## Phase 1 — Academic Foundation and ERP Shell

**Status: ✅ DONE (core delivered; RBAC enforcement gaps noted)**

| Task                                                        | Priority | Status         | Notes                                                                                                                                                                                                                                                                                                                                                                                                         |
| ----------------------------------------------------------- | -------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| MySQL connectivity verification + seed data                 | P0       | ✅ DONE        | Schema + seed present (DATABASE_URL via env)                                                                                                                                                                                                                                                                                                                                                                  |
| Bell schedule named templates + time block CRUD             | P0       | ✅ DONE        | Regular / Summer / Winter / HalfDay / ExamDay templates, block CRUD, clone, bulk reorder, single isDefault + BellSchedules page. Shifts, A/B-week rotation, overlap detection, per-class binding still ⏳ PENDING                                                                                                                                                                                             |
| Academic structure (Classes / Subjects / Rooms / TimeSlots) | P0       | ✅ DONE        | Full CRUD + pages. Class has a `section` field (no separate Section entity). AcademicYear + Department CRUD + pages. Electives / student split groups ⏳ PENDING                                                                                                                                                                                                                                              |
| Teacher management full CRUD                                | P0       | ✅ DONE        | Teachers page is a full CRUD page; numericCode/alphaCode/whatsappNumber. TeacherAvailability backend (`available` + `isProtected`) has no UI. Workload limits ⏳ PENDING                                                                                                                                                                                                                                      |
| Dynamic RBAC permission matrix UI + backend enforcement     | P0       | 🔄 IN PROGRESS | RbacOverride model + GET/PUT `/rbac/overrides` + RbacMatrix page EXIST. Overrides are NOT enforced by any server permission middleware and are NOT consumed by the client static role→permission map (client/src/features/auth/permissions.ts); navigation is hardcoded (client/src/components/layout/navigation.ts). Role defaults/inheritance, explicit deny, bulk copy, data-scope restrictions ⏳ PENDING |

---

## Phase 2 — Timetable Lifecycle and Interactive Editor

**Status: 🔄 IN PROGRESS (versioning backend done; editor UX gaps)**

| Task                                                                                                        | Priority | Status            | Notes                                                                                                                                                                                                                                                                  |
| ----------------------------------------------------------------------------------------------------------- | -------- | ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Timetable versioning 6-state lifecycle (Draft / Generated / Under Review / Approved / Published / Archived) | P1       | ✅ DONE (backend) | TimetableVersion model + state machine REAL (actions submit/approve/publish/archive/revert; publish auto-archives the prior published). No UI, `Generated` state unreachable, no compare endpoint, transitions not role-gated, not integrated with generator/schedules |
| Interactive timetable editor (view/edit dual mode)                                                          | P1       | 🔄 IN PROGRESS    | FullCalendar with `editable={false}`; dialog-based create/edit; conflict pre-check                                                                                                                                                                                     |
| Drag-and-drop session rescheduling                                                                          | P1       | ⏳ PENDING        | No FullCalendar drag-and-drop                                                                                                                                                                                                                                          |
| Slot locking (individual session, day, teacher, class)                                                      | P1       | ⏳ PENDING        | No lock flag on Schedule                                                                                                                                                                                                                                               |
| Conflict highlighting in editor                                                                             | P1       | 🔄 IN PROGRESS    | Server detects conflicts (409 `SCHEDULE_CONFLICT`); no in-editor visual highlight                                                                                                                                                                                      |
| Timetable version comparison                                                                                | P1       | ⏳ PENDING        | No compare endpoint / side-by-side diff                                                                                                                                                                                                                                |
| Approval workflow for publishing a timetable version                                                        | P1       | ✅ DONE (backend) | submit → approve → publish → archive state machine; no UI                                                                                                                                                                                                              |

---

## Phase 3 — Substitution Management

**Status: ✅ DONE (core delivered)**

| Task                                                            | Priority | Status         | Notes                                                                                                                                 |
| --------------------------------------------------------------- | -------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Teacher absence recording (full-day, half-day, period-specific) | P1       | ✅ DONE        | teacher-absences service (FullDay/HalfDay/SelectedPeriods), duplicate detection, soft-delete + Absences page                          |
| Substitute candidate ranking algorithm                          | P1       | 🔄 IN PROGRESS | substitutions.service.ts ranks by subject match + double-book guard + suggestions. Workload-aware / fairness-aware ranking ⏳ PENDING |
| Substitution approval workflow                                  | P1       | 🔄 IN PROGRESS | Admin assign + suggestions exist; teacher accept/decline ⏳ PENDING                                                                   |
| Substitution fairness tracking                                  | P1       | ✅ DONE        | analytics reports substitution fairness                                                                                               |
| Protected prep periods excluded from substitution pool          | P1       | 🔄 IN PROGRESS | TeacherAvailability has `isProtected`; not wired into substitution pool                                                               |
| WhatsApp notification to assigned substitute                    | P1       | 🔄 IN PROGRESS | delivery.service.ts real but NOT wired into the substitution flow                                                                     |
| Substitution history view                                       | P1       | ✅ DONE        | Substitutions page                                                                                                                    |
| Bulk absence upload                                             | P1       | ⏳ PENDING     | AbsenceUploadBatch model exists but unused                                                                                            |

---

## Phase 4 — Extra Lecture Requests and Syllabus Tracking

**Status: 🔄 IN PROGRESS**

| Task                                                                   | Priority | Status         | Notes                                                                                                        |
| ---------------------------------------------------------------------- | -------- | -------------- | ------------------------------------------------------------------------------------------------------------ |
| Extra lecture request workflow (teacher submits, admin approves)       | P1       | ✅ DONE        | `/extra-lectures` create/list/approve + ExtraLectures page. Conflict check, notification, ranking ⏳ PENDING |
| Requesting teacher gets slot preference over other eligible candidates | P1       | ⏳ PENDING     | Ranking logic not implemented                                                                                |
| Syllabus / academic progress tracking                                  | P2       | 🔄 IN PROGRESS | `/syllabus` progress CRUD + SyllabusProgress page. Chapter/topic structure ⏳ PENDING                        |
| AI-assisted syllabus intelligence                                      | P2       | ⏳ PENDING     | Requires syllabus structure + AI tooling                                                                     |

---

## Phase 5 — AI and Intelligence Features

**Status: 🔄 IN PROGRESS (assistant only)**

| Task                                           | Priority | Status         | Notes                                                                                                                                   |
| ---------------------------------------------- | -------- | -------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| AI assistant UI (chat panel using /api/ai/ask) | P1       | ✅ DONE        | AiAssistant page = chat UI; POST /ai/ask → Ollama (default http://127.0.0.1:11434, model qwen3:8b), read-only prompt, graceful fallback |
| AI timetable quality auditor                   | P2       | 🔄 IN PROGRESS | `/health-index` returns counts; `hardConstraintViolations` hardcoded to 0                                                               |
| Explainable optimization                       | P2       | ⏳ PENDING     | No tool-calling/function-calling; solver returns no decision context                                                                    |
| Minimum-disruption timetable repair            | P2       | 🔄 IN PROGRESS | POST /generator/repair is a fake wrapper (same solve call); no disruption scoring                                                       |
| AI scenario simulation / digital twin          | P2       | ⏳ PENDING     | Not started                                                                                                                             |

---

## Phase 6 — Notifications and Communication UI

**Status: 🔄 IN PROGRESS**

| Task                                                  | Priority | Status         | Notes                                                                                                                         |
| ----------------------------------------------------- | -------- | -------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| WhatsApp notification delivery UI + delivery log view | P2       | 🔄 IN PROGRESS | delivery.service.ts real but NOT wired into the notification flow; NotificationDeliveryLog model exists but unused; no log UI |
| Email notification delivery service                   | P2       | 🔄 IN PROGRESS | Email is a STUB that always returns "sent"                                                                                    |
| Email delivery log UI                                 | P2       | ⏳ PENDING     | Not started                                                                                                                   |
| User notification preferences UI                      | P2       | ⏳ PENDING     | No templates / preferences / retry                                                                                            |
| Web push notifications                                | P2       | ⏳ PENDING     | PWA manifest + sw.js + offline.html exist; WebPush NOT implemented                                                            |

---

## Phase 7 — Reports, Analytics, and Portals

**Status: 🔄 IN PROGRESS (analytics/reports real)**

| Task                                                                 | Priority | Status         | Notes                                                                                                                               |
| -------------------------------------------------------------------- | -------- | -------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Reports module (exports)                                             | P2       | 🔄 IN PROGRESS | reports.routes.ts is REAL (NOT a 501 stub); Reports page exposes teacher-workload + CSV only                                        |
| Analytics module (teacher workload, room utilization, subject stats) | P2       | ✅ DONE        | analytics.routes.ts REAL (dashboard, teacher-workload, room-utilization, subject stats, substitution fairness); Analytics page REAL |
| Student portal (read-only class timetable)                           | P2       | 🔄 IN PROGRESS | StudentPortal.tsx shows read-only published schedules; no student login role                                                        |
| Parent portal (read-only linked student timetable)                   | P2       | ⏳ PENDING     | No parent login role                                                                                                                |

---

## Phase 8 — ERP Webhooks and Production Hardening

**Status: ⏳ PENDING**

| Task                                                       | Priority | Status     | Notes                                               |
| ---------------------------------------------------------- | -------- | ---------- | --------------------------------------------------- |
| ERP integration webhooks                                   | P3       | ⏳ PENDING | Outbound events on timetable changes                |
| Performance benchmarks (40–100+ sections, 100+ teachers)   | P2       | ⏳ PENDING | Load test against realistic pilot dataset           |
| Redis + BullMQ background job queue for solver             | P1       | ⏳ PENDING | Solver calls still block the HTTP response          |
| SOLVER_API_KEY authentication on solver /solve endpoint    | P1       | ⏳ PENDING | No key check in solver/main.py                      |
| Daily MySQL backups + restore procedure documentation      | P1       | ⏳ PENDING | Operational recovery plan                           |
| Security review (penetration test, RBAC enforcement audit) | P1       | ⏳ PENDING | Before production deployment                        |
| Monitoring and alerting setup                              | P2       | ⏳ PENDING | Error rates, solver timeouts, notification failures |

---

## Phase 9 — Double-Block & Day-Pinned Constraints, Demo Data, Typeahead UX

**Status: ✅ DONE**

| Task                                                  | Priority | Status  | Notes                                                                                                                                                                                                                                                       |
| ----------------------------------------------------- | -------- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sports & Lab lectures as consecutive double blocks    | P0       | ✅ DONE | `isDoubleBlockCategory` + `toEvenDoublePeriods`; `requires_double` forwarded to OR-Tools; adjacency re-validated post-generation                                                                                                                            |
| Hard "sports only on Wednesday / Saturday" constraint | P0       | ✅ DONE | `SubjectAllocation.allowedDays` (grades 1–5 → Wednesday, 6–12 → Saturday); validated pre (400 `INFEASIBLE_CONSTRAINTS`) and post (409 `CONSTRAINT_VIOLATION`) generation                                                                                    |
| Comprehensive demo data for both test schools         | P0       | ✅ DONE | `seed-comprehensive-test.ts` — 45/50 teachers, 24/25 classes, 264/250 allocations (48/50 double, 24/25 sports, 24/25 lab), 264/250 assignments                                                                                                              |
| `teachers.email` schema verification                  | P0       | ✅ DONE | Column present: `varchar(255)`, nullable, UNIQUE; no migration required                                                                                                                                                                                     |
| Typeahead/auto-suggest for all dropdowns              | P1       | ✅ DONE | `Combobox` → `TypeaheadSelect`/`Select`; zero native `<select>` remain in `client/src`                                                                                                                                                                      |
| Timetable Editor auto-fetch of assigned teacher       | P1       | ✅ DONE | `handleSubjectChange` resolves teacher from `assignedTeacherBySubject` on subject change                                                                                                                                                                    |
| End-to-end generation test on both tenants            | P0       | ✅ DONE | OR-Tools CP-SAT `FEASIBLE`; 844/854 schedules; 0 conflicts, 0 double-block violations, 0 allowed-day violations — see [REQUIREMENTS_TEST_REPORT.md](file:///Users/priyanshupandey/Downloads/timetable-studio-main/docs/testing/REQUIREMENTS_TEST_REPORT.md) |

---

## Phase 10 — Company Dataset Import (Assam Valley School)

**Status: ✅ DONE**

| Task                                                                                             | Priority | Status  | Notes                                                                                                                                                                                                                                                                                                                                                     |
| ------------------------------------------------------------------------------------------------ | -------- | ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Import company Excel exports (subjects, teachers, classes, allocations, assignments) into our DB | P0       | ✅ DONE | `server/prisma/import-company-data.mjs` — dependency-free xlsx reader, deterministic UUID v5, idempotent, dry-run by default; run with `--apply`                                                                                                                                                                                                          |
| Schema compatibility check (`ALTER` needed?)                                                     | P0       | ✅ DONE | No `ALTER` required — our schema is a superset (already has `teachers.email/alpha_code/numeric_code/whatsapp_number`, `subjects.category`, `subject_allocations.allowed_days`)                                                                                                                                                                            |
| Missing-data reconciliation                                                                      | P0       | ✅ DONE | Auto-created placeholders for codes/teacher-ids referenced in the exports but absent from the master sheets (128 subjects, 45 teachers)                                                                                                                                                                                                                   |
| Import executed + verified                                                                       | P0       | ✅ DONE | School `Assam Valley School` (`286b9fa5-545b-50c6-b79d-995a7f64a466`): 96 teachers, 227 subjects, 56 classes, 1194 subject_allocations, 848 teacher_assignments; second run inserted 0 (idempotent)                                                                                                                                                       |
| Gap report for company follow-up                                                                 | P1       | ✅ DONE | `--report` mode writes `company-data-gaps-teachers.csv` (45 rows) and `company-data-gaps-subjects.csv` (128 rows) with class/section/subject context; fields auto-populated from available data (email `<id>@domain`, designation `TEACHER`, best-effort subject names)                                                                                   |
| Placeholder auto-population + DB sync                                                            | P1       | ✅ DONE | `--refresh-placeholders` re-syncs derived values onto imported rows (45 teachers: `fullName`/`department`; 128 subjects: `name`); verified in DB                                                                                                                                                                                                          |
| School login provisioning                                                                        | P0       | ✅ DONE | Owner (`owner@assamvalleyschool.com` / `School@2025!`) + Admin (`admin@assamvalleyschool.com` / `School@2025!`) upserted with Argon2id `passwordHash` + `SchoolMembership` (SchoolOwner/SchoolAdmin) so they can log in via `POST /api/auth/login` and see the school; DB-verified                                                                        |
| Daily timetable structure (time slots)                                                           | P0       | ✅ DONE | 11 `TimeSlot` rows created for the school via `import-company-data.mjs`: Assembly 08:00-08:25, Periods 1-8 (40 min, first at 08:25), 20-min Short Break (after P3), 20-min Lunch at 12:05. A short break is required because 08:25 + n×40 never lands on 12:05 without an extra non-40-min gap. `--verify` checks order/durations/no-overlaps/lunch=12:05 |
| Source-vs-DB verification (`--verify`)                                                           | P0       | ✅ DONE | Reads rows back from DB and diffs by natural key: 1194 subject_allocations (0 missing, 0 extra) and 848 teacher_assignments (0 missing, 0 extra) match the Excel-derived plans; all 11 time slots correct                                                                                                                                                 |

---

## Phase 11 — Even Daily Subject Distribution (Holy Angel School)

**Status: ✅ DONE**

| Task                                                                         | Priority | Status  | Notes                                                                                                                                                                                                                                                                                                       |
| ---------------------------------------------------------------------------- | -------- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Hard even-spread daily cap (`max_per_day`) for single-period subjects        | P0       | ✅ DONE | `solver/main.py`: `sum(day_slots) <= 1` when `weekly_periods <= available_days`, else `ceil(weekly_periods / available_days)`; explicit `SubjectAllocation.maxPerDay` only tightens the cap. Mirrored in `generator.service.ts` via `dailySpreadCap()` used by pre-check, fallback, fill pass and validator |
| Strong soft penalty for back-to-back same subject (non-double)               | P0       | ✅ DONE | `SAME_DAY_PENALTY_WEIGHT = 10` (2nd period/day), `BACK_TO_BACK_PENALTY_WEIGHT = 25` (consecutive P1+P2)                                                                                                                                                                                                     |
| Spread theory & lab apart (no stacking lab + same-subject theory on one day) | P0       | ✅ DONE | Hard constraint `theory_any + lab_any <= 1` per day (configurable via `enforce_lab_theory_separation`, default true); soft fallback `LAB_THEORY_SAME_DAY_WEIGHT = 200`                                                                                                                                      |
| Fix lab↔theory pairing bug (`Geography` mis-matched as Physics)              | P0       | ✅ DONE | `familyOf()` matched `/phy\b/` against "Geogra**phy**", pairing `PHYL→GEO` for 3 of 4 Grade-11 sections. Rewritten to match anchored subject-code prefixes (`^PHY`,`^CHM`,`^BIO`,`^CS`) + word-safe names                                                                                                   |
| Post-generation validator daily-cap diagnostic                               | P0       | ✅ DONE | `generator.service.ts` returns `409 CONSTRAINT_VIOLATION` naming class, subject, day and the exceeded cap                                                                                                                                                                                                   |
| Built-in fallback prefers lowest-count day first                             | P1       | ✅ DONE | Fallback single-period loop selects the usable day with the fewest existing periods of that subject, bounded by `dailySpreadCap()`                                                                                                                                                                          |
| Resolve pre-generation capacity failure (LIB / CS / classrooms)              | P0       | ✅ DONE | `resolveFacilityRoom` no longer pools the per-class home room onto a shared facility; lab-category subjects excluded from shared-subject demand; Library reduced to 1/week and teacher assignment rebalanced                                                                                                |
| Re-generate & verify Holy Angel                                              | P0       | ✅ DONE | `engine: ortools-cp-sat`, `status: FEASIBLE`, 1932 rows, 0 unplaced, 0 hard conflicts, 0 non-consecutive double blocks. Classes 1-A/10-C/11-A/11-B: normal subjects ≤1/day, doubles (PE, CS, labs) and GEO (9/wk → 2/day) max 2/day, theory never shares a day with its lab                                 |

---

## Phase 12 — Production Auth, Default Accounts, and Shared-Resource Capacity

**Status: ✅ DONE (SMTP credentials still required for real email delivery)**

| Task                                 | Priority | Status         | Notes                                                                                                                                                                                                                                                                                                                        |
| ------------------------------------ | -------- | -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Configure Google OAuth credentials   | P0       | ✅ DONE        | `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` / callback + frontend redirect set in `server/.env`; `GET /api/auth/google/start` returns `302` to Google consent                                                                                                                                                                |
| Password reset email workflow        | P0       | ✅ DONE        | `POST /api/auth/forgot-password` issues a hashed, single-use, 60-minute `PasswordResetToken` and emails a reset link via `sendEmailNotification`; `POST /api/auth/reset-password` verifies the token, updates the Argon2id hash and revokes refresh tokens; `ForgotPassword`/`ResetPassword` pages added                     |
| Email delivery transport             | P0       | 🔄 IN PROGRESS | `delivery.service.ts` now uses real `nodemailer` SMTP (`SMTP_HOST/PORT/USER/PASS/FROM`); `SMTP_*` values are currently empty in `server/.env`, so reset emails are logged/skipped until credentials are supplied                                                                                                             |
| Seed 8 default SuperAdmin accounts   | P0       | ✅ DONE        | `server/prisma/seed-default-users.ts` idempotently upserts the 8 requested accounts as `SuperAdmin` with password `Sudo@1234` and clears `RbacOverride` denies; all 8 verified active with matching Argon2id hashes                                                                                                          |
| Unrestricted access + role switching | P1       | ✅ DONE        | SuperAdmin/PlatformAdmin bypass guards by default; `RoleSwitcher` + `view-role.ts` allow switching between Super Admin / Admin / Teacher views without changing the account role                                                                                                                                             |
| Shared-resource concurrency caps     | P0       | ✅ DONE        | `subjects.maxConcurrentClasses` + `rooms.maxConcurrentClasses` added (migration `20261231110000_add_max_concurrent_classes`); conflict service rejects room/subject over-capacity; OR-Tools payload now forwards `max_concurrent_classes` + room capacities; `autoGenerate` validates subject/room occupancy post-generation |
| Resource CRUD form parity            | P1       | ✅ DONE        | Subjects page edits `maxConcurrentClasses`; Rooms page creates/updates `maxConcurrentClasses` and shows peak occupancy vs cap; Classes page captures `stream`/`subStream`                                                                                                                                                    |

---

## Phase 13 — Generation Options, Auth Gate, and Timetable UX

**Status: ✅ DONE**

| Task                                                    | Priority | Status  | Notes                                                                                                                                                                                                                                                                                                                                                      |
| ------------------------------------------------------- | -------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SMTP credentials configured                             | P0       | ✅ DONE | `server/.env` Gmail SMTP (`smtp.gmail.com:587`, STARTTLS); `transport.verify()` returns auth OK; app password stored without spaces                                                                                                                                                                                                                        |
| OR-Tools solver in `pnpm dev`                           | P0       | ✅ DONE | Root `dev` script runs `solver/.venv/bin/uvicorn` as a fourth concurrently process with a retry loop so an already-running solver on :8001 does not kill the stack; `dev:solver` script added                                                                                                                                                              |
| 409 "violates concurrency constraints" on auto-generate | P0       | ✅ DONE | Root causes fixed in `generator.service.ts`: occupancy-aware fill pass, pinned-cell (first-period/games) accounting in post-validation, pinned lectures exempt from the shared-subject cap, and double-block repair that drops unpaired remnants instead of failing                                                                                        |
| First-period class-teacher rule                         | P1       | ✅ DONE | `firstPeriodClassTeacher` option pins each class's `classTeacherId` to period 1 every requested day (skips reported as diagnostics when the teacher is already pinned elsewhere); `classes.class_teacher_id` added (migration `20261231140000`); verified 276/276 P1 cells on Holy Angel demo data                                                         |
| Per-class games period                                  | P1       | ✅ DONE | `classes.games_day_of_week` + `games_period_number`; `gamesPeriods` option pins a Sports lecture at that slot; multiple classes may share the slot (shared-supervision teacher fallback when PE staff < simultaneous classes); verified 15 classes simultaneous Wednesday P6, 17 Saturday P4                                                               |
| Elective baskets in generation                          | P1       | ✅ DONE | `electiveBaskets` option places every basket subject of a class in the SAME slot with different teachers/rooms; partial placements reported as diagnostics (e.g. `Class 12-C — Senior Elective Basket: placed 1/2`); new `ElectiveBasketsPage` (`/elective-baskets`, Academics → Academic Setup) manages baskets via existing `/api/elective-baskets` CRUD |
| Lab vs theory visual coding                             | P1       | ✅ DONE | Interactive timetable cells render lab subjects (category `Lab` or name match) with orange accent + `LAB` badge; theory keeps subject-color tint; teacher shown as name + 3-char `alphaCode`/`numericCode` chip (schedule includes now return both codes)                                                                                                  |
| Generation options UI                                   | P1       | ✅ DONE | "Auto-Generate Timetable" opens an options dialog (first-period CT / games periods / elective baskets checkboxes) instead of a bare `confirm()`; flags sent to `POST /api/generator/generate`                                                                                                                                                              |
| Class teacher + games fields UI                         | P1       | ✅ DONE | Classes page form and grid expose class teacher (select), games day + period; create AND edit (new Edit button populates the form) supported via `classTeacherId`/`gamesDayOfWeek`/`gamesPeriodNumber` in `ClassFormValues`                                                                                                                                |
| Landing page removed; auth-aware root                   | P1       | ✅ DONE | `Landing.tsx` deleted; `/` renders new `RootRedirect` guard → `/dashboard` when authenticated, `/login` otherwise; `LoginPage` already redirected authenticated users                                                                                                                                                                                      |
| Google login school-membership gate                     | P1       | ✅ DONE | `resolveGoogleMember()` in `auth.service.ts` rejects unknown Google identities and existing users with no `SchoolMembership` and no school-scoped teacher profile (`403 NOT_INSTITUTION_MEMBER`); PlatformAdmin/SuperAdmin exempt; applies to `loginWithGoogle`, `registerWithGoogle`, `createGoogleRedirectCode`; auth tests updated (9 tests)            |

---

## Phase 14 — Range-Based Teacher Seeding, Section Cap, and Multi-Period Games

**Status: ✅ DONE**

| Task                                | Priority | Status  | Notes                                                                                                                                                                                                                                                                                                 |
| ----------------------------------- | -------- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Multi-period games blocks           | P1       | ✅ DONE | `classes.games_period_count` added (migration `20261231150000`); generator pins `gamesPeriodCount` consecutive slots under one supervising teacher; Classes page exposes a 1/2-period selector; verified 40/40 graded classes have PE in every configured games period                                |
| Games day/period configuration      | P1       | ✅ DONE | Holy Angel seeded: grades 1-2 → Wednesday P2-P3, grades 3-5 → Wednesday P4-P5, grades 6-12 → Saturday P4-P5 (2-period blocks); KG/Nursery/Pre-Primary unconfigured                                                                                                                                    |
| Max 8 sections per teacher          | P1       | ✅ DONE | `MAX_SECTIONS_PER_TEACHER = 8` in `teacher-assignments.service.ts` enforced on assignment create (`400 TEACHER_SECTION_LIMIT`); generator emits a diagnostic when an assigned teacher exceeds the cap; verified 0 teachers over 8 sections                                                            |
| Range-based teacher seeding         | P1       | ✅ DONE | `prisma/seed-range-teachers.ts`: 7 band teachers per core subject (23 subjects, Library/Music excluded) covering grade bands 1-3, 3-5, 6-8, 9-10, 11-12, 2-4, 5-10; 161 new teacher+user records; per-class assignments replaced with deterministic band assignments balanced under the 8-section cap |
| Geography senior overload fix       | P1       | ✅ DONE | GEO band 11-12 teacher needed 52 periods > 48 slots; added one senior-relief GEO teacher and moved Science-stream senior sections (11A/11B/12A/12B) to it                                                                                                                                             |
| Elective basket 2 weekly lectures   | P1       | ✅ DONE | CS/Psychology/PE `weeklyTargetPeriods=2` (min/max 2) for Class 11-C and 12-C (the only classes with all three basket subjects); verified 2 same-slot shared placements per class                                                                                                                      |
| Timetable regeneration + validation | P0       | ✅ DONE | `autoGenerate` via OR-Tools: PARTIAL, 2193 created, 22 unplaced (quota shortfalls filled by the fill pass; only 4 free class-cells remain); 0 room over-cap cells; teacher "duplicates" are intentional shared games supervision; class "duplicates" are intentional basket group splits              |

---

## Known Gaps and Blockers

| ID      | Description                                                                                                                                                                                                                                                  | Severity | Affects            |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------- | ------------------ |
| GAP-001 | RBAC overrides stored + editable but not enforced server-side; client uses a static role→permission map and hardcoded navigation                                                                                                                             | High     | RBAC               |
| GAP-002 | Solver `/solve` has no SOLVER_API_KEY; raw `/generator/solve` does not persist (the `/generator/generate` path does); `/generator/repair` is a fake wrapper                                                                                                  | Medium   | Generator / Solver |
| GAP-003 | No Redis + BullMQ; solver calls block the HTTP response                                                                                                                                                                                                      | Medium   | Solver reliability |
| GAP-004 | Timetable versioning has no UI; `Generated` state unreachable; no compare/rollback; transitions not role-gated; not integrated with generator/schedules                                                                                                      | High     | Governance         |
| GAP-005 | Email/WhatsApp delivery providers need credentials/wiring: SMTP transport is real and Gmail credentials are configured in `server/.env` (verified); WhatsApp service not wired into the notification flow; NotificationDeliveryLog/Outbox unused; no WebPush | Medium   | Notifications      |
| GAP-006 | AbsenceUploadBatch unused; no teacher accept/decline; ranking not workload/fairness-aware                                                                                                                                                                    | Medium   | Substitutions      |
| GAP-007 | Manual editor has no drag-and-drop, undo/redo, locking, or version compare; FullCalendar `editable={false}`                                                                                                                                                  | Medium   | Editor UX          |
| GAP-008 | No MFA, device/session management, or account suspension (password reset is implemented)                                                                                                                                                                     | Medium   | Auth               |
| GAP-009 | Electives / student split groups, separate Section entity, A/B-week rotation, configurable constraint registry all PENDING                                                                                                                                   | Medium   | Academic config    |
| GAP-010 | Student/Parent portals missing (StudentPortal is read-only; no student/parent roles)                                                                                                                                                                         | Medium   | Portals            |

---

## Phase 1–5 Hardening, UI/UX & Scalability Update (2027-01-02)

- **Phase 1 (Performance)**: Added `server/src/config/redis.ts` (Redis-compatible cache with graceful in-memory fallback + tenant-scoped `schoolCacheKey`), wired caching on analytics summary, updated `useDebouncedValue` (300ms), `api.ts` in-flight GET deduplication & timeouts, and added `client/src/lib/image-utils.ts` (`convertImageToWebP`).
- **Phase 2 (Security)**: Added `server/src/utils/rls-isolation.test.ts` (2-account tenant isolation test), `csrfProtectionMiddleware`, `heavyOperationRateLimiter` on `/api/ai`, `/api/generator`, `/api/import`, `validateUploadMetadata`, and `verifyWebhookSignatureMiddleware`.
- **Phase 3 (UI/UX & Micro-interactions)**: Re-exported all 10 micro-interactions under `client/src/components/motion/index.ts`, added system-aware `ThemeToggle` (`light` / `dark` / `system`) in `ProfileMenu`, `SectionErrorBoundary`, `SkeletonHandoff`, `AnimatedNumber` (`tabular-nums`), and scroll restoration.
- **Phase 4 (Reliability & Observability)**: Added `server/src/config/tracing.ts` (`OTEL_ENABLED`), `/health/ready` (DB + Redis + Solver checks), structured JSON logs & P95 latency tracking, `.env.staging.example`, `scripts/load-test.js`, and `docs/ROLLBACK_RUNBOOK.md`.
- **Phase 5 (Scalability)**: Added `server/src/utils/job-queue.ts` (concurrency/backpressure, exponential backoff + jitter, DLQ), `server/src/middleware/idempotency.middleware.ts`, `server/src/utils/object-storage.ts`, `infra/nginx-load-balancer.conf`, and `infra/SCALABILITY_BLUEPRINT.md`.
