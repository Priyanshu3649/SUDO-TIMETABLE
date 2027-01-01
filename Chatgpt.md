Okay, you know what? I have got a new project. And dekho yaar ye basically actual school ke liye banana hai, theek hai? To na हर minute चीज़ पे हमें ध्यान देना पड़ेगा. So the project is एक timetable app बनाना है. Basically एक app जिसमें automatically वो automatically क्या करेगा? Timetable allot करेगा चीज़, ठीक है? And school के perspective से बनाना है, ठीक है? So the point is कि किसी भी school के लिए वो adaptable होना चाहिए. So there should be configuration settings जिसमें कि हम लोग क्या कर सकते हैं? Working days, like किसी school का Monday to Friday होता है, किसी का Monday to Saturday होता है, किसी का जो भी. Working days, number of working days and वो कौन-कौन से हैं, वो सब चीज़ें वो configuration में select कर सकते होंगे, ठीक है? Then after that there has to be teacher subject. And like relation कि कौन सा teacher क्या subject पढ़ा सकता है? Now there can be single teacher who can teach multiple subjects, ठीक है? And there are multiple teachers of the same subject but maybe of different classes, ठीक है? So जो हम app बनाएंगे, उसमें मैं teacher का data रख रहे हैं like email address, phone number and teacher ID. Also हर teacher को एक three character का unique code देना है. For example, if the teacher name is Shusmita, तो FSH, एक unique three digit unique code होना चाहिए हर teacher को, ठीक है? फिर teacher ID and all that stuff. And haan, जो हम ये app बना रहे हैं ना, ये हमें मोटा-मोटी सब database oriented रखना है. Basically जो भी चीज़ें हमारी हमें front end में दिखें, वो सब database से उठके आए. And अगर हम चाहे किसी option को हम disable कर दें as an admin अगर मैं login करके किसी option को disable कर दूँ, तो बाकी users को वो वाला option ना दिखे. समझ रहे हो? तो मतलब वो जो चीज़ें जो menu generate हो, जो मेरी चीज़ें मुझे दिखनी हैं कि home and attendance and जो भी चीज़ें मतलब, sorry attendance नहीं, timetable app है. तो class वो सब जो भी है वो सब database से उठके आए कि class में हमने classes डाल दी हैं, sections डाल दिए, class sections combination बनाए हैं, ठीक है? फिर इस class और इस section का ये particular class teacher है
Priyanshu, yaar, this project has genuinely good potential. And I would suggest that we approach it differently from a typical school timetable management system.

We should not build just a Timetable Generator. We should build an AI-powered School Timetable & Academic Resource Optimization Platform.

There's a significant difference.

A normal timetable application takes teachers, subjects, classes and periods as input and generates a schedule. Our application should go further:

Generate a clash-free timetable automatically.

Optimize teacher workload and free periods.

Handle optional subjects and simultaneous lectures.

Automatically manage teacher absences and substitutions.

Notify affected teachers through WhatsApp.

Explain why a particular timetable was generated.

Use AI to help administrators make better scheduling decisions.

Adapt to different schools through database-driven configuration.

And since this is going to be deployed in an actual school, not just demonstrated in a hackathon, we'll prioritize correctness, reliability, auditability and maintainability over flashy features.

Let's break this down properly.

1. Product vision
Sudo Timetable AI
PROPOSED PROJECT NAME · SCHOOL SCHEDULING & RESOURCE OPTIMIZATION

Timetable & Substitution Management for Schools — School Timetable Software India | edumerge
One platform. Complete academic scheduling. Intelligent resource allocation.

Automated scheduling
AI integration
Smart substitution
Multi-school adaptable
The system should have three major engines:

1. Timetable Optimization Engine

Generates the best possible timetable while respecting school constraints.
2. Dynamic Substitution Engine

Finds the most suitable available teacher when someone is absent.
3. AI Academic Intelligence Engine

Predicts scheduling problems, explains decisions and assists administrators.
The first two engines should primarily use deterministic algorithms and constraint optimization. AI should enhance them, not replace their correctness.

2. Functional requirements – complete system breakdown
A. School configuration
This is one of the most important modules because we want the product to work for multiple schools.

Configuration

Examples

Working days

Monday–Friday, Monday–Saturday

Periods per day

6, 7, 8

Period duration

35, 40, 45 minutes

School timings

8:00 AM–2:00 PM

Breaks

Short break, lunch

Assembly

Fixed first slot

Academic year

2026–27

Classes

1–12

Sections

A, B, C

Optional subjects

CS, Psychology, PE

Holidays

Configurable calendar

Important: Don't hardcode Monday to Saturday or eight periods. Everything should be configurable.

Also support different period structures on different days if a school requires them.

B. Teacher management
Your proposed teacher structure is correct, but I'd extend it.

Field

Description

Teacher ID

Internal unique ID

Teacher Code

Three-character unique code

Full Name

Teacher's name

Email

Login/contact

Phone

WhatsApp-enabled number

Department

Science, Commerce, Humanities

Subjects

Multiple subjects

Assigned Classes

Classes/sections they can teach

Max Weekly Load

Maximum periods

Max Daily Load

Maximum periods

Availability

Available/unavailable slots

Employment Status

Active/inactive

One important correction regarding the three-character code:

Don't generate codes simply from initials. For example, two teachers named Shusmita Sharma and Shreya Sharma could both produce similar codes.

Instead, generate a unique code and validate it against the database.

Example:

Shusmita Sharma → FSH

Shreya Sharma → FSR

Ankit Verma → FAV

If a collision occurs, generate another available code.

Also, separate a teacher's subject qualifications from their actual teaching assignments. A teacher might be qualified to teach Mathematics but not be assigned Mathematics to every class.

C. Class and section management
The hierarchy should be:

School

Class 11

Section A

Section B

Section C

Class Teacher + Subject Assignments

Each class-section combination should have:

One designated class teacher.

A list of assigned subjects.

Required weekly periods per subject.

Student group/optional subject configurations.

Subject-teacher mappings.

Room/lab requirements.

Class teacher first lecture rule: This should be a configurable hard or soft constraint, not a hardcoded assumption.

For example, the administrator can specify that the class teacher should take the first period on every working day, or only on selected days.

D. Optional subjects and simultaneous lectures
This is a particularly important requirement, and we should model it properly.

Consider Class 11-A:

Group 1: Computer Science

Group 2: Psychology

Group 3: Physical Education

All three lectures happen in Period 4, simultaneously.

Class 11-A · Monday · Period 4

CS

Teacher A

Psychology

Teacher B

PE

Teacher C

One coordinated simultaneous session
We should introduce a concept called Elective Basket / Student Group Scheduling.

Database structure:

Elective Basket ID

Class-section ID

Student Group ID

Subject ID

Assigned Teacher ID

Required Weekly Periods

The critical distinction: these are not three ordinary lectures competing for the same class. They are three parallel sessions for different student groups.

The scheduler must therefore check:

All three groups have a session in the same slot.

Each teacher is available.

No teacher is allocated to another class simultaneously.

Rooms and labs are available.

Every student group has exactly one applicable session.

This design should also support two or more optional subjects, not just three.

E. The timetable generation engine
This is the actual heart of the product.

I'd strongly recommend using Google OR-Tools CP-SAT, rather than relying entirely on a genetic algorithm or a simple greedy scheduler.

Why?

Because your problem is a Constraint Satisfaction and Optimization Problem.

We need to distinguish two categories of constraints.

Hard constraints – must never be violated
Constraint

Rule

Teacher collision

A teacher cannot teach two classes simultaneously.

Class collision

A student group cannot attend two lectures simultaneously.

Room collision

A room cannot host two sessions simultaneously.

Teacher availability

No lecture in unavailable slots.

Weekly subject load

Required periods must be fulfilled.

Teacher qualification

Only eligible teachers can teach a subject.

Fixed periods

Assembly, breaks and locked lectures cannot move.

Electives

Parallel groups must be scheduled together.

Working days

No lectures on non-working days.

Soft constraints – optimize as much as possible
Constraint

Objective

Teacher free periods

Avoid unnecessarily fragmented schedules.

Workload distribution

Balance teacher workload.

Subject distribution

Avoid too many consecutive periods of one subject.

Class teacher preference

Prefer class teacher in first period.

Teacher preferences

Respect preferred working slots.

Student experience

Minimize long gaps and repetitive subjects.

Consecutive lectures

Avoid excessive consecutive periods.

Important: You said every slot should have some teacher free. I would interpret this as maximizing teacher availability across each period, not requiring a teacher to be free in every slot. Otherwise, we could unintentionally reduce teaching capacity.

How optimization should work
Input Data

Teachers · Subjects · Classes · Rooms · Rules

Constraint Validation

Identify impossible or conflicting requirements

CP-SAT Solver

Find feasible schedules and optimize soft constraints

Independent Timetable Validator

Recheck every hard constraint

Generated Timetable

Class-wise · Teacher-wise · Master timetable

I would also generate three alternatives, ranked by their optimization scores.

For example:

Version

Hard violations

Quality score

Timetable A

0

91/100

Timetable B

0

87/100

Timetable C

0

83/100

These scores are illustrative. The actual scoring model will be defined with the school.

If no feasible solution exists, the system should not silently generate an incorrect timetable. It should tell the administrator exactly which requirements are conflicting.

For example:

"Class 11-A requires 40 weekly subject periods, but the available working schedule only accommodates 35."

That kind of diagnostic is extremely valuable.

3. Dynamic teacher substitution system
This should be a separate engine, not just a feature inside the timetable editor.

Let's say:

Teacher A is absent on Wednesday.

Teacher A was supposed to teach Mathematics to Class 9-A in Period 3.

We need a replacement.

The substitution engine should first retrieve teachers who are actually free in that period.

Proposed priority algorithm
Priority

Candidate

Reason

1

Mathematics teacher

Same subject expertise

2

Teacher who teaches Class 9-A

Familiar with the class

3

Teacher with related subject expertise

Relevant academic knowledge

4

Any available eligible teacher

General supervision/cover

I would make this configurable because different schools may have different policies.

For each eligible teacher, calculate a suitability score:

S
=
w
1
E
+
w
2
C
+
w
3
W
+
w
4
P
S=w 
1
​
 E+w 
2
​
 C+w 
3
​
 W+w 
4
​
 P
Where:

E
E = subject expertise

C
C = familiarity with the class

W
W = workload suitability

P
P = school-specific preference

The weights 
w
1
,
w
2
,
w
3
,
w
4
w 
1
​
 ,w 
2
​
 ,w 
3
​
 ,w 
4
​
  should be administrator-configurable.

Other considerations:

Teacher must be free.

Teacher must not exceed maximum workload limits.

Avoid repeatedly assigning substitutions to the same teacher.

Consider whether the replacement can teach the actual subject.

Support manual approval before final assignment.

WhatsApp integration
Technically feasible
We can integrate the official WhatsApp Business Platform through the WhatsApp Cloud API.

Potential workflow:

Admin marks teacher absent

Substitution engine identifies eligible teachers

Admin approves substitution

WhatsApp notification sent

Example notification:

Sudo Timetable AI · WhatsApp Notification

Example
Hello FSH,

You have been assigned a substitution.

Date: 25 December 2026

Time: Period 3 (10:00–10:40 AM)

Class: 9-A

Subject: Mathematics

Original Teacher: Teacher A

Please check your updated schedule.

Automated message from your school's timetable management system.

Additional features worth implementing:

Teacher accepts or acknowledges substitution.

