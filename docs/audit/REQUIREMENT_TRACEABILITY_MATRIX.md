# Requirement Traceability Matrix (PRD v1.0)

> Re-verified against code: 2026-12-29

**Source PRD:** `Official Product Requirement.md` (v1.0)
**Status Values:** `VERIFIED COMPLETE` | `PARTIALLY IMPLEMENTED` | `UI ONLY` | `BACKEND ONLY` | `NOT IMPLEMENTED` | `NOT VERIFIED` | `BLOCKED` | `PRD AMBIGUITY`

| Req ID | PRD Sec | Feature | Frontend Files | Backend Files | DB Objects | Test IDs | Status |
|---|---|---|---|---|---|---|---|
| TENANT-001 | A1 | Multi-school creation & switching | `CreateSchool.tsx`, `school-context.tsx` | `schools/*.ts`, `school-scope.ts` | `School`, `SchoolMembership`, `Invitation` | `T-SRV-04` | `VERIFIED COMPLETE` |
| TENANT-002 | A1 | Tenant isolation across all APIs | `lib/api.ts` (`X-School-Id`) | `schools`, `departments`, `holidays`, `teacher-leaves` | `schoolId` cols | `T-SEC-01` | `PARTIALLY IMPLEMENTED` |
| TENANT-003 | A1 | Multi-campus support | — | — | — | — | `NOT IMPLEMENTED` |
| TENANT-004 | A2 | School profile & settings | `Settings.tsx` | `settings/*.ts` | `SchoolSettings` | `T-SRV-01` | `VERIFIED COMPLETE` |
| TENANT-005 | A2 | Subscription & plan management | — | — | — | — | `NOT IMPLEMENTED` |
| TENANT-006 | A3 | Per-school configurable module toggles | — | — | — | — | `PARTIALLY IMPLEMENTED` |
| AUTH-001 | B2 | Email/password login (Argon2 + JWT) | `Login.tsx`, `Register.tsx` | `auth/auth.*.ts`, `password.service.ts` | `User`, `RefreshToken` | `T-SRV-02` | `VERIFIED COMPLETE` |
| AUTH-002 | B2 | Google OAuth 2.0 login | `GoogleAuthCallback.tsx` | `auth/google-*.ts` | `User.googleId` | `T-SRV-03` | `VERIFIED COMPLETE` |
| AUTH-003 | B2 | Refresh token rotation & logout | `auth-storage.ts` | `auth/token.service.ts`, `auth.service.ts` | `RefreshToken` | `T-SRV-02` | `VERIFIED COMPLETE` |
| AUTH-004 | B2 | Password reset workflow | — | — | — | — | `NOT IMPLEMENTED` |
| AUTH-005 | B2 | Multi-factor authentication (MFA) | — | — | — | — | `NOT IMPLEMENTED` |
| AUTH-006 | B2 | Device/session management & login logs | — | — | `AuditLog` (partial) | — | `PARTIALLY IMPLEMENTED` |
| RBAC-001 | B1 | Principal/VP distinct default read-only role | — | `auth.middleware.ts` | `enum UserRole` | — | `NOT IMPLEMENTED` |
| RBAC-002 | B3 | Per-user/module checkbox matrix UI + storage | `RbacMatrix.tsx` | `rbac/rbac.routes.ts` | `RbacOverride` | `T-BLD-01` | `PARTIALLY IMPLEMENTED` |
| RBAC-003 | B4-B7 | Backend enforcement of RBAC overrides & Deny/Inherit | — | `auth.middleware.ts` | `RbacOverride` | — | `PARTIALLY IMPLEMENTED` |
| ACAD-001 | C1 | Academic year CRUD (dates, active flag) | `AcademicYears.tsx` | `academic-years/academic-years.routes.ts` | `AcademicYear` | `T-BLD-01` | `PARTIALLY IMPLEMENTED` |
| ACAD-002 | C2 | Separate Section entity & Class->Section drill-down | `Classes.tsx`, `ClassDetails.tsx` | `classes/*.ts` | `Class` (flat string) | `T-BLD-01` | `PARTIALLY IMPLEMENTED` |
| ACAD-003 | C3 | Subject CRUD | `Subjects.tsx` | `subjects/*.ts` | `Subject` | `T-BLD-01` | `VERIFIED COMPLETE` |
| ACAD-004 | C3-C4 | Subject categories & difficulty weights | — | — | `Subject` (shortCode only) | — | `NOT IMPLEMENTED` |
| ACAD-005 | C5 | Weekly subject quotas (min/target/exact) | — | `subject-allocations/*.ts` | `SubjectAllocation` | — | `BACKEND ONLY` |
| ACAD-006 | C6 | Student groups & elective baskets | — | — | — | — | `NOT IMPLEMENTED` |
| ACAD-007 | C6 | Third-language / optional subjects | — | — | — | — | `NOT IMPLEMENTED` |
| ACAD-008 | C7 | Departments managed entity | `Departments.tsx` | `departments/departments.routes.ts` | `Department` | `T-BLD-01` | `PARTIALLY IMPLEMENTED` |
| BELL-001 | D1 | Named bell schedules (Regular/Summer/Winter/Half/Exam) | `BellSchedules.tsx` | `bell-schedules/*.ts` | `BellSchedule`, `BellTimeBlock` | `T-BLD-01` | `VERIFIED COMPLETE` |
| BELL-002 | D2 | Time blocks CRUD (start/end/type) | `TimeSlots.tsx` | `timeslots/*.ts` | `TimeSlot` | `T-SRV-05` | `PARTIALLY IMPLEMENTED` |
| BELL-003 | D4 | Shift management (Morning/Afternoon/Evening) | — | — | — | — | `NOT IMPLEMENTED` |
| BELL-004 | D5 | Multi-week A/B rotation | — | — | — | — | `NOT IMPLEMENTED` |
| BELL-005 | D5 | Alternate Saturday rules | — | — | — | — | `NOT IMPLEMENTED` |
| BELL-006 | D1 | Day-specific bell schedule variants | — | — | — | — | `NOT IMPLEMENTED` |
| TEACH-001 | E1 | Teacher CRUD with DataGrid | `Teachers.tsx` | `teachers/*.ts` | `Teacher` | `T-BLD-01` | `VERIFIED COMPLETE` |
| TEACH-002 | E1 | Dual teacher codes (`numericCode`, `alphaCode`) & WhatsApp | `Teachers.tsx` | `teachers/*.ts` | `Teacher` cols | `T-DB-01` | `VERIFIED COMPLETE` |
| TEACH-003 | E2 | Teacher workload limits (daily/weekly/consecutive) | — | — | — | — | `NOT IMPLEMENTED` |
| TEACH-004 | E3 | Teacher availability & protected prep periods | — | `teacher-availability/*.ts` | `TeacherAvailability` | — | `PARTIALLY IMPLEMENTED` |
| TEACH-005 | E3 | Teacher leave requests & approval workflow | `TeacherLeaves.tsx` | `teacher-leaves/*.ts` | `TeacherLeave` | `T-BLD-01` | `PARTIALLY IMPLEMENTED` |
| TEACH-006 | E1 | Grade/class eligibility ranges | — | — | — | — | `NOT IMPLEMENTED` |
| TEACH-007 | E3 | Preferred periods/days | — | — | — | — | `NOT IMPLEMENTED` |
| ROOM-001 | F1 | Room CRUD | `Rooms.tsx` | `rooms/*.ts` | `Room` | `T-BLD-01` | `VERIFIED COMPLETE` |
| ROOM-002 | F1 | Equipment tags & facilities | — | — | — | — | `NOT IMPLEMENTED` |
| ROOM-003 | F1 | Room maintenance / unavailability blocks | — | — | — | — | `NOT IMPLEMENTED` |
| ROOM-004 | F2 | Lab-subject compatibility rules | — | `conflicts.service.ts` (partial) | `Room.roomType` | — | `PARTIALLY IMPLEMENTED` |
| ROOM-005 | F4 | Shared campus resources (grounds/auditorium) | — | — | — | — | `NOT IMPLEMENTED` |
| CONST-001 | G1 | Admin-configurable Constraint Registry | — | — | — | — | `NOT IMPLEMENTED` |
| CONST-002 | G4 | Configurable optimization weights | — | — | — | — | `NOT IMPLEMENTED` |
| CONST-003 | G5 | Independent conflict validation engine | `Schedule.tsx` | `schedules/conflicts.service.ts` | `Schedule` | `T-SRV-06` | `PARTIALLY IMPLEMENTED` |
| SOLVER-001 | H4 | FastAPI + Google OR-Tools CP-SAT service | — | `generator.service.ts`, `solver/main.py` | — | `T-BLK-01` | `BLOCKED` |
| SOLVER-002 | H1 | Whole-school generation UI wired to solver | — | `generator.routes.ts` | — | — | `BACKEND ONLY` |
| SOLVER-003 | H2 | Advanced hard/soft constraints (consecutive/morning/lab) | — | `solver/main.py` (basic only) | — | — | `PARTIALLY IMPLEMENTED` |
| SOLVER-004 | H1 | Selective regeneration by class/section/dept | — | — | — | — | `NOT IMPLEMENTED` |
| SOLVER-005 | H3 | Multiple alternative generation & ranking | — | — | — | — | `NOT IMPLEMENTED` |
| SOLVER-006 | H5 | Infeasibility diagnostics UI | — | `solver/main.py` (basic) | — | — | `PARTIALLY IMPLEMENTED` |
| SOLVER-007 | H2 | Double/triple consecutive lab block scheduling | — | — | — | — | `NOT IMPLEMENTED` |
| WL-001 | I1 | Soft constraint: <=1 lecture/subject/day | — | `solver/main.py` | — | — | `PARTIALLY IMPLEMENTED` |
| WL-002 | I2-I4 | Difficulty-weighted Student Workload Balance Score | — | — | — | — | `NOT IMPLEMENTED` |
| WL-003 | I5-I6 | Elective-group workload balancing | — | — | — | — | `NOT IMPLEMENTED` |
| TT-001 | J | Schedule CRUD & FullCalendar view | `Schedule.tsx` | `schedules/*.ts` | `Schedule` | `T-SRV-06` | `VERIFIED COMPLETE` |
| TT-002 | J | Drag-and-drop rescheduling persisted to DB | `Schedule.tsx` | `schedules/*.ts` | `Schedule` | — | `PARTIALLY IMPLEMENTED` |
| TT-003 | J | Undo/redo & preview before commit | — | — | — | — | `NOT IMPLEMENTED` |
| TT-004 | J | Session locking UI & solver respect | — | — | — | — | `NOT IMPLEMENTED` |
| TT-005 | T | Timetable versioning lifecycle (Draft/Published/Archived) | `Schedule.tsx` | `timetable-versions/*.ts` | `TimetableVersion` | `T-BLD-01` | `PARTIALLY IMPLEMENTED` |
| TT-006 | T | Version comparison UI | — | `timetable-versions/*.ts` | `TimetableVersion` | — | `PARTIALLY IMPLEMENTED` |
| REPAIR-001 | K1-K2 | Minimum-disruption repair (freeze/score/diff) | — | `generator.routes.ts` (stub alias) | — | — | `NOT IMPLEMENTED` |
| REPAIR-002 | K3 | Repair disruption metrics & approval | — | — | — | — | `NOT IMPLEMENTED` |
| SUB-001 | L1 | Absence recording & batch upload | `Absences.tsx` | `teacher-absences/*.ts` | `TeacherAbsence`, `AbsenceUploadBatch` | `T-BLD-01` | `PARTIALLY IMPLEMENTED` |
| SUB-002 | L2 | Qualified substitute ranking | `Substitutions.tsx` | `substitutions/*.ts` | `Substitution` | `T-BLD-01` | `VERIFIED COMPLETE` |
| SUB-003 | L2 | Historical substitution fairness (week/month/term/year) | — | `substitutions.service.ts` (partial) | `Substitution` | — | `PARTIALLY IMPLEMENTED` |
| SUB-004 | L3 | One-tap approve-and-notify | — | — | — | — | `NOT IMPLEMENTED` |
| SUB-005 | L3 | Substitute accept/decline portal | — | — | — | — | `NOT IMPLEMENTED` |
| EXTRA-001 | M1-M3 | Extra lecture requests CRUD & approval | `ExtraLectures.tsx` | `extra-lectures/*.ts` | `ExtraLectureRequest` | `T-BLD-01` | `VERIFIED COMPLETE` |
| EXTRA-002 | M2 | Feasibility validation on extra lecture approval | — | — | — | — | `NOT IMPLEMENTED` |
| EXTRA-003 | M3 | Auto-insert approved extra lecture into timetable | — | — | — | — | `NOT IMPLEMENTED` |
| SYLL-001 | N1 | Syllabus progress tracking CRUD | `SyllabusProgress.tsx` | `syllabus/*.ts` | `SyllabusProgress` | `T-BLD-01` | `PARTIALLY IMPLEMENTED` |
| SYLL-002 | N2-N3 | Expected vs actual & AI extra-lecture recs | — | — | — | — | `NOT IMPLEMENTED` |
| CAL-001 | O | Holidays & school events CRUD | `SchoolCalendar.tsx` | `holidays/*.ts` | `SchoolHoliday` | `T-BLD-01` | `PARTIALLY IMPLEMENTED` |
| CAL-002 | O | Day-order overrides (Sat -> Mon timetable) | `SchoolCalendar.tsx` | `calendar/*.ts` | `CalendarOverride` | `T-BLD-01` | `PARTIALLY IMPLEMENTED` |
| CAL-003 | O | Special schedules triggered by calendar | — | — | — | — | `NOT IMPLEMENTED` |
| PORTAL-001 | P | Teacher dashboard & personal requests | `Dashboard.tsx`, `MyRequests.tsx` | `schedule-requests/*.ts` | `ScheduleRequest` | `T-SRV-07` | `PARTIALLY IMPLEMENTED` |
| PORTAL-002 | Q | Student timetable read-only view | `StudentPortal.tsx` | `schedules/*.ts` | `Schedule` | `T-BLD-01` | `UI ONLY` |
| PORTAL-003 | Q | Student & Parent DB models + auth scope | — | — | — | — | `NOT IMPLEMENTED` |
| PORTAL-004 | P | Teacher availability self-service UI | — | `teacher-availability/*.ts` | `TeacherAvailability` | — | `PARTIALLY IMPLEMENTED` |
| RPT-001 | R1-R2 | Analytics dashboard & workload reports | `Analytics.tsx`, `Reports.tsx` | `analytics/*.ts`, `reports/*.ts` | `Schedule`, `Teacher`, `Room` | `T-BLD-01` | `VERIFIED COMPLETE` |
| RPT-002 | R3 | CSV export (teacher workload) | `Reports.tsx` | — | — | `T-BLD-01` | `PARTIALLY IMPLEMENTED` |
| RPT-003 | R3-R4 | PDF (A4/A3), Excel, PNG, ICS exports | — | — | — | — | `NOT IMPLEMENTED` |
| RPT-004 | R2 | Term-level instructional hours audit | — | — | — | — | `NOT IMPLEMENTED` |
| NOTIF-001 | S | In-app notifications + Socket.IO | `Notifications.tsx` | `notifications/*.ts`, `config/socket.ts` | `Notification` | `T-BLD-01` | `PARTIALLY IMPLEMENTED` |
| NOTIF-002 | S | Email (SMTP) real delivery | — | `delivery.service.ts` (fake placeholder) | `NotificationDeliveryLog` (unused) | — | `NOT IMPLEMENTED` |
| NOTIF-003 | S | WhatsApp Business Cloud API delivery | — | `delivery.service.ts` | `NotificationDeliveryLog` (unused) | `T-BLK-02` | `BLOCKED` |
| NOTIF-004 | S | Transactional outbox & retries (BullMQ) | — | — | `NotificationOutbox` (unused) | — | `NOT IMPLEMENTED` |
| NOTIF-005 | S | Web push & notification templates/prefs UI | — | — | — | — | `NOT IMPLEMENTED` |
| AI-001 | U1-U2 | AI Assistant chat UI + Ollama gateway | `AiAssistant.tsx` | `ai/ai.routes.ts`, `ai.service.ts` | — | `T-BLK-03` | `BLOCKED` |
| AI-002 | U2-U3 | AI tool calling & approval workflow | — | — | — | — | `NOT IMPLEMENTED` |
| AI-003 | V | AI timetable quality auditor | — | — | — | — | `NOT IMPLEMENTED` |
| AI-004 | W | Scenario simulation / digital twin | — | — | — | — | `NOT IMPLEMENTED` |
| AI-005 | X-Z | AI substitution/syllabus/explainability | — | — | — | — | `PARTIALLY IMPLEMENTED` |
| ADV-001 | AA | Exam timetable scheduling | — | `exams/exams.routes.ts` | `ExamSchedule` | `T-BLD-01` | `BACKEND ONLY` |
| ADV-002 | AB | Break supervision & duty allocation | — | `duties/duties.routes.ts` | `DutyAllocation` | `T-BLD-01` | `BACKEND ONLY` |
| ADV-003 | AJ | Timetable Health Index | — | `health/health-index.routes.ts` | `Schedule`, `ScheduleRequest` | `T-BLD-01` | `BACKEND ONLY` |
| ADV-004 | AG | Installable PWA & offline read-only shell | `manifest.webmanifest`, `sw.js` | — | — | `T-BLD-01` | `UI ONLY` |
| ADV-005 | AC-AF,AH,AK-AP | Course choice, campus flow, bulk import, swap, wizard | — | — | — | — | `NOT IMPLEMENTED` |
| NFR-001 | VII.1 | Redis + BullMQ background jobs | — | — | — | — | `NOT IMPLEMENTED` |
| NFR-002 | VII.3 | Auth security (Argon2, Helmet, CORS, auth rate-limit) | — | `app.ts`, `auth.rate-limit.ts` | `User`, `RefreshToken` | `T-SRV-01` | `VERIFIED COMPLETE` |
| NFR-003 | VII.3 | Global rate limiting & structured logging | — | `logging.middleware.ts` | — | — | `PARTIALLY IMPLEMENTED` |
| NFR-004 | VII.5 | Build/typecheck/unit test baseline | `client/tsconfig.json` | `server/tsconfig.json` | `schema.prisma` | `T-BLD-01` | `VERIFIED COMPLETE` |
| NFR-005 | VII.7 | Automated MySQL daily backups & restore testing | — | — | — | — | `NOT IMPLEMENTED` |
| NFR-006 | VII.4 | Live runtime verification of external services | — | — | — | — | `NOT VERIFIED` |
| NFR-007 | VII.1 | Large-school perf benchmark (40-100+ sections) | — | — | — | — | `NOT VERIFIED` |
| AMBIG-001 | VIII-IX | Teacher code scope & ORM/SLA ambiguity | — | — | `Teacher.numericCode` | — | `PRD AMBIGUITY` |

