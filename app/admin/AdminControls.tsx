"use client";

import { useActionState, useTransition } from "react";
import { addStream, setCommentHidden, setConceptFlag, setStreamActive } from "@/lib/actions/admin";

export function AdminButton({
  kind,
  id,
  flag,
  value,
  label,
  danger = false,
}: {
  kind: "concept" | "comment" | "stream";
  id: string;
  flag: "hidden" | "featured" | "active";
  value: boolean;
  label: string;
  danger?: boolean;
}) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      className={`rounded-lg border px-2.5 py-1 text-xs font-semibold disabled:opacity-50 ${danger ? "border-red-500 text-red-400 hover:bg-red-500/10" : "border-line-strong text-ink hover:bg-surface-2"}`}
      onClick={() =>
        start(async () => {
          if (kind === "concept" && flag !== "active") await setConceptFlag(id, flag, value);
          else if (kind === "comment") await setCommentHidden(id, value);
          else if (kind === "stream") await setStreamActive(Number(id), value);
        })
      }
    >
      {pending ? "…" : label}
    </button>
  );
}

export function StreamForm() {
  const [state, action, pending] = useActionState(addStream, {});
  return (
    <form action={action} className="card grid gap-2 sm:grid-cols-[80px_1fr_1fr_1fr_auto] sm:items-end">
      <div>
        <label htmlFor="s-icon" className="label">Icon</label>
        <input id="s-icon" name="icon" required maxLength={8} placeholder="🪵" className="input" />
      </div>
      <div>
        <label htmlFor="s-slug" className="label">Slug</label>
        <input id="s-slug" name="slug" required placeholder="wood" className="input" />
      </div>
      <div>
        <label htmlFor="s-en" className="label">Name (EN)</label>
        <input id="s-en" name="name_en" required className="input" />
      </div>
      <div>
        <label htmlFor="s-ms" className="label">Name (BM)</label>
        <input id="s-ms" name="name_ms" required className="input" />
      </div>
      <button type="submit" disabled={pending} className="btn-primary">Add</button>
      {state.error && <p role="alert" className="text-sm text-red-400 sm:col-span-5">{state.error}</p>}
    </form>
  );
}