Admin sees delivery and acknowledgement status.

If the teacher declines, the engine finds another candidate.

Notifications are retried on delivery failures.

Maintain a substitution history.

One technical consideration: automated WhatsApp notifications may require approved message templates, opt-in and compliance with Meta's messaging policies, particularly for business-initiated messages.

4. Database architecture
This application should be database-driven from the beginning.

I would recommend PostgreSQL or MySQL. PostgreSQL would be my first choice because of its relational capabilities, constraints and JSON support.

A possible initial schema:

Module

Main tables

School

schools, school_settings, academic_years

Configuration

working_days, time_slots, break_slots, holidays

Users

users, roles, permissions

UI configuration

modules, menu_items, role_module_access

Teachers

teachers, teacher_codes, teacher_availability

Academics

classes, sections, class_sections

Subjects

subjects, subject_categories

Assignments

teacher_subjects, teaching_assignments

Class structure

class_teachers, class_subject_requirements

Electives

elective_baskets, student_groups

Infrastructure

rooms, room_types

Scheduling

timetable_versions, timetable_entries

Substitution

absences, substitution_assignments

Communication

notification_logs, message_templates

Audit

audit_logs, change_history

The most important database design decisions
1. Multi-tenancy

Every school-specific record must be associated with a school_id.

This allows multiple schools to use the same application without their data mixing.

2. Dynamic navigation

Your idea of enabling and disabling menu options from the admin panel is good.

I would introduce:

modules

menu_items

permissions

role_permissions

school_module_settings

For example, the admin disables the room-management module. Other users won't see it.

But hiding a menu item is not security. The backend must also enforce permissions on every protected API endpoint.

3. Timetable versioning

Never overwrite a published timetable directly.

Instead, keep:

Draft version

Generated version

Approved version

Published version

Archived versions

This lets the school revert to a previous timetable and track changes.

4. Database integrity

Use unique constraints and database transactions to prevent duplicate teacher codes, overlapping allocations and invalid assignments. Also perform a full conflict check before publishing.

5. GitHub research – existing projects worth studying
I searched for school timetable generators, constraint solvers, academic scheduling systems and substitution-related implementations.

I found several repositories worth examining. Some are useful as algorithm references, some as architecture references, and some as potential starting points.

These are research candidates, not independently audited production-ready systems. Check their current code, activity, dependencies and licences before adopting anything.

Most relevant repositories
Class Scheduling with AI: Using Google OR-Tools for Constraint Satisfaction Problem
1. HP-Harshit/school-timetable-solver

Highly relevant
C#/.NET + Google OR-Tools CP-SAT.

School configuration, sections, curriculum and teacher assignments.

Class-wise and teacher-wise schedules.

Explicit conflict reports.

My take: Excellent reference for how to structure a school-specific scheduling engine and validate its results.

Physical education teaching scheduling technology based on chaotic genetic algorithm | Scientific Reports
2. mizosoft/timetable-generator

Algorithm reference
Genetic Algorithm.

Simulated Annealing.

Parallelized optimization.

Class-teacher scheduling.

My take: Study its optimization strategy. Compare it with CP-SAT rather than blindly adopting either.

TimeForge | Devpost
3. OrSasson1407/TimeForge

Innovation reference
Constraint-based scheduling.

Dynamic rescheduling.

Minimal-disruption timetable repair.

Decision explanations.

My take: This is particularly interesting for our project. We should study the concept of repairing an existing timetable rather than regenerating everything after a change.

AI School Timetable Generator — Conflict-Free Scheduling | EduMark
4. aldahiiir/timetable

Python + Google OR-Tools.

Shared sessions and elective groups.

Teacher and room availability.

Consecutive multi-period sessions.

Independent validation.

My take: Very relevant to your Class 11–12 optional-subject requirement.

Horarium.ai - Efficient Timetable Creation for Elementary, Middle, and High Schools | Quick and Easy Timetable Creation - Horarium
5. smart-school-suite/sss-schedule-api

FastAPI + OR-Tools.

30+ configurable constraints.

Teacher availability and preferences.

Load balancing.

Deterministic scheduling.

My take: Useful reference for implementing the solver as a separate backend service.

School Schedule Maker App by XB Software on Dribbble
6. SeniorDev0301/timetable-generator

React frontend.

OR-Tools scheduling.

Groq-powered LLM agent.

Multi-school support.

Hard and soft constraints.

My take: Particularly useful for understanding how someone has combined an optimization engine with an LLM.

Timetable & Substitution Management for Colleges | edumerge
7. nav-in27/timetable-generator

FastAPI + React.

Genetic optimization.

Elective baskets.

Parallel lab sessions.

Intelligent teacher substitution.

My take: This is one of the closest feature matches to our requirements. Especially worth studying for elective and substitution logic.

AI School Timetable Generator | Create Conflict-Free Timetables in Minutes
8. Kaushik-Surapalli/TIMETABLE-GENERATOR

React + Vite.

Manual drag-and-drop.

Real-time conflict validation.

Faculty workload summary.

PDF/print and Excel export.

My take: Good reference for the timetable editing interface.

Скачать FET - Free Timetabling 7.5.3 бесплатно
9. karandit/fet – Free Educational Timetabling

Established open-source timetabling software.

School and university scheduling.

Extensive constraint-based scheduling concepts.

My take: Study FET as a mature reference for scheduling rules. Check its AGPL licensing implications before incorporating code.

My shortlist
If I were developing this application, I would inspect these five first:

school-timetable-solver – solver architecture.

aldahiiir/timetable – elective scheduling.

TimeForge – minimal-disruption rescheduling.

nav-in27/timetable-generator – substitution and elective logic.

SeniorDev0301/timetable-generator – LLM integration.

A warning: Simply combining these repositories would not create a differentiated product. Our differentiation should come from how we solve the complete school scheduling problem and manage real-world disruptions.

6. AI integration – where we can actually innovate
This is where I want us to think beyond adding a chatbot.

A chatbot that answers "What is my timetable?" is not an innovation. We can do considerably better.

Here are the features I would consider.

Innovation 1: AI-powered Natural Language School Administration
High practical value
Imagine an administrator typing:

"Next Monday, the Mathematics teacher of Class 10-A will be unavailable. Find a replacement. Prefer someone who has taught the class before, but don't disturb any already assigned lectures."

The AI should:

Understand the request.

Identify the affected teacher and date.

Retrieve the actual timetable from the database.

Call the substitution engine.

Retrieve ranked candidates.

Explain why each candidate was selected.

Ask for approval.

Execute the substitution.

Send WhatsApp notifications.

Another example:

"Generate the timetable for Classes 9 to 12. Keep Wednesday's first period free for staff meetings and ensure that no teacher gets more than five periods per day."

The AI translates the request into structured scheduling constraints.

The actual solver executes them.

Technology: LLM + tool calling + structured JSON + OR-Tools.

The LLM must never directly write arbitrary timetable allocations into the database.

Innovation 2: Predictive Teacher Absence & Substitution Intelligence
Strong differentiator
Build an intelligence layer around substitution.

For example, the system learns from historical operational data:

Which periods frequently experience substitutions?

Which teachers frequently have overlapping duties?

Which teachers have excessive substitution workloads?

Which classes frequently experience disrupted lessons?

It can generate recommendations such as:

"Class 9-B has experienced repeated Mathematics lecture disruptions on Thursdays. Consider redistributing the teacher's workload."

A more advanced version could forecast teacher absence probabilities using historical attendance data, if the school has a lawful, appropriate data source.

Important: This must be an aggregate planning signal, not a system that labels individual teachers as likely to be absent or makes employment decisions based on predictions.

Innovation 3: Minimum-Disruption Timetable Repair
My strongest recommendation
This is something I would make a flagship feature.

Imagine the school has already published its timetable.

Then:

A teacher resigns.

A new teacher joins.

A teacher becomes unavailable for three days.

A school changes its working days.

A classroom or laboratory becomes unavailable.

A basic timetable generator may regenerate the entire timetable.

That is bad operationally because teachers and students have already adapted to their schedules.

Our system should use Incremental Constraint Optimization.

The algorithm should:

Identify affected timetable entries.

Freeze unaffected entries.

Identify the smallest set of affected lessons.

Reassign only those lessons.

Minimize changes to existing allocations.

Validate the entire timetable.

Publish the revised version after approval.

Mathematically, we can introduce a disruption penalty:

min
⁡
(
α
⋅
SoftConstraintPenalty
+
β
⋅
ChangedSlots
)
min(α⋅SoftConstraintPenalty+β⋅ChangedSlots)
Here, ChangedSlots represents the number of previously published assignments that need to change.

We can make 
β
β configurable and assign higher penalties to changes affecting many students or teachers.

This is much more valuable than simply generating a timetable from scratch.

Innovation 4: AI Timetable Quality Auditor
Recommended
Once a timetable is generated, the system should evaluate its quality.

Imagine a dashboard:

Timetable Intelligence Report

94/100
Illustrative quality score

Excellent
Teacher conflicts

0
Class conflicts

0
Weekly subject completion

100%
Teacher workload balance

89%
Free-period distribution

86%
AI-generated observation

"Class 10-B has Mathematics scheduled in the last period on four consecutive days. Consider redistributing two lectures to earlier periods."

This would give administrators visibility into the quality of their schedule instead of just showing them a grid.

Innovation 5: Digital Twin of the School
Advanced / Hackathon-worthy
Build a simulation of the school's academic scheduling environment.

The administrator can test hypothetical scenarios without changing the actual timetable.

Examples:

What if the school introduces Saturday classes?

What if two new sections are added?

What if three teachers become unavailable?

What if the number of periods changes from eight to seven?

What if a new subject is introduced in Class 11?

The platform simulates these changes and shows their impact.

For example:

Scenario Simulation

Hypothetical scenario
What if we add two sections to Class 9?

Additional teachers required

3

Additional weekly periods

48

Current room capacity

Insufficient

Capacity expansion required
Illustrative output; actual results must come from the simulation engine.

This can be implemented with cloned scheduling scenarios, not a complex physical digital twin.

Innovation 6: AI-assisted timetable explanation
Every generated timetable should be explainable.

An administrator might ask:

"Why is Teacher FSH free on Tuesday, Period 4, instead of teaching Class 11-A?"

The system retrieves the relevant scheduling decisions and responds:

The teacher was assigned to Class 10-B in the same period in the original candidate.

The alternative teacher was unavailable.

The chosen allocation resulted in fewer total timetable changes.

This is useful because school administrators will not trust a black-box system that gives them schedules without explanations.

Innovation 7: Teacher Workload Fairness Engine
Instead of only minimizing clashes, we can optimize fairness.

Calculate:

Weekly teaching periods.

Daily teaching periods.

Consecutive teaching periods.

Substitution frequency.

Free-period distribution.

Number of early/late periods.

Then provide a fairness score and flag consistently overloaded teachers.

The system can recommend adjustments while respecting contractual workload limits and school policies.

7. Which AI features should we actually build?
Not all seven need to be implemented in the first release.

My recommendation:

Feature

Priority

Implementation

Natural-language admin assistant

High

LLM + tool calling

Timetable quality auditor

High

Rules + analytics + LLM explanations

Minimum-disruption repair

Critical

CP-SAT optimization

Substitution intelligence

High

Ranking + constraint engine

Predictive absence analytics

Later

Historical ML

Digital twin simulations

High

Scenario simulation

Workload fairness

High

Optimization + analytics

