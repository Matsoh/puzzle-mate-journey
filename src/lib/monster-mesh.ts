// Monsterfigurer til 3D-verdenen: et lite binærformat ("GMON") som scripts/monsters.ts lager fra
// CC0-modeller (se public/monsters/LISENS.txt). Rent og testbart: ingen nettverk, ingen DOM.
//
// Hvorfor eget format: 3D-fila har sin egen lille motor uten skjelett og teksturer. Her er derfor alt
// bakt ferdig – fargen ligger i hvert hjørne (hentet fra modellens fargekart), og bevegelsen er noen
// få ferdige positurer som motoren glir mellom. Filene blir små nok til mobil.
//
// Oppsett (little endian):
//   0  "GMON"            4 byte
//   4  versjon           u8
//   5  antall klipp      u8
//   6  antall bilder     u16   (alle klipp etter hverandre)
//   8  antall hjørner    u32
//  12  antall indekser   u32   (delelig med 3)
//  16  min x,y,z         f32×3 (over alle bilder)
//  28  maks x,y,z        f32×3
//  40  klipp × antall    navn 8 byte ASCII · første bilde u16 · antall bilder u16 · sekunder f32
//      farger            u8×3 per hjørne
//      bilder            per bilde: posisjon u16×3 per hjørne (0…65535 = min…maks), normal i8×3 per hjørne
//      indekser          u16 (u32 når hjørnene er flere enn 65 535)

export const GMON_VERSION = 1;
export const GMON_MAX_BYTES = 1_500_000;
const MAGIC = [0x47, 0x4d, 0x4f, 0x4e];
const HEAD = 40;
const CLIP = 16;
const MAX_VERTS = 60_000;
const MAX_FRAMES = 48;
const MAX_CLIPS = 6;

export type Vec3 = [number, number, number];
export type MonsterClip = { name: string; first: number; frames: number; seconds: number };

/** Ferdig utpakket figur slik 3D-fila tegner den. `frames[i]` har seks tall per hjørne: posisjon og normal. */
export type MonsterMesh = {
  verts: number;
  index: Uint16Array | Uint32Array;
  rgb: Uint8Array;
  frames: Float32Array[];
  clips: MonsterClip[];
  min: Vec3;
  max: Vec3;
  /** Høyde fra bakken (y = 0) til toppen i modellens egne enheter. */
  height: number;
};

export type MonsterSource = {
  /** Farge per hjørne, 0–255. */
  rgb: ArrayLike<number>;
  /** Per bilde: posisjoner (x,y,z per hjørne) og normaler. */
  frames: { pos: ArrayLike<number>; nrm: ArrayLike<number> }[];
  index: ArrayLike<number>;
  clips: MonsterClip[];
};

const clipName = (s: string) => /^[a-z][a-z0-9]{0,7}$/.test(s);

export function encodeMonster(src: MonsterSource): Uint8Array {
  const verts = src.rgb.length / 3;
  const frames = src.frames.length;
  if (!Number.isInteger(verts) || verts < 3 || verts > MAX_VERTS) throw new Error("monster: ugyldig antall hjørner");
  if (frames < 1 || frames > MAX_FRAMES) throw new Error("monster: ugyldig antall bilder");
  if (src.index.length < 3 || src.index.length % 3) throw new Error("monster: indeksene må være hele trekanter");
  if (src.clips.length < 1 || src.clips.length > MAX_CLIPS) throw new Error("monster: ugyldig antall klipp");
  for (const c of src.clips) {
    if (!clipName(c.name)) throw new Error(`monster: ugyldig klippnavn «${c.name}»`);
    if (c.frames < 1 || c.first < 0 || c.first + c.frames > frames) throw new Error(`monster: klippet «${c.name}» peker utenfor bildene`);
    if (!(c.seconds >= 0) || !Number.isFinite(c.seconds)) throw new Error(`monster: klippet «${c.name}» har ugyldig lengde`);
  }
  const min: Vec3 = [Infinity, Infinity, Infinity];
  const max: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (const f of src.frames) {
    if (f.pos.length !== verts * 3 || f.nrm.length !== verts * 3) throw new Error("monster: et bilde har feil størrelse");
    for (let i = 0; i < f.pos.length; i++) {
      const v = f.pos[i]!;
      if (!Number.isFinite(v)) throw new Error("monster: ugyldig posisjon");
      const a = i % 3;
      if (v < min[a]!) min[a] = v;
      if (v > max[a]!) max[a] = v;
    }
  }
  for (let i = 0; i < src.index.length; i++) {
    const k = src.index[i]!;
    if (!Number.isInteger(k) || k < 0 || k >= verts) throw new Error("monster: indeks utenfor hjørnene");
  }
  const wide = verts > 65_535;
  const size = HEAD + CLIP * src.clips.length + verts * 3 + frames * verts * 9 + src.index.length * (wide ? 4 : 2);
  const out = new Uint8Array(size);
  const dv = new DataView(out.buffer);
  out.set(MAGIC, 0);
  dv.setUint8(4, GMON_VERSION);
  dv.setUint8(5, src.clips.length);
  dv.setUint16(6, frames, true);
  dv.setUint32(8, verts, true);
  dv.setUint32(12, src.index.length, true);
  for (let a = 0; a < 3; a++) { dv.setFloat32(16 + a * 4, min[a]!, true); dv.setFloat32(28 + a * 4, max[a]!, true); }
  // Les grensene tilbake som f32, så pakking og utpakking regner med nøyaktig de samme tallene.
  const lo = [0, 1, 2].map((a) => dv.getFloat32(16 + a * 4, true));
  const span = [0, 1, 2].map((a) => dv.getFloat32(28 + a * 4, true) - lo[a]!);
  let o = HEAD;
  for (const c of src.clips) {
    for (let i = 0; i < 8; i++) dv.setUint8(o + i, i < c.name.length ? c.name.charCodeAt(i) : 0);
    dv.setUint16(o + 8, c.first, true);
    dv.setUint16(o + 10, c.frames, true);
    dv.setFloat32(o + 12, c.seconds, true);
    o += CLIP;
  }
  for (let i = 0; i < verts * 3; i++) out[o++] = Math.max(0, Math.min(255, Math.round(src.rgb[i]!)));
  for (const f of src.frames) {
    for (let i = 0; i < verts * 3; i++) {
      const a = i % 3;
      const t = span[a]! > 0 ? (f.pos[i]! - lo[a]!) / span[a]! : 0;
      dv.setUint16(o, Math.max(0, Math.min(65_535, Math.round(t * 65_535))), true);
      o += 2;
    }
    for (let i = 0; i < verts * 3; i += 3) {
      const x = f.nrm[i]!, y = f.nrm[i + 1]!, z = f.nrm[i + 2]!;
      const len = Math.hypot(x, y, z) || 1;
      dv.setInt8(o++, Math.round((x / len) * 127));
      dv.setInt8(o++, Math.round((y / len) * 127));
      dv.setInt8(o++, Math.round((z / len) * 127));
    }
  }
  for (let i = 0; i < src.index.length; i++) {
    if (wide) { dv.setUint32(o, src.index[i]!, true); o += 4; } else { dv.setUint16(o, src.index[i]!, true); o += 2; }
  }
  return out;
}

