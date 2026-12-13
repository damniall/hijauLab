import type { CSSProperties } from "react";
import Link from "next/link";
import { HeaderNav } from "./HeaderNav";
import { HeaderShell } from "./HeaderShell";
import { MobileMenu } from "./MobileMenu";
import { UpdatesBell } from "./UpdatesBell";
import { InstallApp } from "./InstallApp";
import { BrandMark } from "./BrandMark";
import { signOut, toggleLang } from "@/lib/actions/session";
import type { Profile } from "@/lib/types";
import type { Dict, Lang } from "@/lib/i18n/dictionaries";

/** Full logo (mark + two-tone wordmark) for light backgrounds. */
export function Logo() {
  return (
    <span className="brand-logo inline-flex items-center gap-2 text-xl">
      <BrandMark className="h-7 w-auto" />
      <span className="font-brand">
        <span className="wm-a">Hijau</span>
        <span className="wm-b">Lab</span>
      </span>
    </span>
  );
}

/** Header wordmark: letters fade out one by one when the nav collapses on scroll. */
function HeaderLogo() {
  const word = "HijauLab".split("");
  return (
    <span className="nav-wordmark flex items-center text-base sm:text-lg" aria-label="HijauLab">
      <BrandMark className="ml-1 h-5 w-auto sm:h-6" />
      <span className="nav-collapsible" style={{ "--i": 0 } as CSSProperties}>
        <span>
          {word.map((ch, i) => (
            <span key={i} aria-hidden="true" className={`nav-letter font-brand ${i < 5 ? "wm-a" : "wm-b"}`} style={{ "--l": word.length - 1 - i } as CSSProperties}>{ch}</span>
          ))}
        </span>
      </span>
    </span>
  );
}

export function Header({ profile, lang, t }: { profile: Profile | null; lang: Lang; t: Dict }) {
  // Pages anyone can open (signed out, or not onboarded yet).
  const publicLinks = [
    { href: "/", label: t["nav.home"] },
    { href: "/leaderboard", label: t["nav.leaderboard"] },
    { href: "/resources", label: t["nav.resources"] },
  ];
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
    : publicLinks;
  // Phone and tablet dropdown: the same pages, plus the profile when signed in.
  const menu = profile
    ? [...links, ...(profile.onboarded ? [{ href: "/updates", label: t["nav.updates"] }] : []), { href: "/profile", label: profile.name ?? t["nav.profile"] }]
    : links;

  return (
    <HeaderShell>
      <div className="flex h-14 items-center justify-center px-2 sm:px-3">
        <div className="nav-bar relative flex min-w-0 items-center p-1 pl-2 sm:p-1.5 sm:pl-3">
        <span aria-hidden="true" className="nav-tint pointer-events-none absolute inset-0 rounded-[inherit]" />
        <Link href="/" aria-label={t["common.homeLink"]} className="relative shrink-0 pr-2">
          <HeaderLogo />
        </Link>
        <HeaderNav links={links} label={t["common.main"]} />
        <div className="relative flex shrink-0 items-center pl-1.5 sm:pl-2">
          <InstallApp />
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
          {profile?.onboarded && <UpdatesBell />}
          {profile ? (
            <>
              <span className="nav-collapsible hidden lg:grid" style={{ "--i": links.length } as CSSProperties}>
                <span>
                  <Link href="/profile" className="nav-pill block max-w-40 truncate">
                    {profile.name ?? t["nav.profile"]}
                  </Link>
                </span>
              </span>
              <form action={signOut} className="hidden pl-1.5 lg:block">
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
          <MobileMenu items={menu} label={t["common.main"]} openLabel={t["nav.menu"]} closeLabel={t["nav.menuClose"]} logoutLabel={profile ? t["nav.logout"] : undefined}>
            <InstallApp variant="menu" />
          </MobileMenu>
        </div>
        </div>
      </div>
    </HeaderShell>
  );
}
