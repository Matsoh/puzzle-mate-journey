import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  ADVENTURE_GOAL, ADVENTURE_START, OPEN_AHEAD, PUZZLE_PASS, PUZZLE_SET, REMATCHES_PAID_PER_DAY, REMATCH_COINS, SOFT_GAP, WORLDS,
  adventureOf, adventureOpponent, adventureView, bossAwake, ceilingOf, coinsToCeiling, coinsToNext, eloOf, pathCleared, emptyAdventure, gameResult, isAdventureOpponent,
  playElo, puzzleResult, puzzleSet, stationOf, stationState, withChessCoins, type AdventureState,
  OUTFITS, TREASURE, canWear, findsIn, withFind, withWear,
} from "./adventure";
import { MONSTERS } from "./monsters";
import { getPuzzle } from "./puzzles";

const DAY = "2026-12-18";
const W1 = WORLDS[0]!;
const me = (a: Partial<AdventureState> = {}, coins = 0) => ({ coins, adventure: { ...emptyAdventure(), ...a } });
/** Beats the stations in path order (each as its first win). */
const clear = (p: ReturnType<typeof me>, ids: string[]) => ids.reduce((x, id) => (stationOf(id)!.def.kind === "puzzle" ? puzzleResult(x, id, PUZZLE_SET).p : gameResult(x, id, "win", DAY).p), p);

describe("the six worlds", () => {
  it("lead from 1500 to 2000 without gaps, each harder than the last, with Kong Magnus at 2000", () => {
    expect(WORLDS).toHaveLength(6);
    expect(W1.from).toBe(ADVENTURE_START);
    WORLDS.forEach((w, i) => { expect(w.n).toBe(i + 1); expect(w.to).toBeGreaterThan(w.from); if (i) { expect(w.from).toBe(WORLDS[i - 1]!.to); expect(w.boss.elo).toBeGreaterThan(WORLDS[i - 1]!.boss.elo); } });
    expect(WORLDS[5]).toMatchObject({ to: ADVENTURE_GOAL, boss: { name: "Kong Magnus", elo: ADVENTURE_GOAL } });
  });

  it("starts easy: creatures get stronger along the path, and the boss is the strongest of the world", () => {
    for (const w of WORLDS) {
      const games = w.stations.filter((s) => s.kind === "monster");
      games.forEach((s, i) => { if (i) expect(s.elo, s.id).toBeGreaterThan(games[i - 1]!.elo); if (i) expect(s.coins).toBeGreaterThan(games[i - 1]!.coins); });
      if (games.length) { if (w.n === 1) expect(games[0]!.elo).toBeLessThan(w.from - 150); else expect(games[0]!.elo).toBeGreaterThanOrEqual(w.from); expect(w.boss.elo).toBeGreaterThan(games[games.length - 1]!.elo); }
    }
  });

  it("gives every creature a figure, a portrait, something to say and a tip from Mike", () => {
    const ids = new Set<string>();
    for (const w of WORLDS) for (const s of [...w.stations, ...(w.scene ? [w.boss] : [])]) {
      expect(ids.has(s.id), s.id).toBe(false); ids.add(s.id);
      expect(s.id.startsWith(`w${w.n}:`)).toBe(true);
      expect(s.figure && Object.hasOwn(MONSTERS, s.figure), s.id).toBe(true);
      expect(existsSync(`public/monsters/${s.figure}.png`), s.id).toBe(true);
      for (const t of [s.name, s.line, s.winLine, s.mike, s.style]) expect(t.length, s.id).toBeGreaterThan(3);
      expect(s.coins).toBeGreaterThan(0);
    }
  });

  it("pays the whole of a world's Elo for beating its creatures, so the road is play and never grinding", () => {
    const first = W1.stations.reduce((n, s) => n + s.coins, 0);
    expect(first).toBe(((W1.to - W1.from) / 5) * 100);
    expect(first).toBe(coinsToCeiling(W1));
  });
});

