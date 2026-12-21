// Mike og Fluffy i bevegelse. Figurene består av løse deler (ett ledd hver), og her får de kroppsspråk:
// de lener seg inn i farten, strekker seg i hoppet, klemmes sammen når de lander, slår salto på det tredje
// hoppet og snurrer når Glimt løfter dem.
import * as THREE from "three";
import type { MonsterMesh } from "@/lib/monster-mesh";
import { FEEL, ease, wrap } from "../controller";
import { Figure } from "./figure";
import { at, merge, mixed, paint, tint } from "./kit";

export type HeroLook = { boots: boolean; crown: boolean; cloak: boolean; wear?: "hat" | "leaf" | null };
export type HeroMotion = { vx: number; vz: number; vy: number; face: number; grounded: boolean; jumping: number; lifted: boolean; air: number };
const TAU = Math.PI * 2;

let hatGeometry: THREE.BufferGeometry | null = null, leafGeometry: THREE.BufferGeometry | null = null;
/** Drakten man får for blåklokkene: en sopphatt og en bladkappe. */
function hat(): THREE.BufferGeometry {
  if (hatGeometry) return hatGeometry;
  const cap = new THREE.LatheGeometry([[0.62, 0], [0.66, 0.06], [0.58, 0.24], [0.36, 0.42], [0, 0.5]].map(([x, y]) => new THREE.Vector2(x, y)), 26);
  const spots = Array.from({ length: 8 }, (_, i) => { const a = i * 2.4, t = 0.25 + (i % 3) * 0.17; return tint(at(new THREE.SphereGeometry(0.075 + (i % 2) * 0.025, 9, 6), Math.sin(a) * t * 1.05, 0.47 - t * t * 0.75, Math.cos(a) * t * 1.05), 0xfff7e2, 0.15); });
  return (hatGeometry = merge([tint(cap, (p) => mixed(0xff6a46, 0xd2352c, Math.hypot(p.x, p.z) / 0.66), 0.05), tint(at(new THREE.CylinderGeometry(0.6, 0.4, 0.09, 24), 0, -0.02, 0), 0xffe9c9, 0.25), ...spots]));
}
function leaf(): THREE.BufferGeometry {
  if (leafGeometry) return leafGeometry;
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 13; i++) { const row = i < 5 ? 0 : i < 9 ? 1 : 2, n = [5, 4, 4][row]!, k = i - [0, 5, 9][row]!, g = new THREE.SphereGeometry(0.2, 8, 6); g.scale(0.85, 1.7, 0.16); parts.push(tint(at(g, (k - (n - 1) / 2) * 0.24, 1.02 - row * 0.3, -0.5 - row * 0.09, 0.28, 0, (k - (n - 1) / 2) * 0.12), (p) => mixed(0x3f9a3a, 0xa6d94a, (p.y + p.x) * 0.5 + 0.1 * row), 0)); }
  parts.push(tint(at(new THREE.TorusGeometry(0.42, 0.055, 6, 22, Math.PI), 0, 1.16, -0.05, Math.PI / 2 + 0.2, 0, Math.PI), 0x7a5238, 0), tint(at(new THREE.SphereGeometry(0.08, 10, 8), 0, 1.12, 0.46), 0xffc34d, 0.8));
  return (leafGeometry = merge(parts));
}

export class HeroRig {
  readonly group = new THREE.Group();
  readonly figure: Figure;
  private readonly body = new THREE.Group();
  private readonly hat: THREE.Mesh;
  private readonly leaf: THREE.Mesh;
  private stride = 0; private run = 0; private lean = 0; private roll = 0; private face = 0; private stretch = 1; private pull = 0; private spin = 0; private flip = 0; private wasUp = false; private fly = 0;
  /** Vinker: sekunder igjen. */
  wave = 0;
  constructor(data: MonsterMesh, readonly kind: "mike" | "fluffy") {
    this.figure = new Figure(data);
    const m = paint({}, { glow: true, rim: 0.7 });
    this.hat = new THREE.Mesh(hat(), m); this.leaf = new THREE.Mesh(leaf(), m);
    for (const x of [this.hat, this.leaf]) { x.castShadow = true; x.matrixAutoUpdate = false; x.visible = false; }
    this.body.add(this.figure.group, this.hat, this.leaf); this.group.add(this.body);
  }
  /** Et støt i kroppen: negativt klemmer, positivt strekker. */
  kick(v: number) { this.pull += v; }

