"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell } from "lucide-react";
import { useT } from "./LangProvider";
import { format } from "@/lib/i18n/dictionaries";
import { UPDATES_SEEN_EVENT } from "@/lib/updates";

const POLL_MS = 60_000;

/**
 * Header bell linking to /updates, with the number of new ideas by others and
 * new comments on your cards since your last visit there. Refreshes on every
 * page change, every minute while the tab is visible, and when you come back.
 */
export function UpdatesBell() {
  const { t } = useT();
  const pathname = usePathname();
  const [count, setCount] = useState(0);
  const onPage = pathname === "/updates";

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/updates", { cache: "no-store" });
      if (res.ok) setCount(((await res.json()) as { count: number }).count ?? 0);
    } catch {
      /* offline: keep the last number */
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch on page change
    void load();
  }, [load, pathname]);

  useEffect(() => {
    const tick = () => document.visibilityState === "visible" && void load();
    const id = window.setInterval(tick, POLL_MS);
    const reset = () => setCount(0);
    document.addEventListener("visibilitychange", tick);
    window.addEventListener(UPDATES_SEEN_EVENT, reset);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
      window.removeEventListener(UPDATES_SEEN_EVENT, reset);
    };
  }, [load]);

  const shown = onPage ? 0 : count;
  const label = shown ? format(t("updates.bell"), { n: shown }) : t("nav.updates");
  return (
    <Link
      href="/updates"
      aria-label={label}
      title={label}
      aria-current={onPage ? "page" : undefined}
      className="nav-pill nav-pill-sm relative ml-1.5 flex items-center"
    >
      <Bell className="h-4 w-4" aria-hidden="true" />
      {shown > 0 && (
        <span aria-hidden="true" className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-700 px-1 text-[10px] font-bold leading-none text-canvas">
          {shown > 9 ? "9+" : shown}
        </span>
      )}
    </Link>
  );
}
