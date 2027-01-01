# Technical Requirements Document
## AI-Powered Intelligent School Timetabling and Academic Operations Platform

**Document version:** 1.1  
**Status:** Living document — update after every phase  
**Last updated:** 2026-12-31

> Status verified against code: 2026-12-31

---

## 1. Tech Stack

### Monorepo

| Item | Value |
|---|---|
| Package manager | pnpm 9.15.4 |
| Workspace packages | `client/`, `server/`, `shared/`, `solver/` |
| Shared types package | `@school-scheduler/shared` (compiled from `shared/src/index.ts`) |

### Frontend

| Technology | Version | Purpose |
|---|---|---|
| React | 19.0.0 | UI framework |
| Vite | 6.0.7 | Build tool and dev server |
| TypeScript | 5.7.3 | Static types |
| TailwindCSS | 4.0.0 | Utility CSS |
| TanStack Query | 5.64.2 | Server state management |
| React Router | 7.1.1 | Client-side routing |
| React Hook Form | 7.54.2 | Form state and validation |
| Zod | 3.24.1 | Schema validation |
| FullCalendar | 6.1.15 | Weekly timetable calendar view |
| Socket.IO Client | 4.8.1 | Real-time event reception |
| Framer Motion | 11.18.0 | UI animations |
| Lucide React | 0.468.0 | Icon set |
| Radix UI | various | Accessible headless UI primitives |

### Backend

| Technology | Version | Purpose |
|---|---|---|
| Node.js | 20+ | Runtime |
| Express | 4.21.2 | HTTP framework |
| TypeScript | 5.7.3 | Static types |
| Passport.js | 0.7.0 | Authentication (JWT strategy + Google OAuth 2.0) |
| Argon2 | 0.44.0 | Password hashing |
| Zod | 3.24.1 | Input validation |
| Socket.IO | 4.8.1 | Real-time event broadcasting |
| Helmet | 8.0.0 | Security HTTP headers |
| express-rate-limit | 8.5.2 | API rate limiting |
| Prisma ORM | 6.2.1 | Database access layer |
| Morgan | — | HTTP request logging |

### Database

| Item | Value |
|---|---|
| Engine | MySQL 8 |
| Prisma datasource | `provider = "mysql"` in `schema.prisma` |
| Local `DATABASE_URL` | `mysql://root:Pri%402005@127.0.0.1:3306/school_scheduler` |
| UUID strategy | All primary keys are `CHAR(36)` (UUIDs stored as strings) |
| Column naming | snake_case via `@map()` on each field |
| Table naming | snake_case via `@@map()` on each model |

### Solver Microservice

| Item | Value |
|---|---|
| Language | Python |
| Framework | FastAPI |
| Algorithm | Google OR-Tools CP-SAT |
| Entry point | `solver/main.py` |
| Default URL | `http://127.0.0.1:8001` |
| Started by | `pnpm dev` (concurrently `solver` process, retry loop tolerates an already-running instance) and `pnpm dev:solver` |
| Endpoints | `GET /health`, `POST /solve` |
| Auth | [PENDING] — no SOLVER_API_KEY check yet |

### Target Additions (not yet wired)

| Technology | Purpose |
|---|---|
| Redis + BullMQ | Background generation job queue |
| Ollama (self-hosted, `qwen3:8b`) | AI gateway (backend + AiAssistant UI exist; read-only) |
| WhatsApp Business Cloud API | Notification delivery (backend service exists but unwired; no UI) |
| SMTP | Email notifications (nodemailer transport; requires `SMTP_*` env) |

---

## 2. Architecture

### Express Application

```
server/src/index.ts           # entry — createApp() + Socket.IO + listen on PORT
server/src/app.ts             # Express factory (helmet, cors, cookie-parser, passport, routes)
server/src/routes/index.ts    # all 35 routers mounted under /api prefix
server/src/routes/health.routes.ts  # GET /health → { status: "ok" }
```

