// Det heltene kan ha på seg fra garderoben: hatter, briller, skjerf, sekk, ballong og vinger. Alt er formet i
// kode, i riktig størrelse for hver helt. Hva som finnes og hva det koster står i src/lib/wardrobe.ts.
import * as THREE from "three";
import { clothing, cord } from "./tailor";
import { crownGeometry, spottedCape } from "./royal";
import { star } from "./forest";
import { at, branch, merge, mixed, paint, slab, tint } from "./kit";

export type Kind = "mike" | "fluffy";
/** Hvor på kroppen tingen sitter. `body` følger hele kroppen (kappa). */
export type Anchor = "head" | "face" | "neck" | "back" | "body" | "left" | "right";
/** `glass`: nummeret på en del som er farget glass (solbrillene), så øyet skimtes bak. */
export type Gear = { at: Anchor; parts: THREE.BufferGeometry[]; glass?: number };

export const anchors: Record<Kind, Record<"head" | "face" | "neck" | "back", [number, number, number]>> = {
  mike: { head: [0, 1.44, 0], face: [-0.077, 1.078, 0.45], neck: [0, 0.342, 0], back: [0, 0.86, -0.397] },
  fluffy: { head: [0, 0.34, 0.02], face: [0, 0.024, 0.47], neck: [0, 0.837, 0.024], back: [0, 0.62, -0.34] },
};
export const gearAnchor = (g: Gear, index: number): Anchor =>
  g.at === "body" && index > 0 ? (index === 1 ? "left" : "right") : g.at;
export const gearSlots = ["head", "face", "neck", "back", "coat"] as const;
const lathe = (pts: [number, number][], seg = 32) =>
  new THREE.LatheGeometry(
    pts.map(([x, y]) => new THREE.Vector2(x, y)),
    seg,
  );
const ball = (
  r: number,
  x: number,
  y: number,
  z: number,
  color: number,
  glow = 0,
  s: [number, number, number] = [1, 1, 1],
) => tint(at(new THREE.SphereGeometry(r, 14, 10), x, y, z, 0, 0, 0, s), color, glow);
const box = (
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  color: number,
  rx = 0,
  ry = 0,
  rz = 0,
  glow = 0,
) => tint(at(new THREE.BoxGeometry(w, h, d), x, y, z, rx, ry, rz), color, glow);
/** Bøyer en form til siden jo høyere opp den er (luer med tupp). */
const droop = (g: THREE.BufferGeometry, top: number, side: number, down: number) => {
  const p = g.attributes["position"]!;
  for (let i = 0; i < p.count; i++) {
    const t = Math.max(0, p.getY(i) / top);
    p.setXYZ(i, p.getX(i) + side * t * t, p.getY(i) - down * t * t * t, p.getZ(i));
  }
  g.computeVertexNormals();
  return g;
};

/** Hatter lages med bunnradius 1 og skaleres til hodet: Mike har den mellom ørene, Fluffy over hele hodet. */
const HEAD: Record<Kind, [number, number, number]> = { mike: [0.37, 0.4, 0.33], fluffy: [0.4, 0.38, 0.39] };
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const brass = 0xffc66b,
  ivory = 0xffedcc,
  dusk = 0x27294a;
function braid(r: number, y: number, w: number, c: number, zScale = 1) {
  return tint(
    at(new THREE.TorusGeometry(r, w, 6, 44), 0, y, 0, Math.PI / 2, 0, 0, [1, zScale, 1]),
    c,
    c === brass ? 0.14 : 0,
  );
}
function pompom(x: number, y: number, r: number) {
  const parts = [ball(r, x, y, 0, ivory)];
  for (let i = 0; i < 36; i++) {
    const a = i * 2.39996,
      h = (2 * (i + 0.5)) / 36 - 1,
      b = Math.sqrt(1 - h * h);
    parts.push(
      tint(
        at(
          new THREE.IcosahedronGeometry(r * 0.33, 0),
          x + r * 0.9 * b * Math.sin(a),
          y + h * r * 0.9,
          r * 0.9 * b * Math.cos(a),
        ),
        i % 2 ? ivory : 0xfffaf0,
        0.02,
      ),
    );
  }
  return merge(parts);
}

