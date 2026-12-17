// Monstrene i 3D-verdenen: hvem som finnes, hvor store de er, og hvilken utfordrer som får hvilken figur.
// Ren fil. Selve figurene ligger som små filer i public/monsters/ (laget av scripts/monsters.ts fra
// CC0-pakka «Ultimate Monsters» av Quaternius) og hentes av monster-store.ts når de trengs.
//
// Monstrene er Goblin-verdenens egne skapninger. De er aldri ekte spillere og vises aldri som det.

export type MonsterName = "ninja" | "yeti" | "wizard" | "ghost" | "mushnub" | "blob" | "bunny" | "spiky" | "frog" | "mushbig" | "birb" | "orc" | "mushking";
export type MonsterDef = {
  /** Høyde i verdenen (Mike er omtrent 1,4). */
  tall: number;
  /** Hvor høyt over bakken figuren svever. 0 = står på bakken. */
  hover: number;
  /** Hvor navnet henger, som andel av høyden: 1 = øverst, lavere når noe stikker opp over hodet (sverd, horn). */
  mark: number;
};

export const MONSTERS: Record<MonsterName, MonsterDef> = {
  ninja: { tall: 1.6, hover: 0, mark: 0.8 },
  yeti: { tall: 2.05, hover: 0, mark: 0.95 },
  wizard: { tall: 1.1, hover: 0, mark: 1 },
  ghost: { tall: 1.5, hover: 0.38, mark: 0.9 },
  // Eventyret · Gaffelskogen
  mushnub: { tall: 1, hover: 0, mark: 1 },
  blob: { tall: 0.8, hover: 0, mark: 1 },
  bunny: { tall: 1.75, hover: 0, mark: 0.9 },
  spiky: { tall: 1.15, hover: 0, mark: 0.85 },
  frog: { tall: 1.45, hover: 0, mark: 1 },
  mushbig: { tall: 1.35, hover: 0, mark: 1 },
  birb: { tall: 1.6, hover: 0, mark: 0.95 },
  orc: { tall: 1.75, hover: 0, mark: 0.95 },
  mushking: { tall: 2.35, hover: 0, mark: 1 },
};

/** Økes når en figurfil bakes på nytt, så nettleseren og appens hurtiglager henter den nye. */
export const MONSTER_REV = 1;

export const MONSTER_NAMES = Object.keys(MONSTERS) as MonsterName[];
export const isMonster = (s: unknown): s is MonsterName => typeof s === "string" && Object.hasOwn(MONSTERS, s);
export const monsterUrl = (name: MonsterName) => `/monsters/${name}.gmon?v=${MONSTER_REV}`;
/** Portrett til partisiden og arkene (256×256 PNG, gjennomsiktig bakgrunn – laget fra samme figur). */
export const monsterPortrait = (name: MonsterName) => `/monsters/${name}.png?v=${MONSTER_REV}`;

/**
 * Hvilken skapning som møter opp for en utfordrer på torget:
 * den mystiske spilleren er en ninja, Skyggen er et spøkelse, portvokteren en trollmann,
 * og mesteren sender kjempen sin.
 */
export function figureFor(kind: "gym" | "rival" | "shadow" | "gate"): MonsterName {
  switch (kind) {
    case "rival": return "ninja";
    case "shadow": return "ghost";
    case "gate": return "wizard";
    case "gym": return "yeti";
  }
}
