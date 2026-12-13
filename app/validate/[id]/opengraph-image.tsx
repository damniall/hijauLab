import { createClient } from "@supabase/supabase-js";
import { conceptCard, siteCard, OG_SIZE } from "@/lib/og";
import { dictionaries } from "@/lib/i18n/dictionaries";
import { localizeConcept } from "@/lib/concept-lang";
import type { Concept } from "@/lib/types";
import { getLang } from "@/lib/i18n/server";

// Link preview for a shared concept card: title, waste stream, planned price and the
// ask to vote. Messaging apps fetch it without cookies, so it uses the anon key and
// only ever sees published, visible cards (RLS). No vote counts, so it never sways a vote.
export const alt = "HijauLab concept card";
export const size = OG_SIZE;
export const contentType = "image/png";

type Row = { title: string; problem: string; translations?: Concept["translations"]; price_min: number; price_max: number; image_url: string | null; waste_streams: { slug: string; name_en: string; name_ms: string } | null };

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const lang = await getLang();
  const t = dictionaries[lang];
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data } = await supabase
    .from("concepts")
    .select("*, waste_streams(slug, name_en, name_ms)")
    .eq("id", id)
    .eq("published", true)
    .eq("hidden", false)
    .maybeSingle();
  if (!data) return siteCard({ tagline: t["og.site"] });
  const c = localizeConcept(data as Row, lang);
  const s = c.waste_streams;
  return conceptCard({
    title: c.title,
    problem: c.problem,
    stream: s ? (lang === "ms" ? s.name_ms : s.name_en) : undefined,
    slug: s?.slug,
    priceMin: Number(c.price_min),
    priceMax: Number(c.price_max),
    photo: c.image_url,
    ask: t["og.wouldBuy"],
    cta: t["og.cta"],
  });
}
