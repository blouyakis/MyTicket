# MyTicket: notes for Claude Code

Read `AGENTS.md` too: it covers Expo SDK 58 rules (use `npx expo install`, fetch versioned docs, never edit `ios/`/`android/`).

## What this is

A mariner's credential and sea-time tracker: Expo Router app for iOS, Android and web, backed by Supabase. Ported from a single-file Claude artifact; keep behavior consistent with it unless asked.

## Rules that matter

- Business rules live in `src/lib/logic.ts` and are unit tested in `src/lib/logic.test.ts`. Change rules there, not in screens, and add a test.
  - Trip days: when both dates exist they decide the count, inclusive of first and last day (`tripDays`). Days entered by hand only count when a date is missing.
  - A trip's year comes from its dates, else its year-only field. Trips with neither show under every year filter, with a note.
  - "Expiring soon" uses each credential's `warnDays`, default 90 (`warnWindow`).
  - Vessel names match ignoring case and extra spaces (`vesselKey`).
- PDFs are built in `src/lib/pdfBuild.ts` (pure, testable in Node); `pdf.ts` fetches photos and hands the file over.
- Platform splits use file extensions: `authStorage.ts` (web) / `authStorage.native.ts`, `files.web.ts` / `files.ts`.
- Web ships as one JavaScript file: `app.json` sets expo-router `asyncRoutes: { web: false }`. With per-tab files, a page left open across a Vercel deploy asked for files the new deploy no longer has and went blank. The root `_layout.tsx` exports an `ErrorBoundary` (a Reload screen) so a failed screen never shows a white page.
- `metro.config.js` aliases `tslib` to its ES build; without it pdf-lib crashes the web bundle.
- Database changes go in a new file under `supabase/migrations/`, with row level security on every table.
- AI helpers: `supabase/functions/ai-helper/index.ts` (Deno, self-contained so it can be pasted into the dashboard) holds the Claude call and the per-user daily limit; the API key is a Supabase secret, never in the app. The app only fills forms (`src/lib/ai.ts`); Claude's answers are cleaned by `cleanCredentialFill` / `cleanTripFill` in `logic.ts`. `supabase/functions` is excluded from `tsc`; check it with `deno check`.
- UI copy: plain, short, mariner-friendly. Errors say what happened and what to do.

## Commands

- `npm test`: unit tests (Node test runner via tsx)
- `npm run test:integration`: privacy (row level security), storage and AI daily-limit tests in `tests/integration/`, against a local Supabase (`npx supabase start`; ports 553xx, set in `supabase/config.jsonc`). Add a test there when a migration adds a table, policy or function.
- `npm run typecheck`
- `npm run lint` (ESLint, eslint-config-expo) and `npm run format` (Prettier); CI runs both, plus `deno check` on the edge function
- `npx expo start`: dev server (needs `.env.local`; see README)
