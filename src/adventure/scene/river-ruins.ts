import * as T from "three";
import {
  GUARDS,
  freed,
  BINDING,
  riverFloor as H,
  riverX as X,
  riverWidth as W,
} from "@/lib/river-path";
import { at, rng, knightGeometry } from "./kit";
import { Craft, brass, ink, iron, gold, ice, violet, type Point } from "./river-craft";
const { sin, cos, PI } = Math;

const unit = 2.82;
const tile = (file: number, rank: number) =>
  new T.Vector3(1.1 + file * unit, 3.97, -130.36 - rank * unit);
function square(name: string) {
  return tile(name.charCodeAt(0) - 97, Number(name[1]) - 1);
}
export const monuments = {
  bishop: square(BINDING.bishop),
  knight: square(BINDING.knight),
  king: square(BINDING.king),
};
export const pinCenter = monuments.bishop.clone().lerp(monuments.king, 0.5);

// The three monuments sit on a diagonal of a sunken stone chessboard.
function monument(b: Craft, piece: keyof typeof monuments) {
  const c = piece === "bishop" ? 0xffddb5 : 0x394367;
  const { x, y, z } = monuments[piece];
  if (piece === "knight") {
    // Match the profile of the forest knight, facing the bishop.
    b.bits.push(at(knightGeometry(0x505b8a, brass, 0.22), x, y, z, 0, (-3 * PI) / 4, 0, 1.57));
    return;
  }
  b.round(x, y + 0.21, z, 1.12, 1.32, 0.42, c, 0, 12);
  b.round(x, y + 0.53, z, 0.89, 1.17, 0.24, brass, 0.19, 12);
  b.round(x, y + 1.41, z, 0.48, 0.83, 1.59, c, 0, 12);
  b.round(x, y + 2.28, z, 0.93, 0.68, 0.21, c, 0, 12);
  b.round(x, y + 2.46, z, 0.84, 0.89, 0.15, brass, 0.38);
  if (piece === "bishop") {
    b.gem(x, y + 3.44, z, 0.78, 1.17, 0.78, c, 0.12, 2);
    b.box(x - 0.34, y + 3.8, z + 0.57, 0.13, 1.18, 0.25, ink, -0.63);
    b.gem(x, y + 4.66, z, 0.213, 0.234, 0.213, gold, 1.87, 1);
  } else {
    b.round(x, y + 3.28, z, 1, 0.58, 1.55, c);
    b.round(x, y + 4.09, z, 1.05, 1, 0.22, brass, 0.29);
    b.box(x, y + 4.82, z, 0.29, 1.64, 0.31, brass, 0, 0, 0.46);
    b.box(x, y + 5.03, z, 1.12, 0.286, 0.32, gold, 0, 0, 0.42);
  }
}
export function ruins(scene: T.Scene, mat: T.Material) {
  const r = rng(122),
    b = new Craft(r);
  for (let k = 0; k < 8; k++)
    for (let l = 0; l < 8; l++) {
      const { x, z } = tile(k, l);
      b.box(x, 1.7, z, unit - 0.03, 4.48, unit - 0.03, (k + l) % 2 ? 0x9097ac : 0x424463);
    }
  monument(b, "bishop");
  monument(b, "knight");
  monument(b, "king");
  for (let i = 0; i < 25; i++) {
    const t = (i + 0.5) / 25;
    const { x, z } = monuments.bishop.clone().lerp(monuments.king, t);
    b.add(
      at(
        new T.TorusGeometry(0.276, 0.058, 4, 9),
        x,
        5.25 + 0.93 * (2 * t - 1) ** 2,
        z,
        i % 2 ? 0.9 : -0.3,
        -PI / 4,
        0,
        [1.32, 0.87, 1],
      ),
      0xff9842,
      0.66,
    );
  }
  // Braced stone arch, missing voussoirs and a broken ring at the centre.
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      if (i === 0 || (s > 0 && i < 3)) continue;
      const d = 130 + i * 6,
        x = X(d) + s * (W(d) + 0.49),
        y = H(d),
        n = i === 3 ? 9 : r.pick([2, 3, 5, 6]);
      b.round(x, (y - 1) / 2, -d, 1.68, 1.98, y + 1, iron);
      for (let j = 0; j < n; j++) {
        b.box(
          x,
          y + 0.38 + j * 0.76,
          -d,
          1.68,
          0.72,
          1.8,
          r.pick([0x434060, 0x60597e, 0x383b57]),
          0,
          r.range(-0.067, 0.067),
        );
        if (j % 3 === 0) b.box(x, y + 0.71 + j * 0.76, -d, 1.82, 0.08, 1.86, brass, 0, 0, 0.2);
      }
      b.box(x, y + n * 0.76 + 0.13, -d, 2.03, 0.32, 2, 0x675e7c);
      b.lamp(x, y + n * 0.76 + 0.72, -d, violet, 1.83);
    }
    for (let i = 0; i < 7; i++) {
      const a = (i + 0.53) * 0.188;
      b.box(X(148) + s * 5.46 * cos(a), 10.54 + 5.46 * sin(a), -148, 0.94, 0.96, 1.59, iron, s * a);
    }
    for (let d = 154; d < 169; d += 6) {
      const x = X(d) + s * (W(d) + 1.26),
        y = H(d);
      b.round(x, y / 2, -d, 1.08, 1.54, y + 0.22, iron);
      b.round(x, y + 1.96, -d, 0.72, 0.98, 4.1, 0x2b2c4b);
      b.round(x, y + 4.11, -d, 1.13, 0.79, 0.49, brass);
      b.round(x, y + 4.58, -d, 0.44, 0.67, 0.45, ink);
      b.gem(x, y + 5.32, -d, 0.43, 1.02, 0.44, gold, 1.83, 1);
      b.box(x, y + 2.17, -d + 0.93, 0.72, 2.81, 0.09, 0x912442);
      b.gem(x, y + 2.32, -d + 1, 0.21, 0.4, 0.09, brass, 0.53);
    }
  }
  b.gem(X(148), 14.63, -148, 0.87, 1.21, 0.87, ice, 0.95);
  b.ring(X(148), 14.63, -148, 1.67, 0.124, brass, 0.36);
  b.mesh(scene, mat, true);
  // Separate portcullis so the chains disappear when the golden portal opens.
  b.box(4, 10.68, -171.27, 8.55, 6.74, 0.53, ink);
  for (let i = 0; i < 18; i++) {
    const x = 0.19 + i * 0.448;
    b.box(x, 10.77, -170.9, 0.383, 6.52, 0.28, i % 2 ? 0x64364b : 0x452338);
    if (i % 3 === 0) b.box(x, 10.77, -170.64, 0.08, 6.51, 0.05, brass);
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i <= 24; i++) {
      const k = i / 24;
      b.add(
        at(
          new T.TorusGeometry(0.174, 0.051, 4, 9),
          4 + s * (k - 0.5) * 8.28,
          7.88 + 5.6 * k,
          -170.42,
          i % 2 ? 0.82 : -0.33,
          0,
          s * 0.59,
          [1.56, 1, 1],
        ),
        0xb27b4a,
        0.23,
      );
    }
    b.lamp(4 + s * 3.87, 10.45, -170.05, gold, 2.86);
  }
  b.ring(4, 10.59, -170.1, 1.12, 0.15, brass, 0.54, false, 26);
  b.gem(4, 10.59, -170.11, 0.89, 1.18, 0.36, 0x298fc2, 0.68, 1);
  // One gem for each broken chain.
  const gems = new T.InstancedMesh(
    new T.OctahedronGeometry(0.182),
    new T.MeshBasicMaterial(),
    GUARDS.length,
  );
  gems.name = "river-seals";
  const colors = [0x72ff99, 0xe689ff, 0xffae4a, 0x73eeff, 0xff658b];
  GUARDS.forEach((_, i) => {
    const a = PI * 0.34 * (i - 2),
      x = 4 + 1.12 * sin(a),
      y = 10.59 + 1.12 * cos(a);
    b.ring(x, y, -169.915, 0.216, 0.046, brass, 0.57);
    gems.setMatrixAt(i, new T.Matrix4().makeScale(0.94, 1.25, 0.7).setPosition(x, y, -169.85));
  });
  scene.add(gems);
  const door = b.mesh(scene, mat, true);
  let last = -1;
  return (mask: number, open = false) => {
    door.visible = gems.visible = !open;
    if (mask === last) return;
    last = mask;
    GUARDS.forEach((_, i) =>
      gems.setColorAt(i, new T.Color(freed(mask, i) ? colors[i]! : 0x332347)),
    );
    gems.instanceColor!.needsUpdate = true;
  };
}
export function storm(scene: T.Scene) {
  const b = new Craft(rng(15469));
  let p: Point = [-21, 43, -157];
  for (let i = 1; i <= 17; i++) {
    const q: Point = [-19 + b.r.range(-2.7, 2.7), 43 - 2.41 * i, -157];
    b.rod(p, q, 0.074, ice, 2.39);
    if (i % 4 === 0)
      b.line([q, [q[0] - 2, q[1] - 4, -157], [q[0] - 5, q[1] - 6, -157]], 0.045, violet, 1.68, 5);
    p = q;
  }
  const bolt = b.mesh(
    scene,
    new T.MeshBasicMaterial({ color: 0xbacbff, transparent: true, depthWrite: false }),
  );
  return (time: number, active: boolean) => {
    const flash = active ? Math.max(0, cos(time * 0.71)) ** 48 : 0;
    bolt.material.opacity = flash;
    bolt.visible = flash > 0.014;
    return flash;
  };
}
