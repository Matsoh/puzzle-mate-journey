import { describe, expect, it } from "vitest";
import { OPEN_AHEAD, WORLDS } from "@/lib/adventure";
import { FEEL, newHero, runHero, type HeroInput } from "./controller";
import { AREAS, BELLS, GAFFELSKOGEN, GATES, GOLD, HOMES, LANTERN, LIGHTS, MUSHROOMS, PATH, STUMPS, TRAILS, areaAt, openGates } from "./gaffelskogen";
import { Ground } from "./ground";

const all = new Set(["bridge", "root", "castle"]);
const still: HeroInput = { x: 0, z: 0, jump: false, hold: false, glim: false };
/** En enkel robotspiller: løper mot neste punkt, og hopper når den blir stående. Gir punktene den nådde. */
function walk(line: [number, number][], gates: ReadonlySet<string>, seconds = 90) {
  const g = new Ground(GAFFELSKOGEN, gates), [sx, sz] = line[0]!, h = newHero(sx, g.terrain(sx, sz), sz);
  let k = 1, stuck = 0, splashes = 0, steepest = 0;
  for (let i = 0; i < seconds * 60 && k < line.length; i++) {
    const [tx, tz] = line[k]!, dx = tx - h.x, dz = tz - h.z, d = Math.hypot(dx, dz);
    if (d < 1.1) { k++; stuck = 0; continue; }
    const before = Math.hypot(h.x, h.z), x0 = h.x, z0 = h.z;
    g.tick(i / 60, 1 / 60);
    for (const e of runHero(h, { ...still, x: dx / d, z: dz / d, jump: stuck > 20, hold: true }, g, 1 / 60)) if (e.type === "splash") splashes++;
    stuck = Math.hypot(h.x - x0, h.z - z0) < 0.02 ? stuck + 1 : 0; steepest = Math.max(steepest, Math.abs(before - Math.hypot(h.x, h.z)));
  }
  return { reached: k - 1, last: line.length - 1, splashes, h };
}

describe("Gaffelskogen henger sammen med eventyret", () => {
  const w = WORLDS[0]!;
  it("har et hjem til hver stasjon, i områder som ligger i samme rekkefølge som stien", () => {
    expect(HOMES.map((h) => h.station)).toEqual([...w.stations.map((s) => s.id), w.boss.id]);
    const order = AREAS.map((a) => a.id);
    HOMES.forEach((h, i) => { if (i) expect(order.indexOf(h.area)).toBeGreaterThanOrEqual(order.indexOf(HOMES[i - 1]!.area)); expect(areaAt(h.x, h.z).id, h.station).toBe(h.area); });
  });

  it("kan aldri låse ham inne: foran hver port finnes det alltid nok åpne motstandere", () => {
    let behind = 0;
    for (const a of AREAS) {
      const gate = GATES.find((g) => g.id === a.gate);
      // De åpne er alltid de første uslåtte på stien. Står det flere foran porten enn den krever, er minst én innen rekkevidde.
      if (gate) { expect(gate.stars).toBeLessThan(behind); expect(gate.stars).toBeGreaterThanOrEqual(behind - OPEN_AHEAD + 1); }
      behind += HOMES.filter((h) => h.area === a.id && h.temper !== "king").length;
    }
    expect([...openGates(0)]).toEqual([]); expect(openGates(5)).toEqual(new Set(["bridge", "root"])); expect(openGates(12)).toEqual(all);
  });

  it("har 40 blåklokker og fem gullspringere, alle over land man kan stå på", () => {
    expect(BELLS).toHaveLength(40);
    expect(new Set(BELLS.map((b) => b.join())).size).toBe(40);
    expect(GOLD).toHaveLength(5);
    const g = new Ground(GAFFELSKOGEN, all);
    for (const [x, , z] of BELLS) expect(g.floor(x, z, 99, 0).y, `${x},${z}`).toBeGreaterThan(g.waterAt(x, z) - 0.6);
  });
});

