"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { TitleReveal, type FilmCaption } from "./TitleReveal";
import type { RootsCanvas } from "./RootsCanvas";

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const sstep = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

const CLIPS = [
  { src: "/media/aerial.mp4", poster: "/media/aerial.jpg" },
  { src: "/media/rows.mp4", poster: "/media/rows.jpg" },
  { src: "/media/flower.mp4", poster: "/media/flower.jpg" },
] as const;

/** Which headline shows for a given progress: [from, to). */
const RM_QUERY = "(prefers-reduced-motion: reduce)";
const subscribeRM = (cb: () => void) => {
  const mq = window.matchMedia(RM_QUERY);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};

const RANGES: [number, number][] = [
  [0.1, 0.3],
  [0.55, 0.69],
  [0.75, 2],
];

type Props = {
  eyebrow: string;
  heads: string[];
  caps: FilmCaption[];
  /** "Loading footage" label; "{loaded}" and "{total}" are replaced with MB. */
  loadingLabel: string;
  loadFailedLabel: string;
  /** Hero copy shown over the first frame; it fades out as the film starts. */
  children?: ReactNode;
};

/**
 * The landing hero: one continuous camera dive in a 760vh section.
 * A sticky stage holds three scrubbed video layers (aerial -> rows -> one
 * flower), then a WebGL root system as the camera drops below ground.
 * Progress comes from one ScrollTrigger (top top -> bottom bottom) and is
 * smoothed per frame: prog += (target - prog) * (1 - exp(-dt * 6)).
 *
 * The first-frame posters and the hero heading show at once; the clips stream
 * in as blobs (real MB progress), scrubbing starts as soon as each one is
 * ready. Save-Data keeps the posters only. Reduced motion: no grain, no
 * parallax, the flower stays paused.
 *
 * Unmount kills the ScrollTrigger and ticker callback, aborts the downloads,
 * revokes the blob URLs and disposes the WebGL renderer.
 */
