import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ReportView } from "./ReportView";
import { ImpactCard } from "@/components/ImpactCard";
import { estimateImpact } from "@/lib/impact";
import { dictionaries } from "@/lib/i18n/dictionaries";
import { requireProfile } from "@/lib/server/auth";
import { getT } from "@/lib/i18n/server";
import { MIN_VOTES } from "@/lib/config";
import type { Concept, ConceptStats, Report } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("report.title") };
}

export default async function ReportPage({ params }: PageProps<"/concepts/[id]/report">) {
  const { id } = await params;
  const { supabase, user } = await requireProfile(`/concepts/${id}/report`);
  const { t, lang } = await getT();

  const { data } = await supabase.from("concepts").select("*").eq("id", id).maybeSingle();
  const concept = data as Concept | null;
  if (!concept || concept.owner_id !== user.id) notFound();

  const [{ data: statsData }, { data: reportData }, { data: streamData }] = await Promise.all([
    supabase.rpc("concept_stats", { p_concept: id }),
    supabase.from("reports").select("*").eq("concept_id", id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("waste_streams").select("slug").eq("id", concept.stream_id ?? -1).maybeSingle(),
  ]);
  const stats = statsData as ConceptStats;
  const impact = estimateImpact(stats, (streamData as { slug: string } | null)?.slug);

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Link href={`/concepts/${id}`} className="text-sm text-muted hover:text-brand">← {t("dash.title")}</Link>
      <h1 className="text-3xl font-black tracking-tight sm:text-4xl">{t("report.title")}</h1>
      <p className="text-muted">{concept.title}</p>
      <ReportView
        conceptId={id}
        initial={(reportData as Report | null) ?? null}
        votes={stats.total_votes}
        minVotes={MIN_VOTES}
      />
      {stats.total_votes >= MIN_VOTES && <ImpactCard impact={impact} lang={lang} t={dictionaries[lang]} />}
    </div>
  );
}