describe("Elo: 100 coins is +5, and the boss holds the number back", () => {
  it("starts at 1500 and moves in steps of five", () => {
    expect(eloOf(emptyAdventure())).toBe(1500);
    expect(eloOf(me({ coins: 99 }).adventure)).toBe(1500);
    expect(eloOf(me({ coins: 100 }).adventure)).toBe(1505);
    expect(eloOf(me({ coins: 1234 }).adventure)).toBe(1560);
    expect(coinsToNext(me({ coins: 1234 }).adventure)).toBe(66);
  });

  it("stops at the world's ceiling until the boss is beaten – then the count starts again in the next world", () => {
    const stuck = me({ coins: 5000 });
    expect(eloOf(stuck.adventure)).toBe(W1.to);
    expect(bossAwake(stuck.adventure)).toBe(true);
    expect(coinsToNext(stuck.adventure)).toBe(0);
    const { p, reward } = gameResult(stuck, W1.boss.id, "win", DAY);
    expect(reward).toMatchObject({ first: true, coins: W1.boss.coins, openedWorld: 2, eloBefore: 1580, eloAfter: 1580 + 5 * Math.floor(W1.boss.coins / 100) });
    expect(p.adventure).toMatchObject({ world: 2, coins: W1.boss.coins });
    expect(p.coins).toBe(W1.boss.coins);
  });

  it("only counts coins won at the board, and never goes down", () => {
    const p = withChessCoins(me({ coins: 90 }, 7), 15);
    expect(p).toMatchObject({ coins: 22, adventure: { coins: 105 } });
    expect(withChessCoins(p, 0)).toBe(p);
    expect(withChessCoins(p, -50)).toBe(p);
    // Spending in the shop leaves Elo alone.
    const spent = { ...p, coins: 0 };
    expect(eloOf(adventureOf(spent))).toBe(1505);
    // A loss changes nothing at all.
    expect(gameResult(p, "w1:nubb", "loss", DAY).p).toBe(p);
    expect(gameResult(p, "w1:nubb", "draw", DAY).reward.coins).toBe(0);
  });

  it("keeps 2000 for the one who has beaten Kong Magnus", () => {
    const last = WORLDS[5]!;
    const a = me({ world: 6, coins: 99_999 }).adventure;
    expect(eloOf(a)).toBe(1995);
    expect(ceilingOf(last)).toBe(1995);
    expect(eloOf({ ...a, world: 7 })).toBe(2000);
  });

  it("reads broken or foreign data as a fresh adventure", () => {
    for (const bad of [undefined, null, 7, "x", { v: 2 }, { v: 1, world: "3" }]) expect(adventureOf({ adventure: bad as never })).toMatchObject({ world: 1, coins: 0 });
    expect(adventureOf({ adventure: { v: 1, world: 99, coins: -5, cleared: { "w1:nubb": 2, nope: 1, "w1:slimo": -1 } } as never })).toEqual({ v: 1, world: 2, coins: 0, cleared: { "w1:nubb": 2 } });
  });
});

