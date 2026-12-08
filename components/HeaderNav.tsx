"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** Desktop top navigation (lg and up) with the current page highlighted. */
export function HeaderNav({ links, label }: { links: { href: string; label: string }[]; label: string }) {
  const pathname = usePathname();
  return (
    <nav aria-label={label} className="hidden min-w-0 flex-1 gap-1 lg:flex">
      {links.map((l) => {
        const active = pathname === l.href || pathname.startsWith(`${l.href}/`);
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? "page" : undefined}
            className={`whitespace-nowrap rounded-md px-3 py-1.5 text-sm hover:bg-brand-light hover:text-brand ${
              active ? "bg-brand-light font-semibold text-brand" : "text-muted"
            }`}
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
