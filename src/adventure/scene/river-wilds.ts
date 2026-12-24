import * as T from "three";
import { riverFloor as H, riverX as X, riverWidth as W } from "@/lib/river-path";
import { at, lump, rng } from "./kit";
import { Craft, ice, mint, violet, gold, ink, type Point } from "./river-craft";
const { PI, sin, cos } = Math;

// The silvery willow and the dead swamp tree share a crooked skeleton.
function willow(b: Craft, x: number, y: number, z: number, h: number, dead: boolean) {
  const r = b.r,
    bark = dead ? 0x423048 : 0x4b304c,
    side = x > X(-z) ? 1 : -1;
  const trunk: Point[] = [
    [x, y - 1, z],
    [x - 0.28 * side, y + 0.22 * h, z + 0.18],
    [x + 0.2 * side, y + 0.42 * h, z - 0.32],
    [x - 0.44 * side, y + 0.64 * h, z],
    [x + 0.21 * side, y + 0.87 * h, z],
  ];
  for (let i = 0; i < 4; i++)
    b.rod(trunk[i]!, trunk[i + 1]!, h * (0.112 - 0.023 * i), bark, 0, h * (0.091 - 0.023 * i), 8);
  for (let j = 0; j < 6; j++) {
    const a = j * 2.4;
    const root: Point = [x + cos(a) * 1.63, y - 0.33, z + sin(a) * 1.5];
    b.rod([x, y + 1.39, z], root, 0.42, bark, 0, 0.075);
    const dx = cos(a) * h * (dead ? 0.31 : 0.23);
    const tip: Point = [x + dx, y + h * (0.69 + j * 0.051), z + h * 0.25 * sin(a)];
    const elbow: Point = [x + dx * 0.69, tip[1] - 1.26, tip[2] - 0.2];
    b.rod(trunk[2 + (j % 2)]!, elbow, 0.275, bark, 0, 0.17);
    b.rod(elbow, tip, 0.166, bark, 0, 0.066);
    if (dead) {
      b.rod(elbow, [elbow[0] - 0.46, elbow[1] + 0.69, elbow[2] + 0.58], 0.126, bark, 0, 0.023);
      if (j % 2 === 0)
        b.line(
          [tip, [tip[0] + 0.2, tip[1] - 1, tip[2]], [tip[0] - 0.3, tip[1] - 1.68, tip[2]]],
          0.038,
          0x598767,
          0.08,
          6,
        );
      continue;
    }
    const c = r.pick([0x12656a, 0x305587, 0x45388b, 0x137a73]);
    b.gem(...tip, 1.96, 1.05, 1.77, c, 0.09, 1);
    for (let k = 0; k < 7; k++) {
      const t = (k * PI * 2) / 7;
      const p: Point = [tip[0] + 1.46 * cos(t), tip[1], tip[2] + 1.3 * sin(t)];
      const len = r.range(1.1, 2.8);
      const q: Point = [p[0] + 0.25 * sin(k), p[1] - len, p[2] + 0.22];
      b.rod(p, q, 0.131, c, 0.15, 0.012, 4);
      if (k % 2) b.gem(...q, 0.067, 0.171, 0.067, r.pick([ice, mint, violet]), 1.22);
    }
  }
}
function tuft(b: Craft, x: number, y: number, z: number, c: number) {
  for (let k = 0; k < 5; k++) {
    const a = k * 2.41;
    b.rod(
      [x, y - 0.04, z],
      [x + 0.29 * cos(a), y + b.r.range(0.21, 0.74), z + 0.29 * sin(a)],
      0.092,
      c,
      0.22,
      0.008,
      4,
    );
  }
}
function flower(b: Craft, x: number, y: number, z: number, c: number) {
  for (let k = 0; k < 5; k++) {
    const a = k * PI * 0.4;
    b.gem(x + 0.149 * cos(a), y + 0.079, z + 0.149 * sin(a), 0.109, 0.146, 0.109, c, 0.53);
  }
  b.gem(x, y + 0.143, z, 0.106, 0.116, 0.106, gold, 1.29);
}