One distinction worth remembering: not everything labelled AI needs a machine-learning model. Constraint optimization, mathematical optimization and deterministic decision engines are legitimate intelligent systems and are often more dependable than an LLM for these tasks.

8. Recommended technology stack
Considering the complexity of the scheduler, I would separate the frontend, main backend and optimization engine.

Frontend

React.js
TypeScript
Tailwind CSS
Shadcn/UI
React Query
Admin dashboard, teacher portal, timetable editor and reports.
Main Backend

Node.js
Express.js
Prisma ORM
JWT
Authentication, permissions, school configuration, academic data and APIs.
Optimization Microservice

Python
FastAPI
Google OR-Tools
Timetable generation, validation, optimization and substitution.
Database & Infrastructure

PostgreSQL
Redis
Socket.IO
Docker
Persistent storage, background jobs, real-time updates and deployment.
AI & Communication

LLM API
Function Calling
WhatsApp Cloud API
PDF Generation
Why two backend technologies?
Our main application is CRUD-heavy, permission-heavy and database-oriented. Node.js is suitable for that.

But the scheduling problem has a strong mathematical optimization component. Python has an excellent ecosystem for this, especially OR-Tools.

The architecture would look like this:

React Web Application
Node.js API
PostgreSQL Database
Redis / Background Jobs
Python FastAPI Solver
OR-Tools CP-SAT
AI Assistant / LLM
WhatsApp Cloud API
PDF / Image Export
One architectural rule: the LLM should not have unrestricted database access. It should invoke authenticated, permission-checked backend functions.

9. Timetable PDF and image export
This should be a proper reporting module.

I would support four views:

Blank Revision Timetable Template 2 Templates Example 1625x1080
Class-wise timetable

Class 9-A, 9-B, 10-A etc.

Editable Colorful Teacher Schedule by mskaschaktpt | TPT
Teacher-wise timetable

Individual teacher schedules.

Nigerian Secondary School's Timetable Planner in Excel (Photos/Video Demo) - Education - Nigeria
Master timetable

All classes in one administrative view.

EDUCATION 3EMES
Department-wise timetable

Department and subject allocation.

Export options:

PDF – individual or bulk.

PNG – individual class/teacher.

Excel – master timetable and workload.

Print-friendly A4/A3 layouts.

School logo, academic year and effective date.

Version number and publication date.

Optional teacher codes in timetable cells.

Use server-side PDF generation so the exported document matches the published timetable consistently.

10. Additional features I would add
These aren't necessarily AI features, but they would make the application significantly more useful in a real school.

Feature

Why it matters

Manual drag-and-drop editing

Administrators can adjust generated schedules.

Real-time clash detection

Prevents invalid manual changes.

Teacher availability submission

Teachers can provide preferred/unavailable slots.

Timetable change notifications

Affected users receive updates.

Substitute history

Track how often each teacher covers classes.

Room and laboratory scheduling

Avoid room collisions.

Temporary timetable

Handle examinations, events and special days.

Timetable locking

Prevent accidental modifications after publication.

Bulk Excel import

Schools can migrate existing data easily.

Parent/student read-only portal

View published class timetables, if the school wants this.

Audit history

Track who changed what and when.

I would also introduce a school calendar and timetable exceptions module. A regular weekly timetable cannot handle sports days, examinations, half-days, assemblies and special events by itself.

11. Development roadmap
Since this is an actual school deployment, I would not start by implementing every AI feature simultaneously.

We need to establish a reliable foundation.

Phase 1 – School Management Foundation

Essential
Multi-school architecture.

Admin authentication and RBAC.

Dynamic modules and menus.

School configuration.

Teacher, subject, class and section management.

Teacher-subject mappings.

Phase 2 – Scheduling Engine

Critical
Weekly workload requirements.

Hard and soft constraints.

Elective baskets.

Teacher and room availability.

Automatic timetable generation.

Independent conflict validation.

Alternative schedules.

Phase 3 – Timetable Management

Class and teacher timetable views.

Manual editing.

Timetable versioning.

Approval and publication.

PDF, PNG and Excel exports.

Phase 4 – Substitution Engine

Absence management.

Candidate ranking.

Workload balancing.

Manual approval.

WhatsApp notifications.

Substitution analytics.

Phase 5 – AI Intelligence

Natural-language admin assistant.

Timetable quality auditor.

Scheduling explanations.

Digital twin scenarios.

Minimum-disruption rescheduling.

Phase 6 – Production Readiness

Security testing.

Backup and recovery.

Load testing.

Audit and monitoring.

School-specific acceptance testing.

Production deployment.

12. Five things we must get right before writing code
These are important because otherwise we may end up redesigning the database and scheduling engine halfway through development.

1. School-specific configuration

Do we want different schools to have completely independent configurations, users and data within one application? My recommendation is yes, using multi-tenancy.

2. Timetable generation granularity

Should we generate the timetable for the entire school at once, or allow generation for selected classes? My recommendation is whole-school generation, with the option to freeze existing assignments and generate selected sections.

3. Teacher availability

Should administrators manually set teacher availability, or should teachers themselves be able to submit preferred and unavailable slots?

4. Substitution policy

Should the system automatically finalize a substitute, or should it recommend the best teacher and wait for admin approval? I strongly recommend approval initially.

5. Student grouping

For optional subjects, will the school provide actual student group assignments, or will we only configure groups of subjects and assume students are distributed between them? This affects the data model considerably.

13. My final recommendation: What makes this project stand out?
I wouldn't pitch this as another AI timetable generator.

I'd pitch it as:

An Autonomous Academic Scheduling & Resource Intelligence Platform
A configurable, multi-tenant school management platform that continuously optimizes academic schedules, manages unexpected disruptions, balances teacher workloads and provides explainable, AI-assisted administrative decisions.

Three flagship innovations:

Constraint-based whole-school timetable optimization.

Minimum-disruption intelligent timetable repair.

AI-driven academic resource intelligence and scenario simulation.

The most important innovation, in my opinion, is combining the scheduling engine with the disruption-repair engine. Schools don't just need a timetable generated once. They need a system that keeps their timetable operational when real-world circumstances change.

14. Let's finalize the product requirements before development
I want to settle a few architectural decisions first. These will directly affect our database schema, solver and permissions system.

1. Application architecture


One application serving multiple schools (recommended)

One separate deployment per school
2. Timetable generation


Whole school at once, with selective generation options

Generate individual classes independently

Both modes with cross-class conflict coordination
3. Teacher availability


Admin controls availability

Teachers submit availability themselves

Both, with admin approval
4. Substitution finalization


AI recommends; admin approves

Automatically assign and notify

Automatic for predefined rules, approval for exceptions
5. Optional subject management


Explicit student groups within each class (recommended)

Only subject baskets; no individual student data

Support both configurations
6. Technology stack


React + Node.js + PostgreSQL + Python OR-Tools

React + Python/FastAPI for the entire backend

React + Node.js, with a separate Python solver
7. Additional modules

Select the features that should be included in the initial product.


Room and laboratory management

School calendar and special events

Teacher portal

Student/parent read-only portal

Teacher workload analytics

Excel/CSV bulk import
What I want to do next: Once we settle these decisions, let's create a proper technical PRD first, followed by the complete ER diagram, database schema, scheduling algorithm specification and API contracts. Only after that should we start building the application.

We should build this like a product that a school can actually depend on, not a hackathon prototype.

ओके, मेरे दिमाग में कुछ और आइडियाज आए हैं। लाइक, यू know, we can add a feature कि teachers can, you know, drop a message or query or like ऐसे कुछ करके request कर सके कि for a particular class, suppose किसी teacher को extra lectures चाहिए क्योंकि उसका syllabus lag कर रहा है. So they can put sort of query या जो भी, and उस class के लिए अगर कोई available free lecture है या फिर अगर कोई, you know, substitution लगवाना है उस class में. So the preference is given to that teacher जिसने request करी है for those substitute lectures. So yeah. And एक और feature मेरे दिमाग में आया था, भूल गया। हाँ, याद आया, याद आया। Like कुछ lectures हमारे होते हैं, like lab का lecture है. So it's supposed to be two lectures together या games का lecture है। तो वो दो lectures साथ में होते हैं। कि like अगर first period है तो second period भी games ही होगा। Second period है तो third period भी games ही होगा। तो ये चीज भी optimize करनी पड़ेगी। And ये सारे जितने भी उसके core brackets and all those वो है ना conditionings जिसको हम बोल रहे हैं। तो वो conditioning, सारी conditionings को हमें ध्यान में रखना पड़ेगा, right? And अब हमें app वही progressive web app बनाना है। ठीक है, easy to maintain हो, database हमें MySQL यूज़ करना है. And yeah, that's it। बाकी देखो. And हाँ, इस तरीके से भी allocate करने की like हम, you know किस subject के कितने lectures होने चाहिए हफ्ते में। So ये सारी चीज़ optimized होंगी। उस हिसाब से फिर timetable generate होगा, total कितनी classes हैं, कौन से teacher को क्या-क्या classes मिली, ये सब input लेके timetable generate कर देना है, right? और हाँ, इसमें हमें manual intervention allow करनी है कि like even after the automated timetable is generated, कोई teacher उसको manually, कोई teacher नहीं, मतलब जो भी admin हो, वो उसको manually edit कर सके। Condition कि अगर वो किसी slot को change कर रहा है तो उस slot में सिर्फ वही lectures आ सकेंगे जो कि like जो कि like free हैं उस time पे teachers, right? So ऐसा न हो कि manual edit में भी कोई clash आ जाए manually edit करने की वजह से। ऐसा नहीं होना चाहिए. It should be automated in that case either also. बस, ठीक है, thank you. बाकी तुम अपनी तरफ से अगर कुछ add on, कोई new idea, कोई नया feature करना चाहोगे तो बताओ
Yaar, ab project ka scope kaafi clearly shape le raha hai. Aur jo naye ideas tumne diye hain, unse ek important cheez samajh aa rahi hai:

Humein sirf timetable generate karne wala application nahi banana. Humein ek aisa scheduling system banana hai jo timetable generate hone ke baad bhi continuously academic requirements ke according operate aur adapt kar sake.

Tumhare naye requirements mein teen major additions hain:

Teacher-initiated extra lecture requests.

Double-period / consecutive lecture scheduling.

Automated validation even during manual timetable editing.

Main inhe existing architecture ka core part banaunga, optional add-ons nahi.

1. Teacher-initiated extra lecture requests
New core module
This is actually a very useful feature for real-world school operations.

Imagine:

Class 10-A has Mathematics for five periods per week.

The Mathematics teacher has completed only 60% of the planned syllabus.

The teacher wants two additional lectures this week.

There are some free periods in Class 10-A's timetable.

Instead of contacting the timetable administrator manually, the teacher can raise a request through their portal.

Proposed workflow
Teacher Portal

Request
Teacher selects:

Class: 10-A

Subject: Mathematics

Additional lectures: 2

Preferred dates/slots

Reason: Syllabus backlog

Scheduling Engine

Checks available class periods.

Checks teacher availability.

Checks room availability.

Checks other academic constraints.

Ranks feasible slots.

Admin Approval

Reviews recommended slots.

Approves, modifies or rejects.

Updated Timetable

Additional lecture allocated.

Teacher and class timetable updated.

Notifications sent.

A very important scheduling rule
Suppose Teacher A requests an additional Mathematics lecture for Class 10-A.

The system should prioritize Teacher A over other eligible teachers, because the request originated from Teacher A.

But this priority should apply only after checking hard constraints.

