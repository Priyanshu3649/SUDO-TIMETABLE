# Official Product Requirements & Feature Specification
## AI-Powered Intelligent School Timetabling and Academic Operations Platform

**Document type:** Product Requirements Document (PRD) and Functional Scope  
**Version:** 1.0 — Initial consolidated specification  
**Status:** Proposed product baseline  
**Database:** MySQL 8  
**Platform:** Multi-tenant SaaS, Progressive Web Application (PWA)  
**Frontend:** React + TypeScript  
**Backend:** Node.js + Express  
**Optimization service:** Python + Google OR-Tools CP-SAT  
**AI integration:** LLMs, tool calling, optimization intelligence and predictive analytics

---

# PART I — PRODUCT DEFINITION

## 1. Product vision

Build a comprehensive AI-integrated school timetable generation, optimization and academic operations platform that can adapt to different schools, educational structures, academic calendars, staffing models and institutional policies.

The platform must do significantly more than generate a weekly timetable.

It must continuously help schools:

1. Generate academically balanced, conflict-free timetables.
2. Optimize student learning schedules and teacher workloads.
3. Manage teachers, students, classes, subjects, sections, rooms and laboratories.
4. Configure school-specific rules without changing application code.
5. Handle teacher absences, substitutions and additional lecture requests.
6. Track syllabus completion and identify academic scheduling requirements.
7. Repair existing timetables when real-world circumstances change.
8. Simulate proposed changes before applying them.
9. Use AI to understand administrative instructions and recommend operational decisions.
10. Maintain complete control over user access, permissions, approvals and publishing.

### 1.1 Product philosophy

The platform should follow five principles:

- **Student-centric:** A technically valid timetable should also be balanced and manageable for students.
- **Teacher-aware:** Workload, availability, subject eligibility and preferences must be considered.
- **Constraint-driven:** Hard rules must never be violated in a published timetable.
- **AI-assisted, not AI-dependent:** AI should enhance decisions, not replace deterministic scheduling validation.
- **Configurable by design:** Different schools should be able to use different rules without requiring separate application versions.

## 2. Target customers

### Primary customers
- Private schools.
- CBSE-affiliated schools.
- ICSE schools.
- State-board schools.
- Senior secondary schools.
- Schools with multiple sections and shifts.
- Large institutions with laboratories and elective subjects.

### Future expansion
- Coaching institutes.
- Junior colleges.
- Vocational and training institutions.
- Universities and colleges.
- Multi-campus educational organizations.

The initial product should prioritize school-level scheduling. Its architecture should not prevent later adaptation to colleges and universities.

## 3. Product differentiators

The following capabilities should define the product's identity:

1. Student-Centric Workload Optimization.
2. Minimum-Disruption Intelligent Timetable Repair.
3. Configurable Constraint Registry.
4. Individual Teacher Permission and Menu Customization.
5. AI Administrative Scheduling Assistant.
6. Syllabus-Aware Additional Lecture Recommendations.
7. Explainable Timetable Optimization.
8. Multi-Scenario Timetable Simulation.
9. Unified Timetable Lifecycle Management.
10. Multi-school, multi-shift and multi-bell-schedule support.

These are product differentiation goals, not claims that no competing product offers any of these capabilities.

---

# PART II — FEATURE PRIORITIES

Every feature belongs to one of four categories.

| Priority | Category | Meaning |
|---|---|---|
| P0 | Necessary | Required for a reliable initial production release |
| P1 | WOW / Differentiating | Major competitive advantages and advanced intelligence |
| P2 | Optional | Useful capabilities that can be enabled when needed |
| P3 | Complementary | Integrations, convenience and ecosystem extensions |

The product architecture should accommodate all four categories from the beginning, even if implementation happens in phases.

---

# PART III — COMPLETE FUNCTIONAL FEATURE CATALOG

# A. CORE PLATFORM AND MULTI-TENANCY

**Priority: P0**

### A1. Multi-school architecture
- Multiple independent schools on a shared platform.
- School-specific data isolation.
- School-specific configurations.
- School-specific academic years.
- School-specific timetables.
- School-specific teachers, students and classes.
- School-specific rooms and facilities.
- School-specific rules and constraints.
- School-specific feature activation.
- School-specific branding.
- Separate administrative accounts.
- Cross-school super-admin management.
- Support for schools with multiple campuses.

### A2. School management
- Create, update, suspend and deactivate schools.
- School profile management.
- School name, logo, address and contact information.
- Board and educational category.
- Academic calendar configuration.
- Local timezone.
- Default language and regional settings.
- School-specific notification preferences.
- Subscription and plan management.
- School-level data retention settings.
- School-level module configuration.

### A3. Configurable modules
- Activate or deactivate available modules.
- Enable modules per school.
- Enable modules per academic year if necessary.
- Configure dependencies between modules.
- Prevent access to disabled modules.
- Retain historical data when a module is disabled.
- Allow new modules to be added without restructuring the entire application.

---

# B. AUTHENTICATION, USER MANAGEMENT AND DYNAMIC RBAC

**Priority: P0**

### B1. Default user roles
- Platform Super Admin.
- School Admin.
- Principal.
- Timetable Administrator.
- Timetable Coordinator.
- Department Head.
- Teacher.
- Student.
- Parent.
- Custom school-defined roles.

### B2. Authentication
- Secure login.
- Logout and session management.
- Password reset.
- Account activation.
- Invitation-based registration.
- Optional email verification.
- Optional multi-factor authentication.
- Device/session management.
- Login activity.
- Account suspension and reactivation.

### B3. Dynamic granular permissions

The administrator must be able to configure permissions independently for every teacher and, eventually, every other user.

Each module should support independently configurable actions:

- View.
- Create.
- Edit.
- Delete.
- Approve.
- Publish.
- Export.
- Import.
- Assign.
- Manage.
- Configure.

The permission interface must use checkboxes or an equivalent simple selection interface.

Example:

| Teacher | View | Create | Edit | Delete | Approve | Publish | Export |
|---|---|---|---|---|---|---|---|
| Teacher A | Yes | No | No | No | No | No | No |
| Teacher B | Yes | Yes | Yes | No | No | No | No |
| Teacher C | Yes | No | No | No | Yes | No | No |
| Teacher D | Yes | Yes | Yes | Yes | Yes | Yes | Yes |

### B4. Permission inheritance and overrides
- Role-level default permissions.
- Individual user-level overrides.
- Inherit, Allow and Deny states.
- Explicit Deny takes precedence over inherited access.
- Individual permissions override role defaults.
- Admin can reset a user to role defaults.
- Copy permissions from another user.
- Create reusable permission templates.
- Apply permissions to multiple teachers simultaneously.
- Bulk permission updates.
- Permission change history.

### B5. Dynamic menu configuration

The admin must separately control which menu items appear in each user's dashboard.

Features:
- Menu visibility checkboxes.
- Module-level visibility.
- Individual submenu visibility.
- Select All and Deselect All.
- Copy menu configuration from another teacher.
- Role-based default menus.
- User-specific menu overrides.
- Menu ordering and grouping.
- Custom menu labels where supported.
- Automatic hiding of menus for disabled modules.
- Dashboard preview before saving.

### B6. Data-scope restrictions

Permissions must also control which records a user can access.

Examples:
- A teacher can view only their assigned classes.
- A department head can manage only their department.
- A class teacher can access only their designated class.
- A substitute coordinator can manage substitution requests.
- A timetable coordinator can manage designated sections.
- A principal can access school-wide reports.

