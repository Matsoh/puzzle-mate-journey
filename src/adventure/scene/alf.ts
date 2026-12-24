import * as THREE from "three";
import { KINDS, moodOf, piecesOf, type AlfState } from "../alf";
import { at, merge, mixed, paint, tint } from "./kit";

import { ForestTroll } from "./alf-troll";

function pieceShapes(): THREE.BufferGeometry[] {
  const stone = tint(
    at(new THREE.IcosahedronGeometry(0.46, 0), 0, 0, 0, 0.3, 0.2, 0, [1, 0.92, 1]),
    (p) => mixed(0x8d8478, 0xcabb98, 0.5 + p.y),
  );
  const log = (ry: number) =>
    tint(at(new THREE.CylinderGeometry(0.17, 0.19, 0.95, 7), 0, 0, 0, 0, ry, Math.PI / 2), (p) =>
      mixed(0x6b4a34, 0xb98a5a, 0.5 + p.y * 1.6),
    );
  const stick = merge([at(log(0), 0, -0.2, 0), at(log(Math.PI / 2), 0, 0.2, 0)]);
  const leaf = tint(
    at(new THREE.OctahedronGeometry(0.46, 1), 0, 0, 0, 0, 0.4, 0, [1.05, 0.95, 1.05]),
    (p) => mixed(0x3f9b3c, 0xb7e35c, 0.5 + p.y),
  );
  const bloom = merge([
    tint(at(new THREE.CylinderGeometry(0.07, 0.1, 0.5, 6), 0, -0.2, 0), 0x4e9a3f),
    tint(
      at(new THREE.SphereGeometry(0.3, 10, 8), 0, 0.14, 0),
      (p) => mixed(0xff8fc0, 0xfff1c9, p.y * 2),
      0.35,
    ),
    tint(at(new THREE.SphereGeometry(0.11, 8, 6), 0, 0.42, 0), 0xffd24a, 0.8),
  ]);
  const crystal = tint(
    at(new THREE.OctahedronGeometry(0.32, 0), 0, 0, 0, 0, 0.5, 0, [1, 1.45, 1]),
    (p) => mixed(0x49c8ff, 0xd9fbff, 0.5 + p.y),
    0.9,
  );
  return [stone, stick, leaf, bloom, crystal];
}

export class AlfRig {
  readonly group = new THREE.Group();
  readonly works = new THREE.Group();
  x = 0;
  y = 0;
  z = 0;
  face = 0;
  private readonly skin = paint({}, { glow: true, rim: 0.55 });
  private readonly inner = new THREE.Group();
  readonly figure = new THREE.Group();
  private troll: ForestTroll | null = null;
  private walk = 0;
  private gaze = 0;
  private readonly cocoon: THREE.Mesh;
  private readonly carry: THREE.Mesh[];
  private readonly piles: THREE.InstancedMesh[];
  private shape = "";
  private built = "";
  private stride = 0;
  private jump = 0;
  private placed = false;
  /** Toppen av hvert byggverk i verden (for gnister når en ny bit kommer på plass). */
  readonly tops: THREE.Vector3[] = [];

  constructor(
    private readonly height: (x: number, z: number) => number,
    private readonly sites: readonly (readonly [number, number, number])[],
  ) {
    const shapes = pieceShapes();
    this.piles = shapes.map((g) => {
      const m = new THREE.InstancedMesh(g, this.skin, 140);
      m.count = 0;
      m.castShadow = true;
      m.receiveShadow = true;
      m.frustumCulled = false;
      this.works.add(m);
      return m;
    });
    this.carry = shapes.map((g) => {
      const m = new THREE.Mesh(g, this.skin);
      m.visible = false;
      m.scale.setScalar(0.51);
      this.inner.add(m);
      return m;
    });
    this.cocoon = new THREE.Mesh(
      tint(
        at(new THREE.SphereGeometry(0.5, 14, 12), 0, 0.62, 0, 0, 0, 0, [0.72, 1.2, 0.72]),
        (p) => mixed(0xf3e6c2, 0xc9b07a, 0.5 + 0.5 * Math.sin(p.y * 16 + Math.atan2(p.x, p.z) * 2)),
        0.25,
      ),
      this.skin,
    );
    this.cocoon.castShadow = true;
    this.cocoon.visible = false;
    this.group.add(this.figure);
    this.figure.add(this.inner, this.cocoon);
  }

  /** Bare form og farge bygges om. Vekst, minner og byggverk eies fortsatt av Alf. */
  private grow(s: AlfState) {
    this.troll?.dispose();
    const model = (this.troll = new ForestTroll(s));
    this.inner.add(model.root);
    this.figure.scale.setScalar(model.scale);
    this.carry.forEach((item) => item.position.set(0, model.hip + 0.61, 0.89 * model.hands));
  }

