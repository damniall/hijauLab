"use client";

import { useRef, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { useScrollEvents } from "@/components/scroll-film/useScrollEvents";

/**
 * Header wrapper. The bar never slides away; it changes shape instead:
 * - data-glass: on once you scroll past 10px (tinted glass bar over the page).
 * - data-collapsed: desktop only. After 80px of scrolling down, every pill except
 *   the logo, the current page and the account buttons folds away; 30px of
 *   scrolling up (or reaching the top) unfolds it.
 * - The viewport frame (.view-frame) insets 6px with 8px corners on data-glass
 *   (.8s expo-out in, .6s back).
 * The scroll logic is useScrollEvents; all motion is CSS (globals.css, "Header").
 */
export function HeaderShell({ children }: { children: ReactNode }) {
  const landing = usePathname() === "/";
  const ref = useRef<HTMLElement>(null);
  const set = (name: string, on: boolean) => {
    const el = ref.current;
    if (!el) return;
    if (on) el.setAttribute(name, "");
    else el.removeAttribute(name);
  };

  useScrollEvents({
    pastTop: (past) => set("data-glass", past),
    collapse: () => set("data-collapsed", true),
    expand: () => set("data-collapsed", false),
  });

  return (
    <header
      ref={ref}
      // The landing page opens on a dark scene; GsapScenes updates this as you scroll.
      data-tone={landing ? "dark" : undefined}
      className="group sticky top-0 z-30 pt-[env(safe-area-inset-top)] print:hidden"
    >
      {children}
      <div aria-hidden="true" className="view-frame" />
    </header>
  );
}
