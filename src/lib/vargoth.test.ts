import { it, expect, describe } from "vitest";
import {
  adventureOf,
  emptyAdventure,
  stationState,
  adventureOpponent,
  gameResult,
  puzzleResult,
  eloOf,
  puzzleSet,
  withFind,
  type AdventureState,
} from "./adventure";
import {
  COUNCILS,
  VARGOTH,
  RUNES,
  bankDone,
  hasRune,
  seals,
  canFaceDragon,
  liberated,
} from "./river-quests";
import { RiverJourney, freeGuardian, discoverBank } from "./river";
import { GUARDS, riverX } from "./river-path";
import { RiverTrial } from "./river-guards";
import { ARENA_D, advanceRiver, riverGems } from "./vargoth";
import { puzzleLine } from "./king";
import { has, lookCode, lookFromCode } from "./wardrobe";

const day = "2026-12-25";
const idle = {
  up: 0,
  right: 0,
  jump: false,
  glim: false,
  act: false,
  recenter: false,
  lookX: 0,
  lookY: 0,
};
const path = COUNCILS.map((r) => r[0]!);
const player = (override: Partial<AdventureState> = {}) => ({
  coins: 75,
  adventure: {
    ...emptyAdventure(),
    world: 2,
    coins: 1200,
    riverDock: true,
    riverBank: 6,
    riverAllies: 31,
    riverRunes: 127,
    cleared: Object.fromEntries(path.map((s) => [s.id, 1])),
    ...override,
  } as AdventureState,
});
const final = () => player({ vargothPhase: 4, riverRunes: 1023 });
const win = (p: ReturnType<typeof player>) => gameResult(p, VARGOTH, "win", day);
const journey = (profile = player()) => {
  const j = new RiverJourney(
    false,
    true,
    profile.adventure.riverBank,
    profile.adventure.riverAllies,
  );
  j.progress = adventureOf(profile);
  j.store = (e) => {
    profile = advanceRiver(profile, e);
    return adventureOf(profile);
  };
  j.visit(j.furthest);
  return j;
};
const solve = (q: RiverTrial) => {
  q.ready(500);
  while (!q.result) {
    const m = q.next!;
    expect(q.move(m.from, m.to, 1200)).toBe(true);
  }
  expect(q.solved).toBe(true);
};
describe("Porten til Kongeveien", () => {
  it("krever 1640 eventyr-Elo, sju segl, fem frie voktere og fire faser", () => {
    for (const override of [
      { world: 1 },
      { coins: 1199 },
      { riverDock: false },
      { riverBank: 5 },
      { riverAllies: 15 },
      { riverRunes: 895 },
      { vargothPhase: 3 as const },
      { cleared: { "w2:crown": 1 } },
    ]) {
      const p = player({ ...final().adventure, ...override });
      expect(stationState(adventureOf(p), VARGOTH)).toBe("locked");
      expect(win(p).p).toBe(p);
      expect(liberated(adventureOf(p))).toBe(false);
    }
    const low = player({ coins: 1199 });
    expect(eloOf(low.adventure)).toBe(1635);
    expect(advanceRiver(low, { phase: 2 })).toBe(low);
    expect(eloOf(final().adventure)).toBe(1640);
    expect(stationState(adventureOf(final()), VARGOTH)).toBe("open");
    expect(adventureOpponent("adv:" + VARGOTH, 800)).toMatchObject({ name: "Vargoth", elo: 1640 });
  });
  it("lar aldri en tur i fredsmodus, en snarvei eller en kiste bli en seier", () => {
    const j = journey(player({ coins: 8000, riverAllies: 0, riverRunes: 0, cleared: {} }));
    j.travelPeacefully(true);
    j.visit(6);
    j.challenge();
    expect(j.dragon).toBeNull();
    j.travelPeacefully(false);
    j.challenge();
    expect(j.dragon).toBeNull();
    expect(firstReward(j.progress!)).toBeNull();
    function firstReward(adventure: AdventureState) {
      return win({ coins: 1, adventure }).reward.openedWorld;
    }
    const p = player();
    expect(advanceRiver(p, { phase: 3 })).toBe(p);
    expect(advanceRiver(p, { rune: 9 })).toBe(p);
    expect(win(p).p).toBe(p);
  });
  it("bevarer sluttpartiet ved tap og remis. Første seier gir 500 mynter og drageutstyr én gang", () => {
    const p = final();
    for (const outcome of ["loss", "draw"] as const)
      expect(gameResult(p, VARGOTH, outcome, day).p).toBe(p);
    const earned = win(p);
    expect(earned.reward).toMatchObject({
      openedWorld: 3,
      first: true,
      coins: 500,
      xpOverride: 200,
      eloBefore: 1640,
    });
    expect(earned.p.coins).toBe(575);
    expect(liberated(adventureOf(earned.p))).toBe(true);
    expect(win(earned.p).reward).toMatchObject({ first: false, openedWorld: null, coins: 20 });
    expect(win(earned.p).reward.xpOverride).toBeUndefined();
    const look = { glimt: "kg-drage", coat: "dragerustning", back: "elvekappe" };
    for (const id of Object.values(look)) {
      expect(has(p, id)).toBe(false);
      expect(has(earned.p, id)).toBe(true);
    }
    expect(lookFromCode(lookCode(look))).toEqual(look);
    const j = journey(earned.p);
    j.visit(0);
    for (let n = 0; n < 270; n++) j.step(0.033, { ...idle, up: 1 });
    expect(j.petDragon).toBe(true);
  });
  it("har 12 stadig sterkere motstandere, 40 ulike lovlige oppgaver og 10 tidsprøver", () => {
    const all = COUNCILS.flat();
    const opponents = all.filter((s) => s.kind === "monster");
    expect(opponents).toHaveLength(12);
    opponents.forEach((s, i) =>
      expect(adventureOpponent("adv:" + s.id, 800)!.elo).toBeGreaterThan(
        i ? opponents[i - 1]!.elo : 1540,
      ),
    );
    const lines = all.flatMap((s) => puzzleSet(s.id)).map((id) => puzzleLine(id));
    expect(lines).toHaveLength(40);
    expect(new Set(lines.map((p) => p.id)).size).toBe(40);
    expect(lines.every((q) => q.line.length >= 2)).toBe(true);
    const trials = RUNES.map((r) => new RiverTrial(r.line));
    expect(new Set(trials.map((t) => t.puzzle.id)).size).toBe(10);
    trials.forEach(solve);
    expect(trials.slice(-3).map((q) => q.puzzle.rating)).toEqual([1588, 1593, 1656]);
  });
  it("gir en spillbar vei fra Tåkebrygga uten å hente mynter utenfor elva", () => {
    let p = player({ coins: 300, riverBank: 0, riverAllies: 0, cleared: {}, riverRunes: 0 });
    for (const [i, station] of path.entries()) {
      p = discoverBank(p, i);
      if (i > 0 && i <= GUARDS.length) p = freeGuardian(p, i - 1);
      RUNES.forEach((r, n) => {
        if (r.bank === i && n < 7) p = advanceRiver(p, { rune: n });
      });
      expect(stationState(adventureOf(p), station.id)).toBe("open");
      if (i === 5) {
        const spare = puzzleResult(p, "w2:stone", 5);
        expect(bankDone(spare.p.adventure, 5)).toBe(false);
      }
      p = gameResult(p, station.id, "win", day).p;
      expect(bankDone(p.adventure, i)).toBe(true);
      expect(seals(p.adventure)).toBe(i + 1);
    }
    expect(canFaceDragon(p.adventure, eloOf(p.adventure))).toBe(true);
    expect(stationState(p.adventure, VARGOTH)).toBe("locked");
  });
  it("går fra brygga gjennom alle vokterne og båtturen uten å teleportere", () => {
    let p = player({ coins: 300, riverBank: 0, riverAllies: 0, cleared: {}, riverRunes: 0 });
    const j = journey(p);
    const refresh = () => {
      j.progress = adventureOf(p);
      return j.progress;
    };
    j.store = (e) => {
      p = advanceRiver(p, e);
      return refresh();
    };
    let boat = false,
      freed = 0,
      magic = 0;
    const chains = RUNES.slice(7).map((r) => new RiverTrial(r.line).puzzle.id);
    for (let frame = 0; frame < 6000 && seals(p.adventure) < 7; frame++) {
      const f = j.fight;
      if (f?.trial) {
        expect(chains).not.toContain(f.trial.puzzle.id);
        solve(f.trial);
        f.resume();
        magic++;
      }
      if (f?.phase === "free") {
        p = freeGuardian(p, f.id);
        refresh();
        freed++;
        j.finish(false);
      }
      if (j.quest) {
        solve(j.quest.q);
        j.finishRune();
      }
      const s = path[j.bank]!;
      if (stationState(p.adventure, s.id) === "open") {
        p = gameResult(p, s.id, "win", day).p;
        refresh();
      }
      boat = boat || j.boating;
      j.step(1 / 30, {
        ...idle,
        up: j.fight ? 0 : 1,
        glim: frame === 0 || j.fight?.phase === "open" || !!j.moored,
      });
      if (j.furthest > (p.adventure.riverBank ?? 0)) {
        p = discoverBank(p, j.furthest);
        refresh();
      }
      if (j.fight?.phase === "lost") throw new Error(j.fight.guard.name);
    }
    expect(j.bank, "stoppet ved " + j.depth).toBe(6);
    expect(boat).toBe(true);
    expect(magic).toBeGreaterThan(0);
    expect(freed).toBe(5);
    expect(j.rescued).toBe(true);
    expect(seals(p.adventure)).toBe(7);
    j.challenge();
    expect(j.dragon?.phase).toBe(1);
  });
  it("lukker brua ved hvert manglende spenn og husker alle tre", () => {
    const j = journey(
      player({ riverBank: 3, riverRunes: 3, cleared: { "w2:ferry": 1, "w2:inn": 1, "w2:owl": 1 } }),
    );
    for (const i of [2, 3, 4]) {
      for (let k = 0; k < 90 && !j.quest; k++) j.step(1 / 30, { ...idle, up: 1 });
      expect(j.quest?.index).toBe(i);
      expect(j.depth).toBeCloseTo(RUNES[i]!.d);
      solve(j.quest!.q);
      j.finishRune();
      expect(hasRune(adventureOf({ adventure: j.progress! }), i)).toBe(true);
    }
    expect(stationState(j.progress!, "w2:moon")).toBe("open");
  });
  it("lar vannkanonen treffe også i lufta og krever at Glimt siktes inn", () => {
    const j = journey();
    j.challenge();
    for (let k = 0; k < 650; k++) j.step(1 / 30, { ...idle, jump: true, glim: true });
    expect(j.dragon?.mode).toBe("lost");
    expect(j.dragon?.hits).toBe(0);
    j.resolvePhase();
    expect(j.dragon?.phase).toBe(1);
  });
  it("spiller begge fysiske faser med vanlige tastetrykk, lagrer og bryter lenkene én etter én", () => {
    const j = journey();
    j.challenge();
    for (let i = 0; i < 800 && !j.dragon!.frozen; i++) {
      const d = j.dragon!;
      j.step(1 / 30, { ...idle, right: d.mode === "intro" ? 0 : d.target, glim: d.exposed });
    }
    expect(j.dragon?.mode).toBe("won");
    j.resolvePhase();
    expect(j.progress?.vargothPhase).toBe(2);
    expect(j.depth).toBe(ARENA_D);
    for (let i = 0; i < 800 && !j.dragon!.frozen; i++) {
      const d = j.dragon!,
        ready = d.mode === "jump" && d.elapsed > 0.2;
      j.step(1 / 30, { ...idle, right: ready ? Math.sign(d.target - d.lane) : 0, jump: ready });
    }
    expect(j.dragon?.mode).toBe("won");
    j.resolvePhase();
    for (const index of [7, 8, 9]) {
      if (!j.quest) j.challenge();
      expect(j.quest?.index).toBe(index);
      expect(stationState(j.progress!, VARGOTH)).toBe("locked");
      solve(j.quest!.q);
      j.finishRune();
      expect(hasRune(j.progress!, index)).toBe(true);
    }
    const reloaded = adventureOf({ adventure: structuredClone(j.progress!) });
    expect(stationState(reloaded, VARGOTH)).toBe("open");
    expect(reloaded.world).toBe(2);
    expect(j.hero.x).toBeCloseTo(riverX(156));
  });
  it("samler 75 elveperler uten å endre sjakk-Elo", () => {
    let p = player();
    for (const g of riverGems) p = withFind(p, g.id);
    expect(journey(p).pearls).toBe(75);
    expect(eloOf(p.adventure)).toBe(1640);
  });
});
