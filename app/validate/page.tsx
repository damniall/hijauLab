import type { Metadata } from "next";
import { SwipeDeck } from "@/components/SwipeDeck";
import { requireProfile } from "@/lib/server/auth";
import { getT } from "@/lib/i18n/server";
import { toDeckCard } from "@/lib/cards";
import { AllIdeas, type IdeaItem } from "./AllIdeas";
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
      .order("featured", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(200),
    // Only this user's own votes (RLS "votes read own"); never anyone else's.
    supabase.from("votes").select("concept_id, would_buy").eq("user_id", user.id),
    supabase.from("waste_streams").select("*"),
  ]);

  const votes = new Map(((myVotes ?? []) as { concept_id: string; would_buy: boolean }[]).map((v) => [v.concept_id, v.would_buy]));
  const all = ((concepts ?? []) as Concept[]).map((c) => ({
    concept: c,
    card: toDeckCard(c, (streams ?? []) as WasteStream[], lang),
  }));
  // The swipe deck holds only cards by others that this user has not voted on.
  const cards = all.filter(({ concept }) => concept.owner_id !== user.id && !votes.has(concept.id)).map(({ card }) => card);
  const items: IdeaItem[] = all.map(({ concept, card }) => ({
    card,
    mine: concept.owner_id === user.id,
    vote: votes.has(concept.id) ? (votes.get(concept.id) as boolean) : null,
  }));

  return (
    <div className="space-y-4">
      <header className="text-center">
        <h1 className="text-3xl font-black tracking-tight sm:text-4xl">{t("val.title")}</h1>
        <p className="text-sm text-muted">{t("val.sub")}</p>
      </header>
      <SwipeDeck cards={cards} userEmail={user.email ?? ""} />
      <AllIdeas items={items} />
    </div>
  );
}