/** Pakker ut en GMON-fil. Gir null for alt som ikke er en hel, gyldig fil – 3D-fila skal aldri få halve figurer. */
export function decodeMonster(data: ArrayBuffer | Uint8Array): MonsterMesh | null {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  if (bytes.length < HEAD + CLIP || bytes.length > GMON_MAX_BYTES) return null;
  for (let i = 0; i < 4; i++) if (bytes[i] !== MAGIC[i]) return null;
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (dv.getUint8(4) !== GMON_VERSION) return null;
  const clipCount = dv.getUint8(5);
  const frameCount = dv.getUint16(6, true);
  const verts = dv.getUint32(8, true);
  const indices = dv.getUint32(12, true);
  if (clipCount < 1 || clipCount > MAX_CLIPS || frameCount < 1 || frameCount > MAX_FRAMES) return null;
  if (verts < 3 || verts > MAX_VERTS || indices < 3 || indices % 3 || indices > MAX_VERTS * 6) return null;
  const wide = verts > 65_535;
  const size = HEAD + CLIP * clipCount + verts * 3 + frameCount * verts * 9 + indices * (wide ? 4 : 2);
  if (bytes.length !== size) return null;
  const min: Vec3 = [dv.getFloat32(16, true), dv.getFloat32(20, true), dv.getFloat32(24, true)];
  const max: Vec3 = [dv.getFloat32(28, true), dv.getFloat32(32, true), dv.getFloat32(36, true)];
  for (let a = 0; a < 3; a++) if (!Number.isFinite(min[a]) || !Number.isFinite(max[a]) || max[a]! < min[a]! || Math.abs(min[a]!) > 1000 || Math.abs(max[a]!) > 1000) return null;
  let o = HEAD;
  const clips: MonsterClip[] = [];
  for (let c = 0; c < clipCount; c++) {
    let name = "";
    for (let i = 0; i < 8; i++) { const ch = dv.getUint8(o + i); if (!ch) break; name += String.fromCharCode(ch); }
    const first = dv.getUint16(o + 8, true), frames = dv.getUint16(o + 10, true), seconds = dv.getFloat32(o + 12, true);
    if (!clipName(name) || frames < 1 || first + frames > frameCount || !(seconds >= 0) || !Number.isFinite(seconds) || seconds > 60) return null;
    clips.push({ name, first, frames, seconds });
    o += CLIP;
  }
  const rgb = bytes.slice(o, o + verts * 3);
  o += verts * 3;
  const span = [max[0] - min[0], max[1] - min[1], max[2] - min[2]];
  const frames: Float32Array[] = [];
  for (let f = 0; f < frameCount; f++) {
    const out = new Float32Array(verts * 6);
    const np = o + verts * 6;
    for (let v = 0; v < verts; v++) {
      for (let a = 0; a < 3; a++) {
        out[v * 6 + a] = min[a]! + (dv.getUint16(o + (v * 3 + a) * 2, true) / 65_535) * span[a]!;
        out[v * 6 + 3 + a] = dv.getInt8(np + v * 3 + a) / 127;
      }
    }
    frames.push(out);
    o = np + verts * 3;
  }
  const index = wide ? new Uint32Array(indices) : new Uint16Array(indices);
  for (let i = 0; i < indices; i++) {
    const k = wide ? dv.getUint32(o + i * 4, true) : dv.getUint16(o + i * 2, true);
    if (k >= verts) return null;
    index[i] = k;
  }
  return { verts, index, rgb, frames, clips, min, max, height: max[1] };
}
