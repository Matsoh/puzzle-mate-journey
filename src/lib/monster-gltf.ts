// UTVIKLERVERKTØY – appen importerer aldri denne fila. Den brukes av scripts/monsters.ts (og testene)
// til å bake en glTF-modell med skjelett om til det lille GMON-formatet i monster-mesh.ts:
//   · skjelettet regnes ut her, én gang, for jevne tidspunkt i hver animasjon ("bilder") og lagres som leddmatriser
//   · fargen hentes fra modellens fargekart og legges i hvert hjørne
// Dermed trenger verden verken teksturer, et skjelett-tre eller en glTF-leser.

import type { MonsterClip, MonsterSource } from "./monster-mesh";

export type Atlas = { width: number; height: number; channels: number; data: Uint8Array };
/** `once`: klippet spilles én gang og stopper i siste bilde (hopp, treff) i stedet for å gå i ring. */
export type BakeClip = { name: string; animation: string | null; frames: number; once?: boolean };
export type BakeInfo = { verts: number; tris: number; joints: number; min: number[]; max: number[]; animations: string[]; clips: MonsterClip[] };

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

type Part = { node: number; skin: number | null; count: number; base: number };

/**
 * Baker modellen: alle trekantnett i scenen slås sammen, hvert hjørne får fargen sin, og hvert klipp blir
 * leddmatriser med jevne mellomrom. Er flere nett festet til hvert sitt skjelett, får de hver sine ledd.
 * Laveste punkt i det første klippet legges på y = 0, så figuren står på bakken.
 */
