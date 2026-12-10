"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import type Lenis from "lenis";

/**
 * Smooth wheel scrolling (Lenis) for mouse and trackpad users.
 * - Off for reduced motion and on touch-only devices (native touch scrolling stays).
 * - Loads after the browser is idle; it scrolls the window itself, so native
 *   scroll events (header, GSAP ScrollTrigger) keep working unchanged.
 * - Dialogs, the chat panel and anything marked data-lenis-prevent scroll natively.
 */
export function SmoothScroll() {
  const lenisRef = useRef<Lenis | null>(null);
  const pathname = usePathname();

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    let cancelled = false;

    const start = async () => {
      const { default: LenisClass } = await import("lenis");
      if (cancelled) return;
      lenisRef.current = new LenisClass({
        duration: 1.2,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        anchors: true,
        autoRaf: true,
        prevent: (node) => Boolean(node.closest("dialog, [role='dialog'], [data-lenis-prevent]")),
      });
    };
    const hasIdle = typeof window.requestIdleCallback === "function";
    const id = hasIdle ? window.requestIdleCallback(() => void start(), { timeout: 1500 }) : globalThis.setTimeout(() => void start(), 300);
    return () => {
      cancelled = true;
      if (hasIdle) window.cancelIdleCallback(id as number);
      else globalThis.clearTimeout(id);
      lenisRef.current?.destroy();
      lenisRef.current = null;
    };
  }, []);

  // New page: stop any glide in progress and pick up the new page height.
  useEffect(() => {
    const lenis = lenisRef.current;
    if (!lenis) return;
    lenis.stop();
    const raf = requestAnimationFrame(() => {
      lenis.start();
      lenis.resize();
    });
    return () => cancelAnimationFrame(raf);
  }, [pathname]);

  return null;
}