### B7. Security enforcement

- Every protected backend API must validate permissions.
- Hidden menu items must not be treated as security controls.
- Data-scope authorization must be enforced server-side.
- Permission changes must take effect promptly.
- Important changes must be audited.
- Users must not approve their own requests where separation of duties is required by school policy.
- Platform-level permissions must not be assignable by ordinary school administrators.

### B8. Permission audit
- Who changed a permission?
- Which user was affected?
- Which permission changed?
- Previous value.
- New value.
- Timestamp.
- Reason, if provided.
- School and administrator context.

---

# C. ACADEMIC STRUCTURE AND SCHOOL CONFIGURATION

**Priority: P0**

### C1. Academic years
- Create academic years.
- Set start and end dates.
- Activate an academic year.
- Archive previous years.
- Maintain historical timetables.
- Configure term or semester divisions.
- Configure year-specific teaching requirements.

### C2. Classes and sections
- Create classes.
- Create sections.
- Map classes to sections.
- Set class strength.
- Assign class teachers.
- Configure section-specific schedules.
- Support combined classes.
- Support multiple sections sharing a lecture.
- Support different curricula for different sections.

### C3. Subject management
- Create, edit and deactivate subjects.
- Subject codes.
- Subject names.
- Department mapping.
- Subject category.
- Subject difficulty classification.
- Theory/practical classification.
- Weekly lecture requirements.
- Daily lecture limits.
- Preferred teaching periods.
- Room requirements.
- Laboratory requirements.
- Consecutive-period requirements.
- Subject-specific scheduling policies.

### C4. Subject categories
- Core subjects.
- Electives.
- Optional subjects.
- Languages.
- Laboratory subjects.
- Practical subjects.
- Physical Education.
- Games and sports.
- Arts and activities.
- Tutorials.
- Project periods.
- Special activities.

### C5. Subject requirements
- Exact weekly lecture count.
- Minimum weekly lecture count.
- Target weekly lecture count.
- Maximum weekly lecture count.
- Required session duration.
- Single-period sessions.
- Double-period sessions.
- Triple-period sessions.
- Subject distribution across weekdays.
- Subject-specific exceptions.

### C6. Student groups and electives
- Multiple student groups within a section.
- Elective baskets.
- Optional subject combinations.
- Parallel elective sessions.
- Individual student subject selection, when enabled.
- Explicit student-to-group allocation.
- Group capacity.
- Teacher assignment per group.
- Room assignment per group.
- Group-specific timetable generation.
- Conflict-free allocation for students enrolled in multiple subjects.

### C7. Teaching assignments
- Assign teachers to subjects.
- Assign teachers to classes.
- Assign teachers to sections.
- Define subject eligibility.
- Define primary and secondary teachers.
- Team teaching.
- Co-teaching.
- Shared lectures.
- Fixed teacher-subject assignments.
- Substitute eligibility.

---

# D. BELL SCHEDULE, TIME BLOCKS AND SHIFT MANAGEMENT

**Priority: P0**

### D1. Configurable bell schedules
- Different bell schedules for different schools.
- Different schedules for different shifts.
- Different schedules for different classes.
- Different schedules for different sections.
- Different schedules for different weekdays.
- Different schedules for special days.
- Multiple schedules within the same academic year.

### D2. Configurable time blocks

Supported block types:
- Assembly.
- Teaching period.
- Lunch.
- Short break.
- Activity.
- Games.
- Reserved period.
- Free/unallocated block.
- Custom block.

Each time block must have:
- Unique ID.
- Display name.
- Start time.
- End time.
- Sequence.
- Block type.
- Scheduling eligibility.
- Fixed/flexible status.
- Applicable weekday.
- Applicable shift.
- Applicable class or bell schedule.

### D3. Time configuration
- Add, edit and delete blocks.
- Reorder blocks.
- Copy schedules between weekdays.
- Different period lengths.
- Custom lunch timings.
- Multiple breaks.
- Configurable assembly.
- Actual start/end-time validation.
- Prevent overlapping blocks.
- Prevent invalid teaching assignments during breaks.
- Support school-local timezone.

### D4. Shift management
- Morning shift.
- Afternoon shift.
- Evening shift.
- Custom shifts.
- Shift-specific working days.
- Shift-specific bell schedules.
- Shift-specific teachers and classes.
- Shared teachers across shifts.
- Shared rooms across shifts.
- Actual time-interval overlap checking.
- Travel or transition buffers between campuses/shifts, when required.

### D5. Multi-week schedules
- Weekly schedules.
- Alternate-week schedules.
- A/B week rotation.
- Multi-week cycle scheduling.
- Special academic-week schedules.
- Temporary timetable overrides.

---

# E. TEACHER MANAGEMENT AND AVAILABILITY

**Priority: P0**

### E1. Teacher profiles
- Unique teacher ID.
- Automatically generated unique three-character teacher code.
- Collision detection for generated codes.
- Teacher name.
- Email.
- Phone.
- WhatsApp number.
- Department.
- Designation.
- Employment status.
- Joining date.
- Profile information.
- Assigned shifts.
- Qualified subjects.
- Assigned classes.
- Assigned sections.

### E2. Teacher workload
- Maximum daily lectures.
- Maximum weekly lectures.
- Maximum consecutive teaching periods.
- Maximum teaching duration.
- Preferred working days.
- Preferred time periods.
- Minimum/maximum working days.
- Maximum gaps per day.
- Maximum gaps per week.
- Weekly workload reports.
- Daily workload reports.
- Workload fairness comparison.

### E3. Availability
- Teacher availability by day.
- Teacher availability by time block.
- Teacher unavailability.
- Preferred periods.
- Temporary unavailability.
- Leave and absence.
- Shift-specific availability.
- Teacher-submitted availability requests.
- Admin approval workflow.
- Availability history.

### E4. Teacher portal integration
- View personal timetable.
- View workload.
- Submit availability.
- Request changes.
- Submit leave requests.
- View substitutions.
- Request additional lectures.

---

# F. CLASSROOM AND RESOURCE MANAGEMENT

**Priority: P0**

### F1. Room management
- Classroom creation.
- Room number and name.
- Room capacity.
- Room type.
- Building and floor.
- Available facilities.
- Projector and equipment information.
- Room availability.
- Room maintenance.
- Temporary room closure.

### F2. Laboratories
- Computer labs.
- Science laboratories.
- Language laboratories.
- Specialized practical rooms.
- Lab capacity.
- Lab equipment.
- Subject compatibility.
- Required duration.
- Double/triple consecutive sessions.
- Shared laboratory restrictions.

### F3. Resource allocation
- Automatic room assignment.
- Room collision prevention.
- Capacity validation.
- Subject-room compatibility.
- Equipment compatibility.
- Shared-resource scheduling.
- Room utilization reports.

### F4. Additional resources
- Sports grounds.
- Auditoriums.
- Libraries.
- Activity rooms.
- Examination halls.
- Special equipment.
- Shared campus resources.

---

# G. CONSTRAINT REGISTRY AND VALIDATION ENGINE

**Priority: P0**

This is a central platform capability.

### G1. Constraint Registry
Every scheduling rule must be represented in a structured, configurable registry.

Each constraint should support:
- Unique identifier.
- Name.
- Description.
- Constraint category.
- Applicable entity.
- Hard/soft classification.
- Enabled/disabled status.
- Configuration values.
- Optimization weight.
- Scope.
- Exception policy.
- Version history.

