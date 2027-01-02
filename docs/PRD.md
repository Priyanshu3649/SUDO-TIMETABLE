# Product Requirements Document

## AI-Powered Intelligent School Timetabling and Academic Operations Platform

**Document version:** 1.2 — Consolidated from Official Product Requirement.md + Chatgpt.md  
**Status:** Living document — update after every phase  
**Database:** MySQL 8  
**Platform:** Multi-tenant Progressive Web Application  
**Last updated:** 2026-12-31

> Status verified against code: 2026-12-31 (static inspection of `server/src`, `client/src`, `solver/main.py`, `server/prisma/schema.prisma`)

---

## 1. Product Vision

Build a comprehensive AI-integrated school timetable generation, optimization, and academic operations platform that adapts to different schools, educational structures, academic calendars, staffing models, and institutional policies.

The platform must do significantly more than generate a weekly timetable. It must continuously help schools:

1. Generate academically balanced, conflict-free timetables.
2. Optimize student learning schedules and teacher workloads.
3. Manage teachers, students, classes, subjects, sections, rooms, and laboratories.
4. Configure school-specific rules without changing application code.
5. Handle teacher absences, substitutions, and additional lecture requests.
6. Track syllabus completion and identify academic scheduling requirements.
7. Repair existing timetables when real-world circumstances change.
8. Simulate proposed changes before applying them.
9. Use AI to understand administrative instructions and recommend operational decisions.
10. Maintain complete control over user access, permissions, approvals, and publishing.

### 1.1 Product Philosophy

- **Student-centric:** A technically valid timetable must also be balanced and manageable for students.
- **Teacher-aware:** Workload, availability, subject eligibility, and preferences must be considered.
- **Constraint-driven:** Hard rules must never be violated in a published timetable.
- **AI-assisted, not AI-dependent:** AI enhances decisions; deterministic scheduling validation is never bypassed.
- **Configurable by design:** Different schools use different rules without requiring separate deployments.

### 1.2 Target Customers

**Primary:** Private schools, CBSE-affiliated schools, ICSE schools, state-board schools, senior secondary schools, schools with multiple sections and shifts, large institutions with laboratories and elective subjects.

**Future:** Coaching institutes, junior colleges, vocational and training institutions, universities, multi-campus educational organizations.

---

## 2. User Roles

| Role                    | Description                                                          |
| ----------------------- | -------------------------------------------------------------------- |
| Platform Super Admin    | Cross-school platform administration                                 |
| School Admin            | Full control within a single school                                  |
| Principal / VP          | School-wide read-only by default + configurable approval permissions |
| Timetable Administrator | Manages timetable lifecycle                                          |
| Timetable Coordinator   | Manages designated sections                                          |
| Department Head         | Manages their department                                             |
| Teacher                 | Personal timetable, requests, substitutions                          |
| Student                 | Read-only personal timetable                                         |
| Parent                  | Read-only view of linked student timetable                           |
| Custom Roles            | School-defined roles                                                 |

---

## 3. Feature Inventory with Implementation Status

`[IMPLEMENTED]` = working in code. `[PARTIALLY IMPLEMENTED]` / `[PARTIAL]` = backend, UI, or workflow is incomplete. `[PENDING]` = not built.

### Implementation Status Summary (by requirement area)

| Area  | Scope                                                                                  | Implementation Status                                                                                                               |
| ----- | -------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| A     | Core Platform and Multi-Tenancy                                                        | Implemented (multi-campus, branding, module toggles, subscription pending; tenant write-scoping partial)                            |
| B     | Authentication, User Management, Dynamic RBAC                                          | Partial (auth + password reset + Google OAuth real; RBAC overrides now enforced on core master-data modules, not universal)         |
| C     | Academic Structure and School Configuration                                            | Partial (core CRUD + years/departments/sections/electives real; subject-allocation & teacher-assignment now UI-backed)              |
| D     | Bell Schedules, Time Blocks, Shift Management                                          | Partial (templates/blocks real; shifts, A/B rotation pending)                                                                       |
| E     | Teacher Management and Availability                                                    | Partial (CRUD real; availability backend-only; workload limits pending)                                                             |
| F     | Classroom and Resource Management                                                      | Partial (CRUD real; room-utilization + lab-aware/home-room generation real; lab admin UI pending; no floor field)                   |
| G     | Constraint Registry and Validation Engine                                              | Partial (hard constraints real incl. double-block, day-pinned sports, teacher max-consecutive; no configurable registry)            |
| H     | Automatic Generation and Optimization                                                  | Partial (dual-engine: OR-Tools CP-SAT + built-in TS fallback, results persisted; no job queue; `/generator/repair` route not wired) |
| I     | Student-Centric Workload Optimizer                                                     | Partial (one-lecture/day penalty real; scoring pending)                                                                             |
| J     | Manual Timetable Editor                                                                | Partial (custom grid editor with click-edit/swap/cancel + slot locking + conflict pre-check; no drag-drop, no inline highlight)     |
| K     | Minimum-Disruption Timetable Repair                                                    | Partial (solver `/repair` real with disruption score; `/generator/repair` route is an unwired alias)                                |
| L     | Substitution Management                                                                | Partial (ranking/assign/suggestions real; bulk upload pending)                                                                      |
| M     | Extra Lecture Requests                                                                 | Implemented (module + page + approve/reject + slot preference)                                                                      |
| N     | Syllabus Progress and Academic Planning                                                | Partial (progress tracking real; AI intelligence pending)                                                                           |
| O     | School Calendar and Special Operations                                                 | Partial (holidays + overrides real; special-day bell assignment pending)                                                            |
| P     | Teacher Portal                                                                         | Partial (personal timetable view + leave requests; availability self-service UI pending)                                            |
| Q     | Student and Parent Portals                                                             | Partial (Student/Parent models + read-only portals API + StudentPortal page; login flow & notifications pending)                    |
| R     | Reports, Analytics, and Exports                                                        | Partial (routes real; exports limited to CSV)                                                                                       |
| S     | Notifications and Communication                                                        | Partial (in-app + Socket.IO real; email/WhatsApp delivery + outbox worker real but no producers; webpush pending)                   |
| T     | Timetable Versioning and Governance                                                    | Partial (state machine + TimetableVersions UI + clone/restore real; generation integration/compare pending)                         |
| U–Z   | AI and Intelligence Features                                                           | Partial (Ollama gateway + chat UI + AI tool-calling real; auditor/simulator/explainability pending)                                 |
| AA–AP | Advanced & Optional Features (exams, duties, health-index, campus flow, collaboration) | Pending (exams/duties/health-index backends only; no UI)                                                                            |
| AG    | PWA and Mobile                                                                         | Implemented                                                                                                                         |
| AH    | Bulk Data Import                                                                       | Partial (schedule CSV only)                                                                                                         |
| UX    | Input components                                                                       | Implemented (all native `<select>` dropdowns replaced by ComboBox-backed typeahead/auto-suggest inputs)                             |

