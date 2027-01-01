# Test Dataset Overview (`TEST_DATA`)

Two isolated, idempotent synthetic test tenants seeded into MySQL (`school_scheduler`) via [seed-comprehensive-test.ts](file:///Users/priyanshupandey/Downloads/timetable-studio-main/server/prisma/seed-comprehensive-test.ts). Reset safely via [reset-comprehensive-test.ts](file:///Users/priyanshupandey/Downloads/timetable-studio-main/server/prisma/reset-comprehensive-test.ts) without touching any other school records.

| Property | School Alpha (Sunrise International) | School Beta (Greenfield Public) |
|---|---|---|
| Slug | `alpha-sunrise-test` | `beta-greenfield-test` |
| Classes / Sections | **24** (1–10 A/B, 11–12 Sci/Com) | **25** (1 A/B/C, 2–10 A/B, 11–12 Sci/Hum) |
| Subjects | **22** (14 Academic, 3 NonAcademic, 4 Lab, 1 Sports) | **20** (13 Academic, 2 NonAcademic, 4 Lab, 1 Sports) |
| Teachers | **45** | **50** |
| Allocations (double / sports / lab) | **264** (48 / 24 / 24) | **250** (50 / 25 / 25) |
| Teacher Assignments | **264** | **250** |
| Rooms / Labs / Sports | **32** (5 labs, 2 sports) | **31** (4 labs, 1 sports) |
| Teaching slots | **8** | **8** |
| Schedule Entries (generated, Mon–Sat) | **844** | **854** |
| Admin Login | `admin@alpha.sunrise.test` / `School@2025!` | `admin@beta.greenfield.test` / `School@2025!` |
| Owner Login | `owner@alpha.sunrise.test` / `School@2025!` | `owner@beta.greenfield.test` / `School@2025!` |
| Principal Login | `principal@alpha.sunrise.test` / `School@2025!` | `principal@beta.greenfield.test` / `School@2025!` |
| Sample Teacher Login | `ananya.sharma@alpha.sunrise.test` / `School@2025!` | `aarav.kulkarni@beta.greenfield.test` / `School@2025!` |

Sports (`PE`) and Lab lectures are allocated as consecutive double blocks (`requiresDouble`); sports is pinned via `allowedDays` — grades 1–5 → **Wednesday**, grades 6–12 → **Saturday**. Both tenants generate conflict-free timetables via OR-Tools CP-SAT (see [REQUIREMENTS_TEST_REPORT.md](file:///Users/priyanshupandey/Downloads/timetable-studio-main/docs/testing/REQUIREMENTS_TEST_REPORT.md)).
