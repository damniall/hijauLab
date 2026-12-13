"use client";

import type { DictKey } from "@/lib/i18n/dictionaries";

import { Languages, Shuffle } from "lucide-react";
import { StreamIcon } from "./StreamIcon";

import Link from "next/link";
import { useState, useTransition } from "react";
import { moveIdea, setIdeaStatus, updateIdea } from "@/lib/actions/ideas";
import { SCAMPER, type ScamperTechnique } from "@/lib/config";
import type { Idea } from "@/lib/types";
import { useT } from "./LangProvider";

const SCAMPER_LABEL: Record<ScamperTechnique, DictKey> = {
  substitute: "scamper.substitute",
  combine: "scamper.combine",
  adapt: "scamper.adapt",
  modify: "scamper.modify",
  put_to_other_use: "scamper.put_to_other_use",
  eliminate: "scamper.eliminate",
  reverse: "scamper.reverse",
};

const SCAMPER_HINT: Record<ScamperTechnique, DictKey> = {
  substitute: "scamper.substituteHint",
  combine: "scamper.combineHint",
  adapt: "scamper.adaptHint",
  modify: "scamper.modifyHint",
  put_to_other_use: "scamper.put_to_other_useHint",
  eliminate: "scamper.eliminateHint",
  reverse: "scamper.reverseHint",
};

const MALAY_WORDS = /\b(yang|dan|untuk|dengan|kepada|daripada|ini|pelajar|sisa|jualan|setiap|boleh|kos|secara)\b/gi;

/** Rough guess at the language an idea is written in, to offer translation the other way. */
function looksMalay(i: Idea) {
  const text = [i.title, i.concept, i.customer, i.revenue_model].join(" ");
  return (text.match(MALAY_WORDS)?.length ?? 0) >= 3;
}

type Props = {
  idea: Idea;
  streamSlug?: string;
  /** Show rank controls (shortlist section). */
  rankable?: { isFirst: boolean; isLast: boolean; position: number };
  /** Called with the new idea when a SCAMPER remix succeeds. */
  onRemixed?: (idea: Idea) => void;
  /** Called after status changes (used on the generator page). */
  onStatus?: (idea: Idea) => void;
};

