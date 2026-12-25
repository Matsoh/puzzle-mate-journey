import * as T from "three";
import {
  PIER,
  riverFloor as H,
  riverX as X,
  riverWidth as W,
  clamp,
  smooth,
} from "@/lib/river-path";
import { at, merge, rng } from "./kit";
import { Craft, brass, ink, gold, ice, oak, iron, type Point } from "./river-craft";

const { sin } = Math;
// Knitted strips share the same edge samples, including at the steep descent.
// Stonework is built across the slope, not a stack of floating flat planks.
function strip(
  b: Craft,
  start: number,
  end: number,
  left: number,
  right: number,
  h: number,
  thick: number,
  c: number,
  light = 0,
) {
  const g = new T.BoxGeometry(1, 1, 1);
  const v = g.getAttribute("position");
  for (let k = 0; k < v.count; k++) {
    const d = v.getZ(k) > 0 ? start : end;
    v.setXYZ(
      k,
      X(d) + W(d) * (v.getX(k) < 0 ? left : right),
      H(d) + h + (v.getY(k) - 0.5) * thick,
      -d,
    );
  }
  g.computeVertexNormals();
  b.add(g, c, light);
}
function trailSection(b: Craft, from: number, to: number) {
  const { r } = b;
  const scale = from === 56 ? 0.38 : from === 14 || from === 109 ? 0.45 : 0.77;
  const count = Math.ceil((to - from) / scale);
  for (let j = 0; j < count; j++) {
    const d = from + ((to - from) * j) / count,
      next = from + ((to - from) * (j + 1)) / count;
    const plank = d < 31 || (d >= 56 && d < 76) || (d >= 109 && d < 129);
    const forest = d >= 31 && d < 56;
    const cave = d >= 76 && d < 109;
    const bridge = d >= 152;
    const x = X(d),
      y = H(d),
      w = W(d);
    if (plank) {
      strip(
        b,
        d + 0.009,
        next - 0.009,
        -1,
        1,
        0,
        0.21,
        r.pick([0x975741, 0x925443, 0x724042, 0x70403b, 0x533142]),
      );
      for (const side of [-1, 1]) {
        strip(b, d, next, side * 0.76 - 0.054, side * 0.76 + 0.054, -0.19, 0.24, oak);
        for (const k of [0.68, 0.9])
          b.round(x + side * w * k, y + 0.012, -d - 0.155, 0.033, 0.035, 0.027, 0x242131, 0, 5);
      }
    } else {
      strip(
        b,
        d,
        next,
        -1,
        1,
        -0.035,
        bridge ? 0.59 : 3.95,
        forest ? 0x204c4a : cave ? 0x183e57 : 0x323448,
      );
      const pieces = bridge ? 4 : 6;
      for (let k = 0; k < pieces; k++) {
        const left = -1 + (2 * k) / pieces;
        const color = forest
          ? r.pick([0x325356, 0x305950, 0x2d524e])
          : cave
            ? r.pick([0x24626e, 0x244564, 0x264167])
            : r.pick([0x666288, 0x545679, 0x393d65, 0x495573]);
        strip(b, d + 0.01, next - 0.01, left + 0.003, left + 2 / pieces - 0.003, 0, 0.1, color);
      }
      if (forest) {
        const center = sin(d * 0.74) * 0.54;
        b.add(
          at(new T.CylinderGeometry(1, 1, 0.08, 7), x + center, y, -d, 0, r.range(-0.2, 0.2), 0, [
            r.range(0.8, 1.4),
            1,
            0.43,
          ]),
          0x758583,
        );
      }
      if (bridge)
        for (const side of [-1, 1]) {
          strip(b, d, next, side * 0.82 - 0.014, side * 0.82 + 0.014, 0.01, 0.024, brass, 0.18);
          strip(b, d, next, side * 0.976 - 0.034, side * 0.976 + 0.034, 0.12, 0.35, iron);
        }
    }
    // Amber and cyan trail markers.
    if (j % 5 === 1)
      for (const s of [-1, 1]) {
        b.gem(x + s * w * 0.84, y + 0.071, -d, 0.083, 0.066, 0.122, cave ? ice : gold, 0.96);
      }
  }
}
export function trail(scene: T.Scene, mat: T.Material) {
  const b = new Craft(rng(981));
  const stones: T.BufferGeometry[] = [];
  for (let j = 0; j < 12; j++) {
    const d = 1.6 + (j + 0.5) * (12.4 / 12);
    strip(b, d - 0.51, d + 0.51, -1, 1, 0, 0.41, 0x455477);
    strip(b, d - 0.45, d + 0.45, -0.93, 0.93, 0.028, 0.05, 0x243656);
    for (const side of [-1, 1]) {
      strip(
        b,
        d - 0.45,
        d + 0.45,
        side * 0.91 - 0.017,
        side * 0.91 + 0.017,
        0.049,
        0.031,
        ice,
        0.67,
      );
      b.rod(
        [X(d), H(d) + 0.059, -d - 0.22],
        [X(d) + side * 0.25, H(d) + 0.059, -d + 0.13],
        0.034,
        ice,
        1.1,
      );
    }
    stones.push(b.geometry());
  }
  // All twelve stones move once. Upload one strip during the reveal and
  // leave the vertex buffer untouched for the rest of the journey.
  const spans = stones.map((g) => g.getAttribute("position").count);
  const bridge = new T.Mesh(merge(stones), mat);
  scene.add(bridge);
  const vertices = bridge.geometry.getAttribute("position"),
    rest = vertices.clone();
  let last = -1;
  for (const [a, z] of [
    [14, 31],
    [31, 56],
    [56, 76],
    [76, 109],
    [109, 129],
    [129, 152],
    [152, 170.8],
  ] as const) {
    if (a === 152) {
      trailSection(b, 152, 153.4);
      trailSection(b, 158.6, z);
    } else if (a === 56) {
      trailSection(b, 56, 66.5);
      trailSection(b, 75.5, 76);
    } else trailSection(b, a, z);
    const rope = a === 56,
      pier = a === 14 || a === 109,
      castle = a === 152;
    if (rope || pier || castle)
      for (const s of [-1, 1]) {
        const edge = (d: number, height: number): Point => [
          X(d) + s * (W(d) - 0.1),
          H(d) + height,
          -d,
        ];
        const step = rope ? 2 : castle ? 3 : 4;
        for (let d = a, i = 0; d <= z; d += step, i++) {
          const [x, y, depth] = edge(d, 0);
          const h = rope ? 1.21 : castle ? 1.66 : 1;
          const width = rope ? 0.088 : castle ? 0.25 : 0.16;
          const low = rope ? -0.28 : -y - 0.2;
          b.round(
            x,
            y + (low + h) * 0.5,
            depth,
            width,
            width * 1.16,
            h - low,
            castle ? iron : oak,
            0,
            7,
          );
          b.round(x, y + h - 0.13, depth, width * 1.23, width * 1.25, 0.156, brass);
          if (i % 2 === 0 || castle)
            b.lamp(
              x,
              y + h + 0.23,
              depth,
              castle ? 0xff622b : rope ? ice : gold,
              castle ? 1.44 : 1,
            );
          if (d + step <= z && (rope || castle)) {
            for (const level of [h - 0.15, 0.16])
              b.line(
                [edge(d, level), edge(d + step / 2, level - 0.06), edge(d + step, level)],
                rope ? 0.056 : 0.087,
                rope ? 0x92604a : brass,
                0.02,
                6,
              );
          }
        }
      }
    b.mesh(scene, mat);
  }
  trailSection(b, 153.4, 158.6);
  const floor = b.mesh(scene, mat);
  const gaps = [66.5, 69.5, 72.5].map((d) => {
    trailSection(b, d, d + 3);
    return b.mesh(scene, mat);
  });
  return (v: number, mask = 7, dt = 0.05, sink = false) => {
    floor.position.y = Math.max(-6, Math.min(0, floor.position.y + (sink ? -1 : 1) * dt * 6));
    gaps.forEach((m, i) => {
      const built = (mask & (1 << i)) !== 0;
      m.position.y = built ? Math.min(0, m.position.y + dt * 7) : -3.6;
      m.visible = built;
    });
    if (last === v) return;
    last = v;
    bridge.visible = v > 0;
    let n = 0;
    spans.forEach((count, i) => {
      const shift = -1.9 * (1 - smooth(clamp(v * 1.95 - i * 0.085)));
      for (let j = 0; j < count; j++, n++) vertices.setY(n, rest.getY(n) + shift);
    });
    vertices.needsUpdate = true;
  };
}
