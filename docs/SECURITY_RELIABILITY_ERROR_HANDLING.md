# SUDO Timetable — Security, Reliability & Error Handling

Comprehensive reference of all non-functional security, reliability, observability, scalability, and error-handling features implemented in SUDO Timetable.

---

## 1. Security Features

### 1.1 Authentication, Passwords & Multi-Factor Authentication

- **Argon2id Password Hashing**: Passwords are hashed using `argon2` (`server/src/modules/auth/auth.service.ts`); plaintext passwords are never stored or logged.
- **JWT + Refresh Token Rotation**: Short-lived JWT access tokens paired with database-persisted `RefreshToken` sessions (`server/prisma/schema.prisma`) that rotate on refresh and can be individually revoked or bulk-revoked on suspension.
- **Multi-Factor Authentication (2FA)**:
  - **Authenticator App (TOTP + Backup Codes)** (`server/src/modules/auth/totp.service.ts`, `auth.routes.ts`, `auth.controller.ts`, `client/src/pages/Profile.tsx`): RFC 6238 HMAC-SHA1 6-digit TOTP with `otpauth://` URI setup, 8 single-use recovery backup codes (`XXXX-XXXX`, SHA-256 hashed in `user_ui_preferences`), and automatic login challenge enforcement.
  - **Email / WhatsApp Login OTP** (`server/src/modules/auth/login-otp.service.ts`): Toggleable per-user 6-digit login verification code with 10-minute expiry and 5-attempt lockout (`429 OTP_TOO_MANY_ATTEMPTS`).
- **Single-Use Password Reset Tokens**: `PasswordResetToken` records expire after 60 minutes and are single-use (`auth.routes.ts`).
- **Account Suspension & Reactivation**: `PATCH /api/users/:id/status` (`server/src/modules/users/users.routes.ts`) lets Super Admins suspend/reactivate accounts (with self-suspension blocked) and immediately revokes all active refresh tokens on suspension.

### 1.2 Authorization, RBAC & Row-Level Tenant Isolation

- **Role-Based Access Control (RBAC)**:
  - Server middleware (`requireAuth`, `requireApprover`, `requireAdmin`, `requireSuperAdmin`, `requireLeadership`, `requirePermission` in `server/src/middleware/auth.middleware.ts` and `permission.middleware.ts`) protects all API routes.
  - Dynamic per-user permission overrides (`RbacOverride` model) and bulk copy (`POST /api/rbac/copy` in `server/src/modules/rbac/rbac.routes.ts`).
  - Frontend `RoleGuard` (`client/src/app/router.tsx`) and role-filtered navigation (`nav-config.ts`).
