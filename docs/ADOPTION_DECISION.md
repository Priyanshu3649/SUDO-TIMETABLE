# Adoption Decision

> Status verified against code: 2026-12-29

## Recommendation: **Option B — Adopt selected modules and replace unsuitable parts** (as the primary foundation, with controlled replacement of the database layer and addition of missing microservices).

*(Note: This is functionally adopting the repository as the primary codebase. MySQL 8 is now in place (`datasource` provider = `mysql`, `@db.Char(36)` UUIDs); the standalone Python + FastAPI + OR-Tools CP-SAT service exists under `solver/`; analytics and reports are fully implemented (not stubs); and the Ollama-based AI assistant lives in `server/src/modules/ai/`. Still outstanding: regenerating the MySQL migration baseline, and wiring the WhatsApp/Email delivery workers and Redis/BullMQ.)*

## Technical Evidence

1. **Strong Core Foundation**:
   - Authentication (`server/src/modules/auth/*`), multi-tenancy (`server/src/utils/school-scope.ts`, `schools/*`), core resource CRUD (`teachers`, `classes`, `rooms`, `subjects`, `timeslots`), timetable CRUD (`schedules/*`), and approval workflows (`schedule-requests/*`) are already implemented, typed, and structured cleanly.
   - The React 19 + TypeScript + Tailwind v4 + FullCalendar v6 frontend (`client/src/*`) is modern, modular, and includes PWA support.

2. **Cleanly Replaceable / Missing Parts**:
   - **Database**: MySQL 8 is already in place — `server/prisma/schema.prisma` uses `@db.Char(36)` IDs and `migration_lock.toml` is `provider = "mysql"`. The remaining step is regenerating the migration SQL for MySQL 8 (the checked-in migration files are still PostgreSQL DDL).
   - **Generator**: `server/src/modules/generator/generator.routes.ts` is a real, authenticated route that validates input and delegates to `generatorService.solve`, which calls the standalone Python + FastAPI + OR-Tools CP-SAT service in `solver/` (`solver/main.py`) over HTTP. There is no legacy solver to remove. Generator result persistence is still pending.
   - **Analytics & Reports**: `analytics` and `reports` are no longer placeholders — they expose real Prisma-backed endpoints (dashboard stats, teacher workload, room utilization, substitution fairness, subject distribution, syllabus progress).
   - **Notifications & Real-Time**: `socket.ts` now performs a JWT handshake and joins `user:<id>` / `school:<id>` rooms. In-app notifications are stored and broadcast over Socket.IO. A WhatsApp delivery service exists (`delivery.service.ts`) but is not yet wired into the notification flow, and email delivery is a stub. Redis/BullMQ is still absent.

3. **License & Commercial Use**:
   - Upstream repository is **MIT Licensed** (`LICENSE`, Copyright (c) 2026 Aurora-source).
   - Core dependencies (React, Express, Prisma, FullCalendar Core/DayGrid/TimeGrid/Interaction, Socket.IO, Zod, TailwindCSS) are MIT/Apache-2.0/BSD-licensed and commercially permissive.
   - **Action**: Preserve upstream `LICENSE` and copyright notice in all forks/distributions, and run aautomated license check (e.g. `license-checker`) once `node_modules` is installed in an online environment.

## Next Step
Await user approval before proceeding with the remaining target-architecture items: **MySQL migration baseline regeneration**, **Redis/BullMQ setup**, **notification delivery wiring (WhatsApp/Email)**, and the **Python OR-Tools solver result persistence / versioning UI**. (MySQL 8 schema configuration, the `solver/` OR-Tools service, and the Ollama AI assistant are already in place.)
