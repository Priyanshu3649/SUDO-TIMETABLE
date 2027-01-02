# Codebase Map

**Project:** AI-Powered Intelligent School Timetabling and Academic Operations Platform  
**Last updated:** 2026-12-31

> Status verified against code: 2026-12-31

Keep this document current. Whenever you add a module, page, component, route, integration, or data flow, update the relevant section here.

---

## A. Repository Structure

```
timetable-studio-main/
├── package.json                  # pnpm workspace root; scripts: dev/build/test/typecheck/lint
├── pnpm-workspace.yaml           # workspace packages: client/, server/, shared/
├── tsconfig.base.json            # shared TypeScript config base
├── eslint.config.mjs             # ESLint 9 flat config
├── .prettierrc.json              # Prettier config
├── .prettierignore               # Prettier ignore list
├── .gitignore
├── .husky/
│   └── pre-commit                # lint-staged pre-commit hook
├── .github/
│   └── workflows/
│       └── ci.yml                # CI: typecheck + lint + test on push/PR
├── nginx.conf                    # Nginx reverse proxy config (production)
├── ecosystem.config.js           # PM2 process config (production)
├── deployment.md                 # Deployment notes
├── Official Product Requirement.md   # Master PRD source (do not edit)
├── Chatgpt.md                    # Supplemental requirements (do not edit)
├── LICENSE
├── README.md
│
├── docs/                         # Governance documentation
│   ├── PRD.md                    # Product Requirements Document
│   ├── TRD.md                    # Technical Requirements Document
│   ├── PROGRESS.md               # Development Progress Tracker
│   ├── CODE_STYLE.md             # Coding Standards
│   ├── AGENTS.md                 # AI Development Instructions
│   ├── CODEBASE_MAP.md           # This file
│   └── testing/                  # Test dataset overview, execution report, requirements test report
│
├── solver/                       # Python timetable optimization microservice
│   ├── main.py                   # FastAPI + OR-Tools CP-SAT solver
│   └── requirements.txt          # fastapi, uvicorn, ortools
│
├── shared/                       # Shared TypeScript types and constants
│   ├── package.json              # name: @school-scheduler/shared
│   ├── src/
│   │   └── index.ts              # Shared types, appRoutes constants, enums
│   └── dist/                     # Compiled output (do not edit)
│
├── client/                       # React 19 PWA frontend
│   ├── package.json
│   ├── index.html                # Vite entry HTML
│   ├── vite.config.ts            # Vite + TailwindCSS plugin config
│   ├── components.json           # shadcn/ui component registry config
│   ├── .env.example              # Client env template
│   ├── public/
│   │   ├── manifest.webmanifest  # PWA manifest
│   │   ├── sw.js                 # Service worker (offline cache)
│   │   ├── offline.html          # Offline fallback page
│   │   └── icon.svg              # App icon
│   └── src/
│       ├── main.tsx              # React entry — renders <App />
│       ├── app/
│       │   ├── App.tsx           # Root component, wraps providers
│       │   ├── providers.tsx     # QueryClientProvider, AuthProvider, SchoolProvider, ToastProvider, RealtimeProvider
│       │   ├── router.tsx        # createBrowserRouter — 46 routes, lazy loading, guards
│       │   └── theme-provider.tsx
│       ├── design-system/
│       │   └── tokens.css        # YatraSathi CSS custom properties (--ys-*)
│       ├── styles/
│       │   └── globals.css       # Global CSS reset and base styles
│       ├── components/
│       │   ├── layout/
│       │   │   ├── YatraSathiShell.tsx   # ERP shell (pale blue nav, dark navy bar, action toolbar, right panel, slate footer)
│       │   │   ├── app-shell.tsx         # AppShell wrapper (Sidebar + Header)
│       │   │   ├── sidebar.tsx           # Collapsible sidebar navigation
│       │   │   ├── header.tsx            # Top navigation bar
│       │   │   ├── top-nav.tsx           # Top nav with school + role switcher
│       │   │   ├── role-switcher.tsx     # SuperAdmin/Admin/Teacher view switcher
│       │   │   ├── navigation.ts         # Nav item definitions (hardcoded)
│       │   │   ├── nav-config.ts         # Role-filtered nav configuration
│       │   │   ├── navigation.test.ts    # Nav item tests
│       │   │   ├── bottom-navigation.tsx # Mobile bottom nav
│       │   │   ├── contextual-sidebar.tsx
│       │   │   ├── profile-menu.tsx      # User profile dropdown
│       │   │   ├── school-switcher.tsx   # Switch active school
│       │   │   └── theme-toggle.tsx      # Light/dark mode toggle
│       │   ├── data-grid/
│       │   │   └── DataGrid.tsx          # Universal DataGrid with ColumnFilterRow, sorting, status bar
│       │   └── ui/
│       │       ├── badge.tsx
│       │       ├── button.tsx
│       │       ├── card.tsx
│       │       ├── checkbox.tsx
│       │       ├── combobox.tsx          # Typeahead primitive (free-text input + filtered suggestions)
│       │       ├── dialog.tsx
│       │       ├── input.tsx
│       │       ├── select.tsx            # Combobox-backed styled select (react-hook-form compatible)
│       │       ├── skeleton.tsx
│       │       ├── toast.tsx
│       │       └── typeahead-select.tsx  # Drop-in <select> replacement (typeahead/auto-suggest)
│       ├── features/
│       │   ├── auth/
│       │   │   ├── auth-api.ts
│       │   │   ├── auth-context.tsx
│       │   │   ├── auth-guards.tsx
│       │   │   ├── auth-hooks.ts
│       │   │   ├── auth-storage.ts
│       │   │   ├── auth-types.ts
│       │   │   ├── view-role.ts            # SuperAdmin/Admin/Teacher view switching
│       │   │   ├── google-auth-button.tsx
│       │   │   ├── google-identity.ts
│       │   │   ├── google-identity.test.ts
│       │   │   └── permissions.ts          # Static role → permission map (NOT dynamic RBAC overrides)
│       │   ├── schedules/
│       │   │   ├── schedule-api.ts
│       │   │   ├── schedule-hooks.ts
│       │   │   ├── schedule-types.ts
│       │   │   ├── schedule-utils.ts
│       │   │   ├── schedule-view.tsx       # FullCalendar weekly view (editable={false})
│       │   │   ├── ScheduleDialog.tsx
│       │   │   ├── CopyDayDialog.tsx
│       │   │   ├── DeleteScheduleDialog.tsx
│       │   │   ├── cbse-subjects.ts
│       │   │   ├── free-periods.ts
│       │   │   ├── schedule-time.ts
│       │   │   ├── schedule-import-export.ts
│       │   │   ├── schedule-print.tsx
│       │   │   └── schedule-copy.ts
│       │   ├── schools/
│       │   │   ├── school-api.ts
│       │   │   ├── school-context.tsx
│       │   │   ├── school-creation.tsx
│       │   │   ├── school-storage.ts
│       │   │   ├── school-types.ts
│       │   │   ├── settings-api.ts
│       │   │   ├── invitation-utils.ts
│       │   │   └── workspace-role.ts
│       │   ├── notifications/
│       │   │   ├── browser-reminders.ts
│       │   │   └── in-app-reminders.ts
│       │   ├── realtime/
│       │   │   └── realtime-provider.tsx   # Socket.IO client, JWT auth, school room subscription
│       │   ├── landing/
│       │   │   ├── landing-copy.ts
│       │   │   └── landing-copy.test.ts
│       │   └── settings/
│       │       └── user-settings.ts
│       ├── pages/                          # 52 lazy-loaded page components
│       │   └── ...                         # (see Section C for page list)
│       └── lib/
│           ├── api.ts                      # apiClient — HTTP wrapper with base URL and auth headers
│           ├── query-client.ts             # TanStack QueryClient singleton
│           ├── utils.ts                    # General utilities (cn(), formatters)
│           └── id.ts                       # ID generation helpers
│
└── server/                                 # Node.js + Express backend
    ├── .env                                # Local development env (DATABASE_URL, JWT secrets, PORT=5004)
    ├── package.json
    ├── prisma/
    │   ├── schema.prisma                   # MySQL 8 schema (45 models, all enums)
    │   ├── seed.ts                         # Development seed data
    │   ├── seed-default-users.ts           # Idempotent default SuperAdmin accounts (8 users)
    │   ├── seed-comprehensive-test.ts      # Two synthetic test tenants (double-block sports/lab, day-pinned sports)
    │   ├── reset-comprehensive-test.ts     # Idempotent reset for the two test tenants
    │   ├── seed-holy-angel.ts              # Holy Angel School dataset seed/repair helpers
    │   ├── seed-demo-allocations.ts        # Demo subject allocations/assignments
    │   └── import-company-data.mjs         # Dependency-free company Excel import (dry-run/--apply/--verify)
    └── src/
        ├── index.ts                        # Server entry — createApp() + Socket.IO + listen on PORT
        ├── app.ts                          # Express app factory (helmet, cors, cookie-parser, passport, routes)
        ├── config/
        │   ├── env.ts                      # Zod-validated environment config
        │   ├── prisma.ts                   # getPrisma() singleton
        │   ├── passport.ts                 # Passport JWT + Google OAuth strategies
        │   ├── socket.ts                   # Socket.IO server config + JWT handshake + room isolation
        │   └── client-origins.ts
        ├── database/
        │   └── database.schemas.ts         # listQuerySchema (limit/offset Zod schema)
        ├── middleware/
        │   ├── auth.middleware.ts          # requireAuth, requireAdmin, authenticateJwtMiddleware, optionalJwtMiddleware
        │   ├── error.middleware.ts         # Central error handler
        │   ├── logging.middleware.ts       # Morgan HTTP logging
        │   ├── not-found.middleware.ts     # 404 handler
        │   └── request-context.middleware.ts
        ├── modules/                        # 35 domain modules (see Section B)
        │   └── ...
        ├── routes/
        │   ├── index.ts                    # All 35 routers mounted under /api
        │   └── health.routes.ts            # GET /health → { status: "ok" }
        ├── types/
        │   └── express.d.ts                # Express Request augmentation (user, schoolId)
        └── utils/
            ├── api-error.ts
            ├── async-handler.ts
            ├── http-response.ts
            ├── school-scope.ts         # getSchoolScopeFromRequest()
            ├── realtime.ts             # Socket.IO emit helpers
            └── id.ts
```