- **Multi-Tenant Row-Level Security (RLS)**:
  - `getSchoolScopeFromRequest`, `requireSchoolMembership`, `requireScopedResource`, and `assertSameSchool` (`server/src/utils/school-scope.ts`) isolate every school's reads and writes via `x-school-id` and verified `SchoolMembership`.
  - Teacher-scoped endpoints (`teacher-leaves`, `teacher-absences`, `schedules`, `teachers`, `analytics`) restrict `Teacher` / `PersonalTeacher` accounts to their own records.
  - Verified by `server/src/utils/rls-isolation.test.ts` (School A cannot read, modify, or delete School B's resources).

### 1.3 HTTP Hardening, CSRF, Rate Limiting & Validation

- **Helmet Security Headers** (`server/src/app.ts`):
  - `X-Powered-By` disabled.
  - `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, production HSTS (`maxAge: 31536000; includeSubDomains`).
  - Strict Content-Security-Policy (`defaultSrc: ['self']`, `objectSrc: ['none']`, `baseUri: ['self']`, `accounts.google.com` allowed for Google Sign-In).
- **CORS & Secure Cookies**: Origin-checked CORS (`createCorsOrigin(env.CLIENT_ORIGINS)` with `credentials: true`) and `httpOnly`, `sameSite: "lax"`, `secure` (in production) cookies.
- **CSRF Protection**: `csrfProtectionMiddleware` (`server/src/middleware/security.middleware.ts`) verifies the `Origin` header on cookie-authenticated state-changing requests.
- **Input Sanitization & Validation**:
  - `sanitizeInputMiddleware` strips prototype-pollution keys (`__proto__`, `constructor`, `prototype`) from `req.body`.
  - Strict `zod` schemas validate request bodies, params, and query strings across all routes.
  - Parameterized Prisma ORM queries prevent SQL injection.
- **Rate Limiting**:
  - `apiRateLimiter` on `/api` (`600` req / 15 min in production).
  - `heavyOperationRateLimiter` on `/api/ai`, `/api/generator`, and `/api/import` (`40` req / 5 min in production).
  - `authRateLimiter` on authentication endpoints.
- **Upload & Webhook Verification**:
  - `validateUploadMetadata` (`security.middleware.ts`) enforces allowed extensions (`.csv`, `.xlsx`, `.xls`, `.png`, `.jpg`, `.jpeg`, `.webp`, `.pdf`), MIME types, and max file size (`10 MB`).
  - `verifyHmacSignature` (`resilience.ts`) and `verifyWebhookSignatureMiddleware` (`security.middleware.ts`) verify `x-webhook-signature` (HMAC-SHA256) in constant time via `crypto.timingSafeEqual`.
- **Server-Only Secrets**: AI/SMTP/JWT secrets (`GEMINI_API_KEY`, `GROQ_API_KEY`, `JWT_*`, `DATABASE_URL`) reside strictly in `server/.env` and are never bundled into `client/`.

---

## 2. Reliability & Observability Features

### 2.1 Health Checks & Graceful Shutdown

- **Liveness & Readiness Probes** (`server/src/routes/health.routes.ts`):
  - `GET /health`: Reports `status`, `environment`, `uptime`, rolling latency percentiles (`p50Ms`, `p95Ms`, `p99Ms`), `recentErrorCount`, and Redis status.
  - `GET /health/ready`: Runs `SELECT 1` against MySQL (returning `503 DB_UNAVAILABLE` if unreachable) and checks Python OR-Tools solver reachability (`SOLVER_URL/health` with a `1500ms` timeout).
- **Graceful Shutdown** (`server/src/index.ts`):
  - On `SIGINT` / `SIGTERM`, stops the notification outbox worker, closes `httpServer` first so in-flight HTTP requests complete, and then disconnects Prisma (`disconnectPrisma()`) and Redis (`redisCache.disconnect()`).
- **PM2 Process Supervision & Rollback**: Production API runs under PM2 (`school-scheduler-api`) with automatic crash restarts; rollback steps are documented in `docs/ROLLBACK_RUNBOOK.md`.

### 2.2 Timeouts, Resilience & Scalability Primitives

- **API Request Timeouts** (`server/src/app.ts` & `client/src/lib/api.ts`):
  - Server enforces `30s` default timeouts (`120s` for `/api/generator` and `/api/ai`), returning `504 REQUEST_TIMEOUT`.
  - Client `apiRequest` uses `AbortController` (`30s` default, `120s` for generator/AI) and deduplicates concurrent identical `GET` requests (`inflightGets`).
- **Circuit Breaker & Retries** (`server/src/utils/resilience.ts`):
  - `CircuitBreaker` (`CLOSED` / `OPEN` / `HALF_OPEN` state machine) isolates failing downstream dependencies.
  - `withRetryBackoff` retries transient failures using exponential backoff with full jitter.
- **Job Queue & Idempotency**:
  - `JobQueue` (`server/src/utils/job-queue.ts`) provides bounded concurrency/backpressure, exponential backoff retries, and a Dead Letter Queue (`getDeadLetterJobs()`).
  - `idempotencyMiddleware` (`server/src/middleware/idempotency.middleware.ts`) deduplicates requests carrying an `Idempotency-Key` header on `/api/generator` and `/api/import`.
- **Caching & Object Storage**:
  - `redisCache` (`server/src/config/redis.ts`) provides tenant-scoped caching (`schoolCacheKey`) with automatic in-memory `TtlCache` fallback when `REDIS_URL` is unset.
  - `ObjectStorageAdapter` / `LocalDiskStorageAdapter` (`server/src/utils/object-storage.ts`) abstracts file storage cleanly.
- **Runtime Feature Flags**: `server/src/modules/settings/feature-flags.ts` and `GET/PATCH /api/settings/feature-flags` (`client/src/pages/SystemSettings.tsx`) allow toggling `aiAssistant`, `voiceAssistant`, `twoFactorAuth`, `setupReadiness`, and `commandPalette` without redeploying.

### 2.3 Logging, Tracing, Backups & Staging

- **Structured Logging & P95 Latency** (`server/src/middleware/logging.middleware.ts`): Emits JSON logs (`level`, `method`, `path`, `status`, `durationMs`, `requestId`) in production and records rolling request latencies.
- **OpenTelemetry-Compatible Tracing** (`server/src/config/tracing.ts`): `withTraceSpan` emits structured span timings when `OTEL_ENABLED=true`.
- **Database Migrations, Backups & Load Testing**:
  - Versioned Prisma migrations in `server/prisma/migrations/`.
  - Backup/restore scripts in `scripts/backup-mysql.sh` and `scripts/restore-mysql.sh`.
  - Staging template `.env.staging.example`, synthetic test data seeders (`seed-comprehensive-test.ts`, `reset-comprehensive-test.ts`), and load test runner `scripts/load-test.js`.
  - Reference Nginx load-balancer, MySQL partitioning, and auto-scaling blueprints in `infra/nginx-load-balancer.conf` and `infra/SCALABILITY_BLUEPRINT.md`.

---

## 3. Error Handling Architecture

### 3.1 Backend Centralized Error Handling (`server/src/middleware/error.middleware.ts`)

- **Typed Domain Errors (`ApiError`)**: Consistent HTTP status codes, machine-readable `error.code`, human-readable `error.message`, and request metadata (`requestId`, `timestamp`).
- **Automatic Error Normalization (`toApiError`)**:
  - `ZodError` → `400 VALIDATION_ERROR` with field-level `error.flatten()`.
  - Malformed JSON `SyntaxError` → `400 INVALID_JSON`.
  - Prisma `P2002` (unique constraint) → `409 DUPLICATE_RECORD`.
  - Prisma `P2025` (missing record) → `404 NOT_FOUND`.
  - Prisma `P2003` (foreign key violation) → `400 INVALID_REFERENCE`.
  - Unhandled `5xx` errors hide internal details in production (`details: undefined`).
- **5xx Error Tracking & Webhook Alerts** (`recordServerError` in `server/src/utils/resilience.ts`): Stores the latest 100 server errors in memory, surfaces `recentErrorCount` on `GET /health`, and posts alerts to `ERROR_ALERT_WEBHOOK_URL` when configured.
- **Domain Guards**: Time-block overlap checks (`409 TIME_BLOCK_OVERLAP` in `bell-schedules.service.ts`), date-range validation (`400 INVALID_DATE_RANGE` in `teacher-leaves.routes.ts`), and self-suspension protection (`400 SELF_SUSPEND_FORBIDDEN`).

### 3.2 Frontend Error Handling & Recovery

- **Section-Level Error Boundaries** (`client/src/components/ui/section-error-boundary.tsx` in `app-shell.tsx`): Isolates unexpected rendering errors to the failing page section and offers a **Try Again** reset button instead of a blank screen.
- **Structured API Client Errors** (`ApiClientError` in `client/src/lib/api.ts`): Parses `ApiFailure` payloads, distinguishes `408 REQUEST_TIMEOUT` and `0 NETWORK_ERROR`, and triggers `unauthorizedHandler` on `401`.
- **Optimistic UI Rollback & Undo Toasts**: Mutations (`TeacherLeaves.tsx`, `SystemSettings.tsx`, `UserManagement.tsx`, `useMarkNotificationRead`) snapshot previous TanStack Query cache in `onMutate` and roll back automatically in `onError`, with 5-second Undo-capable toasts (`toast.tsx`).
- **Actionable Error & Empty States** (`ErrorState` and `EmptyState` in `client/src/components/ui/empty-state.tsx`): Every error state explains what happened and provides a **Try Again** button; every empty state guides the user to the next action.