describe("en robotspiller i skogen, med den ekte fysikken", () => {
  it("løper hele veien fra start til Soppkongens arena når portene er åpne", () => {
    const r = walk(PATH, all);
    expect(r.reached).toBe(r.last); expect(r.splashes).toBe(0); expect(r.h.y).toBeCloseTo(13.5, 0);
  });

  it("når alle monstrene langs sidestiene", () => { for (const t of TRAILS) { const r = walk(t, all, 30); expect(r.reached, t.join(" → ")).toBe(r.last); } });

  it("stoppes av hver port til han har stjernene", () => {
    expect(walk(PATH, openGates(0)).h.z).toBeGreaterThan(8);
    expect(walk(PATH, openGates(2)).h.z).toBeGreaterThan(RAMP_DOOR);
    expect(walk(PATH, openGates(5)).h.z).toBeGreaterThan(-51);
  });
  const RAMP_DOOR = -22;

  it("har hjem på trygg, flat nok grunn – ingen monstre i vann eller vegg", () => {
    const g = new Ground(GAFFELSKOGEN, all);
    for (const h of HOMES) {
      const y = g.floor(h.x, h.z, 99, 0).y;
      expect(y, h.station).toBeGreaterThan(g.waterAt(h.x, h.z) - 0.5); expect(g.slope(h.x, h.z).tan, h.station).toBeLessThan(0.6);
      const p = g.push(h.x, h.z, y, 0.6, 1.5); expect(Math.hypot(p.x - h.x, p.z - h.z), h.station).toBeLessThan(0.7);
    }
  });

  it("kan sprette fra sopp til sopp helt opp på kjempesoppen", () => {
    const g = new Ground(GAFFELSKOGEN, all), m = (id: string) => MUSHROOMS.find((x) => x.id === id)!;
    const h = newHero(m("m1").x, m("m1").top + 1, m("m1").z); h.grounded = false;
    let goal = "m2";
    for (let i = 0; i < 60 * 12 && !(h.grounded && h.y > 10); i++) {
      const t = m(goal), d = Math.hypot(t.x - h.x, t.z - h.z) || 1, go = h.y > t.top + 0.2 || h.vy > 4 ? Math.min(1, d / 1.2) : 0;
      for (const e of runHero(h, { ...still, x: ((t.x - h.x) / d) * go, z: ((t.z - h.z) / d) * go, hold: true }, g, 1 / 60)) if (e.type === "bounce" && e.solid.id === "m2") goal = "giant";
    }
    expect(h.y).toBeGreaterThan(10.9);
  });

  it("har en lysløype som kan nås på tiden, hopp for hopp", () => {
    const pts = [{ x: LANTERN.x, z: LANTERN.z, top: 8 }, { x: 27, z: -44.5, top: 8 }, ...STUMPS];
    let length = 0;
    for (let i = 1; i < pts.length; i++) {
      const gap = Math.hypot(pts[i]!.x - pts[i - 1]!.x, pts[i]!.z - pts[i - 1]!.z), rise = pts[i]!.top - pts[i - 1]!.top;
      length += gap; expect(rise, `lys ${i}`).toBeLessThan(FEEL.jump[0] ** 2 / (2 * FEEL.gravity)); if (i > 2) expect(gap - 1.8, `lys ${i}`).toBeLessThan(3.4);
    }
    expect(LIGHTS.length).toBe(7); expect(length / FEEL.run).toBeLessThan(LANTERN.seconds * 0.45);
  });

  it("har vannliljer som når bort til øya", () => {
    const g = new Ground(GAFFELSKOGEN, all), lily = g.solids.find((s) => s.id === "lily1")!, isle = g.solids.find((s) => s.id === "island")!;
    let near = 99, shore = 99;
    for (let t = 0; t < 7; t += 0.05) { g.tick(t, 0.05); near = Math.min(near, Math.hypot(lily.cx - isle.x, lily.cz - isle.z) - lily.r! - isle.r!); for (let z = 11; z < 20; z += 0.2) if (g.terrain(lily.cx, z) > -0.6) shore = Math.min(shore, z - lily.cz - lily.r!); }
    expect(near).toBeLessThan(4); expect(shore).toBeLessThan(3.2);
  });
});
