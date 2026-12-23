import { describe, expect, it } from "vitest";
import { OPEN_AHEAD, WORLDS } from "@/lib/adventure";
import { FEEL, newHero, runHero, type HeroInput } from "./controller";
import { AREAS, BELLS, BRIDGE, DOORS, FENCE_LINES, GAFFELSKOGEN, GATES, GOLD, HOMES, LANTERN, LIGHTS, MUSHROOMS, PATH, STUMPS, TRAILS, areaAt, bridgeRow, openGates, type Gate } from "./gaffelskogen";
import { Ground } from "./ground";

const all = new Set(["bridge", "root", "castle"]);
const still: HeroInput = { x: 0, z: 0, jump: false, hold: false, glim: false };
/** En enkel robotspiller: løper mot neste punkt, og hopper når den blir stående. Gir punktene den nådde. */
function walk(line: [number, number][], gates: ReadonlySet<string>, seconds = 90) {
  const g = new Ground(GAFFELSKOGEN, gates), [sx, sz] = line[0]!, h = newHero(sx, g.terrain(sx, sz), sz);
  let k = 1, stuck = 0, splashes = 0, jumps = 0;
  for (let i = 0; i < seconds * 60 && k < line.length; i++) {
    const [tx, tz] = line[k]!, dx = tx - h.x, dz = tz - h.z, d = Math.hypot(dx, dz);
    if (d < 1.1) { k++; stuck = 0; continue; }
    const x0 = h.x, z0 = h.z;
    g.tick(i / 60, 1 / 60);
    for (const e of runHero(h, { ...still, x: dx / d, z: dz / d, jump: stuck > 20, hold: true }, g, 1 / 60)) { if (e.type === "splash") splashes++; if (e.type === "jump") jumps++; }
    stuck = Math.hypot(h.x - x0, h.z - z0) < 0.02 ? stuck + 1 : 0;
  }
  return { reached: k - 1, last: line.length - 1, splashes, jumps, h };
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
  it("løper hele veien fra start til Soppkongens arena når portene er åpne – uten ett eneste hopp", () => {
    const r = walk(PATH, all);
    expect(r.reached).toBe(r.last); expect(r.splashes).toBe(0); expect(r.jumps).toBe(0); expect(r.h.y).toBeCloseTo(13.5, 0);
  });

  it("har en bru som lander plant på begge bredder, med lave trinn mellom rutene", () => {
    const g = new Ground(GAFFELSKOGEN, all), first = bridgeRow(0), last = bridgeRow(BRIDGE.rows - 1);
    expect(Math.abs(g.terrain(BRIDGE.x, first.z + BRIDGE.step / 2 + 0.2) - first.top)).toBeLessThan(0.2);
    expect(Math.abs(g.terrain(BRIDGE.x, last.z - BRIDGE.step / 2 - 0.2) - last.top)).toBeLessThan(0.2);
    for (let i = 1; i < BRIDGE.rows; i++) expect(Math.abs(bridgeRow(i).top - bridgeRow(i - 1).top), `rute ${i}`).toBeLessThan(0.4);
    // Mellom landfestene ligger rutene over vannet, ikke nede i bredden.
    for (let i = 1; i < BRIDGE.rows - 1; i++) expect(bridgeRow(i).top, `rute ${i}`).toBeGreaterThan(g.terrain(BRIDGE.x, bridgeRow(i).z) - 0.15);
  });

  it("når alle monstrene langs sidestiene", () => { for (const t of TRAILS) { const r = walk(t, all, 30); expect(r.reached, t.join(" → ")).toBe(r.last); } });

  it("stoppes av hver port til han har stjernene", () => {
    expect(walk(PATH, openGates(0)).h.z).toBeGreaterThan(9);
    const root = walk(PATH, openGates(2)).h; expect(root.z).toBeGreaterThan(DOORS.root.z); expect(root.z).toBeLessThan(DOORS.root.z + 2.5);
    const castle = walk(PATH, openGates(5)).h; expect(castle.z).toBeGreaterThan(DOORS.castle.z); expect(castle.z).toBeLessThan(DOORS.castle.z + 2.5);
  });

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

// Sjakkstjernene er eneste nøkkel. Disse prøvene slipper løs løpere som gjør alt en ivrig elleveåring finner på:
// rett på, i sikksakk, med hoppknappen i bånn, Glimt i lufta, sprettstøvler og kappe – langs hele bredden av verden.
describe("stjernesløret: ingen kommer forbi en stengt port", () => {
  const LOCKS: { stars: number; gate: Gate["id"] }[] = [{ stars: 0, gate: "bridge" }, { stars: 2, gate: "root" }, { stars: 5, gate: "castle" }];
  /** 0 løper, 1 hopper hele tiden, 2 hopper og kaster Glimt, 3 hopper i sikksakk. */
  const runner = (g: Ground, x0: number, z0: number, mode: number, seconds: number, every: (h: ReturnType<typeof newHero>, g: Ground) => void) => {
    const q = g.push(x0, z0, g.terrain(x0, z0), 0.5, 1.4), h = newHero(q.x, g.terrain(q.x, q.z), q.z);
    for (let i = 0; i < seconds * 60; i++) {
      g.tick(i / 60, 1 / 60);
      runHero(h, { x: mode === 3 ? Math.sin(i * 0.05) * 0.6 : 0, z: -1, jump: mode > 0 && h.grounded, hold: true, glim: mode === 2 && !h.grounded && h.vy < -3, boost: 1.08 }, g, 1 / 60, FEEL.sprint);
      every(h, g);
    }
    return h;
  };

  it("holder tett langs hele verden – rundt stolpene, over fjellet og gjennom lufta", () => {
    for (const { stars, gate } of LOCKS) for (const g of [new Ground(GAFFELSKOGEN, openGates(stars))]) for (const mode of [1, 2, 3]) for (let x = -44; x <= 44; x += 1) {
      const line = FENCE_LINES[gate];
      runner(g, x, line(x) + (gate === "bridge" ? 16 : 6), mode, 9, (h) => { if (h.z < line(h.x) || g.fenced(h.x, h.z)) throw new Error(`${gate}: kom gjennom ved x=${h.x.toFixed(1)} (start ${x}, måte ${mode})`); });
    }
  }, 60_000);

  it("stopper også den som faller ned fra oven eller blir skjøvet av en stein", () => {
    const g = new Ground(GAFFELSKOGEN, openGates(2)), line = FENCE_LINES.root;
    for (let x = -40; x <= 40; x += 4) {
      const h = newHero(x, 30, line(x) + 1.5); h.grounded = false; h.vz = -FEEL.sprint;
      for (let i = 0; i < 240; i++) { runHero(h, { ...still, z: -1, hold: true }, g, 1 / 60, FEEL.sprint); expect(h.z, `x=${x}`).toBeGreaterThanOrEqual(line(h.x)); }
    }
  });

  it("gir beskjed når han kommer borti sløret, og lar ham gli langs det", () => {
    // Sløret står øverst i bergveggen, så til fots når han det aldri. Her kommer han svevende mot det, på skrå.
    const g = new Ground(GAFFELSKOGEN, openGates(5)), z0 = FENCE_LINES.castle(20) + 0.3, h = newHero(20, 40, z0); h.grounded = false;
    let hits = 0; const x0 = h.x;
    for (let i = 0; i < 40; i++) for (const e of runHero(h, { ...still, x: 0.7, z: -0.7, hold: true }, g, 1 / 60)) if (e.type === "fence") { hits++; expect(e.gate).toBe("castle"); }
    expect(hits).toBeGreaterThan(3); expect(h.z).toBeGreaterThanOrEqual(FENCE_LINES.castle(h.x)); expect(Math.abs(h.x - x0)).toBeGreaterThan(0.5);
  });

  it("slipper ham gjennom i samme øyeblikk som porten åpner seg, og fryser aldri den som står på feil side", () => {
    for (const { stars, gate } of LOCKS) {
      const g = new Ground(GAFFELSKOGEN, openGates(stars)), home = HOMES.find((h) => AREAS.find((a) => a.id === h.area)!.gate === gate)!;
      expect(g.fenced(home.x, home.z), home.station).toBe(gate);
      // Satt rett inn bak sløret (et gammelt lagret sted): han kan gå, og spillet flytter ham tilbake.
      const h = newHero(home.x, g.terrain(home.x, home.z), home.z), z0 = h.z; for (let i = 0; i < 30; i++) runHero(h, { ...still, z: 1 }, g, 1 / 60); expect(h.z).toBeGreaterThan(z0 + 1);
      g.setGates(openGates(GATES.find((x) => x.id === gate)!.stars)); expect(g.fenced(home.x, home.z)).toBeNull();
    }
    expect(walk(PATH, all).reached).toBe(PATH.length - 1);
  });

  it("stenger alt som hører til området bak, og ingenting foran", () => {
    const order = AREAS.map((a) => a.id);
    for (const { stars, gate } of LOCKS) {
      const g = new Ground(GAFFELSKOGEN, openGates(stars)), first = AREAS.findIndex((a) => a.gate === gate);
      for (const h of HOMES) expect(!!g.fenced(h.x, h.z), `${h.station} med ${stars} stjerner`).toBe(order.indexOf(h.area) >= first);
      for (const a of AREAS) expect(!!g.fenced(a.arrive[0], a.arrive[1]), a.name).toBe(order.indexOf(a.id) >= first);
      for (const x of GATES) if (!g.fenced(x.x, x.z)) expect(order.indexOf(areaAt(x.x, x.z).id), x.name).toBeLessThan(first);
    }
    // Øya i elva og alkoven bak fossen er hemmeligheter, ikke snarveier: de er åpne så snart man kommer til dem.
    const river = new Ground(GAFFELSKOGEN, openGates(0)), gold = (id: string) => GOLD.find((x) => x.id === id)!;
    expect(river.fenced(gold("island").x, gold("island").z)).toBeNull(); expect(river.fenced(gold("giant").x, gold("giant").z)).toBeNull();
    expect(new Ground(GAFFELSKOGEN, openGates(2)).fenced(gold("fall").x, gold("fall").z)).toBeNull();
  });

  it("trenger sjelden sløret: landskapet holder av seg selv mot den som løper og hopper rett på", () => {
    const bare = { ...GAFFELSKOGEN, fences: [] };
    for (const { stars, gate } of LOCKS) for (const g of [new Ground(bare, openGates(stars))]) for (const mode of [0, 1, 2, 3]) for (let x = -36; x <= 36; x += 1) {
      const line = FENCE_LINES[gate]; let over = false;
      runner(g, x, line(x) + (gate === "bridge" ? 16 : 6), mode, 9, (h) => { if (h.grounded && !h.slip && h.z < line(h.x) - 1.5 && g.waterAt(h.x, h.z) < h.y) over = true; });
      expect(over, `${gate}: klatret over ved x=${x} (måte ${mode})`).toBe(false);
    }
  }, 60_000);
});
