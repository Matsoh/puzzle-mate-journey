import * as THREE from "three";
import { RIPE } from "../alf";
import { at, branch, instanced, lump, merge, mixed, paint, rng, tint } from "./kit";

const KART = new THREE.Color(0x9fd45a), MODEN = new THREE.Color(0xf0304e), SPOTS = 3;

/** Én busk: en tett klump løv i flere grønnfarger, med små blader som stikker ut, på noen korte, krokete greiner. Litt over en meter bred. */
function bushShape(): THREE.BufferGeometry {
  const r = rng(4711), parts: THREE.BufferGeometry[] = [], greens = [0x256f3a, 0x338a41, 0x4aa548, 0x6dbd4f];
  const puff = (x: number, y: number, z: number, s: number) => { const dark = r.pick(greens); parts.push(tint(at(lump(r, 1, 0.5), x, y, z, r() * 6, r() * 6, 0, [s * r.range(0.95, 1.2), s * r.range(0.78, 0.95), s * r.range(0.95, 1.2)]), (p, n) => mixed(dark, 0xa6e06a, p.y * 0.5 + n.y * 0.3 - 0.05))); };
  puff(0, 0.48, 0, 0.5); puff(0.05, 0.86, -0.04, 0.33); puff(-0.2, 0.74, 0.14, 0.27); puff(0.22, 0.7, 0.1, 0.25);
  for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283 + r.range(-0.3, 0.3), d = r.range(0.38, 0.54); puff(Math.sin(a) * d, r.range(0.26, 0.5), Math.cos(a) * d, r.range(0.3, 0.4)); }
  // Blader som stikker ut av klumpen, så den blir en busk og ikke en stein.
  for (let i = 0; i < 26; i++) { const a = r() * 6.283, up = r.range(0.2, 1.25), d = 0.64 * Math.sin(up) + 0.1, light = r.pick([0x7ccf55, 0x9ade62, 0x5fb84a]); parts.push(tint(at(new THREE.OctahedronGeometry(1, 0), Math.sin(a) * d, 0.42 + Math.cos(up) * 0.62, Math.cos(a) * d, r.range(-0.5, 0.5), a, r.range(-0.6, 0.6), [0.07, 0.025, r.range(0.14, 0.2)]), (p, n) => mixed(0x3f9a45, light, 0.5 + n.y * 0.5))); }
  for (let i = 0; i < 3; i++) { const a = i * 2.1 + 0.4; parts.push(tint(branch([[Math.sin(a) * 0.08, -0.05, Math.cos(a) * 0.08, 0.05], [Math.sin(a) * 0.2, 0.16, Math.cos(a) * 0.2, 0.04], [Math.sin(a + 0.5) * 0.34, 0.36, Math.cos(a + 0.5) * 0.34, 0.025]], 5), 0x6a4a2c)); }
  return merge(parts);
}
/** Én klase: fire små bær tett sammen, med et lite blad over. Fargen kommer fra eksemplaret – grønn kart eller modent rødt. */
function clusterShape(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (const [x, y, z, s] of [[0, 0, 0, 0.085], [0.09, -0.05, 0.03, 0.075], [-0.08, -0.06, 0.04, 0.075], [0.01, -0.12, 0.07, 0.07]] as const) parts.push(tint(at(new THREE.SphereGeometry(1, 10, 8), x, y, z, 0, 0, 0, s), (p, n) => mixed(0xc9c9c9, 0xffffff, 0.45 + n.y * 0.4 + n.z * 0.25), 0.3));
  parts.push(tint(at(new THREE.SphereGeometry(1, 6, 4), 0.02, 0.09, -0.02, 0.4, 0.3, 0, [0.09, 0.02, 0.05]), 0x4f8f3a, 0));
  return merge(parts);
}

/**
 * Bærbuskene Alf finner maten sin på (se ../alf.ts). Buskene står der alltid. Bærene er hans: hver busk har plass til tre
 * klaser, og en klase vokser fra en liten grønn kart til modne, røde bær etter hvert som tallet i `bush` stiger. Plukker han
 * en klase, er den borte – og en ny kart begynner å vokse.
 */
export class AlfBushes {
  readonly group = new THREE.Group();
  private readonly leaves: THREE.InstancedMesh;
  private readonly fruit: THREE.InstancedMesh;
  private readonly spots: { x: number; y: number; z: number; ry: number; s: number }[] = [];
  private readonly tops: THREE.Vector3[] = [];
  private drawn = "";

  constructor(height: (x: number, z: number) => number, bushes: readonly (readonly [number, number, number])[]) {
    const r = rng(9173), list = bushes.map(([x, z]) => ({ x, y: height(x, z) - 0.04, z, ry: r() * 6.283, s: r.range(1.25, 1.55) }));
    this.leaves = instanced(bushShape(), paint({}, { sway: 0.018, rim: 0.3 }), list);
    for (const b of list) {
      this.tops.push(new THREE.Vector3(b.x, b.y + 1.05 * b.s, b.z));
      // Tre faste plasser ytterst på busken, rundt og litt opp og ned.
      for (let i = 0; i < SPOTS; i++) { const a = b.ry + 0.7 + i * 2.2, d = (0.66 + (i % 2) * 0.06) * b.s; this.spots.push({ x: b.x + Math.sin(a) * d, y: b.y + (0.58 + (i === 1 ? -0.14 : i === 2 ? 0.16 : 0)) * b.s, z: b.z + Math.cos(a) * d, ry: a, s: b.s }); }
    }
    this.fruit = new THREE.InstancedMesh(clusterShape(), paint({}, { glow: true, rim: 0.5 }), this.spots.length);
    this.fruit.frustumCulled = false; this.fruit.castShadow = false; this.fruit.receiveShadow = true;
    this.group.add(this.leaves, this.fruit);
    this.update([], 0, true);
  }

  /** Toppen av en busk i verden (for gnister når han plukker). */
  top(bush: number): THREE.Vector3 | null { return this.tops[bush] ?? null; }

  /** `ripe`: hvor mange modne bær hver busk har akkurat nå (med desimaler mens det vokser). Tegner bare på nytt når noe har endret seg. */
  update(ripe: readonly number[], t: number, reduced: boolean) {
    const sway = reduced ? 0 : Math.round(t * 6), key = `${sway}|${ripe.join(",")}`; if (key === this.drawn) return; this.drawn = key;
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();
    this.spots.forEach((p, i) => {
      // Klase nummer k på busken er moden når busken har mer enn k bær. Underveis er den en kart som vokser.
      const grown = Math.max(0, Math.min(1, (ripe[Math.floor(i / SPOTS)] ?? RIPE) - (i % SPOTS))), size = grown < 0.04 ? 0 : (0.28 + 0.72 * grown * grown) * p.s * 1.2, bob = reduced || grown < 1 ? 0 : Math.sin(t * 1.7 + i * 1.3) * 0.012;
      M.compose(P.set(p.x, p.y + bob, p.z), q.setFromEuler(e.set(0, p.ry, 0)), S.setScalar(size)); this.fruit.setMatrixAt(i, M);
      this.fruit.setColorAt(i, C.copy(KART).lerp(MODEN, Math.max(0, Math.min(1, (grown - 0.55) / 0.45))));
    });
    this.fruit.instanceMatrix.needsUpdate = true; if (this.fruit.instanceColor) this.fruit.instanceColor.needsUpdate = true;
  }

  dispose() {
    this.group.removeFromParent();
    for (const m of [this.leaves, this.fruit]) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); m.dispose(); }
  }
}