---

## B. Module Inventory

39 domain modules live under `server/src/modules/`, all mounted under `/api` in `routes/index.ts`.

| Module               | Mount path                  | Status                                                                                                                     |
| -------------------- | --------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| auth                 | `/api/auth`                 | Implemented                                                                                                                |
| users                | `/api/users`                | Implemented                                                                                                                |
| teachers             | `/api/teachers`             | Implemented                                                                                                                |
| classes              | `/api/classes`              | Implemented                                                                                                                |
| rooms                | `/api/rooms`                | Implemented                                                                                                                |
| subjects             | `/api/subjects`             | Implemented                                                                                                                |
| schedules            | `/api/schedules`            | Implemented (conflict engine real)                                                                                         |
| schedule-requests    | `/api/schedule-requests`    | Implemented (approval workflow real)                                                                                       |
| schools              | `/api/schools`              | Implemented                                                                                                                |
| settings             | `/api/settings`             | Implemented                                                                                                                |
| timeslots            | `/api/timeslots`            | Implemented                                                                                                                |
| notifications        | `/api/notifications`        | Partial — in-app + Socket.IO real; email transport real (SMTP env required); WhatsApp service real (unwired); WebPush none |
| rbac                 | `/api/rbac`                 | Partial — overrides stored via API, NOT enforced server-side                                                               |
| substitutions        | `/api/substitutions`        | Implemented (ranking, suggestions, assign)                                                                                 |
| ai                   | `/api/ai`                   | Implemented (backend only) — read-only Ollama, no tool-calling                                                             |
| analytics            | `/api/analytics`            | Implemented (dashboard/workload/room-utilization/fairness/subject)                                                         |
| generator            | `/api/generator`            | Implemented — `/generate` persists; `/repair` is a stub alias of `/solve`                                                  |
| audit                | `/api/audit`                | Implemented                                                                                                                |
| calendar             | `/api/calendar`             | Implemented (overrides/holidays CRUD)                                                                                      |
| duties               | `/api/duties`               | Partial — create/list API, no UI                                                                                           |
| extra-lectures       | `/api/extra-lectures`       | Implemented                                                                                                                |
| exams                | `/api/exams`                | Partial — create/list API, no UI                                                                                           |
| health-index         | `/api/health-index`         | Partial — violation counts hardcoded to 0                                                                                  |
| syllabus             | `/api/syllabus`             | Implemented                                                                                                                |
| reports              | `/api/reports`              | Implemented (teacher-workload, substitutions, room-utilization, subject-distribution, extra-lectures, syllabus-progress)   |
| bell-schedules       | `/api/bell-schedules`       | Implemented (templates, blocks, clone, reorder, isDefault)                                                                 |
| teacher-absences     | `/api/teacher-absences`     | Implemented                                                                                                                |
| subject-allocations  | `/api/subject-allocations`  | Partial — API only (no UI)                                                                                                 |
| teacher-assignments  | `/api/teacher-assignments`  | Partial — API only (no UI)                                                                                                 |
| timetable-versions   | `/api/timetable-versions`   | Partial — state machine real, no UI, no compare                                                                            |
| departments          | `/api/departments`          | Implemented                                                                                                                |
| teacher-availability | `/api/teacher-availability` | Partial — backend only, no UI                                                                                              |
| teacher-leaves       | `/api/teacher-leaves`       | Implemented                                                                                                                |
| academic-years       | `/api/academic-years`       | Implemented                                                                                                                |
| holidays             | `/api/holidays`             | Implemented                                                                                                                |
| sections             | `/api/sections`             | Implemented                                                                                                                |
| student-groups       | `/api/student-groups`       | Implemented                                                                                                                |
| elective-baskets     | `/api/elective-baskets`     | Implemented                                                                                                                |
| portals              | `/api/portals`              | Partial — read-only student/parent timetable APIs                                                                          |

