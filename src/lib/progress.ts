import { createSyncedStore } from "./cloud-sync";
import { dedupeCredits } from "./sync-merge";
import { dayKey, nextStreak } from "./rules";
import type { ImportedGame } from "./games-import";
import type { Notebook } from "./notebook";
import type { Cinema } from "./cinema";

export type RatingPoint = { t: number; game: number; puzzle: number };
export type DailyState = { day: string; ids: string[]; results: Record<string, "solved" | "failed"> };

export type Progress = {
  version: 1;
  xp: number;
  rating: number;
  puzzleRating: number;
  streak: number;
  bestStreak: number;
  lastDay: string | null;
  history: RatingPoint[];
  beaten: string[];
  maxBeatenElo: number;
  badges: string[];
  games: number;
  wins: number;
  draws: number;
  puzzlesSolved: number;
  puzzlesTried: number;
  seenPuzzles: string[];
  daily: DailyState | null;
  muted: boolean;
  /** One-time XP credits by event id, so the same event never pays twice (also across devices). */
  credits: Record<string, number>;
  /** Games played/won per day (last two weeks) — drives "Dagens oppdrag". */
  dayStats: Record<string, { games: number; wins: number }>;
  /** Monsterboken: solved puzzles per tactical motif (Lichess theme id). */
  motifs: Record<string, number>;
  /** Gold coins — earned from the daily chest, spent in the avatar workshop. */
  coins: number;
  /** True when the player has chosen not to be seen by friends in the world. */
  worldHidden?: boolean;
  /** Eventyret: verden, sjakkmynter i verdenen (gir Elo) og hva som er slått. Se adventure.ts. */
  adventure?: import("./adventure").AdventureState;
  /** Garderoben: kjøpte farger og gjenstander til helten, og hva han har på seg. Se wardrobe.ts. */
  closet?: import("./wardrobe").Closet;
  /** Alf, eksperimentet som lever i Gaffelskogen (src/adventure/alf.ts), og maten hans: mynter vunnet ved brettet i alt. */
  alf?: import("@/adventure/alf").AlfState;
  alfFood?: number;
  /** Village saves are scoped to the signed-in player. */
  village?: Record<string, string>;
  villageHero?: import("./village").VillageHero;
  /** Day → coins won from that day's chest (also marks it as opened). */
  chests: Record<string, number>;
  /** Avatar workshop: chosen parts and owned paid parts. */
  avatar: Record<string, string>;
  avatarOwned: string[];
  avatarName: string;
  /** Flair id (src/lib/flair.ts) shown next to the name. */
  flair: string;
  /** Online accounts for importing real games. */
  accounts: { chesscom?: string; lichess?: string };
  /** Imported real games (newest first, capped) and which ones were reviewed. */
  importedGames: ImportedGame[];
  reviewedGames: string[];
  /** Mikes notatbok. */
  notebook: Notebook;
  /** Mike Skolen: current class (1–7, 8 = graduated), when it started, classes passed, exam in progress, report-card scores. */
  schoolClass: number;
  schoolClassSince: string;
  schoolPassed: number[];
  schoolExam: { day: string; cls: number; puzzlesOk: number; puzzlesDone: number; stage: "puzzles" | "game" | "passed" | "failed" } | null;
  schoolScores: Record<string, number[]>;
  /** Turnering mot bots: played, won and podium finishes. */
  tourPlayed: number;
  tourWins: number;
  tourPodiums: number;
  /** Kinosalen: clips watched/proven and coins paid per day. */
  cinema: Cinema;
};

export const DEFAULT_PROGRESS: Progress = {
  version: 1,
  xp: 0,
  rating: 1550,
  puzzleRating: 1550,
  streak: 0,
  bestStreak: 0,
  lastDay: null,
  history: [],
  beaten: [],
  maxBeatenElo: 0,
  badges: [],
  games: 0,
  wins: 0,
  draws: 0,
  puzzlesSolved: 0,
  puzzlesTried: 0,
  seenPuzzles: [],
  daily: null,
  muted: false,
  credits: {},
  dayStats: {},
  motifs: {},
  coins: 0,
  chests: {},
  avatar: {},
  avatarOwned: [],
  avatarName: "",
  flair: "none",
  accounts: {},
  importedGames: [],
  reviewedGames: [],
  notebook: { entries: [], patterns: {} },
  schoolClass: 1,
  schoolClassSince: "2000-01-01",
  schoolPassed: [],
  schoolExam: null,
  schoolScores: {},
  tourPlayed: 0,
  tourWins: 0,
  tourPodiums: 0,
  cinema: { seen: {}, dayCoins: {} },
};

// Old anonymous key — read only for the one-time import offer, never deleted.
const LEGACY_KEY = "sjakkstorm.progress.v1";

const store = createSyncedStore<Progress>({
  key: "progress",
  empty: () => DEFAULT_PROGRESS,
  migrate: (raw) => ({ ...DEFAULT_PROGRESS, ...(raw && typeof raw === "object" ? (raw as Partial<Progress>) : {}) }),
  legacyKeys: [LEGACY_KEY],
  reconcile: dedupeCredits,
  hasData: (p) => p.xp > 0 || p.games > 0 || p.puzzlesTried > 0 || p.history.length > 0,
});

export const getProgress = store.get;
export const updateProgress = store.set;
export const useProgress = store.use;

export const today = () => dayKey(new Date());

/** Mark today as an active training day (updates streak). */
export function markActive(p: Progress): Progress {
  const t = today();
  const streak = nextStreak(p.lastDay, t, p.streak);
  return { ...p, lastDay: t, streak, bestStreak: Math.max(p.bestStreak, streak) };
}

export function withHistoryPoint(p: Progress): Progress {
  const history = [...p.history, { t: Date.now(), game: p.rating, puzzle: p.puzzleRating }].slice(-300);
  return { ...p, history };
}

/** Pure: add XP for an event id only once. */
export function withCredit(p: Progress, id: string, xp: number): Progress {
  if (p.credits[id] !== undefined) return p;
  return { ...p, xp: p.xp + xp, credits: { ...p.credits, [id]: xp } };
}
