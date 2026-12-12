"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { setPublished } from "@/lib/actions/concepts";
import { useT } from "@/components/LangProvider";
import { ShareButtons } from "@/components/ShareButtons";

export function ConceptActions({ id, published }: { id: string; published: boolean }) {
  const { t } = useT();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="flex flex-wrap gap-2">
      <Link href={`/concepts/${id}/edit`} className="btn-outline px-3 py-1.5 text-xs">{t("ideas.edit")}</Link>
      <button
        type="button"
        disabled={pending}
        className={published ? "btn-ghost px-3 py-1.5 text-xs" : "btn-primary px-3 py-1.5 text-xs"}
        onClick={() =>
          start(async () => {
            const res = await setPublished(id, !published);
            if (res.error) setError(res.error);
          })
        }
      >
        {published ? t("concept.unpublish") : t("concept.publishBtn")}
      </button>
      <Link href={`/validate/${id}`} className="btn-ghost px-3 py-1.5 text-xs">{t("concept.preview")}</Link>
      {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
    </div>
  );
}

/** Share link + QR code for offline vote collection at bazaars (E6). */
export function SharePanel({ url, qr, title }: { url: string; qr: string; title: string }) {
  const { t } = useT();
  return (
    <section aria-labelledby="share-title" className="card flex flex-col items-center gap-4 sm:flex-row">
      <img src={qr} alt={t("dash.qrAlt")} width={140} height={140} className="rounded-lg border border-line" />
      <div className="w-full min-w-0 space-y-2">
        <h2 id="share-title" className="font-bold">{t("dash.share")}</h2>
        <p className="truncate rounded-lg bg-surface-2 px-2 py-1 font-mono text-xs">{url}</p>
        <div className="flex flex-wrap items-center gap-2">
          <ShareButtons url={url} title={title} message={t("dash.waMsg")} />
          <a href={qr} download="hijaulab-qr.png" className="btn-ghost px-3 py-1.5 text-xs">{t("dash.downloadQr")}</a>
        </div>
      </div>
    </section>
  );
}