---

## C. Pages (client/src/pages/*.tsx — 52)

| Page                       | Purpose                                                                                                                             |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `Login.tsx`                | Email/password + Google login (default route for signed-out users)                                                                  |
| `Register.tsx`             | Account registration                                                                                                                |
| `GoogleAuthCallback.tsx`   | OAuth redirect handler                                                                                                              |
| `Onboarding.tsx`           | First-run onboarding                                                                                                                |
| `CreateSchool.tsx`         | Create a school tenant                                                                                                              |
| `Dashboard.tsx`            | School dashboard stats (consumes `/api/analytics/dashboard`)                                                                        |
| `InteractiveTimetable.tsx` | Interactive timetable grid (click-edit/swap/cancel, slot locking, generation-options dialog, teacher code + lab/theory cell coding) |
| `Schedule.tsx`             | Timetable view (custom grid + print options)                                                                                        |
| `Classes.tsx`              | Class list CRUD (incl. stream/sub-stream, class teacher, games day/period, edit mode)                                               |
| `ElectiveBaskets.tsx`      | Elective basket CRUD (name, class scope, subject set, min/max choices)                                                              |
| `ClassDetails.tsx`         | Class detail (YatraSathi shell + DataGrid example)                                                                                  |
| `Subjects.tsx`             | Subject CRUD (category + max concurrent classes)                                                                                    |
| `SubjectAllocations.tsx`   | Subject-to-class weekly quota allocation UI                                                                                         |
| `Teachers.tsx`             | Teacher CRUD                                                                                                                        |
| `Rooms.tsx`                | Room CRUD                                                                                                                           |
| `TimeSlots.tsx`            | Time slot CRUD                                                                                                                      |
| `Absences.tsx`             | Teacher absence recording                                                                                                           |
| `Substitutions.tsx`        | Substitution management                                                                                                             |
| `BellSchedules.tsx`        | Bell schedule templates/blocks                                                                                                      |
| `AcademicYears.tsx`        | Academic year CRUD                                                                                                                  |
| `Departments.tsx`          | Department CRUD                                                                                                                     |
| `ExtraLectures.tsx`        | Extra lecture requests                                                                                                              |
| `TeacherLeaves.tsx`        | Teacher leave management                                                                                                            |
| `TeacherAssignments.tsx`   | Subject→teacher assignment UI                                                                                                       |
| `SyllabusProgress.tsx`     | Syllabus progress tracking                                                                                                          |
| `SchoolCalendar.tsx`       | Holidays / calendar overrides                                                                                                       |
| `Analytics.tsx`            | Analytics views                                                                                                                     |
| `Reports.tsx`              | Reports (teacher workload + CSV)                                                                                                    |
| `Notifications.tsx`        | In-app notification center                                                                                                          |
| `MyRequests.tsx`           | Teacher: my schedule-change requests                                                                                                |
| `RequestDetails.tsx`       | Request detail view                                                                                                                 |
| `RequestHistory.tsx`       | Request history                                                                                                                     |
| `PendingApprovals.tsx`     | Admin approval queue                                                                                                                |
| `TimetableVersions.tsx`    | Timetable version lifecycle UI                                                                                                      |
| `Admin.tsx`                | Admin console                                                                                                                       |
| `Platform.tsx`             | Platform-level administration                                                                                                       |
| `RbacMatrix.tsx`           | RBAC override matrix UI                                                                                                             |
| `AiAssistant.tsx`          | AI chat UI (Ollama)                                                                                                                 |
| `StudentPortal.tsx`        | Student portal (placeholder — feature pending)                                                                                      |
| `Settings.tsx`             | User/school settings                                                                                                                |
| `SystemSettings.tsx`       | System settings                                                                                                                     |
| `UserManagement.tsx`       | User account management                                                                                                             |
| `Profile.tsx`              | User profile                                                                                                                        |
| `ResourcePage.tsx`         | Generic resource list wrapper                                                                                                       |
| `Loading.tsx`              | Loading state                                                                                                                       |
| `NotFound.tsx`             | 404                                                                                                                                 |
| `Forbidden.tsx`            | 403                                                                                                                                 |
| `ForgotPassword.tsx`       | Password reset request form                                                                                                         |
| `ResetPassword.tsx`        | Password reset token form                                                                                                           |
| `Unauthorized.tsx`         | 401                                                                                                                                 |
| `ServerError.tsx`          | 500                                                                                                                                 |
| `SessionExpired.tsx`       | Session-expired state                                                                                                               |

