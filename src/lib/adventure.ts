import { VARGOTH, VARGOTH_ELO, VARGOTH_XP, COUNCILS, dragon, riverSets, councilBank, readyBank, chainsOff, canFaceDragon, seals, RUNES, liberated } from "./river-quests";
import { BANKS, savedGuards } from "./river-path";
// Eventyret – «Veien til 2000»: seks verdener, monstre å slå i sjakk, gåter å løse, en minisjef i
// enden av hver verden og Kong Magnus (2000) i den siste. Ren logikk; testet i adventure.test.ts.
//
// Reglene, kort:
//  · Elo går bare oppover. Hver 100. mynt han vinner i sjakk (partier og oppgaver) er +5 Elo.
//  · Tallet stopper ved verdens tak til minisjefen er slått. Sjefene spiller på fast styrke, så
//    2000 betyr at han faktisk har slått en motstander på 2000.
//  · Verdenen holder alltid selv til taket: førstepremiene på stien er nok mynter til å nå det, og har
//    han slått alle på stien, står tallet på taket og sjefen våkner – han kan aldri bli stående fast.
//  · Gaffelskogen tilpasser vanlige monstre til Progress.rating. I Bindingselva har alle fast styrke.
//    Vargoth krever sju segl, minst 1640 eventyr-Elo og de tre første fasene før sluttpartiet.
//  · Hvert monster og hver gåte gir en stor myntpremie første gang. Omkamper gir litt, med dagstak.
//
// Bondelandsbyen er navet. Verdenene følger regionene og pensumet i skolen (verden 1 = 2. klasse osv.).
import type { TimeControl } from "@/components/GameSetup";
import { monsterPortrait, type MonsterName } from "./monsters";
import type { Opponent } from "./opponents";
import { PUZZLES, type Puzzle } from "./puzzles";

export const ADVENTURE_START = 1500;
export const ADVENTURE_GOAL = 2000;
export const COINS_PER_STEP = 100;
export const ELO_PER_STEP = 5;
/** A win over a monster he has beaten before. */
export const REMATCH_COINS = 20;
export const REMATCHES_PAID_PER_DAY = 4;
export const PUZZLE_SET = 5;
export const PUZZLE_PASS = 4;
/** How many unbeaten stations are open at a time: a little choice, but still easy first. */
export const OPEN_AHEAD = 3;
/** An ordinary monster never plays more than this above his own strength. */
export const SOFT_GAP = 80;
const MIN_PLAY_ELO = 800;

export type StationKind = "monster" | "puzzle" | "boss";
export type StationDef = {
  /** `w<world>:<slug>` – stable, it is stored in the player's progress. */
  id: string;
  kind: StationKind;
  figure: MonsterName;
  name: string;
  /** What kind of creature it is. */
  title: string;
  /** Playing strength (games) or the hardest puzzle rating (puzzle stations). */
  elo: number;
  /** Coins the first time it is beaten or solved. */
  coins: number;
  /** How it plays, or what the puzzles are about. */
  style: string;
  /** What it says when he walks up. */
  line: string;
  /** What it says when it has lost. */
  winLine: string;
  /** Mike's advice (Mike speaks English). */
  mike: string;
  tc: TimeControl;
  themes?: string[];
};
export type BossDef = Omit<StationDef, "figure" | "kind"> & { kind: "boss"; figure: MonsterName | null };
export type WorldDef = {
  n: number;
  name: string;
  from: number;
  to: number;
  motto: string;
  /** What he learns here. */
  lesson: string;
  /** Which 3D scene shows this world; null until it is built. */
  scene: "forest" | "river" | null;
  stations: StationDef[];
  boss: BossDef;
};

const M = (id: string, figure: MonsterName, name: string, title: string, elo: number, coins: number, style: string, line: string, winLine: string, mike: string): StationDef =>
  ({ id, kind: "monster", figure, name, title, elo, coins, style, line, winLine, mike, tc: "10+5" });
