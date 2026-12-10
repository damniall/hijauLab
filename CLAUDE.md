@AGENTS.md

# HijauLab

AI-assisted web app (PWA) for ideating and validating sustainable business ideas in Malaysia. Student project for BIK 20803 Creativity and Innovation (UTHM). Final submission: Week 13, 14 to 18 December 2026. Setup, deploy and feature list: [README.md](README.md).

Flow: Jana Idea (AI ideas from a waste stream) → Idea Board → Concept Card → Uji Bersama (swipe votes + 3-question survey) → insight dashboard, impact estimate, viability report (go / pivot / stop), PDF certificate. Plus leaderboard, badges, "Tanya HijauLab" assistant and an admin panel.

## Commands (Windows)

`npm` is often not on PATH in these shells. Call the tools through Node directly:

```bash
export PATH="/c/Program Files/nodejs:$PATH"
node node_modules/typescript/bin/tsc --noEmit          # typecheck
node node_modules/eslint/bin/eslint.js .               # lint
node node_modules/next/dist/bin/next build             # production build
node node_modules/next/dist/bin/next dev -p 3000       # dev server
node node_modules/next/dist/bin/next typegen           # after adding a route (PageProps<"/..."> types)
node --env-file=.env.local scripts/seed-demo.mjs       # demo data (demo.founder@hijaulab.test / DEMO_PASSWORD)
```

Run typecheck, lint and build before every commit. `MIN_VOTES` defaults to 5 in dev and 30 in production.

## Conventions

