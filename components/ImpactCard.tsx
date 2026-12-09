import { format, type Dict, type Lang } from "@/lib/i18n/dictionaries";
import { formatAmount, type ImpactEstimate } from "@/lib/impact";

/** SDG 12 impact estimate (waste diverted / energy saved, CO2e avoided) with its assumptions shown. */
export function ImpactCard({ impact, lang, t }: { impact: ImpactEstimate; lang: Lang; t: Dict }) {
  const f = impact.factor;
  const energy = f.measure === "kWh";
  return (
    <section className="card relative overflow-hidden" aria-labelledby="impact-title">
      <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-[radial-gradient(closest-side,rgba(16,185,129,0.18),transparent)]" />
      <h2 id="impact-title" className="font-bold">{t["impact.title"]}</h2>
      {impact.unitsPerYear === 0 ? (
        <p className="mt-2 text-sm text-muted">{t["impact.none"]}</p>
      ) : (
        <>
          <dl className="mt-3 grid grid-cols-3 gap-3">
            <div>
              <dt className="text-xs text-muted">{energy ? t["impact.energy"] : t["impact.waste"]}</dt>
              <dd className="text-2xl font-black tracking-tight text-brand sm:text-3xl">
                {formatAmount(impact.amount)} <span className="text-sm font-semibold text-muted">{f.measure}</span>
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted">{t["impact.co2"]}</dt>
              <dd className="text-2xl font-black tracking-tight text-brand sm:text-3xl">
                {formatAmount(impact.co2Kg)} <span className="text-sm font-semibold text-muted">kg</span>
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted">{t["impact.units"]}</dt>
              <dd className="text-2xl font-black tracking-tight sm:text-3xl">{formatAmount(impact.unitsPerYear)}</dd>
            </div>
          </dl>
          <p className="mt-3 text-xs leading-relaxed text-muted">
            {format(t["impact.how"], {
              b: impact.buyers,
              u: f.perUnit,
              m: f.measure,
              basis: lang === "ms" ? f.basisMs : f.basisEn,
              c: f.co2PerUnitOfMeasure,
            })}
          </p>
        </>
      )}
    </section>
  );
}
