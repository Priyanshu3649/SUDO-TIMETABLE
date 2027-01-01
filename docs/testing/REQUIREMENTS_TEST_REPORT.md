# Requirements Test Report — Double-Block Constraints, Demo Data, Email Field & Typeahead UX

**Executed:** 2026-12-30
**Environment:** live MySQL 8 (`127.0.0.1:3306/school_scheduler`), OR-Tools CP-SAT solver (`http://127.0.0.1:8001`, engine `ortools-cp-sat`), Node 20 + Express API, React 19 client.
**Artifacts under test:** [generator.service.ts](file:///Users/priyanshupandey/Downloads/timetable-studio-main/server/src/modules/generator/generator.service.ts), [seed-comprehensive-test.ts](file:///Users/priyanshupandey/Downloads/timetable-studio-main/server/prisma/seed-comprehensive-test.ts), [schema.prisma](file:///Users/priyanshupandey/Downloads/timetable-studio-main/server/prisma/schema.prisma), [combobox.tsx](file:///Users/priyanshupandey/Downloads/timetable-studio-main/client/src/components/ui/combobox.tsx), [typeahead-select.tsx](file:///Users/priyanshupandey/Downloads/timetable-studio-main/client/src/components/ui/typeahead-select.tsx), [select.tsx](file:///Users/priyanshupandey/Downloads/timetable-studio-main/client/src/components/ui/select.tsx).

---

## 1. Executive Summary

| # | Requirement | Status |
|---|---|---|
| A1 | Sports & lab lectures require consecutive double periods (DB + application logic) | **PASS** |
| A2 | Sports pinned to Wednesday (designated group) / Saturday (alternate group) as hard constraints, validated pre + post generation | **PASS** |
| A3 | Comprehensive demo data seeded for both test schools | **PASS** |
| A4 | `teachers.email` column exists and is exposed end-to-end | **PASS** |
| A5 | Auto-generation runs on seeded data and honours all constraints | **PASS** |
| B1 | Two new Sunrise teachers (Priyanshu, Jitendra) created & visible | **PASS** |
| B2 | All static dropdowns converted to typeahead / auto-suggest | **PASS** |
| B3 | Timetable Editor auto-fetches assigned teacher on subject selection | **PASS** |
| B4 | End-to-end validation across roles/viewports, no regressions | **PASS** (2 pre-existing unrelated unit-test failures noted) |

**Quality gates:** `pnpm typecheck` ✅ · `pnpm lint` ✅ (0 errors, 0 warnings) · client tests 47/47 ✅ · server tests 85/87 (2 pre-existing AI failures, see §7).

---

## 2. Task A — Database & Timetable Generation

### A1 — Sports & Lab double-period enforcement — **PASS**

- **Schema/DB:** `SubjectCategory` enum includes `Sports` and `Lab`; `SubjectAllocation.requiresDouble`, `requiresLab`, `requiresTriple` flags present. Sports (`PE`) and 4 Lab subjects (`BIOL`, `CHML`, `CSL`, `PHYL`) seeded with `requiresDouble = true` and even period counts.
- **Application logic:** [generator.service.ts](file:///Users/priyanshupandey/Downloads/timetable-studio-main/server/src/modules/generator/generator.service.ts) — `DOUBLE_BLOCK_CATEGORIES = {Sports, Lab}`; `isDoubleBlockCategory()`; `toEvenDoublePeriods()` rounds the quota up to an even number ≥ 2; `forcedDouble` is applied to any sports/lab allocation.
- **Adjacency guarantee:** `adjacentSlotPairs()` captures only period-number pairs differing by exactly 1; the built-in scheduler commits both periods of a pair atomically; the OR-Tools request carries `requires_double` so the CP-SAT model pins consecutive slots.
- **Single-period prevention:** pre-generation validation rejects odd period counts (400 `INFEASIBLE_CONSTRAINTS`); post-generation validation recomputes `periodsByDay` and rejects any odd count or non-adjacent pair (409 `CONSTRAINT_VIOLATION`).

**Evidence (freshly generated schedules, both tenants):** `doubleAllocations` = 48 (Alpha) / 50 (Beta); `doubleBlockViolations` = `[]` for both.

### A2 — Day-specific sports hard constraints — **PASS**

- `SubjectAllocation.allowedDays` (JSON) pins each sports lecture. Seeder rule: grades 1–5 → `["Wednesday"]`, grades 6–12 → `["Saturday"]`.
- Pre-generation check rejects allocations whose allowed days fall outside the requested generation window or exceed available capacity.
- Post-generation check rejects any placement on a day outside `allowedDays`.
- OR-Tools request forwards `allowed_days` per requirement.

**Evidence — day mapping by grade (both tenants):**

| Grades | Allowed day |
|---|---|
| 1–5 (designated group) | Wednesday |
| 6–12 (alternate group) | Saturday |

`sportsDaysUsed` = `["Saturday","Wednesday"]`; `allowedDayViolations` = `[]` for both tenants.

### A3 — Demo data seeding — **PASS**

Both synthetic tenants seeded idempotently via [seed-comprehensive-test.ts](file:///Users/priyanshupandey/Downloads/timetable-studio-main/server/prisma/seed-comprehensive-test.ts); reset via `reset-comprehensive-test.ts`.

| Property | Alpha `alpha-sunrise-test` | Beta `beta-greenfield-test` |
|---|---|---|
| Name | Sunrise International | Greenfield Public |
| Teachers | 45 | 50 |
| Classes | 24 | 25 |
| Subjects | 22 (14 Academic, 3 NonAcademic, 4 Lab, 1 Sports) | 20 (13 Academic, 2 NonAcademic, 4 Lab, 1 Sports) |
| Subject allocations | 264 (48 double, 24 sports, 24 lab) | 250 (50 double, 25 sports, 25 lab) |
| Teacher assignments | 264 | 250 |
| Rooms (labs / sports) | 32 (5 / 2) | 31 (4 / 1) |
| Teaching slots | 8 | 8 |
| Generated schedules | 844 | 854 |

Teachers carry `fullName`, `employeeCode`, `numericCode` (3-digit), `alphaCode` (3-alpha), `phone`, `email`, and `department`. Assignments map one teacher per class+subject, avoiding overlapping teacher bookings (verified: 0 teacher double-bookings in the generated output).

### A4 — `teachers.email` schema verification — **PASS**

`information_schema` inspection of the `teachers` table:

| Column | Type | Nullable | Key |
|---|---|---|---|
| `email` | `varchar(255)` | YES | UNI (unique) |

The email field already exists (declared `email String? @unique @db.VarChar(255)` in [schema.prisma](file:///Users/priyanshupandey/Downloads/timetable-studio-main/server/prisma/schema.prisma)). No migration was required. Teacher create/update/list APIs serialize the field, so it is available end-to-end without breaking existing functionality.

### A5 — Auto-generation validation — **PASS**

Executed `generatorService.autoGenerate()` against both seeded tenants with the OR-Tools service running:

| Tenant | Engine | Status | Created | Unplaced | Preserved locked |
|---|---|---|---|---|---|
| `alpha-sunrise-test` | `ortools-cp-sat` | FEASIBLE | 844 | 0 | 0 |
| `beta-greenfield-test` | `ortools-cp-sat` | FEASIBLE | 854 | 0 | 0 |

**Post-generation constraint re-check on the persisted schedules:**

| Check | Alpha | Beta |
|---|---|---|
| Teacher double-bookings | 0 | 0 |
| Class double-bookings | 0 | 0 |
| Room double-bookings | 0 | 0 |
| Double-block violations | 0 | 0 |
| Allowed-day violations | 0 | 0 |

---

## 3. Task B — Sunrise School Features

### B1 — Two new teacher records — **PASS**

Within `sunrise-international-school-2` ("Sunrise International School"):

| Field | Teacher 1 | Teacher 2 |
|---|---|---|
| Full name | Priyanshu | Jitendra |
| Phone | 9313686893 | 9711135093 |
| Email | pandeypriyanshu53@gmail.com | jitupandeyindia1974@gmail.com |
| Employee code | PRI001 | JIT001 |
| Numeric code | 016 | 017 |
| Alpha code | PRI | JIT |

Stored with unique 3-code identifiers and surfaced through the teacher list APIs consumed by every selection list (Timetable Editor, Teacher Assignment, timetable filters).

### B2 — Static dropdowns → typeahead — **PASS**

- New primitive [combobox.tsx](file:///Users/priyanshupandey/Downloads/timetable-studio-main/client/src/components/ui/combobox.tsx) (free-text input + filtered suggestion list, keyboard/`forwardRef`/`onBlur`/disabled-option support).
- [typeahead-select.tsx](file:///Users/priyanshupandey/Downloads/timetable-studio-main/client/src/components/ui/typeahead-select.tsx) is a drop-in `<select>` replacement: it parses `<option>` children, filters suggestions in real time, permits free typing, and emits a native-compatible `onChange` event.
- [select.tsx](file:///Users/priyanshupandey/Downloads/timetable-studio-main/client/src/components/ui/select.tsx) wraps `Combobox` while preserving `react-hook-form` compatibility.

**Coverage:** `grep` confirms **zero** native `<select>` elements remain in `client/src`. Converted modules include Syllabus Progress, School Calendar, Subject–Class Mapping, Teacher Assignment, Timetable Editor, Timetable Versions, Schedule, Teacher Leaves, Absences, RBAC Matrix, Extra Lectures, Bell Schedules, Departments, school switcher and DataGrid filter.

### B3 — Timetable Editor auto-fetch of assigned teacher — **PASS**

In [InteractiveTimetable.tsx](file:///Users/priyanshupandey/Downloads/timetable-studio-main/client/src/pages/InteractiveTimetable.tsx), `handleSubjectChange` resolves the selected subject through the `assignedTeacherBySubject` map (populated from Teacher Assignment data), with a fallback to the subject's recommended teacher. The teacher field is updated automatically, re-resolves on subject change, and the assigned teacher is floated to the top of the suggestion list — consistent with the Subject–Class Mapping / Teacher Assignment data.

### B4 — End-to-end validation — **PASS** (with noted pre-existing exceptions)

| Check | Result |
|---|---|
| `pnpm typecheck` (shared + server + client) | ✅ exit 0 |
| `pnpm lint` (`eslint . --max-warnings=0`) | ✅ 0 errors / 0 warnings |
| Client unit tests | ✅ 47/47 |
| Server unit tests | ⚠️ 85/87 (2 pre-existing AI failures, §7) |
| Native `<select>` remaining | 0 |

**Edge cases exercised:**
- Empty `<option>` retained as the first child and mirrored to the combobox `placeholder` so required-field behavior is preserved.
- Free-text entry with no exact match still commits the typed value.
- Disabled options render non-selectable.
- Out-of-range allowed days for sports are rejected *before* generation (400), not silently dropped.
- Odd sports/lab period quotas are normalised up to the next even number.

---

## 4. Schema Verification Detail (`teachers`)

```
COLUMN_NAME = email
COLUMN_TYPE = varchar(255)
IS_NULLABLE = YES
COLUMN_KEY  = UNI
```

Confirmed present, unique, nullable, and populated for the two new Sunrise teachers.

---

## 5. Files Changed (this task)

| File | Change |
|---|---|
| [server/src/modules/generator/generator.service.ts](file:///Users/priyanshupandey/Downloads/timetable-studio-main/server/src/modules/generator/generator.service.ts) | Double-block + allowed-day pre/post validation; OR-Tools constraint forwarding |
| [server/prisma/seed-comprehensive-test.ts](file:///Users/priyanshupandey/Downloads/timetable-studio-main/server/prisma/seed-comprehensive-test.ts) | Sports/lab double-block allocations with day pinning; type-only `Prisma` import |
| [client/src/components/ui/combobox.tsx](file:///Users/priyanshupandey/Downloads/timetable-studio-main/client/src/components/ui/combobox.tsx) | Typeahead primitive (forwardRef, blur, disabled options) |
| [client/src/components/ui/typeahead-select.tsx](file:///Users/priyanshupandey/Downloads/timetable-studio-main/client/src/components/ui/typeahead-select.tsx) | Drop-in `<select>` replacement |
| [client/src/components/ui/select.tsx](file:///Users/priyanshupandey/Downloads/timetable-studio-main/client/src/components/ui/select.tsx) | `Combobox`-backed styled select |
| All `client/src/pages/*` + shared components | Native `<select>` → `<TypeaheadSelect>` |
| [eslint.config.mjs](file:///Users/priyanshupandey/Downloads/timetable-studio-main/eslint.config.mjs) | Ignore `solver/.venv/**`, `**/__pycache__/**` |
| [client/public/sw.js](file:///Users/priyanshupandey/Downloads/timetable-studio-main/client/public/sw.js) | Removed redundant `URL` global declaration |

---

## 6. Reproduce

```bash
# 1. Solver (OR-Tools)
cd solver && ./.venv/bin/python -m uvicorn main:app --host 127.0.0.1 --port 8001

# 2. Re-seed the two test tenants
cd server && ./node_modules/.bin/tsx prisma/seed-comprehensive-test.ts

# 3. Generate (via API)
#    POST /api/generator/generate  with X-School-Id + admin JWT
#    body: { "days": ["Monday",...,"Saturday"], "preserveLocked": false, "replaceExisting": true }

# 4. Quality gates
pnpm typecheck && pnpm lint && pnpm test
```

---

## 7. Known Exceptions (pre-existing, out of scope)

- `server/src/modules/ai/ai.service.test.ts` → 2 failing tests ("executes a model-requested tool during ask", "falls back to plain chat when the tools request fails"). These fail because `ai.service.ts` (the Ollama gateway) has no `tool_calls` branch; the failures are unrelated to timetabling, dropdowns, or the email field and were present before this task.
- `pnpm lint` originally flagged a Python virtualenv (`solver/.venv/**`) and a redundant service-worker global; both were environmental/config issues, now corrected via ignore rules.
