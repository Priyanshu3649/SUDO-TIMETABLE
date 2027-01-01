# Implementation Gap Register

> Re-verified against code: 2026-12-29

> **Re-verification note (2026-12-29):** Statuses re-checked by static inspection. All gaps below remain **OPEN**. Modules previously suspected as stubs were confirmed **real** and are therefore *not* gaps: analytics (`dashboard`/`teacher-workload`/`room-utilization`/`substitution-fairness`), reports, substitutions (ranking/suggest/assign), bell-schedules, extra-lectures, syllabus, teacher-leaves, academic-years, departments, and the timetable-versions backend state machine. `GAP-005` (repair) stays open — `/generator/repair` is still a fake alias of `solve()`.

| Gap ID | Req ID | Priority | Current Implementation | Missing Behavior | Dependencies | Acceptance Criteria |
|---|---|---|---|---|---|---|
| `GAP-001` | `TENANT-002` | **Critical** | `schoolId` checked on `GET`/`POST` only in newer routes | `PUT`/`DELETE` lack `schoolId` + `requireSchoolMembership` | None | Cross-tenant `PUT`/`DELETE` returns 403/404 |
| `GAP-002` | `RBAC-003` | **Critical** | `RbacOverride` table + `/rbac` UI exist | Backend middleware never evaluates overrides; no `Allow`/`Deny`/`Inherit` | `RBAC-001` | Denied user receives 403 even if role allows |
| `GAP-003` | `RBAC-001` | **High** | `SchoolAdmin`/`SchoolOwner`/`Teacher` | Distinct `Principal`/`VicePrincipal` read-only + approval roles | `RBAC-003` | Principal views all, cannot edit master data |
| `GAP-004` | `NOTIF-002`, `NOTIF-004` | **High** | Fake `sendEmailNotification`; unused `NotificationOutbox` | Real SMTP transport + Redis/BullMQ outbox worker with retries | Redis | Real email sent & logged in `NotificationDeliveryLog` |
| `GAP-005` | `REPAIR-001` | **High** | `POST /api/generator/repair` aliases `solve()` | Freeze unaffected entries, minimize changes, compute disruption score | `SOLVER-001` | Repair preserves untouched slots & returns diff |
| `GAP-006` | `SOLVER-003`, `SOLVER-007` | **High** | 3 hard + 1 soft constraint in `solver/main.py` | Consecutive limits, double/triple lab blocks, teacher availability, morning preference | `ACAD-005` | CP-SAT enforces all configured constraints |
| `GAP-007` | `TT-002`, `TT-004` | **High** | FullCalendar view exists | Wired drag-and-drop DB save, session lock toggle, undo/redo | `CONST-003` | Dragging a session validates & persists in MySQL |
| `GAP-008` | `ACAD-002`, `ACAD-006` | **High** | `Class.section` is a string | Separate `Section`, `StudentGroup`, `ElectiveBasket` entities & UI | None | Parallel electives schedule without class clash |
| `GAP-009` | `PORTAL-003` | **Medium** | `StudentPortal.tsx` reads `/api/schedules` | `Student`/`Parent` DB models, auth linking, strict data scoping | `RBAC-003` | Student sees only their own class/electives |
| `GAP-010` | `RPT-003`, `RPT-004` | **Medium** | Workload CSV export in `Reports.tsx` | PDF (A4/A3), Excel, PNG, ICS exports & term-level instructional hours | None | Exported PDF/XLSX matches DB with school header |
| `GAP-011` | `AI-002`–`AI-004` | **Medium** | Basic Ollama chat proxy | Authorized tool calling, RAG, timetable auditor, scenario simulator | Ollama | AI calls read-only tools & logs to DB |
| `GAP-012` | `ADV-001`–`ADV-003` | **Low** | Backend APIs exist (`exams`, `duties`, `health-index`) | Frontend pages + sidebar links | None | Users manage exams/duties & view health index |
| `GAP-013` | `NFR-005` | **Medium** | None | Automated daily MySQL backups & tested restore procedure | Ops | Verified restore from daily snapshot |
