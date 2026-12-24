import * as T from "three";
import { at, rng } from "./kit";
import { Craft, brass, ink, oak, gold, ice, type Point } from "./river-craft";

const { PI, cos, sin } = Math;

// A tilted row of old boathouses. Build in house coordinates so that each
// roof, window, timber and lantern leans with the sinking foundation.
function house(b: Craft, w: number, h: number, l: number, roof: number, bell: boolean) {
  const wood = b.r.pick([0x935244, 0x475572, 0x406060, 0x87454c]);
  const pine = 0x351f31;
  b.box(0, h / 2, 0, w - 0.03, h, l - 0.03, pine);
  for (let i = 0; i < 10; i++) {
    b.box(0, (h * (i + 0.5)) / 10, 0, w, h * 0.096, l, wood);
  }
  const z = l * 0.5;
  for (const s of [-1, 1]) {
    for (const k of [-1, 1]) {
      b.box(s * w * 0.48, h * 0.42, k * z, 0.24, h + 2, 0.24, pine);
      b.box(s * w * 0.48, h * 0.71, k * z, 0.28, 0.14, 0.28, brass);
    }
    b.box(0, h * 0.91, s * z, w + 0.52, 0.26, 0.29, pine);
    b.box(0, h * 0.28, s * z, w + 0.32, 0.24, 0.27, pine);
    b.rod([s * w * 0.47, h * 0.27, z + 0.13], [s * w * 0.24, h * 0.06, z + 0.13], 0.09, pine);
    const a = 0.537;
    for (let i = 0; i < 7; i++) {
      const t = (i + 0.5) / 7;
      b.box(
        s * w * 0.572 * t,
        h + w * 0.33 * (1 - t),
        0,
        w * 0.137,
        0.19,
        l + 0.94,
        i % 2 ? roof : b.r.pick([0x2e375b, 0x344664, roof]),
        -s * a,
      );
    }
    b.box(s * w * 0.29, h + w * 0.165, z + 0.49, w * 0.693, 0.25, 0.24, pine, -s * a);
    b.box(s * w * 0.29, h + w * 0.165, z + 0.63, w * 0.69, 0.071, 0.04, brass, -s * a);
  }
  const gable = new T.Shape();
  gable.moveTo(-w * 0.55, 0);
  gable.lineTo(w * 0.55, 0);
  gable.lineTo(0, w * 0.33);
  gable.closePath();
  b.add(new T.ExtrudeGeometry(gable, { depth: l, bevelEnabled: false }).translate(0, h, -z), wood);
  b.box(0, h + 0.35 * w, 0, 0.22, 0.21, l + 1.35, pine);
  b.box(0, h * 0.96, z + 0.08, w, 0.23, 0.21, pine);
  // Leaded windows, dark shutters and a circular attic light.
  const pane = (x: number, y: number, depth: number, side: boolean) => {
    const panel = (
      dx: number,
      dy: number,
      width: number,
      height: number,
      thick: number,
      c: number,
      offset: number,
      lit = 0,
    ) =>
      b.box(
        x + (side ? offset : dx),
        y + dy,
        depth + (side ? dx : offset),
        side ? thick : width,
        height,
        side ? width : thick,
        c,
        0,
        0,
        lit,
      );
    panel(0, 0, 1.11, 1.34, 0.13, pine, 0.024);
    panel(0, 0, 0.88, 1.11, 0.08, b.r.pick([0xff8035, 0xffb653, 0x7bcbd3]), 0.12, 1.06);
    panel(0, 0, 0.06, 1.16, 0.085, pine, 0.18);
    panel(0, 0.073, 1.04, 0.08, 0.08, pine, 0.18);
    panel(0, -0.67, 1.36, 0.14, 0.33, oak, 0.16);
  };
  for (const s of [-1, 1]) pane(s * w * 0.247, h * 0.56, z, false);
  for (const a of [-0.44, 0.41]) pane(w / 2, h * 0.56, a * z, true);
  b.ring(0, h + w * 0.116, z + 0.111, 0.39, 0.097, brass, 0.1);
  b.add(new T.CircleGeometry(0.37, 14).translate(0, h + w * 0.116, z + 0.106), gold, 1.49);
  b.box(0, h + w * 0.116, z + 0.17, 0.055, 0.74, 0.07, pine);
  b.box(0, h + w * 0.116, z + 0.17, 0.74, 0.055, 0.07, pine);
  b.box(w * 0.29, h + 0.88, -0.65, 0.65, 2.25, 0.75, 0x62536b);
  b.box(w * 0.29, h + 2, -0.65, 0.86, 0.24, 0.97, ink);
  if (bell) {
    const sky = h + w * 0.32;
    for (const s of [-1, 1])
      for (const k of [-1, 1]) b.box(s * 0.76, sky + 0.79, k * 0.76, 0.147, 2.23, 0.147, pine);
    b.round(0, sky + 0.71, 0, 0.32, 0.66, 0.85, brass, 0.28);
    b.gem(0, sky + 0.22, 0, 0.16, 0.2, 0.16, gold, 1.67);
    b.round(0, sky + 3.35, 0, 0.04, 1.66, 3.43, roof, 0, 6);
    b.gem(0, sky + 5.13, 0, 0.14, 0.3, 0.14, ice, 1);
  }
}