export function wilds(scene: T.Scene, mat: T.Material) {
  const r = rng(33971),
    b = new Craft(r);
  const eyes: T.BufferGeometry[] = [];
  for (const dead of [false, true]) {
    for (const s of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        const d = (dead ? 109 : 32) + i * (dead ? 3.1 : 4.1) + (s === 1 ? 1.45 : 0);
        const x = X(d) + s * (W(d) + (dead ? r.range(1.4, 3.4) : 1.07)),
          y = dead ? 0.21 : H(d);
        b.add(
          at(lump(r, 1, 0.19), x, -0.62, -d, 0, 0, 0, [dead ? 2.4 : 3.3, y + 0.78, 3]),
          dead ? 0x163f4b : 0x1f555c,
        );
        if (dead || i % 2 === 0)
          willow(b, x, y, -d, r.range(dead ? 4.3 : 7, dead ? 7.1 : 10.7), dead);
        if (i === 2 || i === 4) {
          // A hooded face inside a hollow, only its eyes catch the light.
          b.gem(x, y + 0.58, -d + 1.1, 0.664, 0.82, 0.51, 0x100e22);
          for (const k of [-1, 1])
            eyes.push(
              at(
                new T.IcosahedronGeometry(1),
                x + k * 0.205,
                y + 0.7,
                -d + 1.62,
                0,
                0,
                k * 0.28,
                [0.153, 0.064, 0.063],
              ),
            );
        }
      }
      for (let j = 0; j < 38; j++) {
        const d = dead ? r.range(109, 129) : r.range(32, 55);
        const x = X(d) + s * (W(d) + r.range(dead ? 0.29 : -0.84, dead ? 6.84 : 0)),
          y = dead ? 0.044 : H(d) + 0.02;
        if (dead) {
          const size = r.range(0.26, 0.84);
          b.round(
            x,
            y,
            -d,
            size,
            size * 0.89,
            0.049,
            r.pick([0x267459, 0x266556, 0x31747a]),
            0.072,
            9,
          );
          if (j % 3 === 0) flower(b, x, y, -d, j % 2 ? 0xff6fa7 : violet);
          if (j % 4 === 0) tuft(b, x, y, -d, 0x278b7d);
        } else {
          tuft(b, x, y, -d, 0x24a19d);
          if (j % 4 === 0) flower(b, x, y, -d, j % 3 ? ice : violet);
          else if (j % 2 === 0) {
            b.round(x, y + 0.264, -d, 0.052, 0.096, 0.62, 0x87a9b2, 0.13, 5);
            b.gem(x, y + 0.53, -d, 0.315, 0.21, 0.31, r.pick([ice, mint, 0xec79ce]), 0.92, 1);
          }
        }
      }
    }
    b.mesh(scene, mat, true);
  }
  const stare = new Craft(r);
  eyes.forEach((g) => stare.add(g, 0xff792b, 2));
  const watchers = stare.mesh(scene, mat);
  return (t: number) => {
    watchers.visible = sin(t * 1.81) < 0.982;
  };
}

export function grotto(scene: T.Scene, mat: T.Material) {
  const r = rng(608),
    b = new Craft(r);
  // An oval pocket under the falls, with fluted rock, giant crystals and air bubbles.
  for (let j = 0; j < 20; j++) {
    const d = 77 + 1.68 * j,
      y = H(d),
      x = X(d);
    for (const s of [-1, 1]) {
      const edge = x + s * (W(d) + 1.7);
      b.gem(edge, y + 1.62, -d, 2.31, 4.46, 2.3, r.pick([0x193a55, 0x225467, 0x333161]), 0.016, 1);
      for (let k = 0; k < 4; k++) {
        const a = edge - s * r.range(1.37, 2.46),
          z = -d + r.range(-0.6, 0.6),
          h = r.range(0.47, 2.68);
        const color = r.pick([0x0ba8c1, 0x0980af, violet, ice]);
        b.rod([a, y - 0.26, z], [a + s * 0.32, y + h, z], h * 0.13, color, 0.37, h * 0.072, 5);
        b.rod(
          [a + s * 0.32, y + h, z],
          [a + s * 0.39, y + h * 1.24, z],
          h * 0.077,
          color,
          1,
          0.007,
          5,
        );
      }
      if (j > 4 && j < 15) {
        b.gem(x + s * 3.62, y + 6.04, -d, 3.29, 1.81, 2.39, 0x203751, 0, 1);
        b.rod(
          [x + s * 2.61, y + 5.33, -d],
          [x + s * 2.67, y + r.range(4, 4.88), -d],
          0.4,
          0x285571,
          0.12,
          0.016,
        );
      }
    }
  }
  b.mesh(scene, mat);
  const school = new Craft(r);
  for (let j = 0; j < 19; j++) {
    const x = r.range(-4.68, 4.68),
      y = r.range(-0.32, 0.95),
      z = r.range(-7.6, 7.6);
    const c = r.pick([0xff9e53, 0x40f9ee, 0x95b3fc]);
    school.gem(x, y, z, 0.38, 0.138, 0.127, c, 0.67);
    school.rod([x - 0.49, y, z], [x - 0.21, y, z], 0.18, c, 0.85, 0.016, 3);
    school.gem(x + 0.205, y + 0.042, z + 0.091, 0.034, 0.034, 0.038, ink);
  }
  const fish = school.mesh(scene, mat);
  // The ceiling of water catches the moving caustics.
  const ceiling = new T.Mesh(
    new T.PlaneGeometry(14, 13).rotateX(PI / 2),
    new T.ShaderMaterial({
      side: T.FrontSide,
      uniforms: { time: { value: 0 } },
      vertexShader:
        "varying vec2 p; void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec2 p;uniform float time;
  void main(){
  vec2 q=p*vec2(12.,20.);float t=.65*time;
  float n=sin(q.x+sin(q.y-t)+t)+sin(q.y+.5*cos(3.*q.x+t));
  float caustic=.052/(.096+abs(n));
  gl_FragColor=vec4(mix(vec3(.016,.13,.246),vec3(.06,.84,.96),caustic+.24*sin(p.y*3.14)),1.);}`,
    }),
  );
  ceiling.position.set(9, -0.12, -95);
  scene.add(ceiling);
  return (t: number) => {
    fish.position.set(
      8.25 + 1.81 * sin(t * 0.74),
      -2.39 + 0.39 * sin(t),
      -95 + 1.34 * cos(t * 0.62),
    );
    fish.rotation.y = 0.12 * cos(t);
    ceiling.material.uniforms["time"]!.value = t;
  };
}
