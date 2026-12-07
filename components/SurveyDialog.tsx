"use client";

import { useEffect, useRef, useState } from "react";
import { submitSurvey } from "@/lib/actions/votes";
import { FREQUENCIES, type Frequency } from "@/lib/config";
import { useT } from "./LangProvider";

/** Micro-survey after a swipe (E3) with optional pre-registration (E4). */
export function SurveyDialog({
  voteId,
  conceptId,
  wouldBuy,
  priceHint,
  userEmail,
  onDone,
}: {
  voteId: string;
  conceptId: string;
  wouldBuy: boolean;
  priceHint: number;
  userEmail: string;
  onDone: (saved: boolean) => void;
}) {
  const { t } = useT();
  const ref = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const priceRaw = String(fd.get("price") ?? "").trim();
    const freq = fd.get("frequency");
    setBusy(true);
    setError(null);
    const res = await submitSurvey({
      voteId,
      conceptId,
      price_willing: priceRaw === "" ? null : Number(priceRaw),
      frequency: typeof freq === "string" && (FREQUENCIES as readonly string[]).includes(freq) ? (freq as Frequency) : null,
      reason: String(fd.get("reason") ?? ""),
      email: fd.get("notify") === "on" ? String(fd.get("email") ?? "") : "",
    });
    setBusy(false);
    if (res.error) setError(res.error);
    else onDone(true);
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby="survey-title"
      onCancel={(e) => {
        e.preventDefault();
        onDone(false);
      }}
      className="m-auto w-[min(92vw,28rem)] rounded-2xl border border-line bg-surface p-0 text-ink backdrop:bg-black/40 backdrop:backdrop-blur-sm"
    >
      <form onSubmit={onSubmit} className="space-y-4 p-5">
        <div>
          <h2 id="survey-title" className="text-lg font-bold">{t("val.survey")}</h2>
          <p className="text-sm text-muted">{wouldBuy ? `✓ ${t("val.yes")}` : `✕ ${t("val.no")}`}</p>
        </div>

        <div>
          <label htmlFor="sv-price" className="label">{t("val.price")}</label>
          <input id="sv-price" name="price" type="number" inputMode="decimal" min={0} step="0.5" placeholder={String(priceHint || "")} className="input" />
        </div>

        <fieldset>
          <legend className="label">{t("val.freq")}</legend>
          <div className="grid grid-cols-4 gap-1.5">
            {FREQUENCIES.map((f) => (
              <label key={f} className="cursor-pointer rounded-lg border border-line-strong px-1 py-2 text-center text-xs has-checked:border-brand has-checked:bg-brand has-checked:text-on-brand has-focus-visible:ring-2 has-focus-visible:ring-brand/40">
                <input type="radio" name="frequency" value={f} className="sr-only" />
                {t(`val.freq.${f}`)}
              </label>
            ))}
          </div>
        </fieldset>

        <div>
          <label htmlFor="sv-reason" className="label">{t("val.reason")}</label>
          <textarea id="sv-reason" name="reason" rows={2} maxLength={500} className="input" />
        </div>

        {wouldBuy && (
          <div className="space-y-2 rounded-lg bg-brand-light p-3">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="notify" className="accent-brand" />
              {t("val.notify")}
            </label>
            <label htmlFor="sv-email" className="sr-only">{t("auth.email")}</label>
            <input id="sv-email" name="email" type="email" defaultValue={userEmail} className="input" />
          </div>
        )}

        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <div className="flex gap-2">
          <button type="submit" disabled={busy} className="btn-primary flex-1">{busy ? t("common.loading") : t("val.submit")}</button>
          <button type="button" onClick={() => onDone(false)} className="btn-ghost">{t("val.skip")}</button>
        </div>
      </form>
    </dialog>
  );
}
