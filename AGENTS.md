# AGENTS.md — Macrum 2 repo-local operating notes

## Stack
Next.js 15.5.25 + React 19 + Tailwind 3.4 + shadcn/ui, Supabase for logins and data.
(Bumped 15.2.4 → 15.5.25 on 2026-09-18: Vercel blocks builds of the older
version with `VULNERABLE_NEXTJS_VERSION`.)

## Install
- `pnpm-lock.yaml` is the source of truth.
- This VM has NO `pnpm`/`corepack` on PATH. Use: `npx -y pnpm@9 install`
  (plain `npm install` fails on a react-day-picker@8 ↔ react@19 peer conflict;
  `npm install --legacy-peer-deps` is the last-resort fallback).
- `@dnd-kit/core` + `@dnd-kit/sortable` are required deps (kanban DnD).
- PITFALL (2026-09-17): a `pnpm-workspace.yaml` containing only
  `allowBuilds: sharp: true` makes pnpm 9 fail with
  "ERROR packages field missing or empty". It is pnpm-10 syntax and this
  repo is NOT a workspace — delete the file if it reappears, then re-run install.

## Build
1. `node_modules/.bin/tsc --noEmit` — must be clean.
2. `node_modules/.bin/next build` — must be clean.
- NEVER run `next dev` while a build is running — they share `.next/`
  and the build fails (2026-09-16 lesson, still true).
- Also do NOT `next start` (serve) `.next` while rebuilding: a sibling's
  `next start` server died mid-build and the build failed at
  "Collecting page data" with `ENOENT .next/server/pages-manifest.json`.
  Fix: stop all next processes, `rm -rf .next`, rebuild.
- `next.config.mjs` sets `typescript.ignoreBuildErrors: true` — fix TS errors
  anyway; the build gate must be genuinely clean, not skipped.

## Data and logins
- Supabase project "Master" is SHARED with other live products. Macrum's tables are the
  ones named `macrum_*` in `public`. Never touch anything else there, and never change
  its shared auth settings.
- Every item is one row in `macrum_records` (`kind` + `id` + `data`). Kinds are in `lib/records.ts`.
  A new kind also needs a migration: the database checks the list.
- `context/cloud-context.tsx` loads the account, saves only what changed, and retries.
  Entity contexts use `useCloudList("task")` like `useState`. IDs come from `generateId()`.
- Row rules, not app code, decide who sees what. Migrations are in `supabase/migrations`
  and are already applied. After a schema change, run the Supabase security advisor and
  test with two accounts.
- Backup files use the old `macrum_*` key names (`LEGACY_KEYS`) so earlier backups still import.

## Agents and MCP
- An agent is a record: role, instructions, `autonomy` ("ask" or "auto"), status. Logic: `lib/agents.ts`.
- `/api/mcp` (tools in `lib/agent-tools.ts`, database access in `lib/agent-store.ts`) uses the
  person's agent key, sent to the database as `x-macrum-key`. There is no admin key anywhere.
- The database itself stops a key from deleting, approving work, changing an agent, finishing
  an "ask" agent's task, or reading people, deals, notes and expenses. Keep it that way.
- Claude skills for users live in `plugin/macrum`.
- Google Analytics loads only in `app/marketing/layout.tsx`. Keep it off `/s/...`, whose addresses are secret.
- Status pages (`/s/[token]`) show a frozen copy from `macrum_shares`, never live records.

## Two sides: Portfolio and Clients
- Both are `Business` records. `side` ("portfolio" | "client", missing = portfolio)
  picks the section; `group` is a free-text heading. All side logic is in `lib/sides.ts`.
- Lists: `/portfolio`, `/clients` (+ `/projects` under each), both rendered by
  `components/company-section.tsx`. Detail pages are shared: `/businesses/[id]`.
- Kind `person` is shown at `/contacts`. It is not the Clients section.
- Project health (`lib/health.ts`): updates live on the project as `updates`, newest first.
- Tasks: rules (sub-tasks, repeats, due-date sections) in `lib/tasks.ts`, one-line entry in `lib/quick-add.ts`.
- A sub-task is a task with a `parentId`. Always read them through `taskTree`, which survives missing parents and loops.
- `components/tasks/task-workspace.tsx` is the one task view for all tasks, a company and a project.
  Any page can open a task in the side panel with `useOpenTask()`; it sits in the address as `?task=id`.
- The app is light by default (`app/providers.tsx`).
- This repo is public. Never commit client names or records; load them through
  Settings, Import backup.

## CRM and what you see
- People are kind `person`, deals kind `deal`. History is `activities` on the record; `followUp` is a `YYYY-MM-DD` day.
- One screen, `components/crm/crm.tsx`, serves `/crm` and each company's CRM tab. Who to get back to: `lib/crm.ts`.
- `/api/import/hubspot` takes a pasted HubSpot service key, uses it for one request and never stores or logs it. Keep it so.
- Switched-off parts live in the user's metadata (`macrum_hidden`, `context/prefs-context.tsx`). Display only: never
  use it to decide who may see data. A new section in the menu needs a `part` in the sidebar and command menu.

## Secrets
- ALL Twenty/AI keys are SERVER-SIDE ONLY. Never use a `NEXT_PUBLIC_` prefix
  for a secret; only server code (`app/api/*`, server actions) may read them.
- `.env.local` is gitignored; `.env.example` holds variable NAMES only.
- `requireOwner` guards every route that spends AI credits or reads Twenty. Anyone can sign up,
  so a new route like that must call it first. Set `OWNER_EMAILS` before the keys.
- The Supabase URL and publishable key in `lib/supabase.ts` are public by design. A
  `service_role` or secret key must never be added.
