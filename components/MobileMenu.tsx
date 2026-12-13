"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Menu, X } from "lucide-react";
import { signOut } from "@/lib/actions/session";

type Item = { href: string; label: string };

/**
 * Phone and tablet navigation (below lg): a menu pill in the header capsule that
 * drops a glass panel with every page, plus log out. Closes on a link tap,
 * Escape, or a tap outside.
 */
export function MobileMenu({ items, label, openLabel, closeLabel, logoutLabel, children }: { items: Item[]; label: string; openLabel: string; closeLabel: string; logoutLabel?: string; children?: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const id = useId();
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onDown = (e: PointerEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open]);

  if (!items.length && !logoutLabel) return null;

  return (
    <div ref={box} className="pl-1.5 lg:hidden">
      <button
        type="button"
        className="nav-pill nav-pill-sm flex items-center gap-1.5"
        aria-expanded={open}
        aria-controls={id}
        aria-label={open ? closeLabel : openLabel}
        onClick={() => setOpen((o) => !o)}
      >
        {open ? <X className="h-3.5 w-3.5" aria-hidden="true" /> : <Menu className="h-3.5 w-3.5" aria-hidden="true" />}
        <span className="max-[380px]:sr-only">{openLabel}</span>
      </button>
      {open && (
        <nav id={id} aria-label={label} className="nav-menu fixed inset-x-3 top-[calc(env(safe-area-inset-top)+4rem)] mx-auto max-w-sm p-2" data-lenis-prevent>
          {children && <div className="nav-menu-sep-b mb-1 pb-1">{children}</div>}
          <ul>
            {items.map((l) => {
              const active = l.href === "/" ? pathname === "/" : pathname === l.href || pathname.startsWith(`${l.href}/`);
              return (
                <li key={l.href}>
                  <Link href={l.href} aria-current={active ? "page" : undefined} className="nav-menu-item" onClick={() => setOpen(false)}>
                    {l.label}
                  </Link>
                </li>
              );
            })}
          </ul>
          {logoutLabel && (
            <form action={signOut} className="nav-menu-sep mt-1 pt-1">
              <button type="submit" className="nav-menu-item w-full">
                <LogOut className="h-4 w-4" aria-hidden="true" />
                {logoutLabel}
              </button>
            </form>
          )}
        </nav>
      )}
    </div>
  );
}
