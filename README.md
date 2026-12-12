# MyTicket

Credentials and sea time for working mariners, on iPhone, Android and the web.

MyTicket keeps a mariner's licenses, certificates and medical card in one list ordered by expiration date, warns before any of them lapse, stores a photo of each, and logs every trip so sea days add up per vessel, ready for each owner's sign-off. It grew out of the MyTicket Claude artifact built for CS6983 Project 1; this is the full app version.

## Features

|                     |                                                                                                                                                                                                                                                         |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Credentials**     | Add, edit and delete. Soonest expiration first, marked valid, expiring soon or expired. A Caution box and tab badge flag what needs attention. Filter by type. Each credential can have its own warning window (30 days to a year; 90 days by default). |
| **Photos**          | Take a photo or choose one; it's shrunk on the phone and kept in private storage only you can open. Save or share it from the credential.                                                                                                               |
| **Sea time**        | Log each trip with vessel, dates or just the number of days (and optionally the year), role and notes. Dates count the first and last day. Totals per vessel, filtered by year, with vessel names matched regardless of capitals and spaces.            |
| **Sign-off sheet**  | A PDF for one vessel's owner: every trip aboard, the total, and lines for name, signature and date.                                                                                                                                                     |
| **Summary**         | One page of current credentials and sea time to show a captain, copy into a message, or download as a PDF (with credential photos if you want them).                                                                                                    |
| **Accounts**        | Email and password sign-in. Your records follow you to any device.                                                                                                                                                                                      |
| **Import a backup** | On the Summary tab, bring in the `.json` backup saved from the MyTicket artifact: credentials, their photos, trips and your name. Records already in your account are skipped, so importing the same file twice is safe.                                |

| **Fill in from photo** | On the credential form, Claude reads the photo and fills in the name, type, number, dates and issuer. It's told never to guess a date or number. Filled fields are marked until you change them, and nothing saves until you press Save. Needs the AI helper set up (below). |
| **Just back from a trip?** | At the top of Sea time, describe a trip in your own words ("6 days on the Ocean Star as deckhand, Oct 5 to Oct 10") and Claude fills in the Log a trip form, using the vessel names you've already logged. If the days you typed don't match the dates, it says so; the dates decide. Needs the AI helper set up (below). |

Renewal steps, the artifact's third AI feature, isn't in this version yet.

## Stack