### Module Pattern

Every domain module follows the strict three-layer pattern:

```
routes.ts → controller.ts → service.ts
```

Schemas and types live alongside as `<domain>.schemas.ts` and `<domain>.types.ts`. Layers must never be skipped: routes call controllers, controllers call services, services call Prisma.

### 35 API Route Modules

| Module | Mount path | Status |
|---|---|---|
| auth | `/api/auth` | Implemented |
| users | `/api/users` | Implemented |
| teachers | `/api/teachers` | Implemented |
| classes | `/api/classes` | Implemented |
| rooms | `/api/rooms` | Implemented |
| subjects | `/api/subjects` | Implemented |
| schedules | `/api/schedules` | Implemented |
| schedule-requests | `/api/schedule-requests` | Implemented |
| schools | `/api/schools` | Implemented |
| settings | `/api/settings` | Implemented |
| timeslots | `/api/timeslots` | Implemented |
| notifications | `/api/notifications` | Implemented (in-app + Socket.IO; WhatsApp unwired; email stub) |
| rbac | `/api/rbac` | Partial — overrides stored, not enforced |
| substitutions | `/api/substitutions` | Implemented |
| ai | `/api/ai` | Implemented (backend only, read-only) |
| analytics | `/api/analytics` | Implemented |
| generator | `/api/generator` | Implemented (does not persist results) |
| audit | `/api/audit` | Implemented |
| calendar | `/api/calendar` | Implemented |
| duties | `/api/duties` | Partial — no UI |
| extra-lectures | `/api/extra-lectures` | Implemented |
| exams | `/api/exams` | Partial — no UI |
| health-index | `/api/health-index` | Partial — violations hardcoded 0 |
| syllabus | `/api/syllabus` | Implemented |
| reports | `/api/reports` | Implemented |
| bell-schedules | `/api/bell-schedules` | Implemented |
| teacher-absences | `/api/teacher-absences` | Implemented |
| subject-allocations | `/api/subject-allocations` | Partial — no UI |
| teacher-assignments | `/api/teacher-assignments` | Partial — no UI |
| timetable-versions | `/api/timetable-versions` | Partial — no UI/compare |
| departments | `/api/departments` | Implemented |
| teacher-availability | `/api/teacher-availability` | Partial — no UI |
| teacher-leaves | `/api/teacher-leaves` | Implemented |
| academic-years | `/api/academic-years` | Implemented |
| holidays | `/api/holidays` | Implemented |

### Key Server Utilities

| Utility | File | Purpose |
|---|---|---|
| `getPrisma()` | `config/prisma.ts` | Prisma client singleton |
| `getSchoolScopeFromRequest()` | `utils/school-scope.ts` | Reads `x-school-id` header for tenant scoping |
| `asyncHandler()` | `utils/async-handler.ts` | Wraps controllers to avoid try/catch boilerplate |
| `sendData()` / `sendCreated()` | `utils/http-response.ts` | Consistent JSON response helpers |
| `ApiError` | `utils/api-error.ts` | Structured thrown errors (statusCode, code, message) |
| `requireAuth` | `middleware/auth.middleware.ts` | Active JWT guard (401 if missing/invalid) |
| `requireAdmin` | `middleware/auth.middleware.ts` | Admin-role guard (403 if not admin) |
| `optionalJwtMiddleware` | `middleware/auth.middleware.ts` | Passive JWT decode (no 401 on missing token) |
| `errorMiddleware` | `middleware/error.middleware.ts` | Central error handler |

### Authentication Flow

