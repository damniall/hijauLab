# HijauLab 🌱

**Idea hijau, diuji bersama** (Green ideas, validated together)

HijauLab is a web app for Malaysian youth and micro-entrepreneurs. You **generate** sustainable business ideas with AI, then **validate** them with real community feedback (swipe votes and a 3-question micro-survey) before spending any money.

BIK 20803 Creativity and Innovation, Semester I 2026/2027, UTHM.
SDG 9 (Target 9.b), supported by SDG 12 and SDG 8.

- **Live app:** https://hijaulab.vercel.app
- **Pitch video:** https://youtu.be/FpYbEEGPC8o?si=Y3NR3OSZCxRz5N7I

## What you can do

| Step | Screen | What happens |
|---|---|---|
| 1 | Sign up / Onboarding | Email or Google login. Pick a role (founder, validator or both), state and interests. |
| 2 | Jana Idea (`/generate`) | Pick a waste stream and your constraints. Gemini suggests 5 ideas with Malaysian context (RM prices, local rules). Rework any idea with SCAMPER remix buttons. |
| 3 | Idea Board (`/ideas`) | Save, edit, shortlist, rank and archive ideas. |
| 4 | Concept Card Builder (`/concepts/new`) | Build a card: problem, solution, price range, impact, cover image and a mini circular canvas. Publish it. |
| 5 | Uji Bersama (`/validate`) | Validators swipe right (would buy) or left (not for me), then answer a micro-survey and can pre-register their interest. Share links and QR codes collect votes offline. |
| 6 | Insight dashboard + report (`/concepts/[id]`) | See the demand score, price willingness, audience by state and reasons. Once there are enough votes, generate an AI go / pivot / stop viability report. |

There is also an admin panel (`/admin`) for moderation, waste streams and platform statistics, a resource library and a BM/EN toggle.

| Extra | What it does |
|---|---|
| Impact estimate | Waste diverted (kg, or kWh for energy) and CO₂e avoided per year, from the would-buy votes and how often people said they would buy. The per-unit assumptions are shown on screen. |
| Validation certificate (`/concepts/[id]/certificate`) | A printable A4 certificate with the results, verdict, impact and a QR code. Use **Download PDF** and choose *Save as PDF*. |
| Leaderboard (`/leaderboard`) | Top validators this week and all time, plus this week's top-rated ideas. Only first names and initials are shown. |
| Badges and weekly challenges | Eight badges and three weekly challenges on the profile page, based on votes, surveys, comments, cards and reports. |
| Tanya HijauLab | A floating bilingual AI assistant for green-business questions (30 messages per user per hour). |
| Offline fallback | If every Gemini model is busy, the viability report is written from the vote numbers with fixed rules, and the assistant gives a built-in answer, so a demo never dead-ends. |

## Tech stack (all free tiers, RM0)

Next.js 16 (App Router, TypeScript), Tailwind CSS 4, Supabase (Postgres, Auth, Storage, RLS), Groq and Google Gemini via the Vercel AI SDK, Zod, Recharts, `qrcode`, and Vercel Hobby hosting.

## Run it locally

You need Node.js 20.9 or newer.

### 1. Create a Supabase project (free)

