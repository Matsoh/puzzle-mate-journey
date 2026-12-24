import { expect, it, vi } from "vitest";
import * as T from "three";
import { RiverJourney } from "@/lib/river";
import { BANKS, LAST, riverX, riverFloor, riverWidth } from "@/lib/river-path";
import type { HeroRig, HeroLook } from "./hero";
import { RiverStage } from "./river";
import { monuments } from "./river-ruins";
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

it("holder spilleren synlig over terrenget og viser bindingen i begge skjermretninger", () => {
  const stage = new RiverStage(),
    glim = new T.Group();
  const body = { group: new T.Group(), update: () => {} } as unknown as HeroRig;
  try {
    for (const aspect of [1.6, 390 / 844]) {
      const camera = new T.PerspectiveCamera(aspect < 1 ? 64 : 52, aspect, 0.12, 900);
      const trip = new RiverJourney(false, true, 6);
      for (let d = 0; d <= LAST; d += 0.5) {
        trip.hero.x = riverX(d);
        trip.hero.z = -d;
        stage.step(trip, camera, body, glim, 1 / 30, {} as HeroLook);
        camera.updateMatrixWorld();
        const chest = body.group.position.clone().add(new T.Vector3(0, 1, 0));
        const ndc = chest.clone().project(camera);
        expect(Math.abs(ndc.x)).toBeLessThan(0.2);
        expect(ndc.y).toBeGreaterThan(-0.7);
        expect(body.group.position.clone().project(camera).y).toBeGreaterThan(-0.95);
        for (let k = 1; k < 10; k++) {
          const sample = camera.position.clone().lerp(chest, k / 10);
          const at = -sample.z;
          if (Math.abs(sample.x - riverX(at)) <= riverWidth(at))
            expect(sample.y, `sikt ved ${d} m, prøve ${k}`).toBeGreaterThan(riverFloor(at) + 0.1);
        }
        if (d === BANKS[5].land) {
          const points = [monuments.bishop, monuments.knight, monuments.king].map((pos, i) =>
            pos
              .clone()
              .add(new T.Vector3(0, i === 2 ? 4.53 : 3.53, 0))
              .project(camera),
          );
          for (const p of points) {
            expect(Math.max(Math.abs(p.x), Math.abs(p.y)), JSON.stringify(points)).toBeLessThan(
              0.94,
            );
            expect(p.z).toBeLessThan(1);
            expect(p.y).toBeLessThan(0.76);
          }
          expect(points[1]!.x - points[0]!.x).toBeGreaterThan(0.12);
          expect(points[2]!.x - points[1]!.x).toBeGreaterThan(0.12);
        }
      }
    }
  } finally {
    stage.dispose();
  }
});

it("tenner bare krystallene til frigjorte voktere, også etter ny innlasting", () => {
  const stage = new RiverStage();
  try {
    const gems = stage.scene.getObjectByName("river-seals") as T.InstancedMesh;
    const trip = new RiverJourney(false, true, 6, 0b10101);
    trip.visit(6);
    stage.step(
      trip,
      new T.PerspectiveCamera(52, 1.6, 0.12, 900),
      { group: new T.Group(), update: () => {} } as unknown as HeroRig,
      new T.Group(),
      1 / 30,
      {} as HeroLook,
    );
    expect(gems.count).toBe(5);
    const colour = new T.Color();
    for (let i = 0; i < 5; i++) {
      gems.getColorAt(i, colour);
      expect(colour.getHex() !== 0x332347).toBe(i % 2 === 0);
    }
  } finally {
    stage.dispose();
  }
});
