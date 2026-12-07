"use client";

import { Bar, BarChart, CartesianGrid, ReferenceArea, Tooltip, XAxis, YAxis } from "recharts";
import type { ConceptStats } from "@/lib/types";
import { FREQUENCIES } from "@/lib/config";
import { useT } from "./LangProvider";

const BRAND = "#34d399";
const GRID = "#1f2e26";
const AXIS = "#94a89c";
const CURSOR = { fill: "rgba(255,255,255,0.04)" };
const TOOLTIP = {
  contentStyle: { background: "#0d1511", border: "1px solid #2d4136", borderRadius: 12, color: "#e7f0ea" },
  itemStyle: { color: "#e7f0ea" },
  labelStyle: { color: "#94a89c" },
};

/** Group prices into ~6 even RM buckets for the histogram. */
function priceBuckets(prices: number[]) {
  if (prices.length === 0) return [];
  const max = Math.max(...prices);
  const steps = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000];
  const width = steps.find((s) => max / s <= 6) ?? Math.ceil(max / 6);
  const count = Math.floor(max / width) + 1;
  return Array.from({ length: count }, (_, i) => {
    const from = i * width;
    const to = from + width;
    return {
      label: `RM${from}–${to}`,
      from,
      to,
      people: prices.filter((p) => p >= from && (p < to || (i === count - 1 && p <= to))).length,
    };
  });
}

function TableToggle({ caption, head, rows }: { caption: string; head: [string, string]; rows: [string, string | number][] }) {
  return (
    <details className="mt-2 text-xs">
      <summary className="cursor-pointer text-muted">View as table</summary>
      <table className="mt-1 w-full text-left">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-line"><th className="py-1">{head[0]}</th><th className="py-1">{head[1]}</th></tr>
        </thead>
        <tbody>
          {rows.map(([a, b]) => (
            <tr key={a} className="border-b border-line"><td className="py-1">{a}</td><td className="py-1">{b}</td></tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}

export function InsightCharts({ stats, priceMin, priceMax }: { stats: ConceptStats; priceMin: number; priceMax: number }) {
  const { t } = useT();
  const buckets = priceBuckets(stats.prices.map(Number));
  const planned = buckets.filter((b) => b.to > priceMin && b.from <= priceMax);
  const states = stats.states.slice(0, 8).map((s) => ({ ...s, pct: Math.round((100 * s.yes) / Math.max(1, s.votes)) }));
  const freqTotal = FREQUENCIES.reduce((n, f) => n + stats.frequency[f], 0);
  const no = stats.total_votes - stats.yes_votes;
  const yesPct = stats.total_votes ? (100 * stats.yes_votes) / stats.total_votes : 0;

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {/* Would buy vs not: a simple split bar, labelled directly. */}
      <section className="card md:col-span-2" aria-labelledby="split-title">
        <h2 id="split-title" className="mb-2 font-semibold">{t("val.yes")} vs {t("val.no")}</h2>
        <div className="flex h-6 w-full gap-0.5 overflow-hidden rounded" role="img" aria-label={`${stats.yes_votes} would buy, ${no} not for me`}>
          {stats.yes_votes > 0 && <div className="rounded-l bg-brand" style={{ width: `${yesPct}%` }} />}
          {no > 0 && <div className="rounded-r bg-track" style={{ width: `${100 - yesPct}%` }} />}
        </div>
        <div className="mt-1 flex justify-between text-xs text-ink">
          <span><span className="mr-1 inline-block h-2 w-2 rounded-full bg-brand" />{t("val.yes")}: {stats.yes_votes}</span>
          <span><span className="mr-1 inline-block h-2 w-2 rounded-full bg-track" />{t("val.no")}: {no}</span>
        </div>
      </section>

      <section className="card" aria-labelledby="price-title">
        <h2 id="price-title" className="font-semibold">{t("dash.priceChart")}</h2>
        <p className="mb-2 text-xs text-muted">Shaded = your planned price (RM{priceMin}–{priceMax})</p>
        {buckets.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted">No price answers yet.</p>
        ) : (
          <>
            <div className="h-56">
                <BarChart responsive style={{ width: "100%", height: "100%" }} data={buckets} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke={GRID} />
                  {planned.length > 0 && (
                    <ReferenceArea x1={planned[0].label} x2={planned[planned.length - 1].label} fill={BRAND} fillOpacity={0.08} />
                  )}
                  <XAxis dataKey="label" tick={{ fontSize: 10, fill: AXIS }} tickLine={false} axisLine={{ stroke: GRID }} interval={0} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: AXIS }} tickLine={false} axisLine={false} />
                  <Tooltip {...TOOLTIP} cursor={CURSOR} formatter={(v) => [v, "People"]} />
                  <Bar dataKey="people" fill={BRAND} radius={[4, 4, 0, 0]} maxBarSize={36} />
                </BarChart>
            </div>
            <TableToggle caption={t("dash.priceChart")} head={["Price", "People"]} rows={buckets.map((b) => [b.label, b.people])} />
          </>
        )}
      </section>

      <section className="card" aria-labelledby="state-title">
        <h2 id="state-title" className="mb-2 font-semibold">{t("dash.stateChart")}</h2>
        {states.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted">No votes yet.</p>
        ) : (
          <>
            <div className="h-56">
                <BarChart responsive style={{ width: "100%", height: "100%" }} data={states} layout="vertical" margin={{ top: 0, right: 16, left: 8, bottom: 0 }}>
                  <CartesianGrid horizontal={false} stroke={GRID} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: AXIS }} tickLine={false} axisLine={false} />
                  <YAxis type="category" dataKey="state" width={96} tick={{ fontSize: 11, fill: AXIS }} tickLine={false} axisLine={false} />
                  <Tooltip
                    {...TOOLTIP}
                    cursor={CURSOR}
                    formatter={(v, _n, item) => [`${v} votes (${(item.payload as { pct: number }).pct}% would buy)`, ""]}
                  />
                  <Bar dataKey="votes" fill={BRAND} radius={[0, 4, 4, 0]} maxBarSize={18} />
                </BarChart>
            </div>
            <TableToggle caption={t("dash.stateChart")} head={["State", "Votes (% would buy)"]} rows={states.map((s) => [s.state, `${s.votes} (${s.pct}%)`])} />
          </>
        )}
      </section>

      <section className="card" aria-labelledby="freq-title">
        <h2 id="freq-title" className="mb-3 font-semibold">{t("dash.freqChart")}</h2>
        <ul className="space-y-2">
          {FREQUENCIES.map((f) => {
            const n = stats.frequency[f];
            const pct = freqTotal ? Math.round((100 * n) / freqTotal) : 0;
            return (
              <li key={f} className="grid grid-cols-[72px_1fr_48px] items-center gap-2 text-sm">
                <span>{t(`val.freq.${f}`)}</span>
                <span className="h-3 rounded bg-surface-2">
                  <span className="block h-3 rounded bg-brand" style={{ width: `${pct}%` }} />
                </span>
                <span className="text-right text-xs text-muted">{n} ({pct}%)</span>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="card" aria-labelledby="reasons-title">
        <h2 id="reasons-title" className="mb-2 font-semibold">{t("dash.reasons")}</h2>
        {stats.reasons.length === 0 ? (
          <p className="text-sm text-muted">No written reasons yet.</p>
        ) : (
          <ul className="max-h-56 space-y-1.5 overflow-y-auto text-sm">
            {stats.reasons.slice(0, 20).map((r, i) => (
              <li key={i} className="rounded-lg bg-surface-2 px-2 py-1">“{r}”</li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
