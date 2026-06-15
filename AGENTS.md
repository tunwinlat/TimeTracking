# TimeTracking — Agent Guide

This document provides everything an AI coding agent needs to know to work effectively on this project. The reader is assumed to know nothing about the codebase.

---

## Project Overview

TimeTracking is a web application for tracking work time and tasks. It supports project organization, risk management with a 5x5 heatmap matrix, PDF export, Craft.do integration for document sync, and per-project Kanban boards. It is built for small teams or individual use and features multi-user support with admin-managed accounts.

The application is a monolithic Next.js app using the App Router, with colocated pages and API routes. Data is stored in SQLite via Prisma ORM. Authentication is custom session-based (not NextAuth.js, despite the dependency being present historically).

---

## Technology Stack

| Layer | Technology |
|-------|-----------|
| Framework | Next.js 16 (App Router, standalone output) |
| UI Library | React 19 |
| Language | TypeScript 5 (strict mode) |
| Styling | Tailwind CSS 4 |
| UI Components | shadcn/ui (New York style) |
| Icons | Lucide React |
| Database | SQLite (local) or LibSQL / Turso (cloud) |
| ORM | Prisma 6 with driver adapters |
| Auth | Custom session-based (bcryptjs, crypto) |
| Validation | Zod |
| Rate Limiting | rate-limiter-flexible |
| PDF Generation | jsPDF + jspdf-autotable |
| Testing | Bun built-in test runner + happy-dom |
| Package Manager | Bun |
| Runtime | Node.js 20 (Docker) |

---

## Project Structure

```
├── app/                    # Next.js App Router
│   ├── admin/              # Admin dashboard (user management)
│   ├── api/                # REST API endpoints
│   │   ├── auth/           # login, logout, check, setup, change-password
│   │   ├── admin/          # user/settings CRUD (admin only)
│   │   ├── tasks/          # task/time-entry CRUD + lifecycle (pause, resume, complete, switch, adjust-time, notes, sync-craft)
│   │   ├── projects/       # project CRUD + archive/restore + sync-risks + kanban list/create
│   │   ├── kanban/         # kanban task CRUD + start work + merge
│   │   ├── time-entries/   # time entry reassignment between kanban tasks
│   │   ├── risks/          # risk CRUD + track time
│   │   ├── days/           # day completion records
│   │   ├── craft/          # Craft.do integration config
│   │   ├── user/           # current user profile updates (timezone)
│   │   ├── completed-dates/*
│   │   ├── completed-tasks/*
│   │   ├── settings        # public site title endpoint
│   │   └── health          # Docker health check
│   ├── history/            # Completed tasks history page
│   ├── login/              # Login page
│   ├── settings/           # User settings (password, Craft integration)
│   ├── setup/              # Initial app setup (first admin account)
│   ├── layout.tsx          # Root layout (fonts, theme, auth provider, tooltip)
│   ├── page.tsx            # Main dashboard
│   └── globals.css         # Tailwind + CSS variables
├── components/
│   ├── ui/                 # shadcn/ui components (Button, Card, Dialog, etc.)
│   ├── kanban-board.tsx    # Project Kanban board (DND + mobile arrows)
│   └── *.tsx               # App-specific components
├── hooks/
│   └── use-tasks.ts        # Custom React hook for task state
├── lib/                    # Shared utilities
│   ├── auth.ts             # Password hashing, session management
│   ├── db.ts               # Prisma client singleton
│   ├── craft.ts            # Craft.do API client (~900 lines)
│   ├── encryption.ts       # AES-256-GCM encryption for secrets
│   ├── rate-limiter.ts     # IP/username rate limiting
│   ├── risk-pdf-export.ts  # PDF generation for risk reports
│   ├── time-utils.ts       # Time formatting helpers
│   ├── validation.ts       # Zod schemas
│   ├── utils.ts            # cn() and general utilities
│   └── *.test.ts           # Unit tests
├── prisma/
│   ├── schema.prisma       # Database schema
│   ├── migrations/         # Prisma migrations
│   └── client/             # Prisma client output
├── scripts/
│   ├── docker-entrypoint.sh
│   ├── migrate-libsql.ts      # LibSQL/Turso migration runner source
│   ├── migrate-libsql.js      # compiled LibSQL migration runner (shipped in Docker image)
│   ├── compile-migrate.js     # build helper that compiles migrate-libsql.ts
│   └── generate-favicon.js
├── middleware.ts           # API rate limiting middleware
├── next.config.ts          # Next.js config (standalone, security headers)
├── tsconfig.json           # TypeScript config
├── eslint.config.mjs       # ESLint flat config
├── bunfig.toml             # Bun test environment config
└── docker-compose.yml      # Docker Compose setup
```

