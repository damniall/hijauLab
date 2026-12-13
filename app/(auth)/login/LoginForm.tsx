"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useT } from "@/components/LangProvider";
import { Logo } from "@/components/Header";

// Google sign-in only works once the provider is enabled in Supabase (Auth > Providers > Google).
// Until then the button would only show an "Unsupported provider" error, so it stays hidden.
const GOOGLE_ON = process.env.NEXT_PUBLIC_AUTH_GOOGLE === "true";

export function LoginForm({ next, authError }: { next: string; authError: boolean }) {
  const { t } = useT();
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(authError ? t("common.error") : null);
  const [info, setInfo] = useState<string | null>(null);

  const callbackUrl = () => `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setInfo(null);
    const supabase = createClient();
    if (mode === "login") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        setError(error.message);
        setBusy(false);
        return;
      }
      router.replace(next);
      router.refresh();
    } else {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: callbackUrl() },
      });
      setBusy(false);
      if (error) {
        setError(error.message);
        return;
      }
      if (data.session) {
        router.replace("/onboarding");
        router.refresh();
      } else {
        setInfo(t("auth.checkEmail"));
        setMode("login");
      }
    }
  }

  async function onGoogle() {
    setError(null);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: callbackUrl() },
    });
    if (error) setError(error.message);
  }

  return (
    <div className="mx-auto max-w-sm">
      <div className="card space-y-5 p-6">
        <div className="space-y-1 text-center">
          <Logo />
          <h1 className="text-xl font-bold">{t("auth.title")}</h1>
          <p className="text-sm text-muted italic">{t("taglineMs")}</p>
        </div>

        {GOOGLE_ON && (
          <>
            <button type="button" onClick={onGoogle} className="btn-outline w-full">
              <span aria-hidden="true">G</span> {t("auth.google")}
            </button>

            <div className="flex items-center gap-3 text-xs text-muted">
              <span className="h-px flex-1 bg-track" />
              {t("auth.or")}
              <span className="h-px flex-1 bg-track" />
            </div>
          </>
        )}

        <form onSubmit={onSubmit} className="space-y-3">
          <div>
            <label htmlFor="email" className="label">{t("auth.email")}</label>
            <input id="email" type="email" required autoComplete="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div>
            <label htmlFor="password" className="label">{t("auth.password")}</label>
            <input
              id="password"
              type="password"
              required
              minLength={6}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            {mode === "login" && (
              <Link href="/forgot-password" className="mt-1.5 inline-block text-xs text-brand underline-offset-2 hover:underline">
                {t("auth.forgot")}
              </Link>
            )}
          </div>
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          {info && <p role="status" className="rounded-lg bg-brand-light p-2 text-sm text-brand-dark">{info}</p>}
          <button type="submit" disabled={busy} className="btn-primary w-full">
            {busy ? t("common.loading") : mode === "login" ? t("auth.login") : t("auth.signup")}
          </button>
        </form>

        <button
          type="button"
          className="w-full text-center text-sm text-brand underline-offset-2 hover:underline"
          onClick={() => setMode(mode === "login" ? "signup" : "login")}
        >
          {mode === "login" ? t("auth.toSignup") : t("auth.toLogin")}
        </button>
      </div>
    </div>
  );
}
