import { format, type DictKey } from "@/lib/i18n/dictionaries";
import { Hand, Lightbulb } from "lucide-react";
import Link from "next/link";
import { StreamIcon } from "@/components/StreamIcon";
import { LiveIdeaCard, type LiveCounts } from "@/components/landing/LiveIdeaCard";
import { ConceptCardView, type CardData } from "@/components/ConceptCardView";
import { GsapScenes } from "@/components/landing/GsapScenes";
import { ShaderCanvas } from "@/components/landing/ShaderCanvas";
import { FieldDive } from "@/components/landing/FieldDive";
import { PitchVideo } from "@/components/landing/PitchVideo";
import { VoxelSphere } from "@/components/landing/VoxelSphere";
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

const STEPS: { title: DictKey; desc: DictKey }[] = [
  { title: "landing.step1", desc: "landing.step1d" },
  { title: "landing.step2", desc: "landing.step2d" },
  { title: "landing.step3", desc: "landing.step3d" },
];
/** Glow colour behind the reel per waste stream (radial gradient, no blur filter). */
const GLOW: Record<string, string> = {
  food: "#84cc16",
  plastic: "#22d3ee",
  textile: "#2dd4bf",
  "e-waste": "#14b8a6",
  "agri-waste": "#eab308",
  "used-cooking-oil": "#f59e0b",
  energy: "#facc15",
};
const FALLBACK_QUOTES = ["Murah dan mesra alam", "I'd buy it as a gift", "Good price for students"];