const P = (id: string, name: string, elo: number, coins: number, themes: string[], style: string, line: string, mike: string): StationDef =>
  ({ id, kind: "puzzle", figure: "wizard", name, title: "Gåtemester", elo, coins, style, line, winLine: "Du så det! Gåten er løst.", mike, tc: "none", themes });
const B = (id: string, figure: MonsterName | null, name: string, title: string, elo: number, coins: number, style: string, line: string, winLine: string, mike: string): BossDef =>
  ({ id, kind: "boss", figure, name, title, elo, coins, style, line, winLine, mike, tc: "15+10" });

export const WORLDS: WorldDef[] = [
  {
    n: 1, name: "Gaffelskogen", from: 1500, to: 1580, motto: "Sjekk alle slag.", lesson: "Gafler, bindinger og brikker som står i slag", scene: "forest",
    stations: [
      M("w1:nubb", "mushnub", "Nubb", "Soppunge", 1250, 100, "Glemmer brikkene sine", "Åh, hei! Jeg flyttet nettopp noe. Husker ikke hva. Skal vi spille?", "Oi. Den brikken sto visst helt alene.", "Nubb leaves pieces hanging. Before every move: what can I take for free?"),
      M("w1:slimo", "blob", "Slimo", "Skogklump", 1300, 110, "Tar alt den ser", "Bønder! Jeg spiser bønder. Alle sammen. Har du noen?", "Blubb. Jeg ble visst for grådig.", "Slimo grabs every pawn. Let it – and check what its capture leaves undefended."),
      P("w1:gaffel", "Vims og gaffelgåten", 1600, 100, ["fork"], "Fem oppgaver om gafler", "Én brikke, to mål. Finner du trekket som truer begge på en gang?", "A fork attacks two things at once. Look for checks and loose pieces first."),
      M("w1:hoppsan", "bunny", "Hoppsan", "Springerhare", 1340, 120, "Hopper inn med springerne", "Hopp, hopp – gaffel! Springerne mine lander alltid midt i mellom.", "Jeg hoppet rett i fella di.", "Watch the knight jumps. Before you move, ask: can a knight fork me next turn?"),
      M("w1:pigg", "spiky", "Pigg", "Tornebusk", 1380, 140, "Angriper før den er ferdig utviklet", "Jeg angriper med en gang. Utvikling er for pyser!", "Au. Kanskje jeg skulle fått ut brikkene først.", "Pigg attacks too early. Develop, castle, then punish – count attackers and defenders."),
      P("w1:binding", "Vims og bindingsgåten", 1650, 100, ["pin"], "Fem oppgaver om bindinger", "En brikke som ikke kan flytte seg, er en brikke som ikke kan forsvare. Ser du bindingen?", "A pinned piece is a bad defender. Pile up on it – or win what it was guarding."),
      M("w1:kvekk", "frog", "Kvekk", "Gullfrosk", 1420, 150, "Bytter gjerne av alt", "Kvekk! Jeg bytter brikker til det er tomt. Så vinner den med flest bønder.", "Kvekk… du hadde flest igjen.", "Kvekk trades everything. Only trade when you are ahead – then every exchange helps you."),
      M("w1:storsopp", "mushbig", "Storsopp", "Gammelsopp", 1450, 160, "Forsvarer seg tålmodig og venter på en feil", "Jeg har stått her i hundre år. Jeg venter gjerne på at du gjør en feil.", "Hundre år, og så kom du.", "Storsopp waits for mistakes. Do a blunder check on every move: checks, captures, threats."),
      P("w1:matt", "Vims og mattgåten", 1700, 110, ["mateIn2"], "Fem oppgaver med matt i to", "To trekk. Ikke ett, ikke tre. Kongen skal ikke slippe unna.", "Mate in two: find the forcing move first. Checks before everything else."),
      M("w1:pipp", "birb", "Pipp", "Blåfugl", 1480, 180, "Ser etter dobbeltangrep hele tiden", "Pip! Jeg ser to trekk frem. Minst. Tror jeg.", "Pip. Du så tre.", "Pipp plays for double attacks. Keep your pieces protected and it runs out of targets."),
      M("w1:gorm", "orc", "Grønn-Gorm", "Skoggoblin", 1510, 200, "Slår hardt og ofrer gjerne", "GORM OFRER! Gorm tenker etterpå!", "Gorm burde tenkt først.", "Gorm sacrifices for attack. Stay calm: take the piece, defend, and you are simply winning."),
      P("w1:skog", "Vims og skogens store gåte", 1800, 130, ["fork", "pin", "mateIn2", "skewer", "discoveredAttack"], "Fem blandede oppgaver – alt skogen har lært deg", "Nå vet du ikke hva du leter etter. Akkurat som i et ekte parti.", "Mixed bag, like a real game. Checks, captures, threats – in that order."),
    ],
    boss: B(
      "w1:boss",
      "mushking",
      "Soppkongen",
      "Minisjef i Gaffelskogen",
      1540,
      300,
      "Spiller solid og straffer hver brikke som henger",
      "Så det er du som har slått hele skogen min. Da får du prøve deg mot kongen.",
      "Skogen er din. Følg det blå lyset bak tronen.",
      "The Mushroom King punishes loose pieces. Play slow and safe: every piece protected, every move checked.",
    ),
  },
  { n: 2, name: "Bindingselva", from: 1580, to: 1660, motto: "Hvert trekk har en grunn.", lesson: "Bindinger, fribønder og forsvar", scene: "river", stations: COUNCILS.flat(), boss: dragon },
  { n: 3, name: "Kongeveien", from: 1660, to: 1750, motto: "Aktiv konge i sluttspillet.", lesson: "Bondesluttspill og stille trekk", scene: null, stations: [], boss: B("w3:boss", null, "Veikongen", "Minisjef på Kongeveien", 1710, 340, "Vinner sluttspill", "…", "…", "…") },
  { n: 4, name: "Tårnklippene", from: 1750, to: 1840, motto: "Tårnet bak fribonden.", lesson: "Tårnsluttspill", scene: null, stations: [], boss: B("w4:boss", null, "Klippekjempen", "Minisjef på Tårnklippene", 1800, 360, "Mester i tårnsluttspill", "…", "…", "…") },
  { n: 5, name: "Tåkefjellet", from: 1840, to: 1920, motto: "Planen før trekket.", lesson: "Planer og stille trekk", scene: null, stations: [], boss: B("w5:boss", null, "Tåkedragen", "Minisjef på Tåkefjellet", 1880, 380, "Har alltid en plan", "…", "…", "…") },
  { n: 6, name: "Mesterborgen", from: 1920, to: 2000, motto: "Spill som en 2000-spiller.", lesson: "Alt du har lært", scene: null, stations: [], boss: B("w6:boss", null, "Kong Magnus", "Sluttsjefen · Goblin-verdenens mester", ADVENTURE_GOAL, 500, "Spiller på 2000 – gjør nesten aldri feil", "…", "…", "…") },
];

