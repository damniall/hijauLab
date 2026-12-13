"use client";

import { BookOpen, Check, Hand, HelpCircle, ListChecks, PartyPopper, X } from "lucide-react";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { castVote } from "@/lib/actions/votes";
import { ConceptCardView, type CardData } from "./ConceptCardView";
import { SurveyDialog } from "./SurveyDialog";
import { useT } from "./LangProvider";
import { format } from "@/lib/i18n/dictionaries";

export type DeckCard = CardData & { id: string };

/** Window event fired after a vote is saved: detail { id, wouldBuy }. */
export const VOTED_EVENT = "hijaulab:voted";

const HOWTO_KEY = "hijaulab-howto-seen";

/** First-visit explainer for Uji Bersama; dismissible and reopenable. */
function HowItWorks() {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of a saved preference
      if (!localStorage.getItem(HOWTO_KEY)) setOpen(true);
    } catch {
      /* ignore */
    }
  }, []);
  const close = () => {
    setOpen(false);
    try {
      localStorage.setItem(HOWTO_KEY, "1");
    } catch {
      /* ignore */
    }
  };
  if (!open) {
    return (
      <p className="text-center">
        <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-1 text-xs font-semibold text-muted hover:text-brand">
          <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" /> {t("howto.open")}
        </button>
      </p>
    );
  }
  const steps = [
    { Icon: BookOpen, title: t("howto.s1"), desc: t("howto.s1d") },
    { Icon: Hand, title: t("howto.s2"), desc: t("howto.s2d") },
    { Icon: ListChecks, title: t("howto.s3"), desc: t("howto.s3d") },
  ];
  return (
    <section aria-labelledby="howto-title" className="card border-brand/40 bg-brand-light/60">
      <h2 id="howto-title" className="text-sm font-bold">{t("howto.title")}</h2>
      <ol className="mt-3 grid gap-3 sm:grid-cols-3">
        {steps.map((s, i) => (
          <li key={i} className="flex gap-3 sm:flex-col sm:gap-2">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand text-on-brand">
              <s.Icon className="h-4 w-4" aria-hidden="true" />
            </span>
            <span>
              <span className="block text-sm font-semibold">{i + 1}. {s.title}</span>
              <span className="block text-xs text-muted">{s.desc}</span>
            </span>
          </li>
        ))}
      </ol>
      <div className="mt-3 text-right">
        <button type="button" onClick={close} className="btn-primary px-4 py-1.5 text-xs">{t("howto.ok")}</button>
      </div>
    </section>
  );
}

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
      // Lets the "All ideas" list on the same page show the new vote at once.
      window.dispatchEvent(new CustomEvent(VOTED_EVENT, { detail: { id: card.id, wouldBuy } }));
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
        <Link href="/validate#all-ideas" className="btn-outline mt-4 inline-flex">{t("val.seeAll")}</Link>
        {toast && <p role="status" className="mt-2 text-sm text-brand">{toast}</p>}
      </div>
    );
  }

  const offset = leaving === "right" ? 600 : leaving === "left" ? -600 : dx;
  const rotation = offset / 20;
  const hint = dx > 40 ? "yes" : dx < -40 ? "no" : null;

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <HowItWorks />
      <p className="text-center text-sm font-semibold text-muted" aria-live="polite">
        {cards.length - index === 1 ? t("val.waitingOne") : format(t("val.waiting"), { n: cards.length - index })}
      </p>
      <div className="mx-auto max-w-md space-y-4">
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
            // Let buttons inside the card (e.g. "See business model") work normally.
            if ((e.target as HTMLElement).closest("button, a, [data-no-drag]")) return;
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
          <ConceptCardView card={card} showCanvas="toggle" />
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

      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => vote(false)}
          disabled={Boolean(leaving)}
          className="flex items-center justify-center gap-2 rounded-full border-2 border-red-500 bg-surface px-4 py-3.5 text-base font-bold text-red-700 shadow-sm transition hover:bg-red-500/10 disabled:opacity-50"
        >
          <X className="h-5 w-5" aria-hidden="true" /> {t("val.no")}
        </button>
        <button
          type="button"
          onClick={() => vote(true)}
          disabled={Boolean(leaving)}
          className="flex items-center justify-center gap-2 rounded-full bg-brand px-4 py-3.5 text-base font-bold text-on-brand shadow-sm transition hover:bg-brand-dark disabled:opacity-50"
        >
          <Check className="h-5 w-5" aria-hidden="true" /> {t("val.yesBtn")}
        </button>
      </div>
      <p className="text-center text-xs text-muted">{t("val.tip")}</p>

      </div>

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
