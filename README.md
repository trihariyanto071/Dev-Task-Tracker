# DevTrack

Calm, fast task tracker for small dev teams. Generated via the
[`impeccable`](.claude/skills/impeccable/SKILL.md) skill, anchored by
[`PRODUCT.md`](PRODUCT.md) and [`DESIGN.md`](DESIGN.md).

> **Status:** first craft pass — Kanban board + task detail side panel.
> Stack: Next.js 15 (App Router) · React 19 · Tailwind v3 · Prisma 5 ·
> PostgreSQL 16 · @dnd-kit · Geist sans/mono · lucide-react.

---

## Quick start

You'll need: Node 20+, npm, and PostgreSQL running locally (or remote).

```bash
# 1. Install dependencies
npm install

# 2. Start a local Postgres (or point DATABASE_URL elsewhere)
docker run -d --name devtrack-pg \
  -e POSTGRES_PASSWORD=devtrack \
  -e POSTGRES_DB=devtrack \
  -p 5432:5432 postgres:16

# 3. Configure env (see "Auth setup" below)
cp .env.example .env
#    Edit .env: set DATABASE_URL, AUTH_SECRET, AUTH_GITHUB_ID/SECRET,
#    AUTH_GOOGLE_ID/SECRET, AUTH_ALLOWED_EMAILS.

# 4. Push schema and seed sample data
npm run db:push
npm run db:seed

# 5. Run
npm run dev
```

### Auth setup

