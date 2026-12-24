// Alf ser mot +Z. Alle mål er lokale, med null i øyehøyde for hodet og under sålene for kroppen.
// Flatene får farger og skyggedetaljer i hjørnene. Bare deler som beveger seg hver for seg
// beholder sitt eget nett. Ingen av valgene her får bruke tilfeldighetsstrømmen til Alf.
import * as THREE from "three";
import { moodOf, type AlfState } from "../alf";
import { at, mixed, paint, rng, tint, type Tint } from "./kit";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

type P = [number, number, number];
type Knot = [number, number, number, number];
type Parts = THREE.BufferGeometry[];
const tau = 2 * Math.PI;
const { sin, cos, sqrt, abs, max, min, exp } = Math;
const skin = 0xf4ac79,
  blush = 0xdf5850,
  shade = 0x9e4331;
const dark = 0x072436,
  jacket = 0x12606a,
  braid = 0x509389,
  linen = 0xffedc4;
const gold = 0xe5a142,
  bronze = 0x773616;
const MOOD = {
  glad: 0x70ff9a,
  rolig: 0x87eaff,
  sulten: 0xffb32b,
  trøtt: 0xcbb0ff,
  sover: 0x638df1,
  puppe: 0xffe9a0,
} as const;

// Bygg et rutenett som kan bøyes til alt fra en munnvik til en øremusling.
function surface(
  nx: number,
  ny: number,
  point: (u: number, v: number) => P,
  color: Tint,
  reverse = false,
  glow = 0,
  loop = false,
) {
  const g = new THREE.BufferGeometry(),
    pos: number[] = [],
    idx: number[] = [];
  const row = loop ? nx : nx + 1;
  for (let j = 0; j <= ny; j++)
    for (let i = 0; i < row; i++) {
      pos.push(...point(i / nx, j / ny));
      if (j === ny || i === nx) continue;
      const a = j * row + i,
        b = j * row + ((i + 1) % row);
      if (reverse) idx.push(a, a + row, b, b, a + row, b + row);
      else idx.push(a, b, a + row, b, b + row, a + row);
    }
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return tint(g, color, glow);
}
function oval(p: P, r: P, color: Tint, glow = 0, n = 12, roll = 0) {
  return tint(
    at(new THREE.SphereGeometry(1, n, Math.max(5, Math.round(n * 0.67))), ...p, 0, 0, roll, r),
    color,
    glow,
  );
}
// Avsmalnet kurve med jevnt roterende tverrsnitt. Brukes også til små sømmer og hårstrå.
function stroke(knots: Knot[], color: Tint, sides = 6, steps = 8, glow = 0) {
  const curve = new THREE.CatmullRomCurve3(knots.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const path = curve.getPoints(steps),
    tangent = new THREE.Vector3(),
    a = new THREE.Vector3(0, 0, 1),
    b = new THREE.Vector3();
  const rings = path.map((p, i) => {
    tangent.subVectors(path[min(steps, i + 1)]!, path[max(0, i - 1)]!).normalize();
    if (abs(a.dot(tangent)) > 0.999) a.set(0, 1, 0);
    b.crossVectors(tangent, a).normalize();
    a.crossVectors(b, tangent).normalize();
    const t = (i / steps) * (knots.length - 1),
      k = min(knots.length - 2, Math.floor(t));
    const r = THREE.MathUtils.lerp(knots[k]![3], knots[k + 1]![3], t - k);
    return { p, x: a.clone().multiplyScalar(r), y: b.clone().multiplyScalar(r) };
  });
  return surface(
    sides,
    steps,
    (u, v) => {
      const { p, x, y } = rings[Math.round(v * steps)]!;
      const c = cos(u * tau),
        s = sin(u * tau);
      return [p.x + c * x.x + s * y.x, p.y + c * x.y + s * y.y, p.z + c * x.z + s * y.z];
    },
    color,
    false,
    glow,
    true,
  );
}
function part(parts: Parts, material: THREE.Material, label: string) {
  // Behold indeksene når delene slås sammen, spesielt de mange små hårstråene.
  // Legg finarbeidet sist, så samme buffer kan brukes på lang avstand.
  const base = parts.filter((p) => !p.userData["fine"]);
  const g = mergeGeometries([...base, ...parts.filter((p) => p.userData["fine"])], false);
  g.userData["coarseCount"] = base.reduce((sum, p) => sum + p.index!.count, 0);
  parts.forEach((geo) => geo.dispose());
  const mesh = new THREE.Mesh(g, material);
  mesh.name = label;
  mesh.castShadow = true;
  return mesh;
}

const lump = (x: number, y: number) => exp(-x * x - y * y);
const jaw = (y: number) => sqrt(max(0.0001, 1 - ((y - 0.036) / 0.447) ** 2));
const width = (y: number) => 0.478 * jaw(y) * (1 + 0.135 * lump(0, (y + 0.165) / 0.135));
function sculpt(x: number, y: number) {
  const u = abs(x);
  return (
    0.064 * lump((u - 0.317) / 0.135, (y + 0.132) / 0.103) + // eplekinn
    0.032 * lump(u / 0.216, (y + 0.235) / 0.13) +
    0.023 * lump(u / 0.046, (y + 0.02) / 0.115) -
    0.029 * lump((u - 0.18) / 0.135, y / 0.083) -
    0.024 * lump((u - 0.242) / 0.042, (y + 0.175) / 0.037)
  );
}
const front = (x: number, y: number) =>
  0.405 * jaw(y) * sqrt(max(0, 1 - (x / width(y)) ** 2)) + sculpt(x, y);
function face(parts: Parts) {
  parts.push(
    surface(
      64,
      44,
      (u, v) => {
        const y = 0.036 - 0.447 * cos(v * Math.PI),
          x = width(y) * sin(u * tau),
          c = cos(u * tau);
        return [x, y, 0.405 * jaw(y) * c + sculpt(x, y) * THREE.MathUtils.smoothstep(c, 0, 0.4)];
      },
      ({ x, y, z }) => {
        const light = THREE.MathUtils.clamp(0.71 + y * 0.62 + z * 0.56, 0, 1);
        const c = mixed(0xb85740, 0xffbd88, light);
        if (z > 0) {
          const f = abs(x);
          c.lerp(new THREE.Color(blush), 0.99 * lump((f - 0.334) / 0.128, (y + 0.14) / 0.082));
          c.lerp(new THREE.Color(0x943628), 0.85 * lump((f - 0.176) / 0.148, (y - 0.039) / 0.106));
          c.lerp(new THREE.Color(0xbd573e), 0.65 * lump(f / 0.233, (y + 0.221) / 0.065));
          c.multiplyScalar(1 - 0.39 * THREE.MathUtils.smoothstep(y, 0.144, 0.283));
          c.multiplyScalar(
            1 -
              0.23 * lump(f / 0.128, (y + 0.136) / 0.027) -
              0.38 * lump((f - 0.242) / 0.052, (y + 0.166) / 0.03),
          );
        }
        return c;
      },
      false,
      0,
      true,
    ),
  );
  // Smilet følger rundingen i ansiktet, også når vi ser det fra siden.
  const lip = (t: number, v: number): P => {
    const x = 0.242 * t,
      y = -0.205 + 0.056 * t * t - (1 - v) * (0.08 * (1 - t * t) + 0.005);
    return [x, y, front(x, y) + 0.007 + 0.008 * (1 - t * t)];
  };
  parts.push(
    surface(
      36,
      5,
      (u, v) => lip(2 * u - 1, v),
      ({ y }) => mixed(0x280d16, 0x780f25, max(0, (-y - 0.24) * 17)),
    ),
  );
  parts.push(
    surface(
      20,
      3,
      (u, v) => {
        const [x, y, z] = lip((u - 0.5) * 0.95, v * 0.18 + 0.065);
        return [x, y, z + 0.002];
      },
      0xe76b69,
    ),
  );
  for (let i = 0; i < 8; i++) {
    const t = (i - 3.5) * 0.178;
    parts.push(
      surface(
        4,
        3,
        (u, v) => {
          const [x, y, z] = lip(
            t + (u - 0.5) * 0.173,
            1 - (1 - v) * (0.305 - 0.11 * (2 * u - 1) ** 4),
          );
          return [x, y, z + 0.003];
        },
        ({ x }) => mixed(0xffdfb3, 0x9e5640, abs(x) * 4.1),
      ),
    );
  }
  for (const k of [0, 1]) {
    const edge: Knot[] = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 6 - 1,
        [x, y, z] = lip(t, k);
      edge.push([x, y, z + 0.002, 0.003 + (k ? 0.004 : 0.009) * (1 - t * t)]);
    }
    parts.push(stroke(edge, k ? 0x8f3626 : 0xd46d52, 5, 22));
  }
  for (const side of [-1, 1]) {
    for (const [fx, fy, r] of [
      [0.279, -0.12, 0.006],
      [0.317, -0.135, 0.007],
      [0.348, -0.105, 0.005],
      [0.293, -0.154, 0.0045],
      [0.374, -0.13, 0.004],
    ] as const) {
      parts.push(oval([side * fx, fy, front(fx, fy) + 0.001], [r, r, r * 0.7], 0xc45233, 0, 6));
    }
  }
  parts.push(
    oval(
      [0, -0.081, 0.434],
      [0.112, 0.061, 0.081],
      ({ x, y }) => mixed(0xba3d30, 0xff986b, 0.45 + 8 * (y + 0.081) + abs(x) * 2),
      0,
      24,
    ),
  );
  for (const s of [-1, 1])
    parts.push(oval([s * 0.058, -0.106, 0.491], [0.022, 0.013, 0.009], 0x892e22, 0, 10, s * 0.25));
  parts.push(oval([-0.022, -0.055, 0.507], [0.024, 0.008, 0.004], 0xffcfab, 0, 10, 0.13));
}

