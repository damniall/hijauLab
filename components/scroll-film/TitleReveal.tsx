"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";

export type FilmCaption = { text: string; href?: string; label?: string };

type Api = { show: (i: number) => void; hide: (i: number) => void; delay: (s: number, fn: () => void) => void; eyebrow: (on: boolean) => void };

type Props = {
  eyebrow: string;
  heads: string[];
  caps: FilmCaption[];
  /** Index of the headline to show, -1 for none. */
  active: number;
  reduced: boolean;
};

/**
 * Headlines that share one spot and swap with an underline-and-rise reveal.
 * In: the rule draws from the left (.45s), the text rises to 25% (.9s from .2s),
 * then at 1.45s it settles to 0 with the mask open while the rule leaves to the right.
 * Out: the rule grows (.3s), the text drops back (.55s), the rule shrinks.
 * A new headline starts .35s after the old one leaves. Captions fade and rise 12px.
 * Initial state is set with gsap.set (not CSS transforms, which GSAP would add to).
 * All tweens live in one gsap.context that is reverted on unmount.
 */
export function TitleReveal({ eyebrow, heads, caps, active, reduced }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const api = useRef<Api | null>(null);
  const [ready, setReady] = useState(false);
  const shown = useRef(-1);
  const wanted = useRef(active);
  useEffect(() => {
    wanted.current = active;
  }, [active]);

  useEffect(() => {
    let cancelled = false;
    let revert: (() => void) | undefined;
    void import("gsap").then(({ gsap }) => {
      const el = root.current;
      if (cancelled || !el) return;
      const ctx = gsap.context((self) => {
        const lines = [...el.querySelectorAll<HTMLElement>(".film-tr")];
        const capEls = [...el.querySelectorAll<HTMLElement>(".film-cap")];
        const eb = el.querySelector(".film-eb");
        const tls: (gsap.core.Timeline | undefined)[] = [];
        const done = <T extends gsap.core.Animation>(a: T) => (reduced ? a.progress(1) : a);
        gsap.set(lines.map((h) => h.querySelector(".film-tx")), { yPercent: 120 });
        gsap.set(lines.map((h) => h.querySelector(".film-rule")), { scaleX: 0, autoAlpha: 0 });
        gsap.set(capEls, { opacity: 0, y: 12 });
        gsap.set(eb, { autoAlpha: 0 });

        const parts = (i: number) => {
          const h = lines[i];
          return [h.querySelector(".film-ln"), h.querySelector(".film-tx"), h.querySelector(".film-rule")] as const;
        };
        const show = self.add("show", (i: number) => {
          const [ln, tx, rule] = parts(i);
          tls[i]?.kill();
          tls[i] = done(
            gsap
              .timeline()
              .set(ln, { overflow: "hidden" })
              .set(rule, { transformOrigin: "left center", autoAlpha: 1 })
              .fromTo(rule, { scaleX: 0 }, { scaleX: 1, duration: 0.45, ease: "power2.out" }, 0)
              .fromTo(tx, { yPercent: 120 }, { yPercent: 25, duration: 0.9, ease: "power3.out" }, 0.2)
              .set(ln, { overflow: "visible" }, 1.45)
              .to(tx, { yPercent: 0, duration: 0.55, ease: "power2.out" }, 1.45)
              .set(rule, { transformOrigin: "right center" }, 1.49)
              .to(rule, { scaleX: 0, duration: 0.5, ease: "power2.out" }, 1.49)
              // Hidden once drawn away: a 2px rule at scaleX(0) can still leave a dot on phones.
              .set(rule, { autoAlpha: 0 }),
          );
          done(gsap.to(capEls[i], { opacity: 1, y: 0, duration: 0.6, delay: 0.35, ease: "power2.out", overwrite: true }));
          capEls[i].classList.add("on");
          capEls[i].inert = false;
        });
        const hide = self.add("hide", (i: number) => {
          const [ln, tx, rule] = parts(i);
          tls[i]?.kill();
          tls[i] = done(
            gsap
              .timeline()
              .set(rule, { transformOrigin: "left center", autoAlpha: 1 })
              .to(rule, { scaleX: 1, duration: 0.3, ease: "power2.out" }, 0)
              .set(ln, { overflow: "hidden" }, 0.05)
              .to(tx, { yPercent: 120, duration: 0.55, ease: "power3.out" }, 0.05)
              .to(rule, { scaleX: 0, duration: 0.3, ease: "power2.out" }, 0.65)
              .set(rule, { autoAlpha: 0 }),
          );
          done(gsap.to(capEls[i], { opacity: 0, y: 12, duration: 0.3, ease: "power2.in", overwrite: true }));
          capEls[i].classList.remove("on");
          capEls[i].inert = true;
        });
        const delay = self.add("delay", (s: number, fn: () => void) => (reduced || s === 0 ? fn() : gsap.delayedCall(s, fn)));
        const eyebrowOn = self.add("eyebrow", (on: boolean) => gsap.to(eb, { autoAlpha: on ? 1 : 0, duration: reduced ? 0 : 0.4, overwrite: "auto" }));
        api.current = { show, hide, delay, eyebrow: eyebrowOn } as Api;
      }, el);
      revert = () => ctx.revert();
      setReady(true);
    });
    return () => {
      cancelled = true;
      api.current = null;
      revert?.();
    };
  }, [reduced]);

  // Hide the old headline, then show the new one .35s later (if it is still the one wanted).
  useEffect(() => {
    const a = api.current;
    if (!ready || !a || active === shown.current) return;
    const prev = shown.current;
    shown.current = active;
    a.eyebrow(active > -1);
    if (prev > -1) a.hide(prev);
    if (active > -1) a.delay(prev > -1 ? 0.35 : 0, () => wanted.current === active && a.show(active));
  }, [active, ready]);

  return (
    <div ref={root} className="film-ov" data-ready={ready ? "" : undefined}>
      <div>
        <p className="film-eb">
          <i />
          {eyebrow}
        </p>
        <div className="film-heads">
          {heads.map((h) => (
            <h2 key={h} className="film-tr">
              <span className="film-ln">
                <span className="film-tx">{h}</span>
                <span className="film-rule" />
              </span>
            </h2>
          ))}
        </div>
      </div>
      <div className="film-side">
        {caps.map((c) => (
          <div key={c.text} className="film-cap" inert>
            <p>{c.text}</p>
            {c.href && c.label && (
              <Link href={c.href} className="film-btn">
                {c.label}
              </Link>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
