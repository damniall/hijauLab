"use client";

import { CircleCheck, Footprints, OctagonX, RefreshCw, ThumbsUp, TriangleExclamationPoint, type LucideIcon } from "lucide-react";

import { useState } from "react";
import { useT } from "@/components/LangProvider";
import { format } from "@/lib/i18n/dictionaries";
import type { Report, Verdict } from "@/lib/types";

const VERDICT_STYLE: Record<Verdict, { cls: string; Icon: LucideIcon }> = {
  go: { cls: "bg-brand text-on-brand", Icon: CircleCheck },
  pivot: { cls: "bg-amber-400/15 text-amber-900 border border-amber-400", Icon: RefreshCw },
  stop: { cls: "bg-red-500/15 text-red-800 border border-red-400", Icon: OctagonX },
};

export function ReportView({ conceptId, initial, votes, minVotes }: { conceptId: string; initial: Report | null; votes: number; minVotes: number }) {
  const { t, lang } = useT();
  const [report, setReport] = useState<Report | null>(initial);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const unlocked = votes >= minVotes;

  async function generate() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/ai/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conceptId }),
      });
      const body = (await res.json()) as { report?: Report; error?: string };
      if (!res.ok || !body.report) setError(body.error ?? t("common.error"));
      else setReport(body.report);
    } catch {
      setError(t("common.error"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      {!unlocked && (
        <p className="card text-sm">{format(t("dash.locked"), { n: minVotes, v: votes })}</p>
      )}

      {report ? (
        <article className="card space-y-4" aria-labelledby="verdict">
          <div className="flex flex-wrap items-center gap-3">
            <span id="verdict" className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xl font-black ${VERDICT_STYLE[report.verdict].cls}`}>
              {(() => { const VIcon = VERDICT_STYLE[report.verdict].Icon; return <VIcon className="h-5 w-5" aria-hidden="true" />; })()}
              {t(`report.${report.verdict}`)}
            </span>
            <p className="flex-1 font-semibold">{report.details.headline}</p>
          </div>

          <dl className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-lg bg-surface-2 p-2"><dt className="text-xs text-muted">{t("dash.demand")}</dt><dd className="text-lg font-bold">{Number(report.demand_score).toFixed(0)}%</dd></div>
            <div className="rounded-lg bg-surface-2 p-2"><dt className="text-xs text-muted">{t("dash.votes")}</dt><dd className="text-lg font-bold">{report.vote_count}</dd></div>
            <div className="rounded-lg bg-surface-2 p-2"><dt className="text-xs text-muted">{t("dash.median")}</dt><dd className="text-lg font-bold">{report.median_price === null ? "–" : `RM${Number(report.median_price).toFixed(2)}`}</dd></div>
          </dl>

          {report.details.source === "rules" && (
            <p className="rounded-lg border border-amber-400/40 bg-amber-400/10 px-3 py-2 text-xs text-amber-900">{t("report.rules")}</p>
          )}

          <p className="text-sm leading-relaxed">{report.summary}</p>

          {([
            ["report.strengths", report.details.strengths, ThumbsUp],
            ["report.risks", report.details.risks, TriangleExclamationPoint],
            ["report.next", report.details.next_steps, Footprints],
          ] as const).map(([key, items, icon]) => (
            <section key={key}>
              <h2 className="mb-1 flex items-center gap-1.5 font-bold">{(() => { const SIcon = icon; return <SIcon className="h-4 w-4 text-brand" aria-hidden="true" />; })()}{t(key)}</h2>
              <ul className="list-disc space-y-1 pl-5 text-sm">
                {items.map((s, i) => <li key={i}>{s}</li>)}
              </ul>
            </section>
          ))}

          <p className="text-xs text-muted">
            {new Date(report.created_at).toLocaleString(lang === "ms" ? "ms-MY" : "en-MY")} · {t("report.disclaimer")}
          </p>
        </article>
      ) : (
        unlocked && <p className="text-muted">{t("report.none")}</p>
      )}

      {unlocked && (
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={generate} disabled={loading} className="btn-primary">
            {loading ? t("report.generating") : report ? t("report.regenerate") : t("report.generate")}
          </button>
          {report && (
            <a href={`/concepts/${conceptId}/certificate`} className="btn-outline">
              {t("cert.link")}
            </a>
          )}
        </div>
      )}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    </div>
  );
}