1. `POST /api/auth/register` or `POST /api/auth/login` → Argon2 verify → issue access token (JWT, 15 min) + refresh token (JWT, 7 days, stored in `refresh_tokens` table + HTTP-only cookie).
2. `POST /api/auth/refresh` → verify refresh token from cookie → rotate both tokens.
3. `POST /api/auth/forgot-password` → create hashed single-use `PasswordResetToken` (60 min) → email reset link via SMTP (`sendEmailNotification`); constant response prevents enumeration.
4. `POST /api/auth/reset-password` → verify token → update Argon2id password hash → mark token used → revoke refresh tokens.
5. `GET /api/auth/google` → Passport Google OAuth 2.0 redirect.
6. `GET /api/auth/google/callback` → exchange code → upsert user → issue tokens → redirect to `GOOGLE_FRONTEND_REDIRECT_URL`.
7. All protected routes use `requireAuth` middleware which verifies the JWT access token from the `Authorization: Bearer` header.

### Socket.IO

- Server configured in `config/socket.ts`.
- JWT handshake: client sends access token in `auth.token`; handshake middleware verifies it.
- Room isolation: on connect, socket joins `school:<schoolId>` and `user:<userId>` rooms.
- Emit helpers in `utils/realtime.ts`.

---

## 3. Database Schema

### Models (MySQL 8, `schema.prisma`) — 45 models (key tables below)

| Model | Table | Key Fields |
|---|---|---|
| User | `users` | id (CHAR 36), email, passwordHash, role, googleId, name, phone, isActive |
| School | `schools` | id, name, slug, timezone, academicYear, ownerId, isActive |
| SchoolMembership | `school_memberships` | id, userId, schoolId, role |
| Invitation | `invitations` | id, schoolId, email, tokenHash, role, status, expiresAt |
| Teacher | `teachers` | id, userId (unique), schoolId (nullable), fullName, employeeCode, department, numericCode (CHAR 3), alphaCode (CHAR 3), whatsappNumber, email (unique, nullable) |
| Subject | `subjects` | id, name, schoolId, ownerId, shortCode, color, category, maxConcurrentClasses |
| Room | `rooms` | id, roomNumber, schoolId, ownerId, building, capacity, roomType, maxConcurrentClasses |
| Class | `classes` | id, name, schoolId, ownerId, section, academicYear, stream, subStream |
| TimeSlot | `time_slots` | id, schoolId, ownerId, label, slotType, isBreak, sortOrder, periodNumber, startTime, endTime |
| Schedule | `schedules` | id, schoolId, teacherId, classId, subjectId, roomId (nullable), timeSlotId, dayOfWeek, status |
| ScheduleRequest | `schedule_requests` | id, scheduleId, teacherId, proposed* fields, reason, requestStatus (Pending/Approved/Rejected), reviewedById |
| Notification | `notifications` | id, userId, schoolId (nullable), title, message, type, isRead, createdAt |
| AuditLog | `audit_logs` | id, actorId, schoolId (nullable), action, entity, entityId, previousData (Json), newData (Json), timestamp |
| SchoolSettings | `school_settings` | id, schoolId (unique), singletonKey, schoolName, workingDays (Json), academicYear, defaultPeriodLength |
| RefreshToken | `refresh_tokens` | id, userId, tokenHash (unique), expiresAt, revokedAt |
| PasswordResetToken | `password_reset_tokens` | id, userId, tokenHash (unique), expiresAt, usedAt |
| BellSchedule | `bell_schedules` | id, schoolId, name, templateType, isActive, isDefault, effectiveFrom/To, applicableDays |
| BellTimeBlock | `bell_time_blocks` | id, bellScheduleId, label, blockType, periodNumber, startTime, endTime, durationMinutes, sortOrder, isBreak, isSchedulable, isFixed |
| TimetableVersion | `timetable_versions` | id, schoolId, classId, academicYear, versionName, versionNumber, status, bellScheduleId, approvedById, publishedById |
| TeacherAbsence | `teacher_absences` | id, schoolId, teacherId, absenceDate, absenceType, affectedPeriods, uploadBatchId, markedById, isCancelled |
| AbsenceUploadBatch | `absence_upload_batches` | id, schoolId, uploadedById, originalFilename, fileType, totalRows, matchedRows, unmatchedRows, errorRows, processingStatus |
| Substitution | `substitutions` | id, schoolId, absenceId, originalTeacherId, substituteTeacherId, classId, subjectId, roomId, timeSlotId, dayOfWeek, substitutionDate, status, rankScore |
| NotificationDeliveryLog | `notification_delivery_logs` | id, schoolId, substitutionId, recipientUserId, channel, status, providerResponse, failureReason, retryCount |
| SubjectAllocation | `subject_allocations` | id, schoolId, subjectId, classId, weeklyMin/Target/MaxPeriods, isExactQuota, exactQuota, requiresLab/Double/Triple, maxPerDay, allowedDays (Json) |
| TeacherAssignment | `teacher_assignments` | id, schoolId, teacherId, subjectId, classId (nullable) |
| RbacOverride | `rbac_overrides` | id, schoolId, userId, module, actions (Json) |
| ExamSchedule | `exam_schedules` | id, schoolId, subjectId, classId, roomId, invigilatorId, examDate, startTime, durationMinutes |
| DutyAllocation | `duty_allocations` | id, schoolId, teacherId, dutyType, dayOfWeek, location |
| SyllabusProgress | `syllabus_progress` | id, schoolId, classId, subjectId, totalChapters, completedChapters |
| CalendarOverride | `calendar_overrides` | id, schoolId, date, followDayOfWeek, reason |
| ExtraLectureRequest | `extra_lecture_requests` | id, schoolId, teacherId, classId, subjectId, proposedDate, proposedSlotId, reason, status |
| SchoolHoliday | `school_holidays` | id, schoolId, name, date, endDate, holidayType, description |
| TeacherLeave | `teacher_leaves` | id, schoolId, teacherId, leaveType, fromDate, toDate, reason, status, reviewedById |
| TeacherAvailability | `teacher_availability` | id, schoolId, teacherId, dayOfWeek, timeSlotId, available, isProtected, notes |
| Department | `departments` | id, schoolId, name, code, headTeacherId |
| AcademicYear | `academic_years` | id, schoolId, name, startDate, endDate, isActive |
| NotificationOutbox | `notification_outbox` | id, schoolId, recipientId, channel, subject, body, templateRef, status, retryCount, lastError, sentAt |