export type AdventureState = {
  v: 1;
  /** The world he is in, 1–6. 7 means Kong Magnus has fallen. */
  world: number;
  /** Chess coins won in this world. Every 100 is +5 Elo, up to the world's ceiling. */
  coins: number;
  /** Station id → wins (monsters and bosses), or 1 for a solved puzzle station. */
  cleared: Record<string, number>;
  /** Paid rematches today. */
  day?: { day: string; rematches: number };
  /** Treasures found while exploring (`w1:bell:3`, `w1:gold:giant`) → 1. They give outfits, never coins or Elo. */
  finds?: Record<string, number>;
  /** Reached by clearing full phases, never by losing a duel. */
  kingPhase?: 2 | 3;
  riverDock?: boolean;
  riverBank?: number;
  riverAllies?: number;
  riverRunes?: number;
  vargothPhase?: 2 | 3 | 4;
  dragonSteps?: number;
  /** The outfit he wears in the adventure. */
  wear?: OutfitId | null;
};
export const emptyAdventure = (): AdventureState => ({ v: 1, world: 1, coins: 0, cleared: {} });

/** What can be found in each world. The places are in the level file (src/adventure/gaffelskogen.ts). */
export const TREASURE: Record<number, { bells: number; gold: readonly string[] }> = { 1: { bells: 40, gold: ["giant", "fall", "island", "board", "lights"] }, 2: { bells: 75, gold: [] } };
export type OutfitId = "hat" | "leaf";
/** Bluebells are the forest's own currency: exploring pays in looks. Coins and Elo are for the board only. */
export const OUTFITS: { id: OutfitId; name: string; bells: number }[] = [{ id: "hat", name: "Sopphatten", bells: 20 }, { id: "leaf", name: "Bladkappen", bells: 40 }];
const isFind = (id: string): boolean => {
  const m = /^w([1-6]):(bell|gold):([a-z]{1,12}|\d{1,3})$/.exec(id), t = m ? TREASURE[Number(m[1])] : undefined;
  if (!m || !t) return false;
  return m[2] === "bell" ? /^\d+$/.test(m[3]!) && String(Number(m[3])) === m[3] && Number(m[3]) < t.bells : t.gold.includes(m[3]!);
};

