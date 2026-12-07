import Link from "next/link";
import { signOut, toggleLang } from "@/lib/actions/session";
import type { Profile } from "@/lib/types";
import type { Dict, Lang } from "@/lib/i18n/dictionaries";

export function Logo() {
  return (
    <span className="text-lg font-extrabold tracking-tight text-brand">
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
        { href: "/resources", label: t["nav.resources"] },
        ...(profile.is_admin ? [{ href: "/admin", label: t["nav.admin"] }] : []),
      ]
    : [];

  return (
    <header className="sticky top-0 z-30 border-b border-gray-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-5xl items-center gap-4 px-4">
        <Link href={profile?.onboarded ? "/dashboard" : "/"} aria-label="HijauLab home">
          <Logo />
        </Link>
        <nav aria-label="Main" className="hidden flex-1 gap-1 md:flex">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="rounded-md px-3 py-1.5 text-sm text-muted hover:bg-brand-light hover:text-brand">
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <form action={toggleLang}>
            <input type="hidden" name="lang" value={lang === "en" ? "ms" : "en"} />
            <button
              type="submit"
              className="rounded-md border border-gray-300 px-2 py-1 text-xs font-semibold text-muted hover:border-brand hover:text-brand"
              aria-label={lang === "en" ? "Tukar ke Bahasa Melayu" : "Switch to English"}
            >
              {t["lang.switch"]}
            </button>
          </form>
          {profile ? (
            <>
              <Link href="/profile" className="hidden text-sm text-muted hover:text-brand md:inline">
                {profile.name ?? t["nav.profile"]}
              </Link>
              <form action={signOut}>
                <button type="submit" className="btn-ghost px-2 py-1 text-xs">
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
    </header>
  );
}