### PART A — Core Platform and Multi-Tenancy

| Feature                                                              | Status                                                                                                     |
| -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Multiple independent schools on a shared platform                    | [IMPLEMENTED]                                                                                              |
| School-specific data isolation (x-school-id header + tenant scoping) | [PARTIALLY IMPLEMENTED] — read paths scoped; some write paths (`PUT`/`DELETE`) not yet school-scoped       |
| School CRUD (create, update, suspend, deactivate)                    | [IMPLEMENTED]                                                                                              |
| School profile (name, address, board, timezone)                      | [PARTIALLY IMPLEMENTED]                                                                                    |
| School-specific configurations (school_settings table)               | [IMPLEMENTED]                                                                                              |
| School invitations (Invitation table, invite workflow)               | [IMPLEMENTED]                                                                                              |
| Multi-campus support                                                 | [PENDING]                                                                                                  |
| School-specific feature activation (module on/off)                   | [IMPLEMENTED] — runtime feature flags via `/api/settings/feature-flags` (`feature-flags.ts`)               |
| School-specific branding                                             | [PENDING]                                                                                                  |
| Cross-school super-admin management                                  | [PARTIALLY IMPLEMENTED] — `SuperAdmin`/`PlatformAdmin` roles + `requireSuperAdmin` guard + `Platform` page |
| Subscription and plan management                                     | [PENDING]                                                                                                  |

### PART B — Authentication, User Management, and Dynamic RBAC

| Feature                                                                                                                                  | Status                                                                                                                                                                                        |
| ---------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Email/password registration and login (Argon2 hashing)                                                                                   | [IMPLEMENTED]                                                                                                                                                                                 |
| Google OAuth 2.0 login                                                                                                                   | [IMPLEMENTED] — restricted to accounts with a `SchoolMembership` or school-scoped teacher profile (`403 NOT_INSTITUTION_MEMBER` for unknown/non-member identities; platform admins exempt)    |
| JWT access tokens (15 min) + refresh token rotation (7 days)                                                                             | [IMPLEMENTED]                                                                                                                                                                                 |
| Invitation-based registration                                                                                                            | [IMPLEMENTED]                                                                                                                                                                                 |
| Session logout and token invalidation                                                                                                    | [IMPLEMENTED]                                                                                                                                                                                 |
| School membership (SchoolMembership table, role field)                                                                                   | [IMPLEMENTED]                                                                                                                                                                                 |
| Basic roles enforced in auth guards (ADMIN, TEACHER; enum also has Principal, VicePrincipal, SuperAdmin, PlatformAdmin, Student, Parent) | [IMPLEMENTED]                                                                                                                                                                                 |
| Principal / VP role with default read-only + configurable approval permissions                                                           | [PARTIALLY IMPLEMENTED] — `Principal`/`VicePrincipal` roles + `requireLeadership`/`requireApprover` guards; configurable approval scope partial                                               |
| Dynamic granular permission matrix (module × action checkboxes)                                                                          | [PARTIALLY IMPLEMENTED] — RbacMatrix page + `RbacOverride` + `/rbac/overrides` API + `requirePermission` middleware (tri-state Allow/Deny/Inherit); enforced on core master-data modules only |
| Permission inheritance (role defaults + user-level overrides + explicit Deny)                                                            | [PARTIALLY IMPLEMENTED] — Allow/Deny/Inherit evaluated in `permission.middleware.ts`; not applied to all modules                                                                              |
| Bulk permission updates / copy from another user                                                                                         | [IMPLEMENTED] — `POST /api/rbac/copy` (`fromUserId` → `toUserId`)                                                                                                                             |
| Dynamic menu visibility per user (admin controls which menus appear)                                                                     | [PENDING] — nav is hardcoded per role (nav-config.ts)                                                                                                                                         |
| Data-scope restrictions (teacher sees only assigned classes, etc.)                                                                       | [IMPLEMENTED] — teacher-scoped queries across schedules, leaves, absences, teachers, analytics                                                                                                |
| Backend authorization on every protected API endpoint                                                                                    | [PARTIALLY IMPLEMENTED] — `requireAuth` + role guards on all; `requirePermission` on ~8 modules                                                                                               |
| Permission change audit log                                                                                                              | [PARTIALLY IMPLEMENTED]                                                                                                                                                                       |
| Multi-factor authentication                                                                                                              | [IMPLEMENTED] — Authenticator App (TOTP + 8 single-use backup codes) + toggleable Email/WhatsApp OTP                                                                                          |
| Password reset workflow                                                                                                                  | [IMPLEMENTED] — `/auth/forgot-password` + `/auth/reset-password` + `PasswordResetToken` model + ForgotPassword/ResetPassword pages                                                            |
| Account suspension and reactivation                                                                                                      | [IMPLEMENTED] — `PATCH /api/users/:id/status` (`isActive` toggle + refresh token revocation)                                                                                                  |

