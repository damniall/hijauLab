"use client";

import { useState, useTransition } from "react";
import { IdeaCard, IdeaEditor } from "@/components/IdeaCard";
import { useT } from "@/components/LangProvider";
import { createIdea } from "@/lib/actions/ideas";
import type { Idea } from "@/lib/types";

export function IdeaBoard({ ideas, icons }: { ideas: Idea[]; icons: Record<number, string> }) {
  const { t } = useT();
  const [adding, setAdding] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [extra, setExtra] = useState<Idea[]>([]);

  const all = [...extra.filter((e) => !ideas.some((i) => i.id === e.id)), ...ideas];
  const shortlisted = all.filter((i) => i.status === "shortlisted").sort((a, b) => a.rank - b.rank);
  const saved = all.filter((i) => i.status === "saved");
  const archived = all.filter((i) => i.status === "archived");
  const icon = (i: Idea) => (i.stream_id ? icons[i.stream_id] : undefined);

  return (
    <div className="space-y-8">
      {adding ? (
        <IdeaEditor
          pending={pending}
          error={error}
          onCancel={() => setAdding(false)}
          onSave={(values) =>
            start(async () => {
              const res = await createIdea(values);
              if (res.error) setError(res.error);
              else {
                setAdding(false);
                setError(null);
              }
            })
          }
        />
      ) : (
        <button type="button" onClick={() => setAdding(true)} className="btn-outline">+ {t("ideas.add")}</button>
      )}

      {all.length === 0 && <p className="text-muted">{t("ideas.empty")}</p>}

      {shortlisted.length > 0 && (
        <section aria-labelledby="shortlist" className="space-y-3">
          <h2 id="shortlist" className="text-lg font-bold">★ {t("ideas.shortlisted")}</h2>
          <div className="grid gap-3 md:grid-cols-2">
            {shortlisted.map((idea, idx) => (
              <IdeaCard
                key={idea.id}
                idea={idea}
                streamIcon={icon(idea)}
                rankable={{ position: idx + 1, isFirst: idx === 0, isLast: idx === shortlisted.length - 1 }}
                onRemixed={(n) => setExtra((l) => [n, ...l])}
              />
            ))}
          </div>
        </section>
      )}

      {saved.length > 0 && (
        <section aria-labelledby="saved" className="space-y-3">
          <h2 id="saved" className="text-lg font-bold">{t("ideas.saved")} ({saved.length})</h2>
          <div className="grid gap-3 md:grid-cols-2">
            {saved.map((idea) => (
              <IdeaCard key={idea.id} idea={idea} streamIcon={icon(idea)} onRemixed={(n) => setExtra((l) => [n, ...l])} />
            ))}
          </div>
        </section>
      )}

      {archived.length > 0 && (
        <details className="space-y-3">
          <summary className="cursor-pointer text-sm font-semibold text-muted">{t("ideas.archived")} ({archived.length})</summary>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            {archived.map((idea) => (
              <IdeaCard key={idea.id} idea={idea} streamIcon={icon(idea)} />
            ))}
          </div>
        </details>
      )}
    </div>
  );
}
