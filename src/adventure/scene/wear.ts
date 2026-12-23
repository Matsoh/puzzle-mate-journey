// Det heltene kan ha på seg fra garderoben: hatter, briller, skjerf, sekk, ballong og vinger. Alt er formet i
// kode, i riktig størrelse for hver helt. Hva som finnes og hva det koster står i src/lib/wardrobe.ts.
import * as THREE from "three";
import { star } from "./forest";
import { at, branch, merge, mixed, paint, slab, tint } from "./kit";

export type Kind = "mike" | "fluffy";
/** Hvor på kroppen tingen sitter. `body` følger hele kroppen (kappa). */
export type Anchor = "head" | "face" | "neck" | "back" | "body";
/** `glass`: nummeret på en del som er farget glass (solbrillene), så øyet skimtes bak. */
export type Gear = { at: Anchor; parts: THREE.BufferGeometry[]; glass?: number };

const lathe = (pts: [number, number][], seg = 20) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);
const C = (hex: number) => new THREE.Color(hex);
const ball = (r: number, x: number, y: number, z: number, color: number, glow = 0, s: [number, number, number] = [1, 1, 1]) => tint(at(new THREE.SphereGeometry(r, 10, 8), x, y, z, 0, 0, 0, s), color, glow);
const box = (w: number, h: number, d: number, x: number, y: number, z: number, color: number, rx = 0, ry = 0, rz = 0, glow = 0) => tint(at(new THREE.BoxGeometry(w, h, d), x, y, z, rx, ry, rz), color, glow);
/** Bøyer en form til siden jo høyere opp den er (luer med tupp). */
const droop = (g: THREE.BufferGeometry, top: number, side: number, down: number) => { const p = g.attributes["position"]!; for (let i = 0; i < p.count; i++) { const t = Math.max(0, p.getY(i) / top); p.setXYZ(i, p.getX(i) + side * t * t, p.getY(i) - down * t * t * t, p.getZ(i)); } g.computeVertexNormals(); return g; };

