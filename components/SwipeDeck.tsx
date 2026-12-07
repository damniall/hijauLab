"use client";

import { PartyPopper } from "lucide-react";

import { useCallback, useEffect, useRef, useState } from "react";
import { castVote } from "@/lib/actions/votes";
import { ConceptCardView, type CardData } from "./ConceptCardView";
import { SurveyDialog } from "./SurveyDialog";
import { useT } from "./LangProvider";

export type DeckCard = CardData & { id: string };

const THRESHOLD = 110; // px of drag before a swipe counts

/**
 * Swipe feed (E1, E2). Works with touch/mouse drag, the two buttons, and the
 * left/right arrow keys, so it is usable without gestures.
 */
export function SwipeDeck({ cards, userEmail }: { cards: DeckCard[]; userEmail: string }) {
  const { t } = useT();
  const [index, setIndex] = useState(0);
  const [dx, setDx] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [leaving, setLeaving] = useState<null | "left" | "right">(null);
  const [pendingVote, setPendingVote] = useState<{ voteId: string; card: DeckCard; wouldBuy: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const startX = useRef(0);
  const busy = useRef(false);

  const card = cards[index];

  const vote = useCallback(
    async (wouldBuy: boolean) => {
      if (!card || busy.current || pendingVote) return;
      busy.current = true;
      setError(null);
      setLeaving(wouldBuy ? "right" : "left");
      const res = await castVote({ conceptId: card.id, wouldBuy });
      busy.current = false;
      if (res.error || !res.voteId) {
        setLeaving(null);
        setDx(0);
        setError(res.error ?? t("common.error"));
        // Already voted: move on instead of getting stuck.
        if (res.error?.includes("already")) setIndex((i) => i + 1);
        return;
      }
      setPendingVote({ voteId: res.voteId, card, wouldBuy });
    },
    [card, pendingVote, t],
  );

  function next(message?: string) {
    setPendingVote(null);
    setLeaving(null);
    setDx(0);
    setIndex((i) => i + 1);
    if (message) {
      setToast(message);
      setTimeout(() => setToast(null), 2500);
    }
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (pendingVote) return;
      const target = e.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      if (e.key === "ArrowRight") void vote(true);
      if (e.key === "ArrowLeft") void vote(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [vote, pendingVote]);

  if (!card) {
    return (
      <div className="card py-12 text-center">
        <PartyPopper className="mx-auto h-10 w-10 text-brand" aria-hidden="true" />
        <p className="mt-2 font-semibold">{t("val.empty")}</p>
        {toast && <p role="status" className="mt-2 text-sm text-brand">{toast}</p>}
      </div>
    );
  }

  const offset = leaving === "right" ? 600 : leaving === "left" ? -600 : dx;
  const rotation = offset / 20;
  const hint = dx > 40 ? "yes" : dx < -40 ? "no" : null;

  return (
    <div className="mx-auto max-w-md space-y-4">
      <p className="text-center text-xs text-muted" aria-live="polite">
        {index + 1} / {cards.length}
      </p>
      <div className="relative">
        {cards[index + 1] && (
          <div className="pointer-events-none absolute inset-0 scale-95 opacity-60" aria-hidden="true">
            <ConceptCardView card={cards[index + 1]} />
          </div>
        )}
        <div
          className="relative touch-pan-y select-none"
          style={{
            transform: `translateX(${offset}px) rotate(${rotation}deg)`,
            transition: dragging ? "none" : "transform 300ms ease",
            cursor: dragging ? "grabbing" : "grab",
          }}
          onPointerDown={(e) => {
            if (pendingVote || leaving) return;
            startX.current = e.clientX;
            setDragging(true);
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => dragging && setDx(e.clientX - startX.current)}
          onPointerUp={() => {
            if (!dragging) return;
            setDragging(false);
            if (dx > THRESHOLD) void vote(true);
            else if (dx < -THRESHOLD) void vote(false);
            else setDx(0);
          }}
          onPointerCancel={() => {
            setDragging(false);
            setDx(0);
          }}
        >
          <ConceptCardView card={card} showCanvas />
          {hint && (
            <span
              aria-hidden="true"
              className={`absolute top-6 rounded-lg border-4 px-3 py-1 text-xl font-black uppercase ${
                hint === "yes" ? "left-6 -rotate-12 border-brand bg-canvas/80 text-brand" : "right-6 rotate-12 border-red-500 bg-canvas/80 text-red-700"
              }`}
            >
              {hint === "yes" ? t("val.yes") : t("val.no")}
            </span>
          )}
        </div>
      </div>

      {error && <p role="alert" className="text-center text-sm text-red-700">{error}</p>}
      {toast && <p role="status" className="text-center text-sm font-semibold text-brand">{toast}</p>}

      <div className="flex justify-center gap-6">
        <button
          type="button"
          onClick={() => vote(false)}
          disabled={Boolean(leaving)}
          aria-label={t("val.no")}
          className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-red-500 bg-surface text-2xl text-red-700 shadow hover:bg-red-500/10 disabled:opacity-50"
        >
          ✕
        </button>
        <button
          type="button"
          onClick={() => vote(true)}
          disabled={Boolean(leaving)}
          aria-label={t("val.yes")}
          className="flex h-16 w-16 items-center justify-center rounded-full bg-brand text-2xl text-on-brand shadow hover:bg-brand-dark disabled:opacity-50"
        >
          ✓
        </button>
      </div>
      <p className="text-center text-xs text-muted">← {t("val.no")} · {t("val.yes")} →</p>

      {pendingVote && (
        <SurveyDialog
          voteId={pendingVote.voteId}
          conceptId={pendingVote.card.id}
          wouldBuy={pendingVote.wouldBuy}
          priceHint={pendingVote.card.price_min}
          userEmail={userEmail}
          onDone={(saved) => next(saved ? t("val.thanks") : undefined)}
        />
      )}
    </div>
  );
}