---

## D. Feature Implementation Map

### Authentication

| Layer            | Location                                                                                                                                                                                                                                                                                               |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Frontend pages   | `Login`, `Register`, `ForgotPassword`, `ResetPassword`, `GoogleAuthCallback`                                                                                                                                                                                                                           |
| Frontend feature | `features/auth/` (incl. `view-role.ts` for SuperAdmin/Admin/Teacher switching)                                                                                                                                                                                                                         |
| Backend routes   | `/api/auth/*` (login/register/refresh/logout, Google OAuth, forgot/reset password)                                                                                                                                                                                                                     |
| Backend service  | `modules/auth/auth.service.ts`, `token.service.ts`, `password.service.ts`, `auth.routes.ts`                                                                                                                                                                                                            |
| Database tables  | `users`, `refresh_tokens`, `password_reset_tokens`                                                                                                                                                                                                                                                     |
| Status           | Implemented — email/password + Google OAuth (restricted to accounts with a `SchoolMembership` or school-scoped teacher profile; `403 NOT_INSTITUTION_MEMBER` otherwise) + password reset; `/` redirects to `/dashboard` (authenticated) or `/login` via `RootRedirect`; MFA/session management pending |

---

### Multi-Tenancy (School Scoping)

| Layer              | Location                                                          |
| ------------------ | ----------------------------------------------------------------- |
| Frontend feature   | `features/schools/school-context.tsx`                             |
| Backend middleware | `x-school-id` header read by `getSchoolScopeFromRequest()`        |
| Backend routes     | `/api/schools/*`                                                  |
| Database tables    | `schools`, `school_memberships`, `invitations`, `school_settings` |
| Status             | Implemented                                                       |

---

### RBAC

| Layer            | Location                                                                                                          |
| ---------------- | ----------------------------------------------------------------------------------------------------------------- |
| Frontend page    | `RbacMatrix`                                                                                                      |
| Frontend feature | `features/auth/permissions.ts` (static role → permission map)                                                     |
| Backend routes   | `/api/rbac/overrides`                                                                                             |
| Database table   | `rbac_overrides`                                                                                                  |
| Status           | Partial — overrides stored but NOT enforced server-side; frontend nav is hardcoded and does not consume overrides |

---

### Teacher Management

| Layer          | Location                                                                   |
| -------------- | -------------------------------------------------------------------------- |
| Frontend page  | `Teachers`                                                                 |
| Backend routes | `/api/teachers/*`                                                          |
| Database table | `teachers`                                                                 |
| Status         | Implemented — CRUD; availability has backend only, workload limits pending |

---

### Bell Schedules

| Layer           | Location                                                                                          |
| --------------- | ------------------------------------------------------------------------------------------------- |
| Frontend page   | `BellSchedules`                                                                                   |
| Backend routes  | `/api/bell-schedules/*`                                                                           |
| Backend service | `modules/bell-schedules/bell-schedules.service.ts`                                                |
| Database tables | `bell_schedules`, `bell_time_blocks`                                                              |
| Status          | Implemented — templates, blocks, clone, reorder, auto-duration, default. No shifts / A-B rotation |

---

### Schedule (Timetable Entry)

| Layer            | Location                                                                                                   |
| ---------------- | ---------------------------------------------------------------------------------------------------------- |
| Frontend pages   | `Schedule`, `schedule-view.tsx` (FullCalendar, editable=false)                                             |
| Frontend feature | `features/schedules/`                                                                                      |
| Backend routes   | `/api/schedules/*`                                                                                         |
| Backend service  | `schedules.service.ts`, `conflicts.service.ts` (teacher/class/room + shared subject/room concurrency caps) |
| Database tables  | `schedules`, `subjects.maxConcurrentClasses`, `rooms.maxConcurrentClasses`                                 |
| Status           | Partial — CRUD + conflict detection + CSV + A4 print; no drag-drop editor                                  |

---

### Timetable Generation

| Layer            | Location                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Frontend trigger | "Auto-Generate Timetable" options dialog on `InteractiveTimetable` (first-period class teacher / games periods / elective baskets flags)                                                                                                                                                                                                                                                                                              |
| Backend routes   | `/api/generator/generate`                                                                                                                                                                                                                                                                                                                                                                                                             |
| Backend service  | `generator.service.ts`                                                                                                                                                                                                                                                                                                                                                                                                                |
| Solver           | `solver/main.py` (FastAPI + OR-Tools CP-SAT, started by `pnpm dev`)                                                                                                                                                                                                                                                                                                                                                                   |
| Status           | Implemented — `autoGenerate` calls OR-Tools (or built-in fallback), supports pinned first-period class-teacher and per-class games lectures, same-slot elective-basket placement, lab↔theory pairing, shared subject/room `maxConcurrentClasses`, pre/post validation with double-block repair, and persists to `schedules`; raw `/generator/solve` passthrough does not persist; `/generator/repair` is an unwired alias of `/solve` |

---

### Substitutions

| Layer           | Location                                                            |
| --------------- | ------------------------------------------------------------------- |
| Frontend page   | `Substitutions`                                                     |
| Backend routes  | `/api/substitutions/*`                                              |
| Backend service | `substitutions.service.ts` (candidate ranking, suggestions, assign) |
| Database tables | `substitutions`, `teacher_absences`                                 |
| Status          | Implemented — no bulk upload (`absence_upload_batches` unused)      |

---

### Notifications & Delivery