describe("stations", () => {
  it("opens a few at a time in path order", () => {
    const a = emptyAdventure();
    expect(W1.stations.map((s) => stationState(a, s.id)).filter((s) => s === "open")).toHaveLength(OPEN_AHEAD);
    expect(stationState(a, W1.stations[OPEN_AHEAD]!.id)).toBe("locked");
    const one = gameResult(me(), W1.stations[1]!.id, "win", DAY).p.adventure!;
    expect(stationState(one, W1.stations[1]!.id)).toBe("done");
    expect(stationState(one, W1.stations[OPEN_AHEAD]!.id)).toBe("open");
    expect(stationState(one, W1.stations[OPEN_AHEAD + 1]!.id)).toBe("locked");
  });

  it("pays the purse once, then a small rematch prize a few times a day", () => {
    const nubb = W1.stations[0]!;
    let r = gameResult(me(), nubb.id, "win", DAY);
    expect(r.reward).toMatchObject({ coins: nubb.coins, first: true });
    const paid: number[] = [];
    for (let i = 0; i < REMATCHES_PAID_PER_DAY + 2; i++) { r = gameResult(r.p, nubb.id, "win", DAY); paid.push(r.reward.coins); }
    expect(paid).toEqual([...Array<number>(REMATCHES_PAID_PER_DAY).fill(REMATCH_COINS), 0, 0]);
    expect(gameResult(r.p, nubb.id, "win", "2026-12-19").reward.coins).toBe(REMATCH_COINS);
  });

  it("pays nothing for a creature that is not open yet, or for something that is not a station", () => {
    const p = me();
    expect(gameResult(p, W1.stations[8]!.id, "win", DAY).p).toBe(p);
    expect(gameResult(p, W1.boss.id, "win", DAY).p).toBe(p);
    expect(gameResult(p, "w9:nothing", "win", DAY).p).toBe(p);
    expect(gameResult(p, "w1:gaffel", "win", DAY).p).toBe(p);
  });

  it("can always be finished from the inside: the purses along the path reach the ceiling, in every world that is built", () => {
    for (const w of WORLDS) if (w.stations.length) expect(w.stations.reduce((n, s) => n + s.coins, 0), w.name).toBeGreaterThanOrEqual(coinsToCeiling(w));
    // Gaffelskogen: exactly enough – the last star is the one that wakes Soppkongen.
    expect(W1.stations.reduce((n, s) => n + s.coins, 0)).toBe(1600);
    const ids = W1.stations.map((s) => s.id);
    const nearly = clear(me(), ids.slice(0, -1));
    expect(eloOf(nearly.adventure)).toBeLessThan(W1.to); expect(stationState(nearly.adventure, W1.boss.id)).toBe("locked");
    const all = clear(nearly, ids.slice(-1));
    expect(eloOf(all.adventure)).toBe(W1.to); expect(stationState(all.adventure, W1.boss.id)).toBe("open");
  });

  it("wakes the boss for someone who cleared the path while the purses were too small (1300 coins = 1565)", () => {
    const cleared = Object.fromEntries(W1.stations.map((s) => [s.id, 1]));
    const stuck = me({ coins: 1300, cleared });
    expect(pathCleared(stuck.adventure)).toBe(true);
    expect(eloOf(stuck.adventure)).toBe(1580); expect(bossAwake(stuck.adventure)).toBe(true); expect(coinsToNext(stuck.adventure)).toBe(0);
    expect(stationState(stuck.adventure, W1.boss.id)).toBe("open");
    expect(adventureView(stuck, 1500)).toMatchObject({ elo: 1580, bossAwake: true, next: expect.stringContaining("Soppkongen har våknet") });
    // One station short: the number is what the coins say, and it never jumps in a world without a path.
    const { [W1.stations[3]!.id]: _, ...short } = cleared;
    expect(eloOf(me({ coins: 1300, cleared: short }).adventure)).toBe(1565);
    expect(eloOf(me({ world: 2, coins: 0 }).adventure)).toBe(1580); expect(pathCleared(me({ world: 2 }).adventure)).toBe(false);
    const won = gameResult(stuck, W1.boss.id, "win", DAY);
    expect(won.reward).toMatchObject({ first: true, openedWorld: 2, eloBefore: 1580 }); expect(won.p.adventure).toMatchObject({ world: 2, coins: W1.boss.coins });
  });

  it("wakes the boss when the world is cleared, and keeps the forest open for rematches afterwards", () => {
    const p = clear(me(), W1.stations.map((s) => s.id));
    expect(Object.keys(p.adventure.cleared)).toHaveLength(W1.stations.length);
    expect(stationState(p.adventure, W1.boss.id)).toBe("open");
    const won = gameResult(p, W1.boss.id, "win", DAY).p;
    expect(stationState(won.adventure!, W1.boss.id)).toBe("done");
    // Back in the forest later: everything there is still open for rematches.
    expect(W1.stations.every((s) => stationState(won.adventure!, s.id) === "done")).toBe(true);
  });

  it("lets ordinary creatures follow his strength down, but never the boss", () => {
    const gorm = stationOf("w1:gorm")!.def;
    expect(playElo(gorm, 1600)).toBe(gorm.elo);
    expect(playElo(gorm, 1300)).toBe(1300 + SOFT_GAP);
    expect(playElo(gorm, 200)).toBe(800);
    expect(playElo(W1.boss, 1000)).toBe(W1.boss.elo);
  });

  it("turns a creature into an opponent for the game page", () => {
    expect(isAdventureOpponent("adv:w1:nubb")).toBe(true);
    for (const no of [undefined, "", "adv:", "adv:w1:gaffel", "adv:w9:x", "rival:skjegg", "w1:nubb"]) expect(isAdventureOpponent(no)).toBe(false);
    expect(adventureOpponent("adv:w1:nubb", 1520)).toMatchObject({ id: "adv:w1:nubb", name: "Nubb", elo: 1250, portrait: expect.stringContaining("/monsters/mushnub.png") });
    expect(adventureOpponent("adv:w1:boss", 900)?.elo).toBe(W1.boss.elo);
    expect(adventureOpponent("adv:w6:boss", 1900)).toBeUndefined();
  });
});

describe("puzzle stations", () => {
  const stations = W1.stations.filter((s) => s.kind === "puzzle");

  it("have five real puzzles each, on their theme where the bank has them, and none twice", () => {
    const all = stations.flatMap((s) => puzzleSet(s.id));
    expect(all).toHaveLength(stations.length * PUZZLE_SET);
    expect(new Set(all).size).toBe(all.length);
    for (const s of stations) {
      const set = puzzleSet(s.id).map((id) => getPuzzle(id)!);
      expect(set.every(Boolean)).toBe(true);
      expect(set.filter((q) => q.themes.some((t) => s.themes!.includes(t))).length, s.id).toBeGreaterThanOrEqual(3);
      expect(Math.max(...set.map((q) => q.rating)), s.id).toBeLessThanOrEqual(s.elo + 150);
    }
    expect(puzzleSet("w1:nubb")).toEqual([]);
  });

  it("need four of five at the first try, and pay once", () => {
    const id = stations[0]!.id;
    const miss = puzzleResult(me(), id, PUZZLE_PASS - 1);
    expect(miss.reward).toMatchObject({ passed: false, coins: 0 });
    expect(stationState(adventureOf(miss.p), id)).toBe("open");
    const hit = puzzleResult(me(), id, PUZZLE_PASS);
    expect(hit.reward).toMatchObject({ passed: true, first: true, coins: stations[0]!.coins });
    expect(puzzleResult(hit.p, id, PUZZLE_SET).reward).toMatchObject({ passed: true, coins: 0 });
  });
});