---

## Build and Dev Commands

```bash
# Install dependencies
bun install

# Development server (Turbopack)
bun run dev

# Production build
bun run build

# Start production server
bun run start

# Linting
bun run lint           # runs eslint

# Tests
bun test               # run all tests (auto-discovers *.test.ts / *.test.tsx)
bun test lib/auth.test.ts   # run specific test file

# Database
npx prisma migrate dev     # run migrations in development
npx prisma migrate deploy  # run migrations in production
npx prisma generate        # regenerate Prisma client
```

**Note:** There is no `test` script in `package.json`. Use `bun test` directly.

---

## Database Support

The application supports two database backends, selected at runtime via environment variables:

1. **Local SQLite** — default when `TURSO_DATABASE_URL` is not set. Uses `DATABASE_URL` (default `file:./dev.db`).
2. **LibSQL / Turso** — used when both `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` are set. The `lib/db.ts` singleton creates a LibSQL client wrapped with `@prisma/adapter-libsql` and returns a PrismaClient configured to use that adapter.

**No automatic fallback.** If `TURSO_DATABASE_URL` is set but `TURSO_AUTH_TOKEN` is missing or the connection fails, the application exits with a clear error message. To switch back to local SQLite, unset both `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN`.

### Database migrations

- **SQLite**: `prisma migrate deploy` runs automatically in `scripts/docker-entrypoint.sh`.
- **LibSQL / Turso**: A custom migration runner (`scripts/migrate-libsql.js`) runs automatically. It reads `prisma/migrations/<timestamp>_<name>/migration.sql` files, tracks applied migrations in the `_prisma_migrations` table, and applies only pending migrations. Migration files are committed to version control and shipped in the Docker image, so users never run manual SQL.

### Converting a local SQLite database for Turso upload

Turso requires databases in WAL mode. To convert:

```bash
sqlite3 ./data/dev.db "PRAGMA journal_mode=WAL;"
sqlite3 ./data/dev.db "PRAGMA wal_checkpoint(TRUNCATE);"
```

Then upload with the Turso CLI:

```bash
turso db create my-timetracker-db --from-file ./data/dev.db
```

## Database Schema

SQLite/LibSQL-compatible schema with the following models:

- **User** — `email`, `username`, `passwordHash`, `isAdmin`, `isActive`
- **Session** — `token` (unique), `expiresAt` (7 days from creation)
- **Task** — `title`, `notes`, `startedAt`, `endedAt`, `totalDuration`, `status` (ACTIVE / COMPLETED / ARCHIVED), `isCurrent`, `isRunning`, `pauseOnSwitch`. Tasks are also used as *time entries* and can be linked to a KanbanTask.
- **KanbanTask** — project board card with `title`, `description`, `status` (TODO / IN_PROGRESS / DONE), optional `deadlineAt`, optional `assigneeId`, and related `timeEntries`.
- **Project** — `name`, `color`, `isActive`, `craftFolderId`
- **Risk** — `title`, `description`, `likelihood` (1-5), `impact` (1-5), `mitigationPlan`, `status`
- **Day** — `date`, `completedAt`, `craftSynced`
- **CraftConfig** — `apiUrl`, `apiKey` (encrypted), `folderId`, `isActive`
- **AppSetting** — `key`, `value` (used for site title)

