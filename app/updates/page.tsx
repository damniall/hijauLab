import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { Check, CircleDashed, MessageSquare, Sparkles, X } from "lucide-react";
import { requireProfile } from "@/lib/server/auth";
import { getT } from "@/lib/i18n/server";
import { format } from "@/lib/i18n/dictionaries";
import { toDeckCard } from "@/lib/cards";
import { localizeConcept } from "@/lib/concept-lang";
import { StreamIcon } from "@/components/StreamIcon";
import { UPDATES_SEEN_COOKIE, commentsOnMyCards, publishedWhen, recentPublished, seenSince } from "@/lib/updates";
import { MarkSeen } from "./MarkSeen";
import { PushToggle } from "@/components/PushToggle";
import type { Concept, WasteStream } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("updates.title") };
}

export default async function UpdatesPage() {
  const { supabase, user } = await requireProfile("/updates");
  const { t, lang } = await getT();
  const since = seenSince((await cookies()).get(UPDATES_SEEN_COOKIE)?.value);
  const locale = lang === "ms" ? "ms-MY" : "en-MY";
  const when = (iso: string) => new Date(iso).toLocaleString(locale, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

  const [recent, comments] = await Promise.all([recentPublished(supabase, user.id, 30), commentsOnMyCards(supabase, user.id, 20)]);
  const ideaIds = recent.map((r) => r.id);
  const commentCardIds = [...new Set(comments.map((c) => c.concept_id))];

  const [{ data: concepts }, { data: myCards }, { data: myVotes }, { data: streams }] = await Promise.all([
    ideaIds.length ? supabase.from("concepts").select("*").in("id", ideaIds) : Promise.resolve({ data: [] }),
    commentCardIds.length ? supabase.from("concepts").select("*").in("id", commentCardIds) : Promise.resolve({ data: [] }),
    ideaIds.length ? supabase.from("votes").select("concept_id, would_buy").eq("user_id", user.id).in("concept_id", ideaIds) : Promise.resolve({ data: [] }),
    supabase.from("waste_streams").select("*"),
  ]);

  const byId = new Map(((concepts ?? []) as Concept[]).map((c) => [c.id, c]));
  const votes = new Map(((myVotes ?? []) as { concept_id: string; would_buy: boolean }[]).map((v) => [v.concept_id, v.would_buy]));
  const titles = new Map(((myCards ?? []) as Concept[]).map((c) => [c.id, localizeConcept(c, lang).title]));
  const ideas = recent
    .filter((r) => byId.has(r.id))
    .map((r) => ({
      card: toDeckCard(byId.get(r.id)!, (streams ?? []) as WasteStream[], lang),
      at: publishedWhen(r),
      isNew: new Date(publishedWhen(r)) > since,
      vote: votes.has(r.id) ? (votes.get(r.id) as boolean) : null,
    }));

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <MarkSeen />
      <header className="text-center">
        <h1 className="text-3xl font-black tracking-tight sm:text-4xl">{t("updates.title")}</h1>
        <p className="text-sm text-muted">{t("updates.sub")}</p>
        <p className="mt-1 text-xs text-muted">{t("updates.seenNote")}</p>
      </header>

      <PushToggle />

      <section aria-labelledby="new-ideas" className="space-y-3">
        <h2 id="new-ideas" className="flex items-center gap-2 text-lg font-bold">
          <Sparkles className="h-5 w-5 text-brand" aria-hidden="true" /> {t("updates.newIdeas")}
        </h2>
        {ideas.length === 0 ? (
          <p className="card text-center text-sm text-muted">{t("updates.none")}</p>
        ) : (
          <ul className="space-y-2">
            {ideas.map(({ card, at, isNew, vote }) => (
              <li key={card.id}>
                <Link
                  href={`/validate/${card.id}`}
                  className={`flex items-center gap-3 rounded-2xl border p-3 transition hover:border-brand ${isNew ? "border-brand/50 bg-brand-light/50" : "border-line bg-surface"}`}
                >
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-brand-dark">
                    <StreamIcon slug={card.streamSlug} className="h-5 w-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      {isNew && <span className="shrink-0 rounded-full bg-brand px-2 py-0.5 text-[10px] font-bold uppercase text-on-brand">{t("updates.newBadge")}</span>}
                      <span className="truncate font-semibold">{card.title}</span>
                    </span>
                    <span className="block text-xs text-muted">
                      {format(t("updates.posted"), { date: when(at) })}
                      {card.streamName ? ` · ${card.streamName}` : ""}
                    </span>
                  </span>
                  {vote === true ? (
                    <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-brand-dark">
                      <Check className="h-4 w-4" aria-hidden="true" /> <span className="max-sm:sr-only">{t("val.youVotedYes")}</span>
                    </span>
                  ) : vote === false ? (
                    <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-red-800">
                      <X className="h-4 w-4" aria-hidden="true" /> <span className="max-sm:sr-only">{t("val.youVotedNo")}</span>
                    </span>
                  ) : (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-brand px-3 py-1 text-xs font-bold text-on-brand">
                      <CircleDashed className="h-3.5 w-3.5" aria-hidden="true" /> {t("updates.vote")}
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="my-comments" className="space-y-3">
        <h2 id="my-comments" className="flex items-center gap-2 text-lg font-bold">
          <MessageSquare className="h-5 w-5 text-brand" aria-hidden="true" /> {t("updates.comments")}
        </h2>
        {comments.length === 0 ? (
          <p className="card text-center text-sm text-muted">{t("updates.noComments")}</p>
        ) : (
          <ul className="space-y-2">
            {comments.map((c) => {
              const isNew = new Date(c.created_at) > since;
              return (
                <li key={c.id}>
                  <Link
                    href={`/validate/${c.concept_id}`}
                    className={`block rounded-2xl border p-3 transition hover:border-brand ${isNew ? "border-brand/50 bg-brand-light/50" : "border-line bg-surface"}`}
                  >
                    <span className="flex items-center gap-2 text-xs text-muted">
                      {isNew && <span className="rounded-full bg-brand px-2 py-0.5 text-[10px] font-bold uppercase text-on-brand">{t("updates.newBadge")}</span>}
                      <span className="truncate">{format(t("updates.commentOn"), { title: titles.get(c.concept_id) ?? "" })}</span>
                      <span className="ml-auto shrink-0">{when(c.created_at)}</span>
                    </span>
                    <span className="mt-1 line-clamp-3 block text-sm">{c.body}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
