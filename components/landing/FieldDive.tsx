"use client";

import { useEffect, useRef } from "react";

/**
 * Hero background: one continuous camera dive, scrubbed by scroll.
 * An aerial view of golden-hour fields drops down to a single swaying plant
 * (soft bokeh around it), then the ground fades away to show glowing roots.
 * Story: waste at scale -> one idea -> real roots (people who vote).
 *
 * Scroll progress (0..1) is written by GsapScenes to `data-progress` on the canvas.
 * Performance rules (see CLAUDE.md, landing page):
 * - three.js loads dynamically once the browser is idle; never in the first bundle.
 * - Starts sharp (device pixel ratio up to 1.5, full grass) like the reference scene.
 *   Depth of field is desktop only and the first thing dropped if frames get slow,
 *   then resolution steps down to 35%, then it switches to still frames. Phones get
 *   fewer grass blades.
 * - Pauses off-screen. Software renderers and reduced motion get still frames.
 * - If WebGL is unavailable the canvas stays hidden and the CSS gradient shows.
 */
export function FieldDive({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let disposed = false;
    let cleanup: (() => void) | undefined;

    const start = async () => {
      const [THREE, { EffectComposer }, { RenderPass }, { BokehPass }, { OutputPass }] = await Promise.all([
        import("three"),
        import("three/addons/postprocessing/EffectComposer.js"),
        import("three/addons/postprocessing/RenderPass.js"),
        import("three/addons/postprocessing/BokehPass.js"),
        import("three/addons/postprocessing/OutputPass.js"),
      ]);
      if (disposed) return;

      let renderer: InstanceType<typeof THREE.WebGLRenderer>;
      try {
        renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
      } catch {
        return; // no WebGL: the CSS gradient behind stays
      }
      const gl = renderer.getContext();
      const dbg = gl.getExtension("WEBGL_debug_renderer_info");
      const gpu = String(dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      let still = reduced || /swiftshader|llvmpipe|software|basic render/i.test(gpu);
      const narrow = window.innerWidth < 768;
      const light = still || narrow;

      // Start sharp (like the reference) and step down only if frames are slow.
      let scale = still ? 0.35 : Math.min(window.devicePixelRatio || 1, narrow ? 1.25 : 1.5);
      renderer.setPixelRatio(scale);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;

      const scene = new THREE.Scene();
      const HAZE = new THREE.Color("#6d6436");
      const BLACK = new THREE.Color("#030403");
      const bg = HAZE.clone();
      scene.background = bg;
      const fog = new THREE.FogExp2(HAZE.clone(), 0.012);
      scene.fog = fog;
      const camera = new THREE.PerspectiveCamera(38, 1, 0.05, 400);

      const hemi = new THREE.HemisphereLight("#f1dca6", "#4a4628", 1.5);
      const sun = new THREE.DirectionalLight("#ffb25a", 3.4);
      sun.position.set(-6, 5, -10);
      const fill = new THREE.DirectionalLight("#c8d3da", 1.3);
      fill.position.set(4, 3, 8);
      scene.add(hemi, sun, fill);

      // ---------- helpers ----------
      let seed = 7;
      const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      const hash = (x: number, z: number) => {
        const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
        return s - Math.floor(s);
      };
      const C = (h: string) => new THREE.Color(h);
      const GOLD = C("#b8932c"), OLIVE = C("#56602c"), DARK = C("#2f341f"), ROAD = C("#6f6146");
      const fieldColor = (x: number, z: number, out: InstanceType<typeof THREE.Color>) => {
        const cx = Math.floor((x + 6 * Math.sin(z * 0.025)) / 10), cz = Math.floor(z / 15);
        const h = hash(cx, cz);
        out.copy(h < 0.38 ? GOLD : h < 0.72 ? OLIVE : DARK);
        out.multiplyScalar(0.82 + 0.18 * Math.sin(x * 5.5));
        if (Math.abs((((x + 23) % 46) + 46) % 46 - 23) < 0.7 && Math.hypot(x, z) > 10) out.copy(ROAD);
        return out;
      };

      // ---------- ground ----------
      const gGeo = new THREE.PlaneGeometry(320, 320, light ? 140 : 220, light ? 140 : 220);
      gGeo.rotateX(-Math.PI / 2);
      {
        const p = gGeo.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
        for (let i = 0; i < p.count; i++) {
          fieldColor(p.getX(i), p.getZ(i), c).multiplyScalar(0.62).toArray(col, i * 3);
        }
        gGeo.setAttribute("color", new THREE.BufferAttribute(col, 3));
      }
      const gMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, transparent: true });
      const ground = new THREE.Mesh(gGeo, gMat);
      scene.add(ground);

      // ---------- grass: instanced blades, wind in the vertex shader ----------
      const blade = new THREE.BufferGeometry();
      {
        const v: number[] = [], SEG = 5;
        for (let i = 0; i <= SEG; i++) {
          const t = i / SEG, w = 0.045 * (1 - t * 0.92);
          v.push(-w, t, 0, w, t, 0);
        }
        const idx: number[] = [];
        for (let i = 0; i < SEG; i++) {
          const a = i * 2;
          idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        }
        blade.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
        blade.setIndex(idx);
      }
      const grassMat = new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        transparent: true,
        fog: true,
        uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 }, uWind: { value: 1 }, uFade: { value: 1 } }]),
        vertexShader: `attribute vec4 aOff; attribute vec3 aCol; uniform float uTime,uWind; varying vec3 vCol; varying float vH;
        #include <fog_pars_vertex>
        void main(){ vec3 p=position; float h=p.y; p.y*=aOff.z; p.x*=0.8+0.4*aOff.z;
          float c=cos(aOff.w),s=sin(aOff.w); p=vec3(p.x*c,p.y,p.x*s);
          vec3 wp=vec3(aOff.x,0.,aOff.y)+p;
          float g=sin(uTime*1.5+wp.x*.32+wp.z*.21)*.6+sin(uTime*2.6+wp.x*.9-wp.z*.4)*.25;
          float bend=h*h*uWind*(.18+.22*g)*aOff.z; wp.x+=bend; wp.z+=bend*.45; wp.y-=abs(bend)*h*.35;
          vCol=aCol*(.22+.62*h); vH=h; vec4 mvPosition=viewMatrix*vec4(wp,1.); gl_Position=projectionMatrix*mvPosition;
          #include <fog_vertex>
        }`,
        fragmentShader: `uniform float uFade; varying vec3 vCol; varying float vH;
        #include <fog_pars_fragment>
        void main(){ vec3 col=vCol+vec3(1.,.7,.3)*pow(vH,4.)*.22; gl_FragColor=vec4(col,uFade);
          #include <fog_fragment>
        }`,
      });
      const grassMeshes: InstanceType<typeof THREE.Mesh>[] = [];
      const grassField = (count: number, rMin: number, rMax: number, hMin: number, hMax: number) => {
        const g = new THREE.InstancedBufferGeometry();
        g.index = blade.index;
        g.setAttribute("position", blade.attributes.position);
        const off = new Float32Array(count * 4), col = new Float32Array(count * 3), c = new THREE.Color();
        for (let i = 0; i < count; i++) {
          const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd() * (rMax * rMax - rMin * rMin) + rMin * rMin);
          const x = Math.cos(a) * r, z = Math.sin(a) * r;
          fieldColor(x, z, c).offsetHSL((rnd() - 0.5) * 0.04, 0, (rnd() - 0.5) * 0.08);
          const tall = rnd() < 0.06 ? 1.5 : 1;
          off.set([x, z, (hMin + rnd() * (hMax - hMin)) * tall, rnd() * Math.PI], i * 4);
          c.toArray(col, i * 3);
        }
        g.setAttribute("aOff", new THREE.InstancedBufferAttribute(off, 4));
        g.setAttribute("aCol", new THREE.InstancedBufferAttribute(col, 3));
        g.instanceCount = count;
        const m = new THREE.Mesh(g, grassMat);
        m.frustumCulled = false;
        scene.add(m);
        grassMeshes.push(m);
      };
      grassField(light ? 26000 : 70000, 6, 90, 0.5, 1.1);
      grassField(light ? 4000 : 8000, 0.25, 5, 0.55, 1.35);
      grassField(light ? 9000 : 22000, 4, 12, 0.5, 1.25);
      grassField(light ? 9000 : 22000, 10, 26, 0.5, 1.15);

      // ---------- hero plant: serrated leaves and a spiky green flower head ----------
      const MIDRIB = C("#c9d1b4"), LEAF = C("#46593a");
      const leafGeo = (len: number, wid: number) => {
        const N = 26;
        const w = (i: number) => {
          const t = i / N;
          let v = Math.sin(Math.PI * Math.pow(t, 0.72)) * wid;
          if (i % 2 && t > 0.08 && t < 0.95) v *= 1.32;
          return v;
        };
        const pts: InstanceType<typeof THREE.Vector2>[] = [];
        for (let i = 0; i <= N; i++) pts.push(new THREE.Vector2(w(i), (i / N) * len));
        for (let i = N; i >= 0; i--) pts.push(new THREE.Vector2(-w(i) * 0.98, (i / N) * len));
        const g = new THREE.ShapeGeometry(new THREE.Shape(pts), 1);
        const p = g.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i), y = p.getY(i), t = y / len;
          p.setZ(i, -t * t * len * 0.42 + Math.abs(x) * 0.55);
          c.copy(LEAF).lerp(MIDRIB, Math.max(0, 1 - Math.abs(x) / (wid * 0.55)) * 0.85).multiplyScalar(0.85 + t * 0.3);
          c.toArray(col, i * 3);
        }
        g.setAttribute("color", new THREE.BufferAttribute(col, 3));
        g.computeVertexNormals();
        return g;
      };
      const leafMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, side: THREE.DoubleSide });
      const budMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, side: THREE.DoubleSide, emissive: "#3b1904", emissiveIntensity: 0.6 });
      const stemMat = new THREE.MeshStandardMaterial({ color: "#4b5838", roughness: 0.6 });
      type Sway = { o: InstanceType<typeof THREE.Object3D>; base: number; ph: number; amp: number; z?: boolean };
      const sway: Sway[] = [];
      const cone = new THREE.ConeGeometry(0.007, 0.24, 4, 3);
      cone.translate(0, 0.12, 0);
      {
        const p = cone.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
        for (let i = 0; i < p.count; i++) {
          c.copy(C("#f0c35a")).lerp(C("#d9541f"), Math.min(1, (p.getY(i) / 0.24) * 1.2));
          c.toArray(col, i * 3);
        }
        cone.setAttribute("color", new THREE.BufferAttribute(col, 3));
      }
      const makePlant = (s: number, x: number, z: number, phase: number) => {
        const root = new THREE.Group();
        root.position.set(x, 0, z);
        root.scale.setScalar(s);
        scene.add(root);
        const H = 3;
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.045, H, 8), stemMat);
        stem.position.y = H / 2;
        root.add(stem);
        const n = 38;
        for (let i = 0; i < n; i++) {
          const t = i / n, pivot = new THREE.Group();
          pivot.position.y = 0.12 + t * (H - 0.45);
          pivot.rotation.y = i * 2.39996;
          const leaf = new THREE.Mesh(leafGeo(THREE.MathUtils.lerp(1.15, 0.42, t) * (0.85 + rnd() * 0.3), THREE.MathUtils.lerp(0.1, 0.06, t)), leafMat);
          leaf.rotation.x = -THREE.MathUtils.lerp(1.05, 0.32, t);
          pivot.add(leaf);
          root.add(pivot);
          sway.push({ o: leaf, base: leaf.rotation.x, ph: phase + i * 0.7, amp: 0.03 + t * 0.05 });
        }
        const head = new THREE.Group();
        head.position.y = H;
        root.add(head);
        for (let i = 0; i < 34; i++) {
          const b = new THREE.Mesh(leafGeo(0.24 + rnd() * 0.06, 0.07), leafMat), p = new THREE.Group();
          p.rotation.y = i * 2.39996;
          b.rotation.x = -(0.25 + (i / 34) * 0.85);
          b.position.y = -0.05 + (i / 34) * 0.05;
          p.add(b);
          head.add(p);
        }
        const spikes = new THREE.InstancedMesh(cone, budMat, 170);
        const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
        for (let i = 0; i < 170; i++) {
          const a = rnd() * Math.PI * 2, tilt = Math.pow(rnd(), 0.8) * 0.62;
          e.set(Math.cos(a) * tilt, 0, Math.sin(a) * tilt);
          q.setFromEuler(e);
          m.compose(new THREE.Vector3(Math.cos(a) * 0.05 * tilt, 0.1, Math.sin(a) * 0.05 * tilt), q, new THREE.Vector3(1, 0.7 + rnd() * 0.6, 1));
          spikes.setMatrixAt(i, m);
        }
        head.add(spikes);
        sway.push({ o: root, base: 0, ph: phase, amp: 0.018, z: true });
      };
      makePlant(1, 0, 0, 0);
      makePlant(0.55, 1.05, 0.85, 2);
      makePlant(0.8, -2.3, -3.2, 4);
      makePlant(0.9, 3, -5, 1);
      makePlant(0.7, -4.5, -7, 3);

      // ---------- bokeh dust: soft green discs that drift ----------
      const BN = light ? 260 : 520;
      const bp = new Float32Array(BN * 3), bs = new Float32Array(BN), bc = new Float32Array(BN * 3);
      for (let i = 0; i < BN; i++) {
        const a = rnd() * Math.PI * 2, r = 5 + rnd() * 24;
        bp.set([Math.cos(a) * r, 0.4 + rnd() * 4.2, Math.sin(a) * r - 4], i * 3);
        bs[i] = 0.3 + rnd() * 1.1;
        (rnd() < 0.5 ? C("#e2b94a") : rnd() < 0.5 ? C("#9aa04a") : C("#f1e3b0")).toArray(bc, i * 3);
      }
      const bGeo = new THREE.BufferGeometry();
      bGeo.setAttribute("position", new THREE.BufferAttribute(bp, 3));
      bGeo.setAttribute("aSize", new THREE.BufferAttribute(bs, 1));
      bGeo.setAttribute("color", new THREE.BufferAttribute(bc, 3));
      const bMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uTime: { value: 0 }, uFade: { value: 0 }, uPx: { value: 600 } },
        vertexShader: `attribute float aSize; attribute vec3 color; uniform float uTime,uPx; varying vec3 vC;
        void main(){ vec3 p=position; p.y+=sin(uTime*.35+aSize*13.)*.15; p.x+=cos(uTime*.25+aSize*7.)*.15;
          vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; gl_PointSize=aSize*uPx*.12/-mv.z; vC=color; }`,
        fragmentShader: `uniform float uFade; varying vec3 vC;
        void main(){ float d=length(gl_PointCoord-.5); float a=smoothstep(.5,.42,d)*(.55+.45*smoothstep(.25,.48,d)); gl_FragColor=vec4(vC*a*.3*uFade,1.); }`,
      });
      scene.add(new THREE.Points(bGeo, bMat));

      // ---------- roots: branching lines revealed by scroll, a pulse travels up ----------
      const rPos: number[] = [], rDist: number[] = [];
      const grow = (start: InstanceType<typeof THREE.Vector3>, dir: InstanceType<typeof THREE.Vector3>, len: number, depth: number, dist: number) => {
        const p = start.clone(), d = dir.clone(), step = 0.07, n = Math.floor(len / step);
        for (let i = 0; i < n; i++) {
          d.x += (rnd() - 0.5) * 0.35;
          d.z += (rnd() - 0.5) * 0.35;
          d.y += (rnd() - 0.5) * 0.2 - 0.05;
          d.normalize();
          const q = p.clone().addScaledVector(d, step);
          rPos.push(p.x, p.y, p.z, q.x, q.y, q.z);
          rDist.push(dist, dist + step);
          p.copy(q);
          dist += step;
          if (depth < 4 && rnd() < 0.07 - depth * 0.01) {
            const nd = d.clone().add(new THREE.Vector3((rnd() - 0.5) * 1.6, -0.2, (rnd() - 0.5) * 1.6)).normalize();
            grow(p, nd, len * (0.35 + rnd() * 0.35), depth + 1, dist);
          }
        }
      };
      for (let i = 0; i < 30; i++) {
        const a = (i / 30) * Math.PI * 2 + rnd() * 0.3, out = i % 3 === 0 ? 1.1 : 0.35;
        grow(new THREE.Vector3(0, -0.02, 0), new THREE.Vector3(Math.cos(a) * out, -1, Math.sin(a) * out).normalize(), 3.5 + rnd() * 3.5, 0, 0);
      }
      const maxD = Math.max(...rDist);
      const rGeo = new THREE.BufferGeometry();
      rGeo.setAttribute("position", new THREE.Float32BufferAttribute(rPos, 3));
      rGeo.setAttribute("aDist", new THREE.Float32BufferAttribute(rDist.map((v) => v / maxD), 1));
      const rMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uTime: { value: 0 }, uReveal: { value: 0 } },
        vertexShader: `attribute float aDist; varying float vD; void main(){ vD=aDist; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
        fragmentShader: `uniform float uTime,uReveal; varying float vD;
        void main(){ float show=smoothstep(uReveal,uReveal-.06,vD);
          float pulse=exp(-pow((fract(vD*3.+uTime*.32)-.5)*7.,2.));
          vec3 col=mix(vec3(.30,.38,.48),vec3(.55,1.,.92),pulse*.85+(1.-vD)*.25);
          gl_FragColor=vec4(col*show*(.28+.75*pulse)*(1.-vD*.6),1.); }`,
      });
      const roots = new THREE.LineSegments(rGeo, rMat);
      roots.frustumCulled = false;
      scene.add(roots);

      // ---------- post: depth of field (desktop only) ----------
      const composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      const bokeh = new BokehPass(scene, camera, { focus: 30, aperture: 0.0008, maxblur: 0.012 });
      bokeh.enabled = !light;
      composer.addPass(bokeh);
      composer.addPass(new OutputPass());
      composer.setPixelRatio(scale);

      // ---------- camera path: [progress, position, target, aperture] ----------
      const K = (
        [
          [0.0, [0, 44, 27], [0, 0, -7], 0.00035],
          [0.18, [5, 21, 19], [0, 0, -2], 0.0006],
          [0.34, [3.4, 4.4, 9], [0, 2.2, 0], 0.003],
          [0.48, [0.72, 3.1, 1.95], [0, 2.96, 0], 0.018],
          [0.6, [1.7, 2.1, 2.9], [0, 1.65, 0], 0.011],
          [0.74, [0, 1.5, 7.6], [0, 0.25, 0], 0.004],
          [1.0, [0, -2.1, 6.1], [0, -2.5, 0], 0.0025],
        ] as [number, [number, number, number], [number, number, number], number][]
      ).map(([p, pos, tgt, ap]) => ({ p, pos: new THREE.Vector3(...pos), tgt: new THREE.Vector3(...tgt), ap }));
      const ease = (t: number) => t * t * (3 - 2 * t);
      const sstep = (a: number, b: number, x: number) => ease(Math.min(1, Math.max(0, (x - a) / (b - a))));
      const camPos = new THREE.Vector3(), camTgt = new THREE.Vector3(), nudge = new THREE.Vector3();
      let aperture = 0.0004;
      const sample = (p: number) => {
        let i = 0;
        while (i < K.length - 2 && p > K[i + 1].p) i++;
        const a = K[i], b = K[i + 1], t = ease(Math.min(1, Math.max(0, (p - a.p) / (b.p - a.p))));
        camPos.lerpVectors(a.pos, b.pos, t);
        camTgt.lerpVectors(a.tgt, b.tgt, t);
        aperture = THREE.MathUtils.lerp(a.ap, b.ap, t);
      };

      // ---------- size ----------
      const resize = () => {
        const w = Math.max(1, canvas.clientWidth), h = Math.max(1, canvas.clientHeight);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
        composer.setSize(w, h);
        bMat.uniforms.uPx.value = h * scale;
      };
      resize();
      const ro = new ResizeObserver(() => {
        resize();
        if (still) render(performance.now());
      });
      ro.observe(canvas);

      const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
      const onMove = (e: PointerEvent) => {
        mouse.x = e.clientX / window.innerWidth - 0.5;
        mouse.y = e.clientY / window.innerHeight - 0.5;
      };
      window.addEventListener("pointermove", onMove, { passive: true });

      // ---------- frame ----------
      const t0 = performance.now();
      let prog = Number(canvas.dataset.progress ?? 0);
      let prev = t0;
      const render = (now: number) => {
        const dt = Math.min(0.1, (now - prev) / 1000);
        prev = now;
        const t = still ? 0 : (now - t0) / 1000;
        const target = reduced ? 0 : Number(canvas.dataset.progress ?? 0);
        prog = still ? target : prog + (target - prog) * (1 - Math.exp(-dt * 5));
        const p = prog;
        sample(p);
        mouse.sx += (mouse.x - mouse.sx) * (1 - Math.exp(-dt * 3));
        mouse.sy += (mouse.y - mouse.sy) * (1 - Math.exp(-dt * 3));
        nudge.set(mouse.sx * 0.35, -mouse.sy * 0.2, 0).multiplyScalar(1 + (1 - sstep(0, 0.3, p)) * 4);
        camera.position.copy(camPos).add(nudge);
        camera.position.y += Math.sin(t * 0.4) * 0.03;
        camera.lookAt(camTgt);

        const world = 1 - sstep(0.63, 0.72, p);
        bg.lerpColors(BLACK, HAZE, world);
        fog.color.copy(bg);
        fog.density = THREE.MathUtils.lerp(0.011, 0.045, sstep(0.22, 0.45, p)) * world + 0.01 * (1 - world);
        gMat.opacity = world;
        gMat.depthWrite = world > 0.99;
        ground.visible = world > 0.01;
        grassMat.uniforms.uFade.value = world;
        // Faded grass would still write depth and hide the roots; skip it entirely.
        grassMat.depthWrite = world > 0.99;
        for (const g of grassMeshes) g.visible = world > 0.01;
        grassMat.uniforms.uTime.value = t;
        grassMat.uniforms.uWind.value = still ? 0.4 : 1;
        bMat.uniforms.uFade.value = sstep(0.26, 0.42, p) * (1 - sstep(0.58, 0.68, p));
        bMat.uniforms.uTime.value = t;
        hemi.intensity = 0.45 + 1.05 * world;
        sun.intensity = 2.4 + world;
        rMat.uniforms.uReveal.value = sstep(0.66, 0.95, p) * 1.08;
        rMat.uniforms.uTime.value = t;
        for (const s of sway) {
          const v = Math.sin(t * 1.3 + s.ph) * 0.6 + Math.sin(t * 2.3 + s.ph * 1.7) * 0.4;
          if (s.z) s.o.rotation.z = v * s.amp;
          else s.o.rotation.x = s.base + v * s.amp;
        }
        if (bokeh.enabled) {
          const u = bokeh.uniforms as Record<string, { value: number }>;
          u.focus.value = camera.position.distanceTo(camTgt);
          u.aperture.value = aperture * (world * 0.85 + 0.15);
        }
        composer.render();
      };

      // Slow frames: drop depth of field, then resolution, then switch to still frames.
      const frames: number[] = [];
      let prevFrame = 0;
      const adapt = (now: number) => {
        if (prevFrame) frames.push(now - prevFrame);
        prevFrame = now;
        if (frames.length < 30) return;
        const avg = frames.reduce((a, b) => a + b, 0) / frames.length;
        frames.length = 0;
        if (avg <= 30) return;
        if (bokeh.enabled) bokeh.enabled = false;
        else if (scale > 0.36) {
          scale = Math.max(0.35, scale * 0.7);
          renderer.setPixelRatio(scale);
          composer.setPixelRatio(scale);
          resize();
        } else still = true;
      };

      let raf = 0;
      let visible = false;
      let lastP = -1;
      let lastStill = 0;
      const loop = (now: number) => {
        if (still) {
          const p = Number(canvas.dataset.progress ?? 0);
          if (p !== lastP && now - lastStill > 150) {
            lastP = p;
            lastStill = now;
            render(now);
          }
        } else {
          render(now);
          adapt(now);
        }
        raf = visible && !reduced ? requestAnimationFrame(loop) : 0;
      };
      render(t0);
      canvas.style.opacity = "1";
      const io = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        if (visible && !raf && !reduced) raf = requestAnimationFrame(loop);
      });
      io.observe(canvas);

      cleanup = () => {
        cancelAnimationFrame(raf);
        io.disconnect();
        ro.disconnect();
        window.removeEventListener("pointermove", onMove);
        scene.traverse((o) => {
          const mesh = o as InstanceType<typeof THREE.Mesh>;
          mesh.geometry?.dispose();
          const mat = mesh.material as InstanceType<typeof THREE.Material> | InstanceType<typeof THREE.Material>[] | undefined;
          if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
          else mat?.dispose();
        });
        composer.dispose();
        renderer.dispose();
        renderer.forceContextLoss();
      };
    };

    // Load three.js only once the browser is idle (never competes with first paint).
    const hasIdle = typeof window.requestIdleCallback === "function";
    const id = hasIdle ? window.requestIdleCallback(() => void start(), { timeout: 2000 }) : globalThis.setTimeout(() => void start(), 400);
    return () => {
      disposed = true;
      if (hasIdle) window.cancelIdleCallback(id as number);
      else globalThis.clearTimeout(id);
      cleanup?.();
    };
  }, []);

  return <canvas ref={ref} data-gsap="field" aria-hidden="true" className={`opacity-0 transition-opacity duration-1000 ${className}`} />;
}
