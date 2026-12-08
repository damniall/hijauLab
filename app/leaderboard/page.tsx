import type { Metadata } from "next";
import Link from "next/link";
import { Medal } from "lucide-react";
import { ScrambleNumber } from "@/components/landing/Motion";
import { requireProfile } from "@/lib/server/auth";
import { getLeaderboard, type LeaderRow } from "@/lib/server/gamification";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("lb.title") };
}

const MEDAL_COLOURS = ["text-yellow-500", "text-zinc-400", "text-amber-700"];

function Board({ title, rows, me, unit, empty, rankLabel }: { title: string; rows: LeaderRow[]; me: string; unit: string; empty: string; rankLabel: string }) {
  return (
    <section className="card" aria-label={title}>
      <h2 className="mb-3 text-lg font-black tracking-tight">{title}</h2>
      {rows.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted">{empty}</p>
      ) : (
        <ol className="space-y-1.5">
          {rows.map((r, i) => {
            const mine = r.userId === me;
            return (
              <li
                key={r.userId}
                className={`flex items-center gap-3 rounded-xl px-3 py-2 ${mine ? "border border-brand/60 bg-brand-light" : i < 3 ? "bg-surface-2" : ""}`}
              >
                <span className="w-7 text-center text-lg font-black text-muted" aria-label={rankLabel.replace("{n}", String(i + 1))}>
                  {i < 3 ? <Medal className={`mx-auto h-5 w-5 ${MEDAL_COLOURS[i]}`} aria-hidden="true" /> : i + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{r.name}</span>
                  {r.state && <span className="block truncate text-xs text-muted">{r.state}</span>}
                </span>
                <span className="text-right">
                  <span className="block text-xl font-black tracking-tight text-brand">{r.points.toLocaleString("en-MY")}</span>
                  <span className="block text-[10px] uppercase tracking-wide text-muted">{unit}{r.votes !== undefined ? ` · ${r.votes} ✓` : ""}</span>
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

/** G2: weekly and all-time validator rankings plus this week's top-rated ideas. */
export default async function LeaderboardPage() {
  const { user, profile } = await requireProfile("/leaderboard");
  const { t } = await getT();
  const { week, allTime, ideas } = await getLeaderboard();
  const myWeek = week.findIndex((r) => r.userId === user.id);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black tracking-tight sm:text-4xl">{t("lb.title")}</h1>
          <p className="mt-1 text-sm text-muted">{t("lb.weekNote")}</p>
        </div>
        <div className="card flex items-center gap-4 py-3">
          <div>
            <p className="text-xs text-muted">{t("profile.points")}</p>
            <p className="text-3xl font-black tracking-tighter text-brand"><ScrambleNumber value={profile.points} /></p>
          </div>
          {myWeek >= 0 && (
            <div className="border-l border-line pl-4">
              <p className="text-xs text-muted">{t("lb.week")}</p>
              <p className="text-3xl font-black tracking-tighter">#{myWeek + 1}</p>
            </div>
          )}
        </div>
      </header>

      <div className="grid gap-4 lg:grid-cols-2">
        <Board title={t("lb.week")} rows={week} me={user.id} unit={t("lb.pts")} empty={t("lb.empty")} rankLabel={t("lb.rank")} />
        <Board title={t("lb.all")} rows={allTime} me={user.id} unit={t("lb.pts")} empty={t("lb.empty")} rankLabel={t("lb.rank")} />
      </div>

      <section className="space-y-3" aria-labelledby="top-ideas">
        <h2 id="top-ideas" className="text-2xl font-black tracking-tight">{t("lb.ideas")}</h2>
        {ideas.length === 0 ? (
          <p className="card text-sm text-muted">{t("lb.empty")}</p>
        ) : (
          <ol className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {ideas.map((idea, i) => (
              <li key={idea.id}>
                <Link href={`/validate/${idea.id}`} className="card block h-full transition hover:-translate-y-0.5 hover:border-brand">
                  <p className="text-xs font-semibold text-muted">#{i + 1}</p>
                  <p className="mt-1 font-bold leading-snug">{idea.title}</p>
                  <p className="mt-3 text-3xl font-black tracking-tighter text-brand">{idea.pct}%</p>
                  <p className="text-xs text-muted">{idea.yes} / {idea.votes} {t("lb.wouldBuy")}</p>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-track">
                    <div className="h-full rounded-full bg-brand" style={{ width: `${idea.pct}%` }} />
                  </div>
                </Link>
              </li>
            ))}
          </ol>
        )}
      </section>

      <p className="text-center text-xs text-muted">{t("lb.privacy")}</p>
    </div>
  );
}
