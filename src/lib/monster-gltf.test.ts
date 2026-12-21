import { deflateSync, inflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { animationSeconds, bakeGltf, decodePng, type Atlas } from "./monster-gltf";
import { decodeMonster, encodeMonster, posedFrames, type MonsterSource } from "./monster-mesh";

/**
 * En liten modell med skjelett: en trekant som henger på ett ledd. Leddet står en enhet oppe,
 * og animasjonen «Snu» dreier det 90° om z i løpet av ett sekund.
 */
function model() {
  const f32 = (a: number[]) => new Uint8Array(new Float32Array(a).buffer);
  const chunks: Uint8Array[] = [];
  const views: { buffer: 0; byteOffset: number; byteLength: number }[] = [];
  const add = (bytes: Uint8Array) => {
    const byteOffset = chunks.reduce((n, c) => n + c.length, 0);
    chunks.push(bytes);
    if (bytes.length % 4) chunks.push(new Uint8Array(4 - (bytes.length % 4)));
    views.push({ buffer: 0, byteOffset, byteLength: bytes.length });
    return views.length - 1;
  };
  const h = Math.SQRT1_2;
  const pos = add(f32([0, 0, 0, 1, 0, 0, 0, 1, 0]));
  const nrm = add(f32([0, 0, 1, 0, 0, 1, 0, 0, 1]));
  const uv = add(f32([0.25, 0.25, 0.75, 0.25, 0.25, 0.75]));
  const joints = add(Uint8Array.from([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]));
  const weights = add(f32([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]));
  const index = add(new Uint8Array(Uint16Array.of(0, 1, 2).buffer));
  // Inversbinding: leddet står i (0,1,0) når modellen bindes.
  const ibm = add(f32([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, -1, 0, 1]));
  const times = add(f32([0, 1]));
  const turns = add(f32([0, 0, 0, 1, 0, 0, h, h]));
  const buffer = new Uint8Array(chunks.reduce((n, c) => n + c.length, 0));
  let o = 0;
  for (const c of chunks) { buffer.set(c, o); o += c.length; }
  const acc = (bufferView: number, componentType: number, count: number, type: string) => ({ bufferView, componentType, count, type });
  const gltf = {
    scene: 0, scenes: [{ nodes: [0, 1] }],
    nodes: [{ name: "Ledd", translation: [0, 1, 0] }, { name: "Kropp", mesh: 0, skin: 0 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0, NORMAL: 1, TEXCOORD_0: 2, JOINTS_0: 3, WEIGHTS_0: 4 }, indices: 5, material: 0 }] }],
    skins: [{ joints: [0], inverseBindMatrices: 6 }],
    materials: [{ pbrMetallicRoughness: { baseColorTexture: { index: 0 } } }],
    textures: [{ source: 0 }],
    animations: [{ name: "Snu", samplers: [{ input: 7, output: 8, interpolation: "LINEAR" }], channels: [{ sampler: 0, target: { node: 0, path: "rotation" } }] }],
    bufferViews: views,
    accessors: [acc(pos, 5126, 3, "VEC3"), acc(nrm, 5126, 3, "VEC3"), acc(uv, 5126, 3, "VEC2"), acc(joints, 5121, 3, "VEC4"), acc(weights, 5126, 3, "VEC4"), acc(index, 5123, 3, "SCALAR"), acc(ibm, 5126, 1, "MAT4"), acc(times, 5126, 2, "SCALAR"), acc(turns, 5126, 2, "VEC4")],
  };
  // Fargekart 2×2: rødt, grønt / blått, hvitt.
  const atlas: Atlas = { width: 2, height: 2, channels: 3, data: Uint8Array.from([255, 0, 0, 0, 255, 0, 0, 0, 255, 255, 255, 255]) };
  return { gltf, buffers: [buffer], atlas };
}

/** Hvor hjørnene havner i bilde `f`, avrundet. */
function posed(source: MonsterSource, f: number): number[] {
  const mesh = decodeMonster(encodeMonster({ ...source, clips: [{ name: "x", first: f, frames: 1, seconds: 0 }] }))!;
  const out = posedFrames(mesh, mesh.clips[0]!, 1)[0]!;
  return [0, 1, 2].flatMap((v) => [0, 1, 2].map((a) => Math.round(out[v * 6 + a]! * 1000) / 1000 + 0));
}