### Key Relationships

```
User 1──1 Teacher
User 1──* SchoolMembership ──* School
School 1──* Invitation
School 1──1 SchoolSettings
Teacher *──* Schedule (via teacherId)
Schedule ──* TimeSlot
Schedule ──* Class
Schedule ──* Subject
Schedule ──? Room
ScheduleRequest 1──? Schedule
Notification *──1 User
AuditLog *──1 User
RefreshToken *──1 User
School 1──* BellSchedule 1──* BellTimeBlock
School 1──* TimetableVersion
School 1──* TeacherAbsence 1──* Substitution
Teacher *──* TeacherAssignment
Subject *──* SubjectAllocation
School 1──* RbacOverride (per user + module)
School 1──* Department / AcademicYear / SchoolHoliday / TeacherLeave / TeacherAvailability
```

---

## 4. Frontend Architecture

### Entry Chain

```
client/src/main.tsx
  └─ App.tsx
       └─ providers.tsx
            ├─ QueryClientProvider (TanStack Query)
            ├─ AuthProvider      (auth-context.tsx)
            ├─ SchoolProvider    (school-context.tsx)
            ├─ ToastProvider
            └─ RealtimeProvider (realtime-provider.tsx — Socket.IO)
                 └─ RouterProvider (router.tsx)
```

### Routing

- `createBrowserRouter` with lazy-loaded page components (`React.lazy()` via `router.tsx`).
- Guards: `ProtectedRoute` (requires authenticated user), `RoleGuard` (requires specific role).
- 46 page components under `client/src/pages/`.

