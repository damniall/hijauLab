import { format, type DictKey } from "@/lib/i18n/dictionaries";
import { Hand, Lightbulb } from "lucide-react";
import Link from "next/link";
import { StreamIcon } from "@/components/StreamIcon";
import { LiveIdeaCard, type LiveCounts } from "@/components/landing/LiveIdeaCard";
import { ConceptCardView, type CardData } from "@/components/ConceptCardView";
import { Reveal, ScrambleNumber, VerdictPicker, type Verdict } from "@/components/landing/Motion";
import { GsapScenes } from "@/components/landing/GsapScenes";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSession } from "@/lib/server/auth";
import { getT } from "@/lib/i18n/server";
import { toDeckCard } from "@/lib/cards";
import { estimateImpact, formatAmount } from "@/lib/impact";
import { FREQUENCIES, MIN_VOTES, type Frequency } from "@/lib/config";
import type { Concept, WasteStream } from "@/lib/types";

/** Fallback card when nothing is published yet, in the chosen language. */
function sampleCard(t: (key: DictKey) => string, streamName: string): CardData {
  return {
    title: t("land.sampleTitle"),
    image_url: null,
    problem: t("land.sampleProblem"),
    solution: t("land.sampleSolution"),
    price_min: 6,
    price_max: 10,
    impact: t("land.sampleImpact"),
    streamSlug: "used-cooking-oil",
    streamName,
  };
}

const SAMPLE_IDEAS: { slug: string; key: DictKey; price: string }[] = [
  { slug: "used-cooking-oil", key: "land.idea1", price: "RM6–10" },
  { slug: "textile", key: "land.idea2", price: "RM25–45" },
  { slug: "food", key: "land.idea3", price: "RM39–59" },
  { slug: "e-waste", key: "land.idea4", price: "RM12–20" },
  { slug: "agri-waste", key: "land.idea5", price: "RM8–15" },
];

const SCAMPER_CHIPS: DictKey[] = ["scamper.substitute", "scamper.combine", "scamper.adapt", "scamper.modify", "scamper.put_to_other_use", "scamper.eliminate", "scamper.reverse"];

/** Waste streams that orbit the hero phone (decorative). */
const ORBIT = ["food", "plastic", "textile", "e-waste", "agri-waste", "used-cooking-oil", "energy", "food"];

/** CSS-only phone frame used as the hero "product". */
function Phone({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`relative w-[min(16rem,70vw)] rounded-[2.8rem] border border-line bg-gradient-to-b from-zinc-700 to-zinc-900 p-[7px] shadow-[0_40px_100px_-30px_rgba(6,40,24,0.45)] ${className}`}>
      <div className="relative overflow-hidden rounded-[2.35rem] bg-canvas text-ink">
        <div className="absolute left-1/2 top-2 z-10 h-5 w-20 -translate-x-1/2 rounded-full bg-black" aria-hidden="true" />
        <div className="flex items-center justify-between px-5 pb-1 pt-2.5 text-[10px] font-semibold text-ink">
          <span>9:41</span>
          <span aria-hidden="true">●●● ▮</span>
        </div>
        <div className="px-3 pb-1 text-xs font-extrabold text-brand">🌱 HijauLab</div>
        <div className="h-[24rem] overflow-hidden px-3 pb-3 [&_p]:text-[11px] [&_h2]:text-base">{children}</div>
      </div>
    </div>
  );
}

