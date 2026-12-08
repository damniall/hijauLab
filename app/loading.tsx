"use client";

import { useT } from "@/components/LangProvider";

/**
 * Instant feedback while a page loads. It also lets Next.js prefetch dynamic
 * routes up to this boundary, so clicking a link shows this skeleton
 * immediately instead of waiting for the server.
 */
export default function Loading() {
  const { t } = useT();
  return (
    <div className="animate-pulse space-y-6" role="status" aria-label={t("common.loading")}>
      <div className="space-y-3">
        <div className="h-4 w-28 rounded bg-track" />
        <div className="h-9 w-64 max-w-full rounded-lg bg-track" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="h-28 rounded-2xl bg-track" />
        <div className="h-28 rounded-2xl bg-track" />
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="h-24 rounded-2xl border border-line bg-surface" />
        ))}
      </div>
      <div className="space-y-3">
        <div className="h-6 w-48 rounded bg-track" />
        <div className="h-20 rounded-2xl border border-line bg-surface" />
        <div className="h-20 rounded-2xl border border-line bg-surface" />
      </div>
      <span className="sr-only">{t("common.loading")}</span>
    </div>
  );
}