/** Hatter lages med bunnradius 1 og skaleres til hodet: Mike har den mellom ørene, Fluffy over hele hodet. */
const HEAD: Record<Kind, [number, number, number]> = { mike: [0.37, 0.4, 0.33], fluffy: [0.4, 0.38, 0.39] };
function hat(id: string): THREE.BufferGeometry | null {
  switch (id) {
    case "lue": return merge([tint(lathe([[1.02, 0.1], [1.03, 0.3], [0.9, 0.62], [0.58, 0.9], [0, 1.02]]), (p) => (Math.floor(p.y * 6.5) % 2 ? C(0xf4f0e6) : C(0xd8402f)), 0), tint(lathe([[1, -0.06], [1.14, 0], [1.14, 0.2], [1, 0.26]]), 0xf4f0e6, 0), tint(at(new THREE.IcosahedronGeometry(0.26, 1), 0, 1.14, 0), 0xf4f0e6, 0.1)]);
    case "nisse": return merge([tint(droop(lathe([[1, 0.16], [0.82, 0.6], [0.52, 1.12], [0.24, 1.62], [0, 1.95]], 16), 1.95, 1.05, 0.75), (p) => mixed(0xb8201f, 0xe8402f, p.y / 1.4), 0), tint(lathe([[1, -0.06], [1.17, 0], [1.17, 0.24], [1, 0.3]]), 0xfdfaf2, 0.05), tint(at(new THREE.IcosahedronGeometry(0.25, 1), 1.05, 1.12, 0), 0xfdfaf2, 0.1)]);
    case "caps": return merge([tint(lathe([[1.03, 0], [1.01, 0.3], [0.8, 0.62], [0.4, 0.8], [0, 0.85]]), (p) => (p.z > 0.55 ? C(0xf4f0e6) : C(0x2f6fd6)), 0), tint(at(new THREE.CylinderGeometry(1, 1, 0.07, 18, 1, false, -Math.PI / 2, Math.PI), 0, 0.02, 0.78, 0.14, 0, 0, [0.96, 1, 0.78]), 0x1f4fa8, 0), ball(0.1, 0, 0.87, 0, 0xf4f0e6)]);
    case "krans": return merge([tint(at(new THREE.TorusGeometry(1, 0.1, 6, 22), 0, 0.14, 0, Math.PI / 2), 0x4f9a3c, 0), ...Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * 6.283, x = Math.sin(a) * 1.02, z = Math.cos(a) * 1.02, c = [0xff7aa8, 0xffffff, 0xffd23f, 0xb388ff][i % 4]!; return merge([ball(0.2, x, 0.2, z, c, 0.12, [1, 0.6, 1]), ball(0.09, x, 0.3, z, 0xffb02e, 0.3)]); })]);
    case "trollhatt": return merge([tint(lathe([[1.62, 0.02], [1.56, 0.12], [1, 0.16], [0.98, 0.02]]), 0x2f3da8, 0), tint(droop(lathe([[1, 0.12], [0.82, 0.62], [0.52, 1.32], [0.24, 1.96], [0, 2.32]], 16), 2.32, -0.55, 0.3), (p) => mixed(0x3344b8, 0x7a4fd6, p.y / 2), 0), tint(lathe([[1.02, 0.16], [1.04, 0.38], [0.94, 0.4]]), 0xffc62e, 0.25), ...star(0.2, 0.05, 0xffd24a, 0.7).map((s) => at(s, 0.2, 0.92, 0.66, -0.3)), ...star(0.13, 0.05, 0xffd24a, 0.7).map((s) => at(s, -0.3, 1.36, 0.42, -0.35))]);
    case "viking": return merge([tint(lathe([[1.05, 0], [1.03, 0.3], [0.8, 0.66], [0.4, 0.86], [0, 0.9]]), (p) => mixed(0x8a94a2, 0xc9d1dc, p.y), 0), tint(lathe([[1.06, -0.04], [1.12, 0.02], [1.12, 0.16], [1.06, 0.2]]), 0xffc62e, 0.15), box(0.16, 0.5, 0.1, 0, -0.06, 1.04, 0xffc62e), ...[-1, 1].map((k) => tint(branch([[k * 0.95, 0.34, 0, 0.2], [k * 1.42, 0.5, 0, 0.16], [k * 1.62, 0.98, 0, 0.04]], 7), (p) => mixed(0xd9c9a8, 0xfffaf0, p.y), 0)), ball(0.12, 0, 0.92, 0, 0xffc62e, 0.15)]);
  }
  return null;
}
/** Sopphatten og bladkappen fra blåklokkene. */
function mushroomHat(): THREE.BufferGeometry {
  const spots = Array.from({ length: 8 }, (_, i) => { const a = i * 2.4, t = 0.25 + (i % 3) * 0.17; return ball(0.075 + (i % 2) * 0.025, Math.sin(a) * t * 1.05, 0.47 - t * t * 0.75, Math.cos(a) * t * 1.05, 0xfff7e2, 0.15); });
  return merge([tint(lathe([[0.62, 0], [0.66, 0.06], [0.58, 0.24], [0.36, 0.42], [0, 0.5]], 26), (p) => mixed(0xff6a46, 0xd2352c, Math.hypot(p.x, p.z) / 0.66), 0.05), tint(at(new THREE.CylinderGeometry(0.6, 0.4, 0.09, 24), 0, -0.02, 0), 0xffe9c9, 0.25), ...spots]);
}
function leafCape(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 13; i++) { const row = i < 5 ? 0 : i < 9 ? 1 : 2, n = [5, 4, 4][row]!, k = i - [0, 5, 9][row]!, g = new THREE.SphereGeometry(0.2, 8, 6); g.scale(0.85, 1.7, 0.16); parts.push(tint(at(g, (k - (n - 1) / 2) * 0.24, 1.02 - row * 0.3, -0.5 - row * 0.09, 0.28, 0, (k - (n - 1) / 2) * 0.12), (p) => mixed(0x3f9a3a, 0xa6d94a, (p.y + p.x) * 0.5 + 0.1 * row), 0)); }
  parts.push(tint(at(new THREE.TorusGeometry(0.42, 0.055, 6, 22, Math.PI), 0, 1.16, -0.05, Math.PI / 2 + 0.2, 0, Math.PI), 0x7a5238, 0), ball(0.08, 0, 1.12, 0.46, 0xffc34d, 0.8));
  return merge(parts);
}