1. Go to [supabase.com](https://supabase.com) → **New project**.
2. Open **SQL Editor** and run each file in [`supabase/migrations/`](supabase/migrations) **in order**:
   - `0001_init.sql` (tables, RLS, functions, storage bucket)
   - `0002_seed_waste_streams.sql`
   - `0003_chat_and_impact.sql` (assistant rate limit, would-buy frequency for the impact estimate)
3. In **Authentication → Sign In / Providers → Email**, turn off **Confirm email** if you want instant sign-up during the demo. Leave it on to require email confirmation.
4. In **Project Settings → API**, copy the Project URL, the `anon` key and the `service_role` key.

### 2. Get a Gemini API key (free)

Open [Google AI Studio](https://aistudio.google.com/apikey) and create an API key. Free-tier data may be used by Google to improve its products, so the app never sends names or emails to Gemini.

### 3. Configure and start

```bash
npm install
cp .env.example .env.local   # then fill in the values
npm run dev                  # http://localhost:3000
```

| Variable | Where it is used |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Browser and server |
| `SUPABASE_SERVICE_ROLE_KEY` | Server only: admin panel, keep-alive cron, seed script |
| `GROQ_API_KEY` | Server only. Main AI provider (free, fast open models via Groq). Optional: without it the app uses Gemini only. |
| `GROQ_MODEL` | Comma-separated Groq models, default `openai/gpt-oss-120b,openai/gpt-oss-20b`. |
| `GOOGLE_GENERATIVE_AI_API_KEY` | Server only: Gemini, the backup provider |
| `GEMINI_MODEL` | Default `gemini-flash-latest`. Check the model names available in AI Studio. |
| `GEMINI_FALLBACK_MODEL` | Comma-separated list, default `gemini-flash-lite-latest,gemini-3.5-flash-lite,gemini-3-flash-preview`. Tried in order when the main model is overloaded (503), rate limited (429) or too slow, so a demo keeps working on the free tier. |
| `CRON_SECRET` | Any long random string. Protects `/api/cron/keep-alive`. |
| `NEXT_PUBLIC_SITE_URL` | Used in share links and QR codes, e.g. `https://hijaulab.vercel.app` |
| `MIN_VOTES` | Optional. Votes needed before the report unlocks (default 5). |
| `DEMO_PASSWORD` | Only for the seed script |

### 4. Seed demo data (recommended before presenting)

```bash
npm run seed:demo
```

This creates `demo.founder@hijaulab.test`, 40 validator accounts and 4 published concept cards with about 35 votes each, so the dashboard and report are never empty. Log in as `demo.founder@hijaulab.test` with your `DEMO_PASSWORD`. You can run the script again at any time: it deletes and recreates only `@hijaulab.test` accounts.

### 5. Make yourself an admin

Sign up in the app, then run this in the Supabase SQL editor:

```sql
update public.profiles set is_admin = true
where id = (select id from auth.users where email = 'you@example.com');
```

## Deploy to Vercel

1. Push this repo to a **public** GitHub repository.
2. In Vercel, **Add New → Project** and import the repo. Next.js is detected automatically.
3. Add every variable from `.env.local` (except `DEMO_PASSWORD`) for Production and Preview.
4. Deploy, then copy the live URL into `NEXT_PUBLIC_SITE_URL` and redeploy.
5. In Supabase → **Authentication → URL Configuration**, set the Site URL to your Vercel URL and add `https://<app>.vercel.app/**` as a redirect URL.
6. **Google login (optional):** create an OAuth client in Google Cloud Console with the redirect URI `https://<project>.supabase.co/auth/v1/callback`, then paste the client ID and secret into Supabase → Authentication → Providers → Google.

`vercel.json` runs `/api/cron/keep-alive` once a day, so the free Supabase project is not paused for inactivity.

## Security and privacy

- Row Level Security is on for every table. Column grants stop users from changing `is_admin`, `points`, `hidden` or `featured`.
- Founders never see who voted. Dashboard numbers come from the `concept_stats()` database function, which returns only anonymous aggregates.
- One vote per user per card (database unique constraint). You cannot vote on your own card.
- AI keys stay on the server. Each AI route requires login, validates input with Zod, and is limited to 10 requests per user per hour. Quota errors show a friendly message.
- The viability report's numbers (demand score, votes, median price) are computed in SQL. The AI writes only the explanation.
- The leaderboard reads everyone's votes on the server only and sends just counts, points and short names to the browser. Nobody can see who voted for what.

## Project structure

```
app/                 pages and API routes (App Router)
  api/ai/*           generate, remix, report (Gemini)
  api/cron/keep-alive
components/          UI components (swipe deck, charts, forms)
lib/ai/              llm.ts (only file that calls the AI SDK: Groq first, then Gemini), prompts.ts, fallback.ts (offline answers)
lib/impact.ts        impact estimate (assumptions per waste stream)
lib/server/gamification.ts  badges, weekly challenges, leaderboard
lib/actions/         server actions (ideas, concepts, votes, admin)
lib/supabase/        browser, server and service-role clients
lib/i18n/            BM / English dictionary
lib/validation/      Zod schemas
proxy.ts             session refresh and route protection (Next 16 "proxy", formerly middleware)
supabase/migrations/ SQL schema and seed
scripts/seed-demo.mjs demo data
```

## Scripts

```bash
npm run dev        # development server
npm run build      # production build (run before every push)
npm run lint
npm run typecheck
npm run seed:demo  # demo data
```

## Team

- MUHAMMAD FAREEZ DANIAL BIN MOHD ASHADI AZWAN: Leader, lead developer, UI/UX, validation module (AI ideation, backend, admin)
- ADIL NAFEEZ BIN MOHD NIZAM
- AHMED MOHAMED ELTAYEB ELFAKI
- MUHAMMAD AKRAM HAKIM BIN MOHD HANIFF

## Disclaimer

HijauLab is a student prototype. AI-generated ideas and reports are suggestions, not professional business or financial advice.
