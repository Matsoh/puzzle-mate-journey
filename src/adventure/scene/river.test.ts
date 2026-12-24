import { expect, it, vi } from "vitest";
import * as T from "three";
import { RiverStage } from "./river";
import { RiverGate } from "./river-gate";

it("har gyldig geometri, med plass til speilingen i elva", () => {
  const stage = new RiverStage(),
    gate = new RiverGate();
  let total = 0,
    calls = 0;
  for (const root of [gate.root, stage.scene]) {
    root.traverse((o) => {
      if (!(o instanceof T.Mesh || o instanceof T.Points)) return;
      const positions = o.geometry.getAttribute("position");
      expect(positions.array.every(Number.isFinite)).toBe(true);
      if (o instanceof T.InstancedMesh)
        expect(o.instanceMatrix.array.every(Number.isFinite)).toBe(true);
      if (o instanceof T.Mesh) {
        const copies = o instanceof T.InstancedMesh ? o.count : 1;
        const passes = o.layers.isEnabled(1) ? 2 : 1;
        total += (passes * copies * (o.geometry.index?.count ?? positions.count)) / 3;
        calls += passes;
      }
    });
  }
  expect(total).toBeLessThan(800000);
  expect(calls).toBeLessThan(240);
  const water = stage.scene.getObjectByName("water") as T.Mesh;
  expect(water.layers.isEnabled(1)).toBe(false);
  const disposed = vi.fn();
  water.geometry.addEventListener("dispose", disposed);
  stage.dispose();
  expect(disposed).toHaveBeenCalledOnce();
});
