import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { StreamCover } from "@/components/StreamCover";
import { StreamIcon } from "@/components/StreamIcon";
import type { DeckCard } from "@/components/SwipeDeck";

export type LiveCounts = { votes: number; yes: number };

const rm = (n: number) => `RM${Number(n).toLocaleString("en-MY", { maximumFractionDigits: 2 })}`;

/** Landing-page showcase card: cover, short pitch, price and live vote results. */
export function LiveIdeaCard({
  card,
  counts,
  labels,
}: {
  card: DeckCard;
  counts: LiveCounts;
  labels: { live: string; wouldBuy: string; votes: string; firstVote: string; cta: string };
}) {
  const pct = counts.votes > 0 ? Math.round((100 * counts.yes) / counts.votes) : 0;
  return (
    <Link
      href={`/validate/${card.id}`}
      className="group flex h-full flex-col overflow-hidden rounded-3xl border border-line bg-surface shadow-sm transition duration-300 hover:-translate-y-1.5 hover:border-brand/50 hover:shadow-xl hover:shadow-emerald-950/10"
    >
      <div className="relative aspect-[16/10] overflow-hidden">
        <div className="h-full w-full transition duration-500 group-hover:scale-105">
          {card.image_url ? (
            <img src={card.image_url} alt="" className="h-full w-full object-cover" />
          ) : (
            <StreamCover slug={card.streamSlug} />
          )}
        </div>
        {card.streamName && (
          <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-black/45 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur-md">
            <StreamIcon slug={card.streamSlug} className="h-3.5 w-3.5" /> {card.streamName}
          </span>
        )}
        <span className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-black/45 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-300 backdrop-blur-md">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75 motion-reduce:hidden" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
          </span>
          {labels.live}
        </span>
      </div>

      <div className="flex flex-1 flex-col gap-4 p-5">
        <div>
          <h3 className="line-clamp-2 text-lg font-black leading-snug tracking-tight text-ink">{card.title}</h3>
          <p className="mt-1.5 line-clamp-2 text-sm text-muted">{card.solution}</p>
        </div>

        <div className="mt-auto space-y-3">
          <div className="flex items-end justify-between gap-3">
            <div>
              {counts.votes > 0 ? (
                <>
                  <p className="text-3xl font-black leading-none tracking-tighter text-brand">{pct}%</p>
                  <p className="mt-1 text-xs text-muted">{labels.wouldBuy} · {counts.votes} {labels.votes}</p>
                </>
              ) : (
                <p className="text-sm font-semibold text-brand">{labels.firstVote}</p>
              )}
            </div>
            <p className="rounded-full border border-line-strong px-3 py-1 text-sm font-bold text-ink">
              {rm(card.price_min)}
              {card.price_max > card.price_min ? `–${rm(card.price_max).slice(2)}` : ""}
            </p>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-track">
            <div className="h-full rounded-full bg-gradient-to-r from-emerald-600 to-lime-400" style={{ width: `${pct}%` }} />
          </div>
          <span className="flex items-center justify-between rounded-full bg-surface-2 px-4 py-2.5 text-sm font-bold text-ink transition group-hover:bg-brand group-hover:text-on-brand">
            {labels.cta}
            <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" aria-hidden="true" />
          </span>
        </div>
      </div>
    </Link>
  );
}
