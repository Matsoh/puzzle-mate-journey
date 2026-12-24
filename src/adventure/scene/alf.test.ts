import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { GENES, newAlf } from "../alf";
import { AlfRig } from "./alf";

function setup() {
  const s = newAlf(82, { home: [0, 0], food: 0 }, 0);
  const rig = new AlfRig(() => 0, [[0, 0, 0]]);
  rig.update(s, 1, 0.02);
  return { s, rig };
}
function budget(root: THREE.Object3D) {
  let tris = 0,
    draws = 0;
  root.traverseVisible((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const g = o.geometry as THREE.BufferGeometry;
    tris += Math.min(g.index?.count ?? g.getAttribute("position").count, g.drawRange.count) / 3;
    draws++;
  });
  return { tris, draws };
}

describe("Alf som skogstroll", () => {
  it("kan hilse, blinke og snu seg i portrettet uten å endre livet eller bygge modellen om", () => {
    const { s, rig } = setup(),
      copy = structuredClone(s);
    const head = rig.figure.getObjectByName("Ansikt");
    expect(head).toBeDefined();
    rig.hop();
    for (let i = 0; i < 60; i++) rig.update(s, 2 + i / 30, 1 / 30, { x: 2, z: 0 }, true);
    expect(rig.figure.getObjectByName("Ansikt")).toBe(head);
    expect(s).toEqual(copy);
    expect(rig.face).toBeCloseTo(Math.PI / 2, 2);
    rig.dispose();
  });
  it("bruker færre trekanter langt unna og får alle detaljene tilbake i lysningen", () => {
    const { s, rig } = setup(),
      near = budget(rig.figure);
    const hero = { x: 30, z: 20 };
    expect(near.tris).toBeGreaterThan(20000);
    expect(near.tris).toBeLessThan(55000);
    expect(near.draws).toBeLessThanOrEqual(14);
    rig.update(s, 1, 0.02, hero);
    expect(budget(rig.figure).tris).toBeLessThan(near.tris * 0.65);
    rig.update(s, 1, 0.02, hero, true);
    expect(budget(rig.figure)).toEqual(near);
    rig.dispose();
  });
  it("beholder byggverk, fjerner gammel geometri og tåler yttergrensene for alle åtte gener", () => {
    const { rig, s } = setup();
    s.works[0]!.kinds = "01234";
    rig.update(s, 1, 0.02);
    const young = rig.head,
      old = rig.figure.getObjectByName("Ansikt") as THREE.Mesh;
    let freed = 0;
    old.geometry.addEventListener("dispose", () => freed++);
    s.cocoon = 1;
    rig.update(s, 2, 0.02);
    expect(budget(rig.figure).draws).toBe(1);
    s.cocoon = 0;
    const works = rig.tops.map((v) => v.toArray());
    for (const size of [0, 1]) {
      GENES.forEach((g) => (s.gene[g] = size));
      s.stage++;
      s.carry = 4;
      rig.update(s, 2, 0.02);
      rig.figure.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        const g = o.geometry as THREE.BufferGeometry;
        for (const v of Object.values(g.attributes))
          expect(v.array.every(Number.isFinite)).toBe(true);
      });
      expect(budget(rig.figure).tris).toBeLessThan(55000);
      expect(rig.tops.map((v) => v.toArray())).toEqual(works);
    }
    expect(rig.head).toBeGreaterThan(young);
    expect(freed).toBe(1);
    rig.dispose();
  });
  it("lukker øynene når han sover og er i ro når redusert bevegelse er valgt", () => {
    const { rig, s } = setup();
    s.sleep = 79;
    s.doing = "rest";
    s.goal = null;
    rig.update(s, 1, 0.02, undefined, true, true);
    expect(rig.figure.getObjectByName("Lukkede øyne")?.visible).toBe(true);
    const pose = () => {
      rig.figure.updateMatrixWorld(true);
      return rig.figure.getObjectByName("Hårtopp")!.matrixWorld.toArray();
    };
    const a = pose();
    rig.update(s, 7, 0.02, undefined, true, true);
    expect(pose()).toEqual(a);
    s.sleep = 0;
    rig.update(s, 8, 0.02, undefined, true, true);
    expect(rig.figure.getObjectByName("Øyne")?.visible).toBe(true);
    rig.dispose();
  });
});
