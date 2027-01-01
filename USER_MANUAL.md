# Sudo Timetable — User Manual

A complete guide for administrators and staff to set up, configure, and operate
the timetable system. Work through the sections in order for first-time setup;
later sections cover day-to-day operations.

---

## 1. Getting Started

### 1.1 Roles

| Role | What they can do |
|------|------------------|
| **Super Admin** | Full access: academic setup, staff, timetable generation, substitutions, imports, user management. |
| **Admin** | Same academic and timetable powers as Super Admin (mapping CRUD, generation, substitutions, import). |
| **Teacher** | View their own timetable, mark availability, view substitutions assigned to them. |

### 1.2 First login

1. Open the app URL and sign in with your institutional account (email/password
   or Google).
2. Google sign-in is only available to accounts that already belong to a
   school — unknown Google identities are rejected with a "not part of any
   institution" message. Ask an administrator to create your account first.
3. After login you land on the **Dashboard**. The landing page redirects
   automatically: logged-in users go to the dashboard, others to login.

### 1.3 Navigation

- **Dashboard** — overview and quick actions.
- **Academics** — Academic Setup (class–subject–teacher mappings), Subjects,
  Classes, Rooms, Elective Baskets.
- **Staff** — Teacher Directory, Teacher Assignments.
- **Timetable** — Interactive Grid (`/timetable-grid`), Timetable Editor
  (`/schedule`), Substitutions.
- **Data** — Data Import (bulk CSV/Excel upload).
- **Profile** — your account, including password change.

---

## 2. Academic Setup (one-time configuration)

All screens are under **Academics**. Configure in this order: Classes →
Subjects → Rooms → Teacher Assignments → (optional) Elective Baskets.

### 2.1 Classes

**Academics → Classes → Add Class**

- Name, section, and grade details.
- **Class Teacher**: pick the teacher who takes the first period (P1) every
  day. The class teacher must have at least one subject assignment in that
  class, otherwise the first-period rule is skipped for that class (a
  diagnostic note is shown after generation).
- **Games day / period / count**: the compulsory games (PE) block. Configure
  consecutive periods (e.g. period 2, count 2 = P2–P3). Recommended pattern:
  - Grades 1–2: Wednesday, periods 2–3
  - Grades 3–5: Wednesday, periods 4–5
  - Grades 6–12: Saturday, periods 4–5
- Classes support **Edit** mode for updates.

### 2.2 Subjects

**Academics → Subjects**

- Create subjects with name, short code, and category (Academic, Sports, Lab…).
- Set **Max Concurrent Classes** for shared subjects (e.g. Library, PE) — this
  caps how many classes may have that subject in the same slot.
- Library-type subjects are treated as shared: one teacher covers all classes,
  and the weekly quota is enforced strictly (see §5).

### 2.3 Rooms

**Academics → Rooms**

- Add rooms with capacity and type (regular / lab).
- Lab subjects automatically prefer lab rooms during generation.

### 2.4 Teacher Assignments (class–subject–teacher mapping)

**Staff → Teacher Assignments** (also surfaced under Academics → Academic
Setup)

- Each row maps **one class + one subject → one teacher**.
- **This is the authoritative mapping.** The timetable generator uses exactly
  this teacher for that subject in that class — one teacher per subject per
  class is a hard rule.
- Create, edit, and delete rows (admin/superadmin only).
- **Workload cap**: a teacher may be assigned to at most **8 class sections**
  (`MAX_SECTIONS_PER_TEACHER`). Attempts beyond that are rejected; the
  generator also reports teachers over the cap as diagnostics.
- Special subjects (Games/PE, Library, Music and other non-Academic subjects)
  are exempt from the 8-section cap because a single teacher intentionally
  covers all classes.

### 2.5 Elective Baskets

**Academics → Elective Baskets**

- A basket groups subjects that run **simultaneously** — the class splits into
  groups across different teachers/rooms in the same slot.
- **Applies to**: type to search, then tick one or more classes — a basket can
  cover multiple class-sections.
- Example: CS + Psychology + PE for senior commerce classes → 2 shared slots
  per week, all three subjects in the same period.

---

## 3. Bulk Data Import

**Data → Data Import**

For onboarding a whole school at once. Two supported flows:

1. **Download the template** (CSV or Excel) — it contains sheets/columns for
   teachers, classes, subjects, allocations, and class–subject–teacher
   mappings.
2. **Upload** the filled file. The server validates every row and reports
   created / skipped / error counts **before** persisting; invalid rows are
   listed with reasons and never partially written.

Imported teachers receive a temporary password (`Teacher@2026!`) — ask them to
change it via **Profile → Change Password** on first login.

---

## 4. Generating the Timetable

**Timetable → Interactive Grid → Auto-Generate**

The generation dialog offers three options:

| Option | Effect |
|--------|--------|
| **First-period class teacher** | Pins each class's class teacher into period 1 every day, teaching one of their assigned subjects. |
| **Games periods** | Places the compulsory consecutive-period PE block configured per class. |
| **Elective baskets** | Places each basket's subjects in shared slots (group split). |

