"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, CircleDashed, User, X } from "lucide-react";
import { useT } from "@/components/LangProvider";
import { StreamCover } from "@/components/StreamCover";
import { StreamIcon } from "@/components/StreamIcon";
import { VOTED_EVENT, type DeckCard } from "@/components/SwipeDeck";

export type IdeaItem = { card: DeckCard; mine: boolean; vote: boolean | null };

type Filter = "all" | "todo" | "done";

function rm(n: number) {
  return `RM${Number(n).toLocaleString("en-MY", { maximumFractionDigits: 2 })}`;
}

/**
 * Every published card, so people can go back to ideas they already swiped.
 * Each tile opens /validate/[id], which shows the vote form only to people who
 * have not voted yet (the votes table allows one vote per user per card).
 */
export function AllIdeas({ items: initial }: { items: IdeaItem[] }) {
  const { t } = useT();
  const [filter, setFilter] = useState<Filter>("all");
  // Votes cast in the swipe deck above since the page loaded.
  const [fresh, setFresh] = useState<Record<string, boolean>>({});
  useEffect(() => {
    const onVoted = (e: Event) => {
      const { id, wouldBuy } = (e as CustomEvent<{ id: string; wouldBuy: boolean }>).detail;
      setFresh((f) => ({ ...f, [id]: wouldBuy }));
    };
    window.addEventListener(VOTED_EVENT, onVoted);
    return () => window.removeEventListener(VOTED_EVENT, onVoted);
  }, []);
  const items = initial.map((i) => (i.card.id in fresh ? { ...i, vote: fresh[i.card.id] } : i));
  const shown = items.filter((i) => (filter === "all" ? true : filter === "todo" ? !i.mine && i.vote === null : i.vote !== null));
  const filters: [Filter, string][] = [
    ["all", t("val.filterAll")],
    ["todo", t("val.filterTodo")],
    ["done", t("val.filterDone")],
  ];

  return (
    <section id="all-ideas" aria-labelledby="all-ideas-title" className="scroll-mt-24 space-y-4 pt-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="all-ideas-title" className="text-2xl font-black tracking-tight">{t("val.all")}</h2>
          <p className="max-w-2xl text-sm text-muted">{t("val.allSub")}</p>
        </div>
        <div role="group" aria-label={t("val.filterLabel")} className="flex gap-1 rounded-full border border-line bg-surface p-1">
          {filters.map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={filter === key}
              onClick={() => setFilter(key)}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition ${filter === key ? "bg-brand text-on-brand" : "text-muted hover:text-ink"}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {items.length === 0 ? (
        <p className="card text-center text-sm text-muted">{t("val.allEmpty")}</p>
      ) : shown.length === 0 ? (
        <p className="card text-center text-sm text-muted">{t("val.filterEmpty")}</p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map(({ card, mine, vote }) => (
            <li key={card.id}>
              <Link
                href={`/validate/${card.id}`}
                className="group flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-sm transition hover:border-brand hover:shadow-md"
              >
                <div className="relative h-28 w-full overflow-hidden bg-gradient-to-br from-emerald-900 via-emerald-700 to-emerald-500">
                  {card.image_url ? (
                    <img src={card.image_url} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <StreamCover slug={card.streamSlug} />
                  )}
                  {card.streamName && (
                    <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-canvas/85 px-2 py-0.5 text-[11px] font-semibold text-brand-dark">
                      <StreamIcon slug={card.streamSlug} className="h-3 w-3" /> {card.streamName}
                    </span>
                  )}
                  <span className="absolute bottom-2 right-2 rounded-full bg-surface px-2.5 py-0.5 text-xs font-bold text-brand-dark shadow">
                    {rm(card.price_min)}
                    {card.price_max > card.price_min ? ` ${t("card.to")} ${rm(card.price_max)}` : ""}
                  </span>
                </div>
                <div className="flex flex-1 flex-col gap-2 p-3">
                  <h3 className="font-bold leading-snug group-hover:text-brand-dark">{card.title}</h3>
                  <p className="line-clamp-2 text-xs text-muted">{card.problem}</p>
                  <div className="mt-auto pt-1">
                    {mine ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-2.5 py-0.5 text-xs font-semibold text-muted">
                        <User className="h-3.5 w-3.5" aria-hidden="true" /> {t("val.yourCard")}
                      </span>
                    ) : vote === true ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-brand-light px-2.5 py-0.5 text-xs font-semibold text-brand-dark">
                        <Check className="h-3.5 w-3.5" aria-hidden="true" /> {t("val.youVotedYes")}
                      </span>
                    ) : vote === false ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-red-500/10 px-2.5 py-0.5 text-xs font-semibold text-red-800">
                        <X className="h-3.5 w-3.5" aria-hidden="true" /> {t("val.youVotedNo")}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full border border-brand px-2.5 py-0.5 text-xs font-semibold text-brand-dark">
                        <CircleDashed className="h-3.5 w-3.5" aria-hidden="true" /> {t("val.notVoted")}
                      </span>
                    )}
                  </div>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
