# SUDO TIMETABLE — Complete User Manual

**Product:** SUDO TIMETABLE — AI-Powered School Timetabling & Academic Operations Platform  
**Author / License:** [Stowe Research International](https://www.stoweresearch.com/) (Contact: RS Tanwar / Animesh Mishra)

---

## 1. Getting Started & Logging In

1. Open the application in your browser. You will land directly on the **Login** screen.
2. Sign in with your school email and password (or Google OAuth if configured).
3. **School Workspace**:
   - **School Owners / School Admins / Teachers** are automatically scoped to their assigned school.
   - **Platform Admins / Super Admins** can switch between schools from the workspace selector in the top bar.

---

## 2. Keyboard-First Navigation (Zero-Mouse Mode)

You can operate the entire application without touching the mouse:

| Shortcut                                             | Action                                                               |
| ---------------------------------------------------- | -------------------------------------------------------------------- |
| `Ctrl + K` (Windows/Linux) or `Cmd + K` (Mac) or `/` | Open the **Command Palette** to search and jump to any module        |
| `?`                                                  | Open/close the **Keyboard Shortcuts** reference modal                |
| `Tab` / `Shift + Tab`                                | Move focus forward/backward through buttons, inputs, and table cells |
| `Enter` / `Space`                                    | Activate focused button, cell, or dropdown item                      |
| `Esc`                                                | Close any open modal, dialog, or Command Palette                     |
| `g` then `d`                                         | Go to **Dashboard**                                                  |
| `g` then `t`                                         | Go to **Timetable** (`/schedule`)                                    |
| `g` then `i`                                         | Go to **Interactive Timetable Grid** (`/timetable-grid`)             |
| `g` then `c`                                         | Go to **Classes** (`/classes`)                                       |
| `g` then `s`                                         | Go to **Subjects** (`/subjects`)                                     |
| `g` then `e`                                         | Go to **Teachers** (`/teachers`)                                     |
| `g` then `r`                                         | Go to **Rooms** (`/rooms`)                                           |
| `g` then `b`                                         | Go to **Substitutions** (`/substitutions`)                           |
| `g` then `a`                                         | Go to **AI Assistant** (`/ai`)                                       |
| `g` then `x`                                         | Go to **Constraint Registry** (`/constraints`)                       |
| `g` then `q`                                         | Go to **Minimum-Disruption Repair & Quality Audit** (`/repair`)      |
| `g` then `p`                                         | Go to **Profile & Security** (`/profile`)                            |

---

## 3. Core Academic Setup

1. **Academic Years** (`/academic-years`): Define active academic terms and start/end dates.
2. **Departments** (`/departments`): Organize teachers and subjects into academic departments.
3. **Time Slots & Bell Schedules** (`/time-slots`, `/bell-schedules`):
   - Configure **Assembly**, **Periods 1–8**, **Short Break**, and **Lunch**.
   - Time slots are automatically ordered chronologically (`Assembly → Period 1–5 → Lunch → Period 6–8`).
   - Supports **Regular / Summer / Winter / Half-Day / ExamDay** templates, shifts, and week rotations.
4. **Classes & Sections** (`/classes`):
   - Create classes and sections (e.g., `Class 1-A`, `Class 11-A..D`) and assign each class's **Class Teacher** (who automatically takes **Period 1** daily when enabled) and **Games Day/Period**.
5. **Subjects** (`/subjects`):
   - Maintain the master subject catalogue (`Academic`, `Lab`, `Sports`), including short codes (`MATH`, `ENG`, `COMP`, `GAM`, `CS`, `PE`, `PSY`) and concurrent room caps.
6. **Subject Allocations** (`/subject-allocations`):
   - Map which subjects are taught in each **Class & Section**, with weekly min/target/max periods, `maxPerDay`, `requiresLab`, and `requiresDouble` (2 consecutive periods for Labs & Games).
7. **Teachers & Teaching Assignments** (`/teachers`, `/teacher-assignments`):
   - Add teachers with unique employee/alpha/numeric codes, availability windows (`/teacher-leaves`), and assign teachers to specific `(Class, Subject)` pairs.
8. **Rooms & Labs** (`/rooms`):
   - Configure classrooms, Science/Computer Labs, Library, and Sports Grounds with capacities and equipment tags.
9. **Elective Baskets** (`/elective-baskets`):
   - Group senior secondary electives (e.g., **Class 11 Elective (`PE/CS/PSY`)** and **Class 12 Elective (`PE/CS/PSY`)**) across all sections of a grade.
   - All sections of Class 11 (or Class 12) are scheduled **simultaneously** at the same day & period with 3 distinct teachers and 3 distinct rooms, displayed as **`PE/CS/PSY`** with an **`EL`** badge.
10. **Bulk Data Import** (`/import-data`):
    - Import Teachers, Subjects, Classes, and Assignments from Excel/CSV templates with validation and preview.

---

## 4. Automatic Timetable Generation & Editing

### Automatic Generation (`/timetable-grid` → **Auto-Generate**)

1. Select options:
   - **First Period = Class Teacher Daily**
   - **Pin Games Periods** (automatically scheduled on **Wednesday & Saturday** using `Games`)
   - **Elective Baskets** (simultaneous grade-wide `PE/CS/PSY` scheduling)
   - **Preserve Locked Sessions**
2. The engine runs **OR-Tools CP-SAT** (when the Python solver is running) or the **Built-in Constraint Scheduler**, enforcing:
   - Zero teacher, class, or room double-bookings.
   - Consecutive 2-period blocks for Labs & Games.
   - **Zero-Vacancy Policy**: fills leftover teaching periods with core academic subjects (max 2/day) or `Activity`/`Library`, and reports exact diagnostics if any slot cannot be filled.

### Interactive Timetable Grid (`/timetable-grid`)

- Click any cell to **Edit** (smart subject & teacher filtering), **Swap** with another slot, **Cancel**, or **Lock/Unlock** a lecture.
- Combined elective slots show **`PE/CS/PSY`**, all 3 teachers, and all 3 rooms.

### Timetable View, All Classes & Exports (`/schedule`)

- Switch between **By Class**, **All Classes** (scrollable view of every class's complete timetable), and **By Teacher**.
- **Export / Print PDF**: Generates an **A4 Landscape** printable layout (one page per class, **Days as rows**, **Periods as columns**) with optional Assembly/Lunch/Break columns.
- **Export CSV**: Downloads the published timetable as a `.csv` file.

---

## 5. Operations, Repair & Governance

1. **Absences & Substitutions** (`/absences`, `/substitutions`):
   - Record full-day or period-specific teacher absences (single or bulk CSV/Excel upload).
   - View ranked substitute recommendations (prioritizing subject match, availability, and fairness workload history) and assign with one click.
2. **Extra Lectures** (`/extra-lectures`): Teachers can request extra lectures; admins approve and schedule them.
3. **Syllabus Progress** (`/syllabus`): Track chapter completion per class & subject and spot lagging courses.
4. **School Calendar** (`/calendar`): Manage holidays and temporary day-order overrides (e.g., running Monday's timetable on a Saturday).
5. **Minimum-Disruption Repair & Quality Audit** (`/repair`):
   - **Preview / Apply Repair**: Relocates only conflicting or unavailable lectures while preserving the rest of the timetable.
   - **AI Quality Audit**: Scores overall timetable coverage, student workload balance, and clashes.
   - **Stability & Forecast**: Tracks version churn, cancellations, swaps, and syllabus deficits.
6. **Constraint Registry** (`/constraints`): Enable/disable school scheduling rules, toggle Hard vs Soft, and adjust weights (`1–100`).
7. **Peer Swaps & Collaboration Notes** (`/swaps`): Teachers can request lecture swaps (auto-applied atomically upon admin approval) and post draft review comments.
8. **Exam Timetable & Break Duties** (`/exams`, `/duties`): Schedule examination rooms/invigilators and allocate corridor/playground/gate supervision duties.
9. **Timetable Versions** (`/timetable-versions`): Save snapshots, submit for approval, publish, or roll back.

---

## 6. Portals, AI Assistant & Security

- **AI Assistant** (`/ai`): Ask natural-language questions or trigger authorized scheduling actions & what-if scenario simulations via self-hosted Ollama.
- **Student & Parent Portals** (`/student-portal`, `/parent-portal`): Read-only timetable access for students and linked children for parents.
- **Permissions (RBAC)** (`/rbac`): Configure per-user module permissions (`Allow / Deny / Inherit`) and copy permission profiles between users.
- **Profile, MFA & Sessions** (`/profile`):
  - Edit your **Full Name**, **Email / Username**, and **Phone Number**.
  - Change your password.
  - Enable/disable **Two-Factor Authentication (TOTP MFA)** or **Email / WhatsApp Login OTP 2FA** (`Off`, `Email OTP`, `WhatsApp OTP`).
  - Customize **Workspace & Timetable Preferences** (default view, grid density, teacher codes, Sunday visibility, field/text sizes, and personal subject colors — or ask the **Voice Assistant** to customize your own login).
  - Switch **Language / Locale** (`en`, `hi`, `as`).
  - Inspect **Recent Login Activity** and revoke **Active Sessions**.
- **Global Voice Assistant**: Click the circular **40×40px microphone button** in the bottom-left corner of any page to ask data/how-to questions or navigate by voice (e.g. _"Go to timetable page"_).
- **Printable Class–Class Teacher Directory**: On `/classes`, click **Print Class–Class Teacher List (A4)** to print a clean A4 directory of all classes and their assigned class teachers.
