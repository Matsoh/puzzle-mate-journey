// Alf slik han ser ut i skogen. Kroppen tegnes av genene hans (se ../alf.ts), så hver forvandling gir en ny figur,
// og byggverkene tegnes av vekstregelen han bygde dem etter. Ingen av formene er tegnet på forhånd.
import * as THREE from "three";
import { KINDS, moodOf, piecesOf, type AlfState } from "../alf";
import { at, merge, mixed, paint, tint } from "./kit";

const hsl = (h: number, s: number, l: number) => new THREE.Color().setHSL(((h % 1) + 1) % 1, s, l).getHex();
/** Lykta på følehornet viser hvordan han har det – grønn, gul eller blå. Aldri rød: Alf er aldri i fare. */
const MOOD = { glad: 0x7dff8a, rolig: 0x8fe8ff, sulten: 0xffc04a, trøtt: 0xc9b6ff, sover: 0x5f7fb8, puppe: 0xffe9a0 } as const;

function pieceShapes(): THREE.BufferGeometry[] {
  const stone = tint(at(new THREE.IcosahedronGeometry(0.46, 0), 0, 0, 0, 0.3, 0.2, 0, [1, 0.92, 1]), (p) => mixed(0x8d8478, 0xcabb98, 0.5 + p.y));
  const log = (ry: number) => tint(at(new THREE.CylinderGeometry(0.17, 0.19, 0.95, 7), 0, 0, 0, 0, ry, Math.PI / 2), (p) => mixed(0x6b4a34, 0xb98a5a, 0.5 + p.y * 1.6));
  const stick = merge([at(log(0), 0, -0.2, 0), at(log(Math.PI / 2), 0, 0.2, 0)]);
  const leaf = tint(at(new THREE.OctahedronGeometry(0.46, 1), 0, 0, 0, 0, 0.4, 0, [1.05, 0.95, 1.05]), (p) => mixed(0x3f9b3c, 0xb7e35c, 0.5 + p.y));
  const bloom = merge([tint(at(new THREE.CylinderGeometry(0.07, 0.1, 0.5, 6), 0, -0.2, 0), 0x4e9a3f), tint(at(new THREE.SphereGeometry(0.3, 10, 8), 0, 0.14, 0), (p) => mixed(0xff8fc0, 0xfff1c9, p.y * 2), 0.35), tint(at(new THREE.SphereGeometry(0.11, 8, 6), 0, 0.42, 0), 0xffd24a, 0.8)]);
  const crystal = tint(at(new THREE.OctahedronGeometry(0.32, 0), 0, 0, 0, 0, 0.5, 0, [1, 1.45, 1]), (p) => mixed(0x49c8ff, 0xd9fbff, 0.5 + p.y), 0.9);
  return [stone, stick, leaf, bloom, crystal];
}

