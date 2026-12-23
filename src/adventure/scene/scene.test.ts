import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { TREASURE } from "@/lib/adventure";
import { BELLS, BRIDGE, DOORS, GAFFELSKOGEN, GATES, GOLD, HOMES, MUSHROOMS, openGates } from "../gaffelskogen";
import { stationOf } from "@/lib/adventure";
import { Ground } from "../ground";
import { buildForest } from "./forest";
import { cells } from "./kit";
import { Grass, Water, terrain } from "./land";

// jsdom har ikke noe lerret; bladteksturen klarer seg uten.
HTMLCanvasElement.prototype.getContext = (() => null) as never;
const ground = new Ground(GAFFELSKOGEN, openGates(0));
const triangles = (root: THREE.Object3D) => { let n = 0; root.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const g = m.geometry, one = (g.index ? g.index.count : g.attributes["position"]!.count) / 3; n += one * ((o as THREE.InstancedMesh).isInstancedMesh ? (o as THREE.InstancedMesh).count : (g as THREE.InstancedBufferGeometry).isInstancedBufferGeometry ? (g as THREE.InstancedBufferGeometry).instanceCount : 1); }); return n; };

describe("the forest is built from the level's numbers", () => {
  const forest = buildForest(ground, 1), land = terrain(ground);
  it("has every mushroom one can stand on, a bridge row for every row of the level and a board", () => {
    expect([...forest.caps.keys()].sort()).toEqual(MUSHROOMS.map((m) => m.id).sort());
    expect(forest.bridge).toHaveLength(BRIDGE.rows); expect(forest.lilies).toHaveLength(2);
  });
  it("draws each door where the level blocks, and a star veil for every gate", () => {
    expect(forest.doors.root.position.x).toBe(DOORS.root.x); expect(forest.doors.root.position.z).toBe(DOORS.root.z); expect(forest.doors.castle.position.z).toBe(DOORS.castle.z);
    expect(Math.abs(forest.doors.rootY - ground.terrain(DOORS.root.x, DOORS.root.z))).toBeLessThan(0.6);
    expect(Object.keys(forest.veils).sort()).toEqual(GATES.map((g) => g.id).sort());
    for (const g of GATES) { const m = forest.veils[g.id].material as THREE.ShaderMaterial; expect(m.depthWrite).toBe(false); expect(m.blendSrcAlpha).toBe(THREE.ZeroFactor); expect(m.blendDstAlpha).toBe(THREE.OneFactor); }
  });
  it("contains no broken shapes", () => {
    for (const root of [forest.root, land]) root.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const p = m.geometry.attributes["position"]!.array; let ok = true; for (let i = 0; i < p.length; i++) if (!Number.isFinite(p[i])) { ok = false; break; } expect(ok, m.uuid).toBe(true); });
  });
  it("keeps canopy shading bounded and leaves open ground in full light", () => {
    const mask = (land.children[0] as THREE.Mesh).geometry.getAttribute("underTree");
    let dark = 1, bright = 0;
    for (let i = 0; i < mask.count; i++) {
      dark = Math.min(dark, mask.getX(i));
      bright = Math.max(bright, mask.getX(i));
    }
    expect(dark).toBeGreaterThanOrEqual(0);
    expect(dark).toBeLessThan(.5);
    expect(bright).toBe(1);
  });
  it("reserves zero alpha and surface depth for reflected water, never for the waterfall", () => {
    const water = new Water(ground);
    const materials = water.group.children.map((m) => (m as THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>).material);
    const surfaces = materials.filter((m) => m.blending === THREE.CustomBlending);
    expect(surfaces).toHaveLength(3);
    for (const mat of surfaces) {
      expect(mat.depthWrite).toBe(true);
      expect(mat.blendSrcAlpha).toBe(THREE.ZeroFactor);
      expect(mat.blendDstAlpha).toBe(THREE.ZeroFactor);
    }
    expect(materials.filter((m) => !m.depthWrite)).toHaveLength(1);
  });
  it("stays light enough for an iPad, and is split so only what the camera sees is drawn", () => {
    expect(triangles(forest.root) + triangles(land)).toBeLessThan(900_000);
    expect(cells.length).toBeGreaterThan(60);
    const grass = new Grass(ground, 8); expect(triangles(grass.group)).toBeLessThan(450_000);
    expect(new Water(ground).group.children.length).toBeGreaterThan(2);
  });
});
describe("the level and the rules agree", () => {
  it("on the treasures", () => { expect(BELLS).toHaveLength(TREASURE[1]!.bells); expect(GOLD.map((g) => g.id).sort()).toEqual([...TREASURE[1]!.gold].sort()); });
  it("on who lives here", () => { for (const h of HOMES) expect(stationOf(h.station), h.station).toBeTruthy(); expect(new Set(HOMES.map((h) => h.station)).size).toBe(HOMES.length); });
});
