# Coding Standards

**Project:** AI-Powered Intelligent School Timetabling and Academic Operations Platform  
**Applies to:** All code in `client/`, `server/`, `shared/`, `solver/`

---

## 1. Naming Conventions

### Files

| Context | Convention | Example |
|---|---|---|
| All files | kebab-case | `schedule-hooks.ts`, `auth-context.tsx` |
| React component files | kebab-case (file), PascalCase (export) | `app-shell.tsx` exports `AppShell` |
| Test files | same name + `.test.ts` or `.test.tsx` | `auth-context.test.ts` |

### TypeScript / JavaScript

| Item | Convention | Example |
|---|---|---|
| React components | PascalCase function export | `export const TeachersPage = () => ...` |
| Non-component functions | camelCase | `getSchoolScopeFromRequest()` |
| Backend service objects | camelCase object, camelCase methods | `teachersService.listTeachers()` |
| TypeScript types / interfaces | PascalCase | `type ScheduleEntry = ...` |
| Zod schemas | camelCase with `Schema` suffix | `listQuerySchema`, `createTeacherSchema` |
| Enum values | SCREAMING_SNAKE_CASE | `Role.ADMIN`, `SlotType.TEACHING` |
| Route path constants | defined in `shared/src/index.ts` as `appRoutes` object | `appRoutes.teachers` |
| CSS custom properties | kebab-case with `--ys-` prefix | `--ys-nav-bg`, `--ys-primary` |

### Database (Prisma)

| Item | Convention | Example |
|---|---|---|
| Prisma model names | PascalCase | `model Teacher { ... }` |
| Table names | snake_case via `@@map()` | `@@map("teachers")` |
| Column names | snake_case via `@map()` | `@map("full_name")` |
| Primary keys | `id String @id @default(uuid()) @db.Char(36)` | — |

---

## 2. File Organization

### Backend Module Layout

```
server/src/modules/<domain>/
  <domain>.routes.ts       # Express Router — only wires HTTP method + path → controller
  <domain>.controller.ts   # Validates input (Zod), calls service, sends response
  <domain>.service.ts      # Business logic, Prisma queries, returns typed data
  <domain>.schemas.ts      # Zod schemas for request bodies and query params
  <domain>.types.ts        # TypeScript types specific to this domain
```

### Frontend Feature Layout

```
client/src/features/<domain>/
  <domain>-api.ts          # API call functions using apiClient from lib/api.ts
  <domain>-hooks.ts        # TanStack Query hooks (useQuery, useMutation)
  <domain>-types.ts        # TypeScript types for this feature
  <domain>-utils.ts        # Pure utility functions (no React, no network)
```

### Frontend Pages

```
client/src/pages/<PageName>.tsx
  export const <PageName> = () => { ... }   # named export, PascalCase
```

Pages are lazy-loaded in `client/src/app/router.tsx`:

```ts
const TeachersPage = lazy(() =>
  import('@/pages/Teachers').then(m => ({ default: m.TeachersPage }))
);
```

### Shared Utilities (client)

```
client/src/lib/
  api.ts            # apiClient — axios/fetch wrapper with base URL and auth headers
  query-client.ts   # TanStack QueryClient singleton
  utils.ts          # General utilities (cn() class merger, formatters)
  id.ts             # ID generation helpers
```

---

## 3. Backend Patterns

### Layering Rule

Routes call controllers. Controllers call services. Services call Prisma. **Never skip layers.**

```ts
// routes.ts
router.get('/', requireAuth, asyncHandler(teachersController.list));

// controller.ts
export const list = async (req, res) => {
  const query = listQuerySchema.parse(req.query);
  const schoolId = getSchoolScopeFromRequest(req);
  const data = await teachersService.listTeachers(schoolId, query);
  sendData(res, req, data);
};

// service.ts
export const teachersService = {
  async listTeachers(schoolId: string, query: ListQuery): Promise<Teacher[]> {
    return getPrisma().teacher.findMany({ where: { schoolId }, ...paginate(query) });
  },
};
```

### Error Handling

Throw `ApiError` from any layer; `asyncHandler` catches it and passes it to `errorMiddleware`:

```ts
throw new ApiError(404, 'TEACHER_NOT_FOUND', 'Teacher not found');
```

Do not use bare `throw new Error(...)` in service files.

### Response Helpers

`sendData` (from `server/src/utils/http-response.ts`) is the single response helper; it takes the response, the request (for `meta`), the payload, and an optional status code:

```ts
sendData(res, req, payload);          // 200 OK with { data: payload, meta }
sendData(res, req, payload, 201);     // 201 Created with { data: payload, meta }
```

Never call `res.json()` directly in controllers; always use the helper.

### Zod Validation

Validate in the controller before calling the service:

```ts
const body = createTeacherSchema.parse(req.body);
```

A parse failure throws a `ZodError`; `errorMiddleware` converts it to a 400 response with field-level details.

### Tenant Isolation

Every school-scoped query must include the schoolId extracted from the request:

```ts
const schoolId = getSchoolScopeFromRequest(req);
// schoolId comes from req.user.schoolId or the x-school-id header
```

A query missing this guard is a security defect.

### Prisma Access

