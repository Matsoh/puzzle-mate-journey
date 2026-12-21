// Figurer til 3D-verdenen: et lite binærformat ("GMON" versjon 2) som scripts/monsters.ts lager fra
// CC0-modeller (se public/monsters/LISENS.txt) og scripts/heroes.mjs lager fra våre egne helter.
// Rent og testbart: ingen nettverk, ingen DOM, ingen 3D-bibliotek.
//
// En figur er ett nett med skjelett: hvert hjørne henger på inntil fire ledd, og hvert klipp (gå, hoppe,
// vinke …) er ferdig utregnede leddmatriser med jevne mellomrom. Å spille av et klipp er bare å gli mellom
// to matrisesett – ingen skjelett-tre å regne ut i nettleseren, og alle klippene får plass i en liten fil.
//
// Oppsett (little endian):
//   0  "GMON"            4 byte
//   4  versjon           u8
//   5  antall klipp      u8    (0 = figuren stilles av koden, som heltene)
//   6  antall ledd       u16
//   8  antall hjørner    u32
//  12  antall indekser   u32   (delelig med 3)
//  16  antall bilder     u32   (alle klipp etter hverandre)
//  20  min x,y,z         f32×3 (bindestillingen – grensene posisjonene er pakket mellom)
//  32  maks x,y,z        f32×3
//  44  min x,y,z         f32×3 (figuren slik den står i hvile; bakken er y = 0)
//  56  maks x,y,z        f32×3
//  68  matriseskala      f32×2 (største tall i dreiedelen, største forflytning)
//  76  klipp × antall    navn 8 byte ASCII · første bilde u16 · antall bilder u16 · sekunder f32
//      hjørner           farge u8×4 (r,g,b,glød) · posisjon u16×3 · normal i8×3 · ledd u8×4 · vekt u8×4
//                        (hvert felt for alle hjørner etter hverandre)
//      bilder            per bilde, per ledd: 12 × i16 (3×4-matrise, radvis)
//      indekser          u16

export const GMON_VERSION = 2;
export const GMON_MAX_BYTES = 1_500_000;
const MAGIC = [0x47, 0x4d, 0x4f, 0x4e];
const HEAD = 76;
const CLIP = 16;
const PER_VERT = 4 + 6 + 3 + 4 + 4;
const MAX_VERTS = 65_535;
const MAX_JOINTS = 64;
const MAX_FRAMES = 400;
const MAX_CLIPS = 16;

export type Vec3 = [number, number, number];
export type MonsterClip = { name: string; first: number; frames: number; seconds: number };

/** Ferdig utpakket figur. Matrisene er 3×4, radvis, og tar et hjørne fra bindestillingen til figurens rom. */
export type MonsterMesh = {
  verts: number;
  joints: number;
  index: Uint16Array;
  /** r, g, b (sRGB) og glød per hjørne. */
  rgba: Uint8Array;
  position: Float32Array;
  normal: Float32Array;
  skinIndex: Uint8Array;
  /** Fire vekter per hjørne; summen er alltid 255. */
  skinWeight: Uint8Array;
  /** bilder × ledd × 12 */
  matrices: Float32Array;
  clips: MonsterClip[];
  min: Vec3;
  max: Vec3;
  /** Høyde fra bakken (y = 0) til toppen i modellens egne enheter. */
  height: number;
};

export type MonsterSource = {
  rgba: ArrayLike<number>;
  position: ArrayLike<number>;
  normal: ArrayLike<number>;
  skinIndex: ArrayLike<number>;
  /** 0–1, fire per hjørne. */
  skinWeight: ArrayLike<number>;
  joints: number;
  /** Ett sett (ledd × 12) per bilde. */
  frames: ArrayLike<number>[];
  index: ArrayLike<number>;
  clips: MonsterClip[];
  min: Vec3;
  max: Vec3;
};

const clipName = (s: string) => /^[a-z][a-z0-9]{0,7}$/.test(s);

/** Fire vekter til hele tall som alltid blir 255 til sammen (ellers krymper figuren). */
export function packWeights(w: readonly number[]): [number, number, number, number] {
  const sum = w.reduce((a, b) => a + Math.max(0, b), 0);
  if (!(sum > 0)) return [255, 0, 0, 0];
  const out = w.map((v) => Math.floor((Math.max(0, v) / sum) * 255)) as [number, number, number, number];
  let big = 0;
  for (let i = 1; i < 4; i++) if (out[i]! > out[big]!) big = i;
  out[big] = out[big]! + 255 - out.reduce((a, b) => a + b, 0);
  return out;
}

