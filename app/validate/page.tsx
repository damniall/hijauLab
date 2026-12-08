import type { Metadata } from "next";
import { SwipeDeck } from "@/components/SwipeDeck";
import { requireProfile } from "@/lib/server/auth";
import { getT } from "@/lib/i18n/server";
import { toDeckCard } from "@/lib/cards";
import type { Concept, WasteStream } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("val.title") };
}

export default async function ValidatePage() {
  const { supabase, user } = await requireProfile("/validate");
  const { t, lang } = await getT();

  const [{ data: concepts }, { data: myVotes }, { data: streams }] = await Promise.all([
    supabase
      .from("concepts")
      .select("*")
      .eq("published", true)
      .eq("hidden", false)
      .neq("owner_id", user.id)
      .order("featured", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(100),
    supabase.from("votes").select("concept_id").eq("user_id", user.id),
    supabase.from("waste_streams").select("*"),
  ]);

  const voted = new Set(((myVotes ?? []) as { concept_id: string }[]).map((v) => v.concept_id));
  const cards = ((concepts ?? []) as Concept[])
    .filter((c) => !voted.has(c.id))
    .map((c) => toDeckCard(c, (streams ?? []) as WasteStream[], lang));

  return (
    <div className="space-y-4">
      <header className="text-center">
        <h1 className="text-3xl font-black tracking-tight sm:text-4xl">{t("val.title")}</h1>
        <p className="text-sm text-muted">{t("val.sub")}</p>
      </header>
      <SwipeDeck cards={cards} userEmail={user.email ?? ""} />
    </div>
  );
}