/** Small uppercase label above every scene. */
function Eyebrow({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <p className={`text-[11px] font-semibold uppercase tracking-[0.28em] ${className}`}>{children}</p>;
}

/** Words of a quote laid around a ring (decorative; the quote is also shown as text). */
function QuoteRing({ text, index }: { text: string; index: number }) {
  // Repeat short quotes so the ring is evenly filled.
  const base = text.split(/\s+/).filter(Boolean);
  const words: string[] = [];
  while (words.length < 14 && base.length) words.push(...base, "·");
  words.length = Math.min(words.length, 16);
  return (
    <div data-gsap="quote-ring" data-index={index} aria-hidden="true" className={`absolute inset-0 ${index === 0 ? "" : "opacity-0"}`}>
      <div className="orbit-spin absolute inset-0">
        {words.map((w, i) => (
          <span
            key={i}
            className="absolute left-1/2 top-1/2 origin-center text-sm font-semibold uppercase tracking-[0.2em] text-ink"
            style={{ transform: `translate(-50%, -50%) rotate(${(i / words.length) * 360}deg) translateY(-11.5rem)` }}
          >
            {w}
          </span>
        ))}
      </div>
    </div>
  );
}

export default async function LandingPage() {
  const { supabase, user } = await getSession();
  const { t, lang } = await getT();
  const admin = createAdminClient();
  const head = { count: "exact" as const, head: true };
  const [{ data: concepts }, { data: streams }, people, ideas, allVotes] = await Promise.all([
    supabase.from("concepts").select("*").eq("published", true).eq("hidden", false).order("featured", { ascending: false }).order("created_at", { ascending: false }).limit(4),
    supabase.from("waste_streams").select("*").eq("active", true),
    admin.from("profiles").select("id", head),
    admin.from("ideas").select("id", head),
    admin.from("votes").select("id", head),
  ]);
  const streamList = (streams ?? []) as WasteStream[];
  const featured = ((concepts ?? []) as Concept[]).map((c) => toDeckCard(c, streamList, lang));

  // Live vote totals for the featured public cards (counts only, never voter identity).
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

  // Verdict scene: the best-validated featured card, with real demand, median price and impact.
  const story = { pct: 73, votes: 33, median: 8, waste: 163, measure: "kg", title: "" };
  let quotes: string[] = [];
  const best = featured
    .map((c) => ({ c, n: counts.get(c.id)! }))
    .filter((x) => x.n.votes > 0)
    .sort((a, b) => b.n.yes / b.n.votes - a.n.yes / a.n.votes)[0];
  if (voteRows.length) {
    const { data: answers } = await admin.from("survey_answers").select("vote_id, price_willing, frequency, reason").in("vote_id", voteRows.map((v) => v.id)).limit(5000);
    const list = (answers ?? []) as { vote_id: string; price_willing: number | null; frequency: Frequency | null; reason: string | null }[];
    // Anonymous survey reasons for the quote ring: short, distinct, no names.
    quotes = [...new Set(list.map((a) => (a.reason ?? "").trim()).filter((r) => r.length >= 12 && r.length <= 80))].slice(0, 3);
    if (best) {
      const rows = new Map(voteRows.filter((v) => v.concept_id === best.c.id).map((v) => [v.id, v]));
      const mine = list.filter((a) => rows.has(a.vote_id));
      const prices = mine.map((a) => Number(a.price_willing)).filter((n) => Number.isFinite(n) && n > 0).sort((a, b) => a - b);
      const freq = Object.fromEntries(FREQUENCIES.map((f) => [f, 0])) as Record<Frequency, number>;
      for (const a of mine) if (a.frequency && rows.get(a.vote_id)?.would_buy) freq[a.frequency] += 1;
      const impact = estimateImpact({ frequency: freq, frequency_yes: freq, total_votes: best.n.votes, yes_votes: best.n.yes }, best.c.streamSlug);
      story.pct = Math.round((100 * best.n.yes) / best.n.votes);
      story.votes = best.n.votes;
      story.median = prices.length ? prices[Math.floor((prices.length - 1) / 2)] : story.median;
      story.waste = Math.round(impact.amount);
      story.measure = impact.factor.measure;
      story.title = best.c.title;
    }
  }
  if (quotes.length === 0) quotes = FALLBACK_QUOTES;

  const liveLabels = { live: t("land.live"), wouldBuy: t("land.wouldBuy"), votes: t("lb.votes"), firstVote: t("land.firstVote"), cta: t("land.voteCta") };
  const oil = streamList.find((s) => s.slug === "used-cooking-oil");
  const fallbackCard = sampleCard(t, oil ? (lang === "ms" ? oil.name_ms : oil.name_en) : "");
  const deck = (featured.length ? featured : [fallbackCard]).slice(0, 3);
  const reel = featured.length ? featured : [];
  const startHref = user ? "/generate" : "/login";
  const muxId = process.env.NEXT_PUBLIC_MUX_PLAYBACK_ID?.trim() ?? "";
  const problemWords = t("story.problem").split(" ");
  const stats = [
    { n: people.count ?? 0, label: t("x.statsPeople") },
    { n: ideas.count ?? 0, label: t("x.statsIdeas") },
    { n: allVotes.count ?? 0, label: t("x.statsVotes") },
    { n: streamList.length, label: t("x.statsStreams") },
  ];

  return (
    <div data-gsap="story" className="landing-dark relative -mb-6 -mt-20 ml-[calc(50%-50vw)] w-screen bg-canvas text-ink">
      <GsapScenes />

      {/* ====== 1. HERO: dark, 3D camera dive (field -> plant -> roots), HUD ====== */}
      <section data-tone="dark" data-gsap="hero" className="relative isolate overflow-hidden bg-[#0a120f] text-white">
        <div data-gsap="hero-pin" className="relative flex min-h-svh items-end px-5 pb-16 pt-32 sm:px-10 lg:items-center lg:pb-10">
          {/* CSS fallback behind the canvas (no WebGL / before it loads) */}
          <div aria-hidden="true" className="absolute inset-0 -z-20 bg-[radial-gradient(ellipse_at_65%_30%,rgba(226,185,74,0.35),transparent_60%),linear-gradient(to_bottom,#6d6436,#2f341f)]" />
          <FieldDive className="absolute inset-0 -z-10 h-full w-full" />
          <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-t from-[#0a120f]/80 via-transparent to-transparent lg:bg-gradient-to-r lg:from-[#0a120f]/75 lg:via-[#0a120f]/20" />

          <div aria-hidden="true" className="absolute right-5 top-24 hidden text-right font-mono text-[11px] leading-5 text-white/50 sm:block sm:right-10">
            <p>{t("x.hudStage")} <span data-gsap="hud-stage" className="font-bold text-white">01</span> / 06</p>
            <p>{t("x.hudStreams")} <span className="font-bold text-white">{streamList.length || 7}</span></p>
            <p>{t("x.hudSpend")} <span className="font-bold text-white">RM0</span></p>
          </div>

          {/* Desktop dive: headlines swap (rule draws, text rises, settles) as the camera moves. */}
          <div data-gsap="dive-overlay" aria-hidden="true" className="pointer-events-none invisible absolute inset-x-0 bottom-0 hidden items-end justify-between gap-6 px-10 pb-28 lg:flex">
            <div>
              <p className="flex items-center gap-2.5 font-mono text-xs uppercase tracking-[0.05em] text-white/80">
                <span className="h-2 w-2 rounded-[1px] bg-[#4ade80]" />
                {t("dive.eyebrow")}
              </p>
              <div className="relative mt-3 h-[clamp(52px,6vw,110px)] w-[60vw]">
                {[t("dive.h1"), t("dive.h2"), t("dive.h3")].map((h) => (
                  <p key={h} data-gsap="dive-head" className="absolute bottom-0 left-0 whitespace-nowrap text-[clamp(44px,5.2vw,96px)] font-medium leading-[0.95] tracking-[-0.035em]">
                    <span className="dive-ln relative inline-block overflow-hidden pb-[0.1em]">
                      <span className="dive-tx inline-block">{h}</span>
                      <span className="dive-rule absolute inset-x-0 bottom-[0.05em] h-0.5 bg-white" />
                    </span>
                  </p>
                ))}
              </div>
            </div>
            <div className="relative min-h-40 w-[300px]">
              {[
                { c: t("dive.c1") },
                { c: t("dive.c2"), href: startHref, label: t("landing.cta") },
                { c: t("dive.c3"), href: "/validate", label: t("nav.validate") },
              ].map((cap) => (
                <div key={cap.c} data-gsap="dive-cap" className="absolute bottom-0 right-0 w-full opacity-0">
                  <p className="mb-4 text-sm leading-snug text-white/85">{cap.c}</p>
                  {cap.href && (
                    <Link href={cap.href} tabIndex={-1} className="block rounded-[3px] bg-[#4ade80] py-4 text-center text-sm font-bold text-[#0a120f] transition hover:bg-white">
                      {cap.label}
                    </Link>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Pitch video (Mux): only shown once NEXT_PUBLIC_MUX_PLAYBACK_ID is set. */}
          {muxId && (
            <div data-gsap="hero-copy" className="absolute bottom-12 right-10 z-10 hidden lg:block">
              <PitchVideo playbackId={muxId} variant="card" />
            </div>
          )}

          <div data-gsap="hero-copy" className="relative w-full max-w-6xl">
            <Eyebrow className="rise text-white/55">{t("x.eyebrow")}</Eyebrow>
            <h1 className="mt-6 text-[clamp(4.2rem,13vw,10.5rem)] font-black leading-[0.84] tracking-[-0.065em]">
              <span className="rise block" style={{ animationDelay: "80ms" }}>{t("x.h1a")}</span>
              <span className="rise block" style={{ animationDelay: "200ms" }}>{t("x.h1b")}</span>
              <span className="rise block text-[#4ade80]" style={{ animationDelay: "320ms" }}>{t("x.h1c")}</span>
            </h1>
            <p className="rise mt-8 max-w-md text-base text-white/65 sm:text-lg" style={{ animationDelay: "440ms" }}>{t("x.sub")}</p>
            <div className="rise mt-8 flex flex-wrap gap-3" style={{ animationDelay: "540ms" }}>
              <Link href={startHref} className="rounded-full bg-white px-7 py-3 text-base font-bold text-[#0a120f] transition hover:bg-[#4ade80]">
                {t("landing.cta")} →
              </Link>
              <Link href="/validate" className="rounded-full border border-white/25 px-7 py-3 text-base font-bold text-white transition hover:border-white">
                {t("landing.ctaSwipe")}
              </Link>
              {muxId && (
                <span className="lg:hidden">
                  <PitchVideo playbackId={muxId} variant="button" />
                </span>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ====== 2. THE PROBLEM: dark, words fill in ====== */}
      <section data-tone="dark" className="relative bg-[#0a120f] px-5 text-white sm:px-10">
        <div data-gsap="manifesto-pin" className="mx-auto flex max-w-6xl flex-col justify-center py-28 lg:min-h-[calc(100svh-3.5rem)]">
          <Eyebrow className="text-white/45">{t("story.problemLabel")}</Eyebrow>
          <p className="mt-8 max-w-5xl text-[clamp(1.9rem,4.6vw,3.9rem)] font-bold leading-[1.08] tracking-[-0.035em]">
            {problemWords.map((w, i) => (
              <span key={i} data-gsap="word">
                {w}{" "}
              </span>
            ))}
          </p>
        </div>
      </section>

      {/* ====== 3. HOW IT WORKS: paper, voxel sphere + steps ====== */}
      <section className="relative overflow-hidden bg-canvas px-5 sm:px-10">
        <div data-gsap="process-pin" className="mx-auto grid max-w-6xl items-center gap-10 py-24 lg:min-h-[calc(100svh-3.5rem)] lg:grid-cols-[0.9fr_1.1fr]">
          <div>
            <Eyebrow className="text-muted">{t("x.processEyebrow")}</Eyebrow>
            <h2 className="mt-4 max-w-md text-[clamp(2.2rem,4.4vw,3.6rem)] font-black leading-[1] tracking-[-0.045em]">{t("x.processTitle")}</h2>
            <ol className="mt-10 border-t border-line">
              {STEPS.map((s, i) => (
                <li key={s.title} data-gsap="step" className="grid grid-cols-[3rem_1fr] gap-2 border-b border-line py-5 text-ink">
                  <span className="font-mono text-xs text-muted">0{i + 1}</span>
                  <span>
                    <span className="block text-2xl font-black tracking-[-0.03em]">{t(s.title)}</span>
                    <span className="mt-1 block text-sm text-muted">{t(s.desc)}</span>
                  </span>
                </li>
              ))}
            </ol>
          </div>
          <div className="relative">
            <VoxelSphere className="aspect-square w-full" />
            <p aria-hidden="true" className="absolute bottom-2 right-2 font-mono text-[10px] text-muted">{format(t("x.cubes"), { n: 620 })}</p>
          </div>
        </div>
      </section>

      {/* ====== 4. REEL: live ideas, horizontal, blurred glow behind ====== */}
      {reel.length > 0 && (
        <section data-tone="dark" aria-labelledby="reel" className="relative overflow-hidden bg-[#0a120f] text-white">
          <div data-gsap="reel-pin" className="relative flex min-h-[calc(100svh-3.5rem)] flex-col justify-center py-20">
            <div aria-hidden="true" className="absolute inset-0">
              {reel.map((c, i) => (
                <div
                  key={c.id}
                  data-gsap="reel-glow"
                  className={`absolute inset-0 ${i === 0 ? "opacity-50" : "opacity-0"}`}
                  style={{ background: `radial-gradient(55% 65% at 50% 60%, ${GLOW[c.streamSlug ?? ""] ?? "#22c55e"}, transparent 75%)` }}
                />
              ))}
              <div className="absolute inset-0 bg-[#0a120f]/55" />
            </div>
            <div className="relative mx-auto mb-10 flex w-full max-w-6xl items-end justify-between gap-6 px-5 sm:px-10">
              <div>
                <Eyebrow className="text-white/50">{t("x.reelEyebrow")}</Eyebrow>
                <h2 id="reel" className="mt-3 text-[clamp(2.4rem,5vw,4.5rem)] font-black leading-[0.95] tracking-[-0.05em]">{t("landing.featured")}</h2>
              </div>
              <p className="font-mono text-sm text-white/60" aria-hidden="true">
                <span data-gsap="reel-index" className="font-bold text-white">01</span> — {String(reel.length).padStart(2, "0")}
              </p>
            </div>
            <div className="relative overflow-x-auto [scrollbar-width:none] lg:overflow-visible">
              <ul data-gsap="reel-track" className="flex w-max gap-6 px-5 pb-4 sm:px-10 lg:pl-[max(2.5rem,calc((100vw-72rem)/2+2.5rem))]">
                {reel.map((c) => (
                  <li key={c.id} className="w-[min(22rem,80vw)] shrink-0 text-ink">
                    <LiveIdeaCard card={c} counts={counts.get(c.id) ?? { votes: 0, yes: 0 }} labels={liveLabels} />
                  </li>
                ))}
                <li className="flex w-[min(18rem,70vw)] shrink-0 items-center">
                  <Link href="/validate" className="text-3xl font-black tracking-[-0.04em] text-white underline-offset-8 hover:underline">{t("landing.ctaSwipe")} →</Link>
                </li>
              </ul>
            </div>
          </div>
        </section>
      )}

      {/* ====== 5. VALIDATE: cards swiped off one by one, votes count up ====== */}
      <section aria-labelledby="val" className="relative overflow-hidden bg-canvas px-5 sm:px-10">
        <div data-gsap="validate-pin" className="mx-auto grid max-w-6xl items-center gap-12 py-24 lg:min-h-[calc(100svh-3.5rem)] lg:grid-cols-2">
          <div className="relative order-2 mx-auto h-[30rem] w-[min(20rem,82vw)] lg:order-1">
            {deck.map((c, i) => (
              <div
                key={i}
                data-gsap="deck-card"
                className="absolute inset-x-0 top-0 text-ink [&_p]:text-xs"
                style={{ zIndex: deck.length - i, transform: `translateY(${i * 14}px) scale(${1 - i * 0.04})` }}
              >
                <ConceptCardView card={c} />
                <span data-gsap="deck-stamp" className="absolute left-4 top-4 -rotate-12 rounded-lg border-4 border-brand bg-white/95 px-3 py-1 text-xl font-black uppercase text-brand opacity-0 shadow-lg">
                  ✓ {t("land.wouldBuy")}
                </span>
              </div>
            ))}
          </div>
          <div className="order-1 lg:order-2 lg:text-right">
            <Eyebrow className="text-muted">{t("x.validateEyebrow")}</Eyebrow>
            <p className="mt-2 text-[clamp(7rem,20vw,14rem)] font-black leading-[0.85] tracking-[-0.07em] tabular-nums">
              <span data-gsap="vote-count" data-final={MIN_VOTES}>{MIN_VOTES}</span>
            </p>
            <p className="text-sm uppercase tracking-[0.2em] text-muted">{t("land.valUnit")}</p>
            <h2 id="val" className="mt-8 text-4xl font-black leading-[1.02] tracking-[-0.045em] sm:text-5xl lg:ml-auto lg:max-w-md">{t("land.valTitle")}</h2>
            <p className="mt-5 max-w-md text-muted lg:ml-auto">{t("land.valBody")}</p>
          </div>
        </div>
      </section>

      {/* ====== 6. VERDICT: bloom from grey to green (colour is the reward) ====== */}
      <section data-tone="dark" aria-labelledby="climax" className="relative isolate overflow-hidden bg-[#0a120f] text-white">
        <div data-gsap="climax-pin" className="relative flex min-h-[calc(100svh-3.5rem)] items-center px-5 py-24 sm:px-10">
          <div aria-hidden="true" className="absolute inset-0 -z-20 bg-[radial-gradient(circle_at_50%_50%,rgba(74,222,128,0.55),rgba(21,128,61,0.35)_35%,#0a120f_70%)]" />
          <ShaderCanvas mode="bloom" className="absolute inset-0 -z-10 h-full w-full" />
          <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-t from-[#0a120f]/80 via-[#0a120f]/10 to-transparent lg:bg-gradient-to-r lg:from-[#0a120f]/70 lg:via-transparent" />
          <div aria-hidden="true" className="absolute right-5 top-20 text-right font-mono text-[11px] leading-5 text-white/55 sm:right-10">
            <p>{t("x.hudStage")} <span className="font-bold text-white">05</span> / 06</p>
            <p>{t("story.hudGreen")} <span data-gsap="climax-green" data-final="100" className="font-bold text-white">100</span>%</p>
            <p>{t("story.hudWaste")} <span data-gsap="climax-waste" data-final={story.waste} className="font-bold text-white">{formatAmount(story.waste)}</span> {story.measure}</p>
          </div>
          <div className="mx-auto grid w-full max-w-6xl items-end gap-12 lg:grid-cols-[1.2fr_0.8fr]">
            <div>
              <Eyebrow className="text-white/70">{t("story.climaxKicker")}</Eyebrow>
              <h2 id="climax" className="mt-4 text-[clamp(3rem,7vw,6.5rem)] font-black leading-[0.92] tracking-[-0.055em] [text-shadow:0_2px_30px_rgba(0,0,0,0.25)]">{t("story.climaxTitle")}</h2>
              <p className="mt-6 max-w-lg text-lg text-white/85">{format(t("story.climaxBody"), { p: story.pct, v: story.votes, m: story.median })}</p>
            </div>
            <div className="flex flex-col items-start lg:items-end">
              {story.title && <p className="text-sm font-semibold text-white/75">{story.title}</p>}
              <p className="mt-1 text-[clamp(6rem,14vw,11rem)] font-black leading-none tracking-[-0.07em] tabular-nums">
                <span data-gsap="climax-pct" data-final={story.pct}>{story.pct}</span>%
              </p>
              <span data-gsap="climax-stamp" className="mt-4 inline-block -rotate-6 rounded-xl border-4 border-white px-6 py-2 text-4xl font-black uppercase tracking-tight">
                {t("story.climaxStamp")}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* ====== 7. VOICES: real survey answers orbit a ring ====== */}
      <section aria-labelledby="voices" className="relative overflow-hidden bg-canvas px-5 sm:px-10">
        <div data-gsap="voices-pin" className="mx-auto grid max-w-6xl items-center gap-10 py-24 lg:min-h-[calc(100svh-3.5rem)] lg:grid-cols-2">
          <div>
            <Eyebrow className="text-muted">{t("x.voicesEyebrow")}</Eyebrow>
            <h2 id="voices" className="mt-4 text-[clamp(2.6rem,5.5vw,4.8rem)] font-black leading-[0.95] tracking-[-0.05em]">
              <span className="block text-muted">{t("x.voicesA")}</span>
              <span className="block">{t("x.voicesB")}</span>
            </h2>
            <div className="relative mt-10 min-h-28">
              {quotes.map((q, i) => (
                <blockquote key={i} data-gsap="quote" data-index={i} className={`absolute inset-x-0 top-0 ${i === 0 ? "" : "opacity-0"}`}>
                  <p className="text-2xl font-bold leading-snug tracking-[-0.02em]">“{q}”</p>
                  <footer className="mt-3 text-sm text-muted">— {t("x.voicesBy")}</footer>
                </blockquote>
              ))}
            </div>
            <div className="mt-8 flex items-center gap-4 font-mono text-xs text-muted" aria-hidden="true">
              <span><span data-gsap="quote-index" className="font-bold text-ink">01</span> / {String(quotes.length).padStart(2, "0")}</span>
              <span className="h-px flex-1 bg-line"><span data-gsap="quote-bar" className="block h-px origin-left bg-ink" /></span>
            </div>
          </div>
          <div className="relative mx-auto aspect-square w-[min(28rem,86vw)]">
            <div aria-hidden="true" className="absolute inset-[-12%] rounded-full bg-[radial-gradient(circle,rgba(16,32,26,0.22)_1px,transparent_1.5px)] [background-size:14px_14px] [mask-image:radial-gradient(circle,black_40%,transparent_72%)]" />
            <div aria-hidden="true" className="absolute inset-[14%] rounded-full border border-line-strong" />
            <div aria-hidden="true" className="absolute left-1/2 top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-ink" />
            {quotes.map((q, i) => (
              <QuoteRing key={i} text={q} index={i} />
            ))}
          </div>
        </div>
      </section>

      {/* ====== 8. STATS: live numbers ====== */}
      <section data-tone="dark" className="bg-[#0a120f] px-5 py-20 text-white sm:px-10">
        <dl className="mx-auto grid max-w-6xl grid-cols-2 gap-10 lg:grid-cols-4">
          {stats.map((s) => (
            <div key={s.label} className="border-t border-white/15 pt-5">
              <dt className="text-sm text-white/55">{s.label}</dt>
              <dd className="mt-2 text-6xl font-black tracking-[-0.06em] tabular-nums">
                <span data-gsap="stat" data-final={s.n}>{s.n.toLocaleString("en-MY")}</span>
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {/* ====== 9. CTA ====== */}
      <section aria-labelledby="final" className="relative isolate overflow-hidden px-5 pb-16 pt-28 sm:px-10">
        <div aria-hidden="true" className="absolute bottom-[-14rem] left-1/2 -z-10 h-[30rem] w-[60rem] max-w-[180vw] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(34,197,94,0.35),transparent)]" />
        <div className="mx-auto max-w-6xl">
          <Eyebrow className="text-muted">06 / 06</Eyebrow>
          <h2 id="final" data-gsap="final-title" className="mt-4 text-[clamp(4rem,15vw,12rem)] font-black leading-[0.85] tracking-[-0.07em]">{t("x.ctaTitle")}</h2>
          <p className="mt-6 max-w-md text-lg text-muted">{t("land.finalSub")}</p>
          <div className="mt-12 grid max-w-3xl gap-4 sm:grid-cols-2">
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

          <div className="mt-16 flex flex-wrap items-center gap-2 text-xs" aria-label={t("common.sdgs")}>
            {streamList.slice(0, 7).map((s) => (
              <StreamIcon key={s.id} slug={s.slug} className="h-4 w-4 text-muted" />
            ))}
            <span className="ml-2 rounded-full border border-orange-400/40 px-3 py-1 font-semibold text-orange-700">{t("common.sdg9")}</span>
            <span className="rounded-full border border-yellow-400/40 px-3 py-1 font-semibold text-yellow-700">{t("common.sdg12")}</span>
            <span className="rounded-full border border-rose-400/40 px-3 py-1 font-semibold text-rose-700">{t("common.sdg8")}</span>
          </div>

          <footer className="mt-12 flex flex-wrap justify-between gap-4 border-t border-line pt-6 text-xs text-muted">
            <p className="italic text-brand">{t("taglineMs")}</p>
            <p>{t("common.footer")}</p>
            <Link href="/resources" className="underline hover:text-ink">{t("nav.resources")}</Link>
          </footer>
        </div>
      </section>
    </div>
  );
}
