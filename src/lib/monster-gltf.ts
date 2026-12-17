// UTVIKLERVERKTØY – appen importerer aldri denne fila. Den brukes av scripts/monsters.ts (og testene)
// til å bake en glTF-modell med skjelett om til det lille GMON-formatet i monster-mesh.ts:
//   · skjelettet regnes ut her, én gang, for noen få tidspunkt i en animasjon ("bilder")
//   · fargen hentes fra modellens fargekart og legges i hvert hjørne
// Dermed trenger 3D-fila verken skjelett, teksturer eller en glTF-leser.

import type { MonsterClip, MonsterSource } from "./monster-mesh";

export type Atlas = { width: number; height: number; channels: number; data: Uint8Array };
export type BakeClip = { name: string; animation: string | null; frames: number };
export type BakeInfo = { verts: number; tris: number; min: number[]; max: number[]; animations: string[]; clips: MonsterClip[] };

type Accessor = { bufferView?: number; byteOffset?: number; componentType: number; count: number; type: string; normalized?: boolean; sparse?: unknown };
type BufferView = { buffer: number; byteOffset?: number; byteLength: number; byteStride?: number };
type Node = { name?: string; children?: number[]; mesh?: number; skin?: number; matrix?: number[]; translation?: number[]; rotation?: number[]; scale?: number[] };
type Primitive = { attributes: Record<string, number>; indices?: number; material?: number; mode?: number };
type Sampler = { input: number; output: number; interpolation?: string };
type Channel = { sampler: number; target: { node?: number; path: string } };
type Gltf = {
  accessors: Accessor[]; bufferViews: BufferView[]; nodes: Node[];
  scenes?: { nodes: number[] }[]; scene?: number;
  meshes: { primitives: Primitive[] }[];
  skins?: { joints: number[]; inverseBindMatrices?: number }[];
  materials?: { pbrMetallicRoughness?: { baseColorFactor?: number[]; baseColorTexture?: { index: number } } }[];
  textures?: { source?: number }[];
  animations?: { name?: string; channels: Channel[]; samplers: Sampler[] }[];
};

const SIZE: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const need = <T>(v: T | undefined | null, what: string): T => { if (v === undefined || v === null) throw new Error(`glTF: mangler ${what}`); return v; };

/** Leser en accessor til flate tall (count × antall komponenter), med normalisering der fila ber om det. */
export function readAccessor(g: Gltf, buffers: Uint8Array[], index: number): { data: Float64Array; size: number; count: number } {
  const a = need(g.accessors[index], `accessor ${index}`);
  if (a.sparse) throw new Error("glTF: sparse accessor støttes ikke");
  const size = need(SIZE[a.type], `type ${a.type}`);
  const view = need(g.bufferViews[need(a.bufferView, "bufferView")], "bufferView");
  const buf = need(buffers[view.buffer], `buffer ${view.buffer}`);
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const bytes = a.componentType === 5126 || a.componentType === 5125 ? 4 : a.componentType === 5122 || a.componentType === 5123 ? 2 : 1;
  const stride = view.byteStride || bytes * size;
  const start = (view.byteOffset ?? 0) + (a.byteOffset ?? 0);
  const out = new Float64Array(a.count * size);
  for (let i = 0; i < a.count; i++) {
    for (let c = 0; c < size; c++) {
      const o = start + i * stride + c * bytes;
      let v: number;
      switch (a.componentType) {
        case 5120: v = dv.getInt8(o); if (a.normalized) v = Math.max(v / 127, -1); break;
        case 5121: v = dv.getUint8(o); if (a.normalized) v /= 255; break;
        case 5122: v = dv.getInt16(o, true); if (a.normalized) v = Math.max(v / 32767, -1); break;
        case 5123: v = dv.getUint16(o, true); if (a.normalized) v /= 65535; break;
        case 5125: v = dv.getUint32(o, true); break;
        case 5126: v = dv.getFloat32(o, true); break;
        default: throw new Error(`glTF: ukjent komponenttype ${a.componentType}`);
      }
      out[i * size + c] = v;
    }
  }
  return { data: out, size, count: a.count };
}