export class AlfRig {
  readonly group = new THREE.Group();
  readonly works = new THREE.Group();
  x = 0; y = 0; z = 0; face = 0;
  private readonly skin = paint({}, { glow: true, rim: 0.55 });
  private readonly inner = new THREE.Group();
  private body: THREE.Mesh | null = null; private legs: THREE.Mesh[] = [];
  private readonly lamp = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), new THREE.MeshBasicMaterial({ color: MOOD.rolig }));
  private readonly cocoon: THREE.Mesh; private readonly carry: THREE.Mesh[];
  private readonly piles: THREE.InstancedMesh[];
  private shape = ""; private built = ""; private stride = 0; private jump = 0; private placed = false; private tall = 1; private hip = 0.3;
  /** Toppen av hvert byggverk i verden (for gnister når en ny bit kommer på plass). */
  readonly tops: THREE.Vector3[] = [];

  constructor(private readonly height: (x: number, z: number) => number, private readonly sites: readonly (readonly [number, number, number])[]) {
    const shapes = pieceShapes();
    this.piles = shapes.map((g) => { const m = new THREE.InstancedMesh(g, this.skin, 140); m.count = 0; m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; this.works.add(m); return m; });
    this.carry = shapes.map((g) => { const m = new THREE.Mesh(g, this.skin); m.visible = false; m.scale.setScalar(0.36); this.inner.add(m); return m; });
    this.cocoon = new THREE.Mesh(tint(at(new THREE.SphereGeometry(0.5, 14, 12), 0, 0.62, 0, 0, 0, 0, [0.72, 1.2, 0.72]), (p) => mixed(0xf3e6c2, 0xc9b07a, 0.5 + 0.5 * Math.sin(p.y * 16 + Math.atan2(p.x, p.z) * 2)), 0.25), this.skin);
    this.cocoon.castShadow = true; this.cocoon.visible = false;
    this.group.add(this.inner, this.cocoon); this.inner.add(this.lamp);
  }

  /** Bygger kroppen på nytt når genene har endret seg. */
  private grow(s: AlfState) {
    const g = s.gene, r = this.inner; if (this.body) { r.remove(this.body); this.body.geometry.dispose(); } for (const l of this.legs) { r.remove(l); l.geometry.dispose(); }
    const main = hsl(s.hue, 0.58, 0.56), dark = hsl(s.hue, 0.6, 0.36), pale = hsl(s.hue + 0.04, 0.55, 0.8), mark = hsl(s.hue + 0.45, 0.75, 0.62);
    const leg = 0.16 + g.legs * 0.5, wide = 1 + g.round * 0.5, high = 0.86 + (1 - g.round) * 0.22, cy = leg + 0.42 * high, parts: THREE.BufferGeometry[] = [];
    parts.push(tint(at(new THREE.SphereGeometry(0.5, 18, 14), 0, cy, 0, 0, 0, 0, [wide, high, 1 + g.round * 0.3]), (p) => mixed(dark, p.z > 0.1 && p.y < cy ? pale : main, 0.35 + (p.y - leg) * 1.1)));
    // Øyne: ett stort, to eller tre – han ser mer jo mer han har vært sammen med noen.
    const eyes = g.eyes < 0.34 ? 1 : g.eyes < 0.67 ? 2 : 3, er = 0.15 + g.eyes * 0.07 - (eyes - 1) * 0.025;
    for (let i = 0; i < eyes; i++) { const ex = (i - (eyes - 1) / 2) * er * 2.1, ey = cy + 0.13 * high + (eyes === 3 && i === 1 ? 0.13 : 0), ez = 0.42 * (1 + g.round * 0.3) - Math.abs(ex) * 0.22; parts.push(tint(at(new THREE.SphereGeometry(er, 12, 10), ex, ey, ez), 0xffffff), tint(at(new THREE.SphereGeometry(er * 0.5, 10, 8), ex, ey, ez + er * 0.62), 0x1b2233)); }
    for (const sx of [-1, 1]) {
      if (g.arms > 0.28) { const len = 0.2 + g.arms * 0.34; parts.push(tint(at(new THREE.CylinderGeometry(0.055, 0.07, len, 7), sx * (0.43 * wide), cy - 0.02, 0.16 + len * 0.3, 1.1, 0, sx * 0.3), dark), tint(at(new THREE.SphereGeometry(0.085 + g.arms * 0.03, 8, 6), sx * (0.47 * wide), cy - 0.02 - len * 0.22, 0.16 + len * 0.75), pale)); }
      if (g.horn > 0.14) parts.push(tint(at(new THREE.ConeGeometry(0.075 + g.horn * 0.05, 0.12 + g.horn * 0.46, 8), sx * 0.24 * wide, cy + 0.4 * high + g.horn * 0.16, 0.02, 0, 0, -sx * 0.42), (p) => mixed(pale, mark, (p.y - cy) * 1.6)));
    }
    for (let i = 0, n = Math.round(g.crest * 6); i < n; i++) { const k = n > 1 ? i / (n - 1) - 0.5 : 0; parts.push(tint(at(new THREE.ConeGeometry(0.07, 0.14 + g.crest * 0.24, 6), 0, cy + 0.44 * high * Math.cos(k * 1.5) + 0.06, -k * 0.6, -k * 1.1), mark, 0.25)); }
    for (let i = 0, n = 1 + Math.round(g.tail * 5); i < n; i++) parts.push(tint(at(new THREE.SphereGeometry(0.13 - i * 0.016, 8, 6), 0, cy - 0.16 + Math.sin(i * 0.7) * 0.07 + i * 0.03, -0.44 * (1 + g.round * 0.3) - i * 0.15), i === n - 1 ? mark : main, i === n - 1 ? 0.3 : 0));
    for (let i = 0, n = Math.round(g.glow * 7); i < n; i++) { const a = 2.2 + i * 0.5, b = 0.5 + (i % 3) * 0.32; parts.push(tint(at(new THREE.SphereGeometry(0.055, 7, 5), Math.sin(a) * Math.sin(b) * 0.47 * wide, cy + Math.cos(b) * 0.44 * high, Math.cos(a) * Math.sin(b) * 0.47), 0xfff3a8, 1.2)); }
    // Følehornet med lykta.
    parts.push(tint(at(new THREE.CylinderGeometry(0.018, 0.026, 0.34, 5), 0, cy + 0.5 * high + 0.12, 0.2, 0.35), dark));
    this.lamp.position.set(0, cy + 0.5 * high + 0.3, 0.26);
    this.body = new THREE.Mesh(merge(parts), this.skin); this.body.castShadow = true; r.add(this.body);
    // Bein i to lag som går i utakt: to, fire eller seks.
    const pairs = 1 + Math.round(g.legs * 2), sets: THREE.BufferGeometry[][] = [[], []];
    for (let p = 0; p < pairs; p++) for (const sx of [-1, 1]) { const z = pairs > 1 ? (p / (pairs - 1) - 0.5) * 0.55 : 0; sets[(p + (sx > 0 ? 1 : 0)) % 2]!.push(tint(at(new THREE.CylinderGeometry(0.06, 0.05, leg + 0.1, 6), sx * 0.24 * wide, -(leg + 0.1) / 2 + 0.08, z), dark), tint(at(new THREE.SphereGeometry(0.1, 8, 6), sx * 0.24 * wide, -leg, z + 0.05, 0, 0, 0, [1, 0.6, 1.3]), pale)); }
    this.legs = sets.filter((x) => x.length).map((x) => { const m = new THREE.Mesh(merge(x), this.skin); m.position.y = leg; m.castShadow = true; r.add(m); return m; });
    this.hip = leg; this.tall = 0.62 + Math.min(12, s.stage) * 0.04; this.inner.scale.setScalar(this.tall);
    for (const c of this.carry) c.position.set(0, cy - 0.05, 0.62 + g.arms * 0.15);
  }

  /** Legger alle bitene han har bygget, der de står. */
  private stack(s: AlfState) {
    const count = KINDS.map(() => 0), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
    this.tops.length = 0;
    for (const w of s.works) {
      const site = this.sites[w.site] ?? this.sites[0]!, base = this.height(site[0], site[1]) - 0.06, top = new THREE.Vector3(site[0], base + 0.4, site[1]);
      for (const p of piecesOf(w)) { const k = KINDS.indexOf(p.kind), pile = this.piles[k]!; if (count[k]! >= 140) continue; q.setFromEuler(e.set(0, p.rot, 0)); pile.setMatrixAt(count[k]!++, m.compose(v.set(site[0] + p.x, base + p.y, site[1] + p.z), q, sc.setScalar(p.size))); if (base + p.y > top.y) top.set(site[0] + p.x, base + p.y + p.size * 0.4, site[1] + p.z); }
      this.tops.push(top);
    }
    this.piles.forEach((pile, k) => { pile.count = count[k]!; pile.instanceMatrix.needsUpdate = true; });
  }

  hop() { this.jump = 1; }
  /** Hodehøyden hans i verden (for bobler og gnister). */
  get head() { return this.y + (this.hip + 1) * this.tall; }

  update(s: AlfState, t: number, dt: number) {
    const shape = `${s.stage}|${s.hue}|${Object.values(s.gene).join()}`; if (shape !== this.shape) { this.shape = shape; this.grow(s); }
    const built = s.works.map((w) => `${w.seed}:${w.site}:${w.kinds}`).join("|"); if (built !== this.built) { this.built = built; this.stack(s); }
    // Han går mykt dit hjernen har bestemt at han er.
    const dx = s.x - this.x, dz = s.z - this.z, d = Math.hypot(dx, dz), speed = (1 + s.gene.legs * 1.6) * 1.15;
    if (!this.placed || d > 14) { this.x = s.x; this.z = s.z; this.placed = true; } else if (d > 0.03) { const k = Math.min(1, (speed * dt) / d); this.x += dx * k; this.z += dz * k; let turn = Math.atan2(dx, dz) - this.face; turn = Math.atan2(Math.sin(turn), Math.cos(turn)); this.face += turn * Math.min(1, dt * 7); }
    const moving = this.placed && d > 0.12, mood = moodOf(s), asleep = mood === "sover", cocoon = s.cocoon > 0;
    this.y = this.height(this.x, this.z); this.jump = Math.max(0, this.jump - dt * 1.6);
    if (moving) this.stride += dt * speed * 3.4;
    const swing = moving ? Math.sin(this.stride) * 0.55 : 0, bob = moving ? Math.abs(Math.sin(this.stride)) * 0.05 : Math.sin(t * (asleep ? 1.1 : 2.2)) * (asleep ? 0.02 : 0.012);
    this.group.position.set(this.x, this.y, this.z); this.group.rotation.y = this.face;
    this.inner.visible = !cocoon; this.cocoon.visible = cocoon; this.cocoon.scale.setScalar(this.tall * (1 + 0.04 * Math.sin(t * 2.6))); this.cocoon.rotation.y = t * 0.2;
    this.inner.position.y = bob * this.tall + Math.sin(this.jump * Math.PI) * 0.5 - (asleep ? this.hip * 0.55 * this.tall : 0);
    this.inner.rotation.set(asleep ? 0.12 : moving ? 0.06 : 0, 0, asleep ? 0.2 : Math.sin(this.stride * 0.5) * (moving ? 0.05 : 0));
    this.legs.forEach((l, i) => { l.rotation.x = (i ? -swing : swing) * (asleep ? 0 : 1); l.visible = !asleep; });
    (this.lamp.material as THREE.MeshBasicMaterial).color.setHex(MOOD[mood]); this.lamp.scale.setScalar(1 + 0.25 * Math.sin(t * (asleep ? 1.2 : 4)));
    this.carry.forEach((c, k) => { c.visible = !cocoon && s.carry === k; });
  }

  dispose() { this.group.removeFromParent(); this.works.removeFromParent(); this.body?.geometry.dispose(); for (const l of this.legs) l.geometry.dispose(); for (const p of this.piles) p.geometry.dispose(); this.cocoon.geometry.dispose(); this.lamp.geometry.dispose(); (this.lamp.material as THREE.Material).dispose(); }
}
