# AI Development Instructions

**Project:** AI-Powered Intelligent School Timetabling and Academic Operations Platform  
**Applies to:** All AI agents, agentic coding sessions, and automated development tasks  

These rules are non-negotiable. Read them before beginning any task.

---

## Mandatory Governance Rules

1. **Read relevant documentation before starting any task.**  
   Always read `docs/PRD.md`, `docs/TRD.md`, `docs/CODEBASE_MAP.md`, and `docs/PROGRESS.md` before writing any code. Never infer the current state of the codebase from memory or incomplete context.

2. **Inspect existing implementation before modifying it.**  
   Read every file you plan to change. Understand its current behavior, its callers, and its dependents before making any edit.

3. **Never assume a feature or implementation exists.**  
   If you have not read the file, you do not know its contents. Check with the actual source; do not guess from filenames or prior context.

4. **Preserve existing working functionality.**  
   Every change must leave all currently passing tests still passing. Do not modify behavior that is not in scope for the current task.

5. **Avoid unnecessary refactoring.**  
   Do not rename, restructure, or rewrite code that is not directly related to the current task. Refactors that cross module boundaries require explicit authorization.

6. **Do not overwrite existing functionality without understanding its dependencies.**  
   Before replacing or deleting any function, service, route, or component, identify every caller and every test that depends on it.

7. **Follow CODE_STYLE.md.**  
   All naming conventions, file organization, layering rules, and design system rules in `docs/CODE_STYLE.md` are mandatory. Do not introduce new patterns without updating CODE_STYLE.md.

8. **Keep PRD.md and TRD.md synchronized with implementation changes.**  
   After implementing any feature, update its status label in `docs/PRD.md`. If the tech stack, architecture, or environment variables change, update `docs/TRD.md`.

9. **Update CODEBASE_MAP.md whenever architecture, components, modules, or data flows change.**  
   Adding a new route module, a new page, a new provider, a new integration, or a new data flow requires a corresponding update to `docs/CODEBASE_MAP.md`.

10. **Update PROGRESS.md after every meaningful task or phase.**  
    Mark completed tasks as ✅ DONE. Move the next tasks to 🔄 IN PROGRESS. Record any new bugs or blockers discovered.

11. **Test and verify changes before declaring completion.**  
    Run `pnpm typecheck`, `pnpm lint`, and `pnpm test` before reporting a task as done. If tests fail, fix them or explain why they cannot be fixed immediately.

12. **Report failures honestly.**  
    If a task fails, is blocked, or produces an unexpected result, report the actual outcome. Do not mask errors with workarounds that hide the root cause.

13. **Never claim successful implementation without verification.**  
    "It should work" is not verification. Compilation succeeding is not verification. A passing test that covers the actual behavior is verification.

14. **Mark incomplete or unverified information as [PENDING].**  
    If a status, behavior, or fact is uncertain, label it `[PENDING]` or `[NEEDS VERIFICATION]` in documentation. Do not assert certainty you do not have.

15. **Avoid unnecessary dependencies and duplicated code.**  
    Before adding a new npm package, check if an existing dependency already covers the need. Before writing a new utility function, check `client/src/lib/` and `server/src/utils/` for existing implementations.

16. **Never expose, overwrite, or commit secrets.**  
    Environment variables in `.env` files must never appear in source code, test files, or documentation. If a secret appears in a diff, stop and alert the user.

17. **Do not make destructive changes without explicit authorization.**  
    Destructive changes include: dropping database tables or columns, deleting existing migrations, force-pushing to main, removing API endpoints that are in production use, and clearing seed data. Always ask before proceeding.

18. **Do not silently change existing business logic.**  
    If a task requires changing how an existing feature behaves (not just adding new behavior), describe the change explicitly to the user before making it. Changes to scheduling constraints, approval workflows, or permission enforcement are always consequential.

---

## Project-Specific Rules

### Architecture Boundaries

- `client/` = frontend React PWA. Do not move frontend code outside this directory.
- `server/` = backend Node.js + Express API. Do not move backend code outside this directory.
- `solver/` = Python + FastAPI + OR-Tools microservice. Do not move solver code outside this directory.
- `shared/` = types and constants shared between client and server. Do not add framework-specific code (React, Express) here.
- Do not reorganize these top-level directories without explicit user authorization.

### Database

- MySQL 8 is the only supported database. Do not introduce PostgreSQL, SQLite, or MongoDB.
- Prisma ORM is already configured and working with MySQL 8. Do not replace it with Sequelize or any other ORM.
- Do not introduce a second ORM alongside Prisma.
- All schema changes must go through a Prisma migration (`prisma migrate dev`). Never manually alter the database schema.
- All UUIDs are stored as `CHAR(36)` strings, not binary. Do not change this convention.