function ear(s: number) {
  const parts: Parts = [];
  // Øret er én lukket flate med en dyp skål og en avrundet kant.
  const outline = new THREE.CatmullRomCurve3(
    [
      [0.35, 0.125, 0.025],
      [0.56, 0.207, 0.034],
      [0.785, 0.284, 0.067],
      [0.955, 0.353, 0.109],
      [0.887, 0.207, 0.09],
      [0.817, 0.012, 0.072],
      [0.711, -0.116, 0.037],
      [0.556, -0.197, 0.014],
      [0.43, -0.162, 0.005],
      [0.364, -0.059, 0.002],
    ].map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    true,
  );
  const path = outline.getPoints(40);
  const rings = [
    [0.005, -0.076],
    [0.36, -0.046],
    [0.59, -0.01],
    [0.7, 0.033],
    [0.78, 0.078],
    [0.85, 0.095],
    [0.92, 0.091],
    [0.98, 0.066],
    [1, 0.04],
    [0.95, 0.004],
    [0.76, -0.046],
    [0.4, -0.092],
    [0.005, -0.106],
  ] as const;
  parts.push(
    surface(
      40,
      rings.length - 1,
      (u, v) => {
        const p = path[Math.round(u * 40)]!,
          [r, z] = rings[Math.round(v * (rings.length - 1))]!;
        return [s * (0.556 + (p.x - 0.556) * r), 0.008 + (p.y - 0.008) * r, z + r * p.z];
      },
      ({ x, y, z }, n) => {
        const c = mixed(0x9d3026, 0xef684d, 0.25 + z * 4 + y * 0.8 + (abs(x) - 0.55));
        c.lerp(new THREE.Color(0xffbc84), THREE.MathUtils.smoothstep(z, 0.064, 0.137) * 0.9);
        return c.multiplyScalar(0.93 + 0.12 * n.z);
      },
      s < 0,
      0.06,
      true,
    ),
  );
  parts.push(
    stroke(
      [
        [s * 0.46, -0.102, 0.038, 0.01],
        [s * 0.518, -0.079, 0.039, 0.031],
        [s * 0.525, -0.01, 0.025, 0.024],
        [s * 0.636, 0.072, 0.012, 0.003],
      ],
      0xf59166,
    ),
  );
  return parts;
}

