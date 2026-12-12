"use client";

import { ClipboardList, Hand, House, Sparkles, User } from "lucide-react";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useT } from "./LangProvider";

const ITEMS = [
  { href: "/", key: "nav.home", Icon: House },
  { href: "/generate", key: "nav.generateShort", Icon: Sparkles },
  { href: "/ideas", key: "nav.ideas", Icon: ClipboardList },
  { href: "/validate", key: "nav.validate", Icon: Hand },
  { href: "/profile", key: "nav.profile", Icon: User },
] as const;

/** Phone and tablet tab bar for signed-in users (hidden from lg up). */
export function BottomNav() {
  const pathname = usePathname();
  const { t } = useT();
  return (
    <nav aria-label={t("common.main")} className="bottom-nav fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden print:hidden">
      <ul className="grid grid-cols-5">
        {ITEMS.map((item) => {
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center gap-0.5 px-0.5 py-2 text-[10px] min-[380px]:text-[11px] ${active ? "font-semibold text-brand" : "text-muted"}`}
              >
                <item.Icon className="h-5 w-5" aria-hidden="true" strokeWidth={active ? 2.5 : 2} />
                <span className="max-w-full truncate whitespace-nowrap">{t(item.key)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
