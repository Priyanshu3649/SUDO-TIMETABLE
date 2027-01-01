# Repository Audit: `Aurora-source/timetable-studio`

> Status verified against code: 2026-12-29

## 1. Overview
- **Repository**: `https://github.com/Aurora-source/timetable-studio` (`school-scheduler` v0.1.0)
- **Structure**: `pnpm` monorepo with `client/`, `server/`, `shared/`, `solver/`, and `docs/`.
- **Tech Stack**:
  - **Frontend**: React 19, Vite 6, TypeScript 5.7, TailwindCSS v4, TanStack Query v5, React Router v7, React Hook Form, Zod, FullCalendar v6, Socket.IO Client.
  - **Backend**: Node.js (20+), Express 4, TypeScript, Passport.js (JWT + Google OAuth 2.0), Argon2, Zod, Socket.IO v4, Prisma ORM v6.
  - **Solver**: Python + FastAPI + OR-Tools CP-SAT (`solver/main.py`, `solver/requirements.txt`).
  - **Database**: MySQL 8 via Prisma (`server/prisma/schema.prisma` `provider = "mysql"`, `@db.Char(36)` UUIDs; `migration_lock.toml` = `mysql`). Note: the 6 checked-in migration folders still contain PostgreSQL DDL and require regeneration for MySQL 8.
  - **Deployment**: PM2 (`ecosystem.config.js`), Nginx (`nginx.conf`), no Docker/containers.

## 2. Local Verification Status
- **Environment (original offline snapshot)**: `node` v26.8.2, `npm` 11.19.1. `pnpm`, `corepack`, `psql`, and `mysql` were not present in the local sandbox PATH, and `node_modules/` was not installed.
- **Install / Build / Tests**: Could not be executed in the original offline sandbox (`ENOTFOUND registry.npmjs.org` when attempting `npx pnpm`). Static inspection confirms:
  - Backend has 10 Vitest test files (`server/src/**/*.test.ts`).
  - Frontend has 14 Vitest test files (`client/src/**/*.test.ts`).
  - Strict TypeScript (`tsconfig.base.json`) and ESLint 9 (`eslint.config.mjs`) are configured.
- **Current status (2026-12-29)**: `node_modules/` is installed and a CI workflow is present (`.github/workflows/ci.yml`) running lint, typecheck, test, and build against Node 20 + pnpm 9.15.4. The test-file counts above still hold.

## 3. Module-by-Module Audit

### 3.1 Authentication & Authorization
- **Files**: `server/src/modules/auth/*`, `server/src/middleware/auth.middleware.ts`, `server/src/utils/school-scope.ts`.
- **Status**: Implemented. Supports email/password (Argon2), Google OAuth / ID token, JWT access tokens, refresh token rotation (`RefreshToken` model), and logout.
- **Authorization**: Coarse global roles (`PlatformAdmin`, `SchoolOwner`, `SchoolAdmin`, `PersonalTeacher`, `Teacher`, `Admin`, `SuperAdmin`) plus per-school `SchoolMembership` (`SchoolOwner`, `SchoolAdmin`, `Teacher`).

### 3.2 Multi-Tenancy
- **Files**: `server/src/utils/school-scope.ts`, `server/prisma/schema.prisma` (`School`, `SchoolMembership`, `Invitation`, `SchoolSettings`).
- **Status**: Implemented via `x-school-id` header. Supports both school-scoped workspaces (`schoolId != null`) and personal teacher mode (`schoolId == null`).

### 3.3 Core CRUD (Teachers, Classes, Subjects, Rooms, TimeSlots, Schedules)
- **Files**: `server/src/modules/{teachers,classes,rooms,subjects,timeslots,schedules,schedule-requests}/*`.
- **Status**: Implemented with Prisma queries, Zod validation, and conflict/uniqueness handling.
- **Timetable CRUD**: `schedules` module supports creating, listing, updating, archiving/publishing, and deleting schedule entries. `schedule-requests` implements teacher edit requests with admin approval/rejection.

### 3.4 Timetable Generator, Analytics & Reports
- **Files**: `server/src/modules/generator/*`, `server/src/modules/analytics/analytics.routes.ts`, `server/src/modules/reports/reports.routes.ts`, `solver/main.py`.
- **Status**: **Implemented**. `analytics` and `reports` expose real Prisma-backed endpoints (dashboard stats, teacher workload, room utilization/substitution fairness, subject distribution, syllabus progress). `generator.routes.ts` is an authenticated route that validates input and calls `generatorService.solve`, which invokes the standalone Python + FastAPI + OR-Tools CP-SAT service in `solver/` over HTTP. Generator result persistence is still pending.

### 3.5 Notifications & Real-Time
- **Files**: `server/src/modules/notifications/*`, `server/src/config/socket.ts`.
- **Status**: In-app notifications stored in MySQL and broadcast via Socket.IO. A WhatsApp delivery service exists (`delivery.service.ts`) but is not yet wired into the notification flow; email delivery (`sendEmailNotification`) is a stub. Redis/BullMQ is not present.
- **Security Note**: `server/src/config/socket.ts` now verifies a JWT on the handshake (`AUTH_REQUIRED` / `AUTH_INVALID`) and joins connections into `user:<id>` and `school:<id>` rooms.

### 3.6 Frontend & PWA
- **Files**: `client/src/pages/*`, `client/src/features/*`, `client/public/manifest.webmanifest`, `client/public/sw.js`.
- **Status**: Well-structured React 19 + TypeScript PWA with FullCalendar v6, TanStack Query, and 46 page components.