function eyes(s: AlfState, skull: Parts, whites: Parts, irises: Parts, shut: Parts) {
  const k = 0.931 + s.gene.eyes * 0.189;
  const eyeTint = new THREE.Color().setHSL(0.082 + 0.28 * s.hue, 0.56, 0.091).getHex();
  for (const side of [-1, 1]) {
    const x = 0.182 * side;
    const rx = 0.114 * k,
      ry = 0.095 * k,
      depth = 0.073 * k,
      z = 0.334;
    // Blikket flytter seg bak de buede øyelokkene.
    whites.push(
      oval(
        [x, 0, z],
        [rx, ry, depth],
        ({ y }) => mixed(0xfff8dc, 0x946951, max(0, y * 10 + 0.11)),
        0.07,
        20,
      ),
    );
    const cx = x - side * 0.005;
    const rad = 0.073 * k;
    const globe = (u: number, v: number): P => {
      const dx = rad * v * cos(tau * u),
        dy = rad * v * sin(tau * u);
      return [
        cx + dx,
        dy - 0.008,
        z + depth * sqrt(1 - ((dx - side * 0.005) / rx) ** 2 - ((dy - 0.008) / ry) ** 2) + 0.009,
      ];
    };
    irises.push(
      surface(
        32,
        10,
        globe,
        ({ x, y }) => {
          const d = Math.hypot(x - cx, y + 0.008) / rad;
          const glint = 0.5 + 0.45 * sin(23 * Math.atan2(y + 0.008, x - cx));
          const ring = mixed(eyeTint, 0x9b782a, glint * max(0, 0.12 - 5 * y));
          return d < 0.64 || d > 0.94 ? new THREE.Color(0x0e0f11) : ring;
        },
        true,
        0.075,
        true,
      ),
    );
    for (const [dx, dy, r] of [
      [-0.023, 0.027, 0.012],
      [0.033, -0.027, 0.004],
      [-0.004, 0.042, 0.0035],
    ] as const)
      irises.push(oval([cx + dx, dy, z + depth + 0.001], [r, r, 0.006], 0xfffdf3, 0.64, 9));
    const line: Knot[] = [],
      lashes: Knot[] = [];
    for (let i = 0; i <= 8; i++) {
      const u = i / 4 - 1,
        ex = x + side * rx * u;
      const y = ry * sqrt(max(0, 1 - u * u));
      line.push([ex, y - 0.005, z + 0.024 - 0.018 * u, 0.004 + 0.009 * (1 - u * u)]);
      lashes.push([
        ex,
        -0.017 - 0.015 * (1 - u * u),
        front(ex, -0.015) + 0.009,
        0.003 + 0.007 * (1 - u * u),
      ]);
    }
    whites.push(stroke(line, 0x54241c, 6, 16));
    shut.push(stroke(lashes, 0x592c21, 6, 12));
    // Myk nedre øyekant utenpå øyeeplet.
    const cheek: Knot[] = [];
    for (let j = 0; j <= 10; j++) {
      const u = j / 5 - 1,
        ex = x + side * 0.119 * u,
        ey = -0.074 + 0.031 * u * u + 0.012 * u;
      const dz = depth * sqrt(max(0, 1 - ((0.119 * u) / rx) ** 2 - (ey / ry) ** 2));
      cheek.push([ex, ey, max(front(ex, ey), z + dz) + 0.002, 0.003 + 0.016 * (1 - u * u)]);
    }
    whites.push(stroke(cheek, 0xee996d, 6, 12));
    const brow: Knot[] = [];
    for (let i = 0; i <= 6; i++) {
      const u = i / 3 - 1,
        ex = x + side * 0.101 * u,
        y = 0.149 + 0.029 * (1 - u * u) - u * 0.018;
      brow.push([ex, y, front(ex, y) + 0.009, (0.002 + 0.018 * (1 - u * u)) * (1 - u * 0.34)]);
    }
    skull.push(stroke(brow, ({ y }) => mixed(0x562c1a, 0x8e5c38, (y - 0.12) * 7), 7, 13));
  }
}