### G2. Hard constraints

Examples:
- Teacher cannot teach two classes simultaneously.
- Class cannot attend two lectures simultaneously.
- Student group cannot attend two compulsory sessions simultaneously.
- Room cannot host multiple incompatible sessions simultaneously.
- Teacher must be qualified for the assigned subject.
- Teacher must be available.
- Room must be compatible.
- Class must follow its assigned bell schedule.
- Weekly exact requirements must be fulfilled when marked exact.
- Double/triple sessions must remain consecutive.
- No teaching across lunch or non-teaching blocks.
- No invalid time overlap.
- Fixed sessions must remain fixed.
- Published timetable must pass validation.

### G3. Soft constraints

Examples:
- Prefer one lecture per subject per day.
- Avoid excessive consecutive lectures of one subject.
- Spread subject lectures throughout the week.
- Balance difficult subjects.
- Balance teacher workload.
- Reduce teacher free-period gaps.
- Reduce student free periods.
- Prefer suitable teaching times.
- Respect teacher preferences.
- Prefer class teacher's first-period allocation.
- Minimize unnecessary timetable changes.
- Avoid excessive daily teaching load.
- Improve classroom utilization.

### G4. Constraint configuration
- Enable and disable individual constraints.
- Configure hard or soft priority where policy permits.
- Configure weights.
- Set class-specific policies.
- Set subject-specific policies.
- Set teacher-specific exceptions.
- Configure school-wide defaults.
- Maintain constraint versions.
- Preview the effect of configuration changes.

### G5. Independent validation
- Validate input data before generation.
- Validate generated schedules.
- Validate manual edits.
- Validate substitutions.
- Validate extra lecture requests.
- Validate repairs.
- Validate publishing.
- Return structured conflict details.
- Identify conflicting records.
- Never silently ignore a hard constraint violation.

---

# H. AUTOMATIC TIMETABLE GENERATION AND OPTIMIZATION

**Priority: P0**

### H1. Generation modes
- Whole-school generation.
- Department-wise generation.
- Class-wise generation.
- Section-wise generation.
- Teacher-specific generation.
- Shift-wise generation.
- Selective regeneration.
- Initial timetable generation.
- Regeneration around locked sessions.

### H2. Generation features
- Automatic teacher allocation.
- Automatic subject placement.
- Automatic room allocation.
- Automatic laboratory allocation.
- Weekly lecture distribution.
- Parallel elective scheduling.
- Double/triple-period scheduling.
- Shared teacher scheduling.
- Combined-class scheduling.
- Workload balancing.
- Availability-aware scheduling.
- Preference-aware scheduling.

### H3. Multiple alternatives
- Generate multiple feasible alternatives.
- Rank alternatives.
- Compare objective scores.
- Compare student workload.
- Compare teacher workload.
- Compare room utilization.
- Compare constraint satisfaction.
- Save preferred alternatives.
- Regenerate using adjusted weights.

### H4. Optimization methodology

Primary algorithm:
- Google OR-Tools CP-SAT.

Supporting methods where justified:
- Constraint preprocessing.
- Variable ordering.
- Search heuristics.
- Large-neighborhood search.
- Local search.
- Repair-focused optimization.
- Decomposition of large scheduling problems.

The solver must distinguish:
- Feasible solution found.
- Optimal solution proven.
- Best solution found within time limit.
- Infeasible problem.
- Solver timeout without a proven feasible solution.

A time-limited feasible solution must not be labelled mathematically optimal.

### H5. Infeasibility diagnostics
- Identify unfulfilled weekly requirements.
- Identify teacher shortages.
- Identify room shortages.
- Identify unavailable time blocks.
- Identify conflicting fixed sessions.
- Identify incompatible constraints.
- Suggest which soft constraints can be relaxed.
- Suggest additional resources or policy changes.
- Show actionable explanations.

---

# I. STUDENT-CENTRIC WORKLOAD AND LEARNING BALANCE OPTIMIZER

**Priority: P1 — Major product differentiator**

The objective is to produce a balanced learning schedule, not merely a clash-free timetable.

### I1. Subject distribution
- Prefer one lecture per subject per day.
- Configurable maximum daily lectures per subject.
- Default maximum: two lectures per subject per day.
- Permit exceptions when school policy requires them.
- Spread weekly lectures across available weekdays.
- Avoid unnecessary subject clustering.
- Avoid excessive consecutive lectures of the same subject.
- Balance theory and practical subjects.

### I2. Daily academic load
- Calculate total lectures per day.
- Calculate total scheduled teaching minutes.
- Calculate subject difficulty-weighted workload.
- Balance difficult and lighter subjects.
- Avoid concentrating too many demanding subjects on one day.
- Configure subject difficulty categories.
- Configure school-specific subject weights.
- Include laboratory and practical duration.
- Consider activity and break distribution.

### I3. Weekly balance
- Compare daily workloads.
- Identify unusually heavy days.
- Identify unusually light days.
- Measure subject distribution.
- Measure repeated-subject concentration.
- Compare section workloads.
- Compare elective-group workloads.

### I4. Workload scoring
Create an explainable Student Workload Balance Score based on configurable factors:

- Daily lecture count.
- Total teaching duration.
- Subject concentration.
- Consecutive difficult subjects.
- Subject distribution.
- Break distribution.
- Practical-session load.

The score is an optimization indicator, not a medical or psychological assessment.

### I5. Example

Weekly Physics requirement: four lectures.

Preferred distribution:

- Monday: 1.
- Tuesday: 1.
- Wednesday: 1.
- Thursday: 1.
- Friday: 0.

Avoid:

- Monday: 4.
- Tuesday: 0.
- Wednesday: 0.
- Thursday: 0.
- Friday: 0.

The engine should explain when a less balanced distribution is unavoidable.

### I6. Advanced optimization
- Student-group-specific workload.
- Personalized student schedules for selected electives.
- Fairness across student groups.
- Avoid timetable patterns that systematically disadvantage one section.
- Detect repeated early/late period concentration.
- Optional optimization for student movement between buildings.

---

# J. MANUAL TIMETABLE EDITOR

**Priority: P0**

- Drag-and-drop timetable editing.
- Class-wise editor.
- Teacher-wise editor.
- Room-wise editor.
- Department-wise editor.
- Student-group editor.
- Edit teacher assignment.
- Edit subject assignment.
- Edit room assignment.
- Move sessions between time blocks.
- Lock/unlock sessions.
- Undo/redo.
- Real-time conflict checking.
- Show only eligible teachers.
- Show only compatible rooms.
- Preview changes before committing.
- Show affected teachers and classes.
- Show workload impact.
- Show student workload impact.
- Show alternative slots.
- Approve/cancel proposed changes.
- Server-side transactional validation.
- Concurrent edit protection.
- Audit every committed modification.

A double or triple session must be treated as a linked scheduling unit unless the administrator explicitly changes its session structure.

---

# K. MINIMUM-DISRUPTION TIMETABLE REPAIR

**Priority: P1 — Major product differentiator**

This module should repair an existing timetable rather than regenerate the entire school schedule.

### K1. Repair triggers
- Teacher resignation.
- Teacher absence.
- New teacher joining.
- Change in teacher availability.
- Change in working days.
- Change in school timings.
- Classroom closure.
- Laboratory unavailability.
- Curriculum change.
- New elective requirement.
- Increased lecture requirement.
- New shift.
- Special school event.

