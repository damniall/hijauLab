"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** Desktop top navigation (lg and up) with the current page highlighted. */
export function HeaderNav({ links }: { links: { href: string; label: string }[] }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Main" className="hidden min-w-0 flex-1 gap-1 lg:flex">
      {links.map((l) => {
        const active = pathname === l.href || pathname.startsWith(`${l.href}/`);
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? "page" : undefined}
            className={`whitespace-nowrap rounded-md px-3 py-1.5 text-sm hover:bg-brand-light hover:text-brand group-data-dark:hover:bg-white/10 group-data-dark:hover:text-white ${
              active ? "bg-brand-light font-semibold text-brand" : "text-muted group-data-dark:text-white/70"
            }`}
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