function glasses(kind: Kind, dark: boolean): THREE.BufferGeometry[] {
  const frame = dark ? 0x14161c : 0x4a2f1c, parts: THREE.BufferGeometry[] = [], glass: THREE.BufferGeometry[] = [];
  const lens = (x: number, r: number) => { parts.push(tint(at(new THREE.TorusGeometry(r, r * 0.11, 7, 26), x, 0, 0.02), frame, 0)); if (dark) { glass.push(tint(at(new THREE.CircleGeometry(r * 0.96, 22), x, 0, 0.03), (p) => mixed(0x2a3a52, 0x05070b, ((p.y - 0) / r) * 0.5 + 0.5), 0)); parts.push(tint(at(new THREE.PlaneGeometry(r * 0.5, r * 0.12), x - r * 0.25, r * 0.42, 0.045, 0, 0, 0.6), 0xffffff, 0.7)); } };
  if (kind === "mike") { lens(0, 0.31); parts.push(box(0.1, 0.045, 0.045, -0.38, 0.02, 0, frame), box(0.26, 0.045, 0.045, 0.46, 0.02, 0, frame), box(0.04, 0.045, 0.36, -0.44, 0.02, -0.18, frame), box(0.04, 0.045, 0.36, 0.6, 0.02, -0.18, frame)); }
  else { lens(-0.19, 0.155); lens(0.19, 0.155); parts.push(box(0.1, 0.03, 0.03, 0, 0.03, 0.02, frame), box(0.03, 0.03, 0.3, -0.36, 0.02, -0.14, frame, 0, 0.25), box(0.03, 0.03, 0.3, 0.36, 0.02, -0.14, frame, 0, -0.25)); }
  return glass.length ? [merge(parts), merge(glass)] : [merge(parts)];
}
function moustache(kind: Kind): THREE.BufferGeometry {
  const s = kind === "mike" ? 1 : 0.72, y = kind === "mike" ? -0.34 : -0.23, z = kind === "mike" ? -0.06 : 0.05;
  return merge([-1, 1].flatMap((k) => [tint(at(new THREE.SphereGeometry(0.1, 9, 7), k * 0.11 * s, y, z, 0, 0, k * 0.3, [1.5 * s, 0.6 * s, 0.5]), 0x4a2f1c, 0), tint(at(new THREE.SphereGeometry(0.06, 8, 6), k * 0.26 * s, y + 0.04 * s, z, 0, 0, k * 0.9, [1.4 * s, 0.5 * s, 0.45]), 0x5c3b24, 0)]));
}
function bow(): THREE.BufferGeometry { return merge([...[-1, 1].map((k) => tint(at(new THREE.ConeGeometry(0.11, 0.2, 4), k * 0.11, 0, 0.02, 0, 0, k * Math.PI / 2, [1, 1, 0.5]), (p) => mixed(0xb8201f, 0xf0503a, Math.abs(p.x) * 5), 0)), ball(0.055, 0, 0, 0.04, 0xa01a1a)]); }
function scarf(kind: Kind): THREE.BufferGeometry {
  const [rx, rz, fx, fz] = kind === "mike" ? [0.53, 0.39, -0.26, 0.4] : [0.3, 0.3, -0.12, 0.3], stripe = (p: THREE.Vector3) => (Math.floor((Math.atan2(p.x / rx, p.z / rz) + 3.2) * 3.2) % 2 ? C(0xf4f0e6) : C(0x2f6fd6));
  return merge([tint(at(new THREE.TorusGeometry(1, 0.15, 7, 26), 0, 0, 0, Math.PI / 2, 0, 0, [rx, rz, 0.55]), stripe, 0), tint(at(new THREE.BoxGeometry(0.15, 0.36, 0.05), fx, -0.2, fz, 0.12, 0, 0.1), (p) => (Math.floor((p.y + 1) * 9) % 2 ? C(0xf4f0e6) : C(0x2f6fd6)), 0)]);
}
function medal(): THREE.BufferGeometry { return merge([box(0.05, 0.2, 0.02, -0.07, 0.1, 0, 0x2f6fd6, 0, 0, -0.55), box(0.05, 0.2, 0.02, 0.07, 0.1, 0, 0xd8402f, 0, 0, 0.55), tint(at(new THREE.CylinderGeometry(0.105, 0.105, 0.03, 18), 0, -0.06, 0.02, Math.PI / 2), 0xffc62e, 0.3), ...star(0.06, 0.02, 0xfff0a0, 0.6).map((s) => at(s, 0, -0.06, 0.045))]); }
function backpack(kind: Kind): THREE.BufferGeometry {
  const s = kind === "mike" ? 1 : 0.7;
  return at(merge([tint(slab(0.54, 0.26, 0.52, 0.06).rotateX(Math.PI / 2), (p) => mixed(0xc96a1f, 0xf09a3a, p.y + 0.5), 0), tint(at(slab(0.56, 0.1, 0.24, 0.04).rotateX(Math.PI / 2), 0, 0.17, -0.03), 0x9a4a14, 0), tint(at(slab(0.3, 0.08, 0.2, 0.03).rotateX(Math.PI / 2), 0, -0.1, -0.15), 0xffc34d, 0), ball(0.04, 0, 0.08, -0.15, 0xffe27a, 0.4), box(0.07, 0.5, 0.05, -0.2, 0, 0.14, 0x7a4a2a), box(0.07, 0.5, 0.05, 0.2, 0, 0.14, 0x7a4a2a)]), 0, 0, -0.13 * s, 0, 0, 0, s);
}
function wing(side: number): THREE.BufferGeometry {
  const s = new THREE.Shape(); s.moveTo(0, -0.12); s.quadraticCurveTo(0.12, 0.5, 0.62, 0.72); s.quadraticCurveTo(1, 0.7, 0.92, 0.36); s.quadraticCurveTo(0.74, 0.14, 0.52, 0.06); s.quadraticCurveTo(0.82, -0.12, 0.74, -0.42); s.quadraticCurveTo(0.42, -0.6, 0.06, -0.3); s.closePath();
  const g = new THREE.ShapeGeometry(s, 8); if (side < 0) g.scale(-1, 1, 1);
  return tint(g, (p) => mixed(0xffffff, 0x8fd8ff, Math.hypot(p.x, p.y) * 0.95), 0.28);
}
function balloon(): THREE.BufferGeometry[] {
  return [merge([tint(at(new THREE.SphereGeometry(0.26, 16, 12), 0, 0.3, 0, 0, 0, 0, [1, 1.2, 1]), (p) => mixed(0xc8201f, 0xff5a44, p.y * 1.4 + p.x), 0.06), tint(at(new THREE.ConeGeometry(0.05, 0.08, 6), 0, -0.03, 0), 0xb01a1a, 0), ball(0.06, -0.1, 0.44, 0.19, 0xffffff, 0.5, [1, 1.4, 0.5])]), tint(new THREE.CylinderGeometry(0.008, 0.008, 1, 4).translate(0, 0.5, 0), 0xf4f0e6, 0)];
}

