"use client";

import { StreamIcon } from "@/components/StreamIcon";

import Link from "next/link";
import { useState } from "react";
import { IdeaCard } from "@/components/IdeaCard";
import { useT } from "@/components/LangProvider";
import { MALAYSIAN_STATES } from "@/lib/config";
import type { Idea, WasteStream } from "@/lib/types";
import type { Lang } from "@/lib/i18n/dictionaries";

// Values go to the AI prompt in English; labels follow the chosen language.
const BUDGETS = [
  { value: "Under RM500", key: "gen.budget1" },
  { value: "RM500 to RM2,000", key: "gen.budget2" },
  { value: "RM2,000 to RM5,000", key: "gen.budget3" },
  { value: "RM5,000 to RM20,000", key: "gen.budget4" },
] as const;

export function GenerateForm({
  streams,
  lang,
  defaultState,
  defaultSkills,
}: {
  streams: WasteStream[];
  lang: Lang;
  defaultState: string;
  defaultSkills: string;
}) {
  const { t } = useT();
  const [streamId, setStreamId] = useState<number | null>(streams[0]?.id ?? null);
  const [ideas, setIdeas] = useState<Idea[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const slugFor = (id: number | null) => streams.find((s) => s.id === id)?.slug;

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!streamId) return;
    const fd = new FormData(e.currentTarget);
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/ai/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          streamId,
          budget: String(fd.get("budget")),
          location: String(fd.get("location")),
          skills: String(fd.get("skills") ?? ""),
          customer: String(fd.get("customer") ?? ""),
        }),
      });
      const body = (await res.json()) as { ideas?: Idea[]; error?: string };
      if (!res.ok || !body.ideas) setError(body.error ?? t("common.error"));
      else setIdeas(body.ideas);
    } catch {
      setError(t("common.error"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <form onSubmit={onSubmit} className="card space-y-5">
        <fieldset>
          <legend className="label">1. {t("gen.stream")}</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {streams.map((s) => (
              <label
                key={s.id}
                className="flex cursor-pointer items-center gap-2 rounded-xl border border-line-strong p-3 text-sm has-checked:border-brand has-checked:bg-brand-light has-checked:font-semibold has-focus-visible:ring-2 has-focus-visible:ring-brand/40"
              >
                <input type="radio" name="stream" value={s.id} checked={streamId === s.id} onChange={() => setStreamId(s.id)} className="sr-only" />
                <StreamIcon slug={s.slug} className="h-5 w-5 shrink-0 text-brand" />
                {lang === "ms" ? s.name_ms : s.name_en}
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="grid gap-4 sm:grid-cols-2">
          <legend className="label mb-2">{t("gen.constraints")}</legend>
          <div>
            <label htmlFor="budget" className="label">{t("gen.budget")}</label>
            <select id="budget" name="budget" defaultValue={BUDGETS[1].value} className="input">
              {BUDGETS.map((b) => <option key={b.value} value={b.value}>{t(b.key)}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="location" className="label">{t("gen.location")}</label>
            <select id="location" name="location" defaultValue={defaultState || "Johor"} className="input">
              {MALAYSIAN_STATES.map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="skills" className="label">{t("gen.skills")}</label>
            <input id="skills" name="skills" maxLength={200} defaultValue={defaultSkills} placeholder={t("gen.skillsPh")} className="input" />
          </div>
          <div>
            <label htmlFor="customer" className="label">{t("gen.customer")}</label>
            <input id="customer" name="customer" maxLength={200} placeholder={t("gen.customerPh")} className="input" />
          </div>
        </fieldset>

        <button type="submit" disabled={loading || !streamId} className="btn-primary w-full sm:w-auto">
          {loading ? t("common.loading") : t("gen.submit")}
        </button>
        {loading && (
          <p role="status" className="animate-pulse text-sm text-brand">{t("gen.loading")}</p>
        )}
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      </form>

      {ideas.length > 0 && (
        <section aria-labelledby="results" className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 id="results" className="text-lg font-bold">{t("gen.results")}</h2>
            <Link href="/ideas" className="text-sm font-semibold text-brand hover:underline">{t("ideas.title")} →</Link>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {ideas.map((idea) => (
              <IdeaCard
                key={idea.id}
                idea={idea}
                streamSlug={slugFor(idea.stream_id)}
                onRemixed={(n) => setIdeas((list) => [n, ...list])}
                onStatus={(u) => setIdeas((list) => list.map((x) => (x.id === u.id ? u : x)))}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