type Holder = { coins: number; adventure?: AdventureState | undefined; /** Mynter vunnet ved brettet i alt – stjernestøvet til Alf (src/adventure/alf.ts; navnet er fra da det var maten hans). */ alfFood?: number | undefined };

/** The stored adventure, or a fresh one when nothing sensible is stored. */
export function adventureOf(p: { adventure?: AdventureState | undefined }): AdventureState {
  const a = p.adventure as Partial<AdventureState> | undefined;
  if (!a || typeof a !== "object" || a.v !== 1) return emptyAdventure();
  let world = Number.isInteger(a.world) ? Math.min(WORLDS.length + 1, Math.max(1, a.world!)) : 1;
  const coins = typeof a.coins === "number" && Number.isFinite(a.coins) && a.coins > 0 ? Math.floor(a.coins) : 0;
  const cleared: Record<string, number> = {};
  if (a.cleared && typeof a.cleared === "object") for (const [k, v] of Object.entries(a.cleared)) if (stationOf(k) && Number.isInteger(v) && v > 0) cleared[k] = v;
  // A numeric world or map visit by itself is never proof of the final win.
  if(world > 2 && !cleared[VARGOTH]) world=2;
  if(world <= 2) delete cleared[VARGOTH];
  const day = a.day && typeof a.day.day === "string" && Number.isInteger(a.day.rematches) && a.day.rematches >= 0 ? { day: a.day.day, rematches: a.day.rematches } : undefined;
  const finds: Record<string, number> = {};
  if (a.finds && typeof a.finds === "object") for (const k of Object.keys(a.finds)) if (isFind(k)) finds[k] = 1;
  const out: AdventureState = { v: 1, world, coins, cleared, ...(day ? { day } : {}), ...(Object.keys(finds).length ? { finds } : {}) };
  if (world === 1 && (a.kingPhase === 2 || a.kingPhase === 3) && bossAwake(out))
    out.kingPhase = a.kingPhase;
  if (world > 1 && a.riverDock === true) {
    out.riverDock = true;
    if (
      typeof a.riverBank === "number" &&
      Number.isInteger(a.riverBank) &&
      a.riverBank > 0 &&
      a.riverBank < BANKS.length
    )
      out.riverBank = a.riverBank;
    const allies = savedGuards(a.riverAllies, out.riverBank ?? 0);
    if (allies) out.riverAllies = allies;
    const mask = a.riverRunes;
    if (mask && Number.isInteger(mask) && mask > 0 && mask < 1 << RUNES.length) {
      const valid = RUNES.reduce((bits,r,i)=>r.bank <= (out.riverBank ?? 0) ? bits | (mask & (1<<i)) : bits,0);
      if (valid) out.riverRunes = valid;
    }
    if ((a.vargothPhase === 2 || a.vargothPhase === 3 || a.vargothPhase === 4)
      && (canFaceDragon(out,eloOf(out)) || liberated(out))) {
      out.vargothPhase = a.vargothPhase;
      if (out.vargothPhase === 4 && !chainsOff(out)) out.vargothPhase = 3;
    }
    // A partial/corrupt save can keep a prefix of the chains. Never promote a phase on load.
    if (!liberated(out) && out.vargothPhase !== 4 && out.riverRunes) {
      const keep = out.vargothPhase === 3 ? (out.riverRunes & (1 << 7) ? 9 : 7) : 7;
      out.riverRunes &= (1 << keep) - 1;
    }
    if (liberated(out) && Number.isInteger(a.dragonSteps) && a.dragonSteps! > 0) out.dragonSteps = Math.min(3,a.dragonSteps!);
  }
  if (OUTFITS.some((o) => o.id === a.wear) && canWear(out, a.wear!)) out.wear = a.wear!;
  return out;
}