For example:

Candidate

Availability

Priority

Requesting Mathematics teacher

Free

Highest

Another Mathematics teacher

Free

Secondary

Another eligible subject teacher

Free

Lower

Any unavailable teacher

Busy

Ineligible

The system must never allocate an unavailable teacher just because they requested the lecture.

Additional intelligence
I would introduce a Syllabus Progress Tracker.

Teachers can optionally update:

Total chapters.

Completed chapters.

Chapters currently being taught.

Pending chapters.

Expected completion date.

The system can calculate syllabus progress and compare it with the academic calendar.

For example:

Class 10-A · Mathematics

Syllabus completion

60%

12
Chapters total

7
Chapters completed

5
Pending chapters

2
Extra lectures requested

Illustrative: syllabus progress needs attention
This creates a useful connection between timetable management and actual academic progress.

One distinction: extra lectures and teacher-absence substitutions should be separate request types in the database. Both can use the same scheduling engine, but their business rules are different.

2. Double-period and consecutive lecture scheduling
Hard scheduling capability
This is absolutely necessary.

Let's take your example of a laboratory session.

Suppose Physics practical requires two consecutive periods.

The system must not allocate:

Monday Period 2: Physics Lab

Monday Period 4: Physics Lab

Instead, it must allocate:

Monday Period 2: Physics Lab

Monday Period 3: Physics Lab

These two periods form a single scheduling block.

Class 11-A · Monday

P1

English

P2

Physics Lab

P3

Physics Lab

P4

Chemistry

P2 + P3 are one continuous session

We should support configurable session duration
Session type

Consecutive periods

Normal lecture

1

Laboratory

2

Games / Physical Education

2

Extended practical

3

Special activity

Configurable

The number of periods should be configurable per subject, class or session type.

More importantly, consecutive periods must be treated as a single scheduling unit.
For a double-period Physics Lab:

Both periods must be available for the class.

The teacher must be available for both.

The laboratory must be available for both.

Neither period can be occupied by another session for that student group.

The two periods must be consecutive on the same working day.

Both periods must follow the school's break and period structure rules.

We should also support constraints such as:

A double period cannot cross lunch break.

A practical cannot start in the last period if there is no consecutive period after it.

Certain subjects must have at least one double period per week.

Certain subjects must not have more than two consecutive periods.

My suggestion: Introduce a session_duration or periods_per_session field in the subject/class requirement configuration, rather than treating every subject as a one-period lecture.

This will make the system adaptable to different schools.

3. Weekly subject-period allocation
This is another important part, and we should build it before timetable generation.

The administrator should not manually decide every slot.

Instead, the administrator should provide the academic requirements, and the engine should calculate how many sessions need to be allocated.

For example:

Class 9-A · Weekly academic requirements

Subject

Periods/week

Session structure

English

5

5 × single

Mathematics

6

6 × single

Science

5

1 double + 3 single

Social Science

5

5 × single

Hindi

4

4 × single

Computer

2

1 double

Games

2

1 double

Art

1

1 × single

Total

30

These requirements become the input for the optimization engine.

The system should automatically validate the weekly requirements.
For example:

School has 6 working days.

School has 7 periods daily.

There are 42 possible weekly periods.

Breaks and assembly occupy 6 slots.

Available academic capacity is 36 periods.

If the administrator allocates 40 periods, the system should flag the configuration before attempting timetable generation.

Also, if a subject requires six weekly periods, the system must allocate exactly six, unless the administrator explicitly permits a different range.

I would support three requirement types:

Type

Meaning

Exact

Exactly 5 periods per week

Minimum

At least 4 periods per week

Target

Ideally 5, but 4 or 6 may be acceptable

This distinction will be useful when the solver has to optimize an otherwise difficult timetable.

4. Manual timetable editing – with automatic conflict prevention
Non-negotiable requirement
This is where many timetable applications make mistakes.

The administrator generates the timetable and then manually changes a lecture. If the editor simply allows dragging and dropping, it can create conflicts.

We will not allow that.

Manual editing must use the same constraint-validation engine as automatic generation.

Example
Suppose:

Teacher FSH teaches Mathematics in Class 10-A, Period 3.

Teacher FSH is also assigned to Class 9-B, Period 3.

The administrator tries to move a Science lecture into that same slot for Class 9-B, using FSH.

Scheduling conflict detected

Change rejected
Teacher FSH is already allocated to Class 10-A during Period 3.

Suggested alternatives

Monday, Period 4

Tuesday, Period 2

Wednesday, Period 5

Alternatives must be calculated using actual current availability, not predefined suggestions.

How the manual editor should work
When an admin clicks on a timetable cell:

The frontend requests eligible subjects, teachers and rooms for that slot.

The backend checks all applicable constraints.

Only valid combinations are offered.

Admin selects an assignment.

The backend validates it again.

The change is saved in a database transaction.

The updated timetable is reflected across all relevant views.

The second validation is essential because another administrator might have changed the timetable after the first availability check.

A feature I strongly recommend: Intelligent Slot Suggestions
Instead of just displaying a dropdown of available teachers, show the best possible alternatives ranked by:

Subject eligibility.

Teacher availability.

Teacher workload.

Class requirements.

Room availability.

Minimum timetable disruption.

And if an admin moves one lecture that belongs to a double-period block, the system should move the entire block, not just one period.

For complex edits, it can offer a preview:

"This change will move three existing lectures. Do you want to proceed?"

The administrator can then approve or cancel.

5. Updated master constraint architecture
Now, let's consolidate all the rules we've discussed.

I want us to maintain a central Constraint Registry.

This is important because constraints will keep increasing as we discover school-specific requirements.

Instead of scattering conditions across different parts of the code, each constraint should have:

Unique constraint ID.

Constraint name.

Description.

Hard or soft classification.

Applicable entity (school, teacher, class, subject, room).

Configuration value.

Priority/weight.

Enabled/disabled status.

Validation implementation.

For example:

Constraint

Type

Configurable

Teacher cannot have overlapping lectures

Hard

Yes

Class cannot have overlapping lectures

Hard

Yes

Room cannot have overlapping sessions

Hard

Yes

Weekly subject-period requirement

Hard/soft

Yes

Teacher availability

Hard

Yes

Double-period continuity

Hard

Yes

Class teacher first period

Hard/soft

Yes

Teacher maximum daily load

Hard

Yes

Teacher free-period optimization

Soft

Yes

Subject distribution across days

Soft

Yes

Avoid consecutive same-subject lectures

Soft

Yes

Maximum consecutive lectures

Hard/soft

Yes

Elective parallel sessions

Hard

Yes

Teacher-submitted extra requests

Priority objective

Yes

Minimum timetable disruption

Soft

Yes

Room/lab compatibility

Hard

Yes

Games/lab session duration

Hard

Yes

A subtle but important point: not every constraint should necessarily be enabled for every school. For example, one school may insist that the class teacher takes the first period, while another may not.

The administrator should be able to configure the rules without changing source code.

Updated scheduling architecture
School Configuration
Academic Requirements
Teacher Data & Availability
Scheduling Input Builder
Classes, Sections & Electives
Rooms & Facilities
Constraint Registry
Scheduling Engine
Hard Constraint Validation
CP-SAT Optimization
Soft Constraint Optimization
Independent Validation
Published Timetable
Teacher Extra LectureRequest
Request Scheduler
Manual Admin Edit
Live Slot Validation
Updated Timetable
One architectural refinement: teacher requests and manual edits should invoke specialized scheduling operations that reuse the same constraint definitions and validator. We shouldn't regenerate the entire school timetable every time someone requests an extra lecture.

6. Additional features I'd personally add
Now I want to suggest a few features that can make this genuinely useful for a school, beyond the requirements you've already mentioned.

A. Timetable Change Impact Analyzer
Strong recommendation
Before approving any change, show its impact.

For example, an administrator wants to change Class 10-A's Mathematics lecture from Monday P3 to Tuesday P4.

The system should tell them:

Which teacher's schedule changes?

Which class is affected?

Does the change affect a double-period session?

Does it affect an elective group?

Does it violate weekly subject requirements?

Will another lecture need to be moved?

Essentially, a change-impact preview before committing any modifications.

B. Teacher Workload Fairness Dashboard
Instead of simply showing how many lectures each teacher has, calculate:

Total weekly teaching periods.

Free periods.

Consecutive teaching periods.

Daily workload.

Extra lectures.

Substitution duties.

Workload imbalance compared with other teachers.

This can help administrators avoid repeatedly overloading the same teachers.

C. Timetable Freeze and Examination Mode
Sometimes schools have examinations, practical examinations, special assemblies or events.

We should support:

Normal timetable.

Examination timetable.

Half-day timetable.

Special-event timetable.

Temporary timetable.

An administrator should be able to switch between these modes without destroying the regular timetable.

D. Teacher Timetable Swap Requests
Teachers may occasionally want to exchange lectures with another teacher.

Instead of informal coordination, they can submit a swap request.

The system checks:

Both teachers' availability.

Subject eligibility.

Class requirements.

Room availability.

All other constraints.

Then an administrator approves the swap.

E. Automated Free-Period Utilization
We can distinguish between:

Teacher free period.

Class free period.

Unallocated room.

Reserved period.

This would help administrators identify underutilized academic resources and allocate additional sessions where appropriate.

However, we should not eliminate every free period. Some free periods are intentional and should be protected.

F. Notification and Communication Centre
A centralized notification module:

Timetable generated.

Timetable changed.

Extra lecture approved.

Substitution assigned.

Substitution cancelled.

Swap request approved.

Teacher availability changed.

Support WhatsApp and in-app notifications, with email as another possible channel.

7. Updated technology architecture
Your latest decisions are:

Application

PWA
Database
MySQL

Architecture
Multi-tenant

Scheduling
Python + OR-Tools

Main backend
Node.js

Frontend
React + TypeScript

I would retain the recommended stack with these adjustments.

Layer

Technology

Frontend

React + TypeScript

UI

Tailwind + Shadcn

PWA

Vite PWA Plugin + Workbox

Backend

Node.js + Express

Database

MySQL 8

ORM

Prisma

Optimization

Python + FastAPI + OR-Tools

Queue

Redis + BullMQ

Real-time updates

Socket.IO

AI

LLM API + tool calling

Messaging

WhatsApp Cloud API

PDF

Server-side PDF generation

Deployment

Docker + Nginx

PWA considerations
A PWA will allow teachers and administrators to install the application on their phones and desktops.

I'd implement:

Installable application.

Responsive mobile interface.

Cached timetable viewing.

Offline access to the last synchronized timetable.

Push notifications where supported.

Automatic synchronization when connectivity returns.

One important restriction: timetable editing, substitutions and approvals should require a live server connection. We should not allow offline edits to silently overwrite newer timetable changes.

Updated database modules
I would add these tables to the previously discussed schema:

Table

Purpose

subject_period_requirements

Weekly period requirements per class

session_types

Single, double, practical, games etc.

session_requirements

Required consecutive period count

teacher_extra_lecture_requests

Teacher-submitted requests

lecture_request_preferences

Preferred dates and slots

syllabus_progress

Subject/chapter progress

syllabus_chapters

Academic syllabus structure

timetable_constraints

School-specific scheduling rules

constraint_weights

Soft constraint weights

timetable_edit_history

Manual changes

timetable_change_impacts

Impact preview records

teacher_swap_requests

Teacher-initiated swaps

schedule_scenarios

What-if simulations

schedule_scenario_entries

Scenario-specific allocations

