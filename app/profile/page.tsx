import type { Metadata } from "next";
import Link from "next/link";
import { ProfileForm } from "@/components/ProfileForm";
import { requireProfile } from "@/lib/server/auth";
import { getT } from "@/lib/i18n/server";

export const metadata: Metadata = { title: "Profile" };

// G1 badges are a designed feature: thresholds are computed from points.
const BADGES = [
  { min: 10, icon: "🌱", name: "First Vote" },
  { min: 100, icon: "🌿", name: "Green Voice" },
  { min: 300, icon: "🌳", name: "Validator Pro" },
  { min: 1000, icon: "🏆", name: "Community Champion" },
];

export default async function ProfilePage() {
  const { supabase, profile, user } = await requireProfile("/profile");
  const { t } = await getT();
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
      <h1 className="text-3xl font-black tracking-tight sm:text-4xl">👤 {t("profile.title")}</h1>

      <section className="grid gap-3 sm:grid-cols-[200px_1fr]">
        <div className="card text-center">
          <p className="text-xs text-muted">{t("profile.points")}</p>
          <p className="text-4xl font-extrabold text-brand">{profile.points}</p>
        </div>
        <div className="card">
          <h2 className="mb-2 font-semibold">{t("profile.badges")}</h2>
          <ul className="flex flex-wrap gap-2">
            {BADGES.map((b) => {
              const earned = profile.points >= b.min;
              return (
                <li key={b.name} className={`rounded-xl border px-3 py-2 text-center text-xs ${earned ? "border-brand bg-brand-light" : "border-dashed border-line-strong opacity-60"}`}>
                  <span className="block text-2xl" aria-hidden="true">{b.icon}</span>
                  {b.name}
                  <span className="sr-only">{earned ? " (earned)" : ` (locked, needs ${b.min} points)`}</span>
                  {!earned && <span className="block text-[10px] text-muted" aria-hidden="true">{b.min} pts</span>}
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      <section className="card">
        <h2 className="mb-4 font-semibold">{t("onb.title")}</h2>
        <ProfileForm profile={profile} from="profile" />
      </section>

      <section className="card">
        <h2 className="mb-2 font-semibold">{t("profile.history")}</h2>
        {history.length === 0 ? (
          <p className="text-sm text-muted">No votes yet. <Link href="/validate" className="text-brand underline">{t("home.goValidate")}</Link></p>
        ) : (
          <ul className="divide-y divide-line text-sm">
            {history.map((v) => (
              <li key={v.id} className="flex items-center justify-between gap-2 py-2">
                <Link href={`/validate/${v.concept_id}`} className="hover:text-brand">{v.concepts?.title ?? "Concept"}</Link>
                <span className={v.would_buy ? "text-brand" : "text-red-400"}>{v.would_buy ? `✓ ${t("val.yes")}` : `✕ ${t("val.no")}`}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Link href="/resources" className="btn-outline w-full lg:hidden">📚 {t("nav.resources")}</Link>
      {profile.is_admin && (
        <Link href="/admin" className="btn-outline w-full lg:hidden">🛡️ {t("nav.admin")}</Link>
      )}
      <p className="text-center text-xs text-muted">{user.email}</p>
    </div>
  );
}
