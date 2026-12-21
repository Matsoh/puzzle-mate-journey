import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { TREASURE } from "@/lib/adventure";
import { BELLS, GAFFELSKOGEN, GOLD, HOMES, MUSHROOMS, openGates } from "../gaffelskogen";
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
  it("has every mushroom one can stand on, ten bridge rows and a board", () => {
    expect([...forest.caps.keys()].sort()).toEqual(MUSHROOMS.map((m) => m.id).sort());
    expect(forest.bridge).toHaveLength(10); expect(forest.lilies).toHaveLength(2);
  });
  it("contains no broken shapes", () => {
    for (const root of [forest.root, land]) root.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const p = m.geometry.attributes["position"]!.array; let ok = true; for (let i = 0; i < p.length; i++) if (!Number.isFinite(p[i])) { ok = false; break; } expect(ok, m.uuid).toBe(true); });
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
