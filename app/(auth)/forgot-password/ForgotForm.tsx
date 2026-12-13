"use client";

import Link from "next/link";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useT } from "@/components/LangProvider";
import { Logo } from "@/components/Header";

export function ForgotForm() {
  const { t } = useT();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    // The link signs the user in through /auth/callback, then opens /reset-password.
    // It uses PKCE, so it only works in the browser that asked for it.
    const { error } = await createClient().auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent("/reset-password")}`,
    });
    setBusy(false);
    // Supabase answers the same whether or not the account exists, so this cannot be used to find
    // accounts. Errors are real problems: a malformed address or the email rate limit.
    if (error) setError(error.message);
    else setSent(true);
  }

  return (
    <div className="mx-auto max-w-sm">
      <div className="card space-y-5 p-6">
        <div className="space-y-1 text-center">
          <Logo />
          <h1 className="text-xl font-bold">{t("forgot.title")}</h1>
          <p className="text-sm text-muted">{t("forgot.sub")}</p>
        </div>

        {sent ? (
          <p role="status" className="rounded-lg bg-brand-light p-3 text-sm text-brand-dark">{t("forgot.sent")}</p>
        ) : (
          <form onSubmit={onSubmit} className="space-y-3">
            <div>
              <label htmlFor="email" className="label">{t("auth.email")}</label>
              <input id="email" type="email" required autoComplete="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
            <button type="submit" disabled={busy} className="btn-primary w-full">
              {busy ? t("common.loading") : t("forgot.send")}
            </button>
          </form>
        )}

        <Link href="/login" className="block text-center text-sm text-brand underline-offset-2 hover:underline">
          {t("forgot.back")}
        </Link>
      </div>
    </div>
  );
}