/** The treasures found in a world. */
export function findsIn(a: AdventureState, world: number): { bells: Set<number>; gold: Set<string> } {
  const bells = new Set<number>(), gold = new Set<string>(), pre = `w${world}:`;
  for (const k of Object.keys(a.finds ?? {})) if (k.startsWith(pre)) { const [, kind, id] = k.split(":"); if (kind === "bell") bells.add(Number(id)); else gold.add(id!); }
  return { bells, gold };
}
const bellsFound = (a: AdventureState) => Object.keys(a.finds ?? {}).filter((k) => k.startsWith("w1:bell:")).length;
export const canWear = (a: AdventureState, id: OutfitId): boolean => bellsFound(a) >= OUTFITS.find((o) => o.id === id)!.bells;
/** Picks up a treasure. Only once, only real ones – and it never touches coins or Elo. */
export function withFind<T extends Holder>(p: T, id: string): T {
  const a = adventureOf(p);
  if (!isFind(id) || a.finds?.[id]) return p;
  return { ...p, adventure: { ...a, finds: { ...a.finds, [id]: 1 } } };
}
export function withWear<T extends Holder>(p: T, id: OutfitId | null): T {
  const a = adventureOf(p);
  return id && !canWear(a, id) ? p : { ...p, adventure: { ...a, wear: id } };
}

export const worldOf = (a: AdventureState): WorldDef | null => WORLDS[a.world - 1] ?? null;
export const finished = (a: AdventureState): boolean => a.world > WORLDS.length;

/** Where the Elo number stops in a world. In the last world it stops just short: 2000 is for beating Kong Magnus. */
export const ceilingOf = (w: WorldDef): number => (w.n === WORLDS.length ? w.to - ELO_PER_STEP : w.to);

/** Coins it takes to lift the Elo number from the world's floor to its ceiling. */
export const coinsToCeiling = (w: WorldDef): number => ((ceilingOf(w) - w.from) / ELO_PER_STEP) * COINS_PER_STEP;
/** Everyone along the path of the world he is in is beaten: only the boss is left. */
export const pathCleared = (a: AdventureState): boolean => { const w = worldOf(a); return !!w && w.stations.length > 0 && w.stations.every((s) => a.cleared[s.id]); };

/** The Elo number he sees. Only ever goes up. */
export function eloOf(a: AdventureState): number {
  const w = worldOf(a);
  if (!w) return ADVENTURE_GOAL;
  // A cleared path is always enough: the number stands at the ceiling whatever the purses added up to.
  if (pathCleared(a)) return ceilingOf(w);
  return Math.min(ceilingOf(w), w.from + ELO_PER_STEP * Math.floor(a.coins / COINS_PER_STEP));
}
/** Vargoth can be challenged below the world's ceiling but needs all seven river seals. */
export const bossAwake = (a: AdventureState): boolean => { const w = worldOf(a); return w?.n === 2 ? canFaceDragon(a, eloOf(a)) : !!w && eloOf(a) >= ceilingOf(w); };
/** Coins until the next +5 (0 while the boss holds the number back). */
export const coinsToNext = (a: AdventureState): number => (finished(a) || eloOf(a) >= ceilingOf(worldOf(a)!) ? 0 : COINS_PER_STEP - (a.coins % COINS_PER_STEP));