describe("baking av glTF-modeller til figurer (utviklerverktøy)", () => {
  it("henter fargen fra fargekartet der hjørnets UV peker", () => {
    const { gltf, buffers, atlas } = model();
    const { source } = bakeGltf(gltf, buffers, () => atlas, [{ name: "rest", animation: null, frames: 1 }]);
    expect(Array.from(source.rgba)).toEqual([255, 0, 0, 0, 0, 255, 0, 0, 0, 0, 255, 0]);
    expect(Array.from(source.index)).toEqual([0, 1, 2]);
  });

  it("lar hvilestillingen stå som modellen er laget", () => {
    const { gltf, buffers, atlas } = model();
    const { source, info } = bakeGltf(gltf, buffers, () => atlas, [{ name: "rest", animation: null, frames: 1 }]);
    expect(posed(source, 0)).toEqual([0, 0, 0, 1, 0, 0, 0, 1, 0]);
    expect(info).toMatchObject({ verts: 3, tris: 1, joints: 1, animations: ["Snu"] });
  });

  it("regner ut skjelettet for hvert bilde og setter figuren på bakken", () => {
    const { gltf, buffers, atlas } = model();
    expect(animationSeconds(gltf as never, buffers, "Snu")).toBe(1);
    const { source, info } = bakeGltf(gltf, buffers, () => atlas, [{ name: "idle", animation: "Snu", frames: 2 }]);
    expect(source.clips).toEqual([{ name: "idle", first: 0, frames: 2, seconds: 1 }]);
    // Bilde 1 er midt i animasjonen: leddet (i høyde 1) er dreid 45° om z.
    // (1,0,0) ligger (1,-1) fra leddet → (√2, 0) etter dreiingen → (√2, 1). (0,0,0) → (0.707, 0.293).
    expect(posed(source, 1).slice(0, 6)).toEqual([0.707, 0.293, 0, 1.414, 1, 0]);
    expect(info.min[1]).toBe(0);
    // Et klipp som spilles én gang ender i siste stilling (90°): (1,0,0) → (1, 2).
    const once = bakeGltf(gltf, buffers, () => atlas, [{ name: "rest", animation: null, frames: 1 }, { name: "snu", animation: "Snu", frames: 3, once: true }]).source;
    expect(posed(once, 3).slice(3, 6)).toEqual([1, 2, 0]);
  });

  it("sier tydelig fra når animasjonen ikke finnes", () => {
    const { gltf, buffers, atlas } = model();
    expect(() => bakeGltf(gltf, buffers, () => atlas, [{ name: "idle", animation: "Danse", frames: 2 }])).toThrow(/Danse/);
    expect(() => bakeGltf({ hei: 1 }, buffers, () => atlas, [])).toThrow();
  });
});

describe("PNG-leseren for fargekartet", () => {
  const png = (width: number, height: number, type: number, rows: number[][]) => {
    const chunk = (tag: string, body: Uint8Array) => {
      const out = new Uint8Array(12 + body.length);
      new DataView(out.buffer).setUint32(0, body.length);
      for (let i = 0; i < 4; i++) out[4 + i] = tag.charCodeAt(i);
      out.set(body, 8);
      return out; // CRC kontrolleres ikke av leseren
    };
    const head = new Uint8Array(13);
    const dv = new DataView(head.buffer);
    dv.setUint32(0, width); dv.setUint32(4, height); head[8] = 8; head[9] = type;
    const raw = Uint8Array.from(rows.flat());
    const parts = [Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", new Uint8Array(deflateSync(raw))), chunk("IEND", new Uint8Array(0))];
    const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
    let o = 0;
    for (const p of parts) { out.set(p, o); o += p.length; }
    return out;
  };
  const inflate = (d: Uint8Array) => new Uint8Array(inflateSync(d));

  it("leser RGB med filtrene «ingen», «venstre» og «over»", () => {
    const img = decodePng(png(2, 3, 2, [
      [0, 10, 20, 30, 40, 50, 60],
      [1, 10, 20, 30, 5, 5, 5],
      [2, 1, 1, 1, 1, 1, 1],
    ]), inflate);
    expect(img).toMatchObject({ width: 2, height: 3, channels: 3 });
    expect(Array.from(img.data)).toEqual([10, 20, 30, 40, 50, 60, 10, 20, 30, 15, 25, 35, 11, 21, 31, 16, 26, 36]);
  });

  it("avviser det som ikke er en PNG", () => {
    expect(() => decodePng(new Uint8Array(64), inflate)).toThrow();
  });
});