| Layer             | Location                                                                                                                     |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Frontend page     | `Notifications`                                                                                                              |
| Frontend provider | `features/realtime/realtime-provider.tsx`                                                                                    |
| Backend routes    | `/api/notifications/*`                                                                                                       |
| Backend service   | `notifications.service.ts`, `delivery.service.ts` (WhatsApp + nodemailer SMTP email)                                         |
| Database tables   | `notifications`, `password_reset_tokens` (auth email), `notification_delivery_logs` (unused), `notification_outbox` (unused) |
| Status            | Partial — in-app + Socket.IO real; email transport real but `SMTP_*` unset; WhatsApp service real but unwired; WebPush none  |

---

### AI Gateway (Backend Only)

| Layer           | Location                                               |
| --------------- | ------------------------------------------------------ |
| Frontend page   | `AiAssistant`                                          |
| Backend routes  | `/api/ai/ask`                                          |
| Backend service | `modules/ai/ai.service.ts` (Ollama `qwen3:8b`)         |
| Status          | Implemented (backend only, read-only, no tool-calling) |

---

### Timetable Versioning

| Layer           | Location                                                                                                        |
| --------------- | --------------------------------------------------------------------------------------------------------------- |
| Backend routes  | `/api/timetable-versions/*`                                                                                     |
| Backend service | `timetable-versions.service.ts` (state machine)                                                                 |
| Database table  | `timetable_versions`                                                                                            |
| Status          | Partial — Draft/Generated/UnderReview/Approved/Published/Archived state machine real; no UI, no version compare |

---

### YatraSathi ERP Shell

| Layer         | Location                                |
| ------------- | --------------------------------------- |
| Component     | `components/layout/YatraSathiShell.tsx` |
| Design tokens | `design-system/tokens.css`              |
| Example page  | `ClassDetails.tsx`                      |
| Status        | Implemented                             |

---

### DataGrid

| Layer        | Location                                                                                              |
| ------------ | ----------------------------------------------------------------------------------------------------- |
| Component    | `components/data-grid/DataGrid.tsx`                                                                   |
| Features     | ColumnFilterRow (first-row per-column filters), combined AND filtering, sorting, row count status bar |
| Example page | `ClassDetails.tsx`                                                                                    |
| Status       | Implemented                                                                                           |

---

## E. Data Flow Documentation

### Flow 1 — User Login → JWT → Protected API Call

```
Client: POST /api/auth/login { email, password }
  → auth.controller.ts: parse body with Zod
  → auth.service.ts: getPrisma().user.findUnique({ where: { email } })
  → password.service.ts: argon2.verify(passwordHash, password)
  → token.service.ts: sign access token (JWT, 15m) + sign refresh token (JWT, 7d)
  → store hashed refresh token in refresh_tokens table
  → set HTTP-only cookie with refresh token
  → respond: { data: { user, accessToken } }

Client: GET /api/teachers (Authorization: Bearer <accessToken>)
  → auth.middleware.ts: authenticateJwtMiddleware
    → Passport JWT strategy: verify signature + decode payload → req.user
  → teachers.controller.ts: getSchoolScopeFromRequest(req) → schoolId from req.user or x-school-id header
  → teachers.service.ts: getPrisma().teacher.findMany({ where: { schoolId } })
  → respond: { data: [...teachers] }
```

---

### Flow 2 — Create Schedule Entry → Conflict Check → Save → Socket.IO Broadcast

```
Client: POST /api/schedules { teacherId, classId, subjectId, roomId, timeSlotId, dayOfWeek }
  → schedules.controller.ts: Zod validation
  → conflicts.service.ts: check TeacherOverlap, RoomOverlap, ClassOverlap, DuplicateEntry, SchoolClosed, BreakPeriod
    → if conflict: throw ApiError(409, ..., structured conflict listing)
  → schedules.service.ts: getPrisma().schedule.create(...)
  → realtime.ts: io.to(`school:${schoolId}`).emit(...)
  → respond: 201 { data: newSchedule }
```

---

### Flow 3 — Generate Timetable → Solver → Persisted Assignments

```
Client: POST /api/generator/generate { preserveLocked, replaceExisting, firstPeriodClassTeacher, gamesPeriods, electiveBaskets, days? }
  → generator.controller.ts: requireAuth + Admin role check
  → generator.service.ts:
    1. Zod-validate input; load classes/allocations/assignments/slots/rooms/locked/elective baskets
    2. Pin first-period class-teacher lectures + per-class games periods (kind-tagged placements)
    3. POST http://SOLVER_SERVICE_URL/solve with normalized payload
       solver/main.py: CP-SAT model, hard constraints + soft spread penalties
    4. Built-in fallback scheduler when solver unreachable; collision filter vs pins/locked
    5. Elective-basket post-pass: same-slot placement across rooms/teachers
    6. Room assignment (home rooms / lab rooms), post-validation with double-block repair
    7. Persist placements to `schedules` (replaceExisting deletes unlocked rows first)
  → respond: { engine, status, createdCount, unplacedCount, diagnostics }
```

---

### Flow 4 — Schedule Request (Teacher Edit) → Admin Approval → Schedule Updated

```
Teacher: POST /api/schedule-requests { scheduleId, proposed* fields, reason }
  → schedule-requests.controller.ts: Zod validation
  → schedule-requests.service.ts: create ScheduleRequest { requestStatus: 'Pending' }
  → notification sent to Admin via Socket.IO

Admin: PUT /api/schedule-requests/:id/approve
  → schedule-requests.service.ts:
    - Check conflicts for proposed changes
    - If conflict: reject
    - If clean: update Schedule with proposed values
    - Set ScheduleRequest.requestStatus = 'Approved'
  → notification sent to Teacher via Socket.IO
  → respond: { data: updatedRequest }
```

---

### Flow 5 — AI Query → /api/ai/ask → Ollama → Response

```
Client: POST /api/ai/ask { question: "Why is Teacher FSH free on Tuesday Period 4?" }
  → requireAuth middleware
  → ai.controller.ts: parse body
  → ai.service.ts:
    - POST to OLLAMA_BASE_URL (qwen3:8b) with school context + question
    - If Ollama unreachable: return a graceful fallback message
    - If response received: return { answer: ollama_response_text }
  → respond: { data: { answer } }
  Read-only: the AI never writes timetable entries or executes SQL.
```