/** Coins won in chess: into the purse, and counted towards Elo. Gifts (chest, cinema) do not go through here. */
export function withChessCoins<T extends Holder>(p: T, n: number): T {
  if (!(n > 0)) return p;
  const a = adventureOf(p);
  return { ...p, coins: p.coins + n, adventure: finished(a) ? a : { ...a, coins: a.coins + n }, alfFood: (p.alfFood ?? 0) + n };
}

const ALL: Map<string, { def: StationDef | BossDef; world: WorldDef; index: number }> = new Map();
for (const w of WORLDS) {
  w.stations.forEach((def, index) => ALL.set(def.id, { def, world: w, index }));
  ALL.set(w.boss.id, { def: w.boss, world: w, index: w.stations.length });
}
export function stationOf(id: string) { return ALL.get(id); }

export type StationState = "locked" | "open" | "done";
/** The forest opens in path order. The river uses bank objectives and a separate check for the final match. */
export function stationState(a: AdventureState, id: string): StationState {
  const s = ALL.get(id);
  if (!s) return "locked";
  if (s.world.n>2 && !liberated(a))return "locked";
  if (id === VARGOTH) {
    if (liberated(a)) return "done";
    return canFaceDragon(a,eloOf(a)) && chainsOff(a) ? "open" : "locked";
  }
  if (a.cleared[id]) return "done";
  if (s.world.n > a.world) return "locked";
  if (s.def.kind === "boss") return s.world.n < a.world ? "done" : s.def.figure && bossAwake(a) ? "open" : "locked";
  if (s.world.n === 2) return readyBank(a, councilBank(id)) ? "open" : "locked";
  // The first few unbeaten stations along the path are open.
  const ahead = s.world.stations.slice(0, s.index).filter((x) => !a.cleared[x.id]).length;
  return s.world.n < a.world || ahead < OPEN_AHEAD ? "open" : "locked";
}

/** Bosses and river challengers have fixed strength. Other monsters scale to his hidden rating. */
export function playElo(def: StationDef | BossDef, strength: number): number {
  if (def.kind === "boss" || def.id.startsWith("w2:")) return def.elo;
  return Math.max(MIN_PLAY_ELO, Math.min(def.elo, Math.round(strength) + SOFT_GAP));
}

export const ADV_PREFIX = "adv:";
export const isAdventureOpponent = (opp: string | undefined): opp is string => !!opp && opp.startsWith(ADV_PREFIX) && !!ALL.get(opp.slice(ADV_PREFIX.length)) && ALL.get(opp.slice(ADV_PREFIX.length))!.def.kind !== "puzzle";
/** The creature as an opponent on the game page. */
export function adventureOpponent(opp: string | undefined, strength: number): Opponent | undefined {
  if (!isAdventureOpponent(opp)) return undefined;
  const { def } = ALL.get(opp.slice(ADV_PREFIX.length))!;
  if (!def.figure) return undefined;
  return { id: opp, name: def.name, elo: playElo(def, strength), emoji: def.kind === "boss" ? "👑" : "👾", hue: def.kind === "boss" ? 45 : 130, portrait: def.id === VARGOTH ? "/monsters/vargoth.svg" : monsterPortrait(def.figure), style: def.style, line: def.line, winLine: def.winLine };
}

export type GameOutcome = "win" | "draw" | "loss";
export type AdventureReward = { coins: number; xpOverride?: number; first: boolean; openedWorld: number | null; eloBefore: number; eloAfter: number };