- **Colours:** light green theme from tokens in [app/globals.css](app/globals.css), used everywhere including the landing page: `bg-canvas`, `bg-surface`, `bg-surface-2`, `border-line`, `border-line-strong`, `bg-track`, `text-ink`, `text-muted`, `brand`, `brand-dark`, `brand-light`, `text-on-brand` (text on green buttons). To retheme, change the token values, not the pages. Don't hard-code `bg-white`, `gray-*`, `text-white` or hex colours in pages. Exceptions: white text on dark chips over card covers, and the printable certificate. Use dark shades (700/800/900) for red, amber and status text so it stays readable.
- **Logo:** the leaf-H mark ([components/BrandMark.tsx](components/BrandMark.tsx), SVG with mask cut-outs) plus the two-tone wordmark (`font-brand`: Urbanist 800; `wm-a` "Hijau" #066b35, `wm-b` "Lab" #43c75a). On dark backgrounds the bars and "Hijau" turn light (`--mark-bar`/`--mark-leaf` in the header CSS). Used in the header, `Logo` (login), the certificate header and the app icons ([lib/brand-icon.tsx](lib/brand-icon.tsx)).
- **No emoji in the UI.** Use `lucide-react` icons instead; waste streams use `<StreamIcon slug=... />` (the `icon` column in `waste_streams` is no longer shown). AI prompts tell the model not to use emoji.
- **Text:** every user-facing string goes through [lib/i18n/dictionaries.ts](lib/i18n/dictionaries.ts) in both `en` and `ms` (the `Dict` type makes a missing Malay key a type error). That includes aria-labels, placeholders, alt text, chart labels and tooltips, and page titles (use `generateMetadata` with `getT()`). Client components use `useT()`; server components use `getT()`. Server actions and API routes return messages via `msg("err.*")` and `zodMsg(error)` from [lib/server/messages.ts](lib/server/messages.ts). Zod custom messages are dictionary keys (`"err.*"`). Stored values (budgets sent to the AI, interests) stay in English; only their labels are translated. Dates use `ms-MY` or `en-MY` to match the language. User and AI content is stored in whichever language it was written in.
- **AI:** [lib/ai/llm.ts](lib/ai/llm.ts) is the only file that calls the AI SDK. Model chain: Groq (`GROQ_MODEL`, default gpt-oss-120b then gpt-oss-20b) when `GROQ_API_KEY` is set, then Gemini (`GEMINI_MODEL`, then `GEMINI_FALLBACK_MODEL`). Calls are hedged: if a model hasn't answered after 12 s (7 s for chat), the next one starts in parallel and the first success wins. Any model error moves on to the next model. Groq models run with strict JSON and low reasoning effort (Groq no longer offers Llama chat models; qwen3.8 failed strict JSON in testing). Models without schema support use JSON mode with the Zod schema spelled out in the prompt. Every AI route goes through `aiGuard()` (login + per-user hourly limit). When every model fails, the report uses `ruleBasedReport()` and chat uses `fallbackChatReply()` ([lib/ai/fallback.ts](lib/ai/fallback.ts)). The demo must never dead-end.
- **Numbers are never AI-made:** demand score, votes and prices come from the `concept_stats()` SQL function. Impact comes from [lib/impact.ts](lib/impact.ts), with its assumptions shown on screen. The AI only explains them.
- **Privacy:** the service-role client ([lib/supabase/admin.ts](lib/supabase/admin.ts)) is server-only. The leaderboard and gamification code may return only counts, points and short names (`displayName()`), never who voted for what.
- **Landing page (award-style scroll story):** nine scenes. 1) the scroll film ([components/scroll-film/](components/scroll-film)): a 760vh section with a sticky stage of three scrubbed clips (aerial → rows → one sunflower, `public/media/`, Pexels free licence) and then a three.js root system; `trash. test. thrive.` shows over the first frame and fades by 9% progress, then three headlines swap with an underline-then-rise reveal (TitleReveal). The timeline numbers come from the prototype hand-off; keep them, except the aerial and rows zoom, which is lower so the low-resolution clips stay sharp. Posters show at once and the clips stream in as blobs with an MB progress line (never a blocking loader); Save-Data keeps posters only. Reduced motion still scrubs but drops grain and parallax and keeps the flower paused. The short CSS blur on the rows/flower clips (only while a transition runs) is the one allowed exception to the blur rule below; 2) the problem, words filling in; 3) how it works, with a rotating voxel sphere (canvas 2D); 4) a horizontal reel of live ideas; 5) a validate deck swiped card by card; 6) the verdict, where the WebGL bloom turns grey into green (colour is the reward); 7) real survey answers orbiting a ring; 8) live stats; 9) `Let's test it.`. Dark scenes use `data-tone="dark"`; the header follows them. `three` loads only in RootsCanvas, after `requestIdleCallback`. [components/landing/ShaderCanvas.tsx](components/landing/ShaderCanvas.tsx) renders at 30-60% resolution, pauses off-screen, lower their resolution on slow frames, and show still frames on software renderers or for reduced motion. [components/landing/VoxelSphere.tsx](components/landing/VoxelSphere.tsx) also pauses off-screen. Choreography is in [components/landing/GsapScenes.tsx](components/landing/GsapScenes.tsx) (`data-gsap="..."`). Pins are desktop-only (`gsap.matchMedia`). Load `gsap` and `gsap/ScrollTrigger` dynamically after `requestIdleCallback`; skip everything for reduced motion; animate transform/opacity plus a few text colours; never hide the hero heading (LCP); and keep the **final state in the HTML** (real numbers, all steps visible, green verdict). **No CSS blur filters on large areas** (`blur-3xl`, `backdrop-blur` on big or sticky elements): they repaint on every frame and made scrolling slow. Use radial gradients for soft glows. Don't use `force3D` in `gsap.defaults`. Don't put `data-gsap` on an element with a CSS transform animation; wrap it. The landing root must not use CSS `transform` (it breaks `position: fixed` and pinning). After deleting `.next` (OneDrive sometimes locks it), run `next typegen` before `tsc`.
- **Header (all pages):** a bar of pills ([components/Header.tsx](components/Header.tsx), [components/HeaderShell.tsx](components/HeaderShell.tsx) with the scroll logic in [components/scroll-film/useScrollEvents.ts](components/scroll-film/useScrollEvents.ts), styles under "Header" in globals.css). It never slides away: past 10px it gets a tint (`data-glass`); on desktop, 80px of scrolling down folds every pill except the logo, the current page and the account buttons (`data-collapsed`), and 30px up unfolds it. The same switch insets a cream viewport frame (`.view-frame`, a fixed box with a 100vmax shadow) by 6px with 8px corners. All motion is CSS transitions. The bar is frosted glass (tint + `backdrop-filter: blur(14px)`) with glass pills; that blur is the one allowed exception to the no-blur rule because the bar is a thin strip. On the landing page the hero starts under the floating bar (`-mt-20`, film trigger at `top top`).
- **Smooth scrolling:** Lenis ([components/scroll-film/SmoothScroll.tsx](components/scroll-film/SmoothScroll.tsx)), duration 1.4, driven by the GSAP ticker (`lagSmoothing(0)`, `ScrollTrigger.update` on every Lenis scroll), loaded after idle, mouse and trackpad only, off for reduced motion. It scrolls the window, so native scroll listeners and ScrollTrigger work unchanged. Inner scroll areas need `data-lenis-prevent` (dialogs and `role="dialog"` are skipped automatically).
- **Pitch video:** Mux ([components/landing/PitchVideo.tsx](components/landing/PitchVideo.tsx)), shown on the hero only when `NEXT_PUBLIC_MUX_PLAYBACK_ID` is set. The player loads only when the video is opened, with Mux tracking and cookies off. The free Mux plan shows a small Mux badge; adding a card removes it.
- **Charts:** use the Recharts `responsive` prop with `style={{ width: "100%", height: "100%" }}`. `ResponsiveContainer` rendered the charts tiny.
- **Lint:** only `console.error` is allowed. React-hooks rules forbid writing to refs during render.

## Database

Supabase (Postgres, Auth, RLS). Migrations are in [supabase/migrations/](supabase/migrations), numbered and safe to re-run. There is no Supabase connector for this project's account, so the user pastes each new migration into the SQL Editor. Say so whenever you add one, and keep the code working before it runs (for example, `frequency_yes` is optional in `ConceptStats`).

## Deploy and repo

- Hosted on Vercel from GitHub `damniall/hijauLab` (`main`). Env vars are in [.env.example](.env.example). Never commit `.env.local`.
- The repo stays **private** until the final submission step; making it public is the last task.
- Do not copy code from other repos without a licence. Reimplement ideas in our own code.

## Verifying UI

Pages need a Supabase session. To screenshot signed-in pages, sign in with `@supabase/ssr` in a temporary Node script under `scripts/`, set the cookies over the Chrome DevTools Protocol (`chrome --headless=new --remote-debugging-port`), and capture. Delete the script afterwards. Use `--force-prefers-reduced-motion` so scroll-reveal sections are visible. Headless windows can't go narrower than about 500 px, so test 390 px mobile inside an iframe.