function hat(id: string): THREE.BufferGeometry | null {
  if (id === "lue" || id === "nisse") {
    const cap = id === "lue",
      wool = cap ? 0x20447c : 0xce243e;
    const base = cap
      ? lathe(
          [
            [1, 0],
            [1.03, 0.29],
            [0.98, 0.49],
            [0.88, 0.69],
            [0.7, 0.88],
            [0.45, 1],
            [0.13, 1.07],
            [0, 1.08],
          ],
          36,
        )
      : droop(
          lathe(
            [
              [1, 0],
              [1, 0.24],
              [0.91, 0.52],
              [0.76, 0.82],
              [0.58, 1.12],
              [0.41, 1.4],
              [0.25, 1.72],
              [0.12, 1.89],
              [0, 1.95],
            ],
            36,
          ),
          1.95,
          1.14,
          0.84,
        );
    const parts = [
      tint(base, (p) => mixed(cap ? 0x101a40 : 0x911933, wool, Math.min(1, p.y * 1.47)), 0),
      tint(
        lathe(
          [
            [0.94, -0.06],
            [1.06, -0.05],
            [1.12, 0.03],
            [1.12, 0.21],
            [1.05, 0.3],
            [0.95, 0.32],
          ],
          40,
        ),
        ivory,
        0,
      ),
      pompom(cap ? 0 : 1.13, cap ? 1.19 : 1.06, 0.235),
    ];
    for (let i = 0; i < 42; i++) {
      const a = (i * Math.PI) / 21,
        s = Math.sin(a),
        c = Math.cos(a);
      parts.push(
        tint(
          at(new THREE.SphereGeometry(0.102, 7, 5), 1.099 * s, 0.113, 1.099 * c, 0, a, 0, [
            1,
            cap ? 1.53 : 1.77,
            cap ? 0.54 : 1.04,
          ]),
          i % 2 ? 0xfff8ea : ivory,
          0,
        ),
      );
    }
    if (cap) {
      parts.push(braid(0.998, 0.42, 0.031, ivory), braid(0.86, 0.715, 0.032, ivory));
      for (let i = 0; i < 20; i++) {
        const a = i * Math.PI * 0.1;
        const knot = (u: number, h: number, r: number) => v(r * Math.sin(a + u), h, r * Math.cos(a + u));
        parts.push(
          cord(
            [knot(-0.116, 0.57, 0.956), knot(0, 0.677, 0.901), knot(0.116, 0.57, 0.956), knot(0, 0.478, 0.996)],
            0.033,
            i % 2 ? ivory : 0xf25946,
            0,
            true,
          ),
        );
      }
    } else parts.push(...star(0.113, 0.024, brass, 0.12).map((s) => at(s, 0, 0.112, 1.211)));
    return merge(parts);
  }
  if (id === "krans") {
    const parts = [braid(1, 0.14, 0.09, 0x347644)];
    for (let i = 0; i < 14; i++) {
      const a = (i * Math.PI) / 7,
        c = [0xf77aa1, ivory, 0xffc038, 0xb099fe][i % 4]!;
      const g = [
        ball(0.098, 0, 0, 0.108, 0xff961e, 0.18),
        at(ball(0.14, 0, 0, 0, 0x68b557, 0, [1.78, 0.63, 0.47]), 0.165, -0.042, 0.013, 0, 0, 0.65),
      ];
      for (let j = 0; j < 6; j++) {
        const u = (Math.PI * j) / 3;
        g.push(
          at(
            tint(new THREE.IcosahedronGeometry(0.09, 0), c, 0.055),
            0.14 * Math.sin(u),
            0.14 * Math.cos(u),
            0.071,
            0,
            0,
            -u,
            [0.94, 1.17, 0.5],
          ),
        );
      }
      parts.push(at(merge(g), Math.sin(a), 0.107 + 0.06 * Math.cos(3 * a), Math.cos(a), 0, a, 0));
    }
    return merge(parts);
  }
  const crown = hatShell(id);
  if (!crown) return null;
  const parts = [crown];
  if (id === "caps") {
    parts.push(braid(1.023, 0.068, 0.026, 0x98c8ff));
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI * i) / 3;
      parts.push(
        cord(
          [
            [1.035, 0.08],
            [1.014, 0.3],
            [0.807, 0.62],
            [0.415, 0.8],
            [0.02, 0.862],
          ].map(([r, h]) => v(r! * Math.sin(a), h!, r! * Math.cos(a))),
          0.012,
          0x1a3c74,
        ),
      );
    }
    parts.push(
      ball(0.219, 0, 0.402, 0.965, dusk, 0, [1, 1, 0.33]),
      ...star(0.152, 0.032, brass, 0.18).map((s) => at(s, 0, 0.405, 1.04, -0.27)),
    );
    parts.push(
      cord(
        Array.from({ length: 21 }, (_, i) =>
          v(
            0.87 * Math.sin(i * 0.157 - 1.57),
            0.056 - 0.094 * Math.sin(i * 0.157),
            0.79 + 0.69 * Math.sin(i * 0.157),
          ),
        ),
        0.017,
        0x82bafa,
      ),
    );
  }
  if (id === "viking") {
    parts.push(braid(1.086, 0.015, 0.044, 0x783816), braid(1.09, 0.18, 0.034, brass));
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8;
      parts.push(ball(0.057, 1.12 * Math.sin(a), 0.1, 1.12 * Math.cos(a), i % 2 ? 0x934e27 : 0xfff4a0, 0.06));
      if (i % 4 === 0)
        parts.push(
          cord(
            [
              [1.061, 0.21],
              [1.047, 0.33],
              [0.811, 0.665],
              [0.39, 0.882],
              [0.02, 0.914],
            ].map(([r, h]) => v(r! * Math.sin(a), h!, r! * Math.cos(a))),
            0.043,
            brass,
          ),
        );
    }
    parts.push(ball(0.098, 0, 0.34, 1.075, 0x36c4d4, 0.13, [1, 1, 0.65]));
  }
  if (id === "trollhatt") {
    parts.push(
      braid(1.598, 0.072, 0.03, brass),
      braid(1.026, 0.184, 0.036, 0x83323e),
      braid(1.021, 0.377, 0.031, 0xffec8b),
      ball(0.144, 0, 0.284, 1.049, dusk),
      ball(0.091, 0, 0.284, 1.149, 0x59dad2, 0.27),
    );
    for (let i = 0; i < 12; i++) {
      const a = i * 2.4,
        h = 0.62 + (i % 6) * 0.221,
        r = 1.095 - 0.446 * h;
      parts.push(
        ...star(i % 2 ? 0.074 : 0.096, 0.018, brass, 0.38).map((s) =>
          at(s, Math.sin(a) * r - 0.128 * h * h, h, Math.cos(a) * r, -0.4, a),
        ),
      );
    }
  }
  return merge(parts);
}
function hatShell(id: string): THREE.BufferGeometry | null {
  switch (id) {
    case "caps":
      return merge([
        tint(
          lathe([
            [1.03, 0],
            [1.01, 0.3],
            [0.8, 0.62],
            [0.4, 0.8],
            [0, 0.85],
          ]),
          (p) => mixed(0x15579a, 0x43a5c9, Math.min(1, p.y + 0.15)),
          0,
        ),
        tint(
          at(
            new THREE.CylinderGeometry(1, 1, 0.07, 18, 1, false, -Math.PI / 2, Math.PI),
            0,
            0.02,
            0.78,
            0.14,
            0,
            0,
            [0.96, 1, 0.78],
          ),
          0x1f4fa8,
          0,
        ),
        ball(0.1, 0, 0.87, 0, 0xf4f0e6),
      ]);
    case "trollhatt":
      return merge([
        tint(
          lathe([
            [1.62, 0.02],
            [1.56, 0.12],
            [1, 0.16],
            [0.98, 0.02],
          ]),
          0x2f3da8,
          0,
        ),
        tint(
          droop(
            lathe(
              [
                [1, 0.12],
                [0.82, 0.62],
                [0.52, 1.32],
                [0.24, 1.96],
                [0, 2.32],
              ],
              16,
            ),
            2.32,
            -0.55,
            0.3,
          ),
          (p) => mixed(0x3344b8, 0x7a4fd6, p.y / 2),
          0,
        ),
        tint(
          lathe([
            [1.02, 0.16],
            [1.04, 0.38],
            [0.94, 0.4],
          ]),
          0xffc62e,
          0.25,
        ),
        ...star(0.2, 0.05, 0xffd24a, 0.7).map((s) => at(s, 0.2, 0.92, 0.66, -0.3)),
        ...star(0.13, 0.05, 0xffd24a, 0.7).map((s) => at(s, -0.3, 1.36, 0.42, -0.35)),
      ]);
    case "viking":
      return merge([
        tint(
          lathe([
            [1.05, 0],
            [1.03, 0.3],
            [0.8, 0.66],
            [0.4, 0.86],
            [0, 0.9],
          ]),
          (p) => mixed(0x8a94a2, 0xc9d1dc, p.y),
          0,
        ),
        tint(
          lathe([
            [1.06, -0.04],
            [1.12, 0.02],
            [1.12, 0.16],
            [1.06, 0.2],
          ]),
          0xffc62e,
          0.15,
        ),
        box(0.16, 0.5, 0.1, 0, -0.06, 1.04, 0xffc62e),
        ...[-1, 1].map((k) =>
          tint(
            branch(
              [
                [k * 0.95, 0.34, 0, 0.2],
                [k * 1.42, 0.5, 0, 0.16],
                [k * 1.62, 0.98, 0, 0.04],
              ],
              7,
            ),
            (p) => mixed(0xd9c9a8, 0xfffaf0, p.y),
            0,
          ),
        ),
        ball(0.12, 0, 0.92, 0, 0xffc62e, 0.15),
      ]);
  }
  return null;
}
/** Sopphatten og bladkappen fra blåklokkene. */
function mushroomHat(): THREE.BufferGeometry {
  const spots = Array.from({ length: 8 }, (_, i) => {
    const a = i * 2.4,
      t = 0.25 + (i % 3) * 0.17;
    return ball(
      0.075 + (i % 2) * 0.025,
      Math.sin(a) * t * 1.05,
      0.47 - t * t * 0.75,
      Math.cos(a) * t * 1.05,
      0xfff7e2,
      0.15,
    );
  });
  return merge([
    tint(
      lathe(
        [
          [0.62, 0],
          [0.66, 0.06],
          [0.58, 0.24],
          [0.36, 0.42],
          [0, 0.5],
        ],
        26,
      ),
      (p) => mixed(0xff6a46, 0xd2352c, Math.hypot(p.x, p.z) / 0.66),
      0.05,
    ),
    tint(at(new THREE.CylinderGeometry(0.6, 0.4, 0.09, 24), 0, -0.02, 0), 0xffe9c9, 0.25),
    ...spots,
  ]);
}
function leafCape(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 13; i++) {
    const row = i < 5 ? 0 : i < 9 ? 1 : 2,
      n = [5, 4, 4][row]!,
      k = i - [0, 5, 9][row]!,
      g = new THREE.SphereGeometry(0.2, 8, 6);
    g.scale(0.85, 1.7, 0.16);
    parts.push(
      tint(
        at(g, (k - (n - 1) / 2) * 0.24, 1.02 - row * 0.3, -0.5 - row * 0.09, 0.28, 0, (k - (n - 1) / 2) * 0.12),
        (p) => mixed(0x3f9a3a, 0xa6d94a, (p.y + p.x) * 0.5 + 0.1 * row),
        0,
      ),
    );
  }
  parts.push(
    tint(
      at(new THREE.TorusGeometry(0.42, 0.055, 6, 22, Math.PI), 0, 1.16, -0.05, Math.PI / 2 + 0.2, 0, Math.PI),
      0x7a5238,
      0,
    ),
    ball(0.08, 0, 1.12, 0.46, 0xffc34d, 0.8),
  );
  return merge(parts);
}

