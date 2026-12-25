import * as T from "three";
import type { RiverJourney } from "@/lib/river";
import { riverFloor as H, riverX as X, riverWidth as W } from "@/lib/river-path";
import { hasRune } from "@/lib/river-quests";
import { riverGems, rapids, alcoves, poison } from "@/lib/vargoth";
import { Craft, brass, gold, ice, ink, oak } from "./river-craft";
import { paint, rng } from "./kit";
import { makeDragon } from "./vargoth";

export function riverLoot(scene: T.Scene) {
  const b = new Craft(rng(821)),
    mat = paint({ side: T.DoubleSide }, { glow: true, rim: 0.4, fill: 0.23 });
  const pose = new T.Object3D();
  b.gem(0, 0, 0, 0.155, 0.23, 0.155, 0x68fff1, 1.53, 1);
  b.ring(0, 0, 0, 0.261, 0.022, gold, 1.15);
  const gems = new T.InstancedMesh(b.geometry(), mat, riverGems.length);
  gems.frustumCulled = false;
  scene.add(gems);
  // The cave floor is flooded. The current and the rocks use the collision profile.
  for (let d = 78; d < 105; d += 0.25) {
    const z = d + 0.125;
    b.box(
      X(z),
      H(z) + 0.031,
      -z,
      2 * W(z),
      0.075,
      0.33,
      d % 1 === 0 ? 0x266b8b : 0x154c6c,
      0,
      0,
      0.18,
    );
    for (let k = 0; k < 2; k++)
      b.box(
        X(z) + b.r.range(-0.87, 0.87) * W(z),
        H(z) + 0.091,
        -z,
        0.026,
        0.022,
        b.r.range(0.12, 0.63),
        ice,
        0,
        0,
        0.55,
      );
  }
  for (const c of alcoves) {
    const x = X(c.d) + c.side * 2.88,
      y = H(c.d);
    for (let i = -3; i <= 3; i++)
      b.box(x, y + 0.18, -c.d + i * 0.32, 1.44, 0.18, 0.31, i % 2 ? oak : 0x885631);
    for (const k of [-1, 1]) b.lamp(x + c.side * 0.64, y + 1.08, -c.d + k * 0.94, gold, 1.53);
  }
  for (const r of rapids) {
    const x = X(r.d) + 1.46 * r.side,
      y = H(r.d);
    b.gem(x, y + 0.28, -r.d, 0.68, 0.81, 0.73, ink, 0.02, 1);
    b.ring(x, y + 0.18, -r.d, 0.71, 0.044, ice, 0.93, true);
    b.gem(x, y + 0.97, -r.d, 0.106, 0.22, 0.1, 0xff5a36, 1.6);
  }
  b.mesh(scene, mat);
  for (let i = -5; i <= 5; i++) {
    const k = i / 5,
      w = 0.67 - 0.45 * k * k;
    b.box(0, 0.16 * k * k, -1.23 * k, w * 2, 0.21, 0.267, i % 2 ? 0x995a38 : oak);
    for (const s of [-1, 1]) {
      b.box(s * w, 0.18 + 0.18 * k * k, -1.23 * k, 0.137, 0.43, 0.3, oak);
      b.box(s * w, 0.4 + 0.18 * k * k, -1.23 * k, 0.155, 0.045, 0.29, brass);
    }
  }
  b.lamp(0, 0.61, -1.21, gold, 1.11);
  const boat = b.mesh(scene, mat);
  for (const p of poison) {
    const x = X(p.d) + p.side * 0.61,
      y = H(p.d);
    for (let k = 0; k < 14; k++) {
      const r = b.r.range(0.026, 0.114);
      b.gem(
        x + 0.69 * Math.sin(2.3 * k),
        y + 0.15 + 0.23 * Math.cos(k) ** 2,
        -p.d + 0.42 * Math.sin(k),
        r,
        r,
        r,
        0xaaee33,
        1,
      );
    }
    b.round(x, y + 0.05, -p.d, 0.87, 0.95, 0.045, 0x6caa22, 0.58, 16);
    b.ring(x, y + 0.09, -p.d, 0.89, 0.025, 0xcdff56, 1, true);
  }
  const puddles = b.mesh(scene, mat);
  // Spider silk wound around the little king, behind the encounter.
  for (let i = 0; i < 13; i++) {
    const k = i / 12;
    b.ring(0, k * 1.05, 0, 0.27 + 0.23 * Math.sin(k * Math.PI), 0.044, 0xd4c8ff, 0.79, true);
  }
  for (const s of [-1, 1]) b.rod([0, 0.91, 0], [s * 4.5, 3.32, 0], 0.032, 0xcfb6ff, 1);
  const web = b.mesh(scene, mat);
  b.gem(0, 0, 0, 0.31, 0.46, 0.31, 0x2bb7b2, 0.38, 1);
  b.ring(0, 0.04, 0, 0.324, 0.033, brass, 0.81, true);
  const egg = b.mesh(scene, mat);
  const baby = makeDragon(scene, mat);
  baby.root.name = "Drageungen";
  baby.root.scale.setScalar(0.165);
  baby.spine.visible = false;
  baby.jaw.rotation.x = 0.25;
  return (j: RiverJourney, t: number, pet: T.Mesh) => {
    const d = j.depth,
      h = j.hero;
    let count = 0;
    for (const g of riverGems) {
      if (
        Math.abs(d - g.d) > 21 ||
        j.progress?.finds?.[g.id] ||
        j.dragon ||
        (g.d >= 66.5 &&
          g.d < 75.5 &&
          j.progress &&
          !j.peaceful &&
          !hasRune(j.progress, 2 + Math.floor((g.d - 66.5) / 3)))
      )
        continue;
      pose.position.set(g.x, H(g.d) + 0.72 + 0.13 * Math.sin(2.1 * t + g.d), -g.d);
      pose.rotation.y = t * 1.68 + 0.56 * g.d;
      pose.updateMatrix();
      gems.setMatrixAt(count++, pose.matrix);
    }
    gems.count = count;
    gems.instanceMatrix.needsUpdate = true;
    puddles.visible = !j.peaceful && !j.sunny;
    boat.visible = j.boating;
    boat.position.set(h.x - (j.moored?.side ?? 0) * 1.41, H(d) + 0.2, h.z);
    boat.rotation.set(0.032 * Math.sin(t * 1.6), -0.08 * h.vx, 0.059 * Math.sin(t * 2));
    web.visible = j.captive;
    pet.visible = !j.dragon;
    if (j.captive) {
      web.position.set(X(49), H(49) + 1.29 + 0.15 * Math.sin(t * 2), -49);
      pet.position.copy(web.position);
      pet.position.y += 0.44;
      pet.rotation.y = 0.15 * Math.sin(t * 2);
    }
    egg.visible = j.sunny && !j.petDragon;
    baby.root.visible = j.petDragon;
    const friend = j.petDragon ? baby.root : egg;
    friend.position.set(h.x + 1.12, H(d) + 1.04 + Math.sin(t * 3) * 0.18, h.z + 0.59);
    friend.rotation.y = Math.PI + 0.31 * Math.cos(t * 1.57);
  };
}