### PART C — Academic Structure and School Configuration

| Feature                                                                                       | Status                                                                                                                                                                                                                |
| --------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Class CRUD (name, section, academic year, stream/sub-stream, class teacher, games day/period) | [IMPLEMENTED]                                                                                                                                                                                                         |
| Section CRUD (basic)                                                                          | [IMPLEMENTED] — separate `Section` model + `sections` module (capacity, classTeacherId, roomNumber)                                                                                                                   |
| Class → Section hierarchical navigation                                                       | [PARTIALLY IMPLEMENTED] — `ClassDetails` lists sections (read-only; no section CRUD UI)                                                                                                                               |
| Homeroom assignment                                                                           | [PARTIALLY IMPLEMENTED] — `Section.classTeacherId`                                                                                                                                                                    |
| Subject CRUD (name, short code, color, category, max concurrent classes)                      | [IMPLEMENTED]                                                                                                                                                                                                         |
| Subject codes, department mapping, category                                                   | [PARTIALLY IMPLEMENTED] — shortCode + color exist                                                                                                                                                                     |
| Subject weekly quota modes: min / target / max / exact                                        | [IMPLEMENTED] — `SubjectAllocation` module + SubjectAllocations page                                                                                                                                                  |
| Subject double period configuration                                                           | [IMPLEMENTED] — sports/lab lectures forced to consecutive double blocks (`requiresDouble`); `requiresTriple` flag present                                                                                             |
| Subject grade/class eligibility range (min class, max class)                                  | [PENDING]                                                                                                                                                                                                             |
| Elective groups / student split groups                                                        | [PARTIALLY IMPLEMENTED] — `StudentGroup` + `ElectiveBasket` models/modules, `ElectiveBasketsPage` CRUD UI, and same-slot multi-room/teacher basket placement during generation; student-level choice tracking pending |
| Third-language configuration                                                                  | [PENDING]                                                                                                                                                                                                             |
| Teacher-subject assignment                                                                    | [IMPLEMENTED] — `TeacherAssignment` module + TeacherAssignments page + nav link                                                                                                                                       |
| Teacher grade eligibility (qualified to teach Physics only for Classes 9–12)                  | [PENDING]                                                                                                                                                                                                             |
| Academic years (create, activate, archive)                                                    | [IMPLEMENTED] — AcademicYear module + page                                                                                                                                                                            |
| Term / semester divisions                                                                     | [PENDING]                                                                                                                                                                                                             |

### PART D — Bell Schedules, Time Blocks, and Shift Management

| Feature                                                                         | Status                                                                                       |
| ------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| TimeSlot CRUD (slotType, isBreak, sortOrder, startTime, endTime)                | [IMPLEMENTED]                                                                                |
| Bell schedule named templates (regular / summer / winter / half-day / exam-day) | [IMPLEMENTED] — BellSchedule module + page (clone, reorder, auto-duration, isDefault)        |
| Different bell schedules for different days / shifts / classes                  | [PARTIALLY IMPLEMENTED] — `applicableDays` on BellSchedule; no shifts                        |
| Alternate Saturday patterns (every, alternate, 1st/3rd, 2nd/4th, custom)        | [PENDING]                                                                                    |
| Temporary day-order overrides (run Monday timetable on Saturday)                | [PARTIALLY IMPLEMENTED] — CalendarOverride `followDayOfWeek`                                 |
| A/B week and multi-week rotation                                                | [PENDING]                                                                                    |
| Shift management (morning, afternoon, evening, custom)                          | [PENDING]                                                                                    |
| Prevent overlapping time blocks                                                 | [IMPLEMENTED] — `assertNoTimeBlockOverlap` on create & update in `bell-schedules.service.ts` |
| Prevent teaching assignments during breaks                                      | [IMPLEMENTED] — BreakPeriod conflict check                                                   |

### PART E — Teacher Management and Availability

