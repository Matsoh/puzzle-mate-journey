import { describe, expect, it } from "vitest";
import { GAIT, answer, bonk, newCreature, stepCreature, talk, type Creature, type CreatureEvent, type Scene } from "./creature";
import { ROUNDS, SIZE, aimHop, danger, hops, inside, isDanger, isFork, solve } from "./forkboard";
import type { Temper } from "./gaffelskogen";

const rng = (seed = 7) => () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
const scene = (o: Partial<Scene> = {}): Scene => ({ heroX: 99, heroY: 0, heroZ: 99, floor: () => 0, clear: (x, z) => ({ x, z, ok: true }), rnd: rng(), ...o });
function live(c: Creature, s: Scene, seconds: number, each: () => void = () => {}) { const ev: CreatureEvent[] = []; for (let i = 0; i < seconds * 60; i++) { ev.push(...stepCreature(c, s, 1 / 60)); each(); } return ev; }

describe("skapningene lever sitt eget liv", () => {
  it("rusler rundt hjemme når ingen er der, og går aldri langt", () => {
    for (const t of ["clumsy", "greedy", "hopper", "brute", "scout"] as Temper[]) {
      const c = newCreature("a", t, 5, 0, 5, 4); let far = 0, moved = 0, x = c.x, z = c.z;
      live(c, scene(), 60, () => { far = Math.max(far, Math.hypot(c.x - 5, c.z - 5)); moved += Math.hypot(c.x - x, c.z - z); x = c.x; z = c.z; });
      expect(moved, t).toBeGreaterThan(6); expect(far, t).toBeLessThan(7.5);
    }
  });

  it("får øye på helten, kommer bort, vinker og stopper på talehold", () => {
    const c = newCreature("a", "clumsy", 0, 0, 0, 4), s = scene({ heroX: 6, heroZ: 0 });
    const ev = live(c, s, 7);
    expect(ev).toContain("notice"); expect(ev).toContain("wave");
    const d = Math.hypot(c.x - 6, c.z); expect(d).toBeLessThan(GAIT.clumsy.near + 0.3); expect(d).toBeGreaterThan(1);
  });

  it("gir opp når helten går sin vei, og går hjem igjen", () => {
    const c = newCreature("a", "clumsy", 0, 0, 0, 3), s = scene({ heroX: 5, heroZ: 0 });
    live(c, s, 2); s.heroX = 60; live(c, s, 14);
    expect(Math.hypot(c.x, c.z)).toBeLessThan(5.5);
  });

  it("er seg selv: Pigg stormer og blir svimmel, Hoppsan hopper, vokteren står", () => {
    const pigg = live(newCreature("p", "charger", 0, 0, 0, 3), scene({ heroX: 6, heroZ: 0 }), 5);
    expect(pigg).toContain("charge"); expect(pigg).toContain("bonk");
    expect(live(newCreature("h", "hopper", 0, 0, 0, 4), scene(), 20).filter((e) => e === "hop").length).toBeGreaterThan(5);
    const k = newCreature("k", "keeper", 0, 0, 0, 0); live(k, scene({ heroX: 3, heroZ: 0 }), 6);
    expect([k.x, k.z]).toEqual([0, 0]); expect(k.face).toBeCloseTo(Math.PI / 2, 1);
  });

  it("sover til den er åpen, og jubler når den er slått", () => {
    const c = newCreature("a", "clumsy", 0, 0, 0, 3), s = scene({ heroX: 3, heroZ: 0 }); c.state = "locked";
    live(c, s, 5); expect(c.mode).toBe("sleep"); expect(c.x).toBe(0);
    c.state = "open"; expect(live(c, s, 0.1)).toContain("notice");
    const d = newCreature("b", "clumsy", 0, 0, 0, 3); d.state = "done"; const ev = live(d, s, 2);
    expect(ev).toContain("cheer"); expect(ev).not.toContain("notice");
  });

  it("tåler at noen lander på hodet, og står i ro når den snakker", () => {
    const c = newCreature("a", "brute", 0, 0, 0, 3), s = scene({ heroX: 2, heroZ: 0 });
    bonk(c); expect(c.squash).toBe(1); live(c, s, 2); expect(c.squash).toBe(0);
    talk(c, true); const at = [c.x, c.z]; live(c, s, 5); expect([c.x, c.z]).toEqual(at); talk(c, false); expect(c.mode).toBe("idle");
  });

  it("går ikke dit den ikke skal (vann og vegger)", () => {
    const c = newCreature("a", "scout", 0, 0, 0, 6); let max = 0;
    live(c, scene({ clear: (x, z) => ({ x, z, ok: x < 2 }) }), 60, () => { max = Math.max(max, c.x); });
    expect(max).toBeLessThan(2);
  });
});