Generation uses OR-Tools CP-SAT when the solver service is running
(`pnpm dev:solver` / automatic with `pnpm dev`), otherwise a built-in
constraint scheduler. Either way the same rules are enforced.

### Scheduling rules enforced

- **One teacher per subject per class** — the assigned teacher from Teacher
  Assignments is always used; substitute teachers are never injected for a
  class's subject.
- **First-period class teacher** — when enabled and the class teacher has a
  subject assignment in that class.
- **Games** — single PE teacher supervises all classes at the configured
  shared slots (intentional shared supervision; multiple classes legitimately
  appear under one teacher at that slot).
- **Library** — maximum **1 lecture per week per class**, single librarian for
  all classes.
- **Elective baskets** — basket subjects share the same slot; partial
  placements are reported in diagnostics.
- Teacher daily caps, subject concurrency caps, double-block (lab/sports)
  pairing, allowed-days, and room capacity are all validated post-generation;
  violations either get repaired (unpaired double blocks) or abort with a
  `CONSTRAINT_VIOLATION`.

### Reading the result

- Status `FEASIBLE`/`PARTIAL`/`INFEASIBLE`, lectures created, and a diagnostics
  list (unplaced quotas, teachers over the section cap, classes with unfilled
  cells, skipped pins).
- Some cells may remain empty when every eligible teacher is simultaneously
  busy — the generator reports `N slot(s) could not be filled` per class.
  Fill them manually via the editor or regenerate after adjusting assignments.

---

## 5. Editing the Timetable

Two screens cover manual edits:

### Interactive Grid (`/timetable-grid`)

- Header shows **Class – Section** for the selected class.
- Click a cell to edit: the subject dropdown only lists subjects whose
  assigned teacher is free at that day/period, and the teacher name
  auto-populates on selection.
- **Cancel** a lecture with a reason (keeps audit history).
- **Swap** two slots atomically.
- Export CSV / print.

### Timetable Editor (`/schedule`)

- Class and teacher views; click an empty cell to add a session.
- The add/edit dialog applies the same smart filter (only subjects with a
  free assigned teacher) and auto-fills the teacher.
- Supports double-block creation for lab/sports subjects, notes, and
  class-move.

---

## 6. Substitutions

**Timetable → Substitutions**

1. Select the absent teacher and date; the system lists affected periods.
2. **Edit freely** — all allotments stay as drafts; nothing is persisted until
   you click **Save**.
3. On save, notifications are sent automatically:
   - **Email** to each affected teacher (via the notification outbox → SMTP).
   - **WhatsApp** to the substitute teacher's registered number.
   Messages state the class, subject, day/period, and room for each arranged
   session.

Ensure teacher profiles have email and WhatsApp/phone numbers filled in for
notifications to deliver.

---

## 7. Profile & Security

- **Profile → Change Password**: authenticated users can update their own
  password (requires current password).
- Signup requires date of birth; users under 13 are blocked, under-16 (EU/UK)
  requires parental consent.
- Passwords are Argon2id-hashed; login/registration endpoints are rate-limited;
  all API routes enforce authentication and school-scoped ownership.

---

## 8. Verification Checklist (for reviewers)

Use this to validate the delivered features:

- [ ] **Mapping CRUD**: Academics → Academic Setup — create/edit/delete a
      class–subject–teacher row; invalid combos are rejected; >8 sections per
      teacher blocked for academic subjects.
- [ ] **Profile**: change password with correct/incorrect current password.
- [ ] **Substitutions**: edit allotments, confirm nothing saves before Save;
      after Save, check email + WhatsApp delivery.
- [ ] **Pagination**: every list page shows record counts and page numbers
      (subjects, teachers, classes, rooms, mappings, substitutions…).
- [ ] **Import**: download template → upload → verify created/skipped/error
      report; re-upload same file → duplicates skipped.
- [ ] **Editor smart filter**: click an empty slot — only subjects with a free
      teacher appear; teacher auto-fills.
- [ ] **Grid header**: shows `Class – Section`, not just class name.
- [ ] **Basket Applies-to**: typeable multi-select with checkboxes; one basket
      covering multiple classes generates shared slots.
- [ ] **Teacher consistency**: for any class+subject (e.g. Class 1-C MUS),
      every lecture shows the SAME teacher across all periods.
- [ ] **Games/Library**: PE lectures all show the single Games teacher; LIB ≤1
      per class per week.
- [ ] **First period**: with the option enabled, P1 shows the class teacher.
- [ ] **Elective basket**: basket classes show CS+PSY+PE in the same slot,
      2 times per week.

---

## 9. Known Limitations & Notes

- OR-Tools returns INFEASIBLE for the full school load (single PE teacher
  supervising ~9 simultaneous games classes); the built-in scheduler produces
  the timetable in that case. Both enforce identical rules.
- Games-period "teacher conflicts" in raw data are intentional shared
  supervision — one PE teacher across all classes at the fixed games slot.
- Basket classes show multiple subjects in one cell — that is the designed
  group split, not a double-booking.
- Empty cells (`could not be filled`) occur when all eligible teachers are
  busy; resolve by rebalancing assignments or accept manual fills.
- Temporary import passwords must be rotated by each teacher.
