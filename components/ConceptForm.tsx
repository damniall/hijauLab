"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { saveConcept } from "@/lib/actions/concepts";
import { compressImage } from "@/lib/image";
import type { Canvas, WasteStream } from "@/lib/types";
import type { Lang } from "@/lib/i18n/dictionaries";
import { ConceptCardView } from "./ConceptCardView";
import { useT } from "./LangProvider";

export type ConceptDraft = {
  idea_id: string | null;
  stream_id: number | null;
  title: string;
  problem: string;
  solution: string;
  price_min: number;
  price_max: number;
  impact: string;
  image_url: string | null;
  canvas: Canvas;
  published: boolean;
};

const MAX_BYTES = 2 * 1024 * 1024;

export function ConceptForm({
  conceptId,
  initial,
  streams,
  userId,
  lang,
}: {
  conceptId: string | null;
  initial: ConceptDraft;
  streams: WasteStream[];
  userId: string;
  lang: Lang;
}) {
  const { t } = useT();
  const router = useRouter();
  const [draft, setDraft] = useState<ConceptDraft>(initial);
  const [busy, setBusy] = useState<null | "draft" | "publish" | "upload">(null);
  const [error, setError] = useState<string | null>(null);
  const stream = streams.find((s) => s.id === draft.stream_id);

  const set = <K extends keyof ConceptDraft>(key: K, value: ConceptDraft[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const setCanvas = (key: keyof Canvas, value: string) => setDraft((d) => ({ ...d, canvas: { ...d.canvas, [key]: value } }));

  async function onImage(file: File | undefined) {
    if (!file) return;
    setError(null);
    setBusy("upload");
    try {
      const blob = await compressImage(file);
      if (blob.size > MAX_BYTES) throw new Error(t("concept.imageTooLarge"));
      const path = `${userId}/${crypto.randomUUID()}.jpg`;
      const supabase = createClient();
      const { error: upErr } = await supabase.storage.from("concept-images").upload(path, blob, { contentType: "image/jpeg" });
      if (upErr) throw upErr;
      set("image_url", supabase.storage.from("concept-images").getPublicUrl(path).data.publicUrl);
    } catch (e) {
      setError(e instanceof Error && e.message === t("concept.imageTooLarge") ? e.message : t("concept.uploadFailed"));
    } finally {
      setBusy(null);
    }
  }

  async function submit(publish: boolean) {
    setBusy(publish ? "publish" : "draft");
    setError(null);
    const res = await saveConcept(conceptId, { ...draft, published: publish });
    if (res.error || !res.id) {
      setError(res.error ?? t("common.error"));
      setBusy(null);
      return;
    }
    router.push(`/concepts/${res.id}`);
    router.refresh();
  }

  const canvasFields: { key: keyof Canvas; label: string; hint: string }[] = [
    { key: "inputs", label: t("concept.canvas.inputs"), hint: t("concept.hint.inputs") },
    { key: "waste_reused", label: t("concept.canvas.waste"), hint: t("concept.hint.waste") },
    { key: "customers", label: t("concept.canvas.customers"), hint: t("concept.hint.customers") },
    { key: "revenue", label: t("concept.canvas.revenue"), hint: t("concept.hint.revenue") },
    { key: "cost", label: t("concept.canvas.cost"), hint: t("concept.hint.cost") },
  ];

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
      <form
        className="card space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          void submit(true);
        }}
      >
        <div>
          <label htmlFor="c-title" className="label">{t("concept.title")}</label>
          <input id="c-title" required maxLength={120} value={draft.title} onChange={(e) => set("title", e.target.value)} className="input" />
        </div>
        <div>
          <label htmlFor="c-stream" className="label">{t("gen.stream")}</label>
          <select
            id="c-stream"
            value={draft.stream_id ?? ""}
            onChange={(e) => set("stream_id", e.target.value ? Number(e.target.value) : null)}
            className="input"
          >
            <option value="">—</option>
            {streams.map((s) => (
              <option key={s.id} value={s.id}>{lang === "ms" ? s.name_ms : s.name_en}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="c-problem" className="label">{t("concept.problem")}</label>
          <textarea id="c-problem" required rows={3} maxLength={800} value={draft.problem} onChange={(e) => set("problem", e.target.value)} className="input" />
        </div>
        <div>
          <label htmlFor="c-solution" className="label">{t("concept.solution")}</label>
          <textarea id="c-solution" required rows={3} maxLength={800} value={draft.solution} onChange={(e) => set("solution", e.target.value)} className="input" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="c-min" className="label">{t("concept.priceMin")}</label>
            <input id="c-min" type="number" inputMode="decimal" min={0} step="0.5" required value={draft.price_min} onChange={(e) => set("price_min", Number(e.target.value))} className="input" />
          </div>
          <div>
            <label htmlFor="c-max" className="label">{t("concept.priceMax")}</label>
            <input id="c-max" type="number" inputMode="decimal" min={0} step="0.5" required value={draft.price_max} onChange={(e) => set("price_max", Number(e.target.value))} className="input" />
          </div>
        </div>
        <div>
          <label htmlFor="c-impact" className="label">{t("concept.impact")}</label>
          <textarea id="c-impact" rows={2} maxLength={500} value={draft.impact} onChange={(e) => set("impact", e.target.value)} placeholder={t("concept.impactPh")} className="input" />
        </div>

        <div>
          <span className="label">{t("concept.image")}</span>
          <div className="flex flex-wrap items-center gap-2">
            <label className="btn-outline cursor-pointer has-focus-visible:ring-2 has-focus-visible:ring-brand/40">
              <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => onImage(e.target.files?.[0])} />
              {busy === "upload" ? t("common.loading") : t("concept.upload")}
            </label>
            {draft.image_url && (
              <button type="button" className="btn-ghost" onClick={() => set("image_url", null)}>{t("concept.usePlaceholder")}</button>
            )}
            <span className="text-xs text-muted">{t("concept.imageHint")}</span>
          </div>
        </div>

        <fieldset className="space-y-3 rounded-xl border border-line p-3">
          <legend className="px-1 text-sm font-semibold text-brand">{t("concept.canvas")}</legend>
          {canvasFields.map((f) => (
            <div key={f.key}>
              <label htmlFor={`cv-${f.key}`} className="label">{f.label}</label>
              <input id={`cv-${f.key}`} maxLength={300} value={draft.canvas[f.key]} onChange={(e) => setCanvas(f.key, e.target.value)} placeholder={f.hint} className="input" />
            </div>
          ))}
        </fieldset>

        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={busy !== null} className="btn-primary">
            {busy === "publish" ? t("common.loading") : t("concept.publish")}
          </button>
          <button type="button" disabled={busy !== null} onClick={() => submit(false)} className="btn-outline">
            {busy === "draft" ? t("common.loading") : t("concept.saveDraft")}
          </button>
        </div>
      </form>

      <aside aria-label={t("concept.preview")} className="space-y-2 lg:sticky lg:top-20 lg:self-start">
        <p className="text-sm font-semibold text-muted">{t("concept.preview")}</p>
        <ConceptCardView
          showCanvas
          card={{
            ...draft,
            streamSlug: stream?.slug,
            streamName: stream ? (lang === "ms" ? stream.name_ms : stream.name_en) : undefined,
          }}
        />
      </aside>
    </div>
  );
}
