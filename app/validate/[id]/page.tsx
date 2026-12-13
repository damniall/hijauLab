import { format } from "@/lib/i18n/dictionaries";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SwipeDeck } from "@/components/SwipeDeck";
import { ConceptCardView } from "@/components/ConceptCardView";
import { Comments } from "./Comments";
import { ShareButtons } from "@/components/ShareButtons";
import { SITE_URL } from "@/lib/config";
import { getSession } from "@/lib/server/auth";
import { getT } from "@/lib/i18n/server";
import { toDeckCard } from "@/lib/cards";
import { localizeConcept } from "@/lib/concept-lang";
import type { Comment, Concept, WasteStream } from "@/lib/types";

export async function generateMetadata({ params }: PageProps<"/validate/[id]">): Promise<Metadata> {
  const { id } = await params;
  const { supabase } = await getSession();
  const { data } = await supabase.from("concepts").select("*").eq("id", id).maybeSingle();
  const { t, lang } = await getT();
  const row = data ? localizeConcept(data as Concept, lang) : null;
  if (!row) return { title: t("idea.concept") };
  const title = format(t("val.metaWouldBuy"), { title: row.title });
  const description = row.problem ? row.problem.slice(0, 180) : t("og.cta");
  // Link previews: the title, problem and the generated card image (opengraph-image.tsx).
  return { title, description, openGraph: { title, description, siteName: "HijauLab", type: "website" }, twitter: { card: "summary_large_image", title, description } };
}

// Public share / QR target for a single card (E6).
export default async function SharedConceptPage({ params }: PageProps<"/validate/[id]">) {
  const { id } = await params;
  const { supabase, user } = await getSession();
  const { t, lang } = await getT();

  const { data } = await supabase.from("concepts").select("*").eq("id", id).maybeSingle();
  const concept = data as Concept | null;
  if (!concept || (!concept.published && concept.owner_id !== user?.id)) notFound();

  const [{ data: streams }, voteRes, { data: comments }] = await Promise.all([
    supabase.from("waste_streams").select("*"),
    user
      ? supabase.from("votes").select("id, would_buy").eq("concept_id", id).eq("user_id", user.id).maybeSingle()
      : Promise.resolve({ data: null }),
    supabase.from("comments").select("*").eq("concept_id", id).eq("hidden", false).order("created_at", { ascending: false }).limit(50),
  ]);
  const card = toDeckCard(concept, (streams ?? []) as WasteStream[], lang);
  const isOwner = user?.id === concept.owner_id;
  const myVote = voteRes.data as { id: string; would_buy: boolean } | null;
  const hasVoted = Boolean(myVote);

  return (
    <div className="mx-auto max-w-md space-y-6">
      {!user ? (
        <>
          <ConceptCardView card={card} showCanvas />
          <Link href={`/login?next=/validate/${id}`} className="btn-primary w-full py-3 text-base">
            {t("val.loginToVote")}
          </Link>
        </>
      ) : isOwner || hasVoted ? (
        <>
          <ConceptCardView card={card} showCanvas />
          <p className="rounded-lg bg-brand-light p-3 text-center text-sm text-brand-dark">
            {isOwner ? t("val.own") : (
              <>
                <span className="block font-semibold">{myVote?.would_buy ? t("val.youVotedYes") : t("val.youVotedNo")}</span>
                {t("val.voted")}
              </>
            )}
          </p>
          <div className="flex justify-center gap-2">
            {isOwner && <Link href={`/concepts/${id}`} className="btn-primary">{t("dash.title")}</Link>}
            <Link href="/validate#all-ideas" className="btn-outline">{t("val.seeAll")}</Link>
          </div>
        </>
      ) : (
        <SwipeDeck cards={[card]} userEmail={user.email ?? ""} />
      )}

      {concept.published && !concept.hidden && (
        <section aria-labelledby="share-idea" className="card space-y-3">
          <div>
            <h2 id="share-idea" className="font-bold">{t("share.title")}</h2>
            <p className="text-sm text-muted">{t("share.hint")}</p>
          </div>
          <ShareButtons url={`${SITE_URL}/validate/${id}`} title={concept.title} message={t("dash.waMsg")} />
        </section>
      )}

      <Comments conceptId={id} comments={(comments ?? []) as Comment[]} canPost={Boolean(user) && concept.published} />
    </div>
  );
}