DevTrack uses [Auth.js v5](https://authjs.dev/) (NextAuth) with GitHub +
Google OAuth. To run locally:

1. **Generate AUTH_SECRET**: `openssl rand -base64 32` and paste into
   `.env` as `AUTH_SECRET`.

2. **GitHub OAuth app** at <https://github.com/settings/developers>:
   - Application name: `DevTrack (local)` (or anything)
   - Homepage URL: `http://localhost:3000`
   - Authorization callback URL: `http://localhost:3000/api/auth/callback/github`
   - After creation: copy the Client ID into `AUTH_GITHUB_ID`. Generate a
     new client secret and copy into `AUTH_GITHUB_SECRET`.

3. **Google OAuth client** at
   <https://console.cloud.google.com/apis/credentials>:
   - Create OAuth client ID, type "Web application"
   - Authorized JavaScript origins: `http://localhost:3000`
   - Authorized redirect URIs: `http://localhost:3000/api/auth/callback/google`
   - Copy Client ID into `AUTH_GOOGLE_ID`, secret into `AUTH_GOOGLE_SECRET`.

4. **Allowlist your email**: set `AUTH_ALLOWED_EMAILS=you@example.com`
   (comma-separated for multiple). This is required — empty value blocks
   all sign-ins.

The first sign-in for each email creates a User row (or links to an
existing seed user with the same email).

Open http://localhost:3000 — redirects to `/board`. Visit `/inbox` to
see the personal feed.

> **Re-running after schema changes:** if you pulled a change that
> touched `prisma/schema.prisma`, run `npm run db:push && npm run db:seed`
> to apply the new schema and re-seed.

The seed creates a meta-realistic mid-sprint board: 5 team members, 5 status
columns, 30 tasks tracking DevTrack's own development. Drag a card between
columns to test status persistence; click a card to open the detail panel.

---

## Useful scripts

| Command | What it does |
|---|---|
| `npm run dev` | Next.js dev server with HMR |
| `npm run build` | Production build |
| `npm run db:push` | Push schema to DB without a migration (dev) |
| `npm run db:migrate` | Create a named migration |
| `npm run db:seed` | Seed sample data (deletes existing data first) |
| `npm run db:reset` | Reset DB and reseed |
| `npm run db:studio` | Prisma Studio (visual DB browser) |

---

## What this pass covers

✓ Five-column kanban board (Backlog · To Do · In Progress · Review · Done)
✓ Drag-drop between/within columns, optimistic UI, persisted via API
✓ Task detail side panel — pushes board left (no overlay)
✓ Inline edit for title and description
✓ Branch suggestion (`feature/DTR-42-…`) with copy button
✓ Comments + composer (Cmd+Enter to post, real `@name` mention parsing → notification fan-out)
✓ Review checklist on REVIEW-status tasks
✓ Inline +Add task per column
✓ Dark default theme, OKLCH-tinted neutrals, Considered Steel accent
✓ Reduced-motion respected
✓ Full keyboard layer: hotkeys + Cmd+K palette + `?` cheat sheet (see below)
✓ Inbox at `/inbox` — personal feed of assignments, mentions, and status changes; polling 30s, persistent read/unread state, click-through deep-links to board
✓ Reports at `/reports` — cycle time + velocity + throughput across the last 4 sprints; custom SVG charts (zero deps), single-accent palette, typography-first metric values
✓ Quick Capture modal — `⌘⇧N` anywhere → title input + Type/Status/Project chip pickers + submit; stay-open batch flow for capturing several tasks in a row
✓ Settings at `/settings` — Preferences: Theme (System/Light/Dark, default System), Reduce motion override, Default page (board/inbox/reports). All persist to localStorage, apply immediately.
✓ Sprints at `/sprints` — Two-pane planning view. Backlog (uncommitted tasks) left, Active sprint right. Drag tasks across panes to commit/uncommit. Capacity bar shows committed hours vs target ((sprint weekdays × team size × 4h productive/day)).
✓ Toast layer — transient feedback for drag-rollback, comment-post-failure, and task-create-failure. Mounted globally via `KeyboardProvider`, available via `useToast()`.
✓ Mobile / tablet adaptation — hamburger drawer for nav (<1024px), status tabs on board (<1024px), full-screen task panel overlay (<768px), explicit `TouchSensor` for drag-drop on touch devices.
✓ Authentication — Auth.js (NextAuth v5) with GitHub + Google OAuth, JWT session, email allowlist via env, first sign-in links to existing seed user by email match (preserves authored tasks).
✓ Multi-project — URL-scoped routes `/p/[projectKey]/board|sprints|reports`. Sidebar project switcher dropdown. Settings > Projects section with create + rename. Quick Capture project picker. Inbox + Settings stay global (cross-project).

## Keyboard shortcuts

Power-user driven, no mouse needed. Press `?` anywhere (outside an input) to see the full cheat sheet.

**Navigation**
- `G I` Inbox · `G B` Board · `G S` Sprints · `G R` Reports · `G T` Settings
- `/` Focus search · `⌘ K` Command palette · `?` Shortcut sheet

**Task actions** (on board, no input focused)
- `⌘ ⇧ N` Quick capture from anywhere
- `N` New task in active column
- `J` / `K` Move card focus down/up
- `H` / `L` Switch column left/right
- `↵` Open focused task in detail panel
- `Esc` Close panel, then clear card focus

**Editing** (panel must be open)
- `E` Edit title
- `C` Comment composer focus
- `⌘ ↵` Post comment

## Out of scope this pass (deliberate)

- GitHub webhook PR linking (PR data is seeded statically)
- Sprint creation / state-machine UI (active sprint set in DB; planning surface only commits/uncommits tasks)
- Profile / Project / Team settings sections (Preferences + Account only for MVP)
- `/sprints` two-pane stacking on mobile (horizontal scroll for now; tablet primary target)
- API route auth enforcement (server already has session via `auth()`, but `/api/tasks/*` still accepts authorId from body. Tighten when needed.)
- Sprint planning page, Reports / cycle-time charts
- Light-mode toggle UI (dark is hard-coded class on `<html>`; flipping
  to light works by removing the class — wire a toggle next pass)
- Sidebar collapsed (icon-only) hover state
- Concurrent-drag conflict resolution (last-write-wins per the brief)

---

## Architecture notes

- **Position ordering**: tasks within a `(projectId, status)` use a `Float`
  position. Drop between A and B → `(A + B) / 2`. Rebalance lazily when
  positions converge below `0.0001`. The endpoint that handles drag-drop
  is `PATCH /api/tasks/[id]/move`.
- **Single-user MVP**: the first seeded user is treated as "current user"
  in all writes. Real auth (GitHub OAuth) is the next pass.
- **Optimistic updates**: drag and add-task both apply locally first,
  then call the API. On API failure, the UI rolls back.
- **Activity log**: every status change, priority change, comment, and
  PR link writes a row to `TaskEvent`. Each event fans out to one
  `Notification` row per relevant recipient (assignee, author,
  `@name`-mentioned user), excluding the actor. `/inbox` reads
  notifications scoped to the current user.
- **Mention parsing**: comment bodies are scanned with `/@(\w+)/` and
  matched against `User.name` (first-name, case-insensitive). One match
  per token, no false-positive sprawl.
- **Inbox polling**: client-side `setInterval(30s)` posts
  `?since=<latest-id>` to fetch newer items. Surface as a `N new` badge;
  user clicks to merge — never auto-scrolls (jarring).
- **Reports cycle time**: per-task cycle = (last `STATUS_CHANGED → DONE`
  event timestamp) minus (first `STATUS_CHANGED → TODO/IN_PROGRESS`).
  Per sprint: median of all completed tasks; outliers >14d excluded
  from the median, counted in a footer note. Velocity = sum of
  `Task.estimateHours` for DONE tasks per sprint. Throughput = task
  count completed per ISO week (Monday-start), windowed to 12 weeks.
- **Reports seed backfill**: `db:seed` creates 3 past sprints in
  addition to the active one, with synthetic DONE tasks and a four-stage
  `STATUS_CHANGED` event chain per task. Target medians are tuned so
  cycle time shows an improving trend across sprints.

---

## Design context

[`PRODUCT.md`](PRODUCT.md) — strategic register, users, anti-references,
five design principles ("Quiet by default", "Workflow over polish",
"Trust the user", "Speed feels right", "Anti-bloat").

[`DESIGN.md`](DESIGN.md) — visual system: cool slate palette, Considered
Steel accent ≤10%, single humanist sans (Geist chosen this pass), flat
at rest, restrained motion. North Star: *"The Considered Workshop."*

The DESIGN.md is currently marked `<!-- SEED -->`. Once you've poked at
the live UI and confirmed token values, re-run `/impeccable document` to
extract real tokens and write the `DESIGN.json` sidecar.

---

## Continuing with `impeccable`

Recommended next steps using the skill (project-local in `.claude/skills/impeccable/`):

| Command | Purpose |
|---|---|
| `/impeccable document` | Refresh DESIGN.md with extracted tokens; write DESIGN.json sidecar |
| `/impeccable shape activity feed` | Plan the next surface |
| `/impeccable shape quick capture` | Plan Cmd+K modal |
| `/impeccable critique board` | UX heuristic review of what's built |
| `/impeccable polish board` | Final pass before "shipping" internally |
| `/impeccable adapt board` | Mobile / narrow viewport pass |

Pin shortcuts (so `/craft`, `/shape` work directly):

```bash
node .claude/skills/impeccable/scripts/pin.mjs pin shape
node .claude/skills/impeccable/scripts/pin.mjs pin craft
node .claude/skills/impeccable/scripts/pin.mjs pin polish
node .claude/skills/impeccable/scripts/pin.mjs pin critique
```