| Feature                                                                 | Status                                                                                             |
| ----------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Teacher CRUD (name, email, school scope)                                | [IMPLEMENTED]                                                                                      |
| numericCode field (CHAR 3, exactly 3 digits, leading zeros preserved)   | [IMPLEMENTED]                                                                                      |
| alphaCode field (CHAR 3, exactly 3 alphabetic characters)               | [IMPLEMENTED]                                                                                      |
| whatsappNumber field                                                    | [IMPLEMENTED]                                                                                      |
| Teacher → User 1:1 link                                                 | [IMPLEMENTED]                                                                                      |
| Teacher management full CRUD with YatraSathi DataGrid                   | [IMPLEMENTED]                                                                                      |
| Teacher grade eligibility                                               | [PENDING]                                                                                          |
| Protected teacher preparation periods (not substitutable free slots)    | [PARTIALLY IMPLEMENTED] — TeacherAvailability has `isProtected`; not enforced                      |
| Teacher leave / absence recording (full-day, half-day, period-specific) | [IMPLEMENTED] — teacher-absences + teacher-leaves modules + pages                                  |
| Teacher workload limits (max daily, max weekly, max consecutive)        | [PENDING]                                                                                          |
| Teacher availability submission by teacher                              | [PARTIALLY IMPLEMENTED] — teacher-availability backend only, no UI                                 |
| Teacher portal (personal timetable, workload, leave, substitution view) | [IMPLEMENTED] — role-scoped Dashboard, Interactive Grid, Schedule, My Requests, and Leave Requests |

### PART F — Classroom and Resource Management

| Feature                                               | Status                                                                                                                                 |
| ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Room CRUD (basic: name, school scope)                 | [IMPLEMENTED]                                                                                                                          |
| Room type, capacity, building, max concurrent classes | [PARTIALLY IMPLEMENTED] — roomType, capacity, building, maxConcurrentClasses exist; no floor                                           |
| Laboratory management                                 | [PARTIALLY IMPLEMENTED] — lab rooms typed via `Room.roomType`; generator resolves lab rooms per lab subject; no dedicated lab admin UI |
| Room utilization reports                              | [IMPLEMENTED] — analytics + reports room-utilization                                                                                   |
| Automatic room assignment during generation           | [IMPLEMENTED] — generator assigns home rooms (by class/capacity) and lab rooms, and persists `roomId`                                  |
| Room collision prevention (hard constraint in solver) | [IMPLEMENTED]                                                                                                                          |

### PART G — Constraint Registry and Validation Engine

| Feature                                                                           | Status                                                                                                                                                                   |
| --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Hard constraint: teacher cannot teach two classes simultaneously                  | [IMPLEMENTED]                                                                                                                                                            |
| Hard constraint: class cannot attend two lectures simultaneously                  | [IMPLEMENTED]                                                                                                                                                            |
| Hard constraint: room cannot host two incompatible sessions simultaneously        | [IMPLEMENTED]                                                                                                                                                            |
| Shared-resource concurrency caps (Library/Sports/labs via `maxConcurrentClasses`) | [IMPLEMENTED] — enforced in conflict checks, OR-Tools payload and post-generation validation                                                                             |
| Hard constraint: exact weekly period requirements                                 | [IMPLEMENTED]                                                                                                                                                            |
| Soft constraint: max 1 subject per day penalty                                    | [IMPLEMENTED]                                                                                                                                                            |
| Configurable constraint registry (enable/disable, weights)                        | [PENDING]                                                                                                                                                                |
| Infeasibility diagnostics (structured conflict messages)                          | [PARTIALLY IMPLEMENTED] — conflicts return 409 with structured details                                                                                                   |
| Independent validation layer                                                      | [PARTIALLY IMPLEMENTED] — pre-generation validation (400 `INFEASIBLE_CONSTRAINTS`) + post-generation re-validation (409 `CONSTRAINT_VIOLATION`) + `conflicts.service.ts` |
| Double period consecutive constraint (sports/lab)                                 | [IMPLEMENTED] — adjacency enforced in solver + pre/post-generation validation                                                                                            |
| Day-pinned subject constraint (sports Wednesday / Saturday)                       | [IMPLEMENTED] — `SubjectAllocation.allowedDays`, validated pre & post generation                                                                                         |

### PART H — Automatic Timetable Generation and Optimization