Key patterns:
- Snake-case column names mapped via `@map()` in Prisma schema.
- Cascading deletes on all User relations.
- Optional Project, Risk, and KanbanTask associations on Tasks.
- Per-project Kanban boards. Starting work on a KanbanTask creates a new time-entry Task linked to it. Manually created timer tasks linked to a project also create a matching KanbanTask.

---

## Authentication Architecture

This project uses **custom session-based authentication**, not NextAuth.js.

1. **Passwords**: Hashed with bcrypt (12 salt rounds). Complexity rules enforced via Zod (8+ chars, upper, lower, digit, special).
2. **Session Tokens**: 32-byte hex strings generated with `crypto.randomBytes()`, stored in a `Session` table with 7-day expiry.
3. **Cookies**: `session-token` cookie with `httpOnly`, `secure` (when HTTPS), `sameSite='lax'`, `maxAge=7 days`, `path='/'`.
4. **Session Fixation Protection**: `regenerateSession()` invalidates any existing token before creating a new one on login.
5. **Client-side Auth**: `AuthProvider` React Context polls `/api/auth/check` on mount and maintains user state. It redirects unauthenticated users to `/login` and authenticated users away from `/login` and `/setup`.
6. **Admin Authorization**: Inline `requireAdmin` checks on admin API routes.

---

## API Route Patterns

All API routes are in `app/api/` using Next.js App Router route handlers.

**Standard protected route pattern:**
```ts
import { validateSession } from '@/lib/auth'

export async function GET(request: NextRequest) {
  const token = request.cookies.get('session-token')?.value
  const user = await validateSession(token)
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  // ... handle request
}
```

**Rate limiting:** Applied in `middleware.ts` for all `/api/*` routes. Sensitive endpoints (`/api/auth/login`, `/api/auth/setup`, `/api/admin/users`) use stricter limits.

**Input validation:** All routes validate request bodies with Zod schemas from `lib/validation.ts`.

---

## Code Style Guidelines

- **Path aliases**: Use `@/components`, `@/lib`, `@/hooks` as configured in `tsconfig.json`.
- **Component naming**: PascalCase for React components, kebab-case for page component files.
- **Utility functions**: camelCase, placed in `lib/`.
- **Styling**: Tailwind CSS classes. Use the `cn()` utility from `lib/utils.ts` for conditional class merging.
- **shadcn/ui**: Standard New York style. Do not deviate from the existing component patterns in `components/ui/`.
- **Fonts**: Geist Sans + Geist Mono via Next.js font optimization.
- **TypeScript**: Strict mode enabled. Test files (`*.test.ts`, `*.test.tsx`) are explicitly excluded from `tsconfig.json` compilation.
- **Imports**: Prefer single quotes. Group imports: Next.js/React first, then third-party, then `@/` aliases, then relative.

---

## Testing Instructions

- **Runner**: Bun's built-in test runner (`bun:test`).
- **DOM Environment**: `happy-dom` (configured in `bunfig.toml`). Some tests also use `jsdom-global/register`.
- **Testing Libraries**: `@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom`.
- **Mocking**: Use `mock()` and `mock.module()` from `bun:test`. Some older tests may use `jest.fn()` style.

**Test file locations:**
- `lib/*.test.ts` — unit tests for utilities
- `lib/__tests__/*.test.ts` — additional integration tests
- `app/admin/page.test.tsx` — React component tests
- `app/setup/page.test.tsx` — React component tests

**Run tests:**
```bash
bun test
bun test lib/auth.test.ts
```

---

## Security Considerations

This codebase has undergone security hardening. Be extremely careful when modifying auth, rate limiting, or encryption code.