### Design System

- `client/src/design-system/tokens.css` — 10 YatraSathi CSS custom properties (`--ys-*`).
- TailwindCSS 4 utility classes throughout.
- Color values must use `--ys-*` tokens; hardcoded hex is prohibited in component files.

### Key Components

| Component | Path | Purpose |
|---|---|---|
| `YatraSathiShell` | `components/layout/YatraSathiShell.tsx` | ERP layout (pale blue nav, dark navy bar, action toolbar, right panel, slate footer) |
| `AppShell` | `components/layout/app-shell.tsx` | Main app wrapper (Sidebar + Header) |
| `DataGrid` | `components/data-grid/DataGrid.tsx` | Universal table with ColumnFilterRow (first-row per-column filters, combined AND, sorting, status bar) |
| `Sidebar` | `components/layout/sidebar.tsx` | Collapsible navigation sidebar |
| `Header` | `components/layout/header.tsx` | Top navigation bar |
| `Combobox` | `components/ui/combobox.tsx` | Typeahead primitive: free-text input + real-time filtered suggestion list (forwardRef, blur, disabled options) |
| `TypeaheadSelect` | `components/ui/typeahead-select.tsx` | Drop-in `<select>` replacement backed by `Combobox`; emits native-compatible `onChange` |
| `Select` | `components/ui/select.tsx` | Styled `Combobox` wrapper preserving `react-hook-form` compatibility |

### Feature Modules

| Feature | Path | Contains |
|---|---|---|
| auth | `features/auth/` | auth-context, auth-hooks, auth-api, auth-guards, auth-storage, auth-types, permissions, google-identity |
| schedules | `features/schedules/` | schedule-api, schedule-hooks, schedule-types, schedule-utils, schedule-view, ScheduleDialog, CopyDayDialog, DeleteScheduleDialog, cbse-subjects, free-periods, schedule-time, schedule-import-export, schedule-print, schedule-copy |
| schools | `features/schools/` | school-api, school-context, school-creation, school-storage, school-types, settings-api, invitation-utils, workspace-role |
| notifications | `features/notifications/` | browser-reminders, in-app-reminders |
| realtime | `features/realtime/` | realtime-provider.tsx (Socket.IO client) |
| landing | `features/landing/` | landing-copy.ts |
| settings | `features/settings/` | user-settings.ts |

---

## 5. Environment Variables

### Required (server)

| Variable | Purpose | Default |
|---|---|---|
| `DATABASE_URL` | MySQL 8 connection string | — |
| `PORT` | Server listen port | 5004 |
| `NODE_ENV` | development / production | development |
| `CLIENT_ORIGINS` | CORS allowed origins (comma-separated) | — |
| `JWT_ACCESS_SECRET` | Signs access tokens | — |
| `JWT_REFRESH_SECRET` | Signs refresh tokens | — |
| `JWT_ACCESS_EXPIRES_IN` | Access token TTL | `15m` |
| `JWT_REFRESH_EXPIRES_IN` | Refresh token TTL | `7d` |
| `GOOGLE_CLIENT_ID` | Google OAuth client ID | — |
| `GOOGLE_CLIENT_SECRET` | Google OAuth client secret | — |
| `GOOGLE_CALLBACK_URL` | OAuth callback URL | — |
| `GOOGLE_FRONTEND_REDIRECT_URL` | Post-OAuth frontend redirect | — |
| `PASSWORD_RESET_URL_BASE` | Base URL used in password-reset emails | first `CLIENT_ORIGINS` entry |
| `SMTP_HOST` | Email SMTP host (password-reset delivery) | — |
| `SMTP_PORT` | Email SMTP port | `587` |
| `SMTP_USER` | Email SMTP username | — |
| `SMTP_PASS` | Email SMTP password | — |
| `SMTP_FROM` | Email `From` address | `SMTP_USER` or `no-reply@localhost` |
| `SOLVER_SERVICE_URL` | OR-Tools solver base URL (used by `generator.service.ts`) | `http://127.0.0.1:8001` |
| `OLLAMA_BASE_URL` | Self-hosted Ollama endpoint (`/api/ai/ask`) | — |