function hair(s: AlfState, parts: Parts) {
  const r = rng(1361),
    tuft = 0.924 + 0.26 * s.gene.crest;
  // Hver lokk følger samme spiral fra tinningen til den vindblåste spissen.
  function lock(a: number, t: number, spread = 1): P {
    const behind = (1 - cos(a)) * 0.5,
      width =
        (1 - t) ** 1.47 * (1 + 0.32 * sin(Math.PI * t * 1.18)) * (1 - 0.18 * behind * exp(-t * 12));
    // La både lokker og løse hår vokse ut fra innsiden av hodeflaten.
    const root = 1 - THREE.MathUtils.smoothstep(t, 0, 0.115);
    const theta = a + 0.38 * t;
    spread *= 1 - root * (0.094 + 0.168 * behind);
    return [
      0.493 * spread * width * sin(theta) +
        0.13 * t * t -
        0.12 * sin(t * 6.05) * t +
        0.093 * exp(-(((t - 0.8) / 0.115) ** 2)),
      0.251 -
        root * 0.023 -
        (0.474 * behind + 0.053 * sin(a) ** 2) * (1 - t) ** 3 +
        tuft * t * (0.976 - 0.14 * behind),
      0.404 * spread * width * cos(theta) - 0.059 + 0.074 * t + 0.062 * t * t,
    ];
  }
  const dye = (y: number) => mixed(0x869993, 0xfffaec, 0.1 + y * 1.12);
  parts.push(
    surface(
      48,
      20,
      (u, v) => lock(u * tau, v, 0.984),
      (p) => dye(p.y),
      false,
      0.04,
      true,
    ),
  );
  // Kammen har flere lag med egen farge ved rot og spiss.
  for (let i = 0; i < 52; i++) {
    const a = (tau * (i + r() * 0.32)) / 52,
      size = r.range(0.038, 0.056),
      l = r.range(0.52, 1),
      start = r.range(-0.012, 0.013);
    const light = r.range(0.84, 1.13);
    const knots: Knot[] = [];
    for (let j = 0; j < 7; j++) {
      const v = j / 6,
        t = v * l;
      const [x, y, z] = lock(a + sin(v * 4 + i) * 0.043, t, 1 + 0.05 * sin(v * 3.8));
      knots.push([
        x + v * v * sin(a) * 0.087,
        y + start,
        z + 0.025 * cos(a),
        size * (1 - v ** 1.22) * (0.45 + 0.62 * sin(0.38 + v * Math.PI)) + 0.001,
      ]);
    }
    // De innerste punktene får en egen, smal rot slik at panne og nakke ikke får en rett kant.
    const [x, y, z] = knots[0]!;
    knots.unshift([x * 0.84, y + 0.021, z * 0.72, 0.002]);
    parts.push(stroke(knots, (p) => dye(p.y + 0.08).multiplyScalar(light), 6, 13, 0.058));
  }
  // Løse hår får lys gjennom bakkanten og skaper en mykere silhuett.
  for (let i = 0; i < 104; i++) {
    const a = r() * tau,
      l = r.range(0.51, 1.09),
      curl = r.range(0.015, 0.111);
    const strand: Knot[] = [];
    for (let j = 0; j <= 6; j++) {
      const t = (j * l) / 6,
        [x, y, z] = lock(a + 0.14 * sin(t * 6 + i), min(1, t), 1.03 + curl);
      const free = sin(j * 0.68) * curl + 0.174 * t ** 5;
      strand.push([
        x + sin(a) * free,
        y + max(0, t - 1) - 0.15 * t ** 7 * cos(a * 3.5),
        z + cos(a) * free,
        0.0039 * (1 - j / 6) + 0.0006,
      ]);
    }
    parts.push(stroke(strand, 0xfff5cd, 3, 11, 0.17));
  }
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 22; i++) {
      const y = i < 10 ? r.range(0.125, 0.229) : r.range(-0.192, -0.081),
        z = r.range(-0.077, 0.16),
        x = sign * 0.439;
      parts.push(
        stroke(
          [
            [x * 0.76, y + 0.116, z, 0.048],
            [x * 0.96, y, z, 0.026],
            [x * 1.09, y - 0.053, z + 0.033, 0.011],
            [x * r.range(1.09, 1.41), y + (y > 0 ? 0.046 : -0.145), z, 0.0008],
          ],
          (p) => dye(p.y + 0.38),
          5,
          7,
          0.06,
        ),
      );
    }
    // Noen duskete lokker på utsiden av ørene og langs nakken.
    for (let i = 0; i < 18; i++) {
      const y = r.range(-0.204, -0.134),
        h = r.range(0.086, 0.248);
      parts.push(
        stroke(
          [
            [sign * 0.32, y + 0.079, -0.15, 0.027],
            [sign * 0.412, y, -0.113, 0.019],
            [sign * 0.494, y - 0.01, -0.112, 0.009],
            [sign * (0.51 + h), y - h * 0.56, -0.12, 0.001],
          ],
          0xffedcb,
          4,
          8,
          0.07,
        ),
      );
    }
    if (s.gene.horn > 0.16) {
      const tip = s.gene.horn;
      parts.push(
        stroke(
          [
            [sign * 0.426, 0.203, -0.094, 0.067],
            [sign * (0.48 + tip * 0.056), 0.228 + tip * 0.064, -0.061, 0.049],
            [sign * (0.49 + tip * 0.108), 0.247 + tip * 0.185, -0.008, 0.001],
          ],
          (p) => mixed(0x94552c, 0xffde8a, (p.y - 0.2) * 4),
          9,
          10,
        ),
      );
    }
  }
  for (const lock of parts.slice(1)) lock.userData["fine"] = true;
}