### K2. Repair process
1. Identify affected timetable entries.
2. Freeze unaffected entries.
3. Determine repair scope.
4. Identify available teachers and rooms.
5. Find the smallest feasible set of changes.
6. Re-optimize affected entries.
7. Compare original and proposed timetables.
8. Calculate disruption score.
9. Explain why each change is required.
10. Present alternatives.
11. Request admin approval.
12. Publish a new timetable version.

### K3. Repair metrics
- Number of changed sessions.
- Number of affected classes.
- Number of affected teachers.
- Number of changed rooms.
- Change distance from original slots.
- Change in teacher workload.
- Change in student workload.
- Overall timetable quality difference.

---

# L. SUBSTITUTION MANAGEMENT

**Priority: P0 for operational release**

### L1. Absence management
- Admin-entered absence.
- Teacher-submitted leave.
- Temporary unavailability.
- Full-day absence.
- Period-specific absence.
- Multiple-day absence.
- Absence approval workflow.

### L2. Substitute selection
Rank eligible candidates using:
1. Subject qualification.
2. Availability.
3. Familiarity with the class.
4. Existing assignment to the class.
5. Related subject eligibility.
6. Daily and weekly workload.
7. Teacher preferences.
8. School-specific priorities.

### L3. Substitution operations
- Identify affected lectures.
- Find available candidates.
- Rank candidates.
- Respect workload limits.
- Respect subject eligibility.
- Prevent teacher/class/room conflicts.
- Support supervision assignments when permitted.
- Admin approval.
- Candidate acceptance/decline.
- Fallback candidates.
- Publish updated substitution schedule.
- Notify affected users.
- Maintain substitution history.
- Track substitution counts and fairness.

---

# M. EXTRA LECTURE REQUEST MANAGEMENT

**Priority: P0/P1**

A separate workflow from teacher substitutions.

### M1. Teacher requests
- Select class.
- Select section.
- Select subject.
- Enter requested lecture count.
- Select preferred dates.
- Select preferred time blocks.
- Enter reason.
- Identify syllabus backlog, if applicable.
- Submit request.

### M2. Scheduling
- Check requesting teacher's availability.
- Check class availability.
- Check student-group availability.
- Check room availability.
- Check teacher qualification.
- Check daily/weekly workload.
- Check school constraints.
- Rank feasible time slots.
- Give requesting teacher preference where feasible.

### M3. Approval
- Admin review.
- Approve/reject.
- Request modification.
- Suggest alternatives.
- Update timetable after approval.
- Notify affected users.
- Track request status and history.

---

# N. SYLLABUS PROGRESS AND ACADEMIC PLANNING

**Priority: P1**

### N1. Syllabus management
- Subject-wise syllabus.
- Chapter-wise structure.
- Topic-level tracking.
- Total chapters.
- Completed chapters.
- Pending chapters.
- Completion percentage.
- Teacher updates.
- Admin review.
- Academic-year mapping.

### N2. Progress intelligence
- Expected completion date.
- Actual progress.
- Compare progress against academic calendar.
- Identify delayed subjects.
- Identify chapters falling behind.
- Compare sections.
- Compare planned and completed teaching sessions.
- Historical progress.

### N3. Scheduling recommendations
- Recommend additional lectures.
- Estimate additional sessions needed.
- Suggest available slots.
- Prioritize subjects behind schedule.
- Account for examinations and holidays.
- Show expected completion impact.
- Require approval before changing the timetable.

---

# O. SCHOOL CALENDAR AND SPECIAL OPERATIONS

**Priority: P0/P2 depending on deployment**

- Academic calendar.
- Working-day calendar.
- Holidays.
- Public holidays.
- School events.
- Sports days.
- Assemblies.
- Examinations.
- Half-days.
- Special activities.
- Teacher training days.
- Parent-teacher meetings.
- Timetable exceptions.
- Temporary schedule overrides.
- Day-specific bell schedules.
- Event-based timetable repair.
- Calendar import.
- Calendar export.
- Optional external calendar synchronization.

---

# P. TEACHER PORTAL

**Priority: P0/P2**

- Teacher dashboard.
- Personal timetable.
- Daily timetable.
- Weekly timetable.
- Workload summary.
- Free-period view.
- Assigned subjects.
- Assigned classes.
- Availability management.
- Leave requests.
- Extra lecture requests.
- Substitution requests.
- Substitution acceptance/decline.
- Syllabus progress updates.
- Notifications.
- Timetable change history.
- Permission-controlled dashboard.
- Mobile-friendly access.

---

# Q. STUDENT AND PARENT PORTALS

**Priority: P2**

### Student
- Student login.
- Class and section timetable.
- Personal elective timetable.
- Daily and weekly views.
- Teacher information.
- Classroom information.
- Laboratory schedule.
- Holiday calendar.
- Special event calendar.
- Timetable change notifications.
- Substitution notifications.
- Read-only access by default.

### Parent
- Parent login.
- Access to linked student profiles.
- View student timetable.
- View schedule changes.
- View school calendar.
- Receive relevant notifications.
- Read-only access.

---

# R. REPORTS, ANALYTICS AND EXPORTS

**Priority: P0/P2**

### R1. Timetable reports
- Master timetable.
- Class-wise timetable.
- Section-wise timetable.
- Teacher-wise timetable.
- Department-wise timetable.
- Room-wise timetable.
- Student-group timetable.
- Shift-wise timetable.

### R2. Operational reports
- Teacher workload.
- Teacher utilization.
- Teacher free periods.
- Student workload.
- Subject distribution.
- Room utilization.
- Laboratory utilization.
- Substitution history.
- Extra lecture history.
- Syllabus progress.
- Timetable changes.
- Constraint violations.
- Optimization score.

### R3. Export formats
- PDF.
- Excel.
- CSV.
- PNG/image.
- Print-friendly A4.
- Print-friendly A3.
- iCalendar/ICS.
- Optional shareable read-only links.

### R4. Export customization
- School logo.
- School name.
- Academic year.
- Effective date.
- Publication date.
- Version number.
- Class and teacher details.
- Custom print layout.

---

# S. NOTIFICATIONS AND COMMUNICATION

**Priority: P0/P2**

### Channels
- In-app notifications.
- Email.
- WhatsApp Cloud API.
- Web push notifications.
- Optional SMS integration.

### Events
- Timetable published.
- Timetable changed.
- Teacher absence.
- Substitution assigned.
- Substitution request.
- Extra lecture request.
- Request approval/rejection.
- Availability change.
- Academic event.
- Important school announcement.

### Reliability
- Notification templates.
- User notification preferences.
- WhatsApp opt-in.
- Approved WhatsApp templates.
- Delivery status.
- Retry mechanism.
- Failed notification logs.
- Fallback communication channel.
- Notification history.

---

# T. TIMETABLE VERSIONING AND GOVERNANCE

**Priority: P0**

### Lifecycle states
- Draft.
- Generated.
- Under review.
- Approved.
- Published.
- Archived.

### Features
- Multiple timetable versions.
- Version comparison.
- Version history.
- Restore previous version as a new draft.
- Approval workflow.
- Publication control.
- Effective dates.
- Lock published versions.
- Change logs.
- Reason for change.
- User attribution.
- Approval history.
- Rollback through a new version.
- Scheduled publication, if required.

Published timetables must not be silently overwritten.

---