---

## F. Database Reference

MySQL 8, `prisma/schema.prisma`, 36 models. All primary keys are UUIDs stored as `CHAR(36)`.

| Model                   | Table                        | Key Fields                                                                                                                                                                  |
| ----------------------- | ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| User                    | `users`                      | id, email, passwordHash, googleId, role, isActive                                                                                                                           |
| School                  | `schools`                    | id, name, slug, timezone, academicYear, ownerId, isActive                                                                                                                   |
| SchoolMembership        | `school_memberships`         | id, schoolId, userId, role                                                                                                                                                  |
| Invitation              | `invitations`                | id, schoolId, email, tokenHash, role, status, expiresAt                                                                                                                     |
| Teacher                 | `teachers`                   | id, schoolId (nullable), userId (unique), fullName, employeeCode, department, numericCode (CHAR 3), alphaCode (CHAR 3), whatsappNumber                                      |
| Subject                 | `subjects`                   | id, schoolId (nullable), ownerId, name, shortCode, color                                                                                                                    |
| Room                    | `rooms`                      | id, schoolId (nullable), ownerId, roomNumber, building, capacity, roomType                                                                                                  |
| Class                   | `classes`                    | id, schoolId (nullable), ownerId, name, section, academicYear                                                                                                               |
| TimeSlot                | `time_slots`                 | id, schoolId (nullable), ownerId, label, slotType, sortOrder, periodNumber, startTime, endTime, isBreak                                                                     |
| Schedule                | `schedules`                  | id, schoolId (nullable), teacherId, classId, subjectId, roomId (nullable), timeSlotId, dayOfWeek, status                                                                    |
| ScheduleRequest         | `schedule_requests`          | id, schoolId, scheduleId, teacherId, proposed* fields, reason, requestStatus, reviewedById                                                                                  |
| Notification            | `notifications`              | id, schoolId, userId, title, message, type, isRead                                                                                                                          |
| AuditLog                | `audit_logs`                 | id, schoolId, actorId, entity, entityId, action, previousData, newData, timestamp                                                                                           |
| SchoolSettings          | `school_settings`            | id, schoolId (unique), singletonKey, schoolName, workingDays, academicYear, defaultPeriodLength                                                                             |
| RefreshToken            | `refresh_tokens`             | id, userId, tokenHash (unique), expiresAt, revokedAt                                                                                                                        |
| BellSchedule            | `bell_schedules`             | id, schoolId, name, templateType, isActive, isDefault, effectiveFrom/To, applicableDays                                                                                     |
| BellTimeBlock           | `bell_time_blocks`           | id, bellScheduleId, label, blockType, periodNumber, startTime, endTime, durationMinutes, sortOrder, isBreak, isSchedulable, isFixed                                         |
| TimetableVersion        | `timetable_versions`         | id, schoolId, classId, academicYear, versionName, versionNumber, status, bellScheduleId, approvedById, publishedById                                                        |
| TeacherAbsence          | `teacher_absences`           | id, schoolId, teacherId, absenceDate, absenceType, affectedPeriods, uploadBatchId, markedById, isCancelled                                                                  |
| AbsenceUploadBatch      | `absence_upload_batches`     | id, schoolId, uploadedById, originalFilename, fileType, totalRows/matchedRows/... , processingStatus                                                                        |
| Substitution            | `substitutions`              | id, schoolId, absenceId, originalScheduleId, originalTeacherId, substituteTeacherId, classId, subjectId, roomId, timeSlotId, dayOfWeek, substitutionDate, status, rankScore |
| NotificationDeliveryLog | `notification_delivery_logs` | id, schoolId, substitutionId, recipientUserId, channel, templateRef, status, providerResponse, failureReason, retryCount                                                    |
| SubjectAllocation       | `subject_allocations`        | id, schoolId, subjectId, classId, weeklyMinPeriods, weeklyTargetPeriods, weeklyMaxPeriods, isExactQuota, exactQuota, requiresLab/Double/Triple, preferMorning, maxPerDay    |
| TeacherAssignment       | `teacher_assignments`        | id, schoolId, teacherId, subjectId, classId (nullable)                                                                                                                      |
| RbacOverride            | `rbac_overrides`             | id, schoolId, userId, module, actions (Json)                                                                                                                                |
| ExamSchedule            | `exam_schedules`             | id, schoolId, subjectId, classId, roomId, invigilatorId, examDate, startTime, durationMinutes                                                                               |
| DutyAllocation          | `duty_allocations`           | id, schoolId, teacherId, dutyType, dayOfWeek, location                                                                                                                      |
| SyllabusProgress        | `syllabus_progress`          | id, schoolId, classId, subjectId, totalChapters, completedChapters                                                                                                          |
| CalendarOverride        | `calendar_overrides`         | id, schoolId, date, followDayOfWeek, reason                                                                                                                                 |
| ExtraLectureRequest     | `extra_lecture_requests`     | id, schoolId, teacherId, classId, subjectId, proposedDate, proposedSlotId, reason, status                                                                                   |
| SchoolHoliday           | `school_holidays`            | id, schoolId, name, date, endDate, holidayType, description                                                                                                                 |
| TeacherLeave            | `teacher_leaves`             | id, schoolId, teacherId, leaveType, fromDate, toDate, reason, status, reviewedById                                                                                          |
| TeacherAvailability     | `teacher_availability`       | id, schoolId, teacherId, dayOfWeek, timeSlotId, available, isProtected, notes                                                                                               |
| Department              | `departments`                | id, schoolId, name, code, headTeacherId                                                                                                                                     |
| AcademicYear            | `academic_years`             | id, schoolId, name, startDate, endDate, isActive                                                                                                                            |
| NotificationOutbox      | `notification_outbox`        | id, schoolId, recipientId, channel, subject, body, templateRef, status, retryCount, lastError, sentAt                                                                       |

---

## G. API Reference

All routes are mounted under `/api`. Auth column: None / Required (JWT) / Admin (JWT + `requireAdmin`).

### Auth

