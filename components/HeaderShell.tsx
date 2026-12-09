"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";

/** Header wrapper: fully opaque on the landing page, slightly see-through elsewhere. */
export function HeaderShell({ children }: { children: ReactNode }) {
  const landing = usePathname() === "/";
  return (
    <header
      // The landing page opens on a dark scene; GSAP updates this as you scroll.
      data-tone={landing ? "dark" : undefined}
      className={`group sticky top-0 z-30 border-b border-line pt-[env(safe-area-inset-top)] print:hidden ${
        landing ? "bg-surface/95" : "bg-surface/95"
      }`}
    >
      {children}
    </header>
  );
}
