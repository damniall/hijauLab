import { StreamIcon } from "@/components/StreamIcon";
import type { Metadata } from "next";
import Link from "next/link";
import { AdminButton, StreamForm } from "./AdminControls";
import { ScrambleNumber } from "@/components/landing/Motion";
import { requireAdmin } from "@/lib/server/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { getT } from "@/lib/i18n/server";
import type { Comment, Concept, WasteStream } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("nav.admin") };
}

export default async function AdminPage() {
  await requireAdmin();
  const { t } = await getT();
  const admin = createAdminClient();
  const count = async (table: string) => (await admin.from(table).select("id", { count: "exact", head: true })).count ?? 0;

  const [users, ideas, concepts, votes, reports, conceptRows, commentRows, streamRows] = await Promise.all([
    count("profiles"),
    count("ideas"),
    count("concepts"),
    count("votes"),
    count("reports"),
    admin.from("concepts").select("*").eq("published", true).order("created_at", { ascending: false }).limit(50),
    admin.from("comments").select("*").order("created_at", { ascending: false }).limit(50),
    admin.from("waste_streams").select("*").order("id"),
  ]);

  const stats = [
    { label: t("admin.users"), value: users },
    { label: t("admin.ideas"), value: ideas },
    { label: t("admin.concepts"), value: concepts },
    { label: t("admin.votes"), value: votes },
    { label: t("admin.reports"), value: reports },
  ];

  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-black tracking-tight sm:text-4xl">{t("admin.title")}</h1>

      <section aria-labelledby="stats" className="space-y-2">
        <h2 id="stats" className="text-lg font-bold">{t("admin.stats")}</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {stats.map((s) => (
            <div key={s.label} className="card">
              <p className="text-xs text-muted">{s.label}</p>
              <p className="text-4xl font-black tracking-tighter"><ScrambleNumber value={s.value} /></p>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="mod" className="space-y-2">
        <h2 id="mod" className="text-lg font-bold">{t("admin.moderation")}: {t("admin.cards")}</h2>
        <ul className="divide-y divide-line rounded-2xl border border-line bg-surface">
          {((conceptRows.data ?? []) as Concept[]).map((c) => (
            <li key={c.id} className="flex flex-wrap items-center gap-2 p-3 text-sm">
              <Link href={`/validate/${c.id}`} className="min-w-0 flex-1 basis-48 break-words font-medium hover:text-brand">
                {c.hidden && <span className="mr-1 rounded bg-red-500/15 px-1.5 text-xs text-red-800">{t("admin.hiddenTag")}</span>}
                {c.featured && <span className="mr-1 rounded bg-amber-400/15 px-1.5 text-xs text-amber-900">{t("admin.featuredTag")}</span>}
                {c.title}
              </Link>
              <AdminButton kind="concept" id={c.id} flag="featured" value={!c.featured} label={c.featured ? t("admin.unfeature") : t("admin.feature")} />
              <AdminButton kind="concept" id={c.id} flag="hidden" value={!c.hidden} label={c.hidden ? t("admin.unhide") : t("admin.hide")} danger={!c.hidden} />
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="comments" className="space-y-2">
        <h2 id="comments" className="text-lg font-bold">{t("admin.moderation")}: {t("admin.commentsLabel")}</h2>
        <ul className="divide-y divide-line rounded-2xl border border-line bg-surface">
          {((commentRows.data ?? []) as Comment[]).length === 0 && <li className="p-3 text-sm text-muted">{t("admin.noComments")}</li>}
          {((commentRows.data ?? []) as Comment[]).map((c) => (
            <li key={c.id} className="flex flex-wrap items-center gap-2 p-3 text-sm">
              <p className={`min-w-0 flex-1 basis-48 break-words ${c.hidden ? "text-muted line-through" : ""}`}>{c.body}</p>
              <AdminButton kind="comment" id={c.id} flag="hidden" value={!c.hidden} label={c.hidden ? t("admin.unhide") : t("admin.hide")} danger={!c.hidden} />
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="streams" className="space-y-2">
        <h2 id="streams" className="text-lg font-bold">{t("admin.streams")}</h2>
        <ul className="divide-y divide-line rounded-2xl border border-line bg-surface">
          {((streamRows.data ?? []) as (WasteStream & { active: boolean })[]).map((s) => (
            <li key={s.id} className="flex flex-wrap items-center gap-2 p-3 text-sm">
              <StreamIcon slug={s.slug} className="h-4 w-4 text-brand" />
              <span className={`min-w-0 flex-1 break-words ${s.active ? "" : "text-muted line-through"}`}>{s.name_en} / {s.name_ms}</span>
              <AdminButton kind="stream" id={String(s.id)} flag="active" value={!s.active} label={s.active ? t("admin.disable") : t("admin.enable")} />
            </li>
          ))}
        </ul>
        <StreamForm />
      </section>
    </div>
  );
}