/** A finished game against a creature. Only a win changes anything; losing never costs Elo. */
export function gameResult<T extends Holder>(p: T, stationId: string, outcome: GameOutcome, day: string): { p: T; reward: AdventureReward } {
  let a = adventureOf(p);
  const eloBefore = eloOf(a);
  const none = { p, reward: { coins: 0, first: false, openedWorld: null, eloBefore, eloAfter: eloBefore } };
  const s = ALL.get(stationId);
  if (!s || s.def.kind === "puzzle" || outcome !== "win" || stationState(a, stationId) === "locked") return none;
  const first = !a.cleared[stationId];
  let coins = s.def.coins;
  if (!first) {
    const used = a.day?.day === day ? a.day.rematches : 0;
    coins = used < REMATCHES_PAID_PER_DAY ? REMATCH_COINS : 0;
    a = { ...a, day: { day, rematches: used + 1 } };
  }
  a = { ...a, cleared: { ...a.cleared, [stationId]: (a.cleared[stationId] ?? 0) + 1 } };
  let openedWorld: number | null = null;
  // The boss falls: on to the next world. The counter starts again there, and the boss's own purse is the first coins in it.
  if (first && s.def.kind === "boss" && s.world.n === a.world) {
    delete a.kingPhase;
    a = { ...a, world: a.world + 1, coins: 0 };
    openedWorld = a.world;
  }
  const next = withChessCoins({ ...p, adventure: a }, coins);
  const xp = first && stationId === VARGOTH ? { xpOverride: VARGOTH_XP } : {};
  return { p: next, reward: { coins, first, openedWorld, eloBefore, eloAfter: eloOf(adventureOf(next)), ...xp } };
}

/** A finished puzzle station: `solved` of the five were right at the first try. */
export function puzzleResult<T extends Holder>(p: T, stationId: string, solved: number): { p: T; reward: AdventureReward & { passed: boolean } } {
  const a = adventureOf(p);
  const eloBefore = eloOf(a);
  const s = ALL.get(stationId);
  const passed = solved >= PUZZLE_PASS;
  if (!s || s.def.kind !== "puzzle" || !passed || a.cleared[stationId] || stationState(a, stationId) === "locked")
    return { p, reward: { coins: 0, first: false, openedWorld: null, eloBefore, eloAfter: eloBefore, passed: !!s && s.def.kind === "puzzle" && passed } };
  const next = withChessCoins({ ...p, adventure: { ...a, cleared: { ...a.cleared, [stationId]: 1 } } }, s.def.coins);
  return { p: next, reward: { coins: s.def.coins, first: true, openedWorld: null, eloBefore, eloAfter: eloOf(adventureOf(next)), passed: true } };
}

const sets = new Map<number, Map<string, string[]>>();
/** The five puzzles of a puzzle station: its themes, easiest first, and no puzzle twice in the same world. */
export function puzzleSet(stationId: string, all: Puzzle[] = PUZZLES): string[] {
  const s = ALL.get(stationId);
  if (!s || s.def.kind !== "puzzle") return [];
  if (s.world.n === 2) return [...(riverSets[stationId] ?? [])];
  const cached = all === PUZZLES ? sets.get(s.world.n) : undefined;
  if (cached) return cached.get(stationId) ?? [];
  const byRating = [...all].sort((x, y) => x.rating - y.rating || x.id.localeCompare(y.id));
  const used = new Set<string>();
  const out = new Map<string, string[]>();
  for (const def of s.world.stations) {
    if (def.kind !== "puzzle") continue;
    const fits = (q: Puzzle) => !used.has(q.id) && q.rating <= def.elo;
    const pick = byRating.filter((q) => fits(q) && q.themes.some((t) => def.themes?.includes(t))).slice(0, PUZZLE_SET);
    // Too few on the theme: fill up with the nearest others, so a station always has five.
    for (const q of byRating) { if (pick.length >= PUZZLE_SET) break; if (!used.has(q.id) && !pick.includes(q) && q.rating <= def.elo + 150) pick.push(q); }
    pick.forEach((q) => used.add(q.id));
    out.set(def.id, pick.map((q) => q.id));
  }
  if (all === PUZZLES) sets.set(s.world.n, out);
  return out.get(stationId) ?? [];
}

export type StationView = { id: string; kind: StationKind; figure: MonsterName; name: string; title: string; state: StationState; sub: string; boss: boolean };
export type WorldView = { n: number; name: string; motto: string; lesson: string; from: number; to: number; state: "done" | "current" | "locked"; ready: boolean; boss: string; stars: number; starsTotal: number };
export type AdventureView = {
  world: number;
  name: string;
  motto: string;
  elo: number;
  goal: number;
  from: number;
  to: number;
  /** Coins until the next +5 Elo; 0 while the boss holds the number back. */
  toNext: number;
  bossAwake: boolean;
  bossName: string;
  stars: number;
  starsTotal: number;
  /** One line about what to do next. */
  next: string;
  /** Mike's line for the world (English). */
  mike: string;
  /** The stations to draw, per 3D scene. */
  scenes: Record<string, StationView[]>;
  worlds: WorldView[];
};