export function encodeMonster(src: MonsterSource): Uint8Array {
  const verts = src.rgba.length / 4;
  const { joints } = src;
  if (!Number.isInteger(verts) || verts < 3 || verts > MAX_VERTS) throw new Error("figur: ugyldig antall hjørner");
  if (!Number.isInteger(joints) || joints < 1 || joints > MAX_JOINTS) throw new Error("figur: ugyldig antall ledd");
  if (src.frames.length < 1 || src.frames.length > MAX_FRAMES) throw new Error("figur: ugyldig antall bilder");
  if (src.index.length < 3 || src.index.length % 3) throw new Error("figur: indeksene må være hele trekanter");
  if (src.clips.length > MAX_CLIPS) throw new Error("figur: for mange klipp");
  if (src.position.length !== verts * 3 || src.normal.length !== verts * 3 || src.skinIndex.length !== verts * 4 || src.skinWeight.length !== verts * 4) throw new Error("figur: hjørnefeltene har ulik lengde");
  const names = new Set<string>();
  for (const c of src.clips) {
    if (!clipName(c.name) || names.has(c.name)) throw new Error(`figur: ugyldig klippnavn «${c.name}»`);
    names.add(c.name);
    if (c.frames < 1 || c.first < 0 || c.first + c.frames > src.frames.length) throw new Error(`figur: klippet «${c.name}» peker utenfor bildene`);
    if (!(c.seconds >= 0) || !Number.isFinite(c.seconds)) throw new Error(`figur: klippet «${c.name}» har ugyldig lengde`);
  }
  const lo: Vec3 = [Infinity, Infinity, Infinity], hi: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < verts * 3; i++) {
    const v = src.position[i]!;
    if (!Number.isFinite(v)) throw new Error("figur: ugyldig posisjon");
    lo[i % 3] = Math.min(lo[i % 3]!, v); hi[i % 3] = Math.max(hi[i % 3]!, v);
  }
  let turn = 1e-6, move = 1e-6;
  for (const f of src.frames) {
    if (f.length !== joints * 12) throw new Error("figur: et bilde har feil størrelse");
    for (let i = 0; i < f.length; i++) {
      const v = Math.abs(f[i]!);
      if (!Number.isFinite(v)) throw new Error("figur: ugyldig matrise");
      if (i % 4 === 3) move = Math.max(move, v); else turn = Math.max(turn, v);
    }
  }
  for (let i = 0; i < src.index.length; i++) { const k = src.index[i]!; if (!Number.isInteger(k) || k < 0 || k >= verts) throw new Error("figur: indeks utenfor hjørnene"); }

  const out = new Uint8Array(HEAD + CLIP * src.clips.length + verts * PER_VERT + src.frames.length * joints * 24 + src.index.length * 2);
  const dv = new DataView(out.buffer);
  out.set(MAGIC, 0);
  dv.setUint8(4, GMON_VERSION); dv.setUint8(5, src.clips.length); dv.setUint16(6, joints, true);
  dv.setUint32(8, verts, true); dv.setUint32(12, src.index.length, true); dv.setUint32(16, src.frames.length, true);
  for (let a = 0; a < 3; a++) {
    dv.setFloat32(20 + a * 4, lo[a]!, true); dv.setFloat32(32 + a * 4, hi[a]!, true);
    dv.setFloat32(44 + a * 4, src.min[a]!, true); dv.setFloat32(56 + a * 4, src.max[a]!, true);
  }
  dv.setFloat32(68, turn, true); dv.setFloat32(72, move, true);
  // Les skalaene tilbake som f32, så pakking og utpakking regner med nøyaktig de samme tallene.
  const base = [0, 1, 2].map((a) => dv.getFloat32(20 + a * 4, true));
  const span = [0, 1, 2].map((a) => dv.getFloat32(32 + a * 4, true) - base[a]!);
  let o = HEAD;
  for (const c of src.clips) {
    for (let i = 0; i < 8; i++) dv.setUint8(o + i, i < c.name.length ? c.name.charCodeAt(i) : 0);
    dv.setUint16(o + 8, c.first, true); dv.setUint16(o + 10, c.frames, true); dv.setFloat32(o + 12, c.seconds, true);
    o += CLIP;
  }
  const byte = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  for (let i = 0; i < verts * 4; i++) out[o++] = byte(src.rgba[i]!);
  for (let i = 0; i < verts * 3; i++) {
    const a = i % 3, t = span[a]! > 0 ? (src.position[i]! - base[a]!) / span[a]! : 0;
    dv.setUint16(o, Math.max(0, Math.min(65_535, Math.round(t * 65_535))), true); o += 2;
  }
  for (let i = 0; i < verts * 3; i += 3) {
    const x = src.normal[i]!, y = src.normal[i + 1]!, z = src.normal[i + 2]!, len = Math.hypot(x, y, z) || 1;
    dv.setInt8(o++, Math.round((x / len) * 127)); dv.setInt8(o++, Math.round((y / len) * 127)); dv.setInt8(o++, Math.round((z / len) * 127));
  }
  for (let i = 0; i < verts * 4; i++) { const j = src.skinIndex[i]!; if (!Number.isInteger(j) || j < 0 || j >= joints) throw new Error("figur: et hjørne henger på et ledd som ikke finnes"); out[o++] = j; }
  for (let v = 0; v < verts; v++) for (const w of packWeights([0, 1, 2, 3].map((k) => src.skinWeight[v * 4 + k]!))) out[o++] = w;
  const kTurn = 32_767 / dv.getFloat32(68, true), kMove = 32_767 / dv.getFloat32(72, true);
  for (const f of src.frames) for (let i = 0; i < f.length; i++) { dv.setInt16(o, Math.max(-32_767, Math.min(32_767, Math.round(f[i]! * (i % 4 === 3 ? kMove : kTurn)))), true); o += 2; }
  for (let i = 0; i < src.index.length; i++) { dv.setUint16(o, src.index[i]!, true); o += 2; }
  return out;
}

