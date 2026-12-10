import { Hand } from "lucide-react";
import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ScrambleNumber } from "@/components/landing/Motion";
import { getT } from "@/lib/i18n/server";
import type { Concept, Profile } from "@/lib/types";

/** "Your lab": the signed-in user's counts and concept cards (shown on the Generate Ideas page). */
export async function LabOverview({ supabase, profile }: { supabase: SupabaseClient; profile: Profile }) {
  const { t } = await getT();

  const [ideasRes, shortRes, { data: concepts }, { data: summaries }] = await Promise.all([
    supabase.from("ideas").select("id", { count: "exact", head: true }).neq("status", "archived"),
    supabase.from("ideas").select("id", { count: "exact", head: true }).eq("status", "shortlisted"),
    supabase.from("concepts").select("*").eq("owner_id", profile.id).order("created_at", { ascending: false }),
    supabase.rpc("my_concept_summaries"),
  ]);
  const list = (concepts ?? []) as Concept[];
  const sums = new Map(
    ((summaries ?? []) as { concept_id: string; total_votes: number; yes_votes: number }[]).map((s) => [s.concept_id, s]),
  );
  const totalVotes = [...sums.values()].reduce((n, s) => n + Number(s.total_votes), 0);

  const tiles = [
    { label: t("home.ideas"), value: ideasRes.count ?? 0, href: "/ideas" },
    { label: t("home.shortlisted"), value: shortRes.count ?? 0, href: "/ideas" },
    { label: t("home.concepts"), value: list.length, href: "#concepts" },
    { label: t("home.votes"), value: totalVotes, href: "#concepts" },
  ];

  return (
    <section aria-labelledby="lab-title" className="space-y-4 border-t border-line pt-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-muted">{t("common.hi")} {profile.name ?? ""}</p>
          <h2 id="lab-title" className="text-2xl font-black tracking-tight sm:text-3xl">{t("home.title")}</h2>
        </div>
        <Link href="/validate" className="card flex items-center gap-3 py-3 hover:border-brand">
          <Hand className="h-6 w-6 shrink-0 text-brand" aria-hidden="true" />
          <span>
            <span className="block text-sm font-bold text-brand">{t("home.goValidate")}</span>
            <span className="block text-xs text-muted">{profile.points} {t("profile.points").toLowerCase()}</span>
          </span>
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4" aria-label={t("common.summary")} role="group">
        {tiles.map((tile) => (
          <Link key={tile.label} href={tile.href} className="card hover:border-brand">
            <p className="text-xs text-muted">{tile.label}</p>
            <p className="text-4xl font-black tracking-tighter"><ScrambleNumber value={tile.value} /></p>
          </Link>
        ))}
      </div>

      <div id="concepts" className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold">{t("home.myConcepts")}</h3>
          <Link href="/concepts/new" className="btn-outline px-3 py-1.5 text-xs">{t("common.new")}</Link>
        </div>
        {list.length === 0 ? (
          <p className="card text-sm text-muted">{t("home.noConcepts")}</p>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {list.map((c) => {
              const s = sums.get(c.id);
              const total = Number(s?.total_votes ?? 0);
              const yes = Number(s?.yes_votes ?? 0);
              const pct = total ? Math.round((100 * yes) / total) : 0;
              return (
                <li key={c.id}>
                  <Link href={`/concepts/${c.id}`} className="card block space-y-2 hover:border-brand">
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="font-semibold">{c.title}</h4>
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${c.hidden ? "bg-red-500/15 text-red-800" : c.published ? "bg-brand-light text-brand-dark" : "bg-surface-2 text-muted"}`}>
                        {c.hidden ? t("concept.hidden") : c.published ? t("concept.published") : t("concept.draft")}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-muted">
                      <span className="h-2 flex-1 rounded bg-surface-2">
                        <span className="block h-2 rounded bg-brand" style={{ width: `${pct}%` }} />
                      </span>
                      <span>{pct}% · {total} {t("lb.votes")}</span>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
