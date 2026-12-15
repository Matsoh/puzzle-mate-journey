// Mynter tjenes på tre måter: løse oppgaver, slå motstandere og vinne
// turneringer (premiene ligger i tour.ts). Hver kilde har et dagstak, så det
// lønner seg å spille ordentlig og ikke å gjenta det samme. Ren logikk; testet.
import type { Progress } from "./progress";
import { dayStat } from "./quests";

/** Per solved puzzle in today's set (the set itself is the daily cap). */
export const PUZZLE_COINS = 3;
/** A win over a worthy opponent. */
export const WIN_COINS = 8;
/** The first win over a gym leader (ladder boss). */
export const BOSS_COINS = 25;
/** Only the first wins of the day pay. */
export const PAID_WINS_PER_DAY = 5;
/** Opponents more than this far below your own rating pay nothing. */
export const WORTHY_GAP = 200;

export type GameForCoins = { outcome: "win" | "draw" | "loss"; oppElo: number; firstBeat: boolean };

/**
 * Coins for a finished game. Call with the progress from BEFORE the game is
 * added to the day's tally, so the daily cap counts earlier wins only.
 */
export function winCoins(p: Progress, day: string, g: GameForCoins): number {
  if (g.outcome !== "win") return 0;
  if (g.firstBeat) return BOSS_COINS;
  if (g.oppElo < p.rating - WORTHY_GAP) return 0;
  return dayStat(p, day).wins < PAID_WINS_PER_DAY ? WIN_COINS : 0;
}

/**
 * Coins for a puzzle result: only a solved puzzle from today's set, and only
 * the first time it is answered.
 */
export function puzzleCoins(p: Progress, puzzleId: string, solved: boolean): number {
  if (!solved || !p.daily) return 0;
  if (!p.daily.ids.includes(puzzleId) || p.daily.results[puzzleId]) return 0;
  return PUZZLE_COINS;
}

/** The most coins a day of puzzles and wins can give (tournaments and one-time bonuses come on top). */
export const dailyCoinCeiling = (dailyPuzzles: number): number => dailyPuzzles * PUZZLE_COINS + PAID_WINS_PER_DAY * WIN_COINS;