// 4×4-matriser, kolonnevis som i glTF.
type Mat = Float64Array;
const identity = (): Mat => Float64Array.of(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1);
function mul(a: Mat, b: Mat): Mat {
  const o = new Float64Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    let s = 0;
    for (let k = 0; k < 4; k++) s += a[k * 4 + r]! * b[c * 4 + k]!;
    o[c * 4 + r] = s;
  }
  return o;
}
function fromTRS(t: ArrayLike<number>, q: ArrayLike<number>, s: ArrayLike<number>): Mat {
  const len = Math.hypot(q[0]!, q[1]!, q[2]!, q[3]!) || 1;
  const x = q[0]! / len, y = q[1]! / len, z = q[2]! / len, w = q[3]! / len;
  return Float64Array.of(
    (1 - 2 * (y * y + z * z)) * s[0]!, 2 * (x * y + z * w) * s[0]!, 2 * (x * z - y * w) * s[0]!, 0,
    2 * (x * y - z * w) * s[1]!, (1 - 2 * (x * x + z * z)) * s[1]!, 2 * (y * z + x * w) * s[1]!, 0,
    2 * (x * z + y * w) * s[2]!, 2 * (y * z - x * w) * s[2]!, (1 - 2 * (x * x + y * y)) * s[2]!, 0,
    t[0]!, t[1]!, t[2]!, 1,
  );
}

function slerp(a: number[], b: number[], t: number): number[] {
  let d = a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]! + a[3]! * b[3]!;
  const sign = d < 0 ? -1 : 1;
  d = Math.abs(d);
  let ka = 1 - t, kb = t;
  if (d < 0.9995) { const th = Math.acos(d), s = Math.sin(th); ka = Math.sin((1 - t) * th) / s; kb = Math.sin(t * th) / s; }
  return [0, 1, 2, 3].map((i) => ka * a[i]! + kb * sign * b[i]!);
}

type Pose = Map<number, { translation?: number[]; rotation?: number[]; scale?: number[] }>;

/** Animasjonens lengde i sekunder (siste tidspunkt i noen av kanalene). */
export function animationSeconds(g: Gltf, buffers: Uint8Array[], name: string): number {
  const anim = need((g.animations ?? []).find((a) => a.name === name), `animasjonen «${name}»`);
  let end = 0;
  for (const s of anim.samplers) { const t = readAccessor(g, buffers, s.input).data; end = Math.max(end, t[t.length - 1] ?? 0); }
  return end;
}

/** Hvor hvert ledd står på tidspunktet `time` i animasjonen. Ledd uten kanal beholder hvilestillingen. */
export function samplePose(g: Gltf, buffers: Uint8Array[], name: string, time: number): Pose {
  const anim = need((g.animations ?? []).find((a) => a.name === name), `animasjonen «${name}»`);
  const pose: Pose = new Map();
  for (const ch of anim.channels) {
    const node = ch.target.node;
    const path = ch.target.path;
    if (node === undefined || (path !== "translation" && path !== "rotation" && path !== "scale")) continue;
    const s = need(anim.samplers[ch.sampler], "sampler");
    const times = readAccessor(g, buffers, s.input).data;
    const out = readAccessor(g, buffers, s.output);
    const cubic = s.interpolation === "CUBICSPLINE";
    const at = (k: number) => { const o = (cubic ? k * 3 + 1 : k) * out.size; return Array.from(out.data.subarray(o, o + out.size)); };
    const n = times.length;
    let v: number[];
    if (n === 0) continue;
    if (time <= times[0]! || n === 1) v = at(0);
    else if (time >= times[n - 1]!) v = at(n - 1);
    else {
      let k = 0;
      while (k < n - 2 && times[k + 1]! <= time) k++;
      const span = times[k + 1]! - times[k]!;
      const t = span > 0 ? (time - times[k]!) / span : 0;
      if (s.interpolation === "STEP") v = at(k);
      else if (path === "rotation") v = slerp(at(k), at(k + 1), t);
      else { const a = at(k), b = at(k + 1); v = a.map((x, i) => x + (b[i]! - x) * t); }
    }
    const slot = pose.get(node) ?? {};
    slot[path] = v;
    pose.set(node, slot);
  }
  return pose;
}

