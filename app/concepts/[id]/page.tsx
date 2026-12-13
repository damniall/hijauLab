import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { Download } from "lucide-react";
import { InsightCharts } from "@/components/InsightCharts";
import { ImpactCard } from "@/components/ImpactCard";
import { estimateImpact } from "@/lib/impact";
import { dictionaries } from "@/lib/i18n/dictionaries";
import { ConceptActions, SharePanel } from "./ConceptActions";
import { looksMalay } from "@/lib/lang-guess";
import { requireProfile } from "@/lib/server/auth";
import { getT } from "@/lib/i18n/server";
import { format } from "@/lib/i18n/dictionaries";
import { MIN_VOTES, SITE_URL } from "@/lib/config";
import type { Concept, ConceptStats } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("dash.title") };
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="card">
      <p className="text-xs font-medium text-muted">{label}</p>
      <p className="text-3xl font-black tracking-tighter text-ink">{value}</p>
      {sub && <p className="text-xs text-muted">{sub}</p>}
    </div>
  );
}

export default async function ConceptDashboardPage({ params }: PageProps<"/concepts/[id]">) {
  const { id } = await params;
  const { supabase, user } = await requireProfile(`/concepts/${id}`);
  const { t, lang } = await getT();

  const { data } = await supabase.from("concepts").select("*").eq("id", id).maybeSingle();
  const concept = data as Concept | null;
  if (!concept || concept.owner_id !== user.id) notFound();

  const [{ data: statsData }, { data: streamData }] = await Promise.all([
    supabase.rpc("concept_stats", { p_concept: id }),
    supabase.from("waste_streams").select("slug").eq("id", concept.stream_id ?? -1).maybeSingle(),
  ]);
  const stats = statsData as ConceptStats;
  const impact = estimateImpact(stats, (streamData as { slug: string } | null)?.slug);
  const shareUrl = `${SITE_URL}/validate/${id}`;
  const qr = await QRCode.toDataURL(shareUrl, { margin: 1, width: 240, color: { dark: "#174f36", light: "#ffffff" } });
  const unlocked = stats.total_votes >= MIN_VOTES;
  const translateTo = looksMalay([concept.title, concept.problem, concept.solution, concept.impact].join(" ")) ? "en" : "ms";
  const median = stats.median_price === null ? "–" : `RM${Number(stats.median_price).toFixed(2)}`;

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <Link href="/generate#concepts" className="text-sm text-muted hover:text-brand">← {t("common.back")}</Link>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-3xl font-black tracking-tight sm:text-4xl">{concept.title}</h1>
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${concept.hidden ? "bg-red-500/15 text-red-800" : concept.published ? "bg-brand-light text-brand-dark" : "bg-surface-2 text-muted"}`}>
            {concept.hidden ? t("concept.hidden") : concept.published ? t("concept.published") : t("concept.draft")}
          </span>
        </div>
        <ConceptActions
          id={id}
          published={concept.published}
          translateTo={translateTo}
          hasTranslation={Boolean(concept.translations?.[translateTo])}
        />
      </header>

      <section aria-label={t("dash.title")} className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label={t("dash.demand")} value={`${Number(stats.demand_score).toFixed(0)}%`} sub={`${stats.yes_votes} / ${stats.total_votes} ${t("val.yes").toLowerCase()}`} />
        <Stat label={t("dash.votes")} value={String(stats.total_votes)} />
        <Stat label={t("dash.median")} value={median} sub={`${t("dash.planned")} RM${Number(concept.price_min)}–${Number(concept.price_max)}`} />
        <Stat label={t("dash.interest")} value={String(stats.interest_count)} />
      </section>

      <section className={`card flex flex-wrap items-center justify-between gap-3 ${unlocked ? "border-brand bg-brand-light" : ""}`}>
        <div className="min-w-0 flex-1 basis-64">
          <h2 className="font-bold">{t("dash.report")}</h2>
          <p className="text-sm text-muted">
            {unlocked ? t("dash.enough") : format(t("dash.locked"), { n: MIN_VOTES, v: stats.total_votes })}
          </p>
          {!unlocked && (
            <div className="mt-2 h-2 w-full max-w-56 rounded bg-track" role="progressbar" aria-valuemin={0} aria-valuemax={MIN_VOTES} aria-valuenow={stats.total_votes} aria-label={t("dash.votesCollected")}>
              <div className="h-2 rounded bg-brand" style={{ width: `${Math.min(100, (100 * stats.total_votes) / MIN_VOTES)}%` }} />
            </div>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/concepts/${id}/report`} className={unlocked ? "btn-primary" : "btn-outline"}>
            {t("report.title")} →
          </Link>
          {unlocked && (
            <Link href={`/concepts/${id}/certificate`} className="btn-outline">
              {t("cert.link")}
            </Link>
          )}
        </div>
      </section>

      {concept.published && !concept.hidden && <SharePanel url={shareUrl} qr={qr} title={concept.title} />}

      <ImpactCard impact={impact} lang={lang} t={dictionaries[lang]} />

      {stats.total_votes > 0 && (
        <section className="card flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 flex-1 basis-64">
            <h2 className="font-bold">{t("export.csv")}</h2>
            <p className="text-sm text-muted">{t("export.hint")}</p>
          </div>
          <a href={`/concepts/${id}/export`} download className="btn-outline">
            <Download className="h-4 w-4" aria-hidden="true" /> CSV
          </a>
        </section>
      )}

      <InsightCharts stats={stats} priceMin={Number(concept.price_min)} priceMax={Number(concept.price_max)} />
    </div>
  );
}