| Feature                                                                                                     | Status                                                                                                                                                                    |
| ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| OR-Tools CP-SAT solver microservice (solver/main.py)                                                        | [IMPLEMENTED]                                                                                                                                                             |
| POST /solve endpoint in solver                                                                              | [IMPLEMENTED]                                                                                                                                                             |
| Generator API bridge (generator.routes.ts → generator.service.ts → solver)                                  | [IMPLEMENTED]                                                                                                                                                             |
| Whole-school timetable generation                                                                           | [IMPLEMENTED] — `autoGenerate` persists results to the `Schedule` table (Prisma transaction)                                                                              |
| Dual-engine generation: OR-Tools CP-SAT primary + built-in deterministic fallback                           | [IMPLEMENTED] — `orToolsReachable()` health probe; TypeScript greedy fallback runs when solver is offline (`generator.service.ts`)                                        |
| Teacher/class/room clash detection (hard constraints enforced)                                              | [IMPLEMENTED]                                                                                                                                                             |
| Subject distribution soft constraint                                                                        | [IMPLEMENTED]                                                                                                                                                             |
| Infeasible problem diagnostic response                                                                      | [IMPLEMENTED] — solver returns structured `diagnostics`; pre-generation returns 400 `INFEASIBLE_CONSTRAINTS`                                                              |
| Multiple alternative timetable generation                                                                   | [PENDING]                                                                                                                                                                 |
| Selective generation (around locked sessions)                                                               | [PARTIALLY IMPLEMENTED] — `preserveLocked` respected during generation; no per-session selection UI                                                                       |
| Timetable versioning 6-state lifecycle (Draft / Generated / Under Review / Approved / Published / Archived) | [PARTIALLY IMPLEMENTED] — backend state machine + `timetable-versions` module + `TimetableVersions` page + `PendingApprovals`; auto-version integration & compare pending |
| Solver time-limit configuration                                                                             | [PARTIALLY IMPLEMENTED] — `maxTimeSeconds` on request                                                                                                                     |
| Generation options dialog (first-period class teacher / games periods / elective baskets)                   | [IMPLEMENTED] — `InteractiveTimetable` options dialog → `autoGenerateSchema` flags                                                                                        |
| First-period class-teacher priority                                                                         | [IMPLEMENTED] — pins `Class.classTeacherId` to period 1 each requested day; conflicts reported as diagnostics                                                             |
| Per-class games period (shareable slot)                                                                     | [IMPLEMENTED] — `Class.gamesDayOfWeek`/`gamesPeriodNumber`; multiple classes may share the games slot                                                                     |
| Elective basket same-slot placement                                                                         | [IMPLEMENTED] — all basket subjects of a class placed in the same slot across different teachers/rooms; partial placements reported as diagnostics                        |
| Background job queue for generation (Redis + BullMQ)                                                        | [PENDING]                                                                                                                                                                 |

### PART I — Student-Centric Workload Optimizer

| Feature                                                 | Status        |
| ------------------------------------------------------- | ------------- |
| Soft constraint: prefer one lecture per subject per day | [IMPLEMENTED] |
| Subject difficulty-weighted daily workload balance      | [PENDING]     |
| Weekly subject distribution scoring                     | [PENDING]     |
| Student workload balance score (explainable)            | [PENDING]     |

### PART J — Manual Timetable Editor

| Feature                                                                                              | Status                                                                                                                                               |
| ---------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Weekly timetable grid (custom Mon–Sun grid: `Schedule.tsx` + `InteractiveTimetable.tsx`)             | [IMPLEMENTED] — custom grid, not FullCalendar                                                                                                        |
| Interactive lecture editor (click cell → edit subject/teacher/room, atomic swap, cancel-with-reason) | [IMPLEMENTED] — `InteractiveTimetable` page + `/available-subjects`, `/swap`, `/:id/cancel` endpoints                                                |
| Smart subject filtering (allocation + teacher assignment + time-interval availability)               | [IMPLEMENTED] — `/api/schedules/available-subjects`                                                                                                  |
| CSV export                                                                                           | [IMPLEMENTED]                                                                                                                                        |
| Print timetable                                                                                      | [IMPLEMENTED] — `schedule-print.ts` + `window.print()`                                                                                               |
| Interactive drag-and-drop timetable editing                                                          | [PENDING] — editing is click/modal-based, not drag-and-drop                                                                                          |
| View mode vs. edit mode                                                                              | [PARTIALLY IMPLEMENTED] — InteractiveTimetable has Edit/Swap/Cancel modes; global view/edit toggle pending                                           |
| Slot locking                                                                                         | [IMPLEMENTED] — `Schedule.isLocked`; enforced in cancel/swap (409 `SCHEDULE_LOCKED`) and preserved during generation                                 |
| Timetable version comparison                                                                         | [PENDING]                                                                                                                                            |
| Real-time conflict checking during manual edit                                                       | [IMPLEMENTED] — teacher-clash pre-check on schedule create/update/swap (409)                                                                         |
| Conflict highlighting in editor                                                                      | [PARTIALLY IMPLEMENTED] — conflicts surfaced via toast/409, no inline cell highlighting                                                              |
| Cell display: subject, teacher name + 3-char code, lab vs theory coding                              | [IMPLEMENTED] — `InteractiveTimetable` cells show subject name, teacher `alphaCode`/`numericCode` chip, `LAB` badge + orange accent for lab subjects |
| ScheduleRequest approval workflow (Pending / Approved / Rejected)                                    | [IMPLEMENTED] — schedule-requests module + PendingApprovals/RequestDetails pages                                                                     |

### PART K — Minimum-Disruption Timetable Repair

| Feature                                      | Status                                                                                                                                                        |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Identify affected entries, freeze unaffected | [PARTIALLY IMPLEMENTED] — solver `/repair` matches affected vs. frozen sessions; no teacher-facing UI                                                         |
| Incremental re-optimization                  | [PARTIALLY IMPLEMENTED] — solver `/repair` endpoint real + `generator.service.repair()` real; HTTP route `/generator/repair` is an unwired alias of `solve()` |
| Disruption score calculation                 | [IMPLEMENTED] — solver `/repair` returns `disruption_score` (count of moved sessions), minimising disruption                                                  |
| Compare original vs. repaired timetable      | [PENDING]                                                                                                                                                     |
| Repair approval workflow                     | [PENDING]                                                                                                                                                     |

