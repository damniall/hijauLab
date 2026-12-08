import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ProfileForm } from "@/components/ProfileForm";
import { getProfile, getSession } from "@/lib/server/auth";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("onb.title") };
}

export default async function OnboardingPage() {
  const { user } = await getSession();
  if (!user) redirect("/login?next=/onboarding");
  const profile = await getProfile();
  if (!profile) redirect("/login");
  const { t } = await getT();

  return (
    <div className="mx-auto max-w-xl">
      <div className="card p-6">
        <h1 className="mb-1 text-3xl font-black tracking-tight sm:text-4xl">{t("onb.title")}</h1>
        <p className="mb-5 text-sm text-muted">{t("tagline")}</p>
        <ProfileForm profile={profile} from="onboarding" />
      </div>
    </div>
  );
}
