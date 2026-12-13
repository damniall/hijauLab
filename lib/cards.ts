import { localizeConcept } from "@/lib/concept-lang";
import type { Concept, WasteStream } from "./types";
import type { Lang } from "./i18n/dictionaries";
import type { DeckCard } from "@/components/SwipeDeck";

export function toDeckCard(original: Concept, streams: WasteStream[], lang: Lang): DeckCard {
  const c = localizeConcept(original, lang);
  const s = streams.find((x) => x.id === c.stream_id);
  return {
    id: c.id,
    title: c.title,
    image_url: c.image_url,
    problem: c.problem,
    solution: c.solution,
    price_min: Number(c.price_min),
    price_max: Number(c.price_max),
    impact: c.impact,
    canvas: c.canvas,
    streamSlug: s?.slug,
    streamName: s ? (lang === "ms" ? s.name_ms : s.name_en) : undefined,
  };
}