/** Small uppercase label, used above every scene. */
function Eyebrow({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <p className={`text-xs font-semibold uppercase tracking-[0.25em] ${className}`}>{children}</p>;
}

export default async function LandingPage() {
  const { supabase, user } = await getSession();
  const { t, lang } = await getT();
  const [{ data: concepts }, { data: streams }] = await Promise.all([
    supabase
      .from("concepts")
      .select("*")
      .eq("published", true)
      .eq("hidden", false)
      .order("featured", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(3),
    supabase.from("waste_streams").select("*").eq("active", true),
  ]);
  const streamList = (streams ?? []) as WasteStream[];
  const featured = ((concepts ?? []) as Concept[]).map((c) => toDeckCard(c, streamList, lang));

  // Live vote totals for the featured public cards (counts only, never voter identity).
  const admin = createAdminClient();
  const counts = new Map<string, LiveCounts>(featured.map((c) => [c.id, { votes: 0, yes: 0 }]));
  let voteRows: { id: string; concept_id: string; would_buy: boolean }[] = [];
  if (featured.length > 0) {
    const { data } = await admin.from("votes").select("id, concept_id, would_buy").in("concept_id", featured.map((c) => c.id)).limit(5000);
    voteRows = (data ?? []) as typeof voteRows;
    for (const v of voteRows) {
      const c = counts.get(v.concept_id);
      if (c) {
        c.votes += 1;
        if (v.would_buy) c.yes += 1;
      }
    }
  }

  // The story's climax uses the best-validated featured card: real demand, median price and impact.
  const story = { pct: 73, votes: 33, median: 8, waste: 163, measure: "kg", title: "" };
  const best = featured
    .map((c) => ({ c, n: counts.get(c.id)! }))
    .filter((x) => x.n.votes > 0)
    .sort((a, b) => b.n.yes / b.n.votes - a.n.yes / a.n.votes)[0];
  if (best) {
    const rows = voteRows.filter((v) => v.concept_id === best.c.id);
    const yesIds = new Set(rows.filter((v) => v.would_buy).map((v) => v.id));
    const { data: answers } = await admin.from("survey_answers").select("vote_id, price_willing, frequency").in("vote_id", rows.map((v) => v.id)).limit(5000);
    const list = (answers ?? []) as { vote_id: string; price_willing: number | null; frequency: Frequency | null }[];
    const prices = list.map((a) => Number(a.price_willing)).filter((n) => Number.isFinite(n) && n > 0).sort((a, b) => a - b);
    const freq = Object.fromEntries(FREQUENCIES.map((f) => [f, 0])) as Record<Frequency, number>;
    for (const a of list) if (a.frequency && yesIds.has(a.vote_id)) freq[a.frequency] += 1;
    const impact = estimateImpact({ frequency: freq, frequency_yes: freq, total_votes: best.n.votes, yes_votes: best.n.yes }, best.c.streamSlug);
    story.pct = Math.round((100 * best.n.yes) / best.n.votes);
    story.votes = best.n.votes;
    story.median = prices.length ? prices[Math.floor((prices.length - 1) / 2)] : story.median;
    story.waste = Math.round(impact.amount);
    story.measure = impact.factor.measure;
    story.title = best.c.title;
  }
  const totalVotes = [...counts.values()].reduce((n, c) => n + c.votes, 0) || story.votes;

  const liveLabels = { live: t("land.live"), wouldBuy: t("land.wouldBuy"), votes: t("lb.votes"), firstVote: t("land.firstVote"), cta: t("land.voteCta") };
  const oil = streamList.find((s) => s.slug === "used-cooking-oil");
  const fallbackCard = sampleCard(t, oil ? (lang === "ms" ? oil.name_ms : oil.name_en) : "");
  const heroCard = featured[0] ?? fallbackCard;
  const swipeCard = featured[1] ?? featured[0] ?? fallbackCard;
  const startHref = user ? "/dashboard" : "/login";
  const problemWords = t("story.problem").split(" ");

  const verdicts: Verdict[] = [
    { key: "go", label: t("land.go"), desc: t("land.goD"), score: 73 },
    { key: "pivot", label: t("land.pivot"), desc: t("land.pivotD"), score: 48 },
    { key: "stop", label: t("land.stop"), desc: t("land.stopD"), score: 28 },
  ];

  return (
    <div data-gsap="story" className="landing-dark relative -mb-6 -mt-6 ml-[calc(50%-50vw)] w-screen bg-canvas text-ink">
      <GsapScenes />

      {/* Corner gauge (decorative): shown by GSAP only during the story scenes, counting up as you scroll. */}
      <div aria-hidden="true" data-gsap="hud" className="pointer-events-none invisible fixed bottom-6 left-6 z-20 hidden rounded-xl border border-line bg-surface/80 px-3 py-2 font-mono text-[11px] leading-5 text-muted backdrop-blur lg:block print:hidden">
        <p>
          {t("story.hudGreen")} <span data-hud="green" data-final="100" className="font-bold text-brand">100</span>%
        </p>
        <p>
          {t("story.hudWaste")} <span data-hud="waste" data-final={story.waste} className="font-bold text-ink">{formatAmount(story.waste)}</span> {story.measure}
        </p>
        <p>
          {t("story.hudVotes")} <span data-hud="votes" data-final={totalVotes} className="font-bold text-ink">{totalVotes}</span>
        </p>
      </div>

      {/* ---------- 1. Hero: three words, the product in orbit ---------- */}
      <section data-gsap="hero" className="relative isolate overflow-hidden px-4 pb-20 pt-14 sm:px-8 lg:flex lg:min-h-[min(calc(100svh-3.5rem),54rem)] lg:items-center lg:pt-10">
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_70%_40%,rgba(34,197,94,0.10),transparent_60%)]" />
        <div className="mx-auto grid w-full max-w-6xl items-center gap-14 lg:grid-cols-[1.1fr_0.9fr]">
          <div>
            <Eyebrow className="rise text-muted">{t("story.eyebrow")}</Eyebrow>
            <h1 className="mt-6 text-[clamp(3.6rem,10vw,8.5rem)] font-black leading-[0.86] tracking-[-0.06em] text-ink">
              <span className="rise block" style={{ animationDelay: "80ms" }}>{t("story.h1a")}</span>
              <span className="rise block" style={{ animationDelay: "200ms" }}>{t("story.h1b")}</span>
              <span className="rise block text-brand" style={{ animationDelay: "320ms" }}>{t("story.h1c")}</span>
            </h1>
            <p className="rise mt-8 max-w-md text-lg text-muted" style={{ animationDelay: "440ms" }}>{t("landing.hero")}</p>
            <div className="rise mt-8 flex flex-wrap gap-3" style={{ animationDelay: "540ms" }}>
              <Link href={startHref} className="rounded-full bg-brand px-7 py-3 text-base font-bold text-on-brand transition hover:bg-brand-dark">
                {t("landing.cta")} →
              </Link>
              <Link href="/validate" className="rounded-full border border-line-strong px-7 py-3 text-base font-bold text-ink transition hover:border-brand hover:text-brand">
                {t("landing.ctaSwipe")}
              </Link>
            </div>
          </div>

          <div className="relative flex justify-center py-10">
            {/* Orbit rings with the seven waste streams; pure CSS rotation (compositor only). */}
            <div aria-hidden="true" data-gsap="orbit" className="pointer-events-none absolute left-1/2 top-1/2 h-[34rem] w-[34rem] max-w-[120vw] -translate-x-1/2 -translate-y-1/2">
              <div className="absolute inset-0 rounded-full border border-line" />
              <div className="absolute inset-[12%] rounded-full border border-dashed border-line-strong/70" />
              <div className="orbit-spin absolute inset-0">
                {ORBIT.map((slug, i) => {
                  const angle = (i / ORBIT.length) * 2 * Math.PI;
                  return (
                    <span
                      key={i}
                      className="absolute flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-line bg-surface text-muted shadow-sm"
                      style={{ left: `${50 + 50 * Math.cos(angle)}%`, top: `${50 + 50 * Math.sin(angle)}%` }}
                    >
                      <StreamIcon slug={slug} className="orbit-counter h-4 w-4" />
                    </span>
                  );
                })}
              </div>
            </div>
            <div data-gsap="hero-phone" className="relative">
              <Phone>
                <ConceptCardView card={heroCard} />
              </Phone>
            </div>
          </div>
        </div>
        <p className="absolute bottom-6 left-1/2 hidden -translate-x-1/2 text-xs uppercase tracking-[0.3em] text-muted lg:block" aria-hidden="true">
          {t("land.scroll")} ↓
        </p>
      </section>

      {/* ---------- 2. The problem: words fill in as you scroll (readable without JS) ---------- */}
      <section data-gsap="manifesto" className="relative px-4 sm:px-8">
        <div data-gsap="manifesto-pin" className="mx-auto flex max-w-6xl flex-col justify-center py-24 lg:min-h-[calc(100svh-3.5rem)]">
          <Eyebrow className="text-muted">{t("story.problemLabel")}</Eyebrow>
          <p className="mt-6 max-w-4xl text-[clamp(1.75rem,4.2vw,3.4rem)] font-bold leading-[1.12] tracking-[-0.03em] text-ink">
            {problemWords.map((w, i) => (
              <span key={i} data-gsap="word">
                {w}{" "}
              </span>
            ))}
          </p>
        </div>
      </section>

      {/* ---------- 3. Generate ---------- */}
      <section aria-labelledby="gen" className="relative isolate overflow-hidden px-4 py-24 sm:px-8 sm:py-32">
        <div aria-hidden="true" data-gsap="blob" className="absolute -left-40 top-1/3 -z-10 h-[30rem] w-[30rem] rounded-full bg-zinc-400/15 blur-3xl" />
        <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-2">
          <Reveal>
            <Eyebrow className="text-muted">01 · {t("land.genKicker")}</Eyebrow>
            <p data-gsap="big" className="mt-2 text-[clamp(7rem,22vw,14rem)] font-black leading-[0.85] tracking-[-0.06em]">
              <ScrambleNumber value={5} />
            </p>
            <p className="text-sm uppercase tracking-[0.2em] text-muted">{t("land.genUnit")}</p>
            <h2 id="gen" className="mt-8 max-w-md text-4xl font-black leading-[1.02] tracking-[-0.04em] sm:text-5xl">{t("land.genTitle")}</h2>
            <p className="mt-5 max-w-md text-muted">{t("land.genBody")}</p>
          </Reveal>
          <ol className="space-y-3">
            {SAMPLE_IDEAS.map((idea, i) => (
              <li
                key={idea.key}
                data-gsap="row"
                className="flex items-center gap-4 rounded-2xl border border-line bg-surface p-4 transition hover:border-brand/60 hover:bg-surface-2"
                style={{ marginLeft: `${(i % 2) * 1.5}rem` }}
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-surface-2" aria-hidden="true">
                  <StreamIcon slug={idea.slug} className="h-5 w-5 text-ink" />
                </span>
                <span className="min-w-0 flex-1 font-semibold">{t(idea.key)}</span>
                <span className="shrink-0 rounded-full bg-surface-2 px-3 py-1 text-xs font-bold text-ink">{idea.price}</span>
              </li>
            ))}
            <li data-gsap="row" className="flex flex-wrap gap-2 pt-2" aria-label="SCAMPER">
              {SCAMPER_CHIPS.map((s) => (
                <span key={s} className="rounded-full border border-line px-3 py-1 text-xs text-muted">{t(s)}</span>
              ))}
            </li>
          </ol>
        </div>
      </section>

      {/* ---------- 4. Validate: held on screen while the card is swiped and votes count up ---------- */}
      <section aria-labelledby="val" className="relative isolate overflow-hidden px-4 sm:px-8">
        <div aria-hidden="true" data-gsap="blob" className="absolute right-[-10rem] top-1/4 -z-10 h-[34rem] w-[34rem] rounded-full bg-zinc-400/15 blur-3xl" />
        <div data-gsap="validate-pin" className="mx-auto grid max-w-6xl items-center gap-12 py-24 lg:min-h-[calc(100svh-3.5rem)] lg:grid-cols-2">
          <div className="order-2 flex justify-center lg:order-1">
            <div data-gsap="swipe" className="relative">
              <div className="absolute inset-0 translate-x-6 translate-y-4 rotate-6 rounded-2xl bg-surface-2" aria-hidden="true" />
              <div className="float-slow relative w-[min(20rem,80vw)] text-ink [&_p]:text-xs">
                <ConceptCardView card={swipeCard} />
                <span data-gsap="stamp" className="absolute left-4 top-4 -rotate-12 rounded-lg border-4 border-brand bg-white/95 px-3 py-1 text-xl font-black uppercase text-brand shadow-lg">
                  ✓ {t("land.wouldBuy")}
                </span>
              </div>
            </div>
          </div>
          <div className="order-1 lg:order-2 lg:text-right">
            <Eyebrow className="text-muted">02 · {t("land.valKicker")}</Eyebrow>
            <p className="mt-2 text-[clamp(7rem,22vw,14rem)] font-black leading-[0.85] tracking-[-0.06em] tabular-nums">
              <span data-gsap="vote-count" data-final={MIN_VOTES}>{MIN_VOTES}</span>
            </p>
            <p className="text-sm uppercase tracking-[0.2em] text-muted">{t("land.valUnit")}</p>
            <h2 id="val" className="mt-8 text-4xl font-black leading-[1.02] tracking-[-0.04em] sm:text-5xl lg:ml-auto lg:max-w-md">{t("land.valTitle")}</h2>
            <p className="mt-5 max-w-md text-muted lg:ml-auto">{t("land.valBody")}</p>
          </div>
        </div>
      </section>

      {/* ---------- 5. Climax: colour is the reward. Final (green) state is in the HTML. ---------- */}
      <section aria-labelledby="climax" className="relative isolate overflow-hidden">
        <div data-gsap="climax-pin" className="relative flex items-center px-4 py-24 sm:px-8 lg:min-h-[calc(100svh-3.5rem)]">
          <div aria-hidden="true" data-gsap="climax-flood" className="absolute inset-0 -z-10 bg-gradient-to-br from-brand via-emerald-600 to-lime-500" />
          <div data-gsap="climax-text" className="mx-auto grid w-full max-w-6xl items-center gap-12 text-white lg:grid-cols-[1.2fr_0.8fr]">
            <div>
              <Eyebrow className="opacity-80">03 · {t("story.climaxKicker")}</Eyebrow>
              <h2 id="climax" className="mt-4 text-[clamp(2.75rem,6.5vw,5.75rem)] font-black leading-[0.95] tracking-[-0.05em]">{t("story.climaxTitle")}</h2>
              <p className="mt-6 max-w-lg text-lg opacity-90">{format(t("story.climaxBody"), { p: story.pct, v: story.votes, m: story.median })}</p>
            </div>
            <div className="flex flex-col items-center text-center">
              {story.title && <p className="text-sm font-semibold opacity-80">{story.title}</p>}
              <p className="mt-2 text-[clamp(6rem,14vw,10rem)] font-black leading-none tracking-[-0.06em] tabular-nums">
                <span data-gsap="climax-pct" data-final={story.pct}>{story.pct}</span>%
              </p>
              <p className="text-xs uppercase tracking-[0.25em] opacity-80">{t("land.wouldBuy")}</p>
              <div className="mt-5 h-2 w-64 max-w-full overflow-hidden rounded-full bg-current/20">
                <div data-gsap="climax-bar" className="h-full origin-left rounded-full bg-current" style={{ width: `${story.pct}%` }} />
              </div>
              <span data-gsap="climax-stamp" className="mt-8 inline-block -rotate-6 rounded-xl border-4 border-current px-6 py-2 text-4xl font-black uppercase tracking-tight">
                {t("story.climaxStamp")}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- 6. Try the other verdicts ---------- */}
      <section aria-labelledby="dec" className="relative isolate px-4 py-24 sm:px-8 sm:py-32">
        <div className="mx-auto max-w-6xl">
          <Reveal className="mb-12 max-w-2xl">
            <Eyebrow className="text-muted">{t("story.tryVerdicts")}</Eyebrow>
            <h2 id="dec" className="mt-3 text-5xl font-black leading-[0.98] tracking-[-0.04em] sm:text-6xl">{t("land.decTitle")}</h2>
            <p className="mt-5 max-w-md text-muted">{t("land.decBody")}</p>
          </Reveal>
          <Reveal delay={100}>
            <VerdictPicker verdicts={verdicts} demandLabel={t("land.demand")} />
          </Reveal>
        </div>
      </section>

      {/* ---------- 7. Waste streams marquee ---------- */}
      {streamList.length > 0 && (
        <section aria-labelledby="streams" className="border-y border-line py-14">
          <h2 id="streams" className="mb-8 px-4 text-center text-2xl font-black tracking-[-0.03em] sm:text-4xl">{t("land.streams")}</h2>
          <div className="overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_10%,black_90%,transparent)]">
            <ul className="marquee flex w-max gap-4">
              {[...streamList, ...streamList].map((s, i) => (
                <li
                  key={`${s.id}-${i}`}
                  aria-hidden={i >= streamList.length ? true : undefined}
                  className="flex shrink-0 items-center gap-3 rounded-full border border-line bg-surface px-6 py-3 text-lg font-semibold"
                >
                  <StreamIcon slug={s.slug} className="h-5 w-5 text-brand" />
                  {lang === "ms" ? s.name_ms : s.name_en}
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* ---------- 8. Live ideas ---------- */}
      {featured.length > 0 && (
        <section aria-labelledby="featured" className="px-4 py-24 sm:px-8">
          <div className="mx-auto max-w-6xl">
            <Reveal>
              <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h2 id="featured" className="text-4xl font-black tracking-[-0.04em] sm:text-5xl">{t("landing.featured")}</h2>
                  <p className="mt-3 max-w-xl text-muted">{t("land.liveSub")}</p>
                </div>
                <Link href="/validate" className="rounded-full border border-line-strong px-5 py-2.5 text-sm font-bold text-ink transition hover:border-brand hover:text-brand">
                  {t("landing.ctaSwipe")} →
                </Link>
              </div>
            </Reveal>
            <ul className="grid gap-6 md:grid-cols-3">
              {featured.map((c) => (
                <li key={c.id}>
                  <div data-gsap="card" className="h-full">
                    <LiveIdeaCard card={c} counts={counts.get(c.id) ?? { votes: 0, yes: 0 }} labels={liveLabels} />
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* ---------- 9. Final CTA ---------- */}
      <section aria-labelledby="final" className="relative isolate overflow-hidden px-4 pb-16 pt-24 sm:px-8 sm:pt-32">
        <div aria-hidden="true" className="absolute bottom-[-14rem] left-1/2 -z-10 h-[30rem] w-[60rem] max-w-[180vw] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(34,197,94,0.35),transparent)] blur-2xl" />
        <div className="mx-auto max-w-6xl">
          <Reveal className="text-center">
            <h2 id="final" data-gsap="final-title" className="text-[clamp(3.5rem,13vw,9rem)] font-black leading-[0.9] tracking-[-0.06em]">{t("land.finalTitle")}</h2>
            <p className="mt-4 text-lg text-muted">{t("land.finalSub")}</p>
          </Reveal>
          <div className="mx-auto mt-12 grid max-w-3xl gap-4 sm:grid-cols-2">
            <div data-gsap="card">
              <Link href={startHref} className="group block h-full rounded-3xl border border-line bg-surface p-6 transition hover:border-brand/60 hover:bg-surface-2">
                <Lightbulb className="h-8 w-8 text-brand" aria-hidden="true" />
                <h3 className="mt-3 text-2xl font-black tracking-[-0.03em]">{t("land.founder")}</h3>
                <p className="mt-2 text-sm text-muted">{t("land.founderD")}</p>
                <span className="mt-5 inline-block font-bold text-brand transition group-hover:translate-x-1">{t("landing.cta")} →</span>
              </Link>
            </div>
            <div data-gsap="card">
              <Link href="/validate" className="group block h-full rounded-3xl border border-line bg-surface p-6 transition hover:border-brand/60 hover:bg-surface-2">
                <Hand className="h-8 w-8 text-brand" aria-hidden="true" />
                <h3 className="mt-3 text-2xl font-black tracking-[-0.03em]">{t("land.validator")}</h3>
                <p className="mt-2 text-sm text-muted">{t("land.validatorD")}</p>
                <span className="mt-5 inline-block font-bold text-brand transition group-hover:translate-x-1">{t("landing.ctaSwipe")} →</span>
              </Link>
            </div>
          </div>

          <ul className="mt-16 flex flex-wrap justify-center gap-2 text-xs" aria-label={t("common.sdgs")}>
            <li className="rounded-full border border-orange-400/40 px-3 py-1 font-semibold text-orange-700">{t("common.sdg9")}</li>
            <li className="rounded-full border border-yellow-400/40 px-3 py-1 font-semibold text-yellow-700">{t("common.sdg12")}</li>
            <li className="rounded-full border border-rose-400/40 px-3 py-1 font-semibold text-rose-700">{t("common.sdg8")}</li>
          </ul>

          <footer className="mt-12 border-t border-line pt-6 text-center text-xs text-muted">
            <p className="italic text-brand">{t("taglineMs")}</p>
            <p className="mt-1">{t("common.footer")}</p>
            <p className="mt-1">
              <Link href="/resources" className="underline hover:text-ink">{t("nav.resources")}</Link>
            </p>
          </footer>
        </div>
      </section>
    </div>
  );
}
