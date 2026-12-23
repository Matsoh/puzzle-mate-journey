// Alt som lever i skogen uten å være en del av spillet: sommerfugler og øyenstikkere, småfugler som letter når
// Mike kommer, en flokk høyt oppe, fisk som hopper, ildfluer i skyggen og regnbuen ved fossen.
// Hver art er én tegning. Sommerfugler og ildfluer flyttes bare av skyggeleggeren; fugler og fisk har litt vett.
import * as THREE from "three";
import type { Ground } from "../ground";
import { ARENA, FALL, MUSHROOMS, POND, POOL, SEA, riverZ } from "../gaffelskogen";
import { at, merge, mixed, paint, rng, shared, tint } from "./kit";
import { grows } from "./land";

export type LifeEvent = { type: "flutter" | "chirp" | "splash"; x: number; y: number; z: number };
type Bird = { mode: "perch" | "fly" | "sky"; site: number; x: number; y: number; z: number; face: number; wait: number; hop: number; peck: number; alarm: number; t: number; span: number; ax: number; ay: number; az: number; bx: number; by: number; bz: number; phase: number; size: number; pitch: number };
type Fish = { t: number; x: number; z: number; dx: number; dz: number; level: number; high: number };

/** Der småfuglene holder til. De flytter seg mellom stedene når de blir skremt. */
const SITES: [number, number][] = [[-4, 31], [7, 36], [-12, 22], [5, -8], [14, -12.5], [-6, -18], [21, -46], [-10, -43], [6, -62], [-7, -72], [20, 30], [-20, -8]];
const WATERS: { x: number; z: number; level: number; along: number }[] = [
  ...[-31, -22, -12, -5, 6, 13, 21, 30].map((x) => ({ x, z: riverZ(x) + (x % 2 ? 1.2 : -1.2), level: SEA, along: 1 })),
  { x: POND.x - 1.5, z: POND.z + 1, level: POND.level, along: 0 }, { x: POND.x + 2, z: POND.z - 0.5, level: POND.level, along: 0 }, { x: POOL.x, z: POOL.z, level: POOL.level, along: 0 },
];
const flag = (g: THREE.BufferGeometry, v: number | ((x: number) => number)) => { const p = g.attributes["position"]!, a = new Float32Array(p.count); for (let i = 0; i < p.count; i++) a[i] = typeof v === "number" ? v : v(p.getX(i)); g.setAttribute("wing", new THREE.BufferAttribute(a, 1)); return g; };

export class Life {
  readonly group = new THREE.Group();
  private readonly birds: Bird[] = [];
  private readonly flock: THREE.InstancedMesh;
  private readonly flap: THREE.InstancedBufferAttribute;
  private readonly fish: Fish[] = [];
  private readonly shoal: THREE.InstancedMesh;
  private readonly r = rng(977);
  private nextFish = 3; private fluttered = 0;