export function bakeGltf(gltf: unknown, buffers: Uint8Array[], atlasOf: (image: number) => Atlas | null, wanted: BakeClip[]): { source: MonsterSource; info: BakeInfo } {
  const g = gltf as Gltf;
  if (!g || !Array.isArray(g.nodes) || !Array.isArray(g.meshes) || !Array.isArray(g.accessors)) throw new Error("glTF: dette ser ikke ut som en glTF-fil");
  if (!wanted.length) throw new Error("glTF: ingen klipp valgt");
  const rgba: number[] = [], index: number[] = [], position: number[] = [], normal: number[] = [], skinIndex: number[] = [], skinWeight: number[] = [];
  let total = 0;
  const reached = worldMatrices(g, null);
  // Alle ledd figuren trenger: hvert skjelett sine, og ett for hver node uten skjelett.
  const slots: { key: string; at: (world: Mat[]) => Mat }[] = [];
  const slotOf = (key: string, at: (world: Mat[]) => Mat) => { let i = slots.findIndex((s) => s.key === key); if (i < 0) { i = slots.length; slots.push({ key, at }); } return i; };
  const inverseBind = (g.skins ?? []).map((s) => (s.inverseBindMatrices !== undefined ? readAccessor(g, buffers, s.inverseBindMatrices).data : null));
  g.nodes.forEach((n, ni) => {
    if (n.mesh === undefined || !reached[ni]) return;
    for (const p of need(g.meshes[n.mesh], "mesh").primitives) {
      if (p.mode !== undefined && p.mode !== 4) throw new Error("glTF: bare trekanter støttes");
      const pos = readAccessor(g, buffers, need(p.attributes["POSITION"], "POSITION"));
      const nrm = readAccessor(g, buffers, need(p.attributes["NORMAL"], "NORMAL"));
      const skinned = n.skin !== undefined && p.attributes["JOINTS_0"] !== undefined && p.attributes["WEIGHTS_0"] !== undefined;
      const joints = skinned ? readAccessor(g, buffers, p.attributes["JOINTS_0"]!).data : null;
      const weights = skinned ? readAccessor(g, buffers, p.attributes["WEIGHTS_0"]!).data : null;
      const part: Part = { node: ni, skin: skinned ? n.skin! : null, count: pos.count, base: total };
      for (const v of pos.data) position.push(v);
      for (const v of nrm.data) normal.push(v);
      for (let v = 0; v < pos.count; v++) for (let k = 0; k < 4; k++) {
        const w = weights ? weights[v * 4 + k]! : k ? 0 : 1;
        let slot = 0;
        if (w > 0) {
          if (part.skin !== null && joints) {
            const j = joints[v * 4 + k]!, si = part.skin, skin = need(g.skins?.[si], "skin"), node = need(skin.joints[j], "ledd i skinn");
            slot = slotOf(`s${si}:${j}`, (world) => { const ibm = inverseBind[si]; const m = need(world[node], "ledd"); return ibm ? mul(m, ibm.subarray(j * 16, j * 16 + 16) as Mat) : m; });
          } else slot = slotOf(`n${ni}`, (world) => need(world[ni], "node"));
        }
        skinIndex.push(slot); skinWeight.push(w);
      }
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
          rgba.push(Math.round(Math.max(0, Math.min(1, toSrgb(lin))) * 255));
        }
        rgba.push(0);
      }
      if (p.indices !== undefined) { const ix = readAccessor(g, buffers, p.indices).data; for (const k of ix) index.push(total + k); }
      else for (let k = 0; k < pos.count; k++) index.push(total + k);
      total += pos.count;
    }
  });
  if (!total) throw new Error("glTF: fant ingen trekantnett");
  if (index.length % 3) throw new Error("glTF: indeksene går ikke opp i trekanter");

  // 3×4, radvis (glTF er kolonnevis).
  const frameAt = (pose: Pose | null): Float64Array => {
    const world = worldMatrices(g, pose);
    const out = new Float64Array(slots.length * 12);
    slots.forEach((s, i) => { const m = s.at(world); for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) out[i * 12 + r * 4 + c] = m[c * 4 + r]!; });
    return out;
  };
  const frames: Float64Array[] = [];
  const clips: MonsterClip[] = [];
  for (const w of wanted) {
    const first = frames.length;
    if (w.animation === null) { frames.push(frameAt(null)); clips.push({ name: w.name, first, frames: 1, seconds: 0 }); continue; }
    const seconds = animationSeconds(g, buffers, w.animation);
    const n = Math.max(1, Math.floor(w.frames));
    const steps = w.once ? Math.max(1, n - 1) : n;
    for (let i = 0; i < n; i++) frames.push(frameAt(samplePose(g, buffers, w.animation, (seconds * i) / steps)));
    clips.push({ name: w.name, first, frames: n, seconds: n > 1 ? seconds : 0 });
  }
  // Grensene slik figuren står i det første klippet.
  const min: [number, number, number] = [Infinity, Infinity, Infinity], max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  for (let f = 0; f < clips[0]!.frames; f++) {
    const m = frames[f]!;
    for (let v = 0; v < total; v++) for (let r = 0; r < 3; r++) {
      let s = 0, sum = 0;
      for (let k = 0; k < 4; k++) {
        const w = skinWeight[v * 4 + k]!;
        if (!w) continue;
        const o = skinIndex[v * 4 + k]! * 12 + r * 4;
        s += w * (m[o]! * position[v * 3]! + m[o + 1]! * position[v * 3 + 1]! + m[o + 2]! * position[v * 3 + 2]! + m[o + 3]!);
        sum += w;
      }
      s /= sum || 1;
      min[r] = Math.min(min[r]!, s); max[r] = Math.max(max[r]!, s);
    }
  }
  const floor = min[1];
  for (const f of frames) for (let j = 0; j < slots.length; j++) f[j * 12 + 7] = f[j * 12 + 7]! - floor;
  min[1] = 0; max[1] -= floor;
  return {
    source: { rgba, position, normal, skinIndex, skinWeight, joints: slots.length, frames, index, clips, min, max },
    info: { verts: total, tris: index.length / 3, joints: slots.length, min: [...min], max: [...max], animations: (g.animations ?? []).map((a) => a.name ?? ""), clips },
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
