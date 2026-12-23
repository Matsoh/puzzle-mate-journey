// Mike og Fluffy i bevegelse. Figurene består av løse deler (ett ledd hver), og her får de kroppsspråk:
// de lener seg inn i farten, strekker seg i hoppet, klemmes sammen når de lander, slår salto på det tredje
// hoppet og snurrer når Glimt løfter dem. De ser på det som er interessant, setter seg når de har stått lenge,
// og sovner til slutt. Farger og ting fra garderoben (src/lib/wardrobe.ts) kles på her.
import * as THREE from "three";
import type { MonsterMesh } from "@/lib/monster-mesh";
import { recolor, type Look } from "@/lib/wardrobe";
import { FEEL, ease, wrap } from "../controller";
import { Figure, feltPaint } from "./figure";
import { anchors, gearAnchor, gearSlots, gear, gearPaint, glassPaint, type Anchor } from "./wear";

export type HeroLook = { boots: boolean; crown: boolean; cloak: boolean; style?: Look };
export type HeroMotion = { vx: number; vz: number; vy: number; face: number; grounded: boolean; jumping: number; lifted: boolean; air: number };
const TAU = Math.PI * 2;
type Worn = { id: string; at: Anchor; sockets: Anchor[]; meshes: THREE.Mesh[] };

export class HeroRig {
  readonly group = new THREE.Group();
  readonly figure: Figure;
  private readonly body = new THREE.Group();
  private readonly worn = new Map<string, Worn>();
  private readonly A: Record<Anchor, THREE.Matrix4> = { head: new THREE.Matrix4(), face: new THREE.Matrix4(), neck: new THREE.Matrix4(), back: new THREE.Matrix4(), body: new THREE.Matrix4(), left: new THREE.Matrix4(), right: new THREE.Matrix4() };
  private tint = "std";
  private stride = 0; private run = 0; private lean = 0; private roll = 0; private face = 0; private stretch = 1; private pull = 0; private spin = 0; private flip = 0; private wasUp = false; private fly = 0;
  private still = 0; private gx = 0; private gy = 0;
  /** Vinker: sekunder igjen. */
  wave = 0;
  /** Det han ser på (et sted i verden), eller null. */
  gaze: { x: number; y: number; z: number } | null = null;
  /** Kan han sette seg og hvile nå? (Ikke midt i en film eller foran speilet.) */
  rest = true;
  /** 0–1: sitter, og sover. */
  sit = 0; doze = 0;

  constructor(data: MonsterMesh, readonly kind: "mike" | "fluffy") {
    this.figure = new Figure(data, feltPaint(), true);
    this.body.add(this.figure.group); this.group.add(this.body);
  }
  /** Et støt i kroppen: negativt klemmer, positivt strekker. */
  kick(v: number) { this.pull += v; }

  /** Farger og ting: bygges bare om når noe er byttet. */
  private dress(st: Look) {
    const key = `${st.body ?? ""}|${st.accent ?? ""}|${st.eye ?? ""}`;
    if (key !== this.tint) { this.tint = key; this.figure.recolor((j, r, g, b) => recolor(this.kind, j, r, g, b, st)); }
    for (const slot of gearSlots) {
      const id = st[slot] ?? "", now = this.worn.get(slot);
      if ((now?.id ?? "") === id) continue;
      if (now) { for (const m of now.meshes) this.body.remove(m); this.worn.delete(slot); }
      const g = id ? gear(id, this.kind) : null; if (!g) continue;
      this.worn.set(slot, { id, at: g.at, sockets: g.parts.map((_,i) => gearAnchor(g,i)), meshes: g.parts.map((geo, i) => { const m = new THREE.Mesh(geo, i === g.glass ? glassPaint() : gearPaint()); m.castShadow = i !== g.glass; m.renderOrder = i === g.glass ? 3 : 0; m.matrixAutoUpdate = false; m.frustumCulled = false; this.body.add(m); return m; }) });
    }
  }

