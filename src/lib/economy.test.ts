import { describe, expect, it } from "vitest";
import { BOSS_COINS, PAID_WINS_PER_DAY, PUZZLE_COINS, WIN_COINS, WORTHY_GAP, dailyCoinCeiling, puzzleCoins, winCoins } from "./economy";
import { DEFAULT_PROGRESS, type Progress } from "./progress";
import { withDayGame } from "./quests";

const DAY = "2026-12-15";
const base: Progress = { ...DEFAULT_PROGRESS, rating: 1550 };

describe("coins for games", () => {
  it("pays only for wins", () => {
    expect(winCoins(base, DAY, { outcome: "loss", oppElo: 1600, firstBeat: false })).toBe(0);
    expect(winCoins(base, DAY, { outcome: "draw", oppElo: 1600, firstBeat: false })).toBe(0);
    expect(winCoins(base, DAY, { outcome: "win", oppElo: 1600, firstBeat: false })).toBe(WIN_COINS);
  });

  it("pays the gym-leader bonus once, whatever the day's tally", () => {
    let p = base;
    for (let i = 0; i < PAID_WINS_PER_DAY + 2; i++) p = withDayGame(p, DAY, true);
    expect(winCoins(p, DAY, { outcome: "win", oppElo: 1500, firstBeat: true })).toBe(BOSS_COINS);
  });

  it("stops paying after the day's paid wins, and starts again the next day", () => {
    let p = base;
    let paid = 0;
    for (let i = 0; i < PAID_WINS_PER_DAY + 3; i++) {
      paid += winCoins(p, DAY, { outcome: "win", oppElo: 1550, firstBeat: false });
      p = withDayGame(p, DAY, true);
    }
    expect(paid).toBe(PAID_WINS_PER_DAY * WIN_COINS);
    expect(winCoins(p, "2026-12-16", { outcome: "win", oppElo: 1550, firstBeat: false })).toBe(WIN_COINS);
  });

  it("does not pay for beating someone far below your own rating", () => {
    expect(winCoins(base, DAY, { outcome: "win", oppElo: 1550 - WORTHY_GAP - 1, firstBeat: false })).toBe(0);
    expect(winCoins(base, DAY, { outcome: "win", oppElo: 1550 - WORTHY_GAP, firstBeat: false })).toBe(WIN_COINS);
  });
});

describe("coins for puzzles", () => {
  const p: Progress = { ...base, daily: { day: DAY, ids: ["a", "b"], results: { b: "failed" } } };

  it("pays a solved puzzle from today's set once", () => {
    expect(puzzleCoins(p, "a", true)).toBe(PUZZLE_COINS);
    expect(puzzleCoins({ ...p, daily: { ...p.daily!, results: { a: "solved" } } }, "a", true)).toBe(0);
  });

  it("pays nothing for a miss, an answered puzzle or one outside today's set", () => {
    expect(puzzleCoins(p, "a", false)).toBe(0);
    expect(puzzleCoins(p, "b", true)).toBe(0);
    expect(puzzleCoins(p, "zzz", true)).toBe(0);
    expect(puzzleCoins({ ...p, daily: null }, "a", true)).toBe(0);
  });

  it("keeps a normal day's income well below a shop item", () => {
    expect(dailyCoinCeiling(5)).toBe(5 * PUZZLE_COINS + PAID_WINS_PER_DAY * WIN_COINS);
    expect(dailyCoinCeiling(5)).toBeLessThanOrEqual(60);
  });
});