### Target Additions [PENDING]

| Variable | Purpose |
|---|---|
| `REDIS_URL` | Redis connection for BullMQ |
| `SOLVER_API_KEY` | Authenticates calls to solver /solve endpoint |
| `WHATSAPP_TOKEN` | Meta WhatsApp Business API token (service exists, unwired) |
| `WHATSAPP_PHONE_NUMBER_ID` | WhatsApp sender phone number ID (service exists, unwired) |

---

## 6. Build, Test, and CI

### Scripts (from workspace root `package.json`)

| Script | Command | Description |
|---|---|---|
| `pnpm dev` | concurrent shared + server + client | Start all packages in watch mode |
| `pnpm build` | build all packages | Production build |
| `pnpm test` | Vitest | Run all tests |
| `pnpm typecheck` | `tsc --noEmit` | Type-check without emitting |
| `pnpm lint` | `ESLint 9 --max-warnings=0` | Lint with zero-warning policy |

### Pre-commit Hook

Husky + lint-staged: runs lint and format checks before every commit.

### CI

`.github/workflows/ci.yml` — runs typecheck, lint, and test on every push and pull request.

### Test Framework

- Vitest for both server and client.
- Server test pattern: `*.service.test.ts`, `*.controller.test.ts`.
- Client test pattern: `*.test.ts` for utility and logic tests.
- Auth helpers: `auth.test-helpers.ts`.

---

## 7. Solver Microservice Detail

```
solver/main.py
  POST /solve
    Input (JSON) — as sent by generator.service.ts:
      school_id: string | null
      max_time_seconds: int (default 15 on the request schema)
      enforce_lab_theory_separation: bool (default true)
      time_slots: [{ id, day_of_week, period_number }]
      requirements: [{ class_id, subject_id, teacher_id, room_id, weekly_periods, requires_double, requires_triple, prefer_morning, max_per_day, allowed_days?, paired_subject_id? }]

    Hard constraints enforced:
      - Teacher clash (teacher cannot teach two classes simultaneously)
      - Class clash (class cannot attend two lectures simultaneously)
      - Room clash (room cannot host two sessions simultaneously)
      - Exact weekly periods per requirement
      - Even daily spread for single-period subjects: at most 1 period/day when
        weekly_periods <= available days, otherwise ceil(weekly_periods / available days);
        an explicit max_per_day can only tighten this cap, never loosen it
      - Consecutive double-block for sports/lab lectures (requires_double)
      - Theory lecture may not share a day with its own lab block when
        enforce_lab_theory_separation is true (paired via paired_subject_id)
      - Day pinning via allowed_days (sports limited to Wednesday / Saturday)

    Soft constraint (penalty weights in solver/main.py):
      - Same subject twice on one day (non-double): SAME_DAY_PENALTY_WEIGHT = 10 per extra
      - Back-to-back same subject on one day: BACK_TO_BACK_PENALTY_WEIGHT = 25
      - Theory lecture sharing a day with its lab when soft mode is used:
        LAB_THEORY_SAME_DAY_WEIGHT = 200 (hard by default)
      - prefer_morning: lectures weighted toward earlier periods

    Output (JSON):
      status: "OPTIMAL" | "FEASIBLE" | "INFEASIBLE" | "TIMEOUT"
      assignments: [{ teacher_id, class_id, subject_id, room_id, time_slot_id, day }]
      diagnostics: string[]
```

The generator re-validates the returned solution before persisting: `allowedDays` membership and double-block adjacency are recomputed post-generation. Unpaired double-block remnants left by pinned lectures are dropped and reported as diagnostics rather than failing; remaining violations are rejected with HTTP 409 `CONSTRAINT_VIOLATION` (pre-generation infeasibility returns HTTP 400 `INFEASIBLE_CONSTRAINTS`).