  private sockets(parent: THREE.Matrix4) {
    const a = anchors[this.kind], { head, face, neck, back, body } = this.A;
    head.multiplyMatrices(parent, L.makeTranslation(...a.head));
    face.multiplyMatrices(parent, L.makeTranslation(...a.face));
    neck.multiplyMatrices(body, L.makeTranslation(...a.neck));
    back.multiplyMatrices(body, L.makeTranslation(...a.back));
  }

  update(m: HeroMotion, t: number, dt: number, look: HeroLook) {
    const st = look.style ?? {}; this.dress(st);
    const speed = Math.hypot(m.vx, m.vz), k = Math.min(1.15, speed / FEEL.run);
    this.run += (k - this.run) * ease(14, dt);
    this.stride += speed * dt * 2.05;
    const turn = wrap(m.face - this.face) / Math.max(dt, 1e-3); this.face = m.face;
    this.roll += (Math.max(-0.3, Math.min(0.3, -turn * 0.035 * this.run)) - this.roll) * ease(9, dt);
    this.lean += ((m.grounded ? this.run * 0.2 : Math.max(-0.12, Math.min(0.24, -m.vy * 0.012 + this.run * 0.09))) - this.lean) * ease(10, dt);
    this.fly += ((m.grounded ? 0 : 1) - this.fly) * ease(m.grounded ? 24 : 16, dt);
    // Kroppen er en fjær: hopp strekker den, landing klemmer den.
    if (!m.grounded && !this.wasUp && m.vy > 3) this.pull += 3.4; this.wasUp = !m.grounded;
    this.pull += (-190 * (this.stretch - 1) - 15 * this.pull) * dt; this.stretch += this.pull * dt; this.stretch = Math.max(0.55, Math.min(1.45, this.stretch));
    this.flip = m.jumping === 3 && !m.grounded ? Math.min(1, m.air / 0.72) : 0;
    this.spin = m.lifted && !m.grounded ? Math.min(1, this.spin + dt / 0.42) : 0;
    this.wave = Math.max(0, this.wave - dt);
    // Hvile: står han lenge, setter han seg – og sovner til slutt.
    this.still = speed < 0.25 && m.grounded && this.wave <= 0 && this.rest ? this.still + dt : 0;
    this.sit += ((this.still > 9 ? 1 : 0) - this.sit) * ease(this.still > 9 ? 4 : 16, dt);
    this.doze += ((this.still > 24 ? 1 : 0) - this.doze) * ease(this.still > 24 ? 2 : 16, dt);
    const sit = this.sit, doze = this.doze;
    // Blikket: mot det han ser på, i hans egne øyne (høyre og opp).
    let gx = 0, gy = 0;
    if (this.gaze && doze < 0.5) { const p = this.group.position, dx = this.gaze.x - p.x, dy = this.gaze.y - (p.y + 1.05), dz = this.gaze.z - p.z, c = Math.cos(m.face), s = Math.sin(m.face), lx = dx * c - dz * s, lz = dx * s + dz * c, l = Math.hypot(lx, dy, lz) || 1; if (lz > -0.35 * l) { gx = Math.max(-1, Math.min(1, (lx / l) * 1.5)); gy = Math.max(-1, Math.min(1, (dy / l) * 1.6)); } }
    this.gx += (gx - this.gx) * ease(9, dt); this.gy += (gy - this.gy) * ease(9, dt);

    const wv = this.wave > 0 ? Math.sin(this.wave * 13) : 0, s = Math.sin(this.stride), c = Math.cos(this.stride), r = this.run * (1 - this.fly);
    const bob = Math.abs(c) * 0.13 * r + 0.014 * Math.sin(t * 3.1) * (1 - r), hop = this.wave > 0 ? Math.abs(Math.sin(this.wave * 6.5)) * 0.22 : 0;
    this.group.rotation.y = m.face + this.spin * TAU;
    const e = (x: number) => x * x * (3 - 2 * x);
    this.body.position.y = 0.75 * (1 - Math.cos(e(this.flip) * TAU)) * 0.55; this.body.rotation.set(e(this.flip) * TAU, 0, 0); if (this.flip > 0 && this.flip < 1) this.body.position.y += 0.35 * Math.sin(this.flip * Math.PI);
    const wide = 1 / Math.sqrt(this.stretch); this.body.scale.set(wide, this.stretch * (1 + 0.035 * Math.sin(t * 1.7) * doze), wide);

    const f = this.figure, shut = (Math.sin(t * 1.63 + 0.6) > 0.988 && this.run < 0.3) || doze > 0.5, tuck = this.fly, boot = look.boots, crown = look.crown && !st.head, cape = look.cloak && !st.back, A = this.A;
    if (this.kind === "mike") {
      const y = bob + hop - 0.2 * sit, pitch = this.lean + 0.02 * Math.sin(t * 2.2) * (1 - r) - 0.07 * sit + 0.1 * doze, roll = this.roll + s * 0.07 * r + wv * 0.16, x = s * 0.05 * r;
      for (const j of [0, 8, 9]) f.joint(j, x, y, 0, 0, j === 9 ? pitch + 0.1 + this.run * 0.34 + 0.05 * Math.sin(t * 5) + (m.grounded ? 0 : 0.35) : pitch, roll, j === 8 && !crown ? 0 : j === 9 && !cape ? 0 : 1);
      const idle = 1 - Math.min(1, Math.abs(this.gx) + Math.abs(this.gy));
      f.joint(1, x, y, 0, 0, pitch, roll, shut ? 0 : 1); f.joint(2, x + this.gx * 0.075 + 0.02 * Math.sin(t * 0.9) * idle, y + this.gy * 0.06 + 0.01 * Math.sin(t * 1.3) * idle, 0, 0, pitch, roll, shut ? 0 : 1); f.joint(3, x, y, 0, 0, pitch, roll, shut ? 1 : 0);
      for (const k of [-1, 1]) {
        const swing = k * s * 1.05 * r - tuck * (0.5 + 0.3 * k) - 1.2 * sit, lift = Math.max(0, k * c) * 0.2 * r + tuck * 0.12 - 0.07 * sit, fz = k * s * 0.3 * r + 0.3 * sit;
        f.joint(k > 0 ? 5 : 4, k * (0.294 + 0.05 * sit), 0.294 + lift, fz, k * 0.25 * sit, swing, 0, boot ? 0 : 1); f.joint(k > 0 ? 7 : 6, k * (0.294 + 0.05 * sit), 0.294 + lift, fz, k * 0.25 * sit, swing, 0, boot ? 1 : 0);
      }
      A.body.compose(P.set(x, y, 0), Q.setFromEuler(E.set(pitch, 0, roll, "YXZ")), S.set(1, 1, 1));
      this.sockets(A.body);
    } else {
      const y = bob + hop - 0.1 * sit, pitch = 0.06 * r + this.lean * 0.8 - 0.26 * sit, roll = this.roll + s * 0.05 * r;
      const hp = -this.lean * 0.45 + 0.04 * Math.sin(t * 2.2) + 0.2 * sit - this.gy * 0.4 + 0.38 * doze, hy = 0.1 * Math.sin(t * 1.7) * (1 - r) * (1 - Math.abs(this.gx)) + this.gx * 0.6, headY = y + 1.209 - 0.03 * sit, headZ = 0.054 + pitch * 0.9;
      f.joint(0, 0, y, 0, 0, pitch, roll);
      M.compose(P.set(roll * -0.9, headY, headZ), Q.setFromEuler(E.set(hp, hy, roll + wv * 0.12, "YXZ")), S.set(1, 1, 1));
      f.fromMatrix(1, M); f.fromMatrix(2, shut ? ZERO : M); f.fromMatrix(3, shut ? M : ZERO);
      for (const k of [-1, 1]) {
        const flick = Math.pow(Math.max(0, Math.sin(t * 1.96 + k * 1.3)), 25);
        f.fromMatrix(k > 0 ? 5 : 4, N.multiplyMatrices(M, L.compose(P.set(k * 0.327, 0.247, 0.005), Q.setFromEuler(E.set(0.13 * flick - 0.3 * tuck - 0.25 * doze, k * (0.1 + 0.18 * flick), 0, "YXZ")), S.set(1, 1, 1))));
        f.joint(k > 0 ? 7 : 6, k * 0.298, y + 0.834, 0.03 + 0.08 * sit, 0, -0.24 - k * s * 1.05 * r - tuck * 1.5 - (k > 0 && this.wave > 0 ? 2.1 + wv * 0.4 : 0) + 0.3 * sit, k * tuck * 0.5);
        const off = (k > 0 ? 7 : 6) * 12;
        const e = (k > 0 ? A.right : A.left).elements;
        for (let row = 0; row < 3; row++) for (let col = 0; col < 4; col++) e[4 * col + row] = f.pose[off + 4 * row + col]!;
        const swing = k * s * 0.95 * r - tuck * (0.5 + 0.35 * k) - 1.05 * sit, lift = Math.max(0, k * c) * 0.17 * r + tuck * 0.1, fz = k * s * 0.24 * r + 0.2 * sit;
        f.joint(k > 0 ? 9 : 8, k * (0.186 + 0.06 * sit), 0.299 + lift - 0.06 * sit, fz, k * 0.3 * sit, swing, 0, boot ? 0 : 1); f.joint(k > 0 ? 12 : 11, k * (0.186 + 0.06 * sit), 0.155 + lift, fz + 0.05, k * 0.3 * sit, swing * 0.7, 0, boot ? 0.95 : 0);
      }
      f.joint(10, 0, y + 0.415, cape ? -0.416 : -0.235, -0.23 + 0.38 * Math.sin(t * 2.54) * (1 - r * 0.5) * (1 - doze) + 0.2 * s * r + 0.9 * sit, 0.16 * Math.sin(t * 3.1) + 0.35 * r - 0.5 * tuck);
      f.fromMatrix(13, crown ? N.multiplyMatrices(M, L.compose(P.set(0, 0.388 - 1.505 * 0.77, 0), Q.identity(), S.set(0.77, 0.77, 0.77))) : ZERO);
      f.joint(14, 0, y + 0.062, 0, 0, pitch + 0.05 * Math.sin(t * 5) + this.run * 0.24, 0, cape ? 0.686 : 0);
      A.body.compose(P.set(0, y, 0), Q.setFromEuler(E.set(pitch, 0, roll, "YXZ")), S.set(1, 1, 1));
      this.sockets(M);
    }
    f.commit();
    // Tingene følger kroppen. Vingene slår, og ballongen henger etter når han løper.
    for (const w of this.worn.values()) {
      const at = A[w.at];
      if (w.id === "vinger") w.meshes.forEach((mesh, i) => { const k = i ? -1 : 1, a = 0.55 + (0.5 + 0.35 * this.fly) * Math.sin(t * (m.grounded ? 7 : 19)) * (1 - doze); mesh.matrix.multiplyMatrices(at, L.compose(P.set(k * 0.07, 0.05, -0.02), Q.setFromEuler(E.set(0, -k * a, 0)), S.set(1, 1, 1))); });
      else if (w.id === "ballong") {
        P.set(Math.sin(t * 1.3) * 0.07 - this.roll * 1.2, (this.kind === "mike" ? 1.6 : 1.5) + 0.05 * Math.sin(t * 2.1) - 0.25 * this.fly, -0.12 - 0.5 * this.run - 0.2 * this.fly);
        const len = P.length(); Q.setFromUnitVectors(UP, V.copy(P).normalize());
        w.meshes[1]!.matrix.multiplyMatrices(at, L.compose(V.set(0, 0, 0), Q, S.set(1, len, 1)));
        w.meshes[0]!.matrix.multiplyMatrices(at, L.compose(P, Q.setFromEuler(E.set(-0.25 * this.run, 0, Math.sin(t * 1.3) * 0.1)), S.set(1, 1, 1)));
      } else w.meshes.forEach((mesh,i) => mesh.matrix.copy(A[w.sockets[i]!]));

    }
  }
  dispose() { this.figure.dispose(); }
}
const M = new THREE.Matrix4(), N = new THREE.Matrix4(), L = new THREE.Matrix4(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0), P = new THREE.Vector3(), V = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), S = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler();
