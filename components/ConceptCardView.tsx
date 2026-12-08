"use client";

import { useT } from "./LangProvider";

import { StreamIcon } from "./StreamIcon";
import { StreamCover } from "./StreamCover";
import type { Canvas } from "@/lib/types";

export type CardData = {
  title: string;
  image_url: string | null;
  problem: string;
  solution: string;
  price_min: number;
  price_max: number;
  impact: string;
  canvas?: Canvas | null;
  streamSlug?: string;
  streamName?: string;
};

function formatRM(n: number) {
  return `RM${Number(n).toLocaleString("en-MY", { maximumFractionDigits: 2 })}`;
}

/** Visual concept card used in the builder preview, the swipe feed and shared links. */
export function ConceptCardView({ card, showCanvas = false }: { card: CardData; showCanvas?: boolean }) {
  const { t } = useT();
  const canvasRows: [string, string | undefined][] = card.canvas
    ? [
        [t("concept.canvas.inputs"), card.canvas.inputs],
        [t("concept.canvas.waste"), card.canvas.waste_reused],
        [t("concept.canvas.customers"), card.canvas.customers],
        [t("concept.canvas.revenue"), card.canvas.revenue],
        [t("concept.canvas.cost"), card.canvas.cost],
      ]
    : [];
  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-md">
      <div className="relative aspect-[16/9] w-full bg-gradient-to-br from-emerald-900 via-emerald-700 to-emerald-500">
        {card.image_url ? (
          <img src={card.image_url} alt="" className="h-full w-full object-cover" draggable={false} />
        ) : (
          <StreamCover slug={card.streamSlug} />
        )}
        {card.streamName && (
          <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-canvas/80 px-2.5 py-0.5 text-xs font-semibold text-brand-dark">
            <StreamIcon slug={card.streamSlug} className="h-3.5 w-3.5" /> {card.streamName}
          </span>
        )}
        <span className="absolute bottom-3 right-3 rounded-full bg-surface px-3 py-1 text-sm font-bold text-brand-dark shadow">
          {formatRM(card.price_min)}
          {card.price_max > card.price_min ? ` ${t("card.to")} ${formatRM(card.price_max)}` : ""}
        </span>
      </div>
      <div className="space-y-3 p-4">
        <h2 className="text-xl font-bold leading-tight">{card.title || t("card.untitled")}</h2>
        {card.problem && (
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">{t("card.problem")}</p>
            <p className="text-sm">{card.problem}</p>
          </div>
        )}
        {card.solution && (
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">{t("card.solution")}</p>
            <p className="text-sm">{card.solution}</p>
          </div>
        )}
        {card.impact && (
          <p className="rounded-lg bg-brand-light px-3 py-2 text-sm text-brand-dark">
            {card.impact}
          </p>
        )}
        {showCanvas && canvasRows.some(([, v]) => v) && (
          <div>
            <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">{t("card.canvas")}</p>
            <dl className="grid grid-cols-2 gap-2 text-xs">
              {canvasRows.filter(([, v]) => v).map(([k, v]) => (
                <div key={k} className="rounded-lg border border-line p-2">
                  <dt className="font-semibold text-brand">{k}</dt>
                  <dd className="text-ink">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </div>
    </div>
  );
}