### PART L — Substitution Management

| Feature                                                                                | Status                                                                                                                                             |
| -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Teacher absence recording (full-day, half-day, period-specific)                        | [IMPLEMENTED]                                                                                                                                      |
| Substitute candidate ranking (subject match, availability, workload, fairness history) | [IMPLEMENTED]                                                                                                                                      |
| Substitution approval workflow                                                         | [PARTIALLY IMPLEMENTED] — assign workflow real; formal approval partial                                                                            |
| Substitution fairness tracking (week / month / term / year counts)                     | [IMPLEMENTED] — analytics/substitution-fairness                                                                                                    |
| Protected prep periods excluded from substitution pool                                 | [PENDING]                                                                                                                                          |
| WhatsApp notification to assigned substitute                                           | [PARTIALLY IMPLEMENTED] — WhatsApp delivery service + outbox retry worker are real, but no substitution event currently enqueues an outbox message |
| Substitution history                                                                   | [IMPLEMENTED]                                                                                                                                      |

### PART M — Extra Lecture Requests

| Feature                                          | Status                                                                             |
| ------------------------------------------------ | ---------------------------------------------------------------------------------- |
| Teacher-initiated extra lecture request workflow | [IMPLEMENTED] — module + page                                                      |
| Syllabus backlog link on request                 | [PENDING]                                                                          |
| Requesting teacher gets slot preference          | [IMPLEMENTED] — `proposedSlotId` captured on request                               |
| Admin approval for extra lectures                | [IMPLEMENTED] — `PATCH /:id/status` (Approved / Rejected) behind `requireApprover` |

### PART N — Syllabus Progress and Academic Planning

| Feature                                                                             | Status                                                                 |
| ----------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Subject-wise, chapter-wise syllabus structure                                       | [PARTIALLY IMPLEMENTED] — progress tracking (total/completed chapters) |
| Teacher progress updates                                                            | [IMPLEMENTED] — syllabus module + page                                 |
| AI-assisted syllabus intelligence (delayed subjects, extra lecture recommendations) | [PENDING]                                                              |

### PART O — School Calendar and Special Operations

| Feature                                        | Status                                      |
| ---------------------------------------------- | ------------------------------------------- |
| Holiday calendar                               | [IMPLEMENTED] — SchoolHoliday module + page |
| Temporary timetable overrides (special events) | [IMPLEMENTED] — CalendarOverride module     |
| Special day bell schedule assignments          | [PENDING]                                   |

### PART P — Teacher Portal

| Feature                           | Status                                                                                                        |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Teacher personal timetable view   | [PARTIALLY IMPLEMENTED] — shared Schedule view + teacher-scoped schedule filtering                            |
| Leave request submission          | [PARTIALLY IMPLEMENTED] — teacher-leaves module + TeacherLeaves page; teacher self-service submission partial |
| Availability submission           | [PENDING] — teacher-availability is backend-only, no teacher UI                                               |
| Substitution acceptance / decline | [PENDING]                                                                                                     |

### PART Q — Student and Parent Portals

| Feature                                             | Status                                                                                                                                                |
| --------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Student login and class timetable view              | [PARTIALLY IMPLEMENTED] — `Student`/`Parent` models + `portals` module (`GET /me`, `/me/students`, `/me/schedule`) + `StudentPortal` page (read-only) |
| Parent login and linked student timetable           | [PARTIALLY IMPLEMENTED] — `ParentStudentLink` + parent→linked-student schedule resolution via `portals` module                                        |
| Timetable change notifications for students/parents | [PENDING]                                                                                                                                             |

### PART R — Reports, Analytics, and Exports

| Feature                                                                                                                             | Status                             |
| ----------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| analytics.routes.ts (dashboard / workload / room-utilization / fairness / subject)                                                  | [IMPLEMENTED]                      |
| reports.routes.ts (teacher-workload / substitutions / room-utilization / subject-distribution / extra-lectures / syllabus-progress) | [IMPLEMENTED]                      |
| PDF / Excel / CSV / PNG exports                                                                                                     | [PARTIALLY IMPLEMENTED] — CSV only |
| Teacher workload report                                                                                                             | [IMPLEMENTED]                      |
| Room utilization report                                                                                                             | [IMPLEMENTED]                      |
| Term-level instructional hours                                                                                                      | [PENDING]                          |

### PART S — Notifications and Communication

| Feature                                                        | Status                                                                                                                       |
| -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| In-app notifications (Notification table, Socket.IO broadcast) | [IMPLEMENTED]                                                                                                                |
| Socket.IO JWT handshake auth + school/user room isolation      | [IMPLEMENTED]                                                                                                                |
| WhatsApp Business Cloud API delivery service                   | [IMPLEMENTED] — `delivery.service.ts` `sendWhatsApp` (Graph API v21.0)                                                       |
| Email notification delivery                                    | [IMPLEMENTED] — `sendEmailNotification` via nodemailer/SMTP with cached transport                                            |
| Notification outbox + retry worker                             | [IMPLEMENTED] — `outbox.worker.ts` polls every 15s, batch of 20, max 5 retries; writes `NotificationDeliveryLog` per channel |
| WhatsApp notification UI and delivery logs UI                  | [PENDING] — no in-app producer enqueues outbox messages; logs not surfaced                                                   |
| Email delivery UI and logs                                     | [PENDING]                                                                                                                    |
| Web push notifications                                         | [PENDING]                                                                                                                    |
| Notification templates                                         | [PARTIALLY IMPLEMENTED] — WhatsApp template name passed to provider; no template management                                  |
| User notification preferences                                  | [PENDING]                                                                                                                    |

