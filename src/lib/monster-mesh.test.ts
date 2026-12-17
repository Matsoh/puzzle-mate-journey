import { describe, expect, it } from "vitest";
import { GMON_VERSION, decodeMonster, encodeMonster, type MonsterSource } from "./monster-mesh";

/** En liten pyramide med to positurer. */
const pyramid = (): MonsterSource => ({
  rgb: [255, 0, 0, 0, 255, 0, 0, 0, 255, 10, 20, 30],
  index: [0, 1, 2, 0, 2, 3, 0, 3, 1, 1, 3, 2],
  frames: [
    { pos: [0, 1.5, 0, -1, 0, -1, 1, 0, -1, 0, 0, 1], nrm: [0, 1, 0, -1, 0, 0, 1, 0, 0, 0, 0, 1] },
    { pos: [0.25, 2, 0, -1, 0, -1, 1, 0, -1, 0, 0, 1], nrm: [0, 1, 0, -1, 0, 0, 1, 0, 0, 0, 0, 2] },
  ],
  clips: [{ name: "idle", first: 0, frames: 2, seconds: 1.5 }],
});

describe("GMON – monsterfigurenes filformat", () => {
  it("kommer hel tilbake: farger, trekanter, klipp og positurer", () => {
    const mesh = decodeMonster(encodeMonster(pyramid()))!;
    expect(mesh.verts).toBe(4);
    expect(Array.from(mesh.rgb)).toEqual(pyramid().rgb);
    expect(Array.from(mesh.index)).toEqual(pyramid().index);
    expect(mesh.clips).toEqual([{ name: "idle", first: 0, frames: 2, seconds: 1.5 }]);
    expect(mesh.frames).toHaveLength(2);
    expect(mesh.min).toEqual([-1, 0, -1]);
    expect(mesh.max).toEqual([1, 2, 1]);
    expect(mesh.height).toBe(2);
  });

  it("holder posisjonene innenfor en brøkdel av en millimeter og normalene på lengde én", () => {
    const src = pyramid();
    const mesh = decodeMonster(encodeMonster(src))!;
    src.frames.forEach((f, k) => {
      for (let v = 0; v < 4; v++) {
        for (let a = 0; a < 3; a++) expect(mesh.frames[k]![v * 6 + a]).toBeCloseTo(f.pos[v * 3 + a]!, 3);
        const n = mesh.frames[k]!.subarray(v * 6 + 3, v * 6 + 6);
        expect(Math.hypot(n[0]!, n[1]!, n[2]!)).toBeCloseTo(1, 2);
      }
    });
    // Normalen (0,0,2) i kilden er normalisert på veien.
    expect(mesh.frames[1]![3 * 6 + 5]).toBeCloseTo(1, 2);
  });

  it("avviser alt som ikke er en hel, gyldig fil", () => {
    const good = encodeMonster(pyramid());
    expect(decodeMonster(new Uint8Array(0))).toBeNull();
    expect(decodeMonster(good.subarray(0, good.length - 1))).toBeNull();
    expect(decodeMonster(Uint8Array.from([...good, 0]))).toBeNull();
    const magic = good.slice(); magic[0] = 0x58;
    expect(decodeMonster(magic)).toBeNull();
    const version = good.slice(); version[4] = GMON_VERSION + 1;
    expect(decodeMonster(version)).toBeNull();
    const index = good.slice(); index[index.length - 2] = 9;
    expect(decodeMonster(index)).toBeNull();
    const clip = good.slice(); new DataView(clip.buffer).setUint16(40 + 10, 3, true);
    expect(decodeMonster(clip)).toBeNull();
    expect(decodeMonster(new TextEncoder().encode("<!doctype html><title>Ikke funnet</title>".padEnd(200, " ")))).toBeNull();
  });

  it("leser også fra en ArrayBuffer med forskjøvet start", () => {
    const good = encodeMonster(pyramid());
    const padded = new Uint8Array(good.length + 3);
    padded.set(good, 3);
    expect(decodeMonster(padded.subarray(3))?.verts).toBe(4);
    expect(decodeMonster(good.buffer.slice(0) as ArrayBuffer)?.verts).toBe(4);
  });

  it("nekter å pakke noe som ikke henger sammen", () => {
    const bad = (change: (s: MonsterSource) => void) => { const s = pyramid(); change(s); return () => encodeMonster(s); };
    expect(bad((s) => { s.index = [0, 1]; })).toThrow();
    expect(bad((s) => { s.index = [0, 1, 7]; })).toThrow();
    expect(bad((s) => { s.clips = [{ name: "idle", first: 1, frames: 2, seconds: 1 }]; })).toThrow();
    expect(bad((s) => { s.clips = [{ name: "Idle!", first: 0, frames: 1, seconds: 1 }]; })).toThrow();
    expect(bad((s) => { s.frames[1]!.pos = [0, 0, 0]; })).toThrow();
    expect(bad((s) => { (s.frames[0]!.pos as number[])[0] = NaN; })).toThrow();
  });
});
