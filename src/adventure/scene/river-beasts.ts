import * as T from "three";
import { Craft, brass, ink, ice, gold, violet, mint, type Point } from "./river-craft";
import { at, rng, paint } from "./kit";

const { PI, sin } = Math;
const plum = 0x5b327e,
  ivory = 0xffe2a4,
  red = 0xff4263,
  blue = 0x4460ac;
const sides = [-1, 1];

// Y is up, +Z faces the player. Each moving part is one coloured mesh.
function oval(
  b: Craft,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  l: number,
  c: number,
  glow = 0,
) {
  b.add(at(new T.SphereGeometry(1, 12, 8), x, y, z, 0, 0, 0, [w, h, l]), c, glow);
}
function eye(b: Craft, x: number, y: number, z: number, s: number, c: number, tilt = 0) {
  b.add(
    at(new T.SphereGeometry(1, 9, 6), x, y, z, 0, 0, tilt, [s * 1.21, s * 0.91, s * 0.67]),
    ink,
  );
  b.add(
    at(new T.SphereGeometry(1, 10, 6), x, y, z + s * 0.37, 0, 0, tilt, [
      s * 0.85,
      s * 0.63,
      s * 0.54,
    ]),
    c,
    1.7,
  );
  oval(b, x, y, z + s * 0.91, 0.15 * s, 0.46 * s, 0.11 * s, ink);
  oval(b, x - s * 0.27, y + s * 0.29, z + s * 0.9, s * 0.17, s * 0.17, s * 0.08, 0xffffff, 1);
}
function troll(b: Craft) {
  const skin = 0x43847b,
    moss = 0x67b250;
  oval(b, 0, 1.02, 0, 1.03, 1.06, 0.82, skin);
  oval(b, 0, 0.92, 0.4, 0.8, 0.83, 0.53, 0x95b06a);
  oval(b, 0, 2, 0.14, 1.11, 0.8, 0.97, skin);
  oval(b, 0, 1.58, 0.69, 0.77, 0.43, 0.51, 0x77a27d);
  oval(b, 0, 1.88, 1.1, 0.31, 0.19, 0.26, 0x306466);
  for (const s of sides) {
    b.rod([s * 0.8, 2.2, 0.1], [s * 1.56, 2.49, 0.04], 0.34, skin, 0, 0.01);
    b.ring(s * 1.23, 2.12, 0.07, 0.165, 0.044, gold, 0.4);
    oval(b, s * 0.56, 0.25, 0.18, 0.44, 0.28, 0.57, skin);
    b.rod([s * 0.84, 1.5, 0.12], [s * 1.36, 0.74, 0.55], 0.43, skin, 0, 0.36);
    oval(b, s * 1.36, 0.66, 0.57, 0.44, 0.48, 0.44, 0x376c66);
    b.round(s * 1.36, 0.89, 0.55, 0.48, 0.46, 0.15, brass, 0.36);
    eye(b, s * 0.43, 2.08, 1, 0.215, gold, s * 0.17);
    b.rod([s * 0.49, 1.45, 1.03], [s * 0.58, 1.87, 1.17], 0.117, ivory, 0.23, 0.02);
    for (let i = 0; i < 4; i++)
      b.gem(s * (0.22 + i * 0.25), 2.63 - 0.038 * i * i, 0.29, 0.39, 0.28, 0.53, moss, 0.09, 1);
  }
  for (const [x, y, s] of [
    [-0.41, 3.03, 0.7],
    [0.07, 2.84, 0.4],
    [0.69, 2.84, 0.54],
  ] as const) {
    b.round(x, y, 0.09, 0.13 * s, 0.21 * s, 0.76 * s, ivory);
    oval(b, x, y + 0.34 * s, 0.09, 0.56 * s, 0.28 * s, 0.56 * s, 0xfe7048, 0.37);
    oval(b, x - 0.08 * s, y + 0.54 * s, 0.35 * s, 0.12 * s, 0.085 * s, 0.12 * s, ivory, 1);
  }
}
function spider(b: Craft) {
  oval(b, 0, 1.36, -0.59, 1.07, 1.05, 1.35, plum);
  oval(b, 0, 1.13, 0.41, 0.89, 0.78, 0.93, 0x343062);
  for (const s of sides) {
    for (let i = 0; i < 4; i++) {
      const z = 1.1 - i * 0.69,
        bend: Point = [s * (1.31 + 0.25 * sin(i)), 1.92 + 0.34 * sin(i), z];
      b.rod([s * 0.52, 1.21, z * 0.54], bend, 0.19, plum, 0.18, 0.115);
      b.gem(...bend, 0.18, 0.18, 0.18, violet, 0.68);
      b.rod(bend, [bend[0] * 1.32, 0.09, z * 1.34], 0.16, 0x6645a7, 0.13, 0.02);
    }
    eye(b, s * 0.29, 1.32, 1.21, 0.242, 0xfa69fb, s * 0.21);
    eye(b, s * 0.65, 1.5, 0.93, 0.125, red);
    eye(b, s * 0.42, 1.76, 0.78, 0.117, red);
    b.rod([s * 0.38, 0.96, 1.12], [s * 0.24, 0.43, 1.34], 0.145, ivory, 0.3, 0.01);
  }
  b.gem(0, 1.83, 1.02, 0.102, 0.23, 0.11, violet, 1.3);
}
function bat(b: Craft) {
  oval(b, 0, 1.28, 0, 0.64, 0.98, 0.54, 0x414075);
  oval(b, 0, 1.94, 0, 0.86, 0.71, 0.74, plum);
  for (const s of sides) {
    b.rod([s * 0.52, 2.16, -0.01], [s * 0.93, 3.06, 0.13], 0.35, plum, 0.16, 0.03);
    b.rod([s * 0.53, 2.29, 0.19], [s * 0.89, 2.99, 0.25], 0.23, 0xf479a9, 0.28, 0.01);
    eye(b, s * 0.33, 2, 0.68, 0.222, 0xff9751, s * 0.22);
    b.rod([s * 0.2, 1.66, 0.7], [s * 0.19, 1.33, 0.78], 0.081, ivory, 0.4, 0.008);
    b.gem(s * 0.22, 0.48, 0.15, 0.17, 0.24, 0.21, brass);
  }
  b.gem(0, 1.78, 0.8, 0.21, 0.13, 0.14, 0xeb65a1, 0.14);
  b.ring(0, 1.2, 0, 0.65, 0.089, gold, 0.45, true);
}
function wolf(b: Craft) {
  oval(b, 0, 1, -0.36, 0.79, 0.86, 1.21, 0x33496c);
  oval(b, 0, 1.76, 0.36, 0.89, 0.84, 0.82, blue);
  oval(b, 0, 1.46, 1.04, 0.51, 0.32, 0.49, 0xb3cbde);
  oval(b, 0, 1.6, 1.45, 0.264, 0.16, 0.16, ink);
  for (const s of sides) {
    b.rod([s * 0.49, 2.17, 0.29], [s * 0.88, 2.97, 0.31], 0.38, blue, 0, 0.011);
    b.rod([s * 0.49, 2.25, 0.53], [s * 0.84, 2.93, 0.38], 0.255, ice, 0.27, 0.01);
    for (let i = 0; i < 5; i++)
      b.rod(
        [s * 0.54, 1.82 - i * 0.22, 0.57],
        [s * (1.22 - i * 0.121), 1.72 - i * 0.326, 0.79],
        0.314,
        i % 2 ? 0x72a3ce : 0xa8dceb,
        0.17,
        0.029,
      );
    for (const z of [-0.99, 0.47]) {
      b.rod([s * 0.51, 0.96, z], [s * 0.57, 0.13, z + 0.04], 0.29, blue, 0, 0.18);
      oval(b, s * 0.56, 0.16, z + 0.1, 0.27, 0.185, 0.32, 0x86bacc, 0.28);
    }
    eye(b, s * 0.347, 1.92, 1.07, 0.18, ice, s * 0.32);
  }
  b.gem(0, 2.25, 1, 0.126, 0.244, 0.073, ice, 1.6);
}
function knight(b: Craft) {
  const silver = 0x859ada;
  b.round(0, 1.01, 0, 0.47, 1, 1.93, 0x8f285d);
  b.round(0, 1.57, 0.18, 0.85, 0.54, 1.23, 0x354376, 0.12, 8);
  b.round(0, 2.64, 0.18, 0.65, 0.59, 1.12, silver, 0.1, 10);
  oval(b, 0, 3.13, 0.18, 0.666, 0.34, 0.65, silver, 0.1);
  b.box(0, 2.75, 0.76, 1.12, 0.28, 0.21, ink);
  b.box(0, 2.78, 0.9, 0.098, 1, 0.15, brass, 0.26);
  b.round(0, 3, 0.18, 0.71, 0.71, 0.13, brass, 0.28);
  for (const s of sides) {
    eye(b, s * 0.275, 2.75, 0.885, 0.144, red, 0.25 * s);
    for (let i = 1; i < 4; i++) b.box(s * i * 0.115, 2.4, 0.817, 0.041, 0.25, 0.083, ink);
    b.gem(s * 0.9, 1.98, 0.11, 0.57, 0.49, 0.58, silver, 0, 1);
    b.round(s * 0.9, 1.84, 0.11, 0.56, 0.61, 0.1, brass, 0.37);
    b.rod([s * 0.84, 1.88, 0.09], [s * 1.04, 1.23, 0.85], 0.26, blue, 0, 0.22);
    b.gem(s * 1.04, 1.23, 0.87, 0.28, 0.3, 0.27, ink, 0, 1);
  }
  b.box(1.04, 1.5, 0.99, 0.92, 0.15, 0.19, brass, 0, 0, 0.46);
  b.rod([1.04, 1.54, 0.99], [1.25, 3.73, 0.99], 0.22, ice, 0.92, 0.008, 4);
  b.add(at(new T.CylinderGeometry(0.74, 0.74, 0.18, 8), -1.07, 1.21, 1.15, PI / 2), blue);
  b.ring(-1.07, 1.21, 1.26, 0.76, 0.087, brass, 0.36, false, 8);
  b.gem(-1.07, 1.21, 1.26, 0.28, 0.47, 0.21, gold, 1.1);
  for (let i = 0; i < 8; i++)
    b.gem(0, 3.38 + 0.28 * sin(i * 0.57), 0.27 - i * 0.23, 0.13, 0.38, 0.21, 0xed3961, 0.33);
}
function spirit(b: Craft) {
  oval(b, 0, 1.38, 0, 0.55, 0.58, 0.55, 0x217d9b, 0.48);
  b.round(0, 0.76, 0, 0.32, 0.59, 0.79, 0x44cebe, 0.55, 8);
  b.gem(0, 0.45, 0, 0.29, 0.66, 0.31, ice, 0.87, 1);
  b.ring(0, 2.02, 0, 0.53, 0.042, gold, 1, true);
  b.gem(0, 2.16, 0, 0.1, 0.22, 0.1, gold, 1.5);
  for (const s of sides) {
    eye(b, 0.196 * s, 1.43, 0.5, 0.139, ice);
    for (let i = 0; i < 4; i++)
      b.rod(
        [s * 0.23, 1.07, 0.09],
        [s * (1.34 - i * 0.16), 1.86 - i * 0.39, -0.19],
        0.16,
        i % 2 ? mint : ice,
        0.78,
        0.02,
      );
  }
}
function serpent(b: Craft) {
  for (let i = 0; i < 14; i++) {
    const k = i / 14;
    const x = 0.3 * sin(k * PI * 3),
      y = 1.13 - 0.52 * sin(k * PI * 3);
    oval(b, x, y, -i * 0.5, 0.51 * (1 - k) + 0.1, 0.51 * (1 - k) + 0.1, 0.47, 0x158e9c, 0.22);
    b.gem(x, y + 0.62 * (1 - k), -i * 0.5, 0.12, 0.48 * (1 - k), 0.23, mint, 0.86);
  }
  oval(b, 0, 1.21, 0.48, 0.78, 0.71, 1, 0x236996, 0.38);
  oval(b, 0, 0.92, 1.29, 0.65, 0.35, 0.61, 0x91e3e1, 0.36);
  for (const s of sides) {
    eye(b, s * 0.47, 1.37, 1.08, 0.183, ice);
    b.rod([s * 0.56, 1.51, 0.39], [s * 1.09, 2.13, -0.1], 0.18, ivory, 0.6, 0.012);
    b.line(
      [
        [s * 0.31, 1.1, 1.78],
        [s * 1.04, 0.81, 1.6],
        [s * 1.81, 1.34, 1.3],
      ],
      0.038,
      gold,
      1,
    );
  }
}

