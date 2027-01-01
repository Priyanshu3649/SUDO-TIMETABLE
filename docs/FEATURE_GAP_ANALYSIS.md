# Feature Gap Analysis

> Status verified against code: 2026-12-29

Classification of every feature against target product requirements:
- **Reusable as-is**
- **Reusable after modification**
- **Needs replacement**
- **Must be developed from scratch**

| Feature | Classification | Source Files | Notes |
|---|---|---|---|
| **Authentication (Email/Password, Google OAuth, JWT, Refresh)** | Reusable as-is | `server/src/modules/auth/*`, `client/src/features/auth/*` | Complete, tested, uses Argon2 + JWT rotation. Missing password reset, MFA, session management, account suspension. |
| **Multi-Tenancy (Schools, Memberships, Invitations)** | Reusable as-is | `server/src/modules/schools/*`, `server/src/utils/school-scope.ts` | Works via `x-school-id`; school-scope helpers enforce tenant isolation. |
| **RBAC (Overrides + Matrix UI)** | Reusable after modification | `server/src/modules/rbac/*`, `client/src/pages/RbacMatrix.tsx` | `RbacOverride` model + GET/PUT `/rbac/overrides` + matrix page exist, but overrides are NOT enforced server-side and not consumed by the client static role→permission map (`client/src/features/auth/permissions.ts`); nav is hardcoded (`client/src/components/layout/navigation.ts`). Needs enforcement wiring, role defaults/inheritance, explicit deny. |
| **Core Resource CRUD (Teachers, Classes, Subjects, Rooms, TimeSlots)** | Reusable as-is | `server/src/modules/{teachers,classes,rooms,subjects,timeslots}/*` | Clean Prisma + Zod CRUD with client pages. Teacher dual codes; Class `section` field. |
| **Academic Config (AcademicYear, Department, BellSchedules, SubjectAllocation, TeacherAssignment)** | Reusable after modification | `server/src/modules/{academic-years,departments,bell-schedules,subject-allocations,teacher-assignments}/*` | AcademicYear/Department/BellSchedules have UI; SubjectAllocation + TeacherAssignment are API-only (no UI). Electives/split groups missing. |
| **Constraint Validation** | Reusable as-is | `server/src/modules/schedules/conflicts.service.ts` | Detects TeacherOverlap, RoomOverlap, ClassOverlap, DuplicateEntry, SchoolClosed, BreakPeriod → 409 `SCHEDULE_CONFLICT`. No configurable constraint registry. |
| **Timetable CRUD & Approval Workflow** | Reusable as-is | `server/src/modules/schedules/*`, `server/src/modules/schedule-requests/*` | Supports create, edit, publish/archive, and teacher edit requests with conflict-aware approval. |
| **Timetable Versioning (State Machine)** | Reusable after modification | `server/src/modules/timetable-versions/*` | Backend Draft→Generated→UnderReview→Approved→Published→Archived with actions and auto-archive on publish. No UI, no compare/rollback, transitions not role-gated, not integrated with generator. |
| **Substitution Management** | Reusable as-is | `server/src/modules/{substitutions,teacher-absences}/*`, `client/src/pages/{Substitutions,Absences}.tsx` | Real service: absence types, duplicate detection, soft-delete, subject-match ranking + double-book guard, suggestions, assign. Bulk upload / WhatsApp wiring / accept-decline pending. |
| **Frontend UI & FullCalendar Views** | Reusable after modification | `client/src/pages/*`, `client/src/features/schedules/*` | Reusable; editor is dialog-based with `editable={false}` — needs drag-and-drop, undo/redo, locking. |
| **PWA Shell** | Reusable as-is | `client/public/manifest.webmanifest`, `client/public/sw.js`, `client/public/offline.html` | Ready for offline shell and installability. WebPush not implemented. |
| **Database Layer (MySQL 8)** | Reusable as-is | `server/prisma/schema.prisma`, `server/prisma/migrations/*` | Provider is MySQL 8; 36 models, CHAR(36) UUIDs, Json fields. Migration from PostgreSQL complete. |
| **Socket.IO Real-Time** | Reusable as-is | `server/src/config/socket.ts`, `server/src/utils/realtime.ts` | JWT auth on handshake and per-school/user room isolation implemented. |
| **Timetable Generator (OR-Tools CP-SAT)** | Reusable after modification | `server/src/modules/generator/*`, `solver/main.py` | Python + FastAPI + OR-Tools CP-SAT microservice wired to `generator/*` via `SOLVER_SERVICE_URL/solve`. No result persistence, no API-key auth, `/generator/repair` fake, no background queue. |
| **AI Gateway (Ollama)** | Reusable after modification | `server/src/modules/ai/*`, `client/src/pages/AiAssistant.tsx` | Self-hosted Ollama (`qwen3:8b`, read-only, graceful fallback) + chat UI `[IMPLEMENTED]`. No tool/function-calling. |
| **External Notifications (WhatsApp Cloud API & Email)** | Reusable after modification | `server/src/modules/notifications/*` | In-app + Socket.IO real; WhatsApp `delivery.service.ts` real but NOT wired into the notification flow; Email is a STUB (always returns "sent"); WebPush not implemented; delivery-log/outbox models unused. |
| **Analytics & Reports** | Reusable as-is | `server/src/modules/{analytics,reports}/*.routes.ts`, `client/src/pages/{Analytics,Reports}.tsx` | Real queries (not 501 stubs): dashboard, teacher-workload, room-utilization, subject stats, substitution fairness; reports teacher-workload + CSV. Additional exports pending. |
| **Background Jobs (Redis + BullMQ)** | Must be developed from scratch | N/A | Needed for solver jobs, notifications, and report generation; solver calls currently block HTTP. |
