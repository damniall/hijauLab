"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";

/** Header wrapper: dark and see-through on the landing page, light everywhere else. */
export function HeaderShell({ children }: { children: ReactNode }) {
  const dark = usePathname() === "/";
  return (
    <header
      data-dark={dark ? "" : undefined}
      className={`group sticky top-0 z-30 border-b pt-[env(safe-area-inset-top)] backdrop-blur ${
        dark ? "border-white/10 bg-[#050806]/95" : "border-gray-200 bg-white/95"
      }`}
    >
      {children}
    </header>
  );
}