function worldMatrices(g: Gltf, pose: Pose | null): Mat[] {
  const world: Mat[] = new Array(g.nodes.length);
  const local = (i: number): Mat => {
    const n = g.nodes[i]!;
    const p = pose?.get(i);
    if (n.matrix && !p) return Float64Array.from(n.matrix);
    return fromTRS(p?.translation ?? n.translation ?? [0, 0, 0], p?.rotation ?? n.rotation ?? [0, 0, 0, 1], p?.scale ?? n.scale ?? [1, 1, 1]);
  };
  const walk = (i: number, parent: Mat) => {
    const m = mul(parent, local(i));
    world[i] = m;
    for (const c of g.nodes[i]!.children ?? []) walk(c, m);
  };
  const scene = g.scenes?.[g.scene ?? 0];
  const roots = scene ? scene.nodes : g.nodes.map((_, i) => i).filter((i) => !g.nodes.some((n) => n.children?.includes(i)));
  for (const r of roots) walk(r, identity());
  return world;
}

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toSrgb = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);

type Part = { node: number; skin: number | null; pos: Float64Array; nrm: Float64Array; joints: Float64Array | null; weights: Float64Array | null; count: number; base: number };

/**
 * Baker modellen: alle trekantnett i scenen slås sammen, hvert hjørne får fargen sin, og hvert klipp blir
 * `frames` positurer jevnt fordelt over animasjonen (den siste glir tilbake til den første, så klippet går i ring).
 * Laveste punkt i alle bilder legges på y = 0, så figuren står på bakken.
 */
