"use client";

import { useEffect } from "react";

/**
 * Scroll story for the landing page: waste -> idea -> votes -> verdict -> green.
 *
 * Performance and accessibility rules:
 * - GSAP + ScrollTrigger are imported dynamically once the browser is idle, so
 *   they are not in the initial bundle and never delay first paint or LCP.
 * - Nothing loads for visitors who prefer reduced motion: they see the final
 *   state, which is what the HTML already contains (numbers, green climax).
 * - Only transform/opacity are animated, plus the colour of a few text nodes.
 * - Scenes are pinned (held on screen) only on desktop; phones get simple
 *   scroll-linked versions. gsap.matchMedia reverts everything on unmount.
 *
 * Elements opt in with data-gsap="..." attributes in app/(public)/page.tsx.
 */
const INK = "#10201a";
const DIM = "#c2cdc6";
const WHITE = "#ffffff";

export function GsapScenes() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let cancelled = false;
    let revert: (() => void) | undefined;

    const start = async () => {
      const [{ gsap }, { ScrollTrigger }] = await Promise.all([import("gsap"), import("gsap/ScrollTrigger")]);
      if (cancelled) return;
      gsap.registerPlugin(ScrollTrigger);
      gsap.defaults({ ease: "expo.out" });

      const one = <T extends Element = HTMLElement>(sel: string) => document.querySelector<T>(`[data-gsap="${sel}"]`);
      const all = (sel: string) => gsap.utils.toArray<HTMLElement>(`[data-gsap="${sel}"]`);
      /** Count a number element from 0 to its data-final value as `progress` goes 0 -> 1. */
      const counter = (el: HTMLElement | null, format = (n: number) => String(Math.round(n))) => {
        if (!el) return null;
        const final = Number(el.dataset.final ?? el.textContent ?? 0);
        const state = { v: 0 };
        el.textContent = format(0);
        return { state, final, render: () => (el.textContent = format(state.v)) };
      };

      const mm = gsap.matchMedia();
      mm.add({ desktop: "(min-width: 1024px)", mobile: "(max-width: 1023px)" }, (context) => {
        const desktop = Boolean(context.conditions?.desktop);

        let validateST: ScrollTrigger | undefined;
        let climaxST: ScrollTrigger | undefined;

        // 1. Hero: the phone lifts and tilts away, the orbit sinks and fades.
        const hero = one("hero");
        if (hero) {
          gsap
            .timeline({ scrollTrigger: { trigger: hero, start: "top top", end: "bottom top", scrub: 0.6 } })
            .to(all("hero-phone"), { y: -80, rotate: -6, scale: 0.94, ease: "none" }, 0)
            .to(all("orbit"), { yPercent: 18, scale: 1.12, opacity: 0, ease: "none" }, 0);
        }

        // 2. The problem: words fill from pale to ink, held on screen on desktop.
        const words = all("word");
        const manifesto = one("manifesto-pin");
        if (manifesto && words.length) {
          gsap.set(words, { color: DIM });
          gsap.timeline({
            scrollTrigger: desktop
              ? { trigger: manifesto, start: "top top+=56", end: "+=110%", scrub: 0.5, pin: true }
              : { trigger: manifesto, start: "top 75%", end: "bottom 45%", scrub: 0.5 },
          }).to(words, { color: INK, stagger: 0.12, ease: "none", duration: 0.4 });
        }

        // 3. Background blobs and giant numbers: gentle parallax.
        all("blob").forEach((el) =>
          gsap.fromTo(el, { yPercent: -20 }, { yPercent: 20, ease: "none", scrollTrigger: { trigger: el.parentElement, start: "top bottom", end: "bottom top", scrub: 1 } }),
        );
        all("big").forEach((el) =>
          gsap.fromTo(el, { y: 60 }, { y: -40, ease: "none", scrollTrigger: { trigger: el, start: "top bottom", end: "bottom top", scrub: 0.8 } }),
        );

        // 4. Idea rows slide in one after another.
        const rows = all("row");
        gsap.set(rows, { opacity: 0, x: 60 });
        ScrollTrigger.batch(rows, {
          start: "top 90%",
          once: true,
          onEnter: (els) => gsap.to(els, { opacity: 1, x: 0, duration: 0.9, stagger: 0.08, overwrite: true }),
        });

        // 5. Validate: the card is swiped right, the stamp lands, votes count up to the threshold.
        const validate = one("validate-pin");
        const votes = counter(one("vote-count"));
        if (validate) {
          const tl = gsap.timeline({
            scrollTrigger: desktop
              ? { trigger: validate, start: "top top+=56", end: "+=110%", scrub: 0.6, pin: true }
              : { trigger: validate, start: "top 80%", end: "center 35%", scrub: 0.6 },
          });
          validateST = tl.scrollTrigger;
          tl.fromTo(all("swipe"), { x: -60, rotate: -10 }, { x: 40, rotate: 6, ease: "none", duration: 1 }, 0)
            .fromTo(all("stamp"), { scale: 2.4, opacity: 0 }, { scale: 1, opacity: 1, ease: "back.out(2)", duration: 0.3 }, 0.55);
          if (votes) tl.to(votes.state, { v: votes.final, ease: "none", duration: 0.9, onUpdate: votes.render }, 0);
        }

        // 6. Climax: paper turns green, the meter fills, GO stamps. Colour is the reward.
        const climax = one("climax-pin");
        const pct = counter(one("climax-pct"));
        if (climax) {
          gsap.set(all("climax-flood"), { opacity: 0 });
          gsap.set(all("climax-text"), { color: INK });
          gsap.set(all("climax-bar"), { scaleX: 0 });
          gsap.set(all("climax-stamp"), { scale: 2.2, opacity: 0 });
          const tl = gsap.timeline({
            scrollTrigger: desktop
              ? { trigger: climax, start: "top top+=56", end: "+=140%", scrub: 0.6, pin: true }
              : { trigger: climax, start: "top 75%", end: "bottom 60%", scrub: 0.6 },
          });
          climaxST = tl.scrollTrigger;
          tl.to(all("climax-flood"), { opacity: 1, ease: "none", duration: 0.5 }, 0)
            .to(all("climax-text"), { color: WHITE, ease: "none", duration: 0.35 }, 0.15)
            .to(all("climax-bar"), { scaleX: 1, ease: "none", duration: 0.45 }, 0.35);
          if (pct) tl.to(pct.state, { v: pct.final, ease: "none", duration: 0.45, onUpdate: pct.render }, 0.35);
          tl.to(all("climax-stamp"), { scale: 1, opacity: 1, ease: "back.out(2.2)", duration: 0.15 }, 0.82).to({}, { duration: 0.1 });
        }

        // 7. Corner gauge (desktop only): visible only during the story scenes, where its corner is empty.
        //    Votes fill during "validate"; green and waste diverted rise with the verdict.
        const hudBox = one("hud");
        const hud = ["green", "waste", "votes"].map((k) => document.querySelector<HTMLElement>(`[data-hud="${k}"]`));
        if (desktop && hudBox && manifesto && climax && hud.every(Boolean)) {
          const finals = hud.map((el) => Number(el!.dataset.final ?? 0));
          const fmt = (n: number) => Math.round(n).toLocaleString("en-MY");
          const render = () => {
            const v = validateST?.progress ?? 0;
            const c = climaxST?.progress ?? 0;
            hud[0]!.textContent = fmt(finals[0] * (0.25 * v + 0.75 * c));
            hud[1]!.textContent = fmt(finals[1] * c);
            hud[2]!.textContent = fmt(finals[2] * v);
          };
          render();
          ScrollTrigger.create({
            trigger: manifesto,
            start: "top 60%",
            // End exactly where the (pinned) verdict scene ends.
            end: () => climaxST?.end ?? ScrollTrigger.maxScroll(window),
            onUpdate: render,
            onToggle: (self) => gsap.to(hudBox, { autoAlpha: self.isActive ? 1 : 0, duration: 0.4, ease: "power2.out" }),
          });
        }

        // 8. Cards rise in with a stagger.
        const cards = all("card");
        gsap.set(cards, { opacity: 0, y: 50 });
        ScrollTrigger.batch(cards, {
          start: "top 92%",
          once: true,
          onEnter: (els) => gsap.to(els, { opacity: 1, y: 0, duration: 1, stagger: 0.12, overwrite: true }),
        });

        // 9. Final headline scales up as it scrolls into view.
        all("final-title").forEach((el) =>
          gsap.fromTo(el, { scale: 0.82, opacity: 0.25 }, { scale: 1, opacity: 1, ease: "none", scrollTrigger: { trigger: el, start: "top 95%", end: "top 45%", scrub: 0.6 } }),
        );
      });
      revert = () => mm.revert();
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