/** Pakker ut en GMON-fil. Gir null for alt som ikke er en hel, gyldig fil – verden skal aldri få halve figurer. */
export function decodeMonster(data: ArrayBuffer | Uint8Array): MonsterMesh | null {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  if (bytes.length < HEAD || bytes.length > GMON_MAX_BYTES) return null;
  for (let i = 0; i < 4; i++) if (bytes[i] !== MAGIC[i]) return null;
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (dv.getUint8(4) !== GMON_VERSION) return null;
  const clipCount = dv.getUint8(5), joints = dv.getUint16(6, true);
  const verts = dv.getUint32(8, true), indices = dv.getUint32(12, true), frameCount = dv.getUint32(16, true);
  if (clipCount > MAX_CLIPS || joints < 1 || joints > MAX_JOINTS || frameCount < 1 || frameCount > MAX_FRAMES) return null;
  if (verts < 3 || verts > MAX_VERTS || indices < 3 || indices % 3 || indices > MAX_VERTS * 6) return null;
  if (bytes.length !== HEAD + CLIP * clipCount + verts * PER_VERT + frameCount * joints * 24 + indices * 2) return null;
  const vec = (at: number): Vec3 => [dv.getFloat32(at, true), dv.getFloat32(at + 4, true), dv.getFloat32(at + 8, true)];
  const lo = vec(20), hi = vec(32), min = vec(44), max = vec(56), turn = dv.getFloat32(68, true), move = dv.getFloat32(72, true);
  for (const v of [...lo, ...hi, ...min, ...max, turn, move]) if (!Number.isFinite(v) || Math.abs(v) > 1000) return null;
  for (let a = 0; a < 3; a++) if (hi[a]! < lo[a]! || max[a]! < min[a]!) return null;
  if (!(turn > 0) || !(move > 0)) return null;
  let o = HEAD;
  const clips: MonsterClip[] = [];
  for (let c = 0; c < clipCount; c++) {
    let name = "";
    for (let i = 0; i < 8; i++) { const ch = dv.getUint8(o + i); if (!ch) break; name += String.fromCharCode(ch); }
    const first = dv.getUint16(o + 8, true), frames = dv.getUint16(o + 10, true), seconds = dv.getFloat32(o + 12, true);
    if (!clipName(name) || clips.some((x) => x.name === name) || frames < 1 || first + frames > frameCount || !(seconds >= 0) || !Number.isFinite(seconds) || seconds > 60) return null;
    clips.push({ name, first, frames, seconds });
    o += CLIP;
  }
  const rgba = bytes.slice(o, o + verts * 4); o += verts * 4;
  const position = new Float32Array(verts * 3), normal = new Float32Array(verts * 3);
  for (let i = 0; i < verts * 3; i++) { const a = i % 3; position[i] = lo[a]! + (dv.getUint16(o, true) / 65_535) * (hi[a]! - lo[a]!); o += 2; }
  for (let i = 0; i < verts * 3; i++) normal[i] = dv.getInt8(o++) / 127;
  const skinIndex = bytes.slice(o, o + verts * 4); o += verts * 4;
  const skinWeight = bytes.slice(o, o + verts * 4); o += verts * 4;
  for (let v = 0; v < verts; v++) {
    let sum = 0;
    for (let k = v * 4; k < v * 4 + 4; k++) { if (skinIndex[k]! >= joints) return null; sum += skinWeight[k]!; }
    if (sum !== 255) return null;
  }
  const matrices = new Float32Array(frameCount * joints * 12);
  for (let i = 0; i < matrices.length; i++) { matrices[i] = (dv.getInt16(o, true) / 32_767) * (i % 4 === 3 ? move : turn); o += 2; }
  const index = new Uint16Array(indices);
  for (let i = 0; i < indices; i++) { const k = dv.getUint16(o, true); if (k >= verts) return null; index[i] = k; o += 2; }
  return { verts, joints, index, rgba, position, normal, skinIndex, skinWeight, matrices, clips, min, max, height: max[1] };
}