- **[Expo](https://docs.expo.dev) SDK 58** with React Native and **Expo Router**: one TypeScript codebase for iOS, Android and the web.
- **[Supabase](https://supabase.com)**: sign-in, a Postgres database with row level security, and a private storage bucket for photos.
- **pdf-lib** for the PDFs, so they look the same on every platform.

## Getting started

You'll need [Node.js](https://nodejs.org) (LTS), a free [Supabase](https://supabase.com) account, and for testing on your phone, the **Expo Go** app.

### 1. Install

```bash
git clone https://github.com/blouyakis/MyTicket.git
cd MyTicket
npm install
```

### 2. Create the Supabase project

1. In the [Supabase dashboard](https://supabase.com/dashboard), create a new project.
2. Open **SQL Editor** and run each file in [`supabase/migrations/`](supabase/migrations/) in order (paste its contents, then **Run**). Both are safe to run again.
   - [`20261209000000_myticket.sql`](supabase/migrations/20261209000000_myticket.sql) creates the tables, the security rules that keep each mariner's data private, and the photo bucket.
   - [`20261209010000_grants.sql`](supabase/migrations/20261209010000_grants.sql) lets signed-in users reach those tables. Newer Supabase projects don't grant this automatically; without it, every load and save fails with "permission denied".
3. Under **Authentication > Sign In / Providers > Email**, decide on email confirmation. With it on (the default), new accounts must click a link in their email before signing in. For quick testing you can turn it off.

### 3. Connect the app

Copy the example settings file and fill in your project's values from **Project Settings > API** (or the **Connect** button):

```bash
cp .env.example .env.local
```

```
EXPO_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-publishable-key
```

Use the **publishable (anon) key** only. Never put the secret or service-role key in the app. `.env.local` is ignored by git.

### 4. Run it

```bash
npx expo start
```

- **Phone:** scan the QR code with the Camera app (iPhone) or Expo Go (Android).
- **Web:** press `w`, or run `npm run web`.
- **Simulators:** press `i` for the iOS Simulator (Mac with Xcode) or `a` for an Android emulator.

If you change `.env.local`, restart with `npx expo start --clear`.

### 5. Set up the AI helper (optional)

Fill in from photo and Just back from a trip? call Claude through a Supabase Edge Function, [`supabase/functions/ai-helper`](supabase/functions/ai-helper/index.ts). The Claude API key stays on Supabase's servers and never ships in the app. Only signed-in users can use the helper, and each one gets 20 uses a day (change it with an `AI_DAILY_LIMIT` secret). Without this step the app works the same, and those two buttons say the helper isn't set up.

You'll need a Claude API key from the [Claude Console](https://platform.claude.com) (**API keys**). It bills your Console account per use.

In the Supabase dashboard:

1. **SQL Editor:** run [`20261210000000_ai_helper.sql`](supabase/migrations/20261210000000_ai_helper.sql). It adds the daily limit.
2. **Edge Functions > Secrets:** add `ANTHROPIC_API_KEY` with your key.
3. **Edge Functions > Deploy a new function > Via Editor:** name it `ai-helper`, replace the sample code with the contents of `supabase/functions/ai-helper/index.ts`, and deploy.
4. Open the function's **Details** and turn off its JWT verification switch, then save. The function checks sign-in itself, and the gateway's older check can turn away valid sign-ins on projects using Supabase's newer keys.

With the [Supabase CLI](https://supabase.com/docs/guides/cli) instead: `supabase secrets set ANTHROPIC_API_KEY=...`, then `supabase functions deploy ai-helper --no-verify-jwt`.

Photos sent to Fill in from photo go to Anthropic to be read. The function doesn't store them.

## Scripts

| Command                    | What it does                                                                                       |
| -------------------------- | -------------------------------------------------------------------------------------------------- |
| `npm start`                | Start the development server                                                                       |
| `npm run web`              | Open the web version                                                                               |
| `npm test`                 | Unit tests for the business rules and PDFs                                                         |
| `npm run test:integration` | Privacy and AI-limit tests against a local Supabase (run `npx supabase start` first; needs Docker) |
| `npm run typecheck`        | TypeScript check                                                                                   |
| `npm run lint`             | ESLint and Prettier                                                                                |
| `npm run build:web`        | Export the web app to `dist/` for hosting                                                          |

## Project layout

```
src/
  app/                    Screens (Expo Router: each file is a route)
    _layout.tsx           Fonts, providers, sign-in guard
    sign-in.tsx
    (tabs)/               Credentials, Sea time, Summary
    credential/[id].tsx   Credential detail
    credential/edit.tsx   Add or edit a credential
    trip/edit.tsx         Log or edit a trip
  components/             Header, buttons, fields, pickers, icons, the trip helper box
  lib/
    logic.ts              Business rules: statuses, day counts, totals, validation, checking AI fills (unit tested)
    ai.ts                 Calls the ai-helper function
    data.tsx              Sign-in and data sync with Supabase
    photos.ts             Picking, shrinking, uploading and showing photos
    pdfBuild.ts           Summary and sign-off PDFs (unit tested)
    pdf.ts, files*.ts     Saving or sharing files on each platform
    theme.ts              Nautical chart colors (light) and night chart (dark)
supabase/migrations/      Database schema and security rules
supabase/functions/       ai-helper: the Edge Function that calls Claude
```

## Publishing

- **Web:** `npm run build:web`, then host `dist/` on any static host (Netlify, Vercel, Cloudflare Pages, or EAS Hosting).
- **App stores:** use [EAS Build](https://docs.expo.dev/build/introduction/) (`npx eas-cli@latest build`) to build in the cloud without Xcode or Android Studio, then `eas submit`. You'll need an Apple Developer account for the App Store and a Google Play Console account for Google Play.
- Before publishing, replace the placeholder app icons in `assets/` and check `ios.bundleIdentifier` and `android.package` in `app.json`.

## Privacy

Every row is tied to the signed-in user, and Supabase row level security means the database itself refuses to show or change anyone else's records. Photos live in a private bucket under each user's own folder and are shown through links that expire after an hour. The AI helpers send a photo or a trip description to Anthropic only when you press their button.
