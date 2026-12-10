import { StreamIcon } from "@/components/StreamIcon";
import { BrandMark } from "@/components/BrandMark";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { PrintButton } from "./PrintButton";
import { requireProfile } from "@/lib/server/auth";
import { getT } from "@/lib/i18n/server";
import { format } from "@/lib/i18n/dictionaries";
import { MIN_VOTES, SITE_URL } from "@/lib/config";
import { estimateImpact, formatAmount } from "@/lib/impact";
import type { Concept, ConceptStats, Report, WasteStream } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("cert.title") };
}

const VERDICT_CLS = {
  go: "bg-emerald-600 text-white",
  pivot: "bg-amber-400 text-amber-950",
  stop: "bg-rose-600 text-white",
} as const;

/** F4: printable A4 validation certificate (Save as PDF) for pitching and grant applications. */
export default async function CertificatePage({ params }: PageProps<"/concepts/[id]/certificate">) {
  const { id } = await params;
  const { supabase, user, profile } = await requireProfile(`/concepts/${id}/certificate`);
  const { t, lang } = await getT();

  const { data } = await supabase.from("concepts").select("*").eq("id", id).maybeSingle();
  const concept = data as Concept | null;
  if (!concept || concept.owner_id !== user.id) notFound();

  const [{ data: statsData }, { data: reportData }, { data: streamData }] = await Promise.all([
    supabase.rpc("concept_stats", { p_concept: id }),
    supabase.from("reports").select("*").eq("concept_id", id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("waste_streams").select("*").eq("id", concept.stream_id ?? -1).maybeSingle(),
  ]);
  const stats = statsData as ConceptStats;
  const report = reportData as Report | null;
  const stream = streamData as WasteStream | null;

  if (stats.total_votes < MIN_VOTES) {
    return (
      <div className="mx-auto max-w-xl space-y-4">
        <Link href={`/concepts/${id}`} className="text-sm text-muted hover:text-brand">← {t("dash.title")}</Link>
        <p className="card">{format(t("cert.locked"), { n: MIN_VOTES, v: stats.total_votes })}</p>
      </div>
    );
  }

  const impact = estimateImpact(stats, stream?.slug);
  const shareUrl = `${SITE_URL}/validate/${id}`;
  const qr = concept.published && !concept.hidden
    ? await QRCode.toDataURL(shareUrl, { margin: 1, width: 220, color: { dark: "#064e3b", light: "#ffffff" } })
    : null;
  const issued = new Date();
  const certId = `HL-${id.slice(0, 8).toUpperCase()}-${issued.toISOString().slice(0, 10).replaceAll("-", "")}`;
  const median = stats.median_price === null ? "–" : `RM${Number(stats.median_price).toFixed(2)}`;
  const energy = impact.factor.measure === "kWh";

  return (
    <div className="space-y-5 print:space-y-0">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href={`/concepts/${id}`} className="text-sm text-muted hover:text-brand">← {t("dash.title")}</Link>
        <div className="flex flex-col items-end gap-1">
          <PrintButton label={t("cert.download")} />
          <p className="text-xs text-muted">{t("cert.hint")}</p>
        </div>
      </div>

      <article className="cert-paper mx-auto flex w-full max-w-[210mm] flex-col overflow-hidden rounded-2xl bg-white text-zinc-900 shadow-2xl shadow-black/50 print:min-h-[297mm] print:rounded-none print:shadow-none sm:aspect-[210/297]">
        <div className="flex items-center justify-between bg-gradient-to-r from-emerald-900 via-emerald-700 to-emerald-500 px-8 py-5 text-white">
          <p className="flex items-center gap-2 text-2xl">
            <BrandMark className="h-8 w-auto" bar="#ffffff" leaf="#86efac" />
            <span className="font-brand">
              <span className="text-white">Hijau</span>
              <span className="text-[#86efac]">Lab</span>
            </span>
          </p>
          <p className="text-sm italic text-emerald-100">{t("taglineMs")}</p>
        </div>

        <div className="flex flex-1 flex-col gap-6 px-8 py-8 sm:px-12">
          <header>
            <p className="text-xs font-bold uppercase tracking-[0.25em] text-emerald-700">{t("cert.title")}</p>
            <h1 className="mt-2 text-3xl font-black leading-tight tracking-tight sm:text-4xl">{concept.title}</h1>
            <p className="mt-3 text-sm text-zinc-600">{t("cert.intro")}</p>
            <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-2 text-sm">
              <div><dt className="text-xs text-zinc-500">{t("cert.founder")}</dt><dd className="font-semibold">{profile.name ?? "–"}</dd></div>
              {stream && <div><dt className="text-xs text-zinc-500">{t("cert.stream")}</dt><dd className="inline-flex items-center gap-1 font-semibold"><StreamIcon slug={stream.slug} className="h-4 w-4 text-emerald-700" /> {lang === "ms" ? stream.name_ms : stream.name_en}</dd></div>}
              <div><dt className="text-xs text-zinc-500">{t("cert.issued")}</dt><dd className="font-semibold">{issued.toLocaleDateString(lang === "ms" ? "ms-MY" : "en-MY", { day: "numeric", month: "long", year: "numeric" })}</dd></div>
            </dl>
          </header>

          <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              [t("dash.demand"), `${Number(stats.demand_score).toFixed(0)}%`],
              [t("dash.votes"), String(stats.total_votes)],
              [t("dash.median"), median],
              [t("dash.interest"), String(stats.interest_count)],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl border border-emerald-100 bg-emerald-50 p-3">
                <p className="text-[11px] text-zinc-500">{label}</p>
                <p className="text-2xl font-black tracking-tight text-emerald-800">{value}</p>
              </div>
            ))}
          </section>

          <section className="rounded-xl border border-zinc-200 p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-zinc-500">{t("cert.verdict")}</p>
            {report ? (
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <span className={`rounded-lg px-3 py-1 text-lg font-black uppercase ${VERDICT_CLS[report.verdict]}`}>{t(`report.${report.verdict}`)}</span>
                <p className="min-w-0 flex-1 text-sm font-medium">{report.details.headline}</p>
              </div>
            ) : (
              <p className="mt-2 text-sm text-zinc-500">{t("cert.noVerdict")}</p>
            )}
          </section>

          {impact.unitsPerYear > 0 && (
            <section className="rounded-xl border border-zinc-200 p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-zinc-500">{t("impact.title")}</p>
              <dl className="mt-2 grid grid-cols-3 gap-3">
                <div><dt className="text-[11px] text-zinc-500">{energy ? t("impact.energy") : t("impact.waste")}</dt><dd className="text-xl font-black text-emerald-800">{formatAmount(impact.amount)} {impact.factor.measure}</dd></div>
                <div><dt className="text-[11px] text-zinc-500">{t("impact.co2")}</dt><dd className="text-xl font-black text-emerald-800">{formatAmount(impact.co2Kg)} kg</dd></div>
                <div><dt className="text-[11px] text-zinc-500">{t("impact.units")}</dt><dd className="text-xl font-black">{formatAmount(impact.unitsPerYear)}</dd></div>
              </dl>
              <p className="mt-2 text-[10px] leading-snug text-zinc-500">
                {format(t("impact.how"), { b: impact.buyers, u: impact.factor.perUnit, m: impact.factor.measure, basis: lang === "ms" ? impact.factor.basisMs : impact.factor.basisEn, c: impact.factor.co2PerUnitOfMeasure })}
              </p>
            </section>
          )}

          <footer className="mt-auto flex flex-wrap items-end justify-between gap-4 border-t border-zinc-200 pt-4">
            <div className="space-y-2">
              <ul className="flex flex-wrap gap-1.5 text-[10px] font-bold" aria-label={t("common.sdgs")}>
                <li className="rounded bg-orange-600 px-2 py-0.5 text-white">SDG 9</li>
                <li className="rounded bg-amber-600 px-2 py-0.5 text-white">SDG 12</li>
                <li className="rounded bg-rose-800 px-2 py-0.5 text-white">SDG 8</li>
              </ul>
              <p className="text-xs"><span className="text-zinc-500">{t("cert.id")}:</span> <span className="font-mono font-semibold">{certId}</span></p>
              <p className="max-w-sm text-[10px] leading-snug text-zinc-500">{t("cert.footer")}</p>
            </div>
            {qr && (
              <div className="text-center">
                <img src={qr} alt={t("cert.scan")} width={96} height={96} className="mx-auto" />
                <p className="mt-1 text-[10px] text-zinc-500">{t("cert.scan")}</p>
              </div>
            )}
          </footer>
        </div>
      </article>
    </div>
  );
}
