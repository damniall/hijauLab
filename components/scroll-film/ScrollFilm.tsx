"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { TitleReveal, type FilmCaption } from "./TitleReveal";
import type { RootsCanvas } from "./RootsCanvas";
import { FILM, sstep } from "./films";

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const CLIPS = FILM.layers;

const RM_QUERY = "(prefers-reduced-motion: reduce)";
const subscribeRM = (cb: () => void) => {
  const mq = window.matchMedia(RM_QUERY);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};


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
 * A sticky stage holds the video layers of FILM (films.ts: scrubbed or looping
 * clips that fade, zoom and blur into each other), then a WebGL root system as
 * the camera drops below ground.
 * Progress comes from one ScrollTrigger (top top -> bottom bottom) and is
 * smoothed per frame: prog += (target - prog) * (1 - exp(-dt * 6)).
 *
 * The first-frame posters and the hero heading show at once; the clips stream
 * in as blobs (real MB progress), scrubbing starts as soon as each one is
 * ready. Save-Data keeps the posters only. Reduced motion: no grain, no
 * parallax, looping clips stay paused.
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
    const vids = CLIPS.map((_, i) => videos.current[i]);
    const rc = rootsEl.current;
    if (!sec || !rc || vids.some((v) => !v)) return;
    const vs = vids as HTMLVideoElement[];
    const loops = CLIPS.map((c) => c.time === "loop");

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
    const got = CLIPS.map(() => 0);
    const tot = CLIPS.map(() => 0);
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
        .then(() => !loops[vs.indexOf(v)] && v.pause())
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
              const v = vs[i];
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
      ready.slice(1).forEach((rdy, k) =>
        rdy
          .then((v) => {
            if (cancelled) return;
            if (loops[k + 1]) v.currentTime = 0;
            else void unlock(v);
          })
          .catch(() => {}),
      );
    }
    cleanups.push(() => {
      abort.abort();
      vs.forEach((v) => {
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
      if (!onScreen) vs.forEach((v) => !v.paused && v.pause());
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
      // Seek once the wanted time is more than ~half a frame away (clips are 30-60 fps).
      if (!v.seeking && Math.abs(v.currentTime - want) > 1 / 100) v.currentTime = want;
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

      // Each clip: fade in/out, scrub (or loop), zoom, blur while arriving or leaving,
      // and for the last one the drop below ground (slide up 55vh, darken, mask).
      CLIPS.forEach((c, k) => {
        const v = vs[k];
        const i = c.in ? sstep(c.in[0], c.in[1], p) : 1;
        const o = c.out ? sstep(c.out[0], c.out[1], p) : 0;
        const down = c.drop ? sstep(c.drop[0], c.drop[1], p) : 0;
        if (c.time !== "loop") scrub(v, (p - c.time[0]) / (c.time[1] - c.time[0]));
        v.style.opacity = String(i * (1 - o));
        const k2 = c.parallax ?? 1;
        v.style.transform = `translate(${px * k2}px,${py * k2 - down * H * 0.55}px) scale(${c.scale(p, i, o)})`;
        const blur = Math.max(c.blurIn ? (1 - sstep(c.blurIn[0], c.blurIn[1], p)) * c.blurIn[2] : 0, c.blurOut ? o * c.blurOut : 0);
        const f = (blur > 0.3 ? `blur(${blur.toFixed(1)}px) ` : "") + (down > 0 ? `brightness(${(1 - 0.85 * down).toFixed(3)})` : "");
        v.style.filter = f || "none";
        if (c.drop) {
          const mk = down > 0 ? `linear-gradient(#000 ${(78 - 50 * down).toFixed(1)}%, transparent ${(100 - 40 * down).toFixed(1)}%)` : ""; // "" keeps the CSS mask (portrait)
          v.style.maskImage = mk;
          v.style.setProperty("-webkit-mask-image", mk);
        }
        const vis = i * (1 - o) > 0.001 && down < 0.999;
        v.style.visibility = vis ? "visible" : "hidden";
        if (c.time === "loop") {
          if (vis && v.paused && v.readyState > 1 && !RM) v.play().catch(() => {});
          if (!vis && !v.paused) v.pause();
        }
      });

      // Roots: rise into view as the last clip slides up, grow and pulse.
      const R = FILM.roots;
      const rootsOn = sstep(R.on[0], R.on[1], p);
      rc.style.opacity = String(rootsOn);
      rc.style.transform = `translateY(${(1 - sstep(R.rise[0], R.rise[1], p)) * 45}vh)`;
      if (rootsOn > 0.001) roots?.render(p, R.reveal, R.cam, t, ms);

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

      const next = FILM.ranges.findIndex(([a, b]) => p >= a && p < b);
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
              loop={c.time === "loop"}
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
