import { describe, expect, it } from "vitest";
import { RiverJourney, freeGuardian } from "./river";
import { GUARDS, riverX, BANKS, savedGuards } from "./river-path";
import { RIVER_LINES, RiverFight, RiverTrial, inMark } from "./river-guards";
import { adventureOf, emptyAdventure, stationState } from "./adventure";

const idle = {
  up: 0,
  right: 0,
  lookX: 0,
  lookY: 0,
  glim: false,
  act: false,
  jump: false,
  recenter: false,
};
const walk = { ...idle, up: 1 };
const dt = 1 / 30;
function travel(j: RiverJourney, until: () => boolean, input = idle) {
  for (let i = 0; i < 1600 && !until(); i++) j.step(dt, input);
  expect(until()).toBe(true);
}
function solve(q: RiverTrial, sec: number) {
  q.ready(100);
  while (!q.result) {
    const next = q.next!;
    expect(q.move(next.from, next.to, 100 + sec * 1000)).toBe(true);
  }
}
function encounter(id: number) {
  const j = new RiverJourney(false, true, 6);
  j.visit(id + 1);
  travel(j, () => !!j.fight, walk);
  expect(j.fight?.id).toBe(id);
  return j;
}

describe("Elvevokterne", () => {
  it("spiller alle fem møtene, hopper unna, bryter lenkene og kan bytte følge", () => {
    const j = new RiverJourney(false, true, 1);
    for (const [id, g] of GUARDS.entries()) {
      travel(j, () => !!j.fight, walk);
      const f = j.fight!;
      expect(f.guard).toBe(g);
      expect(f.shield).toBe(id === 3);
      for (let i = 0; i < g.health; i++) {
        travel(j, () => f.phase === "warn");
        const marks = structuredClone(f.marks);
        travel(j, () => f.elapsed > f.warning - 0.33);
        j.step(dt, { ...idle, jump: true });
        travel(j, () => f.phase === "open");
        expect(f.marks).toEqual(marks);
        expect(f.hearts).toBe(3);
        j.step(dt, { ...idle, glim: true });
        travel(j, () => f.phase === "hit");
        expect(f.hp).toBe(g.health - i - 1);
      }
      travel(j, () => f.phase === "free");
      expect(j.count).toBe(id + 1);
      j.finish(true);
      expect(j.friend).toBe(id);
      expect(j.fight).toBeNull();
    }
    travel(j, () => j.hint === "gate", walk);
    j.visit(0);
    travel(j, () => j.bank === 6, walk);
    expect(j.count).toBe(GUARDS.length);
  });
  it("åpner vennskapskamp bare for frie voktere uten å gi ny progresjon", () => {
    const j = new RiverJourney(false, true, 3, 2);
    j.friend = 1;
    j.map = true;
    j.practice(0);
    expect(j.fight).toBeNull();
    j.practice(1);
    expect(j.map).toBe(false);
    expect(j.fight?.practice).toBe(true);
    expect(j.depth).toBe(GUARDS[1].start);
    travel(j, () => j.fight?.phase === "open");
    travel(j, () => !!j.fight?.trial, { ...idle, glim: true });
    solve(j.fight!.trial!, 6);
    j.fight!.resume();
    travel(j, () => j.fight?.phase === "free", { ...idle, glim: true });
    j.finish(true);
    expect(j.allies).toBe(2);
    expect(j.furthest).toBe(3);
    expect(j.friend).toBe(1);
  });
  it("låser faresonen og stanser klokka i kartet", () => {
    const j = encounter(0),
      f = j.fight!;
    travel(j, () => f.phase === "warn");
    const mark = { ...f.marks[0]! };
    j.map = true;
    for (let k = 0; k < 160; k++) j.step(dt, walk);
    expect(f.elapsed).toBe(0);
    j.map = false;
    travel(j, () => f.phase === "open", { ...idle, right: 1 });
    expect(mark).toEqual(f.marks[0]);
    expect(inMark(mark, j.hero)).toBe(false);
    expect(f.hearts).toBe(3);
    j.travelPeacefully(true);
    expect(j.fight).toBeNull();
    expect(j.count).toBe(0);
  });
  it("lar ikke et trykk før gullringen eller en dobbeltberøring gi gratis treff", () => {
    const j = encounter(0),
      f = j.fight!;
    travel(j, () => f.phase === "open", { ...idle, glim: true });
    expect(f.hp).toBe(2);
    expect(f.hearts).toBe(2);
    travel(j, () => f.phase === "hit", { ...idle, glim: true });
    expect(f.hp).toBe(1);
  });
  it("gir skjold og dobbelt treff etter en rask løsning, også på den siste vokteren", () => {
    const j = encounter(4),
      f = j.fight!;
    travel(j, () => !!f.trial);
    const at = j.depth;
    for (let k = 0; k < 90; k++) j.step(dt, walk);
    j.visit(0);
    expect(j.depth).toBe(at);
    expect(f.hearts).toBe(2);
    solve(f.trial!, 10);
    f.resume();
    expect(f.shield).toBe(true);
    travel(j, () => f.phase === "hit", { ...idle, glim: true });
    expect(f.hp).toBe(1);
    travel(j, () => f.phase === "open");
    expect(f.shield).toBe(false);
    expect(f.hearts).toBe(2);
    expect(f.power).toBe(1);
  });
  it("feil og tidsavbrudd koster ett hjerte. Nytt forsøk starter på samme sted", () => {
    const j = encounter(0),
      f = j.fight!;
    travel(j, () => !!f.trial);
    const q = f.trial!;
    q.ready(10);
    expect(q.move("b6", "b5", 200)).toBe(false);
    expect(q.result).toBe("wrong");
    f.resume();
    f.resume();
    expect(f.hearts).toBe(1);
    travel(j, () => f.phase === "lost");
    j.retry();
    expect(j.fight?.hearts).toBe(3);
    expect(j.fight?.guard).toBe(f.guard);
    expect(j.depth).toBe(f.guard.start);
    expect(j.hero.x).toBeCloseTo(riverX(f.guard.start));
    expect(j.count).toBe(0);
    travel(j, () => !!j.fight?.trial);
    const timer = j.fight!.trial!;
    expect(timer.puzzle.id).not.toBe(q.puzzle.id);
    timer.ready(200);
    timer.clock(30200);
    j.fight!.resume();
    expect(j.fight?.hearts).toBe(1);
  });
  it("lar skjoldet fra Elveormen fange bare ett treff", () => {
    const j = new RiverJourney(true, true, 6);
    j.visit(3);
    j.travelPeacefully(true);
    travel(j, () => j.depth >= 80, walk);
    j.travelPeacefully(false);
    travel(j, () => j.hint === "serpent", walk);
    travel(j, () => !!j.fight, walk);
    const f = j.fight!;
    travel(j, () => f.phase === "open");
    expect(f.shield).toBe(false);
    expect(f.hearts).toBe(3);
    travel(j, () => f.phase === "trial");
  });
  it("lagrer kun frigjorte voktere fra besøkte stopp uten å gi Elo eller åpne sjefen", () => {
    const p = {
      adventure: { ...emptyAdventure(), world: 2, riverDock: true, riverBank: 1, coins: 173 },
      xp: 600,
      rating: 1517,
    };
    const a = freeGuardian(p, 0);
    expect(a).toEqual({ ...p, adventure: { ...p.adventure, riverAllies: 1 } });
    expect(freeGuardian(a, 0)).toBe(a);
    expect(freeGuardian(a, 4)).toBe(a);
    expect(adventureOf(a).riverAllies).toBe(1);
    expect(stationState(adventureOf(a), "w2:boss")).toBe("locked");
    for (const bad of [1.5, -1, 32, NaN]) expect(savedGuards(bad, BANKS.length - 1)).toBe(0);
    expect(savedGuards(31, 2)).toBe(3);
    const loaded = new RiverJourney(false, true, 1, adventureOf(a).riverAllies);
    loaded.visit(1);
    travel(loaded, () => loaded.bank === 2, walk);
    expect(loaded.fight).toBeNull();
  });
});
describe("Bindeglød", () => {
  it("kontrollerer hele hver oppgavelinje og gir automatisk svar", () => {
    RIVER_LINES.forEach(([id], i) => {
      const q = new RiverTrial(i);
      expect(q.puzzle.id).toBe(id);
      expect(q.lesson.length).toBeGreaterThan(25);
      solve(q, 11);
      expect(q.result).toBe("correct");
      expect(q.cursor).toBe(q.puzzle.line.length - 1);
    });
  });
  it("bruker én 30-sekundersfrist fra brettet vises og godtar ikke trekk etterpå", () => {
    const q = new RiverTrial(0);
    q.clock(50000);
    expect(q.seconds).toBe(30);
    q.ready(50000);
    expect(q.move("b6", "b3", 56100)).toBe(true);
    q.ready(79999);
    expect(q.move("e8", "f8", 80000)).toBe(false);
    expect(q.result).toBe("timeout");
    expect(q.seconds).toBe(0);
  });
});
