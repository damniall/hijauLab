import type { Lang } from "@/lib/i18n/dictionaries";
import type { Canvas, ConceptText } from "@/lib/types";

type Translatable = { title: string; problem: string; solution?: string; impact?: string; canvas?: Canvas | null; translations?: Partial<Record<Lang, ConceptText>> | null };

/** The card's text in the viewer's language when a stored translation exists, otherwise the owner's text. */
export function localizeConcept<T extends Translatable>(c: T, lang: Lang): T {
  const tr = c.translations?.[lang];
  if (!tr) return c;
  return {
    ...c,
    title: tr.title || c.title,
    problem: tr.problem || c.problem,
    ...(c.solution !== undefined && { solution: tr.solution || c.solution }),
    ...(c.impact !== undefined && { impact: tr.impact ?? c.impact }),
    ...(c.canvas !== undefined && { canvas: c.canvas && tr.canvas ? tr.canvas : c.canvas }),
  };
}