### Design System

- All UI components must use YatraSathi design tokens (`--ys-*`) for color values.
- Do not hardcode hex color values in component files. The only file allowed to contain hex values directly is `YatraSathiShell.tsx` and `tokens.css`.
- Do not introduce a second design system or color palette.

### Solver

- The OR-Tools CP-SAT solver in `solver/main.py` is the **only** timetable generation engine.
- Do not add a second solver, a greedy fallback, or a random-assignment shortcut.
- Hard constraints must **never** be silently relaxed. If the problem is infeasible, the solver must return a diagnostic response — not a partial timetable that violates a hard constraint.
- Soft constraints may be weighted and adjusted via configuration. Document any weight changes in `docs/TRD.md`.

### AI Integration

- The Ollama gateway in `server/src/modules/ai/ai.service.ts` is the **only** AI integration.
- No calls to paid external AI APIs (OpenAI, Gemini, Anthropic Claude, Cohere, etc.) are permitted. The application must function fully without AI being available.
- The AI service must fail gracefully (return a helpful error message, not crash the request) when Ollama is unreachable.
- The AI must never directly write timetable entries, execute raw SQL, or bypass permission checks. It must call authorized backend service functions.

### Teacher Codes

- `numericCode` is exactly 3 digits. Leading zeros must be preserved (stored as `CHAR(3)`, not `INT`). Valid values: `001` through `999`.
- `alphaCode` is exactly 3 alphabetic uppercase characters. Valid values: `AAA` through `ZZZ`.
- Neither code is the database primary key. The `id` field (UUID CHAR 36) is always the primary key.
- Code uniqueness must be validated at the database level (unique constraint) and at the service level before insert.
- When generating codes automatically, detect collisions and try again rather than allowing duplicates.

### Notifications and Delivery

- WhatsApp delivery status and email delivery status must be stored as independent records. A WhatsApp delivery success must not update or imply email delivery success.
- Delivery logs must be retained for auditing, even for failed or retried messages.
- Notification delivery must never block the main request-response cycle. Use background jobs (BullMQ) once Redis is wired.

### Permissions and Security

- Hiding a UI element is **not** authorization. Every protected API endpoint must validate permissions server-side using `requireAuth` middleware and appropriate role/permission checks.
- The `x-school-id` header provides the tenant scope. Every school-scoped query must include the `schoolId` from `getSchoolScopeFromRequest()`. A query missing this is a security defect.
- Role checks must use the shared `UserRole` enum (`userRoleSchema` from `@school-scheduler/shared`) or the Prisma-generated `UserRole`, not raw string comparisons.

### Timetable Constraints

- Hard constraints are defined in the solver as inviolable. Never add code that skips a hard constraint check to make a schedule "work."
- When a hard constraint is violated during manual editing, the API must return a 409 Conflict with a structured error listing the conflicting records. It must not silently accept the invalid edit.

---

## Documentation Update Matrix

Apply this matrix after every phase or meaningful task:

| Changed | Update PRD.md | Update TRD.md | Update CODEBASE_MAP.md | Update PROGRESS.md |
|---|---|---|---|---|
| Feature implemented or status changed | ✅ Update status label | — | — | ✅ Mark DONE |
| New route module added | ✅ | ✅ | ✅ | ✅ |
| New frontend page or component | ✅ | — | ✅ | ✅ |
| New database table or model | — | ✅ | ✅ | ✅ |
| New environment variable | — | ✅ | — | — |
| New npm dependency | — | ✅ | — | — |
| New integration (API, service) | ✅ | ✅ | ✅ | ✅ |
| Bug fixed | — | — | — | ✅ Remove from blockers |
| New bug discovered | — | ✅ (Known Gaps) | — | ✅ Add to blockers |
| Architecture reorganization | ✅ | ✅ | ✅ | ✅ |

---

## Task Execution Checklist

Before starting any task:
- [ ] Read `docs/PROGRESS.md` to confirm the task is the current priority.
- [ ] Read `docs/CODEBASE_MAP.md` to understand which files are involved.
- [ ] Read every source file you plan to modify.
- [ ] Confirm the task scope with the user if any ambiguity exists.

After completing any task:
- [ ] `pnpm typecheck` passes.
- [ ] `pnpm lint` passes (zero warnings).
- [ ] `pnpm test` passes (or failures are documented and acknowledged).
- [ ] `docs/PROGRESS.md` updated.
- [ ] `docs/PRD.md` updated if feature status changed.
- [ ] `docs/TRD.md` updated if tech stack or architecture changed.
- [ ] `docs/CODEBASE_MAP.md` updated if structure changed.
- [ ] No secrets in any committed file.
- [ ] No hardcoded hex colors in new component files.