export function IdeaCard({ idea: ideaProp, streamSlug, rankable, onRemixed, onStatus }: Props) {
  const { t } = useT();
  const [pending, start] = useTransition();
  const [editing, setEditing] = useState(false);
  const [remixing, setRemixing] = useState<ScamperTechnique | null>(null);
  const [showRemix, setShowRemix] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Translation and edits update the card at once, without waiting for the page to reload.
  const [local, setLocal] = useState<(IdeaValues & { id: string }) | null>(null);
  const idea: Idea = local && local.id === ideaProp.id ? { ...ideaProp, ...local } : ideaProp;
  const [translating, setTranslating] = useState(false);
  const toLang = looksMalay(idea) ? "en" : "ms";

  async function translate() {
    setTranslating(true);
    setError(null);
    try {
      const res = await fetch("/api/ai/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ideaId: idea.id, to: toLang }),
      });
      const body = (await res.json()) as { idea?: Idea; error?: string };
      if (!res.ok || !body.idea) setError(body.error ?? t("common.error"));
      else {
        const { id, title, concept, customer, revenue_model, impact } = body.idea;
        setLocal({ id, title, concept, customer, revenue_model, impact });
      }
    } catch {
      setError(t("common.error"));
    } finally {
      setTranslating(false);
    }
  }

  function changeStatus(status: Idea["status"]) {
    start(async () => {
      const res = await setIdeaStatus(idea.id, status);
      if (res.error) setError(res.error);
      else onStatus?.({ ...idea, status });
    });
  }

  async function remix(technique: ScamperTechnique) {
    setRemixing(technique);
    setError(null);
    try {
      const res = await fetch("/api/ai/remix", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ideaId: idea.id, technique }),
      });
      const body = (await res.json()) as { idea?: Idea; error?: string };
      if (!res.ok || !body.idea) setError(body.error ?? t("common.error"));
      else {
        onRemixed?.(body.idea);
        setShowRemix(false);
      }
    } catch {
      setError(t("common.error"));
    } finally {
      setRemixing(null);
    }
  }

  if (editing) {
    return (
      <IdeaEditor
        idea={idea}
        onCancel={() => setEditing(false)}
        onSave={(values) =>
          start(async () => {
            const res = await updateIdea(idea.id, values);
            if (res.error) setError(res.error);
            else {
              setLocal({ id: idea.id, ...values });
              setEditing(false);
            }
          })
        }
        pending={pending}
        error={error}
      />
    );
  }

  return (
    <article className={`card space-y-2 ${idea.status === "archived" ? "opacity-70" : ""}`}>
      <div className="flex items-start gap-2">
        {rankable && (
          <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand text-xs font-bold text-on-brand">
            {rankable.position}
          </span>
        )}
        <h3 className="flex-1 font-semibold leading-snug">
          {streamSlug && <StreamIcon slug={streamSlug} className="mr-1.5 inline h-4 w-4 -translate-y-px text-brand" />}
          {idea.title}
        </h3>
        {idea.source !== "manual" && (
          <span className="rounded-full bg-brand-light px-2 py-0.5 text-[10px] font-semibold uppercase text-brand-dark">
            {idea.source === "ai" ? t("idea.ai") : t("idea.remixTag")}
          </span>
        )}
      </div>
      {idea.concept && <p className="text-sm text-ink">{idea.concept}</p>}
      <dl className="grid gap-1 text-xs text-muted">
        {idea.customer && <div><dt className="inline font-semibold text-ink">{t("idea.customer")}: </dt><dd className="inline">{idea.customer}</dd></div>}
        {idea.revenue_model && <div><dt className="inline font-semibold text-ink">{t("idea.revenue")}: </dt><dd className="inline">{idea.revenue_model}</dd></div>}
        {idea.impact && <div><dt className="inline font-semibold text-ink">{t("idea.impact")}: </dt><dd className="inline">{idea.impact}</dd></div>}
      </dl>

      {error && <p role="alert" className="text-xs text-red-700">{error}</p>}

      <div className="flex flex-wrap gap-2 pt-1">
        {idea.status === "shortlisted" ? (
          <>
            <Link href={`/concepts/new?idea=${idea.id}`} className="btn-primary px-3 py-1.5 text-xs">{t("ideas.build")}</Link>
            <button type="button" disabled={pending} onClick={() => changeStatus("saved")} className="btn-ghost px-3 py-1.5 text-xs">
              ☆ {t("ideas.unshortlist")}
            </button>
          </>
        ) : idea.status === "saved" ? (
          <button type="button" disabled={pending} onClick={() => changeStatus("shortlisted")} className="btn-outline px-3 py-1.5 text-xs">
            ★ {t("ideas.shortlist")}
          </button>
        ) : (
          <button type="button" disabled={pending} onClick={() => changeStatus("saved")} className="btn-outline px-3 py-1.5 text-xs">
            {t("ideas.restore")}
          </button>
        )}
        {rankable && (
          <>
            <button type="button" aria-label={t("idea.moveUp")} disabled={pending || rankable.isFirst} onClick={() => start(async () => { await moveIdea(idea.id, "up"); })} className="btn-ghost px-2 py-1.5 text-xs">▲</button>
            <button type="button" aria-label={t("idea.moveDown")} disabled={pending || rankable.isLast} onClick={() => start(async () => { await moveIdea(idea.id, "down"); })} className="btn-ghost px-2 py-1.5 text-xs">▼</button>
          </>
        )}
        {idea.status !== "archived" && (
          <>
            <button type="button" onClick={() => setEditing(true)} className="btn-ghost px-3 py-1.5 text-xs">{t("ideas.edit")}</button>
            <button type="button" disabled={pending} onClick={() => changeStatus("archived")} className="btn-ghost px-3 py-1.5 text-xs">{t("ideas.archive")}</button>
          </>
        )}
        {onRemixed && idea.status !== "archived" && (
          <button type="button" aria-expanded={showRemix} onClick={() => setShowRemix((v) => !v)} className="btn-ghost px-3 py-1.5 text-xs">
            <Shuffle className="h-3.5 w-3.5" aria-hidden="true" /> {t("gen.remix")}
          </button>
        )}
        {idea.status !== "archived" && (
          <button type="button" disabled={translating} onClick={translate} className="btn-ghost px-3 py-1.5 text-xs">
            <Languages className="h-3.5 w-3.5" aria-hidden="true" />{" "}
            {translating ? t("idea.translating") : toLang === "en" ? t("idea.translateToEn") : t("idea.translateToMs")}
          </button>
        )}
      </div>

      {showRemix && onRemixed && (
        <div className="space-y-2 rounded-lg bg-brand-light p-2" role="group" aria-label={t("gen.remix")}>
          <p className="text-xs text-brand-dark">{t("scamper.hint")}</p>
          <div className="flex flex-wrap gap-1.5">
          {SCAMPER.map((tech) => (
            <button
              key={tech}
              type="button"
              disabled={remixing !== null}
              onClick={() => remix(tech)}
              title={t(SCAMPER_HINT[tech])}
              className="rounded-full border border-brand bg-surface px-2.5 py-1 text-xs font-medium text-brand hover:bg-brand hover:text-on-brand disabled:opacity-60"
            >
              {remixing === tech ? t("gen.remixing") : t(SCAMPER_LABEL[tech])}
            </button>
          ))}
          </div>
        </div>
      )}
    </article>
  );
}