const cache = new Map<string, Gear | null>();
/** Tingen i riktig størrelse for helten, eller null hvis den ikke er noe man ser (farger og spor). */
export function gear(id: string, kind: Kind): Gear | null {
  const key = `${id}:${kind}`; if (cache.has(key)) return cache.get(key)!;
  const [hx, hy, hz] = HEAD[kind], h = hat(id); let out: Gear | null = null;
  if (h) out = { at: "head", parts: [h.scale(hx, hy, hz)] };
  else if (id === "sopphatt") out = { at: "head", parts: [mushroomHat().scale(kind === "mike" ? 1 : 0.82, kind === "mike" ? 1 : 0.82, kind === "mike" ? 1 : 0.82).translate(0, 0, kind === "mike" ? 0 : 0.04)] };
  else if (id === "bladkappe") out = { at: "body", parts: [kind === "mike" ? leafCape() : leafCape().scale(0.8, 0.8, 0.8)] };
  else if (id === "briller") out = { at: "face", parts: glasses(kind, false) };
  else if (id === "solbriller") out = { at: "face", parts: glasses(kind, true), glass: 1 };
  else if (id === "bart") out = { at: "face", parts: [moustache(kind)] };
  else if (id === "sloyfe") out = { at: "neck", parts: [at(bow(), 0, kind === "mike" ? -0.03 : 0, kind === "mike" ? 0.375 : 0.3)] };
  else if (id === "skjerf") out = { at: "neck", parts: [scarf(kind)] };
  else if (id === "medalje") out = { at: "neck", parts: [at(medal(), 0, kind === "mike" ? -0.02 : -0.04, kind === "mike" ? 0.375 : 0.31)] };
  else if (id === "sekk") out = { at: "back", parts: [backpack(kind)] };
  else if (id === "vinger") out = { at: "back", parts: [wing(1), wing(-1)].map((g) => g.scale(kind === "mike" ? 1 : 0.72, kind === "mike" ? 1 : 0.72, 1)) };
  else if (id === "ballong") out = { at: "back", parts: balloon() };
  cache.set(key, out); return out;
}
let shared: THREE.Material | null = null;
let tinted: THREE.Material | null = null;
export const glassPaint = () => (tinted ??= paint({ transparent: true, opacity: 0.66, depthWrite: false }, { rim: 0.5 }));
export const gearPaint = () => (shared ??= paint({ side: THREE.DoubleSide }, { glow: true, rim: 0.8, fill: 0.16 }));