Always access Prisma through the singleton:

```ts
import { getPrisma } from '../../config/prisma';
const prisma = getPrisma();
```

Do not instantiate `new PrismaClient()` in module files.

---

## 4. Frontend Patterns

### Data Fetching

Use TanStack Query hooks defined in `<domain>-hooks.ts`:

```ts
// schedule-hooks.ts
export const useSchedules = (schoolId: string) =>
  useQuery({ queryKey: ['schedules', schoolId], queryFn: () => schedulesApi.list(schoolId) });
```

API functions live in `<domain>-api.ts`. Components must not call `fetch()` directly.

### Forms

Use React Hook Form with a Zod resolver:

```ts
const form = useForm<CreateTeacherInput>({
  resolver: zodResolver(createTeacherSchema),
});
```

Do not use uncontrolled inputs or manual `useState` for form fields.

### ERP Pages

Pages that follow the ERP data management pattern must use `YatraSathiShell`:

```tsx
<YatraSathiShell
  title="Teachers"
  actions={<Button>Add Teacher</Button>}
>
  <DataGrid columns={columns} data={teachers} />
</YatraSathiShell>
```

Do not recreate the shell layout inline.

### DataGrid Usage

Use `DataGrid` for all record tables. Pass `columns` (with optional `filterable` flag) and `data`. The `ColumnFilterRow` renders automatically when any column has `filterable: true`.

---

## 5. CSS and Styling

### Design Tokens

All color values must reference YatraSathi CSS custom properties. Never hardcode hex values in component files:

```css
/* Correct */
background-color: var(--ys-nav-bg);

/* Wrong */
background-color: #EAF4F6;
```

The exception is `YatraSathiShell.tsx` itself, which defines the token-to-hex mapping.

### Available Tokens

Defined in `client/src/design-system/tokens.css`:

```
--ys-nav-bg         Pale blue navigation background
--ys-toolbar-dark   Dark toolbar / top bar
--ys-section-header Section header blue
--ys-form-bg        Form panel background
--ys-grid-header    Data grid header
--ys-workspace-bg   Workspace background
--ys-footer-bg      Slate footer background
--ys-input-bg       Input background
--ys-border         Border color
--ys-text-primary   Primary text color
--ys-text-muted     Muted text color
```

### TailwindCSS

Use Tailwind 4 utility classes for layout and spacing. For color fills that map to design tokens, use inline `style={{ color: 'var(--ys-section-header)' }}` or define a Tailwind utility that references the token.

---

## 6. TypeScript

### Compiler Settings

Strict mode is enabled in `tsconfig.base.json`. All packages inherit it. Settings include:

- `"strict": true`
- `"noImplicitAny": true`
- `"strictNullChecks": true`

### Imports

Distinguish type imports from value imports:

```ts
import type { Teacher } from './teacher.types';
import { teachersService } from './teachers.service';
```

### Return Types

Service functions must have explicit return types:

```ts
async listTeachers(schoolId: string): Promise<Teacher[]> { ... }
```

Controller functions do not need explicit return types (void implicitly from Express handlers).

### `any`

Do not use `any`. If unavoidable, add a comment explaining why:

```ts
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const raw = JSON.parse(input) as any; // third-party JSON with unknown shape
```

---

## 7. Testing

### Framework

Vitest for all packages.

### Server Tests

```
server/src/modules/<domain>/<domain>.service.test.ts
server/src/modules/<domain>/<domain>.controller.test.ts
```

Test services against a mock Prisma client. Test controllers using `supertest`.

### Client Tests

```
client/src/features/<domain>/<domain>-utils.test.ts
client/src/features/<domain>/<domain>-hooks.test.ts
```

Test pure utility functions and hook logic. Do not write component render tests unless specifically testing interaction behavior.

### Auth Helpers

Use the shared test helper pattern. The helpers live in `server/src/modules/auth/auth.test-helpers.ts` and export `createTestUser` (and `createAuthTestPrisma`):

```ts
import { createTestUser, createAuthTestPrisma } from '../auth/auth.test-helpers.js';
```

### Coverage Target

Aim for coverage on service-layer business logic and utility functions. UI coverage is not required unless the component has complex logic.

---

## 8. Git Conventions

### Commit Messages

Use imperative mood, present tense:

```
Add numericCode collision detection to teacher service
Fix solver not returning diagnostics on infeasible schedules
Update PRD status for bell schedule templates to [PENDING]
```

Do not start with "feat:", "fix:" prefixes unless the team has explicitly adopted Conventional Commits.

### Branch Names

```
feature/<short-description>
fix/<short-description>
docs/<short-description>
```

### Pre-commit

Husky runs lint-staged on every commit. The commit is rejected if ESLint or Prettier fails.

---

## 9. Documentation Update Rule

After every meaningful implementation task, update:

1. `docs/PRD.md` — change feature status labels.
2. `docs/TRD.md` — if tech stack, architecture, or env vars change.
3. `docs/CODEBASE_MAP.md` — if new modules, components, routes, or data flows are added.
4. `docs/PROGRESS.md` — always; mark tasks DONE and move next tasks to IN PROGRESS.

This keeps the governance documents accurate for every subsequent task.