| Layer | Measure |
|-------|---------|
| **Passwords** | bcrypt (12 rounds); strong complexity rules |
| **Encryption at rest** | AES-256-GCM for Craft API keys (requires `ENCRYPTION_KEY` env var) |
| **Rate limiting** | Per-username login (5/15 min), per-IP login (20/15 min), general API (100/min), strict endpoints (10/min). When behind Cloudflare, extract real client IP from `CF-Connecting-IP` header. |
| **Timing attack mitigation** | Dummy bcrypt hash compared for non-existent users; random 50-100ms delay on failed logins |
| **Session security** | Regeneration on login, DB expiry checks, httpOnly/secure/sameSite=lax cookies |
| **Input validation** | Zod schemas on every route; max lengths enforced |
| **SSRF prevention** | `isExternalUrl` rejects localhost, 127.x, 10.x, 192.168.x, 172.16-31.x, `.local`, `.internal` |
| **Injection protection** | Prisma ORM (parameterized queries) used throughout |
| **Error handling** | Generic error messages to client; detailed errors logged server-side |
| **Security headers** | X-Frame-Options, X-Content-Type-Options, HSTS, CSP, Permissions-Policy (see `next.config.ts`). If behind Cloudflare bot management, CSP must allow inline script elements (`script-src 'self' 'unsafe-inline'`) while keeping inline event handlers blocked (`script-src-attr 'none'`). |

**Important:** The `next-auth` package is present in `package.json` but is **not used**. Do not introduce NextAuth.js patterns.

---

## Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `DATABASE_URL` | SQLite database path | No (default: `file:./dev.db`) |
| `TURSO_DATABASE_URL` | LibSQL / Turso database URL | No |
| `TURSO_AUTH_TOKEN` | LibSQL / Turso authentication token | Required when `TURSO_DATABASE_URL` is set |
| `NEXTAUTH_SECRET` | Secret for session signing | Yes |
| `NEXTAUTH_URL` | Application base URL | No (default: `http://localhost:3000`) |
| `ENCRYPTION_KEY` | 32-byte hex key for AES-256-GCM | Yes (if using Craft.do integration) |

**Note:** User time zones are stored in the `User.timeZone` column and default to `UTC`. Deadlines are always stored in UTC and displayed in the user's selected time zone.

---

## Deployment

### Docker (Recommended)

Multi-stage Dockerfile using `node:20-alpine`:
- Builder stage installs dependencies and builds the app.
- Runner stage uses standalone Next.js output.
- Runs as non-root `nextjs` user (UID 1001).
- Health check hits `/api/health` every 30s.
- Entrypoint script (`scripts/docker-entrypoint.sh`) detects the configured database backend and runs the correct migration path (`prisma migrate deploy` for SQLite, `scripts/migrate-libsql.js` for LibSQL/Turso) before starting.

**Docker Compose:**
```bash
docker-compose up -d
```

Published image: `twlatx/timetracker:latest`

### Manual

```bash
bun install
bun run build
npx prisma migrate deploy
bun run start
```

---

## Development Conventions and Learnings

The `.jules/` directory contains accumulated project-specific learnings. Key ones to respect:

1. **No API polling for live timers** (2026-03-13): Avoid setting up polling intervals in parent components for live visual updates. Use local state and intervals in the specific child component responsible for displaying the timer.

2. **Parallelize independent DB queries** (2024-03-22): Use `Promise.all()` for independent reads. Use `prisma.$transaction()` for multiple related writes.

3. **Accessibility for custom toggles** (2024-05-19): Custom accordion/collapsible elements must include `role="button"`, `tabIndex={0}`, `aria-expanded`, and `onKeyDown` handling for Enter and Space keys, plus `focus-visible` styles.

4. **ARIA labels on icon buttons** (2025-01-14): Always add `aria-label` to icon-only buttons and interactive elements without clear text context. Avoid duplicate `aria-label` attributes on nested interactive elements.

5. **Utility interactions** (2024-05-18): When creating text-heavy views (notes, reports), consider adding quick-copy or export actions.