export function ScrollFilm({ eyebrow, heads, caps, loadingLabel, loadFailedLabel, children }: Props) {
  const section = useRef<HTMLElement>(null);
  const videos = useRef<(HTMLVideoElement | null)[]>([]);
  const rootsEl = useRef<HTMLCanvasElement>(null);
  const grain = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
  const msg = useRef<HTMLSpanElement>(null);
  const [active, setActive] = useState(-1);
  const [loader, setLoader] = useState<"loading" | "done" | "failed">("loading");
  const reduced = useSyncExternalStore(subscribeRM, () => window.matchMedia(RM_QUERY).matches, () => false);

  useEffect(() => {
    const RM = reduced;
    const sec = section.current;
    const [vA, vR, vF] = videos.current;
    const rc = rootsEl.current;
    if (!sec || !vA || !vR || !vF || !rc) return;

    let cancelled = false;
    const cleanups: (() => void)[] = [];
    const abort = new AbortController();
    const urls: string[] = [];
    const heroCopy = [...sec.querySelectorAll<HTMLElement>("[data-film='hero-copy']")];

    /* ---------- film grain tile (generated once) ---------- */
    if (!RM && grain.current) {
      const c = document.createElement("canvas");
      c.width = c.height = 160;
      const g = c.getContext("2d");
      if (g) {
        const d = g.createImageData(160, 160);
        for (let i = 0; i < d.data.length; i += 4) {
          const v = Math.random() * 255;
          d.data[i] = d.data[i + 1] = d.data[i + 2] = v;
          d.data[i + 3] = 255;
        }
        g.putImageData(d, 0, 0);
        grain.current.style.backgroundImage = `url(${c.toDataURL()})`;
      }
    }

    /* ---------- load the clips as blobs, with real progress ---------- */
    const vids = [vA, vR, vF];
    const got = [0, 0, 0];
    const tot = [0, 0, 0];
    const mb = (n: number) => (n / 1048576).toFixed(1);
    const progress = () => {
      const g = got.reduce((a, b) => a + b, 0);
      const t = tot.reduce((a, b) => a + b, 0);
      if (msg.current) msg.current.textContent = loadingLabel.replace("{loaded}", mb(g)).replace("{total}", t ? mb(t) : "…");
      if (bar.current && t) bar.current.style.transform = `scaleX(${(g / t).toFixed(3)})`;
    };
    const blob = async (url: string, i: number) => {
      const r = await fetch(url, { signal: abort.signal });
      if (!r.ok) throw new Error(url);
      tot[i] = Number(r.headers.get("content-length")) || 0;
      if (!r.body || !tot[i]) return URL.createObjectURL(await r.blob());
      const rd = r.body.getReader();
      const parts: BlobPart[] = [];
      for (;;) {
        const { done, value } = await rd.read();
        if (done) break;
        parts.push(value);
        got[i] += value.length;
        progress();
      }
      return URL.createObjectURL(new Blob(parts, { type: "video/mp4" }));
    };
    // iOS only seeks a video that has played once.
    const unlock = (v: HTMLVideoElement) =>
      v
        .play()
        .then(() => v !== vF && v.pause())
        .catch(() => {});
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    progress();
    if (conn?.saveData) {
      void Promise.resolve().then(() => !cancelled && setLoader("done")); // posters only
    } else {
      const ready = CLIPS.map(({ src }, i) =>
        blob(src, i).then(
          (u) =>
            new Promise<HTMLVideoElement>((res) => {
              urls.push(u);
              if (cancelled) return;
              const v = vids[i];
              v.addEventListener("loadeddata", () => res(v), { once: true });
              v.src = u;
              v.load();
            }),
        ),
      );
      ready[0]
        .then((v) => {
          if (cancelled) return;
          void unlock(v);
          setLoader("done");
        })
        .catch(() => !cancelled && setLoader("failed"));
      ready[1].then((v) => !cancelled && unlock(v)).catch(() => {});
      ready[2]
        .then((v) => {
          if (!cancelled) v.currentTime = 0;
        })
        .catch(() => {});
    }
    cleanups.push(() => {
      abort.abort();
      vids.forEach((v) => {
        v.pause();
        v.removeAttribute("src");
        v.load();
      });
      urls.forEach((u) => URL.revokeObjectURL(u));
    });

    /* ---------- pointer parallax and visibility ---------- */
    const mouse = { x: 0, y: 0 };
    const ms = { x: 0, y: 0 };
    const onMove = (e: PointerEvent) => {
      mouse.x = e.clientX / window.innerWidth - 0.5;
      mouse.y = e.clientY / window.innerHeight - 0.5;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    cleanups.push(() => window.removeEventListener("pointermove", onMove));

    let onScreen = true;
    const io = new IntersectionObserver(([e]) => {
      onScreen = e.isIntersecting;
      if (!onScreen && !vF.paused) vF.pause();
    });
    io.observe(sec);
    cleanups.push(() => io.disconnect());

    /* ---------- roots: three.js loads once the page is idle ---------- */
    let roots: RootsCanvas | null = null;
    const size = () => [rc.clientWidth || window.innerWidth, rc.clientHeight || window.innerHeight] as const;
    const loadRoots = () =>
      void import("./RootsCanvas").then(({ RootsCanvas }) => {
        if (cancelled) return;
        try {
          roots = new RootsCanvas(rc, ...size());
        } catch {
          roots = null; // no WebGL: the flower simply fades to dark
        }
      });
    const hasIdle = typeof window.requestIdleCallback === "function";
    const idle = hasIdle ? window.requestIdleCallback(loadRoots, { timeout: 2500 }) : globalThis.setTimeout(loadRoots, 800);
    const onResize = () => roots?.resize(...size());
    window.addEventListener("resize", onResize);
    cleanups.push(() => {
      if (hasIdle) window.cancelIdleCallback(idle as number);
      else globalThis.clearTimeout(idle);
      window.removeEventListener("resize", onResize);
      roots?.dispose();
      roots = null;
    });

    /* ---------- the film: which clip shows, where it is, how it moves ---------- */
    const scrub = (v: HTMLVideoElement, t: number) => {
      if (!v.duration || v.readyState < 1) return;
      const want = clamp(t) * (v.duration - 0.05);
      if (!v.seeking && Math.abs(v.currentTime - want) > 1 / 40) v.currentTime = want;
    };
    let target = 0;
    let prog = 0;
    let shownHead = -1;
    let copyOp = -1;
    let last = performance.now();
    const start = performance.now();
    const frame = () => {
      const now = performance.now();
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (!onScreen) return;
      const t = (now - start) / 1000;
      prog += (target - prog) * (1 - Math.exp(-dt * 6));
      const p = prog;
      ms.x += (mouse.x - ms.x) * (1 - Math.exp(-dt * 3));
      ms.y += (mouse.y - ms.y) * (1 - Math.exp(-dt * 3));
      const px = RM ? 0 : ms.x * -14;
      const py = RM ? 0 : ms.y * -10;
      const H = window.innerHeight;

      // Zoom is lower than the prototype (aerial 1.04-1.12, rows 1.25-1.10) because the
      // 1600px aerial and 720p rows clips looked soft when enlarged; 1.02 still covers the parallax.
      // 1. aerial: scrubbed 0 -> 37%, slow push-in, then dives (zoom + fade) into the rows
      const aOut = sstep(0.29, 0.37, p);
      scrub(vA, p / 0.37);
      vA.style.opacity = String(1 - aOut);
      vA.style.transform = `translate(${px}px,${py}px) scale(${1.02 + 0.05 * sstep(0, 0.3, p) + 0.3 * aOut})`;
      vA.style.visibility = aOut > 0.999 ? "hidden" : "visible";

      // 2. rows flyover: scrubbed 29% -> 57%, pushes forward, then blurs out into the flower
      const rIn = sstep(0.29, 0.37, p);
      const rOut = sstep(0.5, 0.57, p);
      scrub(vR, (p - 0.29) / 0.28);
      vR.style.opacity = String(rIn * (1 - rOut));
      vR.style.transform = `translate(${px}px,${py}px) scale(${1.12 - 0.09 * rIn + 0.4 * rOut})`;
      vR.style.filter = rOut > 0.02 ? `blur(${(rOut * 10).toFixed(1)}px)` : "none";
      vR.style.visibility = rIn < 0.001 || rOut > 0.999 ? "hidden" : "visible";

      // 3. flower: arrives out of focus, settles sharp and sways; then the camera drops below ground
      const fIn = sstep(0.5, 0.6, p);
      const fDown = sstep(0.68, 0.77, p);
      vF.style.opacity = String(fIn);
      const fb = (1 - sstep(0.52, 0.6, p)) * 14;
      vF.style.filter = (fb > 0.3 ? `blur(${fb.toFixed(1)}px) ` : "") + (fDown > 0 ? `brightness(${(1 - 0.85 * fDown).toFixed(3)})` : "") || "none";
      vF.style.transform = `translate(${px * 1.3}px,${py * 1.3 - fDown * H * 0.55}px) scale(${1.28 - 0.2 * fIn + 0.06 * sstep(0.6, 0.69, p)})`;
      const mk = fDown > 0 ? `linear-gradient(#000 ${(78 - 50 * fDown).toFixed(1)}%, transparent ${(100 - 40 * fDown).toFixed(1)}%)` : "none";
      vF.style.maskImage = mk;
      vF.style.setProperty("-webkit-mask-image", mk);
      const fVis = fIn > 0.001 && fDown < 0.999;
      vF.style.visibility = fVis ? "visible" : "hidden";
      if (fVis && vF.paused && vF.readyState > 1 && !RM) vF.play().catch(() => {});
      if (!fVis && !vF.paused) vF.pause();

      // 4. roots: rise into view as the flower slides up, reveal and pulse
      const rootsOn = sstep(0.68, 0.76, p);
      rc.style.opacity = String(rootsOn);
      rc.style.transform = `translateY(${(1 - fDown) * 45}vh)`;
      if (rootsOn > 0.001) roots?.render(p, t, ms);

      // Hero copy leaves before the first headline arrives.
      const raw = 1 - sstep(0.02, 0.09, p);
      const op = raw < 0.001 ? 0 : raw;
      if (Math.abs(op - copyOp) > 0.001) {
        copyOp = op;
        heroCopy.forEach((el) => {
          el.style.opacity = String(op);
          el.style.transform = op < 1 ? `translateY(${(-18 * (1 - op)).toFixed(2)}%)` : "";
          el.style.visibility = op < 0.01 ? "hidden" : "";
        });
      }

      const next = RANGES.findIndex(([a, b]) => p >= a && p < b);
      if (next !== shownHead) {
        shownHead = next;
        setActive(next);
      }
    };

    void Promise.all([import("gsap"), import("gsap/ScrollTrigger")]).then(([{ gsap }, { ScrollTrigger }]) => {
      if (cancelled) return;
      gsap.registerPlugin(ScrollTrigger);
      const st = ScrollTrigger.create({
        trigger: sec,
        start: "top top",
        end: "bottom bottom",
        onUpdate: (s) => (target = s.progress),
        onRefresh: (s) => (target = s.progress),
      });
      target = prog = st.progress;
      gsap.ticker.add(frame);
      cleanups.push(() => {
        gsap.ticker.remove(frame);
        st.kill();
      });
    });

    return () => {
      cancelled = true;
      cleanups.forEach((fn) => fn());
      heroCopy.forEach((el) => el.removeAttribute("style"));
    };
  }, [loadingLabel, reduced]);

  return (
    <section ref={section} data-tone="dark" className="film relative h-[760vh] bg-[#050504] text-[#efebe1]">
      <div className="sticky top-0 h-svh overflow-hidden">
        <div className="film-stage" aria-hidden="true">
          {CLIPS.map((c, i) => (
            <video
              key={c.src}
              ref={(el) => {
                videos.current[i] = el;
              }}
              className={i === 0 ? "" : "film-later"}
              poster={c.poster}
              muted
              playsInline
              loop={i === 2}
              preload="none"
            />
          ))}
          <canvas ref={rootsEl} className="film-later" />
          <div className="film-shade" />
          {!reduced && <div ref={grain} className="film-grain" />}
        </div>

        {children}

        <TitleReveal eyebrow={eyebrow} heads={heads} caps={caps} active={active} reduced={reduced} />

        <div className={`film-load ${loader === "done" ? "done" : ""}`} aria-hidden="true">
          {loader === "failed" ? <span>{loadFailedLabel}</span> : <span ref={msg} />}
          <b>
            <span ref={bar} />
          </b>
        </div>
      </div>
    </section>
  );
}