// Plaggets snitt. Hver rad gir høyde, bredde og dybde, med mulighet for å forskyve midten.
type Cut = [number, number, number, number?, number?];
function tailor(rows: Cut[], color: Tint, n = 24) {
  return surface(
    n,
    rows.length - 1,
    (u, v) => {
      const [y, x, z, cx = 0, cz = 0] = rows[Math.round(v * (rows.length - 1))]!;
      return [cx + x * sin(u * tau), y, cz + z * cos(u * tau)];
    },
    color,
    false,
    0,
    true,
  );
}
function ribbon(line: Knot[], c: Tint) {
  return stroke(line, c, 4, Math.max(4, line.length * 2));
}
function panel(p: P[], color: number) {
  // Vifte av trekanter med presset kant. Punktene går rundt en konveks flate.
  const g = new THREE.BufferGeometry().setAttribute(
    "position",
    new THREE.Float32BufferAttribute(p.flat(), 3),
  );
  const indices = [];
  for (let i = 1; i < p.length - 1; i++) indices.push(0, i, i + 1);
  g.setIndex(indices);
  g.computeVertexNormals();
  if (g.getAttribute("normal").getZ(0) < 0) {
    g.setIndex(indices.reverse());
    g.computeVertexNormals();
  }
  return tint(g, color, 0);
}
function stripe(parts: Parts, rows: Cut[], n: number, c: number) {
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) * tau) / n;
    const path = rows
      .slice(1, -1)
      .map(([y, x, z, cx = 0, cz = 0]): Knot => [cx + sin(a) * x, y, cz + cos(a) * z, 0.00235]);
    const seam = stroke(path, c, 3, rows.length - 2);
    seam.userData["fine"] = true;
    parts.push(seam);
  }
}
function pants(side: number) {
  const parts: Parts = [];
  const fabric: Cut[] = [
    [-0.674, 0.107, 0.124],
    [-0.661, 0.152, 0.153],
    [-0.632, 0.151, 0.149],
    [-0.599, 0.136, 0.144],
    [-0.572, 0.145, 0.145],
    [-0.39, 0.139, 0.141],
    [-0.345, 0.13, 0.135],
    [-0.284, 0.143, 0.141],
    [-0.04, 0.145, 0.158],
    [0.09, 0.137, 0.145],
    [0.12, 0.018, 0.02],
  ];
  parts.push(tailor(fabric, ({ y }) => mixed(0x081824, 0x193d42, 0.66 - 0.27 * sin(26 * y)), 20));
  stripe(parts, fabric, 20, 0x375650);
  // Lærsko med dobbel sålekant og lisser.
  const shoe: Cut[] = [
    [-0.805, 0.122, 0.175, 0, 0.054],
    [-0.797, 0.15, 0.207, side * 0.009, 0.069],
    [-0.765, 0.15, 0.212, side * 0.009, 0.069],
    [-0.745, 0.151, 0.215, side * 0.009, 0.069],
    [-0.694, 0.142, 0.196, side * 0.008, 0.065],
    [-0.667, 0.132, 0.163, 0, 0.028],
    [-0.586, 0.118, 0.135],
    [-0.57, 0.023, 0.02],
  ];
  parts.push(
    tailor(shoe, ({ y, z }) =>
      y < -0.761 ? new THREE.Color(0x291b19) : mixed(0x502e24, 0x9a6142, z * 2.8),
    ),
  );
  for (let i = 0; i < 3; i++) {
    const z = 0.147 + i * 0.027,
      y = -0.64 - i * 0.016;
    parts.push(
      ribbon(
        [
          [-0.056, y - 0.012, z, 0.006],
          [0, y, z + 0.006, 0.007],
          [0.056, y - 0.012, z, 0.006],
        ],
        0xd3aa76,
      ),
    );
  }
  return parts;
}

function sleeve(side: number) {
  const parts: Parts = [];
  const rows: Cut[] = [
    [-0.779, 0.072, 0.077, 0.101, 0.044],
    [-0.772, 0.116, 0.123, 0.101, 0.044],
    [-0.737, 0.11, 0.121, 0.1, 0.046],
    [-0.526, 0.096, 0.102, 0.098, 0.031],
    [-0.473, 0.107, 0.107, 0.095, 0.013],
    [-0.42, 0.099, 0.101, 0.087, 0.011],
    [-0.312, 0.104, 0.114, 0.068, 0],
    [-0.065, 0.123, 0.143, 0.02, 0],
    [0.005, 0.106, 0.118, 0, 0],
    [0.065, 0.075, 0.08, -0.016, 0],
    [0.073, 0.016, 0.019, -0.021, 0],
  ];
  for (const row of rows) row[3] = side * (row[3] ?? 0);
  parts.push(
    tailor(rows, ({ y, z }) => mixed(dark, jacket, 0.68 + z * 1.3 + 0.15 * cos(y * 27)), 20),
  );
  stripe(parts, rows, 20, 0x478383);
  const x = 0.101 * side;
  parts.push(
    tailor(
      [
        [-0.81, 0.086, 0.1, x, 0.044],
        [-0.796, 0.1, 0.108, x, 0.044],
        [-0.74, 0.094, 0.1, x, 0.044],
      ],
      linen,
      14,
    ),
  );
  parts.push(
    oval(
      [x, -0.89, 0.054],
      [0.086, 0.137, 0.079],
      ({ y }) => mixed(shade, skin, (-y - 0.75) * 5),
      0,
      14,
      side * -0.06,
    ),
  );
  for (let i = 0; i < 4; i++) {
    const z = 0.131 - i * 0.044,
      h = -1.057 + 0.009 * (i - 1) ** 2;
    parts.push(
      stroke(
        [
          [x, -0.906, z, 0.025],
          [x, -0.982, z, 0.025],
          [x - side * 0.023, h, z + 0.02, 0.02],
          [x - side * 0.045, h + 0.015, z + 0.02, 0.008],
        ],
        ({ y }) => mixed(0xcb6445, skin, (-y - 0.88) * 5),
        6,
        7,
      ),
    );
  }
  parts.push(
    stroke(
      [
        [x, -0.862, 0.074, 0.041],
        [x - side * 0.063, -0.902, 0.14, 0.033],
        [x - side * 0.076, -0.952, 0.151, 0.026],
        [x - side * 0.069, -0.96, 0.158, 0.004],
      ],
      skin,
    ),
  );
  return parts;
}