## Re-verification (2026-12-29)

Re-checked against current source by **static inspection** (tests not executed in this pass).

- **Status upgraded this pass:** `SUB-002` (L2 substitute ranking) and `EXTRA-001` (M1-M3 extra-lecture CRUD & approval) changed `PARTIALLY IMPLEMENTED` → `VERIFIED COMPLETE`.
- **Confirmed REAL (previously risk of stub):** `analytics/*` (`RPT-001`, incl. `substitution-fairness`), `reports/*`, `substitutions/*` (ranking/suggest/assign), `bell-schedules/*` (`BELL-001`), `syllabus/*`, `teacher-leaves/*`, `academic-years/*`, `departments/*`, and the `timetable-versions/*` backend state machine (`TT-005` remains `PARTIALLY IMPLEMENTED` — backend real, **no UI**).
- **Still open (unchanged):** `TENANT-002` (cross-tenant `PUT`/`DELETE` not school-scoped), `RBAC-002`/`RBAC-003` (overrides stored, **not enforced**), `TT-002` (`Schedule.tsx` FullCalendar `editable={false}`), `REPAIR-001` (`/generator/repair` still a fake alias), `SOLVER-001` (no solver auth, runtime unverified), `NOTIF-002` (email stub), `NOTIF-003` (WhatsApp real but unwired), `NOTIF-004` (`NotificationOutbox` unused), `SUB-001` (absence bulk upload / `AbsenceUploadBatch` unused), `RPT-003`, plus all pending advanced/AI/portal items.
- **Note:** the numeric bucket totals in `AUDIT_PROGRESS.md` / `IMPLEMENTATION_AUDIT_REPORT.md` reflect the original baseline and do **not** include the two upgrades above.
