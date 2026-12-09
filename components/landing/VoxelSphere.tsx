"use client";

import { useEffect, useRef } from "react";

/**
 * A rotating sphere of small cubes (canvas 2D), split into three latitude bands
 * for Generate / Validate / Decide. GsapScenes writes the active step (0-2) to
 * `data-active`; that band turns green. Pauses off-screen; a single still frame
 * for reduced motion.
 */
const COUNT = 620;
const INK = [16, 32, 26];
const GREY = [176, 190, 182];
const GREEN = [22, 163, 74];

export function VoxelSphere({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    // Fibonacci sphere: evenly spread points.
    const pts = Array.from({ length: COUNT }, (_, i) => {
      const y = 1 - (i / (COUNT - 1)) * 2;
      const rad = Math.sqrt(1 - y * y);
      const th = i * Math.PI * (3 - Math.sqrt(5));
      return { x: Math.cos(th) * rad, y, z: Math.sin(th) * rad, band: y > 0.33 ? 0 : y > -0.33 ? 1 : 2 };
    });

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const resize = () => {
      canvas.width = Math.round(canvas.clientWidth * dpr);
      canvas.height = Math.round(canvas.clientHeight * dpr);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const mix = (a: number[], b: number[], t: number) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
    const glow = [0, 0, 0]; // eased "green-ness" per band
    let raf = 0;
    let visible = false;
    let angle = 0;
    const tilt = -0.35;

    const draw = () => {
      const w = canvas.width, h = canvas.height;
      const R = Math.min(w, h) * 0.4;
      const cx = w / 2, cy = h / 2;
      const active = Number(canvas.dataset.active ?? -1);
      for (let b = 0; b < 3; b++) glow[b] += ((b === active || active === 3 ? 1 : 0) - glow[b]) * 0.08;
      angle += reduced ? 0 : 0.0045;
      const ca = Math.cos(angle), sa = Math.sin(angle), ct = Math.cos(tilt), st = Math.sin(tilt);
      ctx.clearRect(0, 0, w, h);

      const proj = pts.map((p) => {
        const x = p.x * ca - p.z * sa;
        const z1 = p.x * sa + p.z * ca;
        const y = p.y * ct - z1 * st;
        const z = p.y * st + z1 * ct;
        return { x: cx + x * R, y: cy + y * R, z, band: p.band };
      });
      proj.sort((a, b) => a.z - b.z);
      for (const p of proj) {
        const depth = (p.z + 1) / 2; // 0 back .. 1 front
        const size = (2.2 + depth * 4.2) * dpr;
        const base = mix(GREY, INK, depth * 0.55);
        const c = mix(base, GREEN, glow[p.band] * (0.45 + depth * 0.55));
        ctx.fillStyle = `rgba(${c[0]},${c[1]},${c[2]},${0.35 + depth * 0.65})`;
        ctx.fillRect(p.x - size / 2, p.y - size / 2, size, size);
      }
    };
    const loop = () => {
      draw();
      raf = visible && !reduced ? requestAnimationFrame(loop) : 0;
    };
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !raf) raf = requestAnimationFrame(loop);
    });
    io.observe(canvas);
    draw();

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
    };
  }, []);

  return <canvas ref={ref} data-gsap="sphere" data-active="-1" aria-hidden="true" className={className} />;
}