  /** Legger alle bitene han har bygget, der de står. */
  private stack(s: AlfState) {
    const count = KINDS.map(() => 0),
      m = new THREE.Matrix4(),
      q = new THREE.Quaternion(),
      e = new THREE.Euler(),
      v = new THREE.Vector3(),
      sc = new THREE.Vector3();
    this.tops.length = 0;
    for (const w of s.works) {
      const site = this.sites[w.site] ?? this.sites[0]!,
        base = this.height(site[0], site[1]) - 0.06,
        top = new THREE.Vector3(site[0], base + 0.4, site[1]);
      for (const p of piecesOf(w)) {
        const k = KINDS.indexOf(p.kind),
          pile = this.piles[k]!;
        if (count[k]! >= 140) continue;
        q.setFromEuler(e.set(0, p.rot, 0));
        pile.setMatrixAt(
          count[k]!++,
          m.compose(v.set(site[0] + p.x, base + p.y, site[1] + p.z), q, sc.setScalar(p.size)),
        );
        if (base + p.y > top.y) top.set(site[0] + p.x, base + p.y + p.size * 0.4, site[1] + p.z);
      }
      this.tops.push(top);
    }
    this.piles.forEach((pile, k) => {
      pile.count = count[k]!;
      pile.instanceMatrix.needsUpdate = true;
    });
  }

  hop() {
    this.jump = 1;
  }
  /** Hodehøyden hans i verden (for bobler og gnister). */
  get head() {
    return this.y + this.eyeLevel * this.figure.scale.y;
  }
  get eyeLevel() {
    return this.cocoon.visible ? 1.54 : (this.troll?.eyeY ?? 2.15);
  }
  get heightLocal() {
    return this.cocoon.visible ? 3.1 : (this.troll?.height ?? 3.44);
  }

  update(
    s: AlfState,
    t: number,
    dt: number,
    hero?: { x: number; z: number },
    portrait = false,
    reduced = false,
  ) {
    const shape = `${s.stage}|${s.hue}|${Object.values(s.gene).join()}`;
    if (shape !== this.shape) {
      this.shape = shape;
      this.grow(s);
    }
    const built = s.works.map((w) => `${w.seed}:${w.site}:${w.kinds}`).join("|");
    if (built !== this.built) {
      this.built = built;
      this.stack(s);
    }
    // Han går mykt dit hjernen har bestemt at han er.
    const dx = s.x - this.x,
      dz = s.z - this.z,
      d = Math.hypot(dx, dz),
      speed = (1 + s.gene.legs * 1.6) * 1.15;
    if (!this.placed || d > 14) {
      this.x = s.x;
      this.z = s.z;
      this.placed = true;
    } else if (d > 0.03) {
      const k = Math.min(1, (speed * dt) / d);
      this.x += dx * k;
      this.z += dz * k;
      let turn = Math.atan2(dx, dz) - this.face;
      turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      this.face += turn * Math.min(1, dt * 7);
    }
    const asleep = moodOf(s) === "sover",
      cocoon = s.cocoon > 0;
    const moving = d > 0.12 && !asleep && !cocoon;
    const near = hero && Math.hypot(hero.x - this.x, hero.z - this.z) < 5 + s.gene.eyes * 8;
    let look = 0;
    if (near && !asleep && !cocoon) {
      const turn = Math.atan2(hero.x - this.x, hero.z - this.z) - this.face;
      const angle = Math.atan2(Math.sin(turn), Math.cos(turn));
      if (!moving) this.face += angle * Math.min(1, dt * 4);
      look = Math.max(-1, Math.min(1, angle));
    }
    this.gaze += (look - this.gaze) * Math.min(1, dt * 7);
    this.y = this.height(this.x, this.z);
    this.jump = Math.max(0, this.jump - dt * 1.35);
    this.walk += ((moving ? 1 : 0) - this.walk) * Math.min(1, dt * 9);
    this.stride += dt * this.walk * speed * 4.6;
    this.group.position.set(this.x, this.y, this.z);
    this.group.rotation.y = this.face;
    this.inner.visible = !cocoon;
    this.cocoon.visible = cocoon;
    this.cocoon.scale.setScalar(2.56 * (1 + (reduced ? 0 : 0.04 * Math.sin(t * 2.6))));
    this.cocoon.rotation.y = reduced ? 0 : t * 0.2;
    const wave = reduced ? 0 : Math.sin(this.jump * Math.PI);
    this.inner.position.y = portrait || asleep ? 0 : wave * 0.56;
    this.troll!.pose(s, {
      time: t,
      stride: this.stride,
      walk: portrait ? 0 : this.walk,
      greeting: wave,
      gaze: portrait ? 0 : this.gaze,
      distant: !portrait && !!hero && Math.hypot(hero.x - this.x, hero.z - this.z) > 14,
      reduced,
    });
    this.carry.forEach((c, k) => {
      c.visible = !cocoon && !asleep && s.carry === k;
    });
  }

  dispose() {
    this.group.removeFromParent();
    this.works.removeFromParent();
    this.troll?.dispose();
    for (const p of this.piles) {
      p.geometry.dispose();
      p.dispose();
    }
    this.cocoon.geometry.dispose();
    this.skin.dispose();
  }
}