  update(m: HeroMotion, t: number, dt: number, look: HeroLook) {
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
    const wv = this.wave > 0 ? Math.sin(this.wave * 13) : 0, s = Math.sin(this.stride), c = Math.cos(this.stride), r = this.run * (1 - this.fly);
    const bob = Math.abs(c) * 0.13 * r + 0.014 * Math.sin(t * 3.1) * (1 - r), hop = this.wave > 0 ? Math.abs(Math.sin(this.wave * 6.5)) * 0.22 : 0;
    this.group.rotation.y = m.face + this.spin * TAU;
    const e = (x: number) => x * x * (3 - 2 * x);
    this.body.position.y = 0.75 * (1 - Math.cos(e(this.flip) * TAU)) * 0.55; this.body.rotation.set(e(this.flip) * TAU, 0, 0); if (this.flip > 0 && this.flip < 1) this.body.position.y += 0.35 * Math.sin(this.flip * Math.PI);
    const wide = 1 / Math.sqrt(this.stretch); this.body.scale.set(wide, this.stretch, wide);

    const f = this.figure, shut = Math.sin(t * 1.63 + 0.6) > 0.988 && this.run < 0.3, tuck = this.fly, boot = look.boots;
    if (this.kind === "mike") {
      const y = bob + hop, pitch = this.lean + 0.02 * Math.sin(t * 2.2) * (1 - r), roll = this.roll + s * 0.07 * r + wv * 0.16, x = s * 0.05 * r;
      for (const j of [0, 8, 9]) f.joint(j, x, y, 0, 0, j === 9 ? pitch + 0.1 + this.run * 0.34 + 0.05 * Math.sin(t * 5) + (m.grounded ? 0 : 0.35) : pitch, roll, j === 8 && !look.crown ? 0 : j === 9 && !look.cloak ? 0 : 1);
      f.joint(1, x, y, 0, 0, pitch, roll, shut ? 0 : 1); f.joint(2, x + 0.02 * Math.sin(t * 0.9), y + 0.01 * Math.sin(t * 1.3), 0, 0, pitch, roll, shut ? 0 : 1); f.joint(3, x, y, 0, 0, pitch, roll, shut ? 1 : 0);
      for (const k of [-1, 1]) {
        const swing = k * s * 1.05 * r - tuck * (0.5 + 0.3 * k), lift = Math.max(0, k * c) * 0.2 * r + tuck * 0.12, fz = k * s * 0.3 * r;
        f.joint(k > 0 ? 5 : 4, k * 0.294, 0.294 + lift, fz, 0, swing, 0, boot ? 0 : 1); f.joint(k > 0 ? 7 : 6, k * 0.294, 0.294 + lift, fz, 0, swing, 0, boot ? 1 : 0);
      }
      this.wearAt(look, x, y, 0, pitch, roll, 1.44, 1, 1);
    } else {
      const y = bob + hop, pitch = 0.06 * r + this.lean * 0.8, roll = this.roll + s * 0.05 * r, hp = -this.lean * 0.45 + 0.04 * Math.sin(t * 2.2), hy = 0.1 * Math.sin(t * 1.7) * (1 - r), headY = y + 1.209, headZ = 0.054 + pitch * 0.9;
      f.joint(0, 0, y, 0, 0, pitch, roll);
      M.compose(P.set(roll * -0.9, headY, headZ), Q.setFromEuler(E.set(hp, hy, roll + wv * 0.12, "YXZ")), S.set(1, 1, 1));
      f.fromMatrix(1, M); f.fromMatrix(2, shut ? ZERO : M); f.fromMatrix(3, shut ? M : ZERO);
      for (const k of [-1, 1]) {
        const flick = Math.pow(Math.max(0, Math.sin(t * 1.96 + k * 1.3)), 25);
        f.fromMatrix(k > 0 ? 5 : 4, N.multiplyMatrices(M, L.compose(P.set(k * 0.327, 0.247, 0.005), Q.setFromEuler(E.set(0.13 * flick - 0.3 * tuck, k * (0.1 + 0.18 * flick), 0, "YXZ")), S.set(1, 1, 1))));
        f.joint(k > 0 ? 7 : 6, k * 0.298, y + 0.834, 0.03, 0, -0.24 - k * s * 1.05 * r - tuck * 1.5 - (k > 0 && this.wave > 0 ? 2.1 + wv * 0.4 : 0), k * tuck * 0.5);
        const swing = k * s * 0.95 * r - tuck * (0.5 + 0.35 * k), lift = Math.max(0, k * c) * 0.17 * r + tuck * 0.1, fz = k * s * 0.24 * r;
        f.joint(k > 0 ? 9 : 8, k * 0.186, 0.299 + lift, fz, 0, swing, 0, boot ? 0 : 1); f.joint(k > 0 ? 12 : 11, k * 0.186, 0.155 + lift, fz + 0.05, 0, swing * 0.7, 0, boot ? 0.95 : 0);
      }
      f.joint(10, 0, y + 0.415, look.cloak ? -0.416 : -0.235, -0.23 + 0.38 * Math.sin(t * 2.54) * (1 - r * 0.5) + 0.2 * s * r, 0.16 * Math.sin(t * 3.1) + 0.35 * r - 0.5 * tuck);
      f.fromMatrix(13, look.crown ? N.multiplyMatrices(M, L.compose(P.set(0, 0.388 - 1.505 * 0.77, 0), Q.identity(), S.set(0.77, 0.77, 0.77))) : ZERO);
      f.joint(14, 0, y + 0.062, 0, 0, pitch + 0.05 * Math.sin(t * 5) + this.run * 0.24, 0, look.cloak ? 0.686 : 0);
      this.wearAt(look, 0, y, 0, pitch, roll, 1.56, 0.82, 0.8);
    }
    f.commit();
  }
  private wearAt(look: HeroLook, x: number, y: number, z: number, pitch: number, roll: number, top: number, hatScale: number, leafScale: number) {
    this.hat.visible = look.wear === "hat" && !look.crown; this.leaf.visible = look.wear === "leaf" && !look.cloak;
    if (!this.hat.visible && !this.leaf.visible) return;
    M.compose(P.set(x, y, z), Q.setFromEuler(E.set(pitch, 0, roll, "YXZ")), S.set(1, 1, 1));
    this.hat.matrix.multiplyMatrices(M, L.makeTranslation(0, top, this.kind === "fluffy" ? 0.06 : 0).scale(S.set(hatScale, hatScale, hatScale)));
    this.leaf.matrix.multiplyMatrices(M, L.makeScale(leafScale, leafScale, leafScale));
  }
  dispose() { this.figure.dispose(); (this.hat.material as THREE.Material).dispose(); }
}
const M = new THREE.Matrix4(), N = new THREE.Matrix4(), L = new THREE.Matrix4(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0), P = new THREE.Vector3(), S = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler();
