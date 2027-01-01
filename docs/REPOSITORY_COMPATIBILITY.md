# Architecture Compatibility Assessment

> Status verified against code: 2026-12-29

Comparison of `Aurora-source/timetable-studio` against the target product architecture.

| Target Component | Candidate Implementation | Compatibility | Notes |
|---|---|---|---|
| **React + TypeScript PWA** | React 19 + Vite + TS + `manifest.webmanifest` + `sw.js` | **High** | Modern stack, clean feature-based structure, PWA assets present. |
| **Node.js + Express API** | Express 4 + TypeScript + Zod + Passport | **High** | Clean modular architecture; easy to extend. |
| **MySQL 8 (Primary DB)** | MySQL 8 via Prisma 6 | **High** | `schema.prisma` already uses `provider = "mysql"` with `@db.Char(36)` IDs and `migration_lock.toml` = `mysql`. The checked-in migration SQL is still PostgreSQL DDL and must be regenerated. |
| **Python + FastAPI + OR-Tools CP-SAT** | `solver/` FastAPI service (`solver/main.py`) | **High** | Solver service present; the server `generator` module calls it over HTTP. Result persistence still pending. |
| **Redis + BullMQ** | Not present | **Missing** | Must be added for async optimization jobs, email/WhatsApp delivery, and retries. |
| **Socket.IO (Real-time)** | `socket.io` v4.8.1 | **High** | JWT handshake verification and `user:<id>` / `school:<id>` room isolation are implemented. |
| **Ollama (Self-hosted AI)** | `server/src/modules/ai/` (Ollama gateway) | **High** | Read-only assistant present (no tool-calling); fails gracefully when Ollama is unavailable. |
| **WhatsApp Business Cloud API & Email** | WhatsApp service present; email stub | **Partial** | `delivery.service.ts` calls the WhatsApp Cloud API but is not yet wired into notifications; email is a placeholder. |

## Key Compatibility Questions

1. **Can Prisma schema migrate cleanly to MySQL?**
   - **Already done.** `datasource db` uses `provider = "mysql"` and UUID fields use `@db.Char(36)` (with `@default(uuid())`); `migration_lock.toml` is `mysql`. String/text lengths comply with MySQL 8 `utf8mb4` index key limits (e.g., `VarChar(255)` is safe with `innodb_large_prefix` / 3072 bytes).
2. **Are PostgreSQL-specific features used?**
   - In `schema.prisma`: no `@db.Uuid` remains (fields use `@db.Char(36)`). No PostgreSQL array columns (`String[]`) or `@db.Inet` were found in the schema.
   - In `server/prisma/migrations/`: the 6 checked-in migrations are still PostgreSQL DDL (`UUID`, `CREATE TYPE ... AS ENUM`, `ALTER COLUMN ... DROP NOT NULL`, etc.) and do not match the MySQL provider yet.
3. **Do database migrations require rewriting?**
   - **Yes.** The checked-in PostgreSQL migrations cannot be applied to MySQL 8. A fresh baseline MySQL migration must be generated from the current `schema.prisma` using `prisma migrate dev` against MySQL 8.
4. **Can the existing backend support multi-tenancy?**
   - **Yes.** `School`, `SchoolMembership`, `Invitation`, and `school-scope.ts` (`x-school-id`) already implement multi-tenant school isolation alongside personal mode.
5. **Is authorization sufficiently granular?**
   - **Partially.** An `rbac` module exists (`rbacOverride` model, `GET/PUT /api/rbac/overrides`) storing per-user, per-module permission overrides, but these overrides are not yet enforced by route guards and navigation/menu access is still role-based. There is no fully dynamic permission matrix enforced per route.
6. **Is the timetable generator functional or a placeholder?**
   - **Functional (backend).** `server/src/modules/generator/generator.routes.ts` validates input and delegates to `generatorService.solve`, which calls the standalone OR-Tools CP-SAT service in `solver/`. Persisting generated results and the versioning UI are still pending.
7. **Is the frontend sufficiently reusable?**
   - **Yes.** The React 19 + FullCalendar + TanStack Query + Tailwind v4 UI is clean, modular, and directly reusable.
