import type { DictKey } from "@/lib/i18n/dictionaries";
import { Hand, Lightbulb } from "lucide-react";
import { StreamIcon } from "@/components/StreamIcon";
import { LiveIdeaCard, type LiveCounts } from "@/components/landing/LiveIdeaCard";
import { createAdminClient } from "@/lib/supabase/admin";
import Link from "next/link";
import { ConceptCardView, type CardData } from "@/components/ConceptCardView";
import { Reveal, ScrambleNumber, VerdictPicker, type Verdict } from "@/components/landing/Motion";
import { GsapScenes } from "@/components/landing/GsapScenes";
import { getSession } from "@/lib/server/auth";
import { getT } from "@/lib/i18n/server";
import { toDeckCard } from "@/lib/cards";
import { MIN_VOTES } from "@/lib/config";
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

/** CSS-only phone frame used as the hero "product". */
function Phone({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`relative w-[min(17rem,72vw)] rounded-[2.8rem] border border-line bg-gradient-to-b from-zinc-700 to-zinc-900 p-[7px] shadow-[0_40px_100px_-30px_rgba(6,40,24,0.45)] ${className}`}>
      <div className="relative overflow-hidden rounded-[2.35rem] bg-canvas text-ink">
        <div className="absolute left-1/2 top-2 z-10 h-5 w-20 -translate-x-1/2 rounded-full bg-black" aria-hidden="true" />
        <div className="flex items-center justify-between px-5 pb-1 pt-2.5 text-[10px] font-semibold text-ink">
          <span>9:41</span>
          <span aria-hidden="true">●●● ▮</span>
        </div>
        <div className="px-3 pb-1 text-xs font-extrabold text-brand">🌱 HijauLab</div>
        <div className="h-[25rem] overflow-hidden px-3 pb-3 [&_p]:text-[11px] [&_h2]:text-base">{children}</div>
      </div>
    </div>
  );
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
  const counts = new Map<string, LiveCounts>(featured.map((c) => [c.id, { votes: 0, yes: 0 }]));
  if (featured.length > 0) {
    const { data: voteRows } = await createAdminClient()
      .from("votes")
      .select("concept_id, would_buy")
      .in("concept_id", featured.map((c) => c.id))
      .limit(5000);
    for (const v of (voteRows ?? []) as { concept_id: string; would_buy: boolean }[]) {
      const c = counts.get(v.concept_id);
      if (c) {
        c.votes += 1;
        if (v.would_buy) c.yes += 1;
      }
    }
  }
  const liveLabels = { live: t("land.live"), wouldBuy: t("land.wouldBuy"), votes: t("lb.votes"), firstVote: t("land.firstVote"), cta: t("land.voteCta") };
  const oil = streamList.find((s) => s.slug === "used-cooking-oil");
  const fallbackCard = sampleCard(t, oil ? (lang === "ms" ? oil.name_ms : oil.name_en) : "");
  const heroCard = featured[0] ?? fallbackCard;
  const swipeCard = featured[1] ?? featured[0] ?? fallbackCard;
  const startHref = user ? "/dashboard" : "/login";

  const verdicts: Verdict[] = [
    { key: "go", label: t("land.go"), desc: t("land.goD"), score: 73 },
    { key: "pivot", label: t("land.pivot"), desc: t("land.pivotD"), score: 48 },
    { key: "stop", label: t("land.stop"), desc: t("land.stopD"), score: 28 },
  ];

  return (
    <div className="landing-dark relative left-1/2 -mb-6 -mt-6 w-screen -translate-x-1/2 bg-canvas text-ink">
      {/* ---------- 1. Hero ---------- */}
      <GsapScenes />
      <section data-gsap="hero" className="relative isolate flex min-h-[min(calc(100svh-3.5rem),60rem)] flex-col items-center justify-center overflow-hidden px-4 pb-16 pt-10">
        <div
          aria-hidden="true"
          className="hero-glow absolute bottom-[-12rem] left-1/2 -z-10 h-[34rem] w-[54rem] max-w-[160vw] rounded-full bg-[radial-gradient(closest-side,rgba(34,197,94,0.55),rgba(21,128,61,0.25)_45%,transparent)] blur-2xl"
        />
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,rgba(74,222,128,0.10),transparent_60%)]" />

        <p className="mb-6 rounded-full border border-line bg-surface px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-brand">
          {t("land.kicker")}
        </p>

        <div className="relative flex w-full max-w-6xl flex-col items-center sm:flex-row sm:justify-center">
          <span
            aria-hidden="true"
            data-gsap="hero-word"
            className="pointer-events-none relative -mb-[0.3em] select-none bg-gradient-to-b from-emerald-400 via-green-600 to-emerald-900 bg-clip-text text-[clamp(6rem,27vw,22rem)] font-black leading-none tracking-[-0.06em] text-transparent sm:absolute sm:top-1/2 sm:mb-0 sm:-translate-y-1/2"
          >
            HIJAU
          </span>
          <div data-gsap="hero-phone" className="relative">
            <Phone>
              <ConceptCardView card={heroCard} />
            </Phone>
          </div>
        </div>

        <h1 className="mt-12 max-w-3xl text-center text-3xl font-black leading-[1.05] tracking-tight sm:text-5xl">
          {t("landing.hero")}
        </h1>
        <p className="mt-4 max-w-xl text-center text-muted">{t("landing.sub")}</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href={startHref} className="rounded-full bg-brand px-7 py-3 text-base font-bold text-on-brand transition hover:bg-brand-dark">
            {t("landing.cta")}
          </Link>
          <Link href="/validate" className="rounded-full border border-line-strong px-7 py-3 text-base font-bold text-ink transition hover:border-brand hover:text-brand">
            {t("landing.ctaSwipe")}
          </Link>
        </div>
        <p className="mt-10 text-xs uppercase tracking-[0.3em] text-muted" aria-hidden="true">
          {t("land.scroll")} ↓
        </p>
      </section>

      {/* ---------- 2. Generate ---------- */}
      <section aria-labelledby="gen" className="relative isolate overflow-hidden px-4 py-24 sm:py-32">
        <div aria-hidden="true" data-gsap="blob" className="absolute -left-40 top-1/3 -z-10 h-[30rem] w-[30rem] rounded-full bg-teal-500/20 blur-3xl" />
        <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-2">
          <Reveal>
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-brand">{t("land.genKicker")}</p>
            <p data-gsap="big" className="mt-2 text-[clamp(7rem,22vw,14rem)] font-black leading-[0.85] tracking-[-0.06em]">
              <ScrambleNumber value={5} />
            </p>
            <p className="text-sm uppercase tracking-[0.2em] text-muted">{t("land.genUnit")}</p>
            <h2 id="gen" className="mt-8 max-w-md text-4xl font-black leading-[1.02] tracking-tight sm:text-5xl">{t("land.genTitle")}</h2>
            <p className="mt-5 max-w-md text-muted">{t("land.genBody")}</p>
          </Reveal>
          <Reveal delay={150}>
            <ol className="space-y-3">
              {SAMPLE_IDEAS.map((idea, i) => (
                <li
                  key={idea.key}
                  data-gsap="row"
                  className="flex items-center gap-4 rounded-2xl border border-line bg-surface p-4 backdrop-blur transition hover:border-brand/60 hover:bg-surface-2"
                  style={{ marginLeft: `${(i % 2) * 1.5}rem` }}
                >
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-light text-xl" aria-hidden="true">
                    <StreamIcon slug={idea.slug} className="h-5 w-5 text-brand" />
                  </span>
                  <span className="min-w-0 flex-1 font-semibold">{t(idea.key)}</span>
                  <span className="shrink-0 rounded-full bg-surface-2 px-3 py-1 text-xs font-bold text-brand">{idea.price}</span>
                </li>
              ))}
              <li data-gsap="row" className="flex flex-wrap gap-2 pt-2" aria-label="SCAMPER">
                {SCAMPER_CHIPS.map((s) => (
                  <span key={s} className="rounded-full border border-line px-3 py-1 text-xs text-muted">{t(s)}</span>
                ))}
              </li>
            </ol>
          </Reveal>
        </div>
      </section>

      {/* ---------- 3. Validate ---------- */}
      <section aria-labelledby="val" className="relative isolate overflow-hidden px-4 py-24 sm:py-32">
        <div aria-hidden="true" data-gsap="blob" className="absolute right-[-10rem] top-1/4 -z-10 h-[34rem] w-[34rem] rounded-full bg-green-500/25 blur-3xl" />
        <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-2">
          <Reveal className="order-2 flex justify-center lg:order-1">
            <div data-gsap="swipe" className="relative">
              <div className="absolute inset-0 translate-x-6 translate-y-4 rotate-6 rounded-2xl bg-surface-2" aria-hidden="true" />
              <div className="float-slow relative w-[min(20rem,80vw)] text-ink [&_p]:text-xs">
                <ConceptCardView card={swipeCard} />
                <span data-gsap="stamp" className="absolute left-4 top-4 -rotate-12 rounded-lg border-4 border-brand bg-white/95 px-3 py-1 text-xl font-black uppercase text-brand shadow-lg">
                  ✓ {t("land.wouldBuy")}
                </span>
              </div>
            </div>
          </Reveal>
          <Reveal delay={150} className="order-1 lg:order-2 lg:text-right">
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-brand">{t("land.valKicker")}</p>
            <p data-gsap="big" className="mt-2 text-[clamp(7rem,22vw,14rem)] font-black leading-[0.85] tracking-[-0.06em]">
              <ScrambleNumber value={MIN_VOTES} />
            </p>
            <p className="text-sm uppercase tracking-[0.2em] text-muted">{t("land.valUnit")}</p>
            <h2 id="val" className="mt-8 text-4xl font-black leading-[1.02] tracking-tight sm:text-5xl lg:ml-auto lg:max-w-md">{t("land.valTitle")}</h2>
            <p className="mt-5 max-w-md text-muted lg:ml-auto">{t("land.valBody")}</p>
          </Reveal>
        </div>
      </section>

      {/* ---------- 4. Decide ---------- */}
      <section aria-labelledby="dec" className="relative isolate px-4 py-24 sm:py-32">
        <div className="mx-auto max-w-6xl">
          <Reveal className="mb-12 max-w-2xl">
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-brand">{t("land.decKicker")}</p>
            <h2 id="dec" className="mt-3 text-5xl font-black leading-[0.98] tracking-tight sm:text-7xl">{t("land.decTitle")}</h2>
            <p className="mt-5 max-w-md text-muted">{t("land.decBody")}</p>
          </Reveal>
          <Reveal delay={100}>
            <VerdictPicker verdicts={verdicts} demandLabel={t("land.demand")} />
          </Reveal>
        </div>
      </section>

      {/* ---------- 5. Waste streams marquee ---------- */}
      {streamList.length > 0 && (
        <section aria-labelledby="streams" className="border-y border-line py-14">
          <h2 id="streams" className="mb-8 px-4 text-center text-2xl font-black tracking-tight sm:text-4xl">{t("land.streams")}</h2>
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

      {/* ---------- 6. Featured ---------- */}
      {featured.length > 0 && (
        <section aria-labelledby="featured" className="px-4 py-24">
          <div className="mx-auto max-w-6xl">
            <Reveal>
              <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h2 id="featured" className="text-4xl font-black tracking-tight sm:text-5xl">{t("landing.featured")}</h2>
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

      {/* ---------- 7. Final CTA ---------- */}
      <section aria-labelledby="final" className="relative isolate overflow-hidden px-4 pb-16 pt-24 sm:pt-32">
        <div aria-hidden="true" className="absolute bottom-[-14rem] left-1/2 -z-10 h-[30rem] w-[60rem] max-w-[180vw] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(34,197,94,0.45),transparent)] blur-2xl" />
        <div className="mx-auto max-w-6xl">
          <Reveal className="text-center">
            <h2 id="final" data-gsap="final-title" className="text-[clamp(3.5rem,13vw,9rem)] font-black leading-[0.9] tracking-[-0.05em]">{t("land.finalTitle")}</h2>
            <p className="mt-4 text-lg text-muted">{t("land.finalSub")}</p>
          </Reveal>
          <div className="mx-auto mt-12 grid max-w-3xl gap-4 sm:grid-cols-2">
            <div data-gsap="card">
              <Link href={startHref} className="group block h-full rounded-3xl border border-line bg-surface p-6 transition hover:border-brand/60 hover:bg-surface-2">
                <Lightbulb className="h-8 w-8 text-brand" aria-hidden="true" />
                <h3 className="mt-3 text-2xl font-black">{t("land.founder")}</h3>
                <p className="mt-2 text-sm text-muted">{t("land.founderD")}</p>
                <span className="mt-5 inline-block font-bold text-brand transition group-hover:translate-x-1">{t("landing.cta")} →</span>
              </Link>
            </div>
            <div data-gsap="card">
              <Link href="/validate" className="group block h-full rounded-3xl border border-line bg-surface p-6 transition hover:border-brand/60 hover:bg-surface-2">
                <Hand className="h-8 w-8 text-brand" aria-hidden="true" />
                <h3 className="mt-3 text-2xl font-black">{t("land.validator")}</h3>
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