export function harbour(scene: T.Scene, mat: T.Material) {
  const b = new Craft(rng(12397));
  for (const [x, z, y, w, h, l, turn, lean, roof, bell] of [
    [13.6, -20, -0.85, 4.5, 4.86, 5, -1.13, 0.126, 0x295472, false],
    [14, -29, -1.5, 5.4, 6, 5.47, -0.76, -0.151, 0x433c74, true],
    [-6.65, -18, -2.4, 5.42, 4.59, 4, 0.86, 0.31, 0x294767, false],
    [-4.27, -28, -1.94, 4.8, 4.65, 5.4, 0.53, -0.162, 0x653951, false],
    [10.4, -34, -2.64, 4.35, 5.4, 4.9, -0.18, 0.22, 0x5f4577, false],
  ] as const) {
    const local = new Craft(b.r);
    house(local, w, h, l, roof, bell);
    const g = local.geometry().rotateZ(lean).rotateY(turn).translate(x, y, z);
    b.bits.push(g);
  }
  // Moorings, a fishing net and its floats.
  for (let j = 0; j < 11; j++) {
    const x = 1.52 - 0.34 * j;
    b.box(x, 0.53, -23.3, 0.32, 0.13, 2.23, oak, b.r.range(-0.04, 0.04));
    if (j % 5 === 0) for (const k of [-1, 1]) b.round(x, 0.31, -23.3 + k, 0.083, 0.14, 1.5, oak);
  }
  for (const x of [1.87, 10.66]) {
    b.round(x, 3.71, -23, 0.116, 0.18, 6.64, oak);
    b.round(x, 6.74, -23, 0.17, 0.17, 0.26, brass);
    b.lamp(x, 7.32, -23, gold, 1.37);
  }
  const line = (t: number, k: number): Point => [
    1.87 + 8.79 * t,
    6.68 - 0.94 * sin(t * PI) - k,
    -23 + 0.14 * sin(t * 8),
  ];
  b.line([line(0, 0), line(0.5, 0), line(1, 0)], 0.049, ink);
  for (let i = 1; i < 14; i++) {
    const [x, y, z] = line(i / 14, 0);
    b.gem(x, y, z, 0.088, 0.139, 0.088, i % 3 ? gold : ice, 1.43);
    if (i % 3 === 1)
      b.add(
        new T.ConeGeometry(0.229, 0.57, 3).rotateZ(PI).translate(x, y - 0.31, z),
        i % 2 ? 0x9b2942 : 0x237874,
        0.29,
      );
  }
  for (let i = 0; i < 9; i++)
    for (const side of [-1, 1]) {
      const t = i / 49;
      b.rod(line(t, 0.05), line(t + side * 0.048, 0.85), 0.014, brass);
    }
  for (const d of [18, 26, 28]) {
    const x = d === 18 ? 9.85 : d === 26 ? 2.56 : 9.46;
    b.round(x, 1.65, -d, 0.41, 0.43, 1.1, oak);
    for (const y of [1.29, 1.97]) b.round(x, y, -d, 0.454, 0.454, 0.089, brass);
  }
  b.mesh(scene, mat, true);
  const boat = new Craft(b.r);
  for (const s of [-1, 1]) {
    const rail: Point[] = [
      [0, 0.75, -2.45],
      [s * 0.83, 0.48, -0.53],
      [s * 0.82, 0.48, 1.18],
      [s * 0.53, 0.61, 2],
    ];
    boat.line(rail, 0.104, brass);
    for (let i = 0; i < 3; i++) {
      const a = rail[i]!,
        q = rail[i + 1]!;
      boat.rod([a[0], a[1] - 0.285, a[2]], [q[0], q[1] - 0.285, q[2]], 0.31, oak);
    }
  }
  boat.gem(0, 0.12, 0, 0.95, 0.31, 2.32, oak, 0, 1);
  boat.rod([0, 0.2, 0.13], [0, 4.3, 0.13], 0.06, oak);
  boat.box(0, 0.56, 0.84, 1.54, 0.11, 0.42, 0xa96945);
  boat.lamp(0, 1, -2.33);
  const sail = new T.PlaneGeometry(1.96, 3.04, 4, 4),
    pos = sail.getAttribute("position");
  for (let i = 0; i < pos.count; i++) {
    const t = pos.getY(i) / 3.04 + 0.5;
    pos.setXYZ(i, 0.07 + 0.47 * sin(PI * t), 1 + t * 3.04, (pos.getX(i) - 1.04) * (1 - t * 0.82));
  }
  sail.computeVertexNormals();
  boat.add(sail, 0xcb9271);
  const skiff = boat.mesh(scene, mat, true);
  return (t: number) => {
    skiff.position.set(-1.4, 0.05 + 0.066 * sin(t * 1.42), -17.5);
    skiff.rotation.set(0.048 * sin(t), -0.62, 0.064 * cos(1.42 * t));
  };
}