function stationView(a: AdventureState, def: StationDef | BossDef, strength: number): StationView | null {
  if (!def.figure) return null;
  const state = stationState(a, def.id);
  const sub = def.kind === "puzzle"
    ? (state === "done" ? "Løst · øv igjen når du vil" : `${def.style} · ${def.coins} mynter`)
    : state === "done" ? `Slått ${a.cleared[def.id] ?? 1} ${(a.cleared[def.id] ?? 1) === 1 ? "gang" : "ganger"} · omkamp gir ${REMATCH_COINS} mynter`
    : `Spiller rundt ${playElo(def, strength)} · ${def.coins} mynter`;
  return { id: ADV_PREFIX + def.id, kind: def.kind, figure: def.figure, name: def.name, title: def.title, state, sub, boss: def.kind === "boss" };
}

/** Everything the world shows about the adventure. `strength` is the hidden playing strength (Progress.rating). */
export function adventureView(p: { adventure?: AdventureState | undefined }, strength: number): AdventureView {
  const a = adventureOf(p);
  const w = worldOf(a) ?? WORLDS[WORLDS.length - 1]!;
  const scenes: Record<string, StationView[]> = {};
  for (const x of WORLDS) {
    if (!x.scene) continue;
    scenes[x.scene] = [...x.stations, x.boss].map((d) => stationView(a, d, strength)).filter((v): v is StationView => !!v);
  }
  const starsIn = (x: WorldDef) => x.stations.filter((s) => a.cleared[s.id]).length + (a.world > x.n ? 1 : 0);
  const worlds: WorldView[] = WORLDS.map((x) => ({
    n: x.n, name: x.name, motto: x.motto, lesson: x.lesson, from: x.from, to: x.to,
    state: a.world > x.n ? "done" : a.world === x.n ? "current" : "locked", ready: !!x.scene,
    boss: a.world >= x.n || x.n === WORLDS.length ? x.boss.name : "???", stars: starsIn(x), starsTotal: x.stations.length + 1,
  }));
  const awake = bossAwake(a);
  const open = w.stations.find((s) => stationState(a, s.id) === "open");
  const elo = eloOf(a);
  const next = finished(a) ? "Du har slått Kong Magnus. Du er en 2000-spiller!"
    : w.n === 2
      ? a.riverDock
        ? awake ? "Møt Vargoth ved Elveborgen. Vinn sluttpartiet for å åpne Kongeveien." : `Reis via Tåkebrygga · ${seals(a)}/7 segl. Du må ha minst ${VARGOTH_ELO} Elo og slå Vargoth.`
        : "Gå gjennom portalen bak Soppkongens trone i Gaffelskogen."
    : w.n === 3 && liberated(a) ? "Kongeveien er låst opp. Reis til porten ved Elveborgen."
    : !w.scene ? `${w.name} åpner snart. Samle mynter i mellomtiden.`
    : awake ? `${w.boss.name} har våknet! Slå minisjefen for å komme videre.`
    : open ? `Neste: ${open.name}` : `Samle mynter ved brettet til du har ${ceilingOf(w)} Elo – da våkner ${w.boss.name}.`;
  return {
    world: Math.min(a.world, WORLDS.length), name: w.name, motto: w.motto, elo, goal: ADVENTURE_GOAL, from: w.from, to: w.to, toNext: coinsToNext(a), bossAwake: awake && !finished(a),
    bossName: w.boss.name, stars: starsIn(w), starsTotal: w.stations.length + 1, next,
    mike: finished(a) ? "You did it. Two thousand!" : awake ? `${w.boss.name} is awake. Slow and safe – you are ready.` : open ? open.mike : "Every coin you win at the board moves you up. Keep playing!",
    scenes, worlds,
  };
}