# PART IV — AI AND INTELLIGENCE FEATURES

# U. AI ADMINISTRATIVE SCHEDULING ASSISTANT

**Priority: P1 — Major product differentiator**

### U1. Natural-language requests

Admins should be able to write instructions such as:

- "Reduce the number of Physics lectures on Monday for Class 10-A."
- "Find a substitute for the absent Chemistry teacher."
- "Redistribute this teacher's workload."
- "Generate a new timetable for the afternoon shift."
- "Move the laboratory sessions without disturbing the other classes."
- "Show me which classes have an unusually heavy Wednesday."
- "Find a suitable slot for two additional Mathematics lectures."

### U2. AI processing
- Understand natural-language instructions.
- Identify entities such as class, teacher, subject and date.
- Identify requested actions.
- Detect missing information.
- Convert instructions into structured requests.
- Validate user authorization.
- Call appropriate backend tools.
- Return structured results.
- Explain proposed changes.

### U3. Approval
- Show proposed modifications.
- Show affected timetable entries.
- Show impact.
- Require confirmation for consequential changes.
- Commit only through authorized backend workflows.
- Maintain audit records.

**Security rule:** The LLM must never directly execute arbitrary SQL or write unvalidated timetable entries.

---

# V. AI TIMETABLE QUALITY AUDITOR

**Priority: P1**

The auditor should continuously analyze existing schedules.

Detect:
- Excessive subject clustering.
- Heavy student days.
- Excessive teacher workload.
- Unbalanced teacher schedules.
- Unnecessary free-period gaps.
- Underutilized rooms.
- Repeated undesirable time allocations.
- Poor elective distribution.
- Weak subject spacing.
- Excessive schedule fragmentation.

Output:
- Issue description.
- Severity.
- Affected classes/teachers.
- Supporting data.
- Recommended improvement.
- Estimated impact.
- Proposed repair.

---

# W. AI SCENARIO SIMULATION AND DIGITAL TWIN

**Priority: P1/P2**

Create a simulation environment representing the school's scheduling resources and constraints.

### Scenarios
- A teacher resigns.
- A teacher becomes unavailable.
- A new section is created.
- A new subject is introduced.
- A laboratory is closed.
- Working days change.
- A new shift is introduced.
- Class timings change.
- Additional lectures are required.
- A school event affects regular teaching.

### Capabilities
- Duplicate current timetable into a scenario.
- Apply hypothetical changes.
- Run optimization.
- Compare outcomes.
- Compare workloads.
- Compare room utilization.
- Compare disruption.
- Save scenarios.
- Share scenarios with authorized administrators.
- Approve and apply a selected scenario.

A scenario must not modify the published timetable until approved.

---

# X. AI-ASSISTED SUBSTITUTION INTELLIGENCE

**Priority: P1**

- Rank substitutes.
- Explain candidate rankings.
- Estimate workload impact.
- Identify repeated substitution burden.
- Detect overuse of particular teachers.
- Suggest fairer candidate distribution.
- Predict potential substitution shortages using historical aggregate data, where sufficient data exists.

Predictive absence models should be introduced only after sufficient reliable data is available. They must not be used to penalize teachers or infer sensitive personal circumstances.

---

# Y. AI-ASSISTED SYLLABUS INTELLIGENCE

**Priority: P1**

- Analyze syllabus completion data.
- Identify subjects behind schedule.
- Estimate additional teaching requirements.
- Recommend extra lectures.
- Compare sections.
- Identify approaching academic deadlines.
- Generate progress summaries.
- Explain recommendations.
- Suggest alternative lecture allocations.

The AI must use actual recorded progress and academic-calendar data, not invent completion statistics.

---

# Z. EXPLAINABLE OPTIMIZATION

**Priority: P1**

Every important automated scheduling decision should be explainable.

Examples:
- Why was a teacher assigned to this period?
- Why was this room selected?
- Why could the requested time not be used?
- Why was a subject placed twice on Wednesday?
- Why did timetable repair change these three lectures?
- Why is this schedule ranked above another alternative?

The system should display:
- Relevant hard constraints.
- Soft objectives.
- Objective-score changes.
- Affected records.
- Alternative possibilities.
- Unresolved trade-offs.

---

# PART V — ADVANCED AND OPTIONAL FEATURES

# AA. EXAMINATION TIMETABLE MANAGEMENT

**Priority: P2**

- Examination timetable generation.
- Subject examination requirements.
- Student-group conflict prevention.
- Room capacity.
- Invigilator allocation.
- Exam duration.
- Multiple exam shifts.
- Exam spacing rules.
- Practical examination scheduling.
- Special accommodations where authorized.
- Exam timetable publication.
- Exam duty reports.

# AB. BREAK SUPERVISION AND DUTY ALLOCATION

**Priority: P2**

Inspired by capabilities found in established school scheduling platforms.

- Break duty allocation.
- Corridor supervision.
- Playground supervision.
- Gate supervision.
- Assembly duty.
- Teacher duty availability.
- Fair duty distribution.
- Maximum duty limits.
- Substitute duty assignment.
- Duty reports.

# AC. STUDENT COURSE CHOICE AND PERSONALIZED TIMETABLES

**Priority: P2**

- Subject selection.
- Elective preferences.
- Student-group formation.
- Course combination validation.
- Individual student timetables.
- Course capacity.
- Conflict-free course combinations.
- Student preference-based allocation.
- Fairness across student groups.

This is especially valuable for senior secondary schools with flexible elective combinations.

# AD. CAMPUS FLOW AND TRANSITION OPTIMIZATION

**Priority: P2**

For larger schools with multiple buildings or campuses:

- Map rooms and buildings.
- Estimate walking distance between rooms.
- Detect excessive room changes.
- Reduce movement between distant buildings.
- Configure transition buffers.
- Reduce congestion between consecutive classes.
- Optimize laboratory and classroom locations.
- Identify high-traffic time blocks.

# AE. MULTI-CAMPUS AND SHARED RESOURCE MANAGEMENT

**Priority: P2**

- Multiple campus support.
- Shared teachers.
- Shared laboratories.
- Shared auditoriums.
- Campus-specific schedules.
- Travel-time restrictions.
- Shared resource availability.
- Campus-level reports.

# AF. TIMETABLE COLLABORATION

**Priority: P2**

- Multiple administrators working on a timetable.
- Collaborative draft editing.
- Edit ownership and locking.
- Conflict detection for simultaneous edits.
- Change comments.
- Approval workflows.
- Discussion threads.
- Version comparison.
- Change notifications.

# AG. MOBILE AND OFFLINE CAPABILITIES

**Priority: P0/P2**

- Installable PWA.
- Responsive interface.
- Mobile dashboards.
- Cached published timetable.
- Offline read-only access.
- Last-synced timestamp.
- Online/offline indicators.
- Synchronization after reconnection.
- Push notifications where supported.
- No silent offline timetable writes.
- Live connection required for approvals and modifications.

# AH. BULK DATA IMPORT AND MIGRATION

**Priority: P0**

- Teacher import.
- Student import.
- Class import.
- Section import.
- Subject import.
- Teacher-subject assignment import.
- Room import.
- Weekly requirements import.
- Availability import.
- Excel templates.
- CSV templates.
- Import preview.
- Duplicate detection.
- Data validation.
- Row-level error reporting.
- Import history.
- Rollback where possible.

# AI. ACCESSIBILITY AND LOCALIZATION