export function bakeGltf(gltf: unknown, buffers: Uint8Array[], atlasOf: (image: number) => Atlas | null, wanted: BakeClip[]): { source: MonsterSource; info: BakeInfo } {
  const g = gltf as Gltf;
  if (!g || !Array.isArray(g.nodes) || !Array.isArray(g.meshes) || !Array.isArray(g.accessors)) throw new Error("glTF: dette ser ikke ut som en glTF-fil");
  const parts: Part[] = [];
  const rgb: number[] = [];
  const index: number[] = [];
  let total = 0;
  const reached = worldMatrices(g, null);
  g.nodes.forEach((n, ni) => {
    if (n.mesh === undefined || !reached[ni]) return;
    for (const p of need(g.meshes[n.mesh], "mesh").primitives) {
      if (p.mode !== undefined && p.mode !== 4) throw new Error("glTF: bare trekanter støttes");
      const pos = readAccessor(g, buffers, need(p.attributes["POSITION"], "POSITION"));
      const nrm = readAccessor(g, buffers, need(p.attributes["NORMAL"], "NORMAL"));
      const skinned = n.skin !== undefined && p.attributes["JOINTS_0"] !== undefined && p.attributes["WEIGHTS_0"] !== undefined;
      const part: Part = {
        node: ni, skin: skinned ? n.skin! : null, pos: pos.data, nrm: nrm.data, count: pos.count, base: total,
        joints: skinned ? readAccessor(g, buffers, p.attributes["JOINTS_0"]!).data : null,
        weights: skinned ? readAccessor(g, buffers, p.attributes["WEIGHTS_0"]!).data : null,
      };
      parts.push(part);
      // Farge: fargekartet der hjørnets UV peker (nærmeste piksel – kartet har flate felt), ganget med materialets farge.
      const pbr = p.material !== undefined ? g.materials?.[p.material]?.pbrMetallicRoughness : undefined;
      const factor = pbr?.baseColorFactor ?? [1, 1, 1, 1];
      const tex = pbr?.baseColorTexture ? g.textures?.[pbr.baseColorTexture.index]?.source : undefined;
      const atlas = tex !== undefined ? atlasOf(tex) : null;
      const uv = atlas && p.attributes["TEXCOORD_0"] !== undefined ? readAccessor(g, buffers, p.attributes["TEXCOORD_0"]).data : null;
      const tint = p.attributes["COLOR_0"] !== undefined ? readAccessor(g, buffers, p.attributes["COLOR_0"]) : null;
      for (let v = 0; v < pos.count; v++) {
        const c = [1, 1, 1];
        if (atlas && uv) {
          const wrap = (t: number) => t - Math.floor(t);
          const px = Math.min(atlas.width - 1, Math.floor(wrap(uv[v * 2]!) * atlas.width));
          const py = Math.min(atlas.height - 1, Math.floor(wrap(uv[v * 2 + 1]!) * atlas.height));
          const o = (py * atlas.width + px) * atlas.channels;
          for (let k = 0; k < 3; k++) c[k] = toLinear(atlas.data[o + (atlas.channels >= 3 ? k : 0)]! / 255);
        }
        for (let k = 0; k < 3; k++) {
          const lin = c[k]! * factor[k]! * (tint ? tint.data[v * tint.size + k]! : 1);
          rgb.push(Math.round(Math.max(0, Math.min(1, toSrgb(lin))) * 255));
        }
      }
      if (p.indices !== undefined) { const ix = readAccessor(g, buffers, p.indices).data; for (const k of ix) index.push(total + k); }
      else for (let k = 0; k < pos.count; k++) index.push(total + k);
      total += pos.count;
    }
  });
  if (!total) throw new Error("glTF: fant ingen trekantnett");
  if (index.length % 3) throw new Error("glTF: indeksene går ikke opp i trekanter");

  const inverseBind = (g.skins ?? []).map((s) => (s.inverseBindMatrices !== undefined ? readAccessor(g, buffers, s.inverseBindMatrices).data : null));
  const frameAt = (pose: Pose | null) => {
    const world = worldMatrices(g, pose);
    const pos = new Float64Array(total * 3), nrm = new Float64Array(total * 3);
    for (const part of parts) {
      let bones: Mat[] | null = null;
      if (part.skin !== null) {
        const skin = need(g.skins?.[part.skin], "skin");
        const ibm = inverseBind[part.skin];
        bones = skin.joints.map((j, k) => (ibm ? mul(need(world[j], "ledd"), ibm.subarray(k * 16, k * 16 + 16) as Mat) : need(world[j], "ledd")));
      }
      const own = need(world[part.node], "node");
      const m = new Float64Array(16);
      for (let v = 0; v < part.count; v++) {
        let use: Mat = own;
        if (bones && part.joints && part.weights) {
          m.fill(0);
          let sum = 0;
          for (let k = 0; k < 4; k++) {
            const w = part.weights[v * 4 + k]!;
            if (!w) continue;
            const b = need(bones[part.joints[v * 4 + k]!], "ledd i skinn");
            for (let e = 0; e < 16; e++) m[e] = m[e]! + b[e]! * w;
            sum += w;
          }
          if (sum > 0) { if (Math.abs(sum - 1) > 1e-4) for (let e = 0; e < 16; e++) m[e] = m[e]! / sum; use = m; }
        }
        const x = part.pos[v * 3]!, y = part.pos[v * 3 + 1]!, z = part.pos[v * 3 + 2]!;
        const o = (part.base + v) * 3;
        pos[o] = use[0]! * x + use[4]! * y + use[8]! * z + use[12]!;
        pos[o + 1] = use[1]! * x + use[5]! * y + use[9]! * z + use[13]!;
        pos[o + 2] = use[2]! * x + use[6]! * y + use[10]! * z + use[14]!;
        const a = part.nrm[v * 3]!, b = part.nrm[v * 3 + 1]!, c = part.nrm[v * 3 + 2]!;
        const nx = use[0]! * a + use[4]! * b + use[8]! * c, ny = use[1]! * a + use[5]! * b + use[9]! * c, nz = use[2]! * a + use[6]! * b + use[10]! * c;
        const len = Math.hypot(nx, ny, nz) || 1;
        nrm[o] = nx / len; nrm[o + 1] = ny / len; nrm[o + 2] = nz / len;
      }
    }
    return { pos, nrm };
  };

  const frames: { pos: Float64Array; nrm: Float64Array }[] = [];
  const clips: MonsterClip[] = [];
  for (const w of wanted) {
    const first = frames.length;
    if (w.animation === null) { frames.push(frameAt(null)); clips.push({ name: w.name, first, frames: 1, seconds: 0 }); continue; }
    const seconds = animationSeconds(g, buffers, w.animation);
    const n = Math.max(1, Math.floor(w.frames));
    for (let i = 0; i < n; i++) frames.push(frameAt(samplePose(g, buffers, w.animation, (seconds * i) / n)));
    clips.push({ name: w.name, first, frames: n, seconds: n > 1 ? seconds : 0 });
  }
  if (!frames.length) throw new Error("glTF: ingen klipp valgt");

  let floor = Infinity;
  for (const f of frames) for (let i = 1; i < f.pos.length; i += 3) floor = Math.min(floor, f.pos[i]!);
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const f of frames) for (let i = 0; i < f.pos.length; i++) {
    if (i % 3 === 1) f.pos[i] = f.pos[i]! - floor;
    min[i % 3] = Math.min(min[i % 3]!, f.pos[i]!);
    max[i % 3] = Math.max(max[i % 3]!, f.pos[i]!);
  }
  return {
    source: { rgb, frames, index, clips },
    info: { verts: total, tris: index.length / 3, min, max, animations: (g.animations ?? []).map((a) => a.name ?? ""), clips },
  };
}

