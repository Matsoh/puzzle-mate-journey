// Støv, gnister, blader, vanndråper og gullstøv. Ett fast antall punkter som brukes om og om igjen.
import * as THREE from "three";
import { shared } from "./kit";

export type Puff = { x: number; y: number; z: number; vx?: number; vy?: number; vz?: number; size?: number; life?: number; color?: number; gravity?: number; drag?: number; /** 0 myk dott, 1 lysende gnist, 2 stjerne, 3 blad */ kind?: 0 | 1 | 2 | 3; grow?: number };
const MAX = 700;
export class Particles {
  readonly points: THREE.Points;
  private readonly p = new Float32Array(MAX * 3); private readonly v = new Float32Array(MAX * 3);
  private readonly look = new Float32Array(MAX * 4); private readonly col = new Float32Array(MAX * 3);
  private readonly life = new Float32Array(MAX); private readonly span = new Float32Array(MAX); private readonly base = new Float32Array(MAX); private readonly g = new Float32Array(MAX); private readonly drag = new Float32Array(MAX); private readonly grow = new Float32Array(MAX);
  private next = 0; private live = 0;
  private readonly geo = new THREE.BufferGeometry();
  readonly scale = { value: 600 };
  constructor() {
    const put = (n: string, a: Float32Array, k: number) => this.geo.setAttribute(n, new THREE.BufferAttribute(a, k).setUsage(THREE.DynamicDrawUsage));
    put("position", this.p, 3); put("look", this.look, 4); put("tone", this.col, 3);
    this.points = new THREE.Points(this.geo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uScale: this.scale }, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: "attribute vec4 look; attribute vec3 tone; varying vec4 vL; varying vec3 vC; uniform float uScale; void main(){ vL=look; vC=tone; vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=min(220.,look.x*uScale/max(.3,-m.z)); if(look.y<=0.) gl_Position=vec4(2.,2.,2.,1.); }",
      fragmentShader: `varying vec4 vL; varying vec3 vC; void main(){ vec2 q=gl_PointCoord*2.-1.; float s=sin(vL.w),c=cos(vL.w); q=mat2(c,s,-s,c)*q; float d=length(q),a;
        if(vL.z<.5) a=smoothstep(1.,.15,d)*.55; else if(vL.z<1.5) a=pow(max(0.,1.-d),2.2)*1.6; else if(vL.z<2.5){ float k=abs(q.x*q.y); a=smoothstep(.09,.0,k)*smoothstep(1.,.2,d)+pow(max(0.,1.-d),3.); } else a=step(abs(q.y),(1.-q.x*q.x)*.42)*.95;
        a*=vL.y; if(a<.004) discard; float add=vL.z>.5&&vL.z<2.5?1.:0.; gl_FragColor=vec4(vC*a*(1.+add*1.4),a*(1.-add)); }`,
    }));
    this.points.frustumCulled = false; this.points.renderOrder = 6;
  }
  add(o: Puff) {
    const i = this.next; this.next = (i + 1) % MAX;
    this.p.set([o.x, o.y, o.z], i * 3); this.v.set([o.vx ?? 0, o.vy ?? 0, o.vz ?? 0], i * 3);
    this.life[i] = this.span[i] = o.life ?? 0.6; this.base[i] = o.size ?? 0.3; this.g[i] = o.gravity ?? 0; this.drag[i] = o.drag ?? 0.5; this.grow[i] = o.grow ?? 0;
    C.setHex(o.color ?? 0xffffff); this.col.set([C.r, C.g, C.b], i * 3); this.look.set([o.size ?? 0.3, 1, o.kind ?? 0, Math.random() * 6.28], i * 4);
  }
  /** Mange på en gang i alle retninger. */
  burst(n: number, x: number, y: number, z: number, speed: number, o: Partial<Puff> = {}) {
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, u = Math.random(), s = speed * (0.5 + Math.random() * 0.7); this.add({ x, y, z, vx: Math.cos(a) * s * Math.sqrt(1 - u * u * 0.6), vy: s * (0.25 + u * 0.95), vz: Math.sin(a) * s * Math.sqrt(1 - u * u * 0.6), ...o, size: (o.size ?? 0.3) * (0.7 + Math.random() * 0.6), life: (o.life ?? 0.7) * (0.7 + Math.random() * 0.6) }); }
  }
  /** Støvring rundt føttene. */
  ring(x: number, y: number, z: number, n: number, speed: number, color = 0xf3e4c0) { for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + Math.random() * 0.3; this.add({ x: x + Math.sin(a) * 0.3, y: y + 0.1, z: z + Math.cos(a) * 0.3, vx: Math.sin(a) * speed, vy: 0.5 + Math.random() * 0.5, vz: Math.cos(a) * speed, size: 0.42, life: 0.45, drag: 3.6, grow: 0.9, color }); } }
  update(dt: number) {
    this.live = 0;
    for (let i = 0; i < MAX; i++) {
      if (this.life[i]! <= 0) { this.look[i * 4 + 1] = 0; continue; }
      this.live++; this.life[i] = this.life[i]! - dt;
      const k = Math.exp(-this.drag[i]! * dt), j = i * 3; this.v[j] = this.v[j]! * k; this.v[j + 1] = this.v[j + 1]! * k - this.g[i]! * dt; this.v[j + 2] = this.v[j + 2]! * k;
      this.p[j] = this.p[j]! + this.v[j]! * dt; this.p[j + 1] = this.p[j + 1]! + this.v[j + 1]! * dt; this.p[j + 2] = this.p[j + 2]! + this.v[j + 2]! * dt;
      const f = Math.max(0, this.life[i]! / this.span[i]!); this.look[i * 4] = this.base[i]! * (1 + this.grow[i]! * (1 - f)) * (this.look[i * 4 + 2]! > 0.5 ? 0.35 + 0.65 * f : 1); this.look[i * 4 + 1] = Math.min(1, f * 2.2); this.look[i * 4 + 3] = this.look[i * 4 + 3]! + dt * 2;
    }
    for (const n of ["position", "look", "tone"]) this.geo.attributes[n]!.needsUpdate = true;
  }
}
const C = new THREE.Color();