export function riverBeasts(parent: T.Scene) {
  const material = paint({ side: T.DoubleSide }, { glow: true, rim: 0.95, fill: 0.36 });
  return [troll, spider, bat, wolf, knight, spirit, serpent].map((build, id) => {
    const body = new T.Group();
    parent.add(body);
    const b = new Craft(rng(34 + id));
    build(b);
    b.mesh(body, material);
    const wings: T.Mesh[] = [];
    if (id === 2)
      for (const s of sides) {
        const outline = new T.Shape();
        outline.moveTo(0, 0);
        outline.lineTo(1.25, 1.04);
        outline.lineTo(2.49, 0.44);
        outline.lineTo(2.94, -0.66);
        outline.quadraticCurveTo(2.17, -0.28, 1.96, -0.94);
        outline.quadraticCurveTo(1.2, -0.61, 1.05, -1.23);
        outline.lineTo(0, -0.67);
        b.add(new T.ShapeGeometry(outline), 0x7b3595, 0.29);
        for (const p of [
          [2.94, -0.66, 0],
          [1.96, -0.94, 0],
          [1.05, -1.23, 0],
        ] as Point[])
          b.rod([1.25, 1.04, 0], p, 0.067, 0xf675af, 0.41, 0.026);
        b.rod([0, 0, 0], [1.25, 1.04, 0], 0.13, plum, 0.2, 0.087);
        const wing = b.mesh(body, material);
        wing.scale.x = s;
        wing.position.set(s * 0.41, 1.76, -0.19);
        wings.push(wing);
      }
    return { body, wings };
  });
}