type IdeaValues = { title: string; concept: string; customer: string; revenue_model: string; impact: string };

export function IdeaEditor({
  idea,
  onSave,
  onCancel,
  pending,
  error,
}: {
  idea?: Partial<IdeaValues>;
  onSave: (values: IdeaValues) => void;
  onCancel?: () => void;
  pending: boolean;
  error: string | null;
}) {
  const { t } = useT();
  const fields: { key: keyof IdeaValues; label: string; rows: number; max: number }[] = [
    { key: "title", label: t("idea.title"), rows: 1, max: 120 },
    { key: "concept", label: t("idea.concept"), rows: 3, max: 1500 },
    { key: "customer", label: t("idea.customer"), rows: 2, max: 500 },
    { key: "revenue_model", label: t("idea.revenueModel"), rows: 2, max: 500 },
    { key: "impact", label: t("idea.impact"), rows: 2, max: 500 },
  ];
  return (
    <form
      className="card space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        onSave({
          title: String(fd.get("title") ?? ""),
          concept: String(fd.get("concept") ?? ""),
          customer: String(fd.get("customer") ?? ""),
          revenue_model: String(fd.get("revenue_model") ?? ""),
          impact: String(fd.get("impact") ?? ""),
        });
      }}
    >
      {fields.map((f) => {
        const id = `idea-${f.key}-${idea?.title ?? "new"}`;
        return (
          <div key={f.key}>
            <label htmlFor={id} className="label">{f.label}</label>
            {f.rows === 1 ? (
              <input id={id} name={f.key} required maxLength={f.max} defaultValue={idea?.[f.key] ?? ""} className="input" />
            ) : (
              <textarea id={id} name={f.key} rows={f.rows} maxLength={f.max} defaultValue={idea?.[f.key] ?? ""} className="input" />
            )}
          </div>
        );
      })}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={pending} className="btn-primary">{pending ? t("common.loading") : t("ideas.save")}</button>
        {onCancel && <button type="button" onClick={onCancel} className="btn-ghost">{t("ideas.cancel")}</button>}
      </div>
    </form>
  );
}
