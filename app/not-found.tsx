import { getT } from "@/lib/i18n/server";
import { SearchX } from "lucide-react";
import Link from "next/link";

export default async function NotFound() {
  const { t } = await getT();
  return (
    <div className="card mx-auto max-w-md py-10 text-center">
      <SearchX className="mx-auto h-12 w-12 text-muted" aria-hidden="true" />
      <h1 className="mt-2 text-xl font-bold">{t("nf.title")}</h1>
      <p className="text-sm text-muted">{t("nf.body")}</p>
      <Link href="/" className="btn-primary mt-4">{t("nf.home")}</Link>
    </div>
  );
}