| Method | Path                        | Auth     | Description               |
| ------ | --------------------------- | -------- | ------------------------- |
| POST   | `/api/auth/register`        | None     | Register new user         |
| POST   | `/api/auth/login`           | None     | Login with email/password |
| POST   | `/api/auth/logout`          | Required | Revoke session            |
| POST   | `/api/auth/refresh`         | Cookie   | Rotate refresh token      |
| GET    | `/api/auth/me`              | Required | Current user              |
| GET    | `/api/auth/google`          | None     | Google OAuth redirect     |
| GET    | `/api/auth/google/callback` | None     | Google OAuth callback     |

### Schools, Users, Settings

| Method  | Path                      | Auth             | Description               |
| ------- | ------------------------- | ---------------- | ------------------------- |
| POST    | `/api/schools`            | Required         | Create school             |
| GET     | `/api/schools`            | Required         | List user's schools       |
| GET     | `/api/schools/:id`        | Required         | Get school details        |
| PUT     | `/api/schools/:id`        | Admin            | Update school             |
| POST    | `/api/schools/:id/invite` | Admin            | Generate invitation       |
| POST    | `/api/schools/join`       | Required         | Join via invitation token |
| GET     | `/api/users`              | Admin            | List users                |
| PUT     | `/api/users/:id`          | Admin            | Update user               |
| GET/PUT | `/api/settings`           | Required / Admin | School settings           |

### Academic CRUD

| Resource       | Path                  | Notes              |
| -------------- | --------------------- | ------------------ |
| teachers       | `/api/teachers`       | CRUD               |
| classes        | `/api/classes`        | CRUD               |
| rooms          | `/api/rooms`          | CRUD               |
| subjects       | `/api/subjects`       | CRUD               |
| timeslots      | `/api/timeslots`      | CRUD               |
| departments    | `/api/departments`    | CRUD               |
| academic-years | `/api/academic-years` | CRUD               |
| holidays       | `/api/holidays`       | CRUD               |
| calendar       | `/api/calendar`       | Overrides/holidays |
| bell-schedules | `/api/bell-schedules` | Templates + blocks |

### Scheduling & Workflow

| Method              | Path                                                                                                                                               | Auth             | Description                                                                                                     |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- | --------------------------------------------------------------------------------------------------------------- |
| GET/POST/PUT/DELETE | `/api/schedules`                                                                                                                                   | Required / Admin | Timetable entries (+ `/import`, `/export`)                                                                      |
| GET/POST            | `/api/schedule-requests`                                                                                                                           | Required         | List / submit                                                                                                   |
| PUT                 | `/api/schedule-requests/:id/approve\|reject`                                                                                                       | Admin            | Review                                                                                                          |
| POST                | `/api/generator/generate`                                                                                                                          | Admin            | Auto-generate + persist timetable (OR-Tools CP-SAT)                                                             |
| GET                 | `/api/analytics/*`                                                                                                                                 | Required         | dashboard / teacher-workload / room-utilization / fairness / summary                                            |
| GET                 | `/api/reports/*`                                                                                                                                   | Required         | teacher-workload / substitutions / room-utilization / subject-distribution / extra-lectures / syllabus-progress |
| GET/POST            | `/api/substitutions/*`                                                                                                                             | Required         | List, suggestions, assign                                                                                       |
| GET/POST            | `/api/teacher-absences/*`                                                                                                                          | Required         | Absence CRUD                                                                                                    |
| GET/POST/PUT        | `/api/timetable-versions/*`                                                                                                                        | Required         | Version state machine                                                                                           |
| GET/POST            | `/api/exams`, `/api/duties`                                                                                                                        | Required         | Create/list (no UI)                                                                                             |
| GET/POST            | `/api/extra-lectures`, `/api/syllabus`, `/api/teacher-leaves`, `/api/teacher-availability`, `/api/subject-allocations`, `/api/teacher-assignments` | Required         | Various CRUD                                                                                                    |
| GET/PUT             | `/api/rbac/overrides`                                                                                                                              | Admin            | RBAC overrides (stored, not enforced)                                                                           |

### Notifications, AI, Audit, Health

| Method         | Path                   | Auth     | Description                                 |
| -------------- | ---------------------- | -------- | ------------------------------------------- |
| GET/PUT/DELETE | `/api/notifications/*` | Required | In-app notifications                        |
| POST           | `/api/ai/ask`          | Required | Submit question to Ollama AI                |
| GET            | `/api/audit`           | Admin    | List audit logs                             |
| GET            | `/api/health-index/*`  | Required | Health index (violation counts hardcoded 0) |
| GET            | `/health`              | None     | Service health check                        |

---

## H. Integrations

| Integration                  | Type             | Location                                                                                          | Status                                                |
| ---------------------------- | ---------------- | ------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| Prisma + MySQL 8             | ORM + database   | `server/src/config/prisma.ts`, `prisma/schema.prisma`                                             | Implemented                                           |
| Socket.IO (server)           | Real-time events | `server/src/config/socket.ts`, `utils/realtime.ts`                                                | Implemented                                           |
| Socket.IO (client)           | Real-time events | `client/src/features/realtime/realtime-provider.tsx`                                              | Implemented                                           |
| Passport.js JWT              | Authentication   | `server/src/config/passport.ts`                                                                   | Implemented                                           |
| Passport.js Google OAuth 2.0 | Social login     | `server/src/config/passport.ts`, `google-oauth.service.ts`                                        | Implemented                                           |
| Argon2                       | Password hashing | `server/src/modules/auth/password.service.ts`                                                     | Implemented                                           |
| OR-Tools CP-SAT              | Timetable solver | `solver/main.py`, called by `generator.service.ts`; started by `pnpm dev` (and `pnpm dev:solver`) | Implemented (persisted via `/api/generator/generate`) |
| Ollama AI (`qwen3:8b`)       | LLM gateway      | `server/src/modules/ai/ai.service.ts`                                                             | Implemented (backend only, read-only)                 |
| WhatsApp Business Cloud API  | Notifications    | `server/src/modules/notifications/delivery.service.ts`                                            | Implemented (backend only, unwired)                   |
| FullCalendar                 | Calendar UI      | `client/src/features/schedules/schedule-view.tsx`                                                 | Implemented (read-only, editable=false)               |
| Redis + BullMQ               | Background jobs  | Planned                                                                                           | [PENDING]                                             |
| SMTP email                   | Email delivery   | Planned (stub)                                                                                    | [PENDING]                                             |

