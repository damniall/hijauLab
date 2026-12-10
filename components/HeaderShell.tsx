"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { usePathname } from "next/navigation";

const TOP = 10; // past this, the bar gets its tint ("glass")
const DOWN = 80; // scroll this far down in one go to collapse
const UP = 30; // scroll this far up in one go to expand

/**
 * Header wrapper. The bar never slides away; it changes shape instead:
 * - data-glass: on once you scroll past 10px (tinted bar over the page).
 * - data-collapsed: desktop only. After 80px of scrolling down, every pill except
 *   the logo, the current page and the account buttons folds away; 30px of
 *   scrolling up (or reaching the top) unfolds it. The distance resets when the
 *   direction flips, so small trackpad jitters don't toggle it.
 * - The viewport frame (.view-frame) insets 6px with rounded corners on data-glass.
 * All motion is CSS (globals.css, "Header"); this only sets two attributes.
 */
export function HeaderShell({ children }: { children: ReactNode }) {
  const landing = usePathname() === "/";
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const wide = window.matchMedia("(min-width: 1024px)");
    let last = window.scrollY;
    let acc = 0;
    let dir = 0;
    let collapsed = false;
    let raf = 0;

    const set = (name: string, on: boolean) => {
      if (on) el.setAttribute(name, "");
      else el.removeAttribute(name);
    };
    const update = () => {
      raf = 0;
      const y = window.scrollY;
      const d = y - last;
      last = y;
      set("data-glass", y > TOP);
      if (y < DOWN || !wide.matches) {
        acc = 0;
        collapsed = false;
        set("data-collapsed", false);
        return;
      }
      const direction = Math.sign(d);
      if (!direction) return;
      if (direction !== dir) {
        acc = 0;
        dir = direction;
      }
      acc += Math.abs(d);
      if (acc < (direction > 0 ? DOWN : UP)) return;
      if (direction > 0 && !collapsed) collapsed = true;
      else if (direction < 0 && collapsed) collapsed = false;
      else return;
      set("data-collapsed", collapsed);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    wide.addEventListener("change", update);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      wide.removeEventListener("change", update);
    };
  }, []);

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