notification_logs

Message delivery history

I'd also keep the scheduling engine's internal identifiers independent of display names and teacher codes.

8. Revised product modules
Here's how I would now divide the entire application.

Administration

School configuration

Academic year management

Working days and periods

Dynamic module permissions

User and role management

Academic Management

Teachers

Subjects

Classes and sections

Class teachers

Student groups

Elective baskets

Weekly subject requirements

Syllabus progress

Scheduling & Optimization

Automatic timetable generation

Hard/soft constraints

Double-period scheduling

Teacher workload balancing

Room and lab allocation

Manual timetable editing

Live conflict validation

Timetable versioning

Teacher Operations

Personal timetable

Extra lecture requests

Availability submissions

Timetable swap requests

Substitution assignments

Syllabus progress updates

Substitution Management

Teacher absence management

Candidate recommendations

Substitution approvals

WhatsApp notifications

Substitution analytics

AI Intelligence

Natural-language assistant

Timetable quality auditing

Minimum-disruption repair

Scenario simulations

Workload intelligence

Syllabus backlog insights

Reports & Communication

Class-wise PDF/PNG

Teacher-wise PDF/PNG

Master timetable

Excel exports

In-app notifications

WhatsApp notifications

Audit logs

9. Development priority – my recommendation
I'd now organize development into these milestones:

Milestone

Deliverable

M1

PWA foundation, authentication, MySQL, RBAC

M2

School configuration and academic master data

M3

Constraint registry and requirement validation

M4

Complete timetable optimization engine

M5

Manual editor with live validation

M6

Teacher portal and extra lecture requests

M7

Substitution and WhatsApp integration

M8

PDF, image, Excel exports

M9

AI assistant and scheduling intelligence

M10

Production testing and deployment

M3–M5 deserve the most engineering attention. If the underlying scheduler is unreliable, no amount of AI integration will save the product.

10. One last architectural decision: How should timetable generation work?
There are two important possibilities.

Approach A – Generate everything from scratch

The admin enters all school data, clicks Generate, and the system generates the complete timetable.

Best for initial generation
Approach B – Incremental scheduling

The school already has a timetable. The admin changes a requirement, adds a teacher, or receives an extra lecture request. The system modifies only the affected parts while preserving everything else.

Best for daily operations
My recommendation is to support both through one optimization engine.

The engine should have different operating modes:

INITIAL_GENERATION

REGENERATION

INCREMENTAL_REPAIR

EXTRA_LECTURE_ALLOCATION

SUBSTITUTION_ALLOCATION

MANUAL_EDIT_VALIDATION

SCENARIO_SIMULATION

All these modes reuse the same constraint definitions, availability checks and independent validation logic.

This will prevent us from building six separate scheduling systems.

My final addition: Build a Scheduling Intelligence Layer
One thing I don't want us to miss is that all these features should work together.

For example:

A teacher reports syllabus backlog → the system checks the weekly subject requirements → identifies free class slots → checks teacher and room availability → ranks possible allocations → admin approves → timetable updates → notifications go out → syllabus progress gets updated after the lecture.

That is a complete academic workflow, rather than a collection of disconnected features.

I consider the product requirements sufficiently mature to start formal technical design.

The next artifact should be a detailed PRD containing:

Complete functional and non-functional requirements.

User roles and permission matrix.

Database ER diagram and MySQL schema.

Full constraint catalogue with hard/soft classifications.

CP-SAT optimization model.

API contracts.

PWA architecture.

AI integration and tool permissions.

WhatsApp notification workflow.

Testing and production acceptance criteria.

One thing I would insist on: we should prepare a test dataset representing a real school's teachers, classes, subjects, electives, labs and weekly requirements. Before connecting the application to the actual school, the scheduler should pass that dataset with zero hard-constraint violations.

That's the foundation I'd build on.

This might also interest you.



Great, and इन सब चीज़ों के अलावा टाइम भी configurable होना चाहिए. For example, एक school है जिसमें 8 to 8:25 हमारा period zero या उसको बोल लो assembly period होता है, ठीक है? Then 8:25 to 9:05 period one, 9:05 to 9:45 period two, 9:45 to 10:25 period three, 10:25 to 11:05 period four, 11:05 to 11:45 period five. Then 11:45 to 12:05, 20 मिनट का lunch break है. Then 12:05 to you know 12:45, 12:45 to 1:35 या 25 जो भी. And then 2 PM. So इस तरीके से 40 मिनट के lecture, 20 मिनट का lunch break है, 25 मिनट की assembly है. So ये जो time period है न, ये भी configurable होना चाहिए, right?
Absolutely. And this should be a core school configuration module, not just a setting for period duration.

In fact, we should design a configurable School Bell Schedule / Time Structure Engine.

The important thing is that we shouldn't assume every period has the same duration or that every school follows the same daily structure.

1. Configurable daily time structure
The administrator should be able to create the entire school-day timeline.

For example:

Example School · Daily Schedule

Configurable
Period 0 · Assembly

08:00 – 08:25

25 min

Period 1

08:25 – 09:05

40 min

Period 2

09:05 – 09:45

40 min

Period 3

09:45 – 10:25

40 min

Period 4

10:25 – 11:05

40 min

Period 5

11:05 – 11:45

40 min

Lunch Break

11:45 – 12:05

20 min

Period 6

12:05 – 12:45

40 min

Period 7

12:45 – 13:25

40 min

Period 8

13:25 – 14:05

40 min

School timing
08:00 AM – 02:05 PM

Illustrative schedule based on the timings discussed. The final school timings will be administrator-configured.

Notice that assembly and lunch are not ordinary teaching periods.

We should classify every time block.

2. Time-block classification
I recommend supporting these block types:

Type

Example

Scheduling behaviour

Assembly

Period 0

Fixed or configurable

Teaching period

P1–P8

Normal subject allocation

Lunch break

11:45–12:05

No regular lectures

Short break

10-minute break

No regular lectures

Activity

Games / Sports

May require teacher and ground

Reserved

Staff meeting

Restricted allocation

Free period

Unallocated slot

Available for eligible sessions

Custom

School-defined

Configurable rules

An important distinction: Games is generally a teaching/activity session, whereas lunch is a non-teaching interval. They shouldn't be treated identically.

3. Admin interface – Daily Bell Schedule Builder
I envision a screen where an admin can add, edit, remove and reorder time blocks.

Daily Schedule Configuration

Illustrative interactive configuration

Assembly

Assembly
08:00 – 08:25


Period 1

Teaching
08:25 – 09:05


Period 2

Teaching
09:05 – 09:45


Lunch Break

Break
11:45 – 12:05


Add a time block

Block name
Period 3
Start time
09:45
End time
10:25
Block type
Teaching
This is a UI prototype; production validation will also check school-day boundaries, gaps and overlapping blocks.

In the actual application, the administrator should also be able to:

Set a different schedule for different working days.

Configure different schedules for different shifts.

Create separate schedules for different classes if necessary.

Copy Monday's schedule to Tuesday–Friday.

Define special-day schedules.

Save multiple bell schedule templates.

4. Important database changes
We should introduce a dedicated time structure.

Table

Important fields

bell_schedules

id, school_id, name, academic_year_id, status

bell_schedule_days

id, bell_schedule_id, weekday

time_blocks

id, day_id, name, start_time, end_time, block_type, sequence

time_block_rules

id, time_block_id, is_teaching, is_fixed, is_schedulable

bell_schedule_assignments

id, class_section_id, bell_schedule_id

All time values should use MySQL TIME fields, with appropriate validation.

Also, don't identify a period only by its name or number. Use a unique time_block_id. Period 1 on Monday and Period 1 on Saturday might have different timings.

5. Critical scheduling implications
There are a few things we must account for in the optimization engine.

A. Variable lecture duration

If one lecture is 40 minutes and another is 45 minutes, the solver must respect actual start/end times.

B. Consecutive periods

A double-period session must use two adjacent teaching blocks, with no break between them.

C. Different daily schedules

Monday might have eight teaching periods, while Saturday might have six.

D. Teacher availability

Availability must be checked against actual time intervals, not merely period numbers.

E. Manual editing

A teacher who is busy from 10:00–10:40 cannot be allocated to another overlapping session, even if the second session belongs to a different bell schedule.

This last case becomes particularly important when a school has multiple shifts.

6. One more feature: Multiple shifts
I'd add support for:

Morning shift.

Afternoon shift.

Evening shift.

Each shift can have its own bell schedule, teacher availability and class allocations.

A teacher shared between two shifts must not get overlapping assignments.

Added to the product specification
The new core module will be called Bell Schedule & Time Configuration.

Our system will now treat time blocks as configurable database entities, rather than assuming fixed 40-minute periods.

One important design question for the final PRD: Should different classes within the same school be allowed to follow different bell schedules, or should the schedule be common to the entire school/shift?

I'd support both, because that gives us much better adaptability across schools.

This might also interest you.



इसके बाद AI feature, you know इस तरीके से भी एक हमें टाइम टेबल को ऑप्टिमाइज करना हो कि you know hectic ना हो जाए स्टूडेंट्स के लिए बहुत ज़्यादा चीज़ें। कि लाइक लगातार वो एक लेक्चर, मंडे को सपोज हमें four physics के lecture देने हैं। तो हमने ऐसे कर दिया, मंडे को ही चार लेक्चर में फिजिक्स दे दिए। या दो लेक्चर फिजिक्स के, दो लेक्चर केमिस्ट्री के। लाइक इतना उसको ऑप्टिमाइज़ करना कि डेली एक से मैक्सिमम दो लेक्चर, जस्ट इन केस बहुत नेसेसरी हो तब दो लेक्चर एक दिन में हो। इससे ज़्यादा ना हो। बाकी हाँ, शिफ्ट्स वगैरह जो भी है, मतलब प्रॉपर उसको लाइक सारे फीचर्स जो हम दे सकते हैं वो दो. And give me the final functional and non-functional features list
बिल्कुल। यह एक बहुत important feature होगा, क्योंकि हमारा objective सिर्फ ऐसा timetable बनाना नहीं है जिसमें teachers, classrooms और periods clash न करें। हमें ऐसा timetable बनाना है जो students के लिए academically balanced, mentally manageable और practically effective भी हो।

इसलिए हम एक dedicated AI-Powered Student Workload & Learning Balance Optimizer add करेंगे।

उदाहरण के लिए, अगर किसी Class 10-A को पूरे सप्ताह में Physics के 4 lectures चाहिए, तो सिस्टम ideally उन्हें अलग-अलग दिनों में distribute करेगा। Monday को चारों Physics lectures डाल देना technically valid हो सकता है, लेकिन educationally अच्छा timetable नहीं है।

हमारा default approach होगा:

किसी subject का ideally एक lecture per day।

किसी एक दिन उसी subject के अधिकतम दो lectures।

दो lectures तभी जब weekly requirement या timetable constraints के कारण जरूरी हो।

एक ही subject के lectures को लगातार unnecessarily schedule नहीं करना।

पूरे सप्ताह में subjects का balanced distribution।

कठिन और comparatively lighter subjects को दिनभर में intelligently distribute करना।

Student groups/electives के लिए भी workload balance maintain करना।

यहाँ एक distinction जरूरी है: maximum two lectures per day को default school policy में hard constraint बनाया जा सकता है, जबकि one lecture per day, subject spacing और difficult-subject distribution को soft optimization constraints रखा जाएगा। इससे अगर किसी school की genuine requirement अलग हो, तो admin policy बदल सकेगा।