Generator-side features layered on top of the solver (`generator.service.ts`):

- **Pinned lectures** (`kind: "first-period" | "games"`): first-period class-teacher (`firstPeriodClassTeacher`) and per-class games periods (`gamesPeriods`, configured via `Class.gamesDayOfWeek`/`gamesPeriodNumber`) are placed before solving, seeded into the busy sets so neither engine collides with them, merged after the collision filter, and exempt from quota/double-block/allowed-day validation and the shared-subject concurrency cap.
- **Elective baskets** (`electiveBaskets`): a post-pass places every basket subject of a class in the same slot with distinct teachers and rooms, respecting class/teacher occupancy and subject concurrency caps; partial placements are reported as diagnostics.
- **Lab↔theory linking**: `familyOf()`/`labScoreOf()` pair lab subjects with their theory counterpart per class for room selection and solver `paired_subject_id`.

`autoGenerate` persists the verified placements to the `schedules` table. `generator.service.solve()` (the raw `/generator/solve` passthrough) still returns assignments without persistence.

**Known gap:** `/solve` has no API key authentication (`SOLVER_API_KEY` check planned). [PENDING]

---

## 8. Integrations

| Integration | Status | Notes |
|---|---|---|
| Prisma + MySQL 8 | Implemented | `getPrisma()` singleton |
| Socket.IO (server + client) | Implemented | JWT handshake, school/user room isolation |
| Passport.js JWT strategy | Implemented | Bearer token from Authorization header |
| Passport.js Google OAuth 2.0 | Implemented | Google identity service |
| Argon2 | Implemented | Password hashing on register/login |
| OR-Tools CP-SAT solver | Implemented | Python microservice; generator.service.ts calls it and persists results via `/api/generator/generate` |
| Ollama AI gateway | Implemented (backend only) | ai.service.ts (qwen3:8b), POST /api/ai/ask, graceful fallback; read-only, no tool-calling |
| WhatsApp Business Cloud API | Implemented (backend only) | delivery.service.ts; unwired, no UI or delivery log yet |
| FullCalendar | Implemented | Weekly schedule view in client (read-only, editable=false) |
| Redis + BullMQ | [PENDING] | Needed for background generation jobs |
| SMTP email | Implemented | `delivery.service.ts` uses nodemailer; Gmail SMTP credentials configured in `server/.env` (verified via `transport.verify()`) |

---

## 9. Known Technical Gaps

| Gap | Impact |
|---|---|
| `/generator/repair` is a stub alias of `/solve` | Minimum-disruption repair route not wired |
| Solver `/solve` endpoint has no API key auth | Security risk in multi-tenant deployment |
| Redis + BullMQ not wired | Long-running solver calls block the HTTP response |
| RBAC overrides stored (`rbac_overrides`) but not enforced server-side; frontend uses a static permission map and hardcoded nav | Fine-grained permissions not enforced |
| Timetable versioning state machine has no UI and no version compare | Governance workflow not usable from the app |
| Bell schedules exist but have no shift / A-B week rotation | Cannot configure shifts or rotating weeks |
| No drag-and-drop timetable editor (FullCalendar editable=false, dialog forms only) | Manual editing UX limited |
| SubjectAllocation, TeacherAssignment, and TeacherAvailability are API-only (no UI) | Admins cannot manage them from the app |
| `AbsenceUploadBatch`, `NotificationDeliveryLog`, and `NotificationOutbox` models are unused; WhatsApp unwired; email is a stub | No bulk absence upload; no delivery monitoring |
| No student or parent portals (`StudentPortal` is a placeholder) | Portals not deliverable |
| Health-index violation counts are hardcoded to 0 | Health metrics not meaningful |