function glasses(kind: Kind, dark: boolean): THREE.BufferGeometry[] {
  const cat = kind === "fluffy",
    rim = dark ? 0x1b2130 : 0x593126;
  const parts: THREE.BufferGeometry[] = [],
    glass: THREE.BufferGeometry[] = [];
  const r = cat ? 0.162 : 0.299,
    z = cat ? 0.054 : 0.068;
  for (const x of cat ? [-0.236, 0.236] : [0]) {
    parts.push(
      tint(at(new THREE.TorusGeometry(r, r * 0.083, 9, 38), x, 0, z), rim, 0),
      tint(at(new THREE.TorusGeometry(r * 0.946, r * 0.027, 5, 40), x, 0, z + 0.012), brass, 0.1),
    );
    if (dark) {
      glass.push(
        tint(
          at(new THREE.CircleGeometry(r * 0.943, 32), x, 0, z),
          (p) => mixed(0x2d5366, 0x0d122b, p.y / (2 * r) + 0.5),
          0,
        ),
      );
      for (const u of [-0.36, -0.14])
        parts.push(
          box(
            r * (u < -0.2 ? 0.12 : 0.052),
            r * 0.58,
            0.004,
            x + r * u,
            r * 0.39,
            z + 0.004,
            0x8bc5ef,
            0,
            0,
            -0.6,
            0.1,
          ),
        );
    }
  }
  if (cat) parts.push(cord([v(-0.079, 0.031, z), v(0, 0.064, z), v(0.079, 0.031, z)], 0.012, brass, 0.13));
  for (const k of [-1, 1]) {
    const a = cat ? k * 0.398 : k * 0.3,
      b = cat ? k * 0.502 : k * 0.491 + 0.08;
    parts.push(
      cord([v(a, 0, z), v(b, 0.008, z - 0.091), v(b, 0.016, -0.332), v(0.87 * b, -0.042, -0.493)], 0.015, rim),
      ball(0.023, a, 0, z, brass, 0.15),
      ball(0.016, b, 0, z - 0.096, brass, 0.12),
    );
  }
  return glass.length ? [merge(parts), merge(glass)] : [merge(parts)];
}
function moustache(kind: Kind): THREE.BufferGeometry {
  const s = kind === "mike" ? 1 : 0.72,
    y = kind === "mike" ? -0.34 : -0.23,
    z = kind === "mike" ? -0.06 : 0.05;
  return merge(
    [-1, 1].flatMap((k) => [
      tint(
        at(new THREE.SphereGeometry(0.1, 9, 7), k * 0.11 * s, y, z, 0, 0, k * 0.3, [1.5 * s, 0.6 * s, 0.5]),
        0x4a2f1c,
        0,
      ),
      tint(
        at(new THREE.SphereGeometry(0.06, 8, 6), k * 0.26 * s, y + 0.04 * s, z, 0, 0, k * 0.9, [
          1.4 * s,
          0.5 * s,
          0.45,
        ]),
        0x5c3b24,
        0,
      ),
    ]),
  );
}
function bow(): THREE.BufferGeometry {
  const parts = [ball(0.058, 0, 0, 0.061, 0xa11834), ball(0.022, 0, 0, 0.116, brass, 0.15)];
  for (const k of [-1, 1]) {
    for (const h of [-1, 1])
      parts.push(
        at(
          ball(0.074, 0, 0, 0, h < 0 ? 0xcd2445 : 0xee3c44, 0, [1.56, 0.69, 0.57]),
          k * 0.113,
          h * 0.026,
          0.021,
          0,
          0,
          k * h * 0.26,
        ),
      );
    parts.push(
      cord([v(0.045 * k, 0, 0.055), v(0.123 * k, 0.002, 0.055), v(0.182 * k, 0.01, 0.049)], 0.006, 0x851437),
    );
  }
  return merge(parts);
}
function scarf(kind: Kind): THREE.BufferGeometry {
  const cat = kind === "fluffy",
    rx = cat ? 0.34 : 0.495,
    rz = cat ? 0.339 : 0.349,
    x = cat ? -0.136 : -0.253;
  const parts = [
    braid(rx, -0.029, 0.069, 0x174174, rz / rx).rotateZ(0.048),
    braid(rx, 0.03, 0.074, 0x2864a4, rz / rx).rotateZ(-0.083),
  ];
  for (let i = 0; i < 32; i++) {
    const a = (i * Math.PI) / 16;
    const p = (h: number) =>
      v((rx + 0.062) * Math.sin(a + 0.046 * h), 0.041 * h, (rz + 0.059) * Math.cos(a + 0.046 * h));
    parts.push(cord([p(-1), p(0), p(1)], 0.012, i % 4 < 2 ? ivory : 0x5689ba));
  }
  const drop = cat ? 0.29 : 0.165,
    z = rz + 0.052;
  const point = (t: number, u: number) =>
    v(x + 0.058 * t + u * 0.07, -drop * t, z + 0.042 * Math.sin(t * 3) + 0.035 * t);
  for (let i = 0; i < 9; i++) {
    const t = (i + 0.5) / 9,
      p = point(t, 0);
    parts.push(
      box(
        0.148,
        drop / 9 + 0.012,
        0.033,
        p.x,
        p.y,
        p.z,
        i % 4 === 2 ? ivory : i % 4 === 3 ? 0x194476 : 0x337ab4,
        -0.2,
        0,
        0.176,
      ),
    );
  }
  for (let i = -3; i <= 3; i++) {
    const p = point(1, i / 3);
    parts.push(cord([p, p.clone().add(v(0.01, -0.058, 0.022))], 0.008, ivory));
  }
  parts.push(
    ball(0.081, x, 0, z + 0.005, 0x2867a2, 0, [1.16, 1, 0.81]),
    ...star(0.046, 0.009, brass, 0.2).map((s) => at(s, x, 0, z + 0.078)),
  );
  return merge(parts);
}
function medal(): THREE.BufferGeometry {
  return merge([
    box(0.05, 0.2, 0.02, -0.07, 0.1, 0, 0x2f6fd6, 0, 0, -0.55),
    box(0.05, 0.2, 0.02, 0.07, 0.1, 0, 0xd8402f, 0, 0, 0.55),
    tint(at(new THREE.CylinderGeometry(0.105, 0.105, 0.03, 18), 0, -0.06, 0.02, Math.PI / 2), 0xffc62e, 0.3),
    ...star(0.06, 0.02, 0xfff0a0, 0.6).map((s) => at(s, 0, -0.06, 0.045)),
  ]);
}
function backpack(kind: Kind): THREE.BufferGeometry {
  const s = kind === "mike" ? 1 : 0.8;
  const detail = [
    cord([v(-0.097, 0.24, 0), v(-0.072, 0.334, 0), v(0.072, 0.334, 0), v(0.097, 0.24, 0)], 0.022, 0x743820),
    ...star(0.058, 0.009, ivory, 0.11).map((g) => at(g, 0, -0.101, -0.206, 0, Math.PI)),
  ];
  for (const k of [-1, 1]) {
    const x = k * 0.194;
    detail.push(
      box(0.057, 0.412, 0.028, x, 0.014, -0.143, 0x673424),
      box(0.082, 0.072, 0.026, x, 0.028, -0.167, brass),
      box(0.055, 0.045, 0.026, x, 0.028, -0.178, 0x62301a),
    );
    for (let j = 0; j < 6; j++) detail.push(box(0.008, 0.026, 0.008, x + 0.016 * k, 0.22 - j * 0.07, -0.164, ivory));
  }
  return at(
    merge([
      ...detail,
      tint(slab(0.54, 0.26, 0.52, 0.06).rotateX(Math.PI / 2), (p) => mixed(0xc96a1f, 0xf09a3a, p.y + 0.5), 0),
      tint(at(slab(0.56, 0.1, 0.24, 0.04).rotateX(Math.PI / 2), 0, 0.17, -0.03), 0x9a4a14, 0),
      tint(at(slab(0.3, 0.08, 0.2, 0.03).rotateX(Math.PI / 2), 0, -0.1, -0.15), 0xffc34d, 0),
      ball(0.04, 0, 0.08, -0.15, 0xffe27a, 0.4),
      box(0.07, 0.5, 0.05, -0.2, 0, 0.14, 0x7a4a2a),
      box(0.07, 0.5, 0.05, 0.2, 0, 0.14, 0x7a4a2a),
    ]),
    0,
    0,
    -0.13 * s,
    0,
    0,
    0,
    s,
  );
}
function wing(side: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, -0.12);
  s.quadraticCurveTo(0.12, 0.5, 0.62, 0.72);
  s.quadraticCurveTo(1, 0.7, 0.92, 0.36);
  s.quadraticCurveTo(0.74, 0.14, 0.52, 0.06);
  s.quadraticCurveTo(0.82, -0.12, 0.74, -0.42);
  s.quadraticCurveTo(0.42, -0.6, 0.06, -0.3);
  s.closePath();
  const g = new THREE.ShapeGeometry(s, 8);
  if (side < 0) g.scale(-1, 1, 1);
  const parts = [tint(g, (p) => mixed(0x52e1e8, 0x6150d3, Math.hypot(p.x, p.y) * 0.88), 0.16)];
  const outline = s
    .getPoints(10)
    .slice(0, -1)
    .map((q) => v(q.x * side, q.y, 0));
  parts.push(cord(outline, 0.019, 0x302453, 0.04, true));
  for (const [x, y] of [
    [0.27, 0.35],
    [0.55, 0.63],
    [0.9, 0.45],
    [0.55, 0.09],
    [0.69, -0.32],
    [0.32, -0.39],
  ] as const) {
    parts.push(cord([v(0.04 * side, 0, 0), v(0.43 * x * side, y * 0.27, 0), v(x * side, y, 0)], 0.011, 0x43489b));
    parts.push(ball(0.031, x * 0.91 * side, y * 0.9, 0, ivory, 0.28));
  }
  return merge(parts);
}
function balloon(): THREE.BufferGeometry[] {
  return [
    merge([
      tint(
        at(new THREE.SphereGeometry(0.26, 16, 12), 0, 0.3, 0, 0, 0, 0, [1, 1.2, 1]),
        (p) => mixed(0xc8201f, 0xff5a44, p.y * 1.4 + p.x),
        0.06,
      ),
      tint(at(new THREE.ConeGeometry(0.05, 0.08, 6), 0, -0.03, 0), 0xb01a1a, 0),
      ball(0.06, -0.1, 0.44, 0.19, 0xffffff, 0.5, [1, 1.4, 0.5]),
    ]),
    tint(new THREE.CylinderGeometry(0.008, 0.008, 1, 4).translate(0, 0.5, 0), 0xf4f0e6, 0),
  ];
}

