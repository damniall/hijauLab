import type { Metadata } from "next";
import Link from "next/link";
import { getT } from "@/lib/i18n/server";
import { getSession } from "@/lib/server/auth";
import { Logo } from "@/components/Header";
import { ResetForm } from "./ResetForm";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("reset.title") };
}

// Reached from the reset email via /auth/callback, which signs the user in first.
export default async function ResetPasswordPage() {
  const { user } = await getSession();
  const { t } = await getT();

  if (!user) {
    return (
      <div className="mx-auto max-w-sm">
        <div className="card space-y-4 p-6 text-center">
          <Logo />
          <h1 className="text-xl font-bold">{t("reset.title")}</h1>
          <p role="alert" className="text-sm text-muted">{t("reset.expired")}</p>
          <Link href="/forgot-password" className="btn-primary w-full">{t("reset.again")}</Link>
        </div>
      </div>
    );
  }

  return <ResetForm email={user.email ?? ""} />;
}