const brooch: P = [0.236, 0.475, 0.193];
function coat(s: AlfState) {
  const parts: Parts = [];
  const cloth: Cut[] = [
    [-0.113, 0.014, 0.014],
    [-0.107, 0.347, 0.242],
    [-0.084, 0.351, 0.24],
    [0.149, 0.337, 0.231],
    [0.36, 0.32, 0.224],
    [0.54, 0.345, 0.219],
    [0.725, 0.381, 0.198],
    [0.804, 0.355, 0.182],
    [0.86, 0.245, 0.138],
    [0.929, 0.139, 0.116],
    [0.95, 0.002, 0.003],
  ];
  parts.push(
    tailor(
      cloth,
      ({ x, y, z }) => mixed(dark, jacket, 0.6 + 0.4 * z - 0.3 * abs(x) + 0.17 * cos(y * 10)),
      32,
    ),
  );
  stripe(parts, cloth, 32, 0x498787);
  parts.push(oval([0, 0.928, 0], [0.161, 0.15, 0.139], 0xb5653d));
  // Vest, skjorte og slips i egne lag over brystet.
  parts.push(
    panel(
      [
        [-0.188, 0.68, 0.199],
        [0, 0.786, 0.211],
        [0.188, 0.68, 0.199],
        [0.078, 0.156, 0.245],
        [0, 0.083, 0.248],
        [-0.078, 0.156, 0.245],
      ],
      0x103f4a,
    ),
  );
  parts.push(
    panel(
      [
        [-0.176, 0.867, 0.206],
        [0.176, 0.867, 0.206],
        [0.132, 0.638, 0.227],
        [0, 0.47, 0.246],
        [-0.132, 0.638, 0.227],
      ],
      linen,
    ),
  );
  parts.push(
    panel(
      [
        [-0.045, 0.752, 0.215],
        [0.045, 0.752, 0.215],
        [0.071, 0.593, 0.243],
        [0, 0.502, 0.257],
        [-0.071, 0.593, 0.243],
      ],
      0x7e602c,
    ),
  );
  parts.push(oval([0, 0.78, 0.212], [0.054, 0.055, 0.024], 0xc3964e));
  for (let i = 0; i < 4; i++)
    for (const sign of [-1, 1])
      parts.push(
        oval(
          [sign * 0.022, 0.601 + 0.038 * i, 0.246 - i * 0.007],
          [0.009, 0.009, 0.005],
          linen,
          0,
          6,
        ),
      );
  const trim = new THREE.Color().setHSL(0.085 + 0.026 * cos(s.hue * tau), 0.64, 0.49).getHex();
  for (const a of [-1, 1]) {
    parts.push(
      panel(
        [
          [a * 0.17, 0.934, 0.152],
          [a * 0.009, 0.862, 0.223],
          [a * 0.097, 0.696, 0.244],
          [a * 0.163, 0.816, 0.217],
        ],
        linen,
      ),
    );
    parts.push(
      panel(
        [
          [a * 0.158, 0.901, 0.16],
          [a * 0.292, 0.772, 0.163],
          [a * 0.207, 0.742, 0.199],
          [a * 0.079, 0.416, 0.249],
        ],
        0x327e79,
      ),
    );
    parts.push(
      panel(
        [
          [a * 0.278, 0.71, 0.172],
          [a * 0.191, 0.753, 0.209],
          [a * 0.064, 0.414, 0.251],
          [a * 0.104, 0.16, 0.247],
          [a * 0.17, 0.361, 0.227],
        ],
        0x26717a,
      ),
    );
    parts.push(
      ribbon(
        [
          [a * 0.158, 0.901, 0.166, 0.004],
          [a * 0.19, 0.734, 0.217, 0.005],
          [a * 0.072, 0.421, 0.252, 0.005],
          [a * 0.096, 0.159, 0.25, 0.003],
        ],
        braid,
      ),
    );
    parts.push(
      ribbon(
        [
          [a * 0.292, 0.772, 0.169, 0.003],
          [a * 0.205, 0.742, 0.205, 0.004],
          [a * 0.277, 0.71, 0.18, 0.004],
          [a * 0.164, 0.371, 0.232, 0.002],
        ],
        0x88b2a2,
      ),
    );
    parts.push(
      panel(
        [
          [a * 0.165, 0.191, 0.216],
          [a * 0.312, 0.202, 0.118],
          [a * 0.312, 0.143, 0.121],
          [a * 0.286, 0.099, 0.151],
          [a * 0.18, 0.091, 0.213],
        ],
        0x1b5861,
      ),
    );
    parts.push(
      ribbon(
        [
          [a * 0.157, 0.211, 0.225, 0.011],
          [a * 0.231, 0.216, 0.202, 0.013],
          [a * 0.319, 0.226, 0.12, 0.009],
        ],
        0x0b3039,
      ),
    );
    parts.push(
      ribbon(
        [
          [a * 0.05, 0.119, 0.24, 0.005],
          [a * 0.083, 0.016, 0.239, 0.005],
          [a * 0.131, -0.097, 0.23, 0.007],
        ],
        0x082c36,
      ),
    );
  }
  for (let i = 0; i < 3; i++) {
    const y = 0.421 - i * 0.134;
    parts.push(
      oval([0, y, 0.249], [0.029, 0.029, 0.012], bronze),
      oval([0, y + 0.003, 0.258], [0.022, 0.022, 0.01], gold),
      oval([0, y, 0.267], [0.011, 0.011, 0.005], 0x80431a, 0, 8),
    );
  }
  // Brosjen skifter farge med humøret. En lenke av små ringer går ned til jakkelomma.
  const [x, y, z] = brooch;
  parts.push(oval([x, y, z], [0.078, 0.079, 0.029], bronze, 0, 20));
  parts.push(tint(at(new THREE.TorusGeometry(0.067, 0.009, 6, 24), x, y, z + 0.021), gold, 0.09));
  parts.push(oval([x, y, z + 0.024], [0.054, 0.054, 0.009], 0x655138));
  for (let i = 0; i < 12; i++) {
    const a = (i * tau) / 12;
    parts.push(
      oval(
        [x + 0.047 * sin(a), y + 0.047 * cos(a), z + 0.033],
        [0.005, 0.008, 0.004],
        trim,
        0.1,
        6,
        -a,
      ),
    );
  }
  parts.push(oval([x, y + 0.086, z], [0.019, 0.018, 0.016], gold));
  for (let i = 0; i < 21; i++) {
    const u = i / 20;
    parts.push(
      oval(
        [
          x - 0.066 * sin(u * Math.PI) + 0.044 * u,
          y - 0.072 - 0.18 * u,
          0.192 + 0.032 * sin(u * Math.PI) - 0.029 * u,
        ],
        [0.006, 0.008, 0.006],
        i % 2 ? gold : trim,
        0.04,
        6,
      ),
    );
  }
  // Halen og lysflekkene er synlige når han har ryggen til.
  const tail = s.gene.tail;
  parts.push(
    stroke(
      [
        [0, 0.08, -0.188, 0.054],
        [-0.038, 0.035, -0.32, 0.046],
        [-0.126, 0.134, -0.344 - tail * 0.23, 0.032],
        [-0.08, 0.181 + tail * 0.33, -0.385 - tail * 0.32, 0.024],
      ],
      0xb47349,
      8,
      14,
    ),
  );
  parts.push(
    oval(
      [-0.079, 0.191 + tail * 0.33, -0.386 - tail * 0.32],
      [0.065, 0.101, 0.06],
      0xffe5b1,
      0.1,
      10,
      -0.43,
    ),
  );
  for (let i = 0; i < Math.round(s.gene.glow * 16); i++) {
    const a = (i + 1) * 2.4,
      rad = 0.047 * sqrt(i + 1);
    parts.push(
      oval(
        [sin(a) * rad, 0.548 + cos(a) * rad, -0.221 + 0.09 * sin(a) ** 2 * rad],
        [0.015, 0.026, 0.011],
        0xffdf82,
        0.73,
        8,
        a,
      ),
    );
  }
  return parts;
}

