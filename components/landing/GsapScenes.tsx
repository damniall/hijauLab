"use client";

import { useEffect } from "react";

/**
 * Scroll choreography for the landing page (desktop pins scenes; phones get
 * lighter scroll-linked versions). Story: field-to-roots dive -> the problem -> how it
 * works -> live ideas reel -> validate -> verdict bloom -> voices -> stats -> CTA.
 *
 * Performance and accessibility rules:
 * - GSAP + ScrollTrigger load dynamically once the browser is idle (never in
 *   the initial bundle, never blocking first paint or LCP).
 * - Nothing runs for prefers-reduced-motion; the HTML already holds the final
 *   state (real numbers, all steps visible, green verdict).
 * - Only transform/opacity are animated, plus a few text colours; the WebGL and
 *   canvas scenes read progress from data attributes and pause off-screen.
 * - Header tone changes are undone on unmount.
 */
const WHITE_DIM = "rgba(255,255,255,0.16)";
const WHITE = "rgba(255,255,255,1)";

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

      const one = <T extends HTMLElement = HTMLElement>(sel: string) => document.querySelector<T>(`[data-gsap="${sel}"]`);
      const all = (sel: string) => gsap.utils.toArray<HTMLElement>(`[data-gsap="${sel}"]`);
      const pad = (n: number) => String(n).padStart(2, "0");
      /** Number element counted from 0 to its data-final value. */
      const counter = (el: HTMLElement | null) => {
        if (!el) return null;
        const final = Number(el.dataset.final ?? 0);
        const state = { v: 0 };
        const fmt = (n: number) => Math.round(n).toLocaleString("en-MY");
        el.textContent = fmt(0);
        return { state, final, render: () => (el.textContent = fmt(state.v)) };
      };
      const header = document.querySelector<HTMLElement>("header");

      const mm = gsap.matchMedia();
      mm.add({ desktop: "(min-width: 1024px)", mobile: "(max-width: 1023px)" }, (context) => {
        const desktop = Boolean(context.conditions?.desktop);
        /** Pin on desktop for `len` of scroll; on phones, play while the scene crosses the screen. */
        const scene = (trigger: Element, len: string, extra: ScrollTrigger.Vars = {}): ScrollTrigger.Vars =>
          desktop
            ? { trigger, start: "top top+=56", end: `+=${len}`, scrub: 0.6, pin: true, anticipatePin: 1, ...extra }
            : { trigger, start: "top 70%", end: "bottom 40%", scrub: 0.6, ...extra };

        // 1. Hero: the camera dives from the fields into one plant, then below to its roots.
        // Desktop pins the hero for a long scroll and swaps three headlines; phones just
        // scrub the dive while the hero scrolls away.
        const heroPin = one("hero-pin");
        const field = one<HTMLCanvasElement>("field");
        const heads = all("dive-head");
        const caps = all("dive-cap");
        const overlay = one("dive-overlay");
        const tls: (gsap.core.Timeline | undefined)[] = [];
        const show = (i: number) => {
          const h = heads[i];
          const ln = h.querySelector(".dive-ln"), tx = h.querySelector(".dive-tx"), rule = h.querySelector(".dive-rule");
          tls[i]?.kill();
          // Rule draws, text rises to sit 25% low in its mask, pauses, then settles as the rule leaves.
          tls[i] = gsap
            .timeline()
            .set(ln, { overflow: "hidden" })
            .set(rule, { transformOrigin: "left center" })
            .fromTo(rule, { scaleX: 0 }, { scaleX: 1, duration: 0.45, ease: "power2.out" }, 0)
            .fromTo(tx, { yPercent: 120 }, { yPercent: 25, duration: 0.9, ease: "power3.out" }, 0.2)
            .set(ln, { overflow: "visible" }, 1.45)
            .to(tx, { yPercent: 0, duration: 0.55, ease: "power2.out" }, 1.45)
            .set(rule, { transformOrigin: "right center" }, 1.49)
            .to(rule, { scaleX: 0, duration: 0.5, ease: "power2.out" }, 1.49);
          gsap.to(caps[i], { opacity: 1, y: 0, pointerEvents: "auto", duration: 0.6, delay: 0.35, ease: "power2.out" });
        };
        const hide = (i: number) => {
          const h = heads[i];
          const ln = h.querySelector(".dive-ln"), tx = h.querySelector(".dive-tx"), rule = h.querySelector(".dive-rule");
          tls[i]?.kill();
          tls[i] = gsap
            .timeline()
            .set(rule, { transformOrigin: "left center" })
            .to(rule, { scaleX: 1, duration: 0.3, ease: "power2.out" }, 0)
            .set(ln, { overflow: "hidden" }, 0.05)
            .to(tx, { yPercent: 120, duration: 0.55, ease: "power3.out" }, 0.05)
            .to(rule, { scaleX: 0, duration: 0.3, ease: "power2.out" }, 0.65);
          gsap.to(caps[i], { opacity: 0, y: 12, pointerEvents: "none", duration: 0.3, ease: "power2.in" });
        };
        const RANGES = [
          [0.2, 0.43],
          [0.43, 0.66],
          [0.66, 1.01],
        ];
        let activeHead = -1;
        const updateHeads = (p: number) => {
          const next = RANGES.findIndex(([a, b]) => p >= a && p < b);
          if (next === activeHead) return;
          // The eyebrow shows only while a headline is up (it would sit over the hero copy otherwise).
          if (overlay) gsap.to(overlay, { autoAlpha: next > -1 ? 1 : 0, duration: 0.4, overwrite: "auto" });
          if (activeHead > -1) hide(activeHead);
          if (next > -1) gsap.delayedCall(activeHead > -1 ? 0.35 : 0, () => activeHead === next && show(next));
          activeHead = next;
        };
        if (heroPin) {
          const setP = (s: ScrollTrigger) => field && (field.dataset.progress = s.progress.toFixed(4));
          if (desktop && overlay && heads.length === 3 && caps.length === 3) {
            gsap.set(overlay, { autoAlpha: 0 });
            gsap.set(heads.map((h) => h.querySelector(".dive-tx")), { yPercent: 120 });
            gsap.set(heads.map((h) => h.querySelector(".dive-rule")), { scaleX: 0 });
            gsap.set(caps, { opacity: 0, y: 12, pointerEvents: "none" });
          }
          gsap
            .timeline({
              scrollTrigger: desktop
                ? {
                    trigger: heroPin,
                    start: "top top+=56",
                    end: "+=320%",
                    scrub: 0.6,
                    pin: true,
                    onUpdate: (s) => {
                      setP(s);
                      if (overlay) updateHeads(s.progress);
                    },
                  }
                : { trigger: heroPin, start: "top top", end: "bottom top", scrub: 0.6, onUpdate: setP },
            })
            .to(all("hero-copy"), { yPercent: -18, opacity: 0, ease: "none", duration: desktop ? 0.15 : 0.7 }, desktop ? 0.03 : 0.2)
            .set({}, {}, 1);
        }

        // 2. The problem: words fill in.
        const words = all("word");
        const manifesto = one("manifesto-pin");
        if (manifesto && words.length) {
          gsap.set(words, { color: WHITE_DIM });
          gsap.timeline({ scrollTrigger: scene(manifesto, "110%") }).to(words, { color: WHITE, stagger: 0.12, ease: "none", duration: 0.4 });
        }

        // 3. How it works: one step at a time, its band of the sphere turns green.
        const process = one("process-pin");
        const steps = all("step");
        const sphere = one<HTMLCanvasElement>("sphere");
        if (process && steps.length) {
          gsap.set(steps, { opacity: 0.28 });
          let last = -2;
          ScrollTrigger.create({
            ...scene(process, "150%"),
            onUpdate: (s) => {
              const idx = s.progress > 0.92 ? 3 : Math.min(2, Math.floor(s.progress * 3));
              if (idx === last) return;
              last = idx;
              if (sphere) sphere.dataset.active = String(idx);
              steps.forEach((el, i) => gsap.to(el, { opacity: idx === 3 || i === idx ? 1 : 0.28, x: i === idx ? 8 : 0, duration: 0.5, overwrite: true }));
            },
          });
        }

        // 4. Reel: cards slide sideways (desktop); the glow behind follows the current card.
        const reel = one("reel-pin");
        const track = one("reel-track");
        const glows = all("reel-glow");
        const index = one("reel-index");
        if (desktop && reel && track) {
          const distance = () => Math.max(0, track.scrollWidth - window.innerWidth + 80);
          let current = -1;
          gsap.to(track, {
            x: () => -distance(),
            ease: "none",
            scrollTrigger: {
              trigger: reel,
              start: "top top+=56",
              end: () => `+=${distance()}`,
              scrub: 0.6,
              pin: true,
              invalidateOnRefresh: true,
              onUpdate: (s) => {
                const i = Math.min(glows.length - 1, Math.round(s.progress * (glows.length - 1)));
                if (i === current) return;
                current = i;
                if (index) index.textContent = pad(i + 1);
                glows.forEach((g, gi) => gsap.to(g, { opacity: gi === i ? 0.5 : 0, duration: 0.8, overwrite: true }));
              },
            },
          });
        }

        // 5. Validate: cards are swiped off one by one, stamp first; votes count up.
        const validate = one("validate-pin");
        const deck = all("deck-card");
        const stamps = all("deck-stamp");
        const votes = counter(one("vote-count"));
        if (validate && deck.length) {
          gsap.set(stamps, { scale: 2.2 });
          const tl = gsap.timeline({ scrollTrigger: scene(validate, "160%") });
          const n = deck.length;
          deck.forEach((card, i) => {
            const at = i / n;
            tl.to(stamps[i], { opacity: 1, scale: 1, ease: "back.out(2.4)", duration: 0.08 }, at + 0.04);
            if (i < n - 1) tl.to(card, { xPercent: 135, rotate: 16, opacity: 0, ease: "power2.in", duration: 0.22 }, at + 0.16);
          });
          if (votes) tl.to(votes.state, { v: votes.final, ease: "none", duration: 1, onUpdate: votes.render }, 0);
        }

        // 6. Verdict: the bloom shader turns from grey to green; numbers count up; GO stamps.
        const climax = one("climax-pin");
        const bloom = one<HTMLCanvasElement>("shader-bloom");
        const pct = counter(one("climax-pct"));
        const green = counter(one("climax-green"));
        const waste = counter(one("climax-waste"));
        if (climax) {
          gsap.set(all("climax-stamp"), { scale: 2.4, opacity: 0 });
          const tl = gsap.timeline({
            scrollTrigger: scene(climax, "150%", { onUpdate: (s) => bloom && (bloom.dataset.progress = s.progress.toFixed(3)) }),
          });
          for (const c of [pct, green, waste]) if (c) tl.to(c.state, { v: c.final, ease: "power1.inOut", duration: 0.8, onUpdate: c.render }, 0.05);
          tl.to(all("climax-stamp"), { scale: 1, opacity: 1, ease: "back.out(2.2)", duration: 0.12 }, 0.85).to({}, { duration: 0.08 });
        }

        // 7. Voices: quotes change as you scroll; the ring of words follows.
        const voices = one("voices-pin");
        const quotes = all("quote");
        const rings = all("quote-ring");
        const qIndex = one("quote-index");
        const qBar = one("quote-bar");
        if (voices && quotes.length) {
          if (qBar) gsap.set(qBar, { scaleX: 0 });
          let shown = 0;
          ScrollTrigger.create({
            ...scene(voices, "120%"),
            onUpdate: (s) => {
              if (qBar) gsap.set(qBar, { scaleX: s.progress });
              const i = Math.min(quotes.length - 1, Math.floor(s.progress * quotes.length));
              if (i === shown) return;
              shown = i;
              if (qIndex) qIndex.textContent = pad(i + 1);
              quotes.forEach((q, qi) => gsap.to(q, { opacity: qi === i ? 1 : 0, y: qi === i ? 0 : 12, duration: 0.5, overwrite: true }));
              rings.forEach((r, ri) => gsap.to(r, { opacity: ri === i ? 1 : 0, scale: ri === i ? 1 : 0.92, duration: 0.6, overwrite: true }));
            },
          });
        }

        // 8. Stats count up once.
        all("stat").forEach((el) => {
          const c = counter(el);
          if (c) gsap.to(c.state, { v: c.final, duration: 1.6, ease: "power2.out", onUpdate: c.render, scrollTrigger: { trigger: el, start: "top 88%", once: true } });
        });

        // 9. CTA: headline scales in; cards rise.
        all("final-title").forEach((el) =>
          gsap.fromTo(el, { scale: 0.86, opacity: 0.2 }, { scale: 1, opacity: 1, ease: "none", transformOrigin: "left bottom", scrollTrigger: { trigger: el, start: "top 95%", end: "top 45%", scrub: 0.6 } }),
        );
        const cards = all("card");
        gsap.set(cards, { opacity: 0, y: 50 });
        ScrollTrigger.batch(cards, { start: "top 92%", once: true, onEnter: (els) => gsap.to(els, { opacity: 1, y: 0, duration: 1, stagger: 0.12, overwrite: true }) });

        // Header: dark over dark scenes (it collapses on scroll by itself, see HeaderShell).
        // Created after the pins so the positions include pin spacing.
        if (header) {
          let darkCount = 0;
          document.querySelectorAll("[data-tone='dark']").forEach((sec) =>
            ScrollTrigger.create({
              trigger: sec,
              start: "top top+=57",
              end: "bottom top+=57",
              onToggle: (self) => {
                darkCount += self.isActive ? 1 : -1;
                header.dataset.tone = darkCount > 0 ? "dark" : "";
              },
            }),
          );
        }

        return () => {
          if (header) {
            header.dataset.tone = "";
          }
        };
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
