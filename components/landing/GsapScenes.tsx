"use client";

import { useEffect } from "react";

/**
 * Scroll-driven GSAP effects for the landing page.
 *
 * Performance rules:
 * - GSAP + ScrollTrigger are imported dynamically after the page is idle, so
 *   they are not in the initial bundle and never delay first paint or LCP.
 * - Nothing loads for visitors who prefer reduced motion.
 * - Only transform and opacity are animated (compositor only, no layout).
 * - Only elements below the fold start hidden; the hero heading is never hidden.
 * - Everything is reverted on unmount (gsap.context).
 *
 * Elements opt in with data-gsap="..." attributes set in app/(public)/page.tsx.
 */
export function GsapScenes() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let cancelled = false;
    let revert: (() => void) | undefined;

    const start = async () => {
      const [{ gsap }, { ScrollTrigger }] = await Promise.all([import("gsap"), import("gsap/ScrollTrigger")]);
      if (cancelled) return;
      gsap.registerPlugin(ScrollTrigger);
      gsap.defaults({ ease: "power3.out", force3D: true });

      const ctx = gsap.context(() => {
        const q = (sel: string) => gsap.utils.toArray<HTMLElement>(`[data-gsap="${sel}"]`);

        // 1. Hero: the giant word and the phone drift apart as you scroll away.
        const hero = document.querySelector<HTMLElement>('[data-gsap="hero"]');
        if (hero) {
          const tl = gsap.timeline({
            scrollTrigger: { trigger: hero, start: "top top", end: "bottom top", scrub: 0.6 },
          });
          tl.to(q("hero-word"), { yPercent: 35, scale: 1.18, opacity: 0, ease: "none" }, 0).to(
            q("hero-phone"),
            { y: -90, rotate: -7, scale: 0.94, ease: "none" },
            0,
          );
        }

        // 2. Background blobs and giant numbers: gentle parallax.
        q("blob").forEach((el) =>
          gsap.fromTo(el, { yPercent: -20 }, { yPercent: 20, ease: "none", scrollTrigger: { trigger: el.parentElement, start: "top bottom", end: "bottom top", scrub: 1 } }),
        );
        q("big").forEach((el) =>
          gsap.fromTo(el, { y: 60 }, { y: -40, ease: "none", scrollTrigger: { trigger: el, start: "top bottom", end: "bottom top", scrub: 0.8 } }),
        );

        // 3. Idea rows slide in one after another.
        const rows = q("row");
        gsap.set(rows, { opacity: 0, x: 60 });
        ScrollTrigger.batch(rows, {
          start: "top 90%",
          once: true,
          onEnter: (els) => gsap.to(els, { opacity: 1, x: 0, duration: 0.7, stagger: 0.08, overwrite: true }),
        });

        // 4. Swipe card: tilts right as you scroll, then the "would buy" stamp lands.
        const swipe = document.querySelector<HTMLElement>('[data-gsap="swipe"]');
        if (swipe) {
          const tl = gsap.timeline({ scrollTrigger: { trigger: swipe, start: "top 85%", end: "center 40%", scrub: 0.7 } });
          tl.fromTo(swipe, { x: -50, rotate: -10 }, { x: 30, rotate: 5, ease: "none" }, 0).fromTo(
            q("stamp"),
            { scale: 2.4, opacity: 0 },
            { scale: 1, opacity: 1, ease: "back.out(2)" },
            0.45,
          );
        }

        // 5. Cards rise in with a stagger.
        const cards = q("card");
        gsap.set(cards, { opacity: 0, y: 50 });
        ScrollTrigger.batch(cards, {
          start: "top 92%",
          once: true,
          onEnter: (els) => gsap.to(els, { opacity: 1, y: 0, duration: 0.8, stagger: 0.12, overwrite: true }),
        });

        // 6. Final headline scales up as it scrolls into view.
        q("final-title").forEach((el) =>
          gsap.fromTo(el, { scale: 0.82, opacity: 0.25 }, { scale: 1, opacity: 1, ease: "none", scrollTrigger: { trigger: el, start: "top 95%", end: "top 45%", scrub: 0.6 } }),
        );
      });
      revert = () => ctx.revert();
    };

    // Wait until the browser is idle so GSAP never competes with first render.
    // Safari has no requestIdleCallback; fall back to a short timeout there.
    const hasIdle = typeof window.requestIdleCallback === "function";
    const id = hasIdle ? window.requestIdleCallback(() => void start(), { timeout: 1500 }) : globalThis.setTimeout(() => void start(), 300);
    const cancelIdle = () => (hasIdle ? window.cancelIdleCallback(id as number) : globalThis.clearTimeout(id));

    return () => {
      cancelled = true;
      cancelIdle();
      revert?.();
    };
  }, []);

  return null;
}
