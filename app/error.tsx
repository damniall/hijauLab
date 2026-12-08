"use client";

import { CloudRain } from "lucide-react";
import { useT } from "@/components/LangProvider";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const { t } = useT();
  return (
    <div className="card mx-auto max-w-md py-10 text-center">
      <CloudRain className="mx-auto h-12 w-12 text-muted" aria-hidden="true" />
      <h1 className="mt-2 text-xl font-bold">{t("errpage.title")}</h1>
      <p className="text-sm text-muted">{t("errpage.body")}</p>
      <button type="button" onClick={reset} className="btn-primary mt-4">{t("common.tryAgain")}</button>
    </div>
  );
}
