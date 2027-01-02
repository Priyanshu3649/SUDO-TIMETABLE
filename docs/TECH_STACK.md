# SUDO Timetable — Technologies & Libraries

Complete inventory of technologies, frameworks, databases, external services, and libraries used across the `school-scheduler` monorepo.

---

## 1. Architecture & Runtimes

| Layer                         | Technology / Runtime                       | Details                                                  |
| ----------------------------- | ------------------------------------------ | -------------------------------------------------------- |
| Monorepo Package Manager      | **pnpm** (`9.15.4`)                        | Workspace packages: `client`, `server`, `shared`         |
| Language (Frontend & Backend) | **TypeScript** (`^5.7.3`)                  | Strict static typing across `client`, `server`, `shared` |
| Backend Runtime               | **Node.js** (ESM, target `node20`)         | Bundled via `tsup` (`^8.3.5`)                            |
| Constraint Solver Runtime     | **Python 3** (`uvicorn` + FastAPI)         | Dedicated optimization microservice on port `8001`       |
| Primary Database              | **MySQL**                                  | Managed via Prisma ORM (`^6.2.1`)                        |
| Real-Time Transport           | **Socket.IO** (`^4.8.1`)                   | Live notifications, schedule updates, and events         |
| Production Hosting            | **AWS EC2** (Ubuntu) + **Nginx** + **PM2** | Reverse proxy for API + static SPA serving               |

---

## 2. Frontend (`@school-scheduler/client`)

### Core & Routing

- **React** (`^19.0.0`) & **React DOM** (`^19.0.0`)
- **React Router** (`^7.1.1`)
- **Vite** (`^6.4.6`) & **@vitejs/plugin-react** (`^4.3.4`)

### State Management, Data Fetching & Forms

- **@tanstack/react-query** (`^5.64.2`) — server state, caching, mutations
- **react-hook-form** (`^7.54.2`) — form state & validation
- **@hookform/resolvers** (`^3.10.0`) — Zod resolver integration
- **zod** (`^3.24.1`) — schema validation

### UI, Styling & Visualization

- **Tailwind CSS** (`^4.0.0`) & **@tailwindcss/vite** (`^4.0.0`)
- **Lucide React** (`^0.468.0`) — icon set
- **Framer Motion** (`^11.18.0`) — animations & transitions
- **@radix-ui/react-slot** (`^1.1.1`) — composable UI primitives
- **class-variance-authority** (`^0.7.1`), **clsx** (`^2.1.1`), **tailwind-merge** (`^2.6.0`) — class composition utilities

### Calendar, Import/Export & Real-Time

- **FullCalendar** (`^6.1.15`): `@fullcalendar/core`, `@fullcalendar/react`, `@fullcalendar/daygrid`, `@fullcalendar/timegrid`, `@fullcalendar/interaction`
- **SheetJS (`xlsx`)** (`0.18.5`) — Excel workbook import/export
- **socket.io-client** (`^4.8.1`) — WebSocket client
- **Browser Web APIs**: Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`) & `speechSynthesis` for real-time voice assistant

### Testing & Types

- **Vitest** (`^4.1.9`)
- **@types/node** (`^22.10.7`), **@types/react** (`^19.0.7`), **@types/react-dom** (`^19.0.3`)

---

## 3. Backend (`@school-scheduler/server`)

### Web Framework & Middleware

- **Express** (`^4.22.3`)
- **cors** (`^2.8.5`)
- **helmet** (`^8.0.0`) — HTTP security headers
- **express-rate-limit** (`^8.5.2`) — API rate limiting
- **cookie-parser** (`^1.4.7`)
- **morgan** (`^1.10.0`) — HTTP request logging
- **dotenv** (`^16.4.7`) — environment variable loading

### Database & Validation

- **Prisma** (`^6.2.1`) & **@prisma/client** (`^6.2.1`) — MySQL ORM & migrations
- **zod** (`^3.24.1`) — request & payload validation

### Authentication, Security & Email

- **argon2** (`^0.44.0`) — password hashing
- **jsonwebtoken** (`^9.0.2`) — JWT access/refresh tokens
- **passport** (`^0.7.0`), **passport-jwt** (`^4.0.1`), **passport-google-oauth20** (`^2.0.0`)
- **google-auth-library** (`^10.9.0`) — Google Identity / OAuth verification
- **nodemailer** (`^11.4.1`) — transactional email & 2FA OTP delivery

### Real-Time & AI Integrations

- **Socket.IO** (`^4.8.1`) — real-time server events
- **Google Gemini API** / **Groq API** / **Ollama** — configurable AI assistant providers (via backend orchestration & grounded Prisma tools)

### Build, Dev & Testing

- **tsup** (`^8.3.5`) — ESM bundling
- **tsx** (`^4.19.2`) — TypeScript runner & watcher
- **Vitest** (`^4.1.9`) & **supertest** (`^7.2.2`)
- Type definitions: `@types/cookie-parser`, `@types/cors`, `@types/express`, `@types/jsonwebtoken`, `@types/morgan`, `@types/node`, `@types/nodemailer`, `@types/passport`, `@types/passport-google-oauth20`, `@types/passport-jwt`, `@types/supertest`

---

## 4. Shared Package (`@school-scheduler/shared`)

- **zod** (`^3.24.1`) — shared API contracts, DTOs, and validation schemas
- **TypeScript** (`^5.7.3`)

---

## 5. Timetable Solver Service (`solver/`)

- **FastAPI** (`>=0.115.0`) — Python REST API framework
- **Uvicorn** (`>=0.32.0`) — ASGI server
- **Google OR-Tools** (`>=9.11.4210`) — CP-SAT constraint programming solver for automated timetable generation
- **Pydantic** (`>=2.9.0`) — request/response data validation

---

## 6. Root Tooling, Linting & QA

- **ESLint** (`^9.18.0`), **@eslint/js** (`^9.18.0`), **typescript-eslint** (`^8.20.0`), **eslint-plugin-react-hooks** (`^5.1.0`), **eslint-plugin-react-refresh** (`^0.4.16`)
- **Prettier** (`^3.4.2`)
- **Husky** (`^9.1.7`) & **lint-staged** (`^15.3.0`) — pre-commit linting & formatting
- **concurrently** (`^9.1.2`) — parallel dev process orchestration (`shared`, `server`, `client`, `solver`)
- **Kryptheon** (`^0.1.109`) — automated end-to-end flow verification
