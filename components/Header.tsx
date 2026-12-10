import type { CSSProperties } from "react";
import Link from "next/link";
import { HeaderNav } from "./HeaderNav";
import { HeaderShell } from "./HeaderShell";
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

/** Header wordmark: letters fade out one by one when the nav collapses on scroll. */
function HeaderLogo() {
  const word = "HijauLab".split("");
  return (
    <span className="nav-wordmark flex items-center text-lg font-extrabold tracking-tight">
      <span aria-hidden="true" className="px-1">🌱</span>
      <span className="nav-collapsible" style={{ "--i": 0 } as CSSProperties}>
        <span>
          {word.map((ch, i) => (
            <span key={i} className="nav-letter" style={{ "--l": word.length - 1 - i } as CSSProperties}>{ch}</span>
          ))}
        </span>
      </span>
    </span>
  );
}

export function Header({ profile, lang, t }: { profile: Profile | null; lang: Lang; t: Dict }) {
  const links = profile?.onboarded
    ? [
        { href: "/", label: t["nav.home"] },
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
      <div className="flex h-14 items-center justify-center px-2 sm:px-3">
        <div className="nav-bar relative flex min-w-0 items-center rounded-md p-1.5">
        <span aria-hidden="true" className="nav-tint pointer-events-none absolute inset-0 rounded-[inherit]" />
        <Link href="/" aria-label={t["common.homeLink"]} className="relative shrink-0 pr-2">
          <HeaderLogo />
        </Link>
        <HeaderNav links={links} label={t["common.main"]} />
        <div className="relative ml-auto flex shrink-0 items-center pl-3">
          <form action={toggleLang}>
            <input type="hidden" name="lang" value={lang === "en" ? "ms" : "en"} />
            <button
              type="submit"
              className="nav-pill nav-pill-sm"
              aria-label={lang === "en" ? "Tukar ke Bahasa Melayu" : "Switch to English"}
            >
              {t["lang.switch"]}
            </button>
          </form>
          {profile ? (
            <>
              <span className="nav-collapsible hidden lg:grid" style={{ "--i": links.length } as CSSProperties}>
                <span className="pl-1.5">
                  <Link href="/profile" className="nav-pill block max-w-40 truncate">
                    {profile.name ?? t["nav.profile"]}
                  </Link>
                </span>
              </span>
              <form action={signOut} className="pl-1.5">
                <button type="submit" className="nav-pill nav-pill-sm">
                  {t["nav.logout"]}
                </button>
              </form>
            </>
          ) : (
            <Link href="/login" className="nav-pill nav-pill-cta ml-1.5">
              {t["nav.login"]}
            </Link>
          )}
        </div>
        </div>
      </div>
    </HeaderShell>
  );
}