type Pose = {
  time: number;
  stride: number;
  walk: number;
  greeting: number;
  gaze: number;
  distant: boolean;
  reduced: boolean;
};
export class ForestTroll {
  readonly root = new THREE.Group();
  private readonly fabric = paint({}, { glow: true, rim: 0.54, fill: 0.11 });
  private readonly gem = new THREE.MeshBasicMaterial();
  private readonly lamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.033, 1), this.gem);
  private distant = false;
  private readonly legs: THREE.Mesh[] = [];
  private readonly arms: THREE.Mesh[] = [];
  private readonly head = new THREE.Group();
  private readonly eyes = new THREE.Group();
  private readonly pupils: THREE.Mesh;
  private readonly sleeping: THREE.Mesh;
  private readonly ears: THREE.Mesh[] = [];
  private readonly hair: THREE.Mesh;
  readonly height: number;
  readonly eyeY: number;
  readonly hip: number;
  readonly scale: number;
  readonly hands: number;

  constructor(s: AlfState) {
    const g = s.gene,
      wide = 0.935 + g.round * 0.32;
    this.hip = 0.805 * (0.936 + g.legs * 0.32);
    this.hands = 0.951 + g.arms * 0.235;
    this.eyeY = this.hip + 1.341;
    this.height = this.eyeY + 1.225 + 0.254 * g.crest;
    this.scale = (1.13 + min(12, s.stage) * 0.045) / 3.44;
    const body = part(coat(s), this.fabric, "Skredderjakke");
    body.position.y = this.hip;
    body.scale.set(wide, 1, wide);
    this.root.add(body, this.head);
    this.lamp.position.set(...brooch);
    this.lamp.position.z += 0.038;
    this.lamp.scale.z = 0.54;
    body.add(this.lamp);
    const skull: Parts = [],
      gaze: Parts = [],
      pupils: Parts = [],
      asleep: Parts = [],
      tuft: Parts = [];
    face(skull);
    eyes(s, skull, gaze, pupils, asleep);
    hair(s, tuft);
    this.head.position.y = this.eyeY;
    this.head.scale.set(0.984 + g.round * 0.08, 1, 1);
    this.pupils = part(pupils, this.fabric, "Iris");
    this.eyes.add(part(gaze, this.fabric, "Øyne"), this.pupils);
    this.sleeping = part(asleep, this.fabric, "Lukkede øyne");
    this.hair = part(tuft, this.fabric, "Hårtopp");
    this.head.add(part(skull, this.fabric, "Ansikt"), this.eyes, this.sleeping, this.hair);
    for (const a of [-1, 1]) {
      const e = part(ear(a), this.fabric, "Øre");
      e.geometry.translate(-a * 0.376, 0, 0);
      e.position.x = a * 0.376;
      this.ears.push(e);
      this.head.add(e);
      const leg = part(pants(a), this.fabric, "Bukse og støvel");
      leg.position.set(a * 0.152 * wide, this.hip, 0);
      leg.scale.set(wide, this.hip / 0.805, wide);
      this.legs.push(leg);
      this.root.add(leg);
      const arm = part(sleeve(a), this.fabric, "Erme og hånd");
      arm.position.set(a * 0.342 * wide, this.hip + 0.754, 0);
      arm.scale.set(1 + g.arms * 0.104, this.hands, 1 + g.arms * 0.105);
      this.arms.push(arm);
      this.root.add(arm);
    }
  }
  pose(s: AlfState, p: Pose) {
    if (p.distant !== this.distant) {
      this.distant = p.distant;
      this.root.traverse((o) => {
        if (o instanceof THREE.Mesh && o.geometry.userData["coarseCount"]) {
          o.geometry.setDrawRange(0, p.distant ? o.geometry.userData["coarseCount"] : Infinity);
        }
      });
    }
    const mood = moodOf(s),
      sleep = mood === "sover",
      tired = mood === "trøtt";
    const t = p.reduced ? 0 : p.time,
      wave = p.reduced || sleep ? 0 : p.greeting,
      step = sleep ? 0 : p.walk;
    const cycle = sin(p.stride),
      swing = step * cycle;
    const breathe = sin(t * (sleep ? 1.3 : 2.42));
    const singing = s.doing === "sing" && !sleep && !p.reduced;
    const nod = singing
      ? 0.064 * sin(t * 8) - 0.088
      : s.doing === "gather" && !p.reduced
        ? 0.122
        : 0;
    const blink = Math.min(1, abs(((t + 1.61) % 3.72) - 1.86) * 10);
    const open = sleep ? 0 : blink * (tired ? 0.62 : 1 - 0.12 * wave);
    this.eyes.visible = open > 0.18;
    this.eyes.scale.y = max(0.02, open);
    this.sleeping.visible = !this.eyes.visible;
    this.pupils.position.x = 0.004 * sin(t * 2.16) + 0.004 * p.gaze;
    this.pupils.position.y = 0.002 * sin(t * 1.54);
    this.head.rotation.set(
      sleep ? 0.26 : tired ? 0.107 : -0.034 + 0.025 * breathe - 0.065 * wave + nod,
      p.gaze * 0.54 + 0.046 * sin(t * 0.86),
      sleep ? -0.19 : 0.036 * sin(t * 1.44) + 0.11 * wave,
    );
    this.hair.rotation.z = 0.016 * sin(t * 2.18) + 0.024 * swing;
    this.gem.color
      .setHex(MOOD[mood])
      .multiplyScalar(1.2 + 0.25 * sin(3 * t) + (singing ? 0.65 : 0));
    for (let i = 0; i < 2; i++) {
      const a = i * 2 - 1;
      const leg = this.legs[i]!,
        arm = this.arms[i]!;
      leg.rotation.x = sleep ? -1.12 : a * swing * 0.49;
      leg.position.y = this.hip + 0.057 * step * max(0, a * cos(p.stride));
      arm.rotation.x = sleep
        ? -0.4
        : s.carry >= 0
          ? -1.38
          : -0.073 - a * swing * 0.34 - 0.036 * breathe;
      arm.rotation.z =
        a *
        (s.carry >= 0
          ? -0.27
          : 0.034 + 0.026 * breathe + (i === 0 ? wave * (1.88 + 0.22 * sin(t * 13)) : 0));
      this.ears[i]!.rotation.z = a * (0.024 * sin(3 * t + i) + 0.12 * wave - (tired ? 0.112 : 0));
    }
    this.root.position.y = sleep ? -this.hip * 0.54 : 0.013 * breathe + 0.036 * step * abs(cycle);
    this.root.rotation.set(sleep ? 0.105 : 0.03 * step, 0, -0.036 * swing);
  }
  dispose() {
    this.root.removeFromParent();
    this.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) obj.geometry.dispose();
    });
    this.fabric.dispose();
    this.gem.dispose();
  }
}