describe("what the world shows", () => {
  it("draws the forest's creatures with names, state and a line about each", () => {
    const v = adventureView(me(), 1520);
    expect(v).toMatchObject({ world: 1, name: "Gaffelskogen", elo: 1500, goal: 2000, toNext: 100, bossAwake: false, stars: 0, starsTotal: 13, next: "Neste: Nubb" });
    const forest = v.scenes["forest"]!;
    expect(forest).toHaveLength(13);
    expect(forest[0]).toMatchObject({ id: "adv:w1:nubb", kind: "monster", figure: "mushnub", state: "open", boss: false });
    expect(forest[12]).toMatchObject({ id: "adv:w1:boss", boss: true, state: "locked" });
    expect(forest[0]!.sub).toContain("1250");
    expect(v.mike).toBe(W1.stations[0]!.mike);
  });

  it("keeps the bosses ahead secret, except the one at the end of the road", () => {
    const v = adventureView(me(), 1520);
    expect(v.worlds.map((w) => w.state)).toEqual(["current", "locked", "locked", "locked", "locked", "locked"]);
    expect(v.worlds.map((w) => w.boss)).toEqual(["Soppkongen", "???", "???", "???", "???", "Kong Magnus"]);
    expect(v.worlds.filter((w) => w.ready).map((w) => w.n)).toEqual([1, 2]);
  });

  it("says what to do when the boss is awake, and where to find the river portal", () => {
    expect(adventureView(me({ coins: 1600 }), 1520)).toMatchObject({ bossAwake: true, elo: 1580, next: expect.stringContaining("Soppkongen har våknet") });
    const after = adventureView(me({ world: 2, coins: 300 }), 1520);
    expect(after).toMatchObject({
      world: 2,
      name: "Bindingselva",
      elo: 1595,
      next: expect.stringContaining("portalen bak Soppkongens trone"),
    });
    expect(after.scenes["forest"]!.every((s) => s.state !== "locked")).toBe(true);
    expect(adventureView(me({ world: 7, cleared: {"w2:boss":1} }), 2000)).toMatchObject({ elo: 2000, bossAwake: false });
  });
});

describe("treasures in the forest: outfits, never coins or Elo", () => {
  const found = (n: number) => { let p = me({ coins: 40, cleared: { "w1:nubb": 1 } }, 90); for (let i = 0; i < n; i++) p = withFind(p, `w1:bell:${i}`); return p; };
  it("counts each bell and golden knight once, and ignores anything that is not in the level", () => {
    let p = found(3); p = withFind(p, "w1:bell:1"); p = withFind(p, "w1:gold:giant"); p = withFind(p, "w1:gold:giant");
    for (const bad of ["w1:bell:40", "w1:bell:-1", "w1:bell:1.5", "w1:gold:moon", "w9:bell:1", "__proto__", "w1:nubb", ""]) expect(withFind(p, bad), bad).toBe(p);
    const f = findsIn(p.adventure, 1);
    expect([...f.bells].sort()).toEqual([0, 1, 2]); expect([...f.gold]).toEqual(["giant"]);
  });
  it("never moves the coins or the Elo", () => {
    const p = found(TREASURE[1]!.bells);
    expect(p.coins).toBe(90); expect(p.adventure.coins).toBe(40); expect(eloOf(p.adventure)).toBe(1500); expect(p.adventure.cleared).toEqual({ "w1:nubb": 1 });
  });
  it("lets him wear an outfit only when he has found enough, and take it off again", () => {
    const hat = OUTFITS.find((o) => o.id === "hat")!, few = found(hat.bells - 1), enough = found(hat.bells);
    expect(canWear(few.adventure, "hat")).toBe(false); expect(withWear(few, "hat").adventure.wear ?? null).toBeNull();
    const on = withWear(enough, "hat"); expect(on.adventure.wear).toBe("hat"); expect(withWear(on, "leaf").adventure.wear).toBe("hat"); expect(withWear(on, null).adventure.wear ?? null).toBeNull();
  });
  it("throws away a broken or invented save", () => {
    const a = adventureOf({ adventure: { ...emptyAdventure(), finds: { "w1:bell:2": 1, "w1:bell:99": 1, "w1:gold:x": 1 }, wear: "crown" } as unknown as AdventureState });
    expect(Object.keys(a.finds ?? {})).toEqual(["w1:bell:2"]); expect(a.wear ?? null).toBeNull();
  });
});
