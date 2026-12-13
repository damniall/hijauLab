"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useT } from "@/components/LangProvider";
import { Logo } from "@/components/Header";

export function ResetForm({ email }: { email: string }) {
  const { t } = useT();
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (password !== again) {
      setError(t("reset.mismatch"));
      return;
    }
    setBusy(true);
    setError(null);
    const { error } = await createClient().auth.updateUser({ password });
    setBusy(false);
    if (error) {
      setError(error.message);
      return;
    }
    setDone(true);
    router.replace("/generate");
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-sm">
      <div className="card space-y-5 p-6">
        <div className="space-y-1 text-center">
          <Logo />
          <h1 className="text-xl font-bold">{t("reset.title")}</h1>
          {email && <p className="text-sm text-muted">{email}</p>}
        </div>

        {done ? (
          <p role="status" className="rounded-lg bg-brand-light p-3 text-sm text-brand-dark">{t("reset.done")}</p>
        ) : (
          <form onSubmit={onSubmit} className="space-y-3">
            {/* Lets password managers save the new password against the right account. */}
            <input type="email" value={email} autoComplete="username" readOnly hidden />
            <div>
              <label htmlFor="new-password" className="label">{t("reset.new")}</label>
              <input id="new-password" type="password" required minLength={6} autoComplete="new-password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
            <div>
              <label htmlFor="confirm-password" className="label">{t("reset.confirm")}</label>
              <input id="confirm-password" type="password" required minLength={6} autoComplete="new-password" className="input" value={again} onChange={(e) => setAgain(e.target.value)} />
            </div>
            {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
            <button type="submit" disabled={busy} className="btn-primary w-full">
              {busy ? t("common.loading") : t("reset.save")}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
