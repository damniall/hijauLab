"use client";

import { useT } from "@/components/LangProvider";

import { useState, useTransition } from "react";
import { addComment } from "@/lib/actions/votes";
import type { Comment } from "@/lib/types";

// E5 (comments): simple, moderated by admins.
export function Comments({ conceptId, comments, canPost }: { conceptId: string; comments: Comment[]; canPost: boolean }) {
  const { t, lang } = useT();
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  return (
    <section aria-labelledby="comments-title" className="card space-y-3">
      <h2 id="comments-title" className="font-bold">{t("cm.title")} ({comments.length})</h2>
      {canPost && (
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => {
              const res = await addComment({ conceptId, body });
              if (res.error) setError(res.error);
              else {
                setBody("");
                setError(null);
              }
            });
          }}
        >
          <label htmlFor="comment" className="sr-only">{t("cm.add")}</label>
          <textarea id="comment" rows={2} maxLength={500} required value={body} onChange={(e) => setBody(e.target.value)} placeholder={t("cm.ph")} className="input" />
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          <button type="submit" disabled={pending || !body.trim()} className="btn-primary px-3 py-1.5 text-xs">{t("cm.post")}</button>
        </form>
      )}
      <ul className="space-y-2">
        {comments.map((c) => (
          <li key={c.id} className="rounded-lg bg-surface-2 p-2 text-sm">
            <p>{c.body}</p>
            <p className="text-[11px] text-muted">{new Date(c.created_at).toLocaleDateString(lang === "ms" ? "ms-MY" : "en-MY")}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
