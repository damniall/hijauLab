"use client";

import { useEffect, useRef } from "react";

/**
 * Full-bleed WebGL scene used twice on the landing page:
 * - mode "vortex": waste debris swirling into a dark core (hero, monochrome).
 * - mode "bloom": a bright core that blooms from grey into HijauLab green (verdict).
 *
 * Scroll progress (0..1) is written by GsapScenes to `data-progress` on the canvas.
 * Performance: renders at a fraction of CSS resolution, ignores devicePixelRatio,
 * pauses when off-screen, and draws a single still frame for reduced motion.
 * If WebGL is unavailable the canvas stays hidden and the CSS gradient behind it shows.
 */
const VERT = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }`;

const FRAG = `
precision mediump float;
uniform vec2 uRes;
uniform float uTime;
uniform float uProg;
uniform float uMode;
uniform vec2 uMouse;
uniform vec2 uCenter;

float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p){
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.07; a *= 0.5; }
  return v;
}

void main(){
  vec2 uv = (gl_FragCoord.xy - uCenter * uRes) / min(uRes.x, uRes.y);
  uv += (uMouse - 0.5) * vec2(-0.06, 0.06);
  bool bloom = uMode > 0.5;
  // Vortex: scrolling pulls you in (zoom). Bloom: the core grows.
  uv *= bloom ? 1.0 : mix(1.0, 0.32, uProg);

  float r = length(uv) + 1e-4;
  float a = atan(uv.y, uv.x);
  float t = uTime * 0.12;

  // Swirl: debris rotates faster near the core.
  float sw = a + 1.35 / (r + 0.06) - t * 3.0;
  float lr = log(r) * 2.6 - t * 5.0;
  float n = fbm(vec2(sw * 1.3, lr));
  float arms = pow(n, 2.4) * 2.2;

  float coreR = bloom ? mix(0.10, 0.75, uProg) : 0.19;
  float hole = smoothstep(coreR - 0.02, coreR + 0.07, r);
  float ring = exp(-pow((r - coreR - 0.035) / 0.012, 2.0));
  float fall = exp(-r * 2.3);

  // Specks of waste caught in the flow.
  vec2 g = vec2(sw * 7.0, lr * 4.0);
  float s = hash(floor(g));
  float speck = step(0.982, s) * smoothstep(0.45, 0.0, length(fract(g) - 0.5));

  float light = (arms * fall * 1.7 + speck * fall * 2.4) * hole + ring * 0.85;

  vec3 ink = vec3(0.039, 0.071, 0.059);
  vec3 col;
  if (!bloom) {
    col = ink + light * vec3(0.86, 0.94, 0.90);
  } else {
    // White core blooms; grey turns into the HijauLab green ramp as progress rises.
    float core = 1.0 - smoothstep(0.0, coreR, r);
    // The core starts white-hot and turns deep green as it grows: the final screen is green.
    vec3 coreCol = mix(vec3(1.0), vec3(0.08, 0.50, 0.24), smoothstep(0.35, 0.95, uProg));
    vec3 green = mix(vec3(0.086, 0.502, 0.239), vec3(0.643, 0.902, 0.208), clamp(n * 1.3, 0.0, 1.0));
    vec3 tint = mix(vec3(0.9), green, smoothstep(0.15, 0.85, uProg));
    col = ink * (1.0 - core) + tint * light * 1.25 + coreCol * core * (0.7 + 0.3 * uProg);
    col = mix(col, mix(col, green * 1.15, 0.55), smoothstep(0.65, 1.0, uProg) * (1.0 - core));
  }
  // Soft vignette
  col *= 1.0 - smoothstep(0.7, 1.4, r) * 0.6;
  gl_FragColor = vec4(col, 1.0);
}
`;

export function ShaderCanvas({ mode, className = "" }: { mode: "vortex" | "bloom"; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const gl = canvas.getContext("webgl", { antialias: false, alpha: false, powerPreference: "low-power", preserveDrawingBuffer: false });
    if (!gl) return;

    const compile = (type: number, src: string) => {
      const sh = gl.createShader(type)!;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      return gl.getShaderParameter(sh, gl.COMPILE_STATUS) ? sh : null;
    };
    const vs = compile(gl.VERTEX_SHADER, VERT);
    const fs = compile(gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) return;
    const prog = gl.createProgram()!;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const u = {
      res: gl.getUniformLocation(prog, "uRes"),
      time: gl.getUniformLocation(prog, "uTime"),
      prog: gl.getUniformLocation(prog, "uProg"),
      mode: gl.getUniformLocation(prog, "uMode"),
      mouse: gl.getUniformLocation(prog, "uMouse"),
      center: gl.getUniformLocation(prog, "uCenter"),
    };
    gl.uniform1f(u.mode, mode === "bloom" ? 1 : 0);
    canvas.style.opacity = "1";

    // Software rendering (no GPU: SwiftShader, llvmpipe, Microsoft Basic Render) can't animate a
    // full-screen shader smoothly, so those devices get still frames that update only on scroll.
    const dbg = gl.getExtension("WEBGL_debug_renderer_info");
    const renderer = String(dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    let still = /swiftshader|llvmpipe|software|basic render/i.test(renderer);

    // Render below CSS resolution: the scene is soft and glowy, so this is invisible but ~3-5x cheaper.
    let scale = still ? 0.3 : window.innerWidth < 768 ? 0.42 : 0.6;
    const resize = () => {
      const w = Math.max(1, Math.round(canvas.clientWidth * scale));
      const h = Math.max(1, Math.round(canvas.clientHeight * scale));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
      }
      gl.uniform2f(u.res, w, h);
      // Desktop: the scene sits to the right of the copy; phones: above it.
      const wide = canvas.clientWidth >= 1024;
      if (mode === "vortex") gl.uniform2f(u.center, wide ? 0.68 : 0.5, wide ? 0.5 : 0.68);
      else gl.uniform2f(u.center, wide ? 0.62 : 0.5, wide ? 0.55 : 0.62);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const mouse = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 };
    const onMove = (e: PointerEvent) => {
      mouse.tx = e.clientX / window.innerWidth;
      mouse.ty = 1 - e.clientY / window.innerHeight;
    };
    window.addEventListener("pointermove", onMove, { passive: true });

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = performance.now();
    let raf = 0;
    let visible = false;
    let lastProgress = -1;
    let lastStill = 0;
    const draw = (now: number) => {
      mouse.x += (mouse.tx - mouse.x) * 0.06;
      mouse.y += (mouse.ty - mouse.y) * 0.06;
      gl.uniform1f(u.time, reduced || still ? 8 : (now - start) / 1000);
      gl.uniform1f(u.prog, reduced ? (mode === "bloom" ? 1 : 0) : Number(canvas.dataset.progress ?? 0));
      gl.uniform2f(u.mouse, mouse.x, mouse.y);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    // Adaptive quality: if frames are slow, lower the resolution; if still slow, switch to still frames.
    const frames: number[] = [];
    let prevFrame = 0;
    const adapt = (now: number) => {
      if (prevFrame) frames.push(now - prevFrame);
      prevFrame = now;
      if (frames.length < 24) return;
      const avg = frames.reduce((a, b) => a + b, 0) / frames.length;
      frames.length = 0;
      if (avg <= 28) return;
      if (scale > 0.32) {
        scale = Math.max(0.3, scale * 0.7);
        resize();
      } else {
        still = true;
      }
    };

    const loop = (now: number) => {
      if (still) {
        // Redraw only when the scroll progress changes, at most ~8 times a second.
        const p = Number(canvas.dataset.progress ?? 0);
        if (p !== lastProgress && now - lastStill > 120) {
          lastProgress = p;
          lastStill = now;
          draw(now);
        }
      } else {
        draw(now);
        adapt(now);
      }
      raf = visible && !reduced ? requestAnimationFrame(loop) : 0;
    };
    draw(start);
    // Only render while on screen.
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !raf) raf = requestAnimationFrame(loop);
    });
    io.observe(canvas);

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      window.removeEventListener("pointermove", onMove);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    };
  }, [mode]);

  return <canvas ref={ref} data-gsap={`shader-${mode}`} aria-hidden="true" className={`opacity-0 transition-opacity duration-700 ${className}`} />;
}
