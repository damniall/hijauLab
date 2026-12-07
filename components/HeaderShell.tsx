"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";

/** Header wrapper: fully opaque on the landing page, slightly see-through elsewhere. */
export function HeaderShell({ children }: { children: ReactNode }) {
  const landing = usePathname() === "/";
  return (
    <header
      data-dark=""
      className={`group sticky top-0 z-30 print:hidden border-b border-white/10 pt-[env(safe-area-inset-top)] backdrop-blur ${
        landing ? "bg-canvas/95" : "bg-canvas/80"
      }`}
    >
      {children}
    </header>
  );
}
