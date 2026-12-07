"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useT } from "./LangProvider";

const ITEMS = [
  { href: "/dashboard", key: "nav.home", icon: "🏠" },
  { href: "/generate", key: "nav.generate", icon: "✨" },
  { href: "/ideas", key: "nav.ideas", icon: "📋" },
  { href: "/validate", key: "nav.validate", icon: "👆" },
  { href: "/profile", key: "nav.profile", icon: "👤" },
] as const;

/** Mobile tab bar for signed-in users. */
export function BottomNav() {
  const pathname = usePathname();
  const { t } = useT();
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 border-t border-gray-200 bg-white md:hidden">
      <ul className="grid grid-cols-5">
        {ITEMS.map((item) => {
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center gap-0.5 py-2 text-[11px] ${active ? "font-semibold text-brand" : "text-muted"}`}
              >
                <span aria-hidden="true" className="text-lg leading-none">{item.icon}</span>
                {t(item.key)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
