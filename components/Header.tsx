import Link from "next/link";
import { HeaderNav } from "./HeaderNav";
import { HeaderShell } from "./HeaderShell";
import { signOut, toggleLang } from "@/lib/actions/session";
import type { Profile } from "@/lib/types";
import type { Dict, Lang } from "@/lib/i18n/dictionaries";

export function Logo() {
  return (
    <span className="text-lg font-extrabold tracking-tight text-brand group-data-dark:text-emerald-400">
      <span aria-hidden="true">🌱 </span>HijauLab
    </span>
  );
}

export function Header({ profile, lang, t }: { profile: Profile | null; lang: Lang; t: Dict }) {
  const links = profile?.onboarded
    ? [
        { href: "/dashboard", label: t["nav.home"] },
        { href: "/generate", label: t["nav.generate"] },
        { href: "/ideas", label: t["nav.ideas"] },
        { href: "/validate", label: t["nav.validate"] },
        { href: "/leaderboard", label: t["nav.leaderboard"] },
        { href: "/resources", label: t["nav.resources"] },
        ...(profile.is_admin ? [{ href: "/admin", label: t["nav.admin"] }] : []),
      ]
    : [];

  return (
    <HeaderShell>
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-4 sm:px-6">
        <Link href={profile?.onboarded ? "/dashboard" : "/"} aria-label="HijauLab home" className="shrink-0">
          <Logo />
        </Link>
        <HeaderNav links={links} />
        <div className="ml-auto flex shrink-0 items-center gap-2">
          <form action={toggleLang}>
            <input type="hidden" name="lang" value={lang === "en" ? "ms" : "en"} />
            <button
              type="submit"
              className="rounded-md border border-line-strong px-2 py-1 text-xs font-semibold text-muted hover:border-brand hover:text-brand group-data-dark:border-white/20 group-data-dark:text-white/70 group-data-dark:hover:border-emerald-400 group-data-dark:hover:text-emerald-300"
              aria-label={lang === "en" ? "Tukar ke Bahasa Melayu" : "Switch to English"}
            >
              {t["lang.switch"]}
            </button>
          </form>
          {profile ? (
            <>
              <Link href="/profile" className="hidden max-w-40 truncate text-sm text-muted hover:text-brand group-data-dark:text-white/70 group-data-dark:hover:text-emerald-300 lg:inline">
                {profile.name ?? t["nav.profile"]}
              </Link>
              <form action={signOut}>
                <button type="submit" className="btn-ghost px-2 py-1 text-xs group-data-dark:text-white/70 group-data-dark:hover:bg-white/10">
                  {t["nav.logout"]}
                </button>
              </form>
            </>
          ) : (
            <Link href="/login" className="btn-primary px-3 py-1.5 text-xs">
              {t["nav.login"]}
            </Link>
          )}
        </div>
      </div>
    </HeaderShell>
  );
}