/** Liten PNG-leser for fargekartet (8 bit, uten interlace). `inflate` kommer utenfra (node:zlib), så fila her er ren. */
export function decodePng(png: Uint8Array, inflate: (data: Uint8Array) => Uint8Array): Atlas {
  const sig = [137, 80, 78, 71, 13, 10, 26, 10];
  if (png.length < 33 || sig.some((b, i) => png[i] !== b)) throw new Error("PNG: ikke en PNG-fil");
  const dv = new DataView(png.buffer, png.byteOffset, png.byteLength);
  let width = 0, height = 0, type = -1, palette: Uint8Array | null = null;
  const idat: Uint8Array[] = [];
  for (let o = 8; o + 12 <= png.length; ) {
    const len = dv.getUint32(o);
    const tag = String.fromCharCode(png[o + 4]!, png[o + 5]!, png[o + 6]!, png[o + 7]!);
    const body = png.subarray(o + 8, o + 8 + len);
    if (tag === "IHDR") {
      width = dv.getUint32(o + 8); height = dv.getUint32(o + 12); type = png[o + 17]!;
      if (png[o + 16] !== 8 || png[o + 20] !== 0) throw new Error("PNG: bare 8 bit uten interlace støttes");
    } else if (tag === "PLTE") palette = body;
    else if (tag === "IDAT") idat.push(body);
    else if (tag === "IEND") break;
    o += 12 + len;
  }
  const bpp = type === 2 ? 3 : type === 6 ? 4 : type === 0 || type === 3 ? 1 : type === 4 ? 2 : 0;
  if (!bpp || !width || !height) throw new Error("PNG: ukjent fargetype");
  const packed = new Uint8Array(idat.reduce((n, b) => n + b.length, 0));
  let at = 0;
  for (const b of idat) { packed.set(b, at); at += b.length; }
  const raw = inflate(packed);
  const line = width * bpp;
  if (raw.length < (line + 1) * height) throw new Error("PNG: for lite bildedata");
  const px = new Uint8Array(line * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (line + 1)]!;
    const src = y * (line + 1) + 1, dst = y * line;
    for (let x = 0; x < line; x++) {
      const a = x >= bpp ? px[dst + x - bpp]! : 0;
      const b = y ? px[dst + x - line]! : 0;
      const c = x >= bpp && y ? px[dst + x - line - bpp]! : 0;
      let add = 0;
      if (filter === 1) add = a;
      else if (filter === 2) add = b;
      else if (filter === 3) add = (a + b) >> 1;
      else if (filter === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); add = pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      px[dst + x] = (raw[src + x]! + add) & 255;
    }
  }
  if (type === 2 || type === 6) return { width, height, channels: bpp, data: px };
  const out = new Uint8Array(width * height * 3);
  for (let i = 0; i < width * height; i++) {
    const v = px[i * bpp]!;
    for (let k = 0; k < 3; k++) out[i * 3 + k] = type === 3 ? (palette?.[v * 3 + k] ?? 0) : v;
  }
  return { width, height, channels: 3, data: out };
}
