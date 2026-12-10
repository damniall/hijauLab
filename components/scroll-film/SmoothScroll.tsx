"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import type Lenis from "lenis";

/**
 * Smooth wheel scrolling (Lenis), driven by the GSAP ticker so Lenis,
 * ScrollTrigger and the scroll film all move on the same frame.
 * - duration 1.4, expo-out easing, lagSmoothing(0), ScrollTrigger.update on every Lenis scroll.
 * - Off for reduced motion and on touch-only devices (native scrolling stays,
 *   which is what Lenis with duration 0 would give).
 * - Loads after the browser is idle. Lenis scrolls the window, so native scroll
 *   listeners keep working. Dialogs and data-lenis-prevent areas scroll natively.
 * - Unmount removes the ticker callback, restores lag smoothing and destroys Lenis.
 */
export function SmoothScroll() {
  const lenisRef = useRef<Lenis | null>(null);
  const pathname = usePathname();

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    let cancelled = false;
    let cleanup: (() => void) | undefined;

    const start = async () => {
      const [{ default: LenisClass }, { gsap }, { ScrollTrigger }] = await Promise.all([import("lenis"), import("gsap"), import("gsap/ScrollTrigger")]);
      if (cancelled) return;
      gsap.registerPlugin(ScrollTrigger);
      const lenis = new LenisClass({
        duration: 1.4,
        easing: (t) => Math.min(1, 1.001 - 2 ** (-10 * t)),
        anchors: true,
        autoRaf: false,
        prevent: (node) => Boolean(node.closest("dialog, [role='dialog'], [data-lenis-prevent]")),
      });
      const tick = (time: number) => lenis.raf(time * 1000);
      lenis.on("scroll", ScrollTrigger.update);
      gsap.ticker.add(tick);
      gsap.ticker.lagSmoothing(0);
      lenisRef.current = lenis;
      cleanup = () => {
        gsap.ticker.remove(tick);
        gsap.ticker.lagSmoothing(500, 33);
        lenis.off("scroll", ScrollTrigger.update);
        lenis.destroy();
      };
    };
    const hasIdle = typeof window.requestIdleCallback === "function";
    const id = hasIdle ? window.requestIdleCallback(() => void start(), { timeout: 1500 }) : globalThis.setTimeout(() => void start(), 300);
    return () => {
      cancelled = true;
      if (hasIdle) window.cancelIdleCallback(id as number);
      else globalThis.clearTimeout(id);
      cleanup?.();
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
