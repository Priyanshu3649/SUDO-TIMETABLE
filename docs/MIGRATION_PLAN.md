# Migration Plan: PostgreSQL to MySQL 8 & Target Architecture

> Status verified against code: 2026-12-29

## 1. Database Migration (PostgreSQL -> MySQL 8)

> **Status:** Done at the schema/configuration level — `server/prisma/schema.prisma` already uses `provider = "mysql"` with `@db.Char(36)` UUIDs, and `server/prisma/migrations/migration_lock.toml` is `provider = "mysql"`. The remaining step is regenerating the migration SQL for MySQL 8: the checked-in migration files in `server/prisma/migrations/` are still PostgreSQL DDL (`UUID`, `CREATE TYPE ... AS ENUM`, `ALTER COLUMN ... DROP NOT NULL`) and cannot be applied to MySQL 8.
1. **Update `server/prisma/schema.prisma`**:
   - Change `datasource db` `provider` from `"postgresql"` to `"mysql"`.
   - Replace all `@db.Uuid` annotations with `@db.Char(36)` (keeping `@default(uuid())`).
   - Verify all `@db.VarChar(...)` and `@db.Text` fields comply with MySQL 8 `utf8mb4` index length limits (768 bytes / 191 chars for `utf8mb4` if using older InnoDB, though MySQL 8.0 defaults to `innodb_large_prefix` / 3072 bytes, so `VarChar(255)` is safe).
2. **Reset Migrations for MySQL 8**:
   - Archive or remove PostgreSQL-specific SQL files in `server/prisma/migrations/`.
   - Update `server/prisma/migrations/migration_lock.toml` to `provider = "mysql"`.
   - Run `prisma migrate dev --name init_mysql` against a local MySQL 8 instance.
3. **Verify Seed & Queries**:
   - Run `prisma generate` and `prisma db seed` (`server/prisma/seed.ts`).
   - Run `pnpm test` to confirm all service tests pass against MySQL 8.

## 2. Service Boundaries (target architecture)

> **Status:** The frontend, backend, optimization service, and AI assistant already exist. Queue/cache, tenant-scoped Socket.IO rooms, and the notification worker are partially done / pending, as noted below.

- **Frontend (`client/`)**: React 19 + TS PWA communicating with the Express REST API and Socket.IO. ✅ Present.
- **Main Backend (`server/`)**: Node.js + Express + Prisma (MySQL 8) handling auth, multi-tenancy, CRUD, and job orchestration. ✅ Present (36 Prisma models, 35 API modules mounted under `/api`).
- **Optimization Service (`solver/`)**: Python + FastAPI + OR-Tools CP-SAT (`solver/main.py`), invoked over HTTP by `server/src/modules/generator/generator.service.ts`. ✅ Present (result persistence still pending).
- **Queue & Cache**: Redis + BullMQ for solver jobs, WhatsApp/Email delivery, and retries. ❌ Not present.
- **Real-Time**: Socket.IO with JWT handshake authentication and `user:<id>` / `school:<id>` rooms. ✅ Present (`server/src/config/socket.ts`).
- **AI Gateway (`server/src/modules/ai/`)**: Ollama-backed, read-only assistant (no tool-calling). ✅ Present.
- **Notification Worker**: background delivery integrating the WhatsApp Business Cloud API and SMTP/Email. 🟡 Partial — a WhatsApp delivery service exists (`delivery.service.ts`) but is unwired; email is a stub.
