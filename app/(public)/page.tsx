import Link from "next/link";
import { ConceptCardView } from "@/components/ConceptCardView";
import { getSession } from "@/lib/server/auth";
import { getT } from "@/lib/i18n/server";
import { toDeckCard } from "@/lib/cards";
import type { Concept, WasteStream } from "@/lib/types";

export default async function LandingPage() {
  const { supabase, user } = await getSession();
  const { t, lang } = await getT();
  const [{ data: concepts }, { data: streams }] = await Promise.all([
    supabase
      .from("concepts")
      .select("*")
      .eq("published", true)
      .eq("hidden", false)
      .order("featured", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(3),
    supabase.from("waste_streams").select("*"),
  ]);
  const featured = ((concepts ?? []) as Concept[]).map((c) => toDeckCard(c, (streams ?? []) as WasteStream[], lang));

  const steps = [
    { icon: "✨", title: t("landing.step1"), desc: t("landing.step1d") },
    { icon: "👆", title: t("landing.step2"), desc: t("landing.step2d") },
    { icon: "📊", title: t("landing.step3"), desc: t("landing.step3d") },
  ];

  return (
    <div className="space-y-14">
      <section className="space-y-5 pt-6 text-center">
        <p className="inline-block rounded-full bg-brand-light px-3 py-1 text-sm font-semibold text-brand-dark italic">
          {t("taglineMs")}
        </p>
        <h1 className="mx-auto max-w-2xl text-3xl font-extrabold leading-tight sm:text-5xl">{t("landing.hero")}</h1>
        <p className="mx-auto max-w-xl text-muted">{t("landing.sub")}</p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link href={user ? "/dashboard" : "/login"} className="btn-primary px-6 py-3 text-base">{t("landing.cta")}</Link>
          <Link href="/validate" className="btn-outline px-6 py-3 text-base">{t("landing.ctaSwipe")}</Link>
        </div>
        <ul className="flex flex-wrap justify-center gap-2 text-xs" aria-label="Sustainable Development Goals">
          <li className="rounded-full bg-orange-100 px-3 py-1 font-semibold text-orange-900">SDG 9 · Innovation</li>
          <li className="rounded-full bg-yellow-100 px-3 py-1 font-semibold text-yellow-900">SDG 12 · Responsible consumption</li>
          <li className="rounded-full bg-rose-100 px-3 py-1 font-semibold text-rose-900">SDG 8 · Decent work</li>
        </ul>
      </section>

      <section aria-labelledby="how" className="space-y-4">
        <h2 id="how" className="text-center text-2xl font-bold">{t("landing.how")}</h2>
        <ol className="grid gap-4 md:grid-cols-3">
          {steps.map((s, i) => (
            <li key={s.title} className="card space-y-1 text-center">
              <span className="text-4xl" aria-hidden="true">{s.icon}</span>
              <h3 className="text-lg font-bold text-brand">{i + 1}. {s.title}</h3>
              <p className="text-sm text-muted">{s.desc}</p>
            </li>
          ))}
        </ol>
      </section>

      {featured.length > 0 && (
        <section aria-labelledby="featured" className="space-y-4">
          <h2 id="featured" className="text-center text-2xl font-bold">{t("landing.featured")}</h2>
          <ul className="grid gap-4 md:grid-cols-3">
            {featured.map((c) => (
              <li key={c.id}>
                <Link href={`/validate/${c.id}`} className="block transition hover:-translate-y-1">
                  <ConceptCardView card={c} />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <footer className="border-t border-gray-200 pt-6 text-center text-xs text-muted">
        <p>HijauLab · BIK 20803 Creativity and Innovation · UTHM · Prototype</p>
        <p className="mt-1"><Link href="/resources" className="underline">{t("nav.resources")}</Link></p>
      </footer>
    </div>
  );
}