describe("Springerbrettet", () => {
  it("har tre runder som blir vanskeligere, og som alle kan løses på akkurat så mange hopp som de sier", () => {
    expect(ROUNDS.map((r) => r.par)).toEqual([1, 2, 3]);
    for (const r of ROUNDS) {
      const path = solve(r)!; expect(path, r.say).not.toBeNull(); expect(path).toHaveLength(r.par);
      expect(isFork(r, r.start)).toBe(false);
      let at = r.start; for (const s of path) { expect(hops(r, at)).toContainEqual(s); expect(isDanger(r, s)).toBe(false); at = s; }
      for (const s of [r.start, ...r.targets.map((t) => t.at), ...r.guards, ...r.holes]) expect(inside(s)).toBe(true);
      expect(isDanger(r, r.start)).toBe(false);
    }
  });

  it("lar ham aldri sette seg fast: fra hver trygge rute han kan nå, finnes en vei videre", () => {
    for (const r of ROUNDS) for (let c = 0; c < SIZE; c++) for (let q = 0; q < SIZE; q++) { const from = [c, q] as const; if (hops(r, from).length && !isDanger(r, from) && hops(r, r.start).some((s) => s[0] === c && s[1] === q)) expect(solve({ ...r, start: from }) ?? isFork(r, from)).toBeTruthy(); }
  });

  it("viser farlige ruter langs løperens diagonaler, og stopper blikket ved brikker og hull", () => {
const r = ROUNDS[2]!; expect(danger(r)).toContainEqual([2, 2]); expect(danger(r)).toContainEqual([1, 5]); expect(danger(r)).not.toContainEqual([0, 3]);
    // Den opplagte gaffelen er en felle.
    expect(hops(r, r.start)).toContainEqual([2, 2]); expect(isFork(r, [2, 2])).toBe(true); expect(isDanger(r, [2, 2])).toBe(true);
    expect(danger({ ...r, holes: [[2, 2]] })).not.toContainEqual([3, 1]);
  });

  it("velger hoppet stikken peker mot", () => {
    const r = { ...ROUNDS[0]!, start: [2, 3] as const, targets: [], guards: [], holes: [] };
    expect(aimHop(r, [2, 3], 0.45, -1)).toEqual([3, 1]); expect(aimHop(r, [2, 3], 1, 0.5)).toEqual([4, 4]); expect(aimHop(r, [2, 3], 0.1, 0)).toBeNull();
  });
});

describe("skapningene har vaner, venner og fans", () => {
  it("har småvaner når den står alene, og rusler likevel videre", () => {
    const c = newCreature("a", "charger", 0, 0, 0, 4), ev = live(c, scene(), 60);
    expect(ev).toContain("fidget"); expect(ev.filter((e) => e === "fidget").length).toBeLessThan(12);
    expect(Math.hypot(c.x, c.z)).toBeLessThan(4.5); expect(ev).not.toContain("chat");
  });
  it("prater med naboen – og naboen svarer, hvis den er våken", () => {
    const a = newCreature("a", "clumsy", 0, 0, 0, 3), b = newCreature("b", "greedy", 2, 0, 0, 3), asleep = newCreature("c", "calm", 2, 0, 0, 3);
    const ev = live(a, scene({ buddy: { x: 2, z: 0 } }), 40); expect(ev).toContain("chat");
    asleep.state = "locked"; stepCreature(asleep, scene(), 0.1); expect(answer(asleep, 0, 0)).toBe(false);
    expect(answer(b, 0, 0)).toBe(true); expect(b.mode).toBe("chat"); live(b, scene(), 1); expect(Math.cos(b.face - Math.atan2(-2, 0))).toBeGreaterThan(0.9);
    live(b, scene(), 4); expect(b.mode).not.toBe("chat");
  });
  it("følger etter den som har slått den et stykke, og sier ha det", () => {
    const c = newCreature("a", "clumsy", 0, 0, 0, 4); c.state = "done";
    const hero = { x: 3, z: 0 }, s = scene({ rnd: () => 0.3 }); let far = 0;
    const ev = live(c, Object.assign(s, { heroX: 3, heroZ: 0 }), 16, () => { hero.x = Math.min(9, hero.x + 0.02); s.heroX = hero.x; far = Math.max(far, c.x); });
    expect(ev.indexOf("cheer")).toBeGreaterThanOrEqual(0); expect(ev.indexOf("follow")).toBeGreaterThan(ev.indexOf("cheer")); expect(ev.indexOf("bye")).toBeGreaterThan(ev.indexOf("follow"));
    expect(far).toBeGreaterThan(3);
    s.heroX = 99; live(c, s, 20); expect(Math.hypot(c.x, c.z)).toBeLessThan(4.6);
  });
  it("ser opp når helten svever forbi, men ikke hele tiden", () => {
    const c = newCreature("a", "keeper", 0, 0, 0, 0), ev = live(c, scene({ heroX: 3, heroZ: 0, heroUp: true }), 10);
    expect(ev).toContain("gasp"); expect(ev.filter((e) => e === "gasp").length).toBeLessThan(4);
  });
});