---

## I. Known Issues

| ID      | Issue                                                                                                                                            | Severity |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | -------- |
| BUG-003 | RBAC overrides are stored (`/api/rbac/overrides`) but NOT enforced server-side; frontend `permissions.ts` uses a static map and nav is hardcoded | High     |
| BUG-004 | `/generator/repair` is a stub wrapper; raw `/generator/solve` does not persist (the `/generator/generate` path now persists results)             | Medium   |
| BUG-005 | Solver `/solve` has no `SOLVER_API_KEY` authentication                                                                                           | High     |
| BUG-006 | No drag-and-drop timetable editor (FullCalendar `editable=false`, dialog forms only)                                                             | High     |
| BUG-007 | Timetable versions have a real state machine but no UI and no version compare                                                                    | Medium   |
| BUG-008 | Bell schedules exist but have no shift / A-B week rotation support                                                                               | Medium   |
| BUG-009 | SubjectAllocation and TeacherAssignment have APIs but no UI                                                                                      | Medium   |
| BUG-010 | Teacher availability backend exists but has no UI                                                                                                | Medium   |
| BUG-011 | `AbsenceUploadBatch` (bulk absence upload) is unused                                                                                             | Medium   |
| BUG-012 | `NotificationDeliveryLog` and `NotificationOutbox` models are unused; WhatsApp service unwired; Email is a stub                                  | Medium   |
| BUG-013 | No student or parent portals (`StudentPortal` is a placeholder)                                                                                  | Medium   |
| BUG-014 | Health-index violation counts are hardcoded to 0                                                                                                 | Low      |

---

## J. Architecture Decisions

### MySQL 8 over PostgreSQL

MySQL 8 matches the confirmed local development setup (password in `.env` verified). The schema is fully modelled with Prisma's MySQL datasource. Switching would require a full migration with zero benefit at this stage.

### Prisma ORM retained (not replaced with Sequelize)

Prisma is already configured and working with the MySQL 8 datasource. It provides strong TypeScript type generation, a migration system, and a readable schema format. Replacing it with Sequelize would add migration risk without functional gain.

### OR-Tools CP-SAT for timetable generation

CP-SAT is a proven, deterministic constraint satisfaction solver. It guarantees that hard constraints are either satisfied or the problem is correctly declared infeasible. Heuristic or random approaches cannot make this guarantee. OR-Tools is maintained by Google and is production-tested at scale.

### Ollama for self-hosted AI

Ollama (`qwen3:8b`) avoids per-request API billing and keeps school data on premises. The application functions fully without AI: `ai.service.ts` returns a graceful fallback when Ollama is unreachable. The AI endpoint is read-only with no tool-calling. No paid API (OpenAI, Gemini, Claude) is wired.

### pnpm workspaces for monorepo

pnpm workspaces allow `@school-scheduler/shared` to be imported directly by both `client/` and `server/` as a local package. This keeps TypeScript types (request/response shapes, enums, route constants) consistent across the stack without code duplication.

### YatraSathiShell extracted as a reusable component

ERP-style data management pages (`ClassDetails`, `Teachers`, `Rooms`, etc.) share the same visual identity — pale blue side navigation, dark navy top bar, action toolbar, right panel, slate footer — without duplicating CSS or layout logic. The component reads all colors from `--ys-*` design tokens, so a theme change requires only updating `tokens.css`.

### JWT access + refresh token rotation

Access tokens are short-lived (15 min) to minimize the window of token misuse. Refresh tokens are stored hashed in the database (`refresh_tokens` table) so they can be revoked immediately on logout or compromise. This is preferable to pure stateless JWT for a school data platform where session invalidation matters.

### Socket.IO JWT handshake (not anonymous)

School timetable changes are sensitive. The Socket.IO handshake requires a valid JWT so unauthenticated clients cannot subscribe to school or user event rooms. Room names are `school:<id>` and `user:<id>`, not sequential integers, so room enumeration is not feasible.

---

## Added Infrastructure, Security, Resilience & Motion Modules (2027-01-02)

- `server/src/config/redis.ts` — Redis-compatible cache client with automatic in-memory fallback and `schoolCacheKey`.
- `server/src/config/tracing.ts` — Lightweight OpenTelemetry-compatible `withTraceSpan` wrapper (`OTEL_ENABLED=true`).
- `server/src/utils/resilience.ts` — `TtlCache`, `CircuitBreaker`, `withRetryBackoff`, rolling latency metrics, error tracker, and `verifyHmacSignature`.
- `server/src/utils/job-queue.ts` — Bounded `JobQueue` with backpressure, exponential backoff + jitter retries, and DLQ.
- `server/src/utils/object-storage.ts` — `ObjectStorageAdapter` (`LocalDiskStorageAdapter` default).
- `server/src/middleware/idempotency.middleware.ts` — `Idempotency-Key` deduplication middleware.
- `server/src/modules/auth/totp.service.ts` — RFC 6238 TOTP & SHA-256 backup codes.
- `server/src/modules/settings/feature-flags.ts` — Runtime feature flags store (`GET/PATCH /api/settings/feature-flags`).
- `client/src/components/motion/index.ts` — Barrel export of all 10 micro-interaction components.
- `client/src/components/ui/theme-toggle.tsx` — Light / Dark / System theme switcher.
- `client/src/components/ui/section-error-boundary.tsx` — Section-level React Error Boundary with retry.
- `client/src/hooks/use-debounced-value.ts` & `client/src/lib/image-utils.ts` — Debounce hook & WebP conversion helper.
- `infra/nginx-load-balancer.conf`, `infra/SCALABILITY_BLUEPRINT.md`, `scripts/load-test.js`, `.env.staging.example`, `docs/ROLLBACK_RUNBOOK.md`.