**Priority: P2**

- Multiple languages.
- Localized date and time formats.
- Configurable school terminology.
- Keyboard navigation.
- Accessible contrast.
- Screen-reader-friendly controls.
- Responsive timetable tables.
- Configurable theme.
- Light/dark mode.

---

# PART VI — ADDITIONAL PRODUCT IDEAS

The following are proposed product opportunities. They are not mandatory for the first release, but may provide further differentiation.

## AJ. Timetable Health Index

A school-wide dashboard showing:

- Student workload balance.
- Teacher workload balance.
- Resource utilization.
- Timetable stability.
- Constraint quality.
- Syllabus alignment.
- Schedule disruption.

A composite score should always show its component metrics and must not hide serious issues behind a single number.

## AK. Timetable Change Impact Predictor

Before applying a change, estimate:

- Number of teachers affected.
- Number of classes affected.
- Number of student groups affected.
- Number of rooms affected.
- Changes to daily workload.
- Changes to teacher free periods.
- Changes to published schedules.

## AL. Teacher Swap Requests

- Teachers can request a lecture swap.
- Select another eligible teacher.
- Select the relevant lecture.
- Validate both teachers.
- Check both classes.
- Check room availability.
- Prevent workload violations.
- Admin approval.
- Update timetable.
- Maintain swap history.

## AM. Smart Timetable Locking

- Lock individual lectures.
- Lock a complete day.
- Lock a teacher's schedule.
- Lock a class schedule.
- Lock a department.
- Regenerate all unlocked entries.
- Show lock-related infeasibility.

## AN. Timetable Stability Analytics

Track:
- Number of changes after publication.
- Most frequently affected classes.
- Most frequently affected teachers.
- Common disruption causes.
- Average repair size.
- Timetable stability over the academic year.

## AO. Academic Planning Forecast

- Estimate future lecture requirements.
- Compare expected syllabus progress.
- Identify staffing requirements.
- Identify potential resource shortages.
- Simulate additional sections.
- Estimate timetable feasibility before introducing new classes.

## AP. Smart Onboarding and Configuration Wizard

A guided process to onboard a new school:

1. School details.
2. Academic year.
3. Working days.
4. Shifts.
5. Bell schedules.
6. Classes and sections.
7. Teachers.
8. Subjects.
9. Teacher assignments.
10. Weekly requirements.
11. Rooms and laboratories.
12. Constraints.
13. Data validation.
14. Initial timetable generation.

Provide downloadable templates and import validation at each step.

---

# PART VII — NON-FUNCTIONAL REQUIREMENTS

# 1. Performance

- Fast dashboard loading.
- Efficient timetable retrieval.
- Indexed database queries.
- Background timetable-generation jobs.
- Solver progress reporting.
- Configurable solver time limits.
- Efficient bulk imports.
- Scalable API services.
- Pagination for large datasets.
- Caching for frequently accessed read-only data.

# 2. Reliability and correctness

- No hard-constraint violations in published timetables.
- Independent timetable validation.
- Transactional edits.
- Atomic timetable publication.
- Protection against concurrent updates.
- Data integrity.
- Solver timeout handling.
- Failed-job recovery.
- Version history.
- Reliable notification logs.
- Graceful failure messages.

# 3. Security

- Secure authentication.
- RBAC and data-scope authorization.
- Tenant isolation.
- HTTPS.
- Secure password hashing.
- Encryption of sensitive data.
- Input validation.
- SQL injection protection.
- XSS protection.
- CSRF protection where applicable.
- API rate limiting.
- Secure file handling.
- Audit logging.
- Secure secrets management.
- Least-privilege AI tools.
- Data retention controls.

# 4. Scalability

- Multi-school architecture.
- Modular backend.
- Independent solver scaling.
- Background queues.
- Database optimization.
- Horizontal API scaling where required.
- Support for growing teacher and student datasets.
- Efficient large-school scheduling.
- Monitoring of solver complexity.

# 5. Maintainability

- Modular architecture.
- Well-defined service boundaries.
- Documented APIs.
- Database migrations.
- Automated tests.
- Structured logging.
- Centralized error handling.
- Reusable constraint engine.
- Versioned constraints.
- Clear separation of AI and solver logic.

# 6. Usability

- Simple administrator dashboard.
- Guided onboarding.
- Intuitive timetable editor.
- Clear error messages.
- Explainable conflicts.
- Mobile responsiveness.
- Consistent navigation.
- Accessible controls.
- Permission-aware interfaces.

# 7. Availability and recovery

- Automated backups.
- Tested restoration procedures.
- Database recovery plan.
- Application health checks.
- Error monitoring.
- Service monitoring.
- Recovery time objective (RTO).
- Recovery point objective (RPO).
- Disaster recovery documentation.

# 8. AI governance

- AI actions must be authorized.
- AI cannot bypass backend validation.
- AI must not directly execute arbitrary database queries.
- Important changes require approval.
- AI outputs must be traceable.
- Recommendations must show their supporting data.
- Model failures must not break core scheduling.
- School data must be handled according to configured privacy policies.
- AI providers and retention settings must be configurable.
- AI-generated content must be distinguished from verified school records.

---

# PART VIII — TECHNICAL ARCHITECTURE

## 1. Recommended technology stack

| Layer | Technology |
|---|---|
| Frontend | React + TypeScript |
| UI | Responsive component system |
| PWA | Service Worker + Web App Manifest |
| Backend | Node.js + Express |
| Primary database | MySQL 8 |
| ORM | Prisma or Sequelize |
| Optimization | Python + Google OR-Tools CP-SAT |
| Solver API | Python FastAPI |
| Background jobs | Redis + BullMQ |
| Real-time communication | Socket.IO |
| AI | Pluggable LLM provider with tool calling |
| Authentication | Secure session/JWT architecture |
| File exports | PDF, Excel and CSV libraries |
| Notifications | WhatsApp Cloud API, email and web push |
| Testing | Unit, integration and end-to-end testing |

## 2. Architecture responsibilities

### React frontend
- Admin dashboard.
- Teacher portal.
- Student portal.
- Parent portal.
- Timetable editor.
- Permission management.
- Reports.
- Scenario visualization.

### Node.js backend
- Authentication.
- Authorization.
- School management.
- Academic data.
- User management.
- CRUD operations.
- Timetable lifecycle.
- Approval workflows.
- API validation.
- Notification orchestration.
- AI tool authorization.

### MySQL database
- All persistent business data.
- Multi-tenant records.
- Permissions.
- Academic structure.
- Scheduling configuration.
- Timetable versions.
- Requests and approvals.
- Audit logs.
- Reports and historical records.

### Python optimization service
- Input normalization.
- Constraint construction.
- CP-SAT solving.
- Objective optimization.
- Timetable generation.
- Feasibility checks.
- Infeasibility diagnostics.
- Minimum-disruption repair.
- Alternative generation.
- Independent result validation.

### AI service
- Natural-language interpretation.
- Structured request generation.
- Tool selection.
- Result explanation.
- Analytics summaries.
- Recommendation generation.
- Scenario assistance.

## 3. Scheduling pipeline

1. Receive an authorized scheduling request.
2. Load relevant school configuration from MySQL.
3. Validate input data.
4. Normalize scheduling requirements.
5. Load applicable constraints.
6. Construct the optimization model.
7. Run CP-SAT.
8. Evaluate feasible results.
9. Independently validate the proposed schedule.
10. Store a draft version.
11. Generate explanations and reports.
12. Obtain required approvals.
13. Publish a new version.