अब नीचे पूरे product की consolidated final feature list है। इसमें अब तक discuss किए गए सभी features और नए workload optimization को शामिल किया गया है।

Final Product Feature Specification
Consolidated feature scope Multi-school SaaS PWA

1. Core platform and multi-school management
Multi-school / multi-tenant architecture.

Multiple schools independently use the same platform.

School-specific database records and strict tenant-level data isolation.

Each school can configure its own:

Academic structure.

Working days.

Shifts.

Bell schedules.

Periods and breaks.

Subjects and classes.

Teachers and rooms.

Scheduling constraints.

Multiple academic years and academic sessions.

School branding: name, logo, address and contact information.

School-specific modules and feature activation/deactivation.

Configurable school policies without changing application code.

Central super-admin dashboard for platform management.

School-level admin dashboard.

2. User management, roles and permissions
Role-based access control (RBAC).

Default roles:

Super Admin.

School Admin.

Principal.

Timetable Coordinator.

Department Head.

Teacher.

Student.

Parent.

Custom roles and permissions.

Granular permission management:

View.

Create.

Edit.

Delete.

Approve.

Publish.

Export.

Module-level permissions.

User invitation and account activation.

Password reset and secure authentication.

Login history and session management.

Audit trail of important user actions.

Server-side authorization for every protected operation.

3. School configuration and academic structure
Academic year management.

Classes and sections management.

Class-section combinations.

Department management.

Subject management.

Subject categories:

Core.

Elective.

Optional.

Practical.

Laboratory.

Physical Education.

Activity-based.

Class teacher assignment.

Subject-to-class mapping.

Teacher-to-subject mapping.

Teacher-to-class teaching assignments.

Class-wise subject requirements.

Weekly lecture requirements for each subject.

Exact, minimum and target lecture requirements.

Student groups within a class.

Elective subject baskets.

Optional subject combinations and parallel lectures.

Explicit student-group allocation when required.

Class strength and group-size information.

Configurable curriculum structure.

4. Bell schedule and time configuration
This module will control the actual school day, rather than assuming every school follows the same period structure.

Custom working days: Monday–Friday, Monday–Saturday etc.

Different bell schedules for different shifts.

Different bell schedules for different classes or sections.

Different schedules for different weekdays, if required.

Configurable assembly periods.

Configurable teaching periods.

Configurable lunch and short breaks.

Configurable activity periods.

Custom time blocks.

Different durations for different periods.

Add, edit, delete and reorder time blocks.

Copy schedules across weekdays.

Special-day bell schedules.

Half-day schedules.

School-local timezone configuration.

Actual start/end-time-based scheduling.

Validation to prevent overlapping time blocks.

Support for consecutive double and triple periods.

Example configuration:

Time

Block

08:00–08:25

Assembly

08:25–09:05

Period 1

09:05–09:45

Period 2

09:45–10:25

Period 3

10:25–11:05

Period 4

11:05–11:45

Period 5

11:45–12:05

Lunch

12:05–12:45

Period 6

12:45–13:25

Period 7

13:25–14:05

Period 8

These are configurable sample timings, not fixed application defaults.

5. Teacher management and availability
Teacher profiles.

Unique teacher ID.

Automatically generated unique three-character teacher code, with collision detection.

Name, email, phone and WhatsApp number.

Department and designation.

Subjects a teacher is qualified to teach.

Actual teaching assignments.

Assigned classes and sections.

Maximum daily teaching workload.

Maximum weekly teaching workload.

Preferred teaching periods.

Unavailable periods.

Day-wise availability.

Shift-wise availability.

Teacher leave and absence management.

Teacher-submitted availability requests.

Admin approval of availability changes.

Teacher workload dashboard.

Weekly and monthly workload analytics.

Teacher free-period analysis.

Workload fairness across teachers.

6. AI timetable generation and optimization engine
Core product module
Automatic whole-school timetable generation.

Selective timetable generation:

School-wide.

Department-wise.

Class-wise.

Section-wise.

Teacher-wise.

Specific shift.

Generate multiple timetable alternatives.

Rank generated alternatives based on optimization scores.

Automatic teacher allocation.

Automatic subject allocation.

Automatic classroom and laboratory allocation.

Weekly subject-period distribution.

Double/triple lecture allocation.

Parallel elective scheduling.

Teacher workload balancing.

Student workload balancing.

Class-wise timetable balancing.

Free-period optimization.

Avoid unnecessary gaps in teacher schedules.

Avoid unnecessary gaps in student schedules.

Class teacher first-period preference, configurable by school.

Subject repetition avoidance.

Difficult-subject distribution across the week.

Preferred-period allocation.

Avoid undesirable consecutive difficult subjects.

Avoid unnecessary subject clustering on a single day.

Optimization according to school-specific priorities.

Explainable optimization score.

Conflict and infeasibility diagnostics.

Automatic suggestions when a timetable cannot be generated.

Save, compare and regenerate alternative timetables.

6.1 Student workload and learning balance optimizer
This is the additional feature you just described.

Example: Weekly Physics requirement = 4 lectures

UNBALANCED DISTRIBUTION

Mon

4
Tue

0
Wed

0
Thu

0
Fri

0
OPTIMIZED DISTRIBUTION

Mon

1
Tue

1
Wed

1
Thu

1
Fri

0
Illustrative Physics lecture distribution, not an actual generated timetable.
The optimizer will include:

Per-subject daily lecture limit.

Default maximum of two lectures per subject per day.

Prefer one lecture per subject per day.

Spread weekly lectures across available working days.

Avoid four or five lectures of the same subject on one day.

Avoid unnecessary consecutive lectures of the same subject.

Distribute difficult subjects throughout the week.

Balance theoretical and practical subjects.

Avoid excessive difficult-subject concentration in the same day.

Consider the number of total lectures a student has each day.

Consider the duration of lectures, not just lecture count.

Account for lunch, breaks and activity periods.

Balance elective groups independently.

Respect minimum and maximum subject frequency policies.

Provide a daily workload score for every class.

Provide a weekly workload distribution score.

Explain why a particular day has a heavier schedule.

Suggest alternative distributions when the preferred distribution is infeasible.

Important: The system should optimize for a balanced learning experience, not simply equal numbers. For example, a day with Physics, Mathematics and Chemistry may be more demanding than a day with English, Art and Physical Education. The school should be able to configure subject difficulty categories and weights. These weights are optimization inputs, not objective measurements of student intelligence or ability.

7. Constraint management system
All scheduling rules should be stored in a configurable Constraint Registry.

Constraint

Default classification

Teacher clash

Hard

Class clash

Hard

Student-group clash

Hard

Room clash

Hard

Teacher qualification

Hard

Teacher availability

Hard

Room/lab compatibility

Hard

No lecture during lunch

Hard

Double-period continuity

Hard

Weekly exact subject count

Hard, if exact

Maximum two lectures of same subject/day

Configurable hard

Prefer one subject lecture/day

Soft

Spread subjects throughout week

Soft

Difficult-subject balance

Soft

Teacher workload fairness

Soft

Student workload balance

Soft

Class teacher first lecture

Configurable

Minimize timetable disruption

Soft

Features:

Enable/disable constraints.

Set hard or soft priority where policy permits.

Configure constraint weights.

Set school-specific rules.

Configure class-specific or subject-specific exceptions.

Maintain constraint history.

Validate constraints before publishing.

Explain constraint violations.

Prevent publishing if any hard constraint is violated.

8. Manual timetable editor
Drag-and-drop timetable editing.

Class-wise visual timetable editor.

Teacher-wise timetable editor.

Subject-wise timetable editor.

Room-wise timetable editor.

Real-time availability checking.

Only show eligible teachers and compatible rooms.

Clash detection before saving.

Double-period and triple-period block handling.

Preview effects of a change.

Show affected teachers, classes, groups and rooms.

Suggest feasible alternatives.

Approve or cancel proposed changes.

Backend revalidation before committing.

Undo/redo where appropriate.

Manual changes use the same constraint engine as automatic generation.

9. Minimum-disruption timetable repair
This is another major differentiator.

Repair timetable after a teacher resigns.

Repair after a teacher becomes unavailable.

Repair after a new teacher joins.

Repair after a room or laboratory becomes unavailable.

Repair after changes in working days.

Repair after academic requirements change.

Freeze unaffected timetable entries.

Identify the smallest set of affected lectures.

Find the minimum number of changes needed.

Compare the old and new timetable.

Show impact before applying changes.

Admin approval before publishing the repaired version.

Maintain complete change history.

10. Substitution management
Teacher absence reporting.

Admin-initiated absence entry.

Teacher-submitted leave/absence requests.

Automatic identification of affected lectures.

Find available substitute teachers.

Prioritize candidates based on:

Subject qualification.

Familiarity with the class.

Existing teaching assignment.

Workload.

Availability.

School preferences.

Respect maximum workload limits.

Avoid creating additional timetable clashes.

Rank substitute candidates.

Admin approval of substitutions.

Notify affected teachers.

Notify relevant staff about substitution changes.

Substitution history and analytics.

Fallback candidate selection if the first candidate declines.

11. Extra lecture request system
A separate workflow from substitution.

Teachers can request additional lectures.

Select class and section.

Select subject.

Enter number of additional lectures.

Select preferred dates and time slots.

Provide reason, such as syllabus backlog.

Engine checks teacher availability.

Engine checks class and student-group availability.

Engine checks room availability.

Engine respects workload limits.

Requesting teacher receives preference when eligible.

Rank available slots.

Admin approval.

Update timetable after approval.

Notify affected teachers.

Track request status and history.

12. Syllabus progress and academic tracking
Subject-wise syllabus management.

Chapter-wise syllabus tracking.

Total chapters.

Completed chapters.

Pending chapters.

Expected completion dates.

Teacher-updated progress.

Admin monitoring.

Compare syllabus progress against academic calendar.

Identify subjects falling behind schedule.

Suggest extra lectures.

AI-generated syllabus completion insights.

Historical progress reports.

13. Rooms and laboratory management
Classroom management.

Laboratory management.

Room capacity.

Room type and facilities.

Subject-room compatibility.

Room availability.

Room allocation.

Room collision prevention.

Shared laboratory scheduling.

Temporary room unavailability.

Room maintenance calendar.

Room utilization analytics.

14. School calendar and special events
Academic calendar.

Holidays.

School events.

Sports days.

Examinations.

Assemblies.

Half-days.

Special activities.

Day-specific timetable overrides.

Event-based timetable modifications.

Calendar synchronization with timetable generation.

Automatic identification of affected schedules.

15. AI assistant and intelligent analytics
Natural-language timetable assistant.

Admin can request timetable changes using normal language.

Convert natural-language instructions into structured scheduling requests.

Explain timetable decisions.

Identify workload imbalances.

Identify teacher overutilization.

Identify underutilized classrooms.

Detect inefficient timetable patterns.

Suggest timetable improvements.

Predict the impact of proposed changes.

Scenario simulation.

Compare alternative timetables.

Generate optimization reports.

Natural-language querying of school scheduling data.

Role-aware AI permissions.

Example:

"Class 10-A has too many Physics and Mathematics lectures on Monday. Redistribute them across the week without changing the teachers."

The AI assistant should convert this into a structured request, invoke the scheduling engine, show the proposed changes and ask for approval. The LLM must not directly insert arbitrary timetable entries or bypass validation.

16. Teacher portal
Teacher login.

Personal timetable.

Weekly timetable.

Daily timetable.

View free periods.

