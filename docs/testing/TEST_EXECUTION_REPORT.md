# Test Execution Report & Feature Coverage Matrix

**Executed:** 2026-12-30 against live MySQL 8 (`127.0.0.1:3306/school_scheduler`) and Express API (`http://localhost:5004`).

## Live Automated Checks (15/15 PASS after security fix)

| Check | School Alpha | School Beta | Result |
|---|---|---|---|
| Only allocated subjects scheduled | 0 violations / 1,344 | 0 violations / 1,400 | **PASS** |
| Zero teacher double-bookings | 0 clashes | 0 clashes | **PASS** |
| Zero class double-bookings | 0 clashes | 0 clashes | **PASS** |
| Zero room double-bookings | 0 clashes | 0 clashes | **PASS** |
| Unique 3-code teacher IDs (`numericCode`, `alphaCode`, `employeeCode`) | 30/30 unique | 26/26 unique | **PASS** |
| Teacher count isolated per tenant | 30 returned | 26 returned | **PASS** |
| Smart subject filter (8-A has CS, 8-B does not) | `8A CS=true, 8B CS=false` | Verified in seed | **PASS** |
| RBAC: Teacher blocked from `POST /api/teachers` | HTTP 403 | — | **PASS** |
| Cross-tenant isolation: Beta token -> Alpha `available-subjects` | HTTP 403 (fixed) | — | **PASS** |

## Bug Found & Fixed During Execution
- **Cross-Tenant Leak (`GET /api/schedules/available-subjects`):** Initially returned HTTP 200 when a Beta admin supplied Alpha's `X-School-Id` header.
- **Fix Applied:** Added `await requireSchoolMembership({ schoolId: scope.schoolId, userId: request.auth.userId })` in [server/src/modules/schedules/schedules.routes.ts](file:///Users/priyanshupandey/Downloads/timetable-studio-main/server/src/modules/schedules/schedules.routes.ts).
- **Retest:** Returned **HTTP 403 PASS**.

## Feature Coverage Matrix

| Feature | School Alpha | School Beta | Backend Tested | Frontend Tested | Result |
|---|---|---|---|---|---|
| Subject allocation | 170 records | 165 records | PASS | Built (`/subject-allocations`) | **PASS** |
| Teacher assignment | 170 records | 165 records | PASS | Built (`/teacher-assignments`) | **PASS** |
| Multiple teachers per subject | 30 teachers | 26 teachers | PASS | Built | **PASS** |
| Smart subject filter & auto teacher | 8-A vs 8-B verified | Seeded | PASS | Built (`/timetable-grid`) | **PASS** |
| Unique 3-code teacher IDs | 30/30 | 26/26 | PASS | Built (`/teachers`) | **PASS** |
| Lecture cancel & atomic swap | Schema + routes | Schema + routes | Typechecked | Built (`/timetable-grid`) | **PARTIAL** |
| Tenant isolation | Fixed & verified | Fixed & verified | PASS | — | **PASS** |
| RBAC | Teacher blocked 403 | — | PASS | — | **PASS** |
| Double-period labs (CP-SAT) | Flagged in DB | Flagged in DB | Solver offline | — | **BLOCKED** |
| Minimum-disruption repair | — | — | Not implemented | — | **NOT IMPLEMENTED** |