  constructor(private readonly g: Ground, small: boolean) {
    this.group.add(this.butterflies(small ? 30 : 48), this.fireflies(small ? 60 : 100), this.rainbow());
    // Småfuglene.
    const r = this.r, tones = [0xffffff, 0xffd24a, 0x6fb8ff, 0xff8a6a, 0xb7e86a];
    SITES.forEach(([sx, sz], site) => {
      for (let i = 0, tries = 0; i < 4 && tries < 40; tries++) { const x = sx + r.range(-1.7, 1.7), z = sz + r.range(-1.7, 1.7); if (!grows(g, x, z)) continue; i++; this.birds.push({ mode: "perch", site, x, y: g.terrain(x, z), z, face: r() * 6.283, wait: r() * 2, hop: 0, peck: 0, alarm: 0, t: 0, span: 1, ax: 0, ay: 0, az: 0, bx: 0, by: 0, bz: 0, phase: r() * 6.283, size: r.range(0.2, 0.27), pitch: 0 }); }
    });
    for (let i = 0; i < 7; i++) this.birds.push({ mode: "sky", site: -1, x: 0, y: 0, z: 0, face: 0, wait: 0, hop: 0, peck: 0, alarm: 0, t: 0, span: 1, ax: (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 1.5, ay: 0, az: -Math.ceil(i / 2) * 1.4, bx: 0, by: 0, bz: 0, phase: i * 0.7, size: 0.5, pitch: 0 });
    const light = (p: THREE.Vector3) => mixed(0xffffff, 0xb9c4d6, 0.5 - p.y * 0.6 + p.z * 0.25);
    const bird = merge([
      flag(tint(at(new THREE.SphereGeometry(0.5, 9, 7), 0, 0.5, 0, 0, 0, 0, [0.62, 0.6, 0.9]), light), 0),
      flag(tint(at(new THREE.SphereGeometry(0.31, 9, 7), 0, 0.88, 0.36), 0xffffff), 0),
      flag(tint(at(new THREE.ConeGeometry(0.09, 0.28, 5), 0, 0.85, 0.74, Math.PI / 2), 0xff9a1f), 0),
      flag(tint(at(new THREE.BoxGeometry(0.3, 0.05, 0.5), 0, 0.52, -0.62, 0.4), 0x9aa6ba), 0),
      ...[-1, 1].map((k) => flag(tint(at(new THREE.SphereGeometry(0.05, 6, 5), k * 0.17, 0.95, 0.6), 0x14110f), 0)),
      // Vingene: en flat trekant på hver side. `wing` er avstanden fra skulderen, med fortegn for siden.
      ...[-1, 1].map((k) => { const w = new THREE.BufferGeometry(); w.setAttribute("position", new THREE.Float32BufferAttribute([k * 0.28, 0.62, 0.28, k * 0.28, 0.62, -0.36, k * 1.25, 0.62, -0.16, k * 0.28, 0.62, -0.36, k * 0.28, 0.62, 0.28, k * 1.25, 0.62, -0.16], 3)); w.computeVertexNormals(); return flag(tint(w, 0xdfe6f2), (x) => k * Math.max(0.001, (Math.abs(x) - 0.28) / 0.97)); }),
    ]);
    const paintBird = paint({ side: THREE.DoubleSide }, { rim: 0.5, fill: 0.15, vertexHead: "attribute float wing; attribute vec2 flap;",
      vertex: "if(wing!=0.){ float a=(sin(uTime*26.+flap.y)*.95+.12)*flap.x-(1.-flap.x)*1.3; float len=abs(wing)*.97*mix(.5,1.,flap.x); transformed.x=sign(wing)*(.28+len*cos(a)); transformed.y=.62+len*sin(a); }" });
    this.flock = new THREE.InstancedMesh(bird, paintBird, this.birds.length); this.flock.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.flock.frustumCulled = false; this.flock.castShadow = true;
    this.flap = new THREE.InstancedBufferAttribute(new Float32Array(this.birds.length * 2), 2); this.flap.setUsage(THREE.DynamicDrawUsage); bird.setAttribute("flap", this.flap);
    this.birds.forEach((b, i) => { this.flock.setColorAt(i, C.setHex(b.mode === "sky" ? 0xf4f6fa : r.pick(tones))); this.flap.setXY(i, 0, b.phase); });
    // Fisken.
    const gold = (p: THREE.Vector3) => mixed(0xff7a1f, 0xffe7a0, 0.5 - p.y * 2.2);
    const fish = merge([tint(at(new THREE.SphereGeometry(0.5, 10, 7), 0, 0, 0, 0, 0, 0, [0.3, 0.42, 1]), gold), tint(at(new THREE.ConeGeometry(0.34, 0.5, 4), 0, 0, -0.62, -Math.PI / 2, 0, 0, [0.22, 1, 1]), 0xff9a3a), tint(at(new THREE.ConeGeometry(0.16, 0.3, 3), 0, 0.22, 0.02, 0, 0, 0, [0.3, 1, 1.6]), 0xff9a3a), ...[-1, 1].map((k) => tint(at(new THREE.SphereGeometry(0.045, 6, 5), k * 0.12, 0.07, 0.36), 0x1c1410))]);
    this.shoal = new THREE.InstancedMesh(fish, paint({}, { rim: 1.2, fill: 0.2 }), 3); this.shoal.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.shoal.frustumCulled = false; this.shoal.castShadow = true;
    for (let i = 0; i < 3; i++) this.shoal.setMatrixAt(i, ZERO);
    this.group.add(this.flock, this.shoal);
  }

  /** `speed`: hvor fort helten beveger seg. Det som skjer (til lyd og sprut) legges i `out`. */
  update(t: number, dt: number, hero: { x: number; y: number; z: number; speed: number }, out: LifeEvent[]) {
    const r = this.r, g = this.g;
    this.birds.forEach((b, i) => {
      let lift = 0, roll = 0, amount = 0;
      if (b.mode === "sky") {
        const a = t * 0.085, cx = Math.sin(a) * 34, cz = -22 + Math.cos(a) * 34, f = a + Math.PI / 2;
        b.x = cx + Math.cos(f) * b.ax + Math.sin(f) * b.az; b.z = cz - Math.sin(f) * b.ax + Math.cos(f) * b.az; b.y = 30 + Math.sin(t * 0.4 + b.phase) * 0.8; b.face = f; roll = -0.25; amount = 0.55 + 0.45 * Math.max(0, Math.sin(t * 0.5 + b.phase * 0.3));
      } else if (b.mode === "perch") {
        b.wait -= dt; b.hop = Math.max(0, b.hop - dt * 4.5); b.peck = Math.max(0, b.peck - dt * 3.2); lift = Math.sin(b.hop * Math.PI) * 0.12; b.pitch = Math.sin(b.peck * Math.PI) * 0.95;
        if (b.wait <= 0) {
          b.wait = 0.5 + r() * 2.2;
          if (r() < 0.5) { const a = b.face + (r() - 0.5) * 2.6, d = 0.25 + r() * 0.3, x = b.x + Math.sin(a) * d, z = b.z + Math.cos(a) * d, s = SITES[b.site]!; b.face = a; b.hop = 1; if (grows(g, x, z) && Math.hypot(x - s[0], z - s[1]) < 2.6) { b.x = x; b.z = z; b.y = g.terrain(x, z); } }
          else b.peck = 1;
        }
        const d = Math.hypot(hero.x - b.x, hero.z - b.z), level = Math.abs(hero.y - b.y) < 3.5;
        if (d < 15 && r() < dt * 0.05) out.push({ type: "chirp", x: b.x, y: b.y, z: b.z });
        // Én som skvetter, tar med seg hele flokken.
        if (!b.alarm && level && d < 4.6 && (hero.speed > 0.7 || d < 2.3)) for (const o of this.birds) if (o.site === b.site && o.mode === "perch" && !o.alarm) o.alarm = 0.01 + r() * 0.3;
        if (b.alarm && (b.alarm -= dt) <= 0) this.takeOff(b, hero, t, out);
      } else {
        b.t += dt / b.span; const k = Math.min(1, b.t), u = 1 - k, mx = (b.ax + b.bx) / 2, mz = (b.az + b.bz) / 2, my = Math.max(b.ay, b.by) + 4.2 + b.span;
        const x = u * u * b.ax + 2 * u * k * mx + k * k * b.bx, y = u * u * b.ay + 2 * u * k * my + k * k * b.by, z = u * u * b.az + 2 * u * k * mz + k * k * b.bz;
        if (dt > 0) { const dx = x - b.x, dz = z - b.z; if (dx * dx + dz * dz > 1e-6) b.face = Math.atan2(dx, dz); b.pitch = Math.max(-0.7, Math.min(0.7, -(y - b.y) / Math.max(0.01, Math.hypot(dx, dz)) * 0.6)); }
        b.x = x; b.y = y; b.z = z; amount = 1;
        if (k >= 1) { b.mode = "perch"; b.wait = 0.6 + r(); b.alarm = 0; b.pitch = 0; b.y = b.by; }
      }
      E.set(b.pitch, b.face, roll, "YXZ"); M.compose(P.set(b.x, b.y + lift, b.z), Q.setFromEuler(E), S.setScalar(b.size)); this.flock.setMatrixAt(i, M);
      this.flap.setX(i, this.flap.getX(i) + (amount - this.flap.getX(i)) * Math.min(1, dt * 9));
    });
    this.flock.instanceMatrix.needsUpdate = true; this.flap.needsUpdate = true;

    // Fisk: en gang iblant hopper en opp av vannet i nærheten.
    this.nextFish -= dt;
    if (this.nextFish <= 0 && this.fish.length < 3) {
      this.nextFish = 1.6 + r() * 3.6;
      const near = WATERS.filter((w) => { const d = Math.hypot(w.x - hero.x, w.z - hero.z); return d < 30 && d > 2.5; });
      if (near.length) { const w = r.pick(near), a = w.along ? (r() < 0.5 ? 0 : Math.PI) + (r() - 0.5) * 0.7 : r() * 6.283, x = w.x + (r() - 0.5) * 2.4, z = w.z + (r() - 0.5) * 1.6; this.fish.push({ t: 0, x, z, dx: Math.cos(a), dz: Math.sin(a), level: w.level, high: 0.8 + r() * 0.6 }); out.push({ type: "splash", x, y: w.level, z }); }
    }
    for (let i = 0; i < 3; i++) {
      const f = this.fish[i]; if (!f) { this.shoal.setMatrixAt(i, ZERO); continue; }
      f.t += dt / 0.9; const k = Math.min(1, f.t), d = k * 1.7, y = f.level - 0.12 + Math.sin(k * Math.PI) * f.high;
      E.set(-Math.atan2(Math.cos(k * Math.PI) * f.high * Math.PI, 1.7), Math.atan2(f.dx, f.dz), Math.sin(k * 9) * 0.3, "YXZ"); M.compose(P.set(f.x + f.dx * d, y, f.z + f.dz * d), Q.setFromEuler(E), S.setScalar(0.62)); this.shoal.setMatrixAt(i, M);
      if (k >= 1) { out.push({ type: "splash", x: f.x + f.dx * 1.7, y: f.level, z: f.z + f.dz * 1.7 }); this.fish.splice(i, 1); i--; }
    }
    this.shoal.instanceMatrix.needsUpdate = true;
  }
  private takeOff(b: Bird, hero: { x: number; z: number }, t: number, out: LifeEvent[]) {
    const r = this.r, far = SITES.map((s, i) => ({ s, i })).filter(({ s, i }) => i !== b.site && Math.hypot(s[0] - hero.x, s[1] - hero.z) > 11 && Math.hypot(s[0] - b.x, s[1] - b.z) < 48);
    const to = far.length ? r.pick(far) : { s: SITES[b.site]!, i: b.site };
    let x = to.s[0], z = to.s[1]; for (let n = 0; n < 12; n++) { const tx = to.s[0] + r.range(-1.7, 1.7), tz = to.s[1] + r.range(-1.7, 1.7); if (grows(this.g, tx, tz)) { x = tx; z = tz; break; } }
    Object.assign(b, { mode: "fly", site: to.i, t: 0, ax: b.x, ay: b.y, az: b.z, bx: x, by: this.g.terrain(x, z), bz: z, span: Math.max(1.3, Math.hypot(x - b.x, z - b.z) / 8.5), alarm: 0 });
    if (t - this.fluttered > 0.5) { this.fluttered = t; out.push({ type: "flutter", x: b.x, y: b.y, z: b.z }); }
  }

  private butterflies(n: number): THREE.Mesh {
    const r = rng(321), g = this.g, home: number[] = [], tone: number[] = [], colors = [0xffd23f, 0xff7aa8, 0x7ad7ff, 0xffffff, 0xff9a4c, 0xc59bff];
    for (let i = 0, tries = 0; i < n && tries < n * 40; tries++) { const x = r.range(-36, 36), z = r.range(-76, 47); if (!grows(g, x, z, 0.5)) continue; C.setHex(r.pick(colors)); home.push(x, g.terrain(x, z) + r.range(0.7, 1.6), z, r()); tone.push(C.r, C.g, C.b, r.range(0.13, 0.2)); i++; }
    // Øyenstikkere over vannet (negativ størrelse: raske, med vinger som dirrer).
    for (const p of [POND, POOL]) for (let i = 0; i < 5; i++) { const a = r() * 6.283, d = r() * (p.r - 1.4); home.push(p.x + Math.sin(a) * d, p.level + r.range(0.4, 0.9), p.z + Math.cos(a) * d, r()); tone.push(0.2, 0.85, 1, -r.range(0.1, 0.14)); }
    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute([-1, 0, -0.6, 0, 0, -0.45, 0, 0, 0.45, -1, 0, 0.6, 1, 0, -0.6, 1, 0, 0.6], 3)); geo.setIndex([0, 1, 2, 0, 2, 3, 1, 4, 5, 1, 5, 2]);
    geo.setAttribute("home", new THREE.InstancedBufferAttribute(new Float32Array(home), 4)); geo.setAttribute("tone", new THREE.InstancedBufferAttribute(new Float32Array(tone), 4)); geo.instanceCount = home.length / 4;
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uTime: shared.uTime, uHero: shared.uHero },
      vertexShader: /* glsl */ `attribute vec4 home; attribute vec4 tone; uniform float uTime; uniform vec3 uHero; varying vec3 vC; varying vec2 vQ; varying float vFar;
        void main(){ float ph=home.w, quick=tone.a<0.?2.4:1., s=abs(tone.a); float t=uTime*(.5+fract(ph*7.3)*.45)*quick+ph*40.;
          vec3 c=home.xyz+vec3(sin(t*.9)*1.5+sin(t*.37+ph*6.)*1.1,(sin(t*1.7)*.3+.2*sin(t*.5))*(tone.a<0.?.25:1.),cos(t*.7)*1.5+cos(t*.29+ph*4.)*1.1);
          vec2 d=vec2(cos(t*.9)*1.35+cos(t*.37+ph*6.)*.41,-sin(t*.7)*1.05-sin(t*.29+ph*4.)*.32);
          vec2 away=c.xz-uHero.xz; float near=(1.-smoothstep(1.1,3.4,length(away)))*(1.-smoothstep(1.2,3.2,abs(c.y-uHero.y-1.)));
          c.xz+=normalize(away+1e-4)*near*2.4; c.y+=near*1.5;
          vec2 f=normalize(d+1e-4), r=vec2(f.y,-f.x);
          float a=tone.a<0.?.14*sin(uTime*75.+ph*50.):.35+.95*sin(uTime*(15.+fract(ph*3.1)*7.)*(1.+near)+ph*90.);
          float ax=abs(position.x);
          vec3 p=c+vec3(f.x,0.,f.y)*position.z*s+vec3(r.x,0.,r.y)*sign(position.x)*ax*cos(a)*s+vec3(0.,1.,0.)*ax*sin(a)*s;
          vQ=position.xz; vC=tone.rgb; vec4 v=viewMatrix*vec4(p,1.); vFar=-v.z; gl_Position=projectionMatrix*v; }`,
      fragmentShader: /* glsl */ `varying vec3 vC; varying vec2 vQ; varying float vFar;
        void main(){ vec2 q=vec2(abs(vQ.x),vQ.y/.6); float up=length(vec2((q.x-.5)/.5,(q.y-.28)/.72)), lo=length(vec2((q.x-.4)/.4,(q.y+.5)/.5)), sh=min(up,lo);
          if(sh>1.||vFar>44.) discard; vec3 c=vC*(1.-.6*smoothstep(.6,1.,sh)); c=mix(c,vec3(1.),.55*(1.-smoothstep(0.,.24,length(vec2(q.x-.55,q.y-.3))))); if(q.x<.08) c=vec3(.1,.07,.06);
          gl_FragColor=vec4(c*1.08,1.); }` }));
    m.frustumCulled = false; return m;
  }

  /** Ildfluer under de store soppene og rundt ruinen: lyser sterkt nok til å gløde. */
  private fireflies(n: number): THREE.Points {
    const r = rng(55), g = this.g, p: number[] = [], s: number[] = [], spots = [...MUSHROOMS.filter((m) => m.r > 1.6).map((m) => [m.x, m.z, m.r + 2.5] as const), [ARENA.x - 11, ARENA.z - 3, 4] as const, [ARENA.x + 11, ARENA.z - 3, 4] as const, [POND.x, POND.z, 6] as const];
    for (let i = 0; i < n; i++) { const [cx, cz, rad] = r.pick(spots), a = r() * 6.283, d = Math.sqrt(r()) * rad, x = cx + Math.sin(a) * d, z = cz + Math.cos(a) * d; p.push(x, Math.max(g.terrain(x, z), g.waterAt(x, z)) + r.range(0.4, 2.6), z); s.push(r(), r()); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute("seed", new THREE.Float32BufferAttribute(s, 2));
    const m = new THREE.Points(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: shared.uTime, uGlow: shared.uGlow },
      vertexShader: "attribute vec2 seed; varying float vA; uniform float uTime; void main(){ vec3 w=position; float t=uTime*(.35+seed.x*.4); w.x+=sin(t+seed.y*30.)*.9+sin(t*2.3+seed.x*9.)*.25; w.z+=cos(t*.8+seed.x*30.)*.9; w.y+=sin(t*1.3+seed.y*50.)*.45; vec4 v=viewMatrix*vec4(w,1.); gl_Position=projectionMatrix*v; float blink=smoothstep(.25,.9,sin(uTime*(1.1+seed.y*1.6)+seed.x*40.)*.5+.5); vA=blink*smoothstep(1.,3.,-v.z)*smoothstep(42.,26.,-v.z); gl_PointSize=(3.+seed.x*3.)*clamp(46./-v.z,.8,8.); }",
      fragmentShader: "varying float vA; uniform float uGlow; void main(){ float d=length(gl_PointCoord*2.-1.); gl_FragColor=vec4(vec3(.85,1.,.35)*vA*(pow(max(0.,1.-d),2.5)*2.6+step(d,.22)*1.5)*(.6+.4*uGlow),1.); }" }));
    m.frustumCulled = false; m.renderOrder = 5; return m;
  }

  /** Regnbuen i skodda foran fossen. */
  private rainbow(): THREE.Mesh {
    const m = new THREE.Mesh(new THREE.RingGeometry(4.3, 6.1, 44, 1, 0.1, Math.PI - 0.2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uTime: shared.uTime },
      vertexShader: "varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
      fragmentShader: "varying vec2 vP; uniform float uTime; void main(){ float k=(length(vP)-4.3)/1.8, h=(1.-k)*.82; vec3 c=clamp(abs(mod(h*6.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.); float a=sin(k*3.14159)*smoothstep(0.,1.6,vP.y)*(.8+.2*sin(uTime*.6)); gl_FragColor=vec4(c*a*.2,1.); }" }));
    m.position.set(FALL.x + 0.4, POND.level - 0.5, -28.4); m.renderOrder = 4; return m;
  }
}
const C = new THREE.Color(), M = new THREE.Matrix4(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0), P = new THREE.Vector3(), S = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler();
