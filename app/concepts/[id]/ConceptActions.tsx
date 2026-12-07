"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { setPublished } from "@/lib/actions/concepts";
import { useT } from "@/components/LangProvider";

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
        {published ? "Unpublish" : `🚀 Publish`}
      </button>
      <Link href={`/validate/${id}`} className="btn-ghost px-3 py-1.5 text-xs">{t("concept.preview")}</Link>
      {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
    </div>
  );
}

/** Share link + QR code for offline vote collection at bazaars (E6). */
export function SharePanel({ url, qr }: { url: string; qr: string }) {
  const { t } = useT();
  const [copied, setCopied] = useState(false);
  return (
    <section aria-labelledby="share-title" className="card flex flex-col items-center gap-4 sm:flex-row">
      <img src={qr} alt="QR code linking to this concept card" width={140} height={140} className="rounded-lg border border-gray-200" />
      <div className="w-full min-w-0 space-y-2">
        <h2 id="share-title" className="font-bold">📣 {t("dash.share")}</h2>
        <p className="truncate rounded-lg bg-gray-50 px-2 py-1 font-mono text-xs">{url}</p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="btn-outline px-3 py-1.5 text-xs"
            onClick={async () => {
              await navigator.clipboard.writeText(url);
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            }}
          >
            {copied ? t("dash.copied") : t("dash.copy")}
          </button>
          <a href={`https://wa.me/?text=${encodeURIComponent(`Would you buy this? Vote on HijauLab: ${url}`)}`} target="_blank" rel="noreferrer" className="btn-ghost px-3 py-1.5 text-xs">
            WhatsApp
          </a>
          <a href={qr} download="hijaulab-qr.png" className="btn-ghost px-3 py-1.5 text-xs">Download QR</a>
        </div>
      </div>
    </section>
  );
}
