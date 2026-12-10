import * as THREE from "three";

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const sstep = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

const VERTEX = /* glsl */ `attribute float aDist;varying float vD;varying float vY;
void main(){vD=aDist;vY=position.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;

const FRAGMENT = /* glsl */ `uniform float uTime,uReveal;varying float vD;varying float vY;
void main(){float show=smoothstep(uReveal,uReveal-.06,vD)*smoothstep(1.2,.1,vY);
float pulse=exp(-pow((fract(vD*3.+uTime*.32)-.5)*7.,2.));
vec3 col=mix(vec3(.30,.38,.48),vec3(.82,1.,.56),pulse*.8+(1.-vD)*.2);
gl_FragColor=vec4(col*show*(.3+.75*pulse)*(1.-vD*.6),1.);}`;

/**
 * The root system under the flower: branching lines grown by a seeded random
 * walk (34 main roots, depth 4), revealed along their length by scroll, with
 * pulses travelling upward. Plain three.js; call dispose() on unmount.
 */
export class RootsCanvas {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private cam: THREE.PerspectiveCamera;
  private geo = new THREE.BufferGeometry();
  private mat: THREE.ShaderMaterial;

  constructor(canvas: HTMLCanvasElement, width: number, height: number) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    this.renderer.setSize(width, height, false);
    this.cam = new THREE.PerspectiveCamera(38, width / height, 0.05, 100);

    let seed = 11;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const pos: number[] = [];
    const dist: number[] = [];
    const grow = (s: THREE.Vector3, d: THREE.Vector3, len: number, depth: number, ds: number) => {
      const p = s.clone();
      const dir = d.clone();
      const step = 0.07;
      for (let i = 0, n = Math.floor(len / step); i < n; i++) {
        dir.x += (rnd() - 0.5) * 0.35;
        dir.z += (rnd() - 0.5) * 0.35;
        dir.y += (rnd() - 0.5) * 0.2 - 0.05;
        dir.normalize();
        const q = p.clone().addScaledVector(dir, step);
        pos.push(p.x, p.y, p.z, q.x, q.y, q.z);
        dist.push(ds, ds + step);
        p.copy(q);
        ds += step;
        if (depth < 4 && rnd() < 0.07 - depth * 0.01)
          grow(p, dir.clone().add(new THREE.Vector3((rnd() - 0.5) * 1.6, -0.2, (rnd() - 0.5) * 1.6)).normalize(), len * (0.35 + rnd() * 0.35), depth + 1, ds);
      }
    };
    for (let i = 0; i < 34; i++) {
      const a = (i / 34) * Math.PI * 2 + rnd() * 0.3;
      const o = i % 3 === 0 ? 1.1 : 0.35;
      grow(new THREE.Vector3(0, 0, 0), new THREE.Vector3(Math.cos(a) * o, -1, Math.sin(a) * o).normalize(), 3.5 + rnd() * 3.5, 0, 0);
    }
    pos.push(0, 0, 0, 0, 2.5, 0); // the stem
    dist.push(0, 0);
    const maxD = Math.max(...dist);
    this.geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    this.geo.setAttribute("aDist", new THREE.Float32BufferAttribute(dist.map((v) => v / maxD), 1));
    this.mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uReveal: { value: 0 } },
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
    });
    const roots = new THREE.LineSegments(this.geo, this.mat);
    roots.frustumCulled = false;
    this.scene.add(roots);
  }

  resize(width: number, height: number) {
    this.cam.aspect = width / height;
    this.cam.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  }

  /**
   * p = smoothed film progress, reveal/cam = the film's progress ranges for the
   * growth and the camera move, t = seconds, mouse = smoothed pointer (-0.5..0.5).
   */
  render(p: number, reveal: [number, number], cam: [number, number], t: number, mouse: { x: number; y: number }) {
    this.mat.uniforms.uReveal.value = sstep(reveal[0], reveal[1], p) * 1.08;
    this.mat.uniforms.uTime.value = t;
    const d = sstep(cam[0], cam[1], p);
    this.cam.position.set(mouse.x * 0.6, -1.45 - 1.1 * d - mouse.y * 0.3, 6.4 - 0.7 * d);
    this.cam.lookAt(0, -1.55 - 1.1 * d, 0);
    this.renderer.render(this.scene, this.cam);
  }

  dispose() {
    this.geo.dispose();
    this.mat.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
