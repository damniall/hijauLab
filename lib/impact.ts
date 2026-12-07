import type { ConceptStats } from "./types";
import type { Frequency } from "./config";

/**
 * Rough, transparent impact estimate for a concept (SDG 12).
 *
 * The idea: if everyone who said "would buy" follows through at the frequency
 * they gave in the micro-survey for one year, how much waste is kept out of
 * landfill, drains or burning, and how much CO2e is avoided?
 *
 * The per-unit factors are deliberately conservative planning assumptions, not
 * measurements. They are shown to the user so the numbers can be challenged.
 */
export type ImpactFactor = {
  /** kg of waste (or kWh for energy) per unit sold */
  perUnit: number;
  /** kg CO2e avoided per kg of waste (or per kWh) */
  co2PerUnitOfMeasure: number;
  measure: "kg" | "kWh";
  basisEn: string;
  basisMs: string;
};

export const IMPACT_FACTORS: Record<string, ImpactFactor> = {
  food: { perUnit: 2, co2PerUnitOfMeasure: 0.6, measure: "kg", basisEn: "food waste kept out of landfill, where it releases methane", basisMs: "sisa makanan tidak dihantar ke tapak pelupusan, tempat ia membebaskan metana" },
  plastic: { perUnit: 0.25, co2PerUnitOfMeasure: 1.5, measure: "kg", basisEn: "recycled plastic replacing new (virgin) plastic", basisMs: "plastik kitar semula menggantikan plastik baharu" },
  textile: { perUnit: 0.5, co2PerUnitOfMeasure: 3.5, measure: "kg", basisEn: "reused fabric replacing newly made textiles", basisMs: "fabrik guna semula menggantikan tekstil baharu" },
  "e-waste": { perUnit: 0.3, co2PerUnitOfMeasure: 2, measure: "kg", basisEn: "refurbished parts replacing new electronics", basisMs: "komponen baik pulih menggantikan elektronik baharu" },
  "agri-waste": { perUnit: 2, co2PerUnitOfMeasure: 0.4, measure: "kg", basisEn: "crop residue used instead of being burned in the open", basisMs: "sisa tanaman digunakan dan tidak dibakar secara terbuka" },
  "used-cooking-oil": { perUnit: 0.5, co2PerUnitOfMeasure: 2.5, measure: "kg", basisEn: "used cooking oil kept out of drains and given a second use", basisMs: "minyak masak terpakai tidak dibuang ke longkang dan diguna semula" },
  energy: { perUnit: 10, co2PerUnitOfMeasure: 0.7, measure: "kWh", basisEn: "electricity saved from the Malaysian grid", basisMs: "tenaga elektrik dijimatkan daripada grid Malaysia" },
};

const DEFAULT_FACTOR: ImpactFactor = { perUnit: 0.5, co2PerUnitOfMeasure: 1, measure: "kg", basisEn: "waste given a second use", basisMs: "sisa diberi kegunaan kedua" };

/** Purchases per year for each answer to "How often would you buy?" */
export const PURCHASES_PER_YEAR: Record<Frequency, number> = { once: 1, monthly: 12, weekly: 52, daily: 365 };

export type ImpactEstimate = {
  buyers: number;
  unitsPerYear: number;
  amount: number; // kg diverted or kWh saved
  co2Kg: number;
  factor: ImpactFactor;
};

export function estimateImpact(
  stats: Pick<ConceptStats, "frequency" | "frequency_yes" | "total_votes" | "yes_votes">,
  streamSlug: string | null | undefined,
): ImpactEstimate {
  const factor = (streamSlug && IMPACT_FACTORS[streamSlug]) || DEFAULT_FACTOR;
  // Only people who said "would buy" count. Without the would-buy breakdown
  // (database before migration 0003), scale all answers by the would-buy share.
  const freq = stats.frequency_yes ?? stats.frequency ?? { once: 0, monthly: 0, weekly: 0, daily: 0 };
  const share = stats.frequency_yes ? 1 : stats.total_votes > 0 ? stats.yes_votes / stats.total_votes : 0;
  let buyers = 0;
  let unitsPerYear = 0;
  for (const [f, n] of Object.entries(freq) as [Frequency, number][]) {
    buyers += (Number(n) || 0) * share;
    unitsPerYear += (Number(n) || 0) * share * (PURCHASES_PER_YEAR[f] ?? 0);
  }
  buyers = Math.round(buyers);
  unitsPerYear = Math.round(unitsPerYear);
  const amount = unitsPerYear * factor.perUnit;
  return { buyers, unitsPerYear, amount, co2Kg: amount * factor.co2PerUnitOfMeasure, factor };
}

/** 1234.5 -> "1,235"; 0.42 -> "0.4" */
export function formatAmount(n: number) {
  if (n >= 100) return Math.round(n).toLocaleString("en-MY");
  return (Math.round(n * 10) / 10).toLocaleString("en-MY");
}