/** Leddmatrisene `seconds` inn i et klipp, lagt i `out` (ledd × 12). `loop: false` stopper i siste bilde. */
export function sampleClip(mesh: MonsterMesh, clip: MonsterClip, seconds: number, out: Float32Array, loop = true): Float32Array {
  const n = mesh.joints * 12;
  let a = clip.first, b = clip.first, t = 0;
  if (clip.frames > 1 && clip.seconds > 0) {
    // Et klipp som går i ring har bilder jevnt fordelt over hele lengden; det siste glir over i det første.
    const steps = loop ? clip.frames : clip.frames - 1;
    let at = (seconds / clip.seconds) * steps;
    at = loop ? ((at % steps) + steps) % steps : Math.max(0, Math.min(steps, at));
    const i = Math.min(clip.frames - 1, Math.floor(at));
    a = clip.first + i;
    b = clip.first + (loop ? (i + 1) % clip.frames : Math.min(clip.frames - 1, i + 1));
    t = at - i;
  }
  const m = mesh.matrices;
  for (let k = 0; k < n; k++) { const x = m[a * n + k]!; out[k] = x + (m[b * n + k]! - x) * t; }
  return out;
}

/** Figuren i ferdige positurer (posisjon + normal per hjørne) – slik landsbyens egen motor tegner den. */
export function posedFrames(mesh: MonsterMesh, clip: MonsterClip, count: number): Float32Array[] {
  const pose = new Float32Array(mesh.joints * 12);
  return Array.from({ length: count }, (_, i) => {
    sampleClip(mesh, clip, (clip.seconds * i) / count, pose);
    const out = new Float32Array(mesh.verts * 6);
    for (let v = 0; v < mesh.verts; v++) {
      const px = mesh.position[v * 3]!, py = mesh.position[v * 3 + 1]!, pz = mesh.position[v * 3 + 2]!;
      const nx = mesh.normal[v * 3]!, ny = mesh.normal[v * 3 + 1]!, nz = mesh.normal[v * 3 + 2]!;
      for (let k = 0; k < 4; k++) {
        const w = mesh.skinWeight[v * 4 + k]! / 255;
        if (!w) continue;
        const j = mesh.skinIndex[v * 4 + k]! * 12;
        for (let r = 0; r < 3; r++) {
          const q = j + r * 4;
          out[v * 6 + r] = out[v * 6 + r]! + w * (pose[q]! * px + pose[q + 1]! * py + pose[q + 2]! * pz + pose[q + 3]!);
          out[v * 6 + 3 + r] = out[v * 6 + 3 + r]! + w * (pose[q]! * nx + pose[q + 1]! * ny + pose[q + 2]! * nz);
        }
      }
    }
    return out;
  });
}