## 4. Important optimization rule

Hard constraints must be satisfied before soft objectives are optimized.

Recommended objective hierarchy:

1. Satisfy all mandatory constraints.
2. Satisfy exact academic requirements.
3. Minimize student workload imbalance.
4. Minimize teacher workload imbalance.
5. Improve subject distribution.
6. Reduce unnecessary free periods.
7. Improve room utilization.
8. Minimize timetable disruption.
9. Respect preferences and school priorities.

Use lexicographic or carefully scaled weighted optimization so that soft-objective improvements cannot compensate for a hard-constraint violation.

---

# PART IX — MYSQL DATABASE DESIGN SCOPE

The following is the proposed logical entity catalog. It is not yet the final physical SQL schema; foreign keys, cardinalities, indexes, data types and normalization will be finalized in the database design document.

## 1. Tenant and school configuration

- `schools`
- `school_settings`
- `school_campuses`
- `academic_years`
- `academic_terms`
- `school_modules`
- `school_module_settings`

## 2. Users and permissions

- `users`
- `roles`
- `permissions`
- `role_permissions`
- `user_permissions`
- `modules`
- `menu_items`
- `role_menu_access`
- `user_menu_access`
- `user_data_scopes`
- `permission_audit_logs`
- `user_sessions`

## 3. Academic structure

- `departments`
- `classes`
- `sections`
- `class_sections`
- `subjects`
- `subject_categories`
- `class_teachers`
- `teacher_subjects`
- `teaching_assignments`
- `subject_period_requirements`

## 4. Students and electives

- `students`
- `parents`
- `student_parent_links`
- `student_groups`
- `student_group_members`
- `elective_baskets`
- `elective_options`
- `student_subject_selections`

## 5. Teachers and availability

- `teachers`
- `teacher_codes`
- `teacher_availability`
- `teacher_preferences`
- `teacher_workload_limits`
- `teacher_leaves`
- `teacher_absences`
- `teacher_availability_requests`

## 6. Bell schedules and time

- `shifts`
- `bell_schedules`
- `bell_schedule_days`
- `time_blocks`
- `time_block_rules`
- `bell_schedule_assignments`
- `special_day_schedules`

## 7. Rooms and resources

- `buildings`
- `rooms`
- `room_types`
- `room_facilities`
- `room_availability`
- `resource_bookings`
- `resource_maintenance`

## 8. Constraints and optimization

- `timetable_constraints`
- `constraint_categories`
- `constraint_configurations`
- `constraint_weights`
- `constraint_scopes`
- `constraint_exceptions`
- `optimization_profiles`
- `optimization_jobs`
- `optimization_job_logs`
- `optimization_results`
- `optimization_metrics`

## 9. Timetable management

- `timetable_versions`
- `timetable_entries`
- `timetable_sessions`
- `timetable_session_groups`
- `timetable_entry_resources`
- `timetable_locks`
- `timetable_approvals`
- `timetable_edit_history`
- `timetable_change_impacts`

## 10. Repair and scenarios

- `schedule_scenarios`
- `schedule_scenario_changes`
- `schedule_scenario_results`
- `timetable_repair_jobs`
- `timetable_repair_changes`

## 11. Substitution and requests

- `substitution_requests`
- `substitution_candidates`
- `substitution_assignments`
- `teacher_extra_lecture_requests`
- `lecture_request_preferences`
- `teacher_swap_requests`
- `request_approvals`

## 12. Syllabus management

- `syllabi`
- `syllabus_chapters`
- `syllabus_topics`
- `syllabus_progress`
- `syllabus_progress_history`

## 13. Calendar and events

- `school_calendar`
- `school_holidays`
- `school_events`
- `calendar_exceptions`
- `special_timetable_overrides`

## 14. Communication

- `notification_templates`
- `notification_preferences`
- `notification_logs`
- `notification_delivery_attempts`
- `whatsapp_templates`

## 15. AI and audit

- `ai_requests`
- `ai_tool_executions`
- `ai_recommendations`
- `ai_feedback`
- `audit_logs`
- `data_import_jobs`
- `data_import_errors`

### Database design requirements

- Every school-owned entity must have tenant scope.
- Use foreign keys and appropriate unique constraints.
- Use transactions for timetable modifications.
- Use explicit version references for timetable history.
- Use MySQL `TIME` for local daily bell-schedule times.
- Use proper date/time types for dated events.
- Do not use period labels as unique identifiers.
- Model sessions and actual time intervals separately.
- Index frequently queried tenant, teacher, class, subject, version and time fields.
- Avoid duplicating derived information unnecessarily.
- Use soft deletion selectively; retain historical records where required.
- Keep immutable audit records for important operations.
- Store solver job metadata and optimization metrics.

---

# PART X — API AND BUSINESS WORKFLOW REQUIREMENTS

## 1. API modules

- Authentication API.
- School API.
- User API.
- Permission API.
- Menu configuration API.
- Academic structure API.
- Teacher API.
- Availability API.
- Bell schedule API.
- Room API.
- Constraint API.
- Timetable API.
- Optimization API.
- Manual edit API.
- Repair API.
- Substitution API.
- Extra lecture API.
- Syllabus API.
- Calendar API.
- Notification API.
- Report API.
- AI assistant API.

## 2. Common scheduling operations

The same constraint and validation services should be reused across:

- Initial generation.
- Regeneration.
- Selective regeneration.
- Manual editing.
- Timetable repair.
- Extra lecture allocation.
- Substitution allocation.
- Scenario simulation.
- Timetable publication.

This avoids having separate scheduling logic that behaves inconsistently.

## 3. Approval workflow

For consequential changes:

1. User submits a request.
2. Backend validates authorization.
3. Scheduling engine checks feasibility.
4. System generates a proposal.
5. Authorized approver reviews it.
6. Approver accepts or rejects.
7. Backend revalidates.
8. Transaction commits the change.
9. New timetable version is created where appropriate.
10. Notifications are sent.
11. Audit history is recorded.

---

# PART XI — TESTING AND ACCEPTANCE CRITERIA

The product must be tested against realistic school datasets rather than only small demonstration examples.

## 1. Scheduling correctness

- No teacher overlaps.
- No class overlaps.
- No student-group overlaps.
- No incompatible room overlaps.
- No unqualified teacher assignments.
- No unavailable teacher assignments.
- Correct weekly subject requirements.
- Correct consecutive session placement.
- Correct break handling.
- Correct shift overlap handling.

## 2. Student workload

- Default subject daily maximum is respected.
- Preferred one-per-day distribution is optimized.
- Difficult-subject concentration is measured.
- Daily teaching duration is measured.
- Weekly subject distribution is reported.
- Infeasible preferences are explained.

## 3. Teacher workload

- Daily limits are respected.
- Weekly limits are respected.
- Availability is respected.
- Free-period distribution is measured.
- Substitution workload is tracked.

## 4. Permissions and security

- Unauthorized API calls are rejected.
- Hidden menu items cannot be accessed through direct API calls.
- Individual Deny overrides inherited Allow.
- Department and class scopes are enforced.
- Tenant isolation is tested.
- Permission changes are audited.
- Approval separation policies are enforced.

## 5. Timetable lifecycle

- Drafts do not overwrite published versions.
- Published versions are immutable through ordinary edit operations.
- Repairs create traceable revisions.
- Rollbacks preserve history.
- Concurrent changes cannot silently overwrite one another.