### PART T — Timetable Versioning and Governance

| Feature                                                                                     | Status                                                                                                                                                  |
| ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Basic schedule status (Published / Archived / Cancelled in schema)                          | [IMPLEMENTED]                                                                                                                                           |
| Full 6-state lifecycle (Draft / Generated / Under Review / Approved / Published / Archived) | [PARTIALLY IMPLEMENTED] — backend state machine + `timetable-versions` module + `TimetableVersions` page; generation does not yet auto-create a version |
| Version comparison                                                                          | [PENDING]                                                                                                                                               |
| Restore previous version as new draft                                                       | [IMPLEMENTED] — `POST /:id/clone` (cloneVersion)                                                                                                        |
| Approval workflow for publishing                                                            | [PARTIALLY IMPLEMENTED] — backend transitions + PendingApprovals UI; separation-of-duties rules partial                                                 |
| Scheduled publication                                                                       | [PENDING]                                                                                                                                               |

### PART U–Z — AI and Intelligence Features

| Feature                                                                                        | Status                                                                                              |
| ---------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Ollama AI gateway (ai.service.ts, POST /api/ai/ask, graceful fallback — read-only, `qwen3:8b`) | [IMPLEMENTED] — verified live end-to-end (returns `source: "ollama"` with real DB context)          |
| AI assistant UI (chat interface with school context)                                           | [IMPLEMENTED] — AiAssistant page                                                                    |
| AI tool-calling (read-only DB tools: teachers/classes/schedules/rooms/subjects)                | [IMPLEMENTED] — `ai.tools.ts` exposes 5 authorized backend functions; AI cannot write schedule data |
| AI timetable quality auditor                                                                   | [PENDING]                                                                                           |
| AI scenario simulation / digital twin                                                          | [PENDING]                                                                                           |
| AI-assisted substitution intelligence                                                          | [PENDING]                                                                                           |
| AI syllabus intelligence                                                                       | [PENDING]                                                                                           |
| Explainable optimization (why was a teacher assigned to this slot?)                            | [PENDING]                                                                                           |

### PART AG — PWA and Mobile

| Feature                                                  | Status                  |
| -------------------------------------------------------- | ----------------------- |
| PWA manifest (manifest.webmanifest)                      | [IMPLEMENTED]           |
| Service worker (sw.js) + offline fallback (offline.html) | [IMPLEMENTED]           |
| Responsive mobile layout                                 | [PARTIALLY IMPLEMENTED] |

### PART AH — Bulk Data Import

| Feature                                                 | Status        |
| ------------------------------------------------------- | ------------- |
| CSV import for schedules                                | [IMPLEMENTED] |
| Excel / CSV bulk import for teachers, classes, subjects | [PENDING]     |
| Import preview, duplicate detection, row-level errors   | [PENDING]     |

---

## 4. Business Rules

1. Hard scheduling constraints must never be silently relaxed.
2. Hiding a UI element is not authorization; every protected API must validate permissions server-side.
3. Published timetables must not be silently overwritten; a new version must be created.
4. numericCode is exactly 3 digits (leading zeros preserved as CHAR(3)). alphaCode is exactly 3 alphabetic characters. Neither is the database primary key.
5. WhatsApp delivery status and email delivery status must be stored independently.
6. The LLM must never directly execute arbitrary SQL or write unvalidated timetable entries.
7. The solver must return diagnostic messages when a schedule is infeasible; it must not return a silent partial result.
8. If a teacher requests an extra lecture, that teacher gets priority over other eligible candidates provided hard constraints are satisfied.
9. Substitution assignments require admin approval by default.
10. Approval separation: users must not approve their own requests where school policy requires separation of duties.

---

## 5. Non-Functional Requirements

### Performance

- Dashboard loads in under 2 seconds for typical school sizes.
- Solver generation completes within a configurable timeout (default 60 seconds).
- Solver reports progress; timeout produces the best feasible solution found, not an error.
- API endpoints paginate large datasets.
- Indexed queries on tenant, teacher, class, subject, version, and time fields.
- Performance target baseline: 40–100+ sections, 100+ teachers.

### Reliability

- No hard-constraint violations in published timetables.
- Transactional timetable edits (atomic publication).
- Concurrent update protection.
- Solver timeout handling with graceful degradation.
- Failed notification job recovery.
- Daily MySQL backups with tested restoration procedures.

### Security

- Argon2 password hashing.
- JWT access + refresh token rotation with secure HTTP-only cookies.
- Helmet, rate limiting (express-rate-limit), CORS.
- Input validation via Zod at every API boundary.
- Prisma parameterized queries (SQL injection prevention).
- Tenant isolation enforced on every school-scoped query.
- Secrets in environment variables, never in source code.
- Audit logging for important changes.

### Scalability

- Modular backend (each domain is an independent module).
- Solver runs as a separate microservice (independent scaling).
- Redis + BullMQ planned for background generation jobs.
- Horizontal API scaling where required.