Submit availability.

Request availability changes.

Submit leave/absence requests.

Request extra lectures.

View substitution assignments.

Accept or decline substitution requests, subject to school policy.

View workload analytics.

View syllabus progress.

Receive notifications.

17. Student and parent portal
Student login.

Class-wise timetable.

Personal timetable for allocated student group.

Daily and weekly schedule.

Subject and teacher details.

Room and laboratory information.

Updated timetable notifications.

Holiday and event calendar.

Substitution and schedule-change notifications.

Read-only access by default.

Parent access to the relevant student's timetable.

18. Notifications and communication
In-app notifications.

WhatsApp Cloud API integration.

Email notifications.

Push notifications.

Teacher absence notifications.

Substitution notifications.

Extra lecture request updates.

Timetable publication notifications.

Timetable change alerts.

Notification preferences and opt-in.

Approved WhatsApp templates.

Delivery status tracking.

Failed-message retries.

Notification logs.

Fallback notification mechanisms.

19. Timetable versioning and publishing
Draft timetable.

Generated timetable.

Approved timetable.

Published timetable.

Archived timetable.

Multiple versions.

Compare versions.

Restore previous versions.

Maintain change history.

Effective dates.

Publication date.

Approval workflow.

Lock published timetable against unauthorized edits.

Maintain a complete audit trail.

20. Reports and exports
Master timetable.

Class-wise timetable.

Section-wise timetable.

Teacher-wise timetable.

Department-wise timetable.

Room-wise timetable.

Student-group timetable.

Teacher workload reports.

Student workload reports.

Subject-period distribution reports.

Room utilization reports.

Syllabus progress reports.

Substitution reports.

Extra lecture reports.

Optimization score reports.

Conflict and constraint reports.

PDF export.

Excel export.

PNG/image export.

A4/A3 print layouts.

School logo and branding.

Academic year, version and effective date on exports.

21. PWA and mobile experience
Installable Progressive Web App.

Responsive desktop, tablet and mobile UI.

Offline access to the last-synced published timetable.

Cached read-only timetable.

Automatic synchronization when online.

Push notifications where supported.

Clear offline/online status.

No silent offline timetable edits.

Secure authentication on supported devices.

Fast navigation and mobile-friendly timetable views.

22. Bulk import and data management
Teacher import through Excel/CSV.

Student import.

Class and section import.

Subject import.

Teacher-subject mapping import.

Weekly subject requirements import.

Room/lab import.

Availability import.

Data validation before import.

Duplicate detection.

Error reports.

Import preview.

Rollback failed imports where possible.

Downloadable import templates.

Non-functional requirements
Functional features define what the system does. Non-functional requirements define how reliably, securely and efficiently it must do it.

1. Performance and scalability
Support multiple schools and large datasets.

Handle large teacher, student, class and subject records.

Efficient database indexing and query optimization.

Asynchronous timetable generation.

Background scheduling jobs.

Progress updates while generating timetables.

Efficient timetable retrieval.

Horizontal scalability for API and solver services.

Redis-backed job queues where needed.

Configurable generation time limits.

2. Reliability and correctness
Zero hard-constraint violations in published timetables.

Server-side validation of all timetable changes.

Transactional timetable updates.

Protection against simultaneous conflicting edits.

Automatic recovery from failed generation jobs.

Data integrity through database constraints.

Versioned timetable persistence.

Reliable notification delivery tracking.

Graceful handling of solver timeouts.

Clear failure diagnostics rather than silently publishing invalid schedules.

3. Security and privacy
Secure authentication.

Role-based authorization.

Strict tenant isolation.

Encryption in transit using HTTPS.

Encryption for sensitive stored data.

Secure password hashing.

API rate limiting.

Input validation and sanitization.

Protection against SQL injection, XSS and CSRF.

Secure file uploads.

Audit logging.

Session expiration and revocation.

Backup security.

Privacy-conscious handling of student and teacher information.

Least-privilege access for AI tools.

4. Maintainability and extensibility
Modular architecture.

Well-defined APIs.

Reusable scheduling and validation engine.

Configurable school policies.

Database-driven feature configuration.

Versioned APIs and migrations.

Structured logging.

Centralized error handling.

Automated testing.

Documentation.

Support for adding new scheduling rules without rewriting the core engine.

Plugin-like modular features where appropriate.

5. Usability and accessibility
Simple admin dashboard.

Easy-to-understand timetable visualization.

Drag-and-drop editing.

Responsive design.

Accessible color contrast.

Keyboard navigation.

Clear conflict messages.

Helpful error explanations.

Consistent interface across modules.

Minimal steps for common administrative operations.

6. Availability and disaster recovery
Reliable hosting infrastructure.

Automated database backups.

Recovery procedures.

Error monitoring and alerting.

Health checks.

Service restart and recovery mechanisms.

Database restoration testing.

Disaster recovery documentation.

Defined recovery time objective (RTO).

Defined recovery point objective (RPO).

7. AI and optimization quality
Deterministic validation for hard constraints.

Explainable optimization decisions.

Configurable soft-constraint weights.

Reproducible generation using recorded inputs and solver configuration.

Optimization time limits.

Multiple feasible alternatives where possible.

No AI-generated changes without validation.

Human approval for high-impact changes.

Track optimization quality over time.

Avoid treating optimization scores as guarantees of educational outcomes.

Recommended technical architecture
Based on the feature requirements, I recommend the following stack:

Frontend
React + TypeScript + PWA

Admin dashboard, teacher portal, student/parent portal, timetable editor

Backend
Node.js + Express

Authentication, RBAC, APIs, school configuration, business logic

MySQL 8

Multi-tenant relational database

Python + OR-Tools

CP-SAT optimization engine

Redis + BullMQ

Background scheduling jobs

Socket.IO

Live updates and progress

Intelligence layer
LLM + Tool Calling

Natural-language requests, timetable explanations, analytics and suggestions

External integrations

WhatsApp Cloud API · Email · Web Push · PDF/Excel generation

The important architectural decision: OR-Tools CP-SAT should be responsible for actual timetable optimization. The LLM should translate human instructions into structured requests, explain results and suggest improvements. The LLM should not be the authority that decides whether a timetable is valid.

Final prioritization
Although all the features belong in the product scope, I would not implement every feature simultaneously.

Phase

Modules

Phase 1

Multi-tenancy, authentication, RBAC, school configuration

Phase 2

Teachers, classes, subjects, sections, electives, rooms, bell schedules

Phase 3

Constraint Registry, timetable generation, student workload optimization

Phase 4

Manual editor, validation, versioning, publishing

Phase 5

Teacher portal, availability, extra lecture requests

Phase 6

Substitution, calendar, notifications, WhatsApp

Phase 7

Student/parent portal, reports, analytics, exports

Phase 8

AI assistant, minimum-disruption repair, scenario simulation, advanced intelligence

My recommendation: The three features that should define this product and distinguish it from a conventional timetable generator are:

Student-Centric Timetable Optimization: A balanced learning schedule, not merely a clash-free schedule.

Minimum-Disruption Intelligent Repair: Modify the smallest possible number of existing lectures when circumstances change.

Configurable Constraint Engine: Make the platform adaptable to different schools, shifts, academic structures and policies without changing code.

These should be treated as core architectural capabilities, not optional AI add-ons.

At this point, the feature scope is consolidated. The next engineering deliverable should be a detailed PRD and database/ER architecture, followed by API contracts and the CP-SAT constraint model—before we start implementing the application.

This might also interest you.



And yeah, all of it is good. And the granular permission management that you mentioned about, view, create, edit, delete, approve, publish, export. So एक नया like not a feature but it's an optimization technique basically, जो मैं बोलूंगा इसको, कि like what we, what I'm thinking is कि like if admin wants, there should be like for every teacher, you know, view, create, edit, delete. हर एक teacher के लिए ये सारी permissions एक checkbox की तरह होनी चाहिए in admin's panel. ठीक है? अगर वो चाहे तो किसी teacher को सिर्फ view की permission दे। किसी teacher को view, create, edit तीनों permission दे। किसी teacher को सिर्फ approve की permission दे। So it's basically up to the admin कि वो किसको क्या-क्या permission देना चाहता है. And also admin can select what all options should they show in the menu. Like basically उसको वही checkbox वाला सिस्टम होना चाहिए total कि admin just checkboxes पे tick करे and वो वो चीज़ें उसके जो teachers हैं उनके menu में दिखें. And you know वही सब चीज़ें. Basically समझ रहे हो एक role-based access control जो MySQL होती है, उसको बहुत ही efficiently हमें use करना है
समझ गया। हम इसे सिर्फ conventional Role-Based Access Control (RBAC) नहीं रखेंगे। हमारा approach होगा Admin-Configurable, Granular Permission & Menu Management System.

इसमें admin को हर individual teacher के लिए permissions configure करने की freedom होगी। किसी teacher को सिर्फ timetable देखने देना है, किसी को timetable create और edit करने देना है, और किसी दूसरे teacher को approval देना है—ये सब admin checkboxes से control कर सकेगा।

एक महत्वपूर्ण distinction रखेंगे:

Permission: User backend में क्या action perform कर सकता है?

Menu visibility: User के dashboard में कौन-से modules और options दिखाई देंगे?

दोनों आपस में connected होंगे, लेकिन एक-दूसरे का replacement नहीं होंगे। सिर्फ menu से option hide कर देना security नहीं है। Backend हर request पर actual permission verify करेगा।

1. Admin panel: Teacher-wise permission matrix
Admin के पास एक dedicated section होगा:

Settings → User & Access Management → Teacher Permissions

हर teacher के सामने configurable permissions होंगी।

उदाहरण:

Teacher permission management

Illustrative admin interface

Teacher: Rahul Sharma

Mathematics Department

Module

View	Create	Edit	Delete	Approve
Timetable					
Teachers					
Extra Lectures					
Substitution					
Syllabus					
Actual interface में हर cell independently editable checkbox होगा।
Admin को ये options मिलेंगे:

Individual permission checkboxes.

Select All / Deselect All.

Module-wise permission selection.

Copy permissions from another teacher.

Reset to role defaults.

Save changes.

इससे अलग-अलग teachers को अलग-अलग access दिया जा सकेगा।

2. Menu visibility management
दूसरा section होगा:

Settings → User & Access Management → Menu Configuration

यहाँ admin तय करेगा कि प्रत्येक teacher को कौन-कौन से menu items दिखाई दें।

उदाहरण:

Configure teacher dashboard

Teacher: Rahul Sharma

Visible menu items

6/12 selected


Dashboard

My Timetable

Class Timetables

Teacher Availability

Extra Lecture Requests

Substitution Management

Syllabus Progress

Workload Analytics

Room Management

Reports & Exports

User Management

School Settings
Dashboard preview

Dashboard

My Timetable

Teacher Availability

Extra Lecture Requests

Syllabus Progress

Workload Analytics

This is an interactive illustration; selections here are not saved to a school account.
इससे admin किसी teacher को सिर्फ My Timetable और Dashboard दिखा सकता है, जबकि दूसरे teacher को Extra Lecture Requests और Substitution Management भी दिखा सकता है।

3. सबसे महत्वपूर्ण: Role + Individual Permission Overrides
मैं database architecture में एक additional layer recommend करूंगा।

हम तीन स्तर रखेंगे:

Level 1: Default Role Permissions

Teacher, Department Head, Timetable Coordinator आदि के default access

Level 2: Individual User Overrides

Admin किसी specific teacher की permissions बदल सकता है