const cache = new Map<string, Gear | null>();
/** Tingen i riktig størrelse for helten, eller null hvis den ikke er noe man ser (farger og spor). */
export function gear(id: string, kind: Kind): Gear | null {
  const key = `${id}:${kind}`;
  if (cache.has(key)) return cache.get(key)!;
  const [hx, hy, hz] = HEAD[kind],
    h = hat(id);
  let out: Gear | null = null;
  const clothes = clothing(id, kind);
  if (clothes) out = { at: "body", parts: clothes };
  else if (h) out = { at: "head", parts: [h.scale(hx, hy, hz)] };
  else if (id === "sopphatt")
    out = {
      at: "head",
      parts: [
        mushroomHat()
          .scale(kind === "mike" ? 1 : 0.82, kind === "mike" ? 1 : 0.82, kind === "mike" ? 1 : 0.82)
          .translate(0, 0, kind === "mike" ? 0 : 0.04),
      ],
    };
  else if (id === "soppkrone") {
    const r = kind === "mike" ? 1.13 : 0.8;
    out = { at: "head", parts: [crownGeometry().scale(r, r, r).translate(0, 0.087, 0)] };
  } else if (id === "soppkappe" || id === "elvekappe")
    out = {
      at: "body",
      parts: [kind === "mike" ? spottedCape(id==="elvekappe") : spottedCape(id==="elvekappe").scale(0.8, 0.8, 0.8)],
    };
  else if (id === "bladkappe")
    out = { at: "body", parts: [kind === "mike" ? leafCape() : leafCape().scale(0.8, 0.8, 0.8)] };
  else if (id === "briller") out = { at: "face", parts: glasses(kind, false) };
  else if (id === "solbriller") out = { at: "face", parts: glasses(kind, true), glass: 1 };
  else if (id === "bart") out = { at: "face", parts: [moustache(kind)] };
  else if (id === "sloyfe")
    out = { at: "neck", parts: [at(bow(), 0, kind === "mike" ? -0.03 : 0, kind === "mike" ? 0.395 : 0.345)] };
  else if (id === "skjerf") out = { at: "neck", parts: [scarf(kind)] };
  else if (id === "medalje")
    out = { at: "neck", parts: [at(medal(), 0, kind === "mike" ? -0.005 : -0.105, kind === "mike" ? 0.395 : 0.36)] };
  else if (id === "sekk") out = { at: "back", parts: [backpack(kind)] };
  else if (id === "vinger")
    out = {
      at: "back",
      parts: [wing(1), wing(-1)].map((g) => g.scale(kind === "mike" ? 1 : 0.72, kind === "mike" ? 1 : 0.72, 1)),
    };
  else if (id === "ballong") out = { at: "back", parts: balloon() };
  cache.set(key, out);
  return out;
}
let shared: THREE.Material | null = null;
let tinted: THREE.Material | null = null;
export const glassPaint = () =>
  (tinted ??= paint({ transparent: true, opacity: 0.66, depthWrite: false }, { rim: 0.5 }));
export const gearPaint = () =>
  (shared ??= paint(
    { side: THREE.DoubleSide, standard: true, roughness: 0.57 },
    {
      glow: true,
      rim: 0.67,
      fill: 0.24,
      vertexHead: "varying vec3 clothP;",
      vertex: "clothP=position;",
      fragmentHead: "varying vec3 clothP;",
      color: `vec2 yarn=vec2(clothP.x+clothP.z*.81,clothP.y+clothP.z*.23)*134.;
    float weave=clN(yarn*vec2(1.,.47))*.6+clN(yarn.yx*vec2(1.,.61))*.4;
    diffuseColor.rgb*=.78+.44*weave;
    float glint=pow(max(0.,dot(reflect(-normalize(vViewPosition),normalize(vNormal)),normalize(vec3(.31,.57,.72)))),23.);
    diffuseColor.rgb+=vec3(.31,.229,.11)*glint*smoothstep(.06,.13,vGlow);`,
    },
  ));