### Maintainability

- Monorepo with shared types via @school-scheduler/shared package.
- Route → Controller → Service layering; layers never bypassed.
- Automated tests (Vitest), ESLint strict mode, pre-commit hooks.
- All governance documents kept synchronized with implementation.

---

## 6. Implementation Roadmap (Phases)

| Phase   | Scope                                                                            | Status                                                                                                                  |
| ------- | -------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Phase 0 | Full codebase audit, MySQL migration, solver stub, YatraSathi shell, DataGrid    | DONE                                                                                                                    |
| Phase 1 | Bell schedule templates, academic navigation, teacher DataGrid CRUD, RBAC matrix | DONE — RBAC overrides now enforced on core master-data modules                                                          |
| Phase 2 | Timetable versioning lifecycle, drag-and-drop editor, slot locking               | PARTIAL — versioning backend + `TimetableVersions` UI + slot locking done; drag-and-drop pending                        |
| Phase 3 | Substitution management, absence recording, fairness tracking                    | DONE                                                                                                                    |
| Phase 4 | Extra lecture requests, syllabus tracking                                        | DONE (approval flow partial)                                                                                            |
| Phase 5 | AI assistant UI, timetable quality auditor, explainable optimization             | PARTIAL — AI chat UI + tool-calling done; auditor/explainability pending                                                |
| Phase 6 | WhatsApp/email notification UI, delivery logs                                    | PARTIAL — WhatsApp/email delivery services + outbox retry worker done; provider UI, delivery logs and producers pending |
| Phase 7 | Reports and analytics (PDF/Excel/CSV), student/parent portals                    | PARTIAL — reports/analytics routes + CSV export + read-only student/parent portal API done; PDF/Excel exports pending   |
| Phase 8 | ERP webhooks, performance benchmarks, production hardening                       | PENDING                                                                                                                 |

---

## 7. Product Success Metrics

- Hard-constraint violation count in published timetables: target 0.
- Percentage of required sessions successfully allocated: target 100%.
- Time required to generate a whole-school timetable: benchmarked against pilot dataset.
- Substitution assignment time: target under 3 minutes from absence entry to notification sent.
- Administrative effort saved: measured against baseline after pilot deployment.

Do not claim percentage improvements until measured against a defined baseline.

---

## 8. Engineering, Performance, Security & Reliability Standards

### Performance

- **Caching & Deduplication**: In-memory TTL caching (`TtlCache`), client-side in-flight `GET` request deduplication (`api.ts`), and `useDebouncedValue` hook for search inputs.
- **Code Splitting & Assets**: Route-level `React.lazy` + `Suspense` splitting, pagination (`DataGrid`), and MySQL `@@index` coverage on high-traffic tables (`schedules`, `students`, `teachers`, `refresh_tokens`, `audit_logs`).
- **Database Resilience**: Prisma connection pooling and N+1-free `include`/`groupBy` queries.

### UI / UX

- **Loading & Layout Stability**: Structured `CardListSkeleton`, `TableSkeleton`, and `SkeletonHandoff` with fixed row heights (`zero CLS`).
- **Optimistic UI & Feedback**: Optimistic mutations with rollback on error (`TeacherLeaves`, `useMarkNotificationRead`), 5-second Undo-capable toasts (`ToastProvider`), inline progress buttons (`ProgressButton`), and hold-to-confirm (`HoldToConfirmButton`) for destructive actions.
- **Responsive & Accessible**: Mobile school-switcher bar, slide-over `MobileNavDrawer`, stacked `YatraSathiShell` panels, `SectionErrorBoundary` with retry, `EmptyState` / `ErrorState` with next actions, `tabular-nums`, keyboard-first `Cmd/Ctrl+K` palette, visible `:focus-visible` rings, and `prefers-reduced-motion` support.

### Security

- **Authentication & Sessions**: `argon2` password hashing, JWT + rotating `RefreshToken` sessions, `httpOnly` cookies, single-use expiring `PasswordResetToken`s, and toggleable Email/WhatsApp 2FA OTP.
- **Authorization & Isolation**: Tenant scoping (`x-school-id` + `school-scope.ts`) and teacher-level row scoping on all reads and writes.
- **Hardening**: Strict `helmet` CSP & production HSTS headers, `zod` validation on all inputs, `express-rate-limit`, server-only API keys, `verifyHmacSignature` (constant-time HMAC-SHA256), and `pnpm audit` dependency tracking.

### Reliability & Operations

- **Timeouts & Shutdown**: Request timeouts (`30s` default, `120s` solver/AI) and graceful shutdown (`httpServer.close()` drains in-flight requests before `disconnectPrisma()`).
- **Observability & Health**: Structured JSON request logs, rolling `p50`/`p95`/`p99` latency metrics on `/health`, `/health/ready` MySQL `SELECT 1` probe, 5xx error tracking (`recordServerError` + `ERROR_ALERT_WEBHOOK_URL`), `CircuitBreaker`, and `withRetryBackoff`.
- **Feature Flags & Staging**: Runtime feature flags (`/api/settings/feature-flags`) toggleable without redeploy, versioned Prisma migrations, and isolated synthetic `TEST_DATA` seeding (`seed-comprehensive-test.ts`).
