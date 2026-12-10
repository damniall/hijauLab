"use client";

import type { CSSProperties } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * Desktop top navigation (lg and up): a row of pills. The current page is the
 * dark pill with a green square. When the header collapses on scroll, every
 * other pill folds away (see .nav-collapsible in globals.css).
 */
export function HeaderNav({ links, label }: { links: { href: string; label: string }[]; label: string }) {
  const pathname = usePathname();
  return (
    <nav aria-label={label} className="relative hidden min-w-0 lg:flex">
      {links.map((l, i) => {
        const active = l.href === "/" ? pathname === "/" : pathname === l.href || pathname.startsWith(`${l.href}/`);
        const pill = (
          <Link href={l.href} aria-current={active ? "page" : undefined} className="nav-pill nav-link block">
            {l.label}
          </Link>
        );
        return active ? (
          <span key={l.href} className="pl-1.5">{pill}</span>
        ) : (
          <span key={l.href} className="nav-collapsible" style={{ "--i": i } as CSSProperties}>
            <span className="pl-1.5">{pill}</span>
          </span>
        );
      })}
    </nav>
  );
}