/** Pollen og ildfluer som driver i lufta rundt helten – flyttes bare av skyggeleggeren. */
export function pollen(n: number): THREE.Points {
  const p = new Float32Array(n * 3), s = new Float32Array(n * 2); for (let i = 0; i < n; i++) { p.set([(Math.random() - 0.5) * 44, Math.random() * 11, (Math.random() - 0.5) * 44], i * 3); s.set([Math.random(), Math.random()], i * 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3)); g.setAttribute("seed", new THREE.BufferAttribute(s, 2));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: shared.uTime, uHero: shared.uHero },
    vertexShader: "attribute vec2 seed; varying float vA; varying vec3 vC; uniform float uTime; uniform vec3 uHero; void main(){ vec3 w=position; w.x+=sin(uTime*.4+seed.x*30.)*1.4; w.z+=cos(uTime*.33+seed.y*30.)*1.4; w.y+=sin(uTime*.5+seed.x*50.)*.7; vec3 o=vec3(uHero.x,0.,uHero.z); w.xz=o.xz+mod(w.xz-o.xz+22.,44.)-22.; w.y+=uHero.y-1.; vec4 v=viewMatrix*vec4(w,1.); gl_Position=projectionMatrix*v; float tw=.5+.5*sin(uTime*(1.+seed.x*2.)+seed.y*40.); vA=tw*smoothstep(1.2,4.,-v.z)*smoothstep(30.,14.,-v.z); vC=mix(vec3(1.,.86,.5),vec3(.75,1.,.7),seed.y); gl_PointSize=(2.+seed.x*3.5)*clamp(60./-v.z,1.,9.)*.42; }",
    fragmentShader: "varying float vA; varying vec3 vC; void main(){ float d=length(gl_PointCoord*2.-1.); gl_FragColor=vec4(vC*vA*pow(max(0.,1.-d),2.)*1.5,1.); }" }));
  m.frustumCulled = false; m.renderOrder = 5;
  return m;
}
