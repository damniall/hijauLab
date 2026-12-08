import type { Metadata } from "next";
import Link from "next/link";
import { ProfileForm } from "@/components/ProfileForm";
import { requireProfile } from "@/lib/server/auth";
import { getT } from "@/lib/i18n/server";
import { BADGES, WEEKLY_CHALLENGES, getActivity } from "@/lib/server/gamification";
import { ScrambleNumber } from "@/components/landing/Motion";
import { FileText, Hand, Lightbulb, Leaf, MessageCircle, NotebookPen, Sprout, Target, TreeDeciduous, Trophy, type LucideIcon } from "lucide-react";

const BADGE_ICONS: Record<string, LucideIcon> = {
  "first-swipe": Sprout,
  validator: Leaf,
  "super-validator": TreeDeciduous,
  insight: NotebookPen,
  voice: MessageCircle,
  founder: Lightbulb,
  "data-driven": FileText,
  champion: Trophy,
};
const CHALLENGE_ICONS: Record<string, LucideIcon> = { "swipe-10": Hand, "survey-5": NotebookPen, "comment-3": MessageCircle };

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("profile.title") };
}

export default async function ProfilePage() {
  const { supabase, profile, user } = await requireProfile("/profile");
  const { t, lang } = await getT();
  const ms = lang === "ms";
  const activity = await getActivity(user.id, profile.points);
  const { data: votes } = await supabase
    .from("votes")
    .select("id, would_buy, created_at, concept_id, concepts(title)")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(20);
  const history = (votes ?? []) as unknown as {
    id: string;
    would_buy: boolean;
    created_at: string;
    concept_id: string;
    concepts: { title: string } | null;
  }[];

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-black tracking-tight sm:text-4xl">{t("profile.title")}</h1>

      <section className="grid gap-3 sm:grid-cols-[200px_1fr]">
        <div className="card flex flex-col justify-between text-center">
          <div>
            <p className="text-xs text-muted">{t("profile.points")}</p>
            <p className="text-5xl font-black tracking-tighter text-brand"><ScrambleNumber value={profile.points} /></p>
          </div>
          <Link href="/leaderboard" className="btn-outline mt-3 w-full text-xs">{t("prof.leaderboard")}</Link>
        </div>
        <div className="card">
          <h2 className="mb-2 font-semibold">{t("profile.badges")}</h2>
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {BADGES.map((b) => {
              const earned = b.earned(activity);
              const Icon = BADGE_ICONS[b.id] ?? Target;
              return (
                <li
                  key={b.id}
                  className={`rounded-xl border px-2 py-2.5 text-center text-xs ${earned ? "border-brand/60 bg-brand-light" : "border-dashed border-line-strong opacity-55"}`}
                >
                  <Icon className={`mx-auto mb-1 h-7 w-7 ${earned ? "text-brand" : "text-muted"}`} aria-hidden="true" />
                  <span className="block font-semibold">{ms ? b.ms : b.en}</span>
                  <span className="block text-[10px] text-muted">{ms ? b.hintMs : b.hintEn}</span>
                  <span className="sr-only"> ({earned ? t("prof.earned") : t("prof.locked")})</span>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      <section className="card" aria-labelledby="challenges">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="challenges" className="font-semibold">{t("prof.challenges")}</h2>
          <p className="text-xs text-muted">{t("prof.resets")}</p>
        </div>
        <ul className="grid gap-3 md:grid-cols-3">
          {WEEKLY_CHALLENGES.map((c) => {
            const done = Math.min(c.progress(activity), c.target);
            const pct = Math.round((100 * done) / c.target);
            const Icon = CHALLENGE_ICONS[c.id] ?? Target;
            return (
              <li key={c.id} className={`rounded-xl border p-3 ${done >= c.target ? "border-brand/60 bg-brand-light" : "border-line bg-surface-2"}`}>
                <p className="flex items-center gap-1.5 text-sm font-semibold"><Icon className="h-4 w-4 text-brand" aria-hidden="true" />{ms ? c.ms : c.en}</p>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-track" role="progressbar" aria-valuemin={0} aria-valuemax={c.target} aria-valuenow={done} aria-label={ms ? c.ms : c.en}>
                  <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${pct}%` }} />
                </div>
                <p className="mt-1 text-right text-xs text-muted">{done >= c.target ? "✓ " : ""}{done} / {c.target}</p>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="card">
        <h2 className="mb-4 font-semibold">{t("onb.title")}</h2>
        <ProfileForm profile={profile} from="profile" />
      </section>

      <section className="card">
        <h2 className="mb-2 font-semibold">{t("profile.history")}</h2>
        {history.length === 0 ? (
          <p className="text-sm text-muted">{t("chart.noVotes")} <Link href="/validate" className="text-brand underline">{t("home.goValidate")}</Link></p>
        ) : (
          <ul className="divide-y divide-line text-sm">
            {history.map((v) => (
              <li key={v.id} className="flex items-center justify-between gap-2 py-2">
                <Link href={`/validate/${v.concept_id}`} className="hover:text-brand">{v.concepts?.title ?? t("idea.concept")}</Link>
                <span className={v.would_buy ? "text-brand" : "text-red-700"}>{v.would_buy ? `✓ ${t("val.yes")}` : `✕ ${t("val.no")}`}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Link href="/resources" className="btn-outline w-full lg:hidden">{t("nav.resources")}</Link>
      {profile.is_admin && (
        <Link href="/admin" className="btn-outline w-full lg:hidden">{t("nav.admin")}</Link>
      )}
      <p className="text-center text-xs text-muted">{user.email}</p>
    </div>
  );
}