## 6. AI validation

- AI cannot bypass permissions.
- AI cannot directly write timetable entries.
- AI requests are converted into structured operations.
- AI suggestions are independently validated.
- Uncertain or incomplete requests trigger clarification.
- High-impact actions require approval.
- AI output can be traced to its data and tool execution.

## 7. Performance tests

Test multiple school sizes and complexity levels, recording:

- Generation time.
- Feasibility rate.
- Objective score.
- Hard-constraint violations.
- Repair time.
- Database query performance.
- Concurrent user performance.
- Background job throughput.

Performance targets should be established using representative pilot-school datasets, not invented before benchmarking.

---

# PART XII — IMPLEMENTATION ROADMAP

## Phase 1 — Platform foundation

- Multi-tenancy.
- School management.
- Authentication.
- Dynamic RBAC.
- Individual teacher permissions.
- Menu visibility management.
- Audit logs.
- Core database.

## Phase 2 — School configuration

- Academic years.
- Classes and sections.
- Subjects.
- Teachers.
- Teacher-subject assignments.
- Bell schedules.
- Time blocks.
- Shifts.
- Rooms and laboratories.
- Student groups and electives.

## Phase 3 — Scheduling intelligence foundation

- Constraint Registry.
- Data validation.
- CP-SAT solver.
- Whole-school generation.
- Selective generation.
- Hard and soft constraints.
- Student workload optimization.
- Teacher workload optimization.
- Alternative generation.
- Infeasibility diagnostics.

## Phase 4 — Timetable management

- Timetable viewer.
- Manual editor.
- Live validation.
- Locking.
- Versioning.
- Approval workflow.
- Publishing.
- Exports.

## Phase 5 — Operational workflows

- Teacher portal.
- Availability requests.
- Teacher absences.
- Substitution.
- Extra lecture requests.
- Syllabus progress.
- School calendar.

## Phase 6 — Intelligent repair and AI

- Minimum-disruption repair.
- AI administrative assistant.
- AI timetable auditor.
- Explainable optimization.
- Scenario simulation.
- Syllabus-aware recommendations.

## Phase 7 — Extended ecosystem

- Student portal.
- Parent portal.
- Advanced analytics.
- WhatsApp integration.
- Mobile/PWA improvements.
- Exam scheduling.
- Break supervision.
- Campus-flow optimization.

## Phase 8 — Production hardening

- Security review.
- Load testing.
- Database optimization.
- Backup and recovery testing.
- Monitoring.
- Pilot deployments.
- Documentation.
- Release readiness.

---

# PART XIII — PRODUCT SUCCESS METRICS

The platform should measure actual operational improvement.

### Scheduling quality
- Hard-constraint violation count.
- Percentage of required sessions successfully allocated.
- Student workload balance.
- Teacher workload balance.
- Subject distribution quality.
- Room utilization.
- Free-period gaps.

### Operational efficiency
- Time required to generate a timetable.
- Time required to repair a timetable.
- Number of manual changes required.
- Number of affected sessions during repair.
- Time to assign a substitute.
- Administrative effort saved.

### AI effectiveness
- Percentage of AI requests correctly converted into structured operations.
- Percentage of recommendations accepted.
- Recommendation quality.
- Incorrect recommendation rate.
- Number of actions blocked by validation.
- Time saved on routine administrative work.

### Platform adoption
- Active schools.
- Active teachers.
- Active administrators.
- Published timetables.
- Teacher portal adoption.
- Notification delivery success.
- User satisfaction.

Do not claim a percentage improvement until it has been measured against a defined baseline.

---

# PART XIV — COMPETITIVE POSITIONING

## What we should not claim as unique

The following already exist in some commercial or open-source systems:

- Automatic timetable generation.
- Hard and soft constraints.
- Teacher availability.
- Room allocation.
- Double-period labs.
- Elective scheduling.
- Substitution workflows.
- Fine-grained access permissions.
- Drag-and-drop editing.
- Multiple timetable views.
- PDF and Excel export.
- AI-assisted scheduling experiments.

## Where we should differentiate

### 1. Student-Centric Workload Intelligence
Optimize not only lecture placement but also subject distribution, daily academic intensity, consecutive demanding subjects and weekly balance.

### 2. Minimum-Disruption Repair
Make timetable repair a first-class operation with measurable disruption scores and approval workflows.

### 3. Syllabus-Aware Scheduling
Connect academic progress with actual scheduling decisions and additional lecture recommendations.

### 4. Dynamic School Configuration
Allow schools to configure shifts, bell schedules, constraints, modules, policies and permissions without code changes.

### 5. Individualized RBAC and Menu Control
Provide granular permissions, role inheritance, explicit overrides and data-level scopes for each teacher and other users.

### 6. Explainable AI and Optimization
Show why a timetable decision was made, what alternatives existed and what trade-offs were involved.

### 7. Unified Academic Operations
Bring timetable generation, repair, substitutions, syllabus progress, resource planning and notifications into one coordinated platform.

---

# PART XV — FINAL PRODUCT SCOPE DECISIONS

The following decisions establish the initial product baseline:

1. The application will be a multi-tenant PWA.
2. MySQL 8 will be the primary relational database.
3. React and TypeScript will power the frontend.
4. Node.js and Express will power the main backend.
5. Python and OR-Tools CP-SAT will power the scheduling engine.
6. AI will use authorized backend tools rather than direct database writes.
7. Every school can configure its own academic structure.
8. Different classes and shifts may have different bell schedules.
9. Both teachers and administrators may submit availability information, subject to school approval policies.
10. Substitution assignments will require admin approval by default.
11. Additional lecture requests will be separate from substitution requests.
12. Explicit student groups will be supported for elective scheduling.
13. Student workload optimization will be a core scheduling objective.
14. The default daily maximum for a subject will be two lectures, with configurable exceptions.
15. Teacher permissions will be individually configurable.
16. Menu visibility will be independently configurable.
17. Backend authorization will remain authoritative.
18. Minimum-disruption repair will be a major product differentiator.
19. Timetable versioning and audit history will be mandatory.
20. The platform will support PDF, Excel and image exports.
21. Teacher, student and parent portals will use permission-controlled access.
22. WhatsApp integration will be supported.
23. Syllabus progress will inform scheduling recommendations.
24. Advanced AI features will be introduced without compromising deterministic validation.

---

# FINAL PRODUCT DEFINITION

The product is an **AI-integrated, multi-tenant Intelligent School Timetabling and Academic Operations Platform**.

It will combine:

- Mathematical scheduling optimization.
- Student workload balancing.
- Teacher workload management.
- Dynamic school configuration.
- Fine-grained permission management.
- Intelligent substitution.
- Additional lecture planning.
- Syllabus progress intelligence.
- Minimum-disruption timetable repair.
- Explainable AI assistance.
- Scenario simulation.
- Academic operations and analytics.

The system should not merely answer:

**"Where should each lecture be placed?"**

It should also answer:

- Is this timetable balanced for students?
- Is the workload fair for teachers?
- Can the school accommodate a new requirement?
- What happens if a teacher becomes unavailable?
- How can we make the change with minimum disruption?
- Which subjects are falling behind?
- Which timetable alternative is better and why?
- What can be safely automated, and what needs administrator approval?

**The ultimate objective is to make the platform a school's intelligent scheduling and academic operations system—not just another timetable generator.**