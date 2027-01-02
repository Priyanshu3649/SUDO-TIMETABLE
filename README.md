# SUDO TIMETABLE

**AI-Powered Intelligent School Timetabling & Academic Operations Platform**  
Copyright © Stowe Research International (https://www.stoweresearch.com/)

---

## Key Capabilities

- **Multi-Tenant School Management**: Isolated school workspaces, academic years, departments, classes, sections, subjects, teachers, and rooms.
- **Automatic Timetable Generation**: Python **OR-Tools CP-SAT** optimization service (`solver/`) with a built-in TypeScript constraint scheduler fallback:
  - Zero teacher/class/room clashes.
  - First-period class teacher daily pinning.
  - Consecutive 2-period blocks for Labs & Games (Games restricted to Wednesday & Saturday).
  - Grade-wide simultaneous **Elective Baskets** (e.g., Class 11 & 12 `PE/CS/PSY` displayed with all 3 teachers and 3 rooms).
  - **Zero-Vacancy Policy** with intelligent fallback and explicit empty-slot diagnostics.
- **Interactive Timetable & Views**:
  - **By Class**, **All Classes** (scrollable multi-class view), and **By Teacher** views.
  - **A4 Landscape PDF Export** (days as rows, periods as columns) and **CSV Export**.
  - **Interactive Timetable Grid** for clicking to edit, swap, cancel, or lock lectures.
- **Operations & Governance**:
  - Teacher absences & ranked substitution assignment.
  - Minimum-Disruption Timetable Repair, AI Quality Audit, Stability Analytics & Planning Forecast.
  - Configurable Constraint Registry, Peer Swaps & Draft Collaboration Comments.
  - Exam Timetable & Break Supervision Duty Allocation.
  - Dynamic per-user RBAC matrix, Student & Parent Portals, and Bulk Excel/CSV Data Import.
- **AI Administrative Assistant**: Self-hosted **Ollama** integration with authenticated, tenant-scoped tool calling & what-if scenario simulation.
- **Keyboard-First & Security Hardened**:
  - Global Command Palette (`Ctrl+K` / `Cmd+K` / `/`), `g` navigation chords, and `?` shortcut help.
  - TOTP Two-Factor Authentication (MFA), active session revocation, login activity logs, Helmet headers, global rate limiting, and prototype-pollution input sanitization.

---

## Tech Stack

- **Frontend**: React 19, Vite, TypeScript, TailwindCSS v4, TanStack Query, React Router, PWA
- **Backend**: Node.js 20+, Express, TypeScript, Prisma ORM, Socket.IO, Zod, Argon2id, JWT
- **Database**: MySQL 8
- **Optimization Service**: Python + FastAPI + Google OR-Tools CP-SAT (`solver/`)
- **Self-Hosted AI**: Ollama (e.g. `qwen3:8b`)

---

## Requirements

- Node.js 20+
- pnpm 9+
- MySQL 8+
- Python 3.11+ (optional, for the OR-Tools CP-SAT solver)

---

## Local Development

```bash
# 1. Install dependencies
pnpm install

# 2. Configure environment files (never commit .env files)
cp client/.env.example client/.env
cp server/.env.example server/.env

# 3. Push Prisma schema to MySQL
cd server && npx prisma db push && npx prisma generate && cd ..

# 4. Run frontend & backend
pnpm dev
```

- Frontend: `http://localhost:5174`
- Backend API: `http://localhost:5004`

Optional Python OR-Tools Solver:

```bash
cd solver
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --port 8001
```

---

## Scripts

```bash
pnpm dev        # Start shared, API server, and Vite frontend
pnpm build      # Build all workspaces
pnpm typecheck  # TypeScript check across workspaces
pnpm test       # Run server & client Vitest suites
```

---

## Latest Features (v2.1)

- **Transposed Interactive Grid & White A4 Print**: Days as rows (`Mon–Sat`), Periods as columns, hide/restore period columns, clean white cells with colored subject text, and A4 landscape print options (Assembly, Lunch, Breaks).
- **Teacher Switch / Replace & Duplicate Prevention**: Atomically replace a departing teacher or swap two teachers across all timetables, class-teacher assignments, and duties; strict duplicate guards across Teachers, Classes, Subjects, Rooms, and Bulk Import.
- **Per-User Workspace Customization & Global Voice Assistant**: Any user (Teacher, Admin, Super Admin) can customize sidebar/panel widths, field sizes, text sizes, accent colors, and subject colors for their own login — either via the Customizer modal or by speaking to the bottom-left 40×40px **Gemini Voice Assistant**.
- **Power BI-Style Analytics, Room Seat Occupancy & Reports Center**: Interactive Donut/Pie, Horizontal Bar, and Column charts, seat occupancy (`occupiedSeats / capacity`), and Weekly/Monthly/Quarterly/Annual CSV & A4 Reports.
- **Email & WhatsApp OTP 2-Factor Authentication**: Optional 6-digit login verification code per user in Profile settings.
- **Filterable Legend & Contextual `?` Help**: Search/filter subject and teacher short codes (`ACC` → `Accountancy`) and click `?` on any page/section for guidance.

---

## Documentation

- [User Manual (Markdown)](./docs/USER_MANUAL.md)
- [User Manual (PDF)](./Sudo%20Timetable%20%E2%80%94%20User%20Manual.pdf)
- [Official Product Requirements](./Official%20Product%20Requirement.md)

---

## Contact

- **Company:** [Stowe Research International](https://www.stoweresearch.com/)
- **Contact:** RS Tanwar / Animesh Mishra
- **Employee:** Jitendra Pandey
- **Email:** jpandey@stoweresearch.in
