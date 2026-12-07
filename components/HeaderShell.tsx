"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";

/** Header wrapper: fully opaque on the landing page, slightly see-through elsewhere. */
export function HeaderShell({ children }: { children: ReactNode }) {
  const landing = usePathname() === "/";
  return (
    <header
      className={`group sticky top-0 z-30 border-b border-line pt-[env(safe-area-inset-top)] backdrop-blur print:hidden ${
        landing ? "bg-surface/95" : "bg-surface/85"
      }`}
    >
      {children}
    </header>
  );
}