Level 3: Effective Permissions

Final permissions जिन्हें backend enforce करेगा

उदाहरण:

Teacher

Role default

Individual override

Final access

Rahul

View

Create + Edit

View, Create, Edit

Amit

View + Edit

View only

View

Priya

View

Approve

View + Approve

Neha

View + Edit

No override

View + Edit

Important design decision: Individual permissions को सिर्फ true/false नहीं रखना चाहिए। तीन states होनी चाहिए:

Inherit: Role से permission मिलेगी।

Allow: Admin explicitly permission देगा।

Deny: Admin explicitly permission रोक देगा।

इससे role defaults और individual customization दोनों properly काम करेंगे।

4. Recommended MySQL database design
हमारे existing multi-tenant database में इसके लिए ये tables होंगी:

Table

Responsibility

roles

School-defined roles

permissions

All available system permissions

role_permissions

Default permissions assigned to roles

user_permissions

Individual user-level overrides

modules

Application modules

menu_items

Sidebar and submenu configuration

role_menu_access

Default role-based menu visibility

user_menu_access

Individual menu visibility overrides

school_module_settings

School-level module activation

permission_audit_logs

Permission changes and history

हर relevant record में school_id का scope होगा ताकि एक school दूसरे school की permissions access या modify न कर सके।

Permission identifiers कुछ इस प्रकार होंगे:

timetable.view
timetable.create
timetable.edit
timetable.delete
timetable.approve
timetable.publish
timetable.export

teachers.view
teachers.create
teachers.edit
teachers.delete

substitution.view
substitution.create
substitution.edit
substitution.approve

syllabus.view
syllabus.create
syllabus.edit
syllabus.delete
इससे भविष्य में नया module या action जोड़ना आसान होगा।

5. कुछ additional optimizations जो इसमें होने चाहिए
Permission templates: Admin एक बार permissions का template बना सके और कई teachers पर apply कर सके।

Bulk assignment: Multiple teachers select करके एक साथ permissions update कर सके।

Department-wise access: Mathematics HOD को केवल Mathematics department से संबंधित management access दिया जा सके।

Class-wise restrictions: Teacher को सिर्फ अपनी assigned classes का data edit करने की permission मिले।

Action-level restrictions: किसी teacher को timetable edit करने की अनुमति हो सकती है, लेकिन publish करने की नहीं।

Approval separation: Request create करने वाला व्यक्ति उसी request को approve न कर सके, यदि school की policy ऐसा निर्धारित करती है।

Immediate revocation: Permission हटाते ही अगले protected API request पर उसका access समाप्त हो जाए।

Audit history: किस admin ने किस teacher की permission कब बदली, इसका record रहे।

Menu dependency: किसी module का access बंद होने पर उसके संबंधित menu items automatically unavailable हों।

Super-admin protection: School admin अपने अधिकारों से बाहर जाकर platform-level permissions नहीं बदल सके।

6. Final architecture decision
इस पूरे system को हम अब इस नाम से define करेंगे:

Dynamic RBAC + Individual Permission Overrides + Configurable Menu Access

और तीन अलग-अलग layers enforce होंगी:

Layer

Controls

Module access

क्या user इस feature/module को access कर सकता है?

Action permissions

क्या user view, create, edit, delete, approve, publish या export कर सकता है?

Data scope

किन teachers, classes, sections या records पर वह action कर सकता है?

Menu configuration चौथी presentation layer होगी, जो तय करेगी कि dashboard में क्या दिखाई देगा।

एक जरूरी बात: Menu visibility कभी भी actual authorization का आधार नहीं बनेगी। भले ही कोई teacher hidden menu का URL या API endpoint manually access करने की कोशिश करे, backend उसे रोक देगा।

इससे admin को flexibility मिलेगी, लेकिन security compromise नहीं होगी।

मैं इसे final product specification में core platform capability के रूप में शामिल मानूंगा—सिर्फ teacher permissions तक सीमित नहीं, बल्कि भविष्य में student, parent, department head और अन्य custom roles पर भी यही system लागू होगा।

Prepare final feature list
Check existing github repository with similar projects
Check the uniqueness they hold
Check what makes them distinctive in this competetive environment 
Think what new and more could we add to currently existing systems 
And lets go lets make the best product possible 
I want it to be ai integrated with ai having some genuine use cases and everything 
So now lets prepare official documentation 
Write all the features we discussed as well as the features you find useful from github repo research papers and articles and provide me the complete list showing necessary features wow features optional features complementary features and all 
Make sure to use optimisation and ai in whatever approach you choose and dbw will be mysql 
Add every small or big feature in this document
Official Product Documentation — AI-Powered Intelligent School Timetabling & Academic Operations Platform
Document status: Product scope and architecture specification
Database: MySQL 8
Platform: Multi-tenant SaaS + installable PWA
Core technologies: React, TypeScript, Node.js, Python, Google OR-Tools CP-SAT
AI approach: LLM-powered workflows + constraint optimization + analytics + explainable decision support

1. Product vision
The goal is to build a complete, configurable school scheduling and academic operations platform—not merely a timetable generator.

The platform should help schools:

Generate clash-free, academically balanced timetables.

Optimize student learning schedules and teacher workloads.

Manage teachers, classes, subjects, rooms, laboratories, shifts and academic calendars.

Handle substitutions, additional lectures and timetable changes.

Repair existing timetables with minimum disruption.

Use AI to understand administrative requests, identify problems, simulate alternatives and recommend actions.

Give administrators granular control over every user's permissions and dashboard.

Adapt to different schools without requiring code changes for each institution.

Core product principle: A timetable must be feasible, balanced, explainable, adaptable and maintainable throughout the academic year.

The product will have four complementary intelligence layers:

Constraint optimization: Generates and repairs schedules using mathematical optimization.

AI assistant: Understands natural-language requests and orchestrates approved workflows.

Predictive and analytical intelligence: Detects patterns, bottlenecks and emerging risks.

Human-in-the-loop governance: Keeps school administrators in control of important decisions.

2. Competitive landscape and existing solutions
The market already has mature timetable products. We should not claim that automatic generation, AI chat, drag-and-drop editing, substitution management or teacher permissions are individually unique. Several existing products and open-source projects already provide parts of this capability.

The opportunity is to combine them into a more configurable, student-centric and continuously adaptive platform.

2.1 Commercial products
Online timetable scheduling - Untis
Untis

Established school scheduling platform

Timetable creation and multi-week planning.

Substitutions and teacher absences.

Resource and calendar planning.

Multi-user access with fine-grained permissions.

Student course optimization and gap reduction.

Platform features · Timetabling features

FET - English Screenshots - Collection 1 (19/20)
FET

Constraint-rich open-source scheduler

Extensive teacher, student-group and time constraints.

Breaks, teacher availability and workload limits.

Automatic generation using scheduling heuristics.

Strong constraint configurability.

FET manual and constraints

Untis is especially important to benchmark because it already offers multi-user scheduling, permissions, substitutions and student course optimization. These cannot be presented as our unique innovations. 

Untis
+1

2.2 Relevant GitHub projects
These are useful technical and product references. GitHub descriptions establish advertised capabilities, not production readiness, code quality, security or commercial adoption. Every repository should be inspected and tested before reusing its code.

Repository

Existing strengths

What we can learn

sss-schedule-api

Python, CP-SAT, configurable constraints, diagnostics

Stateless solver service and structured constraint reporting

aldahiiir/timetable

Shared sessions, student groups, teacher teams, rooms, double periods

Explicit modeling of complex teaching relationships

SeniorDev0301/timetable-generator

Multi-school, OR-Tools, optional LLM agent, hard/soft constraints

Separation between solver and AI agent

OrSasson1407/TimeForge

Dynamic rescheduling, minimum-disruption repair, explanations

Repairing an existing timetable rather than rebuilding everything

HP-Harshit/school-timetable-solver

Full-school generation, normalization, conflict reporting

Data validation before solving

School_TimeTable_Generator

Guided setup, diagnostics, manual edit validation, imports and exports

Good onboarding and administrative workflow

mizosoft/timetable-generator

Genetic algorithm and simulated annealing

Alternative optimization techniques and hybrid heuristics

nav-in27/timetable-generator

Elective baskets, parallel labs, substitutions

Advanced elective and practical scheduling

ChronoSolve

Configurable institutional scheduling, locked sessions, edit-and-resolve workflow

Avoiding hardcoded school assumptions

time-table-scheduler

Multiple roles, class advisor, student portal, combined classes

Role-aware user experiences

smart-timetable-scheduler

Backtracking, genetic algorithms, simulated annealing, exam scheduling

Solver comparison and separate exam mode

2.3 What is already common—and what we should improve
Capability

Market status

Our product direction

Automatic timetable generation

Established

More configurable, explainable optimization

Teacher/class/room clash prevention

Established

Independent validation and zero hard violations

Teacher availability

Established

Availability workflow with approvals and preferences

Double-period labs

Established

Generalized multi-block sessions and resource constraints

Elective scheduling

Available in advanced systems

Explicit student groups and parallel elective baskets

Teacher substitutions

Established

Workload-aware, subject-aware ranked candidates

Drag-and-drop editing

Established

Live impact analysis and repair suggestions

Fine-grained permissions

Already commercialized

Individual teacher overrides plus data-scope restrictions

Multi-school support

Available in some systems

Tenant-isolated, database-configurable SaaS

AI timetable assistant

Emerging in open-source examples

Safe tool-calling workflow with auditable execution

Student workload balancing

Partially addressed by course optimization and scheduling constraints

Daily cognitive-load-aware subject distribution

Minimum-disruption repair

Present in some projects

First-class, measurable timetable lifecycle feature

Syllabus progress linked to scheduling

Not a universal core capability

Progress-aware additional lecture recommendations

Scenario simulation

Limited or product-dependent

Compare operational and academic consequences before approval

Competitive conclusion: We should compete on the integration and quality of the whole workflow—not on claiming that a single algorithm or AI chatbot makes the product unique.

3. Research findings and product opportunities
The research suggests several directions worth incorporating:

Disruption-aware rescheduling: Research using data from five Dutch high schools compares rule-based, heuristic and optimization approaches to repairing timetables after disruptions. This supports making minimum-disruption repair a central capability. 

research.rug.nl
+1

Balanced scheduling: Research on school timetabling explicitly considers balanced student and teacher schedules, consecutive lessons, parallel teaching and core-subject placement. 

ndl.iitkgp.ac.in
+1

Workload-aware optimization: A 2023 coursework-timetabling study models curriculum compliance, student workload and instructor workload as separate optimization dimensions. 

sciencedirect.com
+1

Individualized student schedules: Research proposes extending school timetabling beyond fixed class groups to represent individual student choices and group formation. This is relevant to advanced elective and subject-choice systems. 

arxiv.org

Student movement and room allocation: Research on compact timetables considers the movement of students between rooms and the congestion caused by consecutive lectures. This suggests an optional campus-flow optimization module for larger schools. 

ScienceDirect
+1

AI-assisted constraint reasoning: A 2025 University of Potsdam paper describes a knowledge-representation approach for expressing constraints and finding feasible course schedules through an AI-supported interface. 

easychair.org

These findings lead to a key product decision: AI should be used where it adds measurable value, but mathematical optimization and deterministic validation should remain responsible for scheduling correctness.

The following document is the proposed product source of truth. It separates launch-critical requirements from differentiating features, optional modules and complementary capabilities. It also distinguishes genuinely new product opportunities from capabilities already present in competing systems.