6. **SSRF prevention** (2025-02-14): When validating URLs that trigger server-side requests, block the entire loopback subnet (`127.0.0.0/8`), `0.0.0.0`, and IPv6 loopback (`[::1]`). Add unit tests to the standard `.test.ts` suite, not scratch scripts.

7. **Cloudflare proxy and rate limiting** (2026-06-14): When the app is deployed behind Cloudflare, `request.ip` resolves to a Cloudflare edge IP or `undefined`, causing all visitors to share a single rate-limit bucket. Always extract the real client IP from the `CF-Connecting-IP` header when available, falling back to `request.ip`. Apply this consistently in `middleware.ts` and all authentication routes.

8. **CSP and Cloudflare bot challenge compatibility** (2026-06-14): A strict CSP with `script-src 'self'` blocks Cloudflare's inline JavaScript challenge bootstrap, leaving visitors stuck on a loading screen. Use `script-src 'self' 'unsafe-inline'` to allow the required inline script element, and add `script-src-attr 'none'` to keep inline event handlers (`onclick`, `onerror`, etc.) blocked. This preserves most XSS protection while allowing Cloudflare bot management to function.

---

## External Integrations

### Craft.do

`lib/craft.ts` implements a full client for the Craft Space API (~900 lines). Features:
- Sync individual tasks as markdown documents into date-organized folders.
- Sync project risk registers with 5x5 risk heatmaps.
- Find/create date folders and project subfolders with deduplication caches.
- Delete/replace documents on updates to prevent duplicates.

API keys are encrypted at rest and decrypted only server-side when making outbound requests. URL validation (`isExternalUrl`) prevents SSRF.

---

## Common Tasks

### Adding a new API route

1. Create `app/api/<resource>/route.ts` (or `route.ts` inside a folder for path segments).
2. Validate session with `validateSession()` from `@/lib/auth`.
3. Validate input with Zod schemas from `@/lib/validation.ts`.
4. Use `prisma` from `@/lib/db` for database operations.
5. Return `NextResponse.json()` with appropriate status codes.

### Adding a new shadcn/ui component

```bash
npx shadcn add <component-name>
```

Components are installed to `components/ui/`.

### Kanban boards

- Each project has a Kanban board with **To Do**, **In Progress**, and **Done** columns.
- Kanban tasks can be moved by drag-and-drop or by left/right arrow buttons (mobile friendly).
- Clicking a Kanban task opens a detail dialog where you can edit title/description, set an optional deadline, assign a user, start work, merge into another task, or delete.
- Starting work on a Kanban task creates a new time-entry `Task` linked to it and switches the timer to that entry.
- Time entries can be moved between Kanban tasks.
- Merging a Kanban task into another moves all its time entries and lets you choose the merged title.
- Deadlines are stored in UTC and displayed in the user's selected time zone.

### Responsive UI

- The app header collapses secondary navigation into a dropdown menu on smaller screens.
- Project view tabs use compact icons on mobile.
- Kanban board stacks columns vertically on mobile and uses a 3-column grid on desktop.
- Long titles and descriptions are truncated with line-clamp to prevent layout overflow.

### Adding a database migration

1. Update `prisma/schema.prisma`.
2. Run `npx prisma migrate dev --name <migration-name>` against a local SQLite dev database. This creates a new `prisma/migrations/<timestamp>_<name>/migration.sql` file.
3. Commit the new migration file. The LibSQL runner and Prisma will apply it automatically on the next deployment.
4. Regenerate the Prisma client with `npx prisma generate` if needed.

**Important:** Keep migration SQL simple (CREATE TABLE, ALTER TABLE, CREATE INDEX, DROP, etc.). The LibSQL runner splits statements on semicolons. If you add migrations containing semicolons inside string literals, triggers, or stored procedures, switch to a proper SQL parser or adjust the runner.

### Adding tests

1. Create a `*.test.ts` or `*.test.tsx` file adjacent to the code under test or in `lib/__tests__/`.
2. Import from `bun:test`.
3. Run with `bun test <path>`.
