import { describe, expect, it } from "vitest";
import { GMON_VERSION, decodeMonster, encodeMonster, packWeights, posedFrames, sampleClip, type MonsterSource } from "./monster-mesh";

const I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
const lift = (y: number) => [1, 0, 0, 0, 0, 1, 0, y, 0, 0, 1, 0];
/** En liten pyramide der toppen henger på sitt eget ledd, med ett klipp der toppen løftes 1. */
const pyramid = (): MonsterSource => ({
  rgba: [255, 0, 0, 0, 0, 255, 0, 0, 0, 0, 255, 90, 10, 20, 30, 255],
  position: [0, 1.5, 0, -1, 0, -1, 1, 0, -1, 0, 0, 1],
  normal: [0, 1, 0, -1, 0, 0, 1, 0, 0, 0, 0, 2],
  skinIndex: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  skinWeight: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
  joints: 2,
  index: [0, 1, 2, 0, 2, 3, 0, 3, 1, 1, 3, 2],
  frames: [[...I, ...I], [...I, ...lift(1)]],
  clips: [{ name: "idle", first: 0, frames: 2, seconds: 1 }],
  min: [-1, 0, -1], max: [1, 1.5, 1],
});

describe("GMON – figurenes filformat", () => {
  it("kommer hel tilbake: farger, glød, trekanter, ledd, klipp og grenser", () => {
    const src = pyramid(), mesh = decodeMonster(encodeMonster(src))!;
    expect(mesh).toMatchObject({ verts: 4, joints: 2, min: [-1, 0, -1], max: [1, 1.5, 1], height: 1.5, clips: src.clips });
    expect(Array.from(mesh.rgba)).toEqual(src.rgba);
    expect(Array.from(mesh.index)).toEqual(src.index);
    expect(Array.from(mesh.skinIndex)).toEqual(src.skinIndex);
    mesh.position.forEach((v, i) => expect(v).toBeCloseTo(src.position[i]!, 3));
    for (let v = 0; v < 4; v++) expect(Math.hypot(...mesh.normal.subarray(v * 3, v * 3 + 3))).toBeCloseTo(1, 2);
    expect(mesh.matrices[12 + 24 + 7]).toBeCloseTo(1, 3);
  });

  it("gir vekter som alltid blir 255 til sammen, så ingen hjørner krymper", () => {
    for (const w of [[1, 0, 0, 0], [0.3, 0.3, 0.4, 0], [0.25, 0.25, 0.25, 0.25], [0.501, 0.499, 0, 0], [0, 0, 0, 0], [2, 1, 1, 0]]) expect(packWeights(w).reduce((a, b) => a + b, 0)).toBe(255);
    expect(packWeights([0.5, 0.5, 0, 0]).slice(2)).toEqual([0, 0]);
  });

  it("glir mellom bildene, i ring eller én gang", () => {
    const mesh = decodeMonster(encodeMonster(pyramid()))!, clip = mesh.clips[0]!, out = new Float32Array(24);
    const top = (t: number, loop?: boolean) => sampleClip(mesh, clip, t, out, loop)[12 + 7]!;
    expect(top(0)).toBeCloseTo(0, 3); expect(top(0.25)).toBeCloseTo(0.5, 3); expect(top(0.5)).toBeCloseTo(1, 3);
    expect(top(0.75)).toBeCloseTo(0.5, 3); expect(top(1)).toBeCloseTo(0, 3); expect(top(-0.25)).toBeCloseTo(0.5, 3);
    expect(top(0.5, false)).toBeCloseTo(0.5, 3); expect(top(1, false)).toBeCloseTo(1, 3); expect(top(9, false)).toBeCloseTo(1, 3);
  });

  it("kan gi landsbyens motor ferdige positurer", () => {
    const mesh = decodeMonster(encodeMonster(pyramid()))!;
    const [a, b] = posedFrames(mesh, mesh.clips[0]!, 2);
    expect(a![1]).toBeCloseTo(1.5, 3); expect(b![1]).toBeCloseTo(2.5, 3);
    expect(b![6 + 1]).toBeCloseTo(0, 3); expect(b![4]).toBeCloseTo(1, 2);
  });

  it("avviser alt som ikke er en hel, gyldig fil", () => {
    const good = encodeMonster(pyramid());
    const bad = (change: (b: Uint8Array, dv: DataView) => void) => { const b = good.slice(); change(b, new DataView(b.buffer)); return decodeMonster(b); };
    expect(decodeMonster(new Uint8Array(0))).toBeNull();
    expect(decodeMonster(good.subarray(0, good.length - 1))).toBeNull();
    expect(decodeMonster(Uint8Array.from([...good, 0]))).toBeNull();
    expect(bad((b) => { b[0] = 0x58; })).toBeNull();
    expect(bad((b) => { b[4] = GMON_VERSION + 1; })).toBeNull();
    expect(bad((b) => { b[b.length - 2] = 9; })).toBeNull();
    expect(bad((_, dv) => dv.setUint16(76 + 10, 3, true))).toBeNull();
    expect(bad((_, dv) => dv.setFloat32(68, NaN, true))).toBeNull();
    // Et ledd som ikke finnes, og vekter som ikke går opp.
    const skin = 76 + 16 + 4 * (4 + 6 + 3);
    expect(bad((b) => { b[skin] = 7; })).toBeNull();
    expect(bad((b) => { b[skin + 16] = 200; })).toBeNull();
    expect(decodeMonster(new TextEncoder().encode("<!doctype html><title>Ikke funnet</title>".padEnd(300, " ")))).toBeNull();
    const padded = new Uint8Array(good.length + 3); padded.set(good, 3);
    expect(decodeMonster(padded.subarray(3))?.verts).toBe(4);
  });

  it("nekter å pakke noe som ikke henger sammen", () => {
    const bad = (change: (s: MonsterSource) => void) => { const s = pyramid(); change(s); return () => encodeMonster(s); };
    expect(bad((s) => { s.index = [0, 1]; })).toThrow();
    expect(bad((s) => { s.index = [0, 1, 7]; })).toThrow();
    expect(bad((s) => { s.clips = [{ name: "idle", first: 1, frames: 2, seconds: 1 }]; })).toThrow();
    expect(bad((s) => { s.clips = [{ name: "Idle!", first: 0, frames: 1, seconds: 1 }]; })).toThrow();
    expect(bad((s) => { s.frames[1] = I; })).toThrow();
    expect(bad((s) => { (s.position as number[])[0] = NaN; })).toThrow();
    expect(bad((s) => { (s.skinIndex as number[])[0] = 5; })).toThrow();
  });
});
