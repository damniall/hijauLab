"use client";

import { useT } from "@/components/LangProvider";

import { useEffect, useRef, useState, type ReactNode } from "react";

function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Becomes true (and stays true) once the element scrolls into view. */
function useInView<T extends Element>(threshold = 0.25) {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          io.disconnect();
        }
      },
      { threshold },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [threshold]);
  return [ref, inView] as const;
}

/** Fades and lifts its children in when they scroll into view. */
export function Reveal({ children, className = "", delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  const [ref, shown] = useInView<HTMLDivElement>(0.15);
  return (
    <div ref={ref} className={`reveal ${shown ? "is-in" : ""} ${className}`} style={{ transitionDelay: `${delay}ms` }}>
      {children}
    </div>
  );
}

/**
 * Giant number that scrambles through random digits before landing on `value`,
 * with a ghosted copy behind it for a double-exposure look.
 */
export function ScrambleNumber({ value, className = "", suffix = "" }: { value: number; className?: string; suffix?: string }) {
  const target = String(value);
  const [text, setText] = useState(target);
  const [settled, setSettled] = useState(true);
  const [ref, inView] = useInView<HTMLSpanElement>(0.4);

  // Scramble when first seen, and again whenever the value changes (verdict picker).
  useEffect(() => {
    if (!inView || prefersReducedMotion()) return;
    const t0 = performance.now();
    const dur = 1100;
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / dur);
      const locked = Math.floor(p * target.length);
      setSettled(p >= 1);
      setText(
        target
          .split("")
          .map((ch, i) => (i < locked ? ch : String(Math.floor(Math.random() * 10))))
          .join(""),
      );
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [inView, target]);

  return (
    <span ref={ref} className={`relative inline-block tabular-nums ${className}`} aria-label={`${target}${suffix}`}>
      <span aria-hidden="true" className={`scramble-ghost ${settled ? "opacity-0" : "opacity-60"}`}>
        {text}
        {suffix}
      </span>
      <span aria-hidden="true" className="relative">
        {text}
        {suffix}
      </span>
    </span>
  );
}

/** Sets --p (0 to 1) as the hero scrolls away, for CSS-driven parallax. */
export function HeroParallax({ children, className = "" }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion()) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const h = el.offsetHeight || 1;
      const p = Math.min(1, Math.max(0, window.scrollY / h));
      el.style.setProperty("--p", p.toFixed(3));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);
  return (
    <div ref={ref} className={className} style={{ ["--p" as string]: 0 }}>
      {children}
    </div>
  );
}

export type Verdict = { key: "go" | "pivot" | "stop"; label: string; desc: string; score: number };

const VERDICT_STYLE = {
  go: { swatch: "bg-emerald-500", glow: "rgba(34,197,94,0.35)", text: "text-brand", ring: "ring-emerald-400" },
  pivot: { swatch: "bg-amber-400", glow: "rgba(251,191,36,0.35)", text: "text-amber-600", ring: "ring-amber-300" },
  stop: { swatch: "bg-rose-500", glow: "rgba(244,63,94,0.30)", text: "text-rose-600", ring: "ring-rose-400" },
} as const;

/** "Pick a band" style swatches: choose a verdict and the report screen changes colour. */
export function VerdictPicker({ verdicts, demandLabel }: { verdicts: Verdict[]; demandLabel: string }) {
  const { t } = useT();
  const [active, setActive] = useState<Verdict["key"]>("go");
  const v = verdicts.find((x) => x.key === active) ?? verdicts[0];
  const s = VERDICT_STYLE[v.key];
  return (
    <div className="grid items-center gap-10 lg:grid-cols-2">
      <div className="order-2 space-y-4 lg:order-1">
        <div role="radiogroup" aria-label={t("land.verdictGroup")} className="grid grid-cols-3 gap-3">
          {verdicts.map((x) => {
            const st = VERDICT_STYLE[x.key];
            const on = x.key === active;
            return (
              <button
                key={x.key}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setActive(x.key)}
                className={`group rounded-2xl border p-2 text-left transition ${
                  on ? `border-brand/50 bg-surface-2 ring-2 ${st.ring}` : "border-line bg-surface hover:border-line-strong"
                }`}
              >
                <span className={`block aspect-[4/3] rounded-xl ${st.swatch} transition group-hover:scale-[1.02]`} />
                <span className="mt-2 block text-sm font-bold text-ink">{x.label}</span>
              </button>
            );
          })}
        </div>
        <p className="min-h-12 text-muted" aria-live="polite">{v.desc}</p>
      </div>

      <div className="order-1 flex justify-center lg:order-2">
        <div className="relative">
          <div
            aria-hidden="true"
            className="absolute -inset-16 rounded-full blur-3xl transition-[background] duration-700"
            style={{ background: `radial-gradient(circle, ${s.glow} 0%, transparent 65%)` }}
          />
          <div className="relative w-64 rounded-[2.2rem] border border-line bg-surface p-6 text-center shadow-2xl sm:w-72">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted">{demandLabel}</p>
            <p className={`mt-2 text-7xl font-black tracking-tighter ${s.text}`}>
              <ScrambleNumber value={v.score} suffix="%" />
            </p>
            <p className={`mt-4 inline-block rounded-full px-4 py-1.5 text-lg font-black uppercase tracking-wide text-black ${s.swatch}`}>
              {v.label}
            </p>
            <div className="mt-6 h-2 overflow-hidden rounded-full bg-surface-2">
              <div className={`h-full rounded-full transition-all duration-700 ${s.swatch}`} style={{ width: `${v.score}%` }} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
