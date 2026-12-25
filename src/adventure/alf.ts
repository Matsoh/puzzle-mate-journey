// Alf – et eksperiment som lever i Gaffelskogen. Han er ikke en motstander og ikke en del av reglene i spillet.
// Kroppen trenger mat og søvn og forvandles etter livet han har levd. Hjernen har bare fått sanser, drifter og ni muskler –
// hva som skjer når han bruker dem, hva han vil og hva han kan, finner han ut selv:
//   · For hver ting han ser at en muskel fører til, gror det en nervecelle som lærer når det pleier å skje.
//   · Med de cellene tenker han seg fram: «skal dette skje, må først det være sant» – ledd for ledd, til noe han kan gjøre nå.
//   · Målene setter han selv blant det han har oppdaget, og han øver mest på det han er i ferd med å bli flinkere til.
//   · Rekker av muskelbruk som ofte har lyktes, setter han i søvne sammen til ferdigheter – nye handlinger han har laget
//     selv, som igjen kan inngå i større ferdigheter.
// Ingen har bestemt hva han skal ville, kunne eller bygge. Ingen språkmodell, og ingen trening utenfra.
//
// Ren logikk uten 3D: samme frø og samme verden gir samme liv (testet i alf.test.ts).
// Maten finner han selv: bær på busker i skogen, som vokser ut igjen. Sjakken gir ham vekst: hver mynt vunnet ved brettet
// blir til stjernestøv (se `withChessCoins`), og nok stjernestøv gir en forvandling. Om han er sulten eller mett, har altså
// ingenting med spilleren å gjøre – og han sulter aldri i hjel.

import type { Ground } from "./ground";

export const TICK_SECONDS = 1.5;
/** Når ingen ser på, går livet hans saktere: ett steg per to minutter, og aldri mer enn så mange på en gang. */
export const AWAY_SECONDS = 120;
export const AWAY_CAP = 600;
export const COINS_PER_BERRY = 20;
const DIARY = 24, WORKS = 4, TAU = Math.PI * 2;
/** Så mange bær får plass i sekken hans, så mange modne bær kan en busk ha, og så mye vokser det ut igjen på ett steg. */
export const POUCH = 5, RIPE = 3, REGROW = 1 / 110;

/** Holdningen skogen tegner ham i. Han velger ikke mellom disse – den følger av hvilken muskel han bruker. */
export type Act = "rest" | "eat" | "roam" | "gather" | "build" | "sing" | "greet";
export const ACTS: readonly Act[] = ["rest", "eat", "roam", "gather", "build", "sing", "greet"];
export type Gene = "legs" | "arms" | "crest" | "eyes" | "round" | "glow" | "tail" | "horn";
export const GENES: readonly Gene[] = ["legs", "arms", "crest", "eyes", "round", "glow", "tail", "horn"];
/** Det han har gjort siden forrige forvandling. Hver ting han gjør mye av, former ett trekk ved kroppen. */
export type Tally = "walk" | "build" | "sing" | "friend" | "rest" | "night" | "eat" | "far";
const SHAPES: Record<Gene, [Tally, number, string]> = {
  legs: ["walk", 1 / 35, "lengre bein"], arms: ["build", 1.5, "sterkere armer"], crest: ["sing", 1.2, "en større kam"], eyes: ["friend", 2, "større øyne"],
  round: ["rest", 1 / 2, "en rundere kropp"], glow: ["night", 1 / 4, "flekker som lyser"], tail: ["eat", 0.8, "en lengre hale"], horn: ["far", 1.5, "større horn"],
};
export type Kind = "stone" | "stick" | "leaf" | "bloom" | "crystal";
export const KINDS: readonly Kind[] = ["stone", "stick", "leaf", "bloom", "crystal"];
/** Hva han finner i hvert område (tall = plass i KINDS). */
const FINDS = [[1, 2, 2, 3, 0], [0, 0, 3, 1, 2], [0, 1, 1, 0, 4], [4, 4, 0, 3, 0]];

/** Et byggverk lagres som frøet, stilen det vokste etter og hva hver bit var – formen regnes ut på nytt av `piecesOf`. */
export type Work = { seed: number; style: number[]; kinds: string; site: number; done: boolean };
export type Piece = { kind: Kind; x: number; y: number; z: number; rot: number; size: number; parent: number };

// ─── Musklene og sansene: det eneste hjernen har fått utdelt ────────────────────────────────────────────────
/** De ni musklene. Alt annet han kan, er rekker av disse som han har satt sammen selv. */
export const MUSCLES = ["hvile", "snu seg mot venstre", "snu seg mot høyre", "gå", "ta", "sette ned", "spise", "lage lyd", "vinke"] as const;
const NM = MUSCLES.length, M = { rest: 0, left: 1, right: 2, go: 3, take: 4, put: 5, eat: 6, sound: 7, wave: 8 } as const;
const POSE: readonly Act[] = ["rest", "roam", "roam", "roam", "gather", "build", "eat", "sing", "greet"];
const DOES = ["hviler", "snur seg mot venstre", "snur seg mot høyre", "går dit han ser", "tar", "setter ned", "spiser", "lager lyd", "vinker"] as const;
/**
 * Sansene, alle som ja eller nei: [navn i hjernebildet, setningen når den er sann, hva han vil når han vil slå den på, og av].
 * De fra `TR` til `TE` er det som nettopp skjedde – de varer bare ett øyeblikk. De to siste kom til sammen med bærbuskene.
 */
const FEEL: readonly (readonly [string, string, string, string])[] = [
  ["sulten", "han er sulten", "", "bli mett"],
  ["skrubbsulten", "han er skrubbsulten", "", "få i seg mat"],
  ["trøtt", "han er trøtt", "", "sove ut"],
  ["sliten", "han er sliten", "", "hente seg inn"],
  ["opplagt", "han er opplagt", "bli opplagt", ""],
  ["har bær", "han har bær i sekken", "plukke bær", "spise opp bærene"],
  ["har mange bær", "han har mange bær i sekken", "fylle sekken med bær", ""],
  ["glad", "han er glad", "bli glad", ""],
  ["bærer noe", "han bærer noe", "få tak i noe å bære", "legge fra seg det han bærer"],
  ["bærer stein", "han bærer en stein", "finne en stein", ""],
  ["bærer pinne", "han bærer en pinne", "finne en pinne", ""],
  ["bærer blad", "han bærer et blad", "finne et blad", ""],
  ["bærer blomst", "han bærer en blomst", "finne en blomst", ""],
  ["bærer krystall", "han bærer en krystall", "finne en krystall", ""],
  ["er hjemme", "han er hjemme", "komme seg hjem", "dra hjemmefra"],
  ["ved funnsted", "han er ved et funnsted", "komme til et funnsted", "gå fra funnstedet"],
  ["ved byggeplass", "han er ved en byggeplass", "komme til en byggeplass", "gå fra byggeplassen"],
  ["byggverk her", "han står ved et byggverk", "stå ved et byggverk", "gå fra byggverket"],
  ["stort byggverk her", "han står ved et stort byggverk", "stå ved et stort byggverk", ""],
  ["ferdig byggverk her", "han står ved et ferdig byggverk", "stå ved et ferdig byggverk", ""],
  ["borte fra hjemskogen", "han er borte fra hjemskogen", "dra ut av hjemskogen", "komme tilbake til hjemskogen"],
  ["langt inne i skogen", "han er langt inne i skogen", "dra langt inn i skogen", ""],
  ["innerst i skogen", "han er innerst i skogen", "nå innerst i skogen", ""],
  ["helten er nær", "han er nær helten", "komme nær helten", "gå fra helten"],
  ["ser mot hjem", "han ser mot hjem", "se mot hjem", ""],
  ["ser mot funnsted", "han ser mot et funnsted", "se mot et funnsted", ""],
  ["ser mot byggeplass", "han ser mot en byggeplass", "se mot en byggeplass", ""],
  ["ser mot byggverk", "han ser mot et byggverk", "se mot et byggverk", ""],
  ["ser innover", "han ser innover i skogen", "se innover i skogen", ""],
  ["ser tilbake", "han ser tilbake dit han kom fra", "se tilbake dit han kom fra", ""],
  ["ser mot helten", "han ser mot helten", "se mot helten", ""],
  ["ser ut i det blå", "han ser ut i det blå", "se ut i det blå", ""],
  ["natt", "det er natt", "", ""],
  ["har flere byggverk", "han har flere byggverk", "ha flere byggverk", ""],
  ["byggverket vokste", "byggverket vokser", "få byggverket til å vokse", ""],
  ["ny høyderekord", "han bygger høyere enn noen gang", "bygge høyere enn noen gang", ""],
  ["byggverk ferdig", "et byggverk blir ferdig", "gjøre ferdig et byggverk", ""],
  ["lagde lyd", "det kommer lyd", "lage lyd", ""],
  ["sangen ble bedre", "sangen hans blir bedre", "gjøre sangen sin bedre", ""],
  ["spiste", "han får spist", "spise", ""],
  ["hilste", "han får hilst på helten", "hilse på helten", ""],
  ["ble hilst på", "helten hilser på ham", "", ""],
  ["mistet noe", "han mister det han bærer", "", ""],
  ["hvilte ut", "han blir uthvilt", "hvile seg helt ut", ""],
  ["spant puppe", "han spinner seg inn i en puppe", "", ""],
  ["lang vei", "veien blir lang", "", ""],
  ["ser mot bær", "han ser mot en busk med bær", "se mot en busk med bær", ""],
  ["ved bærbusk", "han er ved en busk med bær", "komme til en busk med bær", "gå fra bærbusken"],
];
export const SENSES: readonly string[] = FEEL.map((f) => f[0]);
const NF = FEEL.length, NE = NF * 2;
/** Plassen til sansene koden trenger å kjenne ved navn. */
const F = { hungry: 0, starving: 1, sleepy: 2, weak: 3, fresh: 4, berries: 5, plenty: 6, glad: 7, carry: 8, kind: 9, home: 14, hub: 15, site: 16, work: 17, big: 18, done: 19, away: 20, deep: 21, deepest: 22, hero: 23, look: 24, night: 32, several: 33, grew: 34, record: 35, finished: 36, sound: 37, better: 38, ate: 39, greeted: 40, hailed: 41, lost: 42, rested: 43, cocoon: 44, far: 45, berryLook: 46, berryAt: 47 } as const;
/** Fra og med `TR` til (ikke med) `TE` er sansene «det skjedde nettopp». Resten er slik det er nå – bare dem kan en regel bygge på. */
const TR = F.grew, TE = F.berryLook, tr = (f: number) => f >= TR && f < TE, STEADY: readonly number[] = FEEL.map((_, f) => f).filter((f) => !tr(f));
/** Det han ikke kan ha forårsaket selv: at det ble natt, at helten hilste, og at han spant seg inn (det kommer av stjernestøvet). Han sanser det, men det blir aldri noe han tror han gjorde. */
const PASSIVE: ReadonlySet<number> = new Set([F.night, F.hailed, F.cocoon]);
/** Det kroppen ikke vil: bli sulten, trøtt, sliten, mindre opplagt, mindre glad, miste det han bærer – og gå langt når han ikke må. Det setter han seg aldri som mål, og han går utenom det når han kan. */
const BAD: ReadonlySet<number> = new Set([F.hungry * 2 + 1, F.starving * 2 + 1, F.sleepy * 2 + 1, F.weak * 2 + 1, F.fresh * 2, F.glad * 2, F.lost * 2 + 1, F.far * 2 + 1]);
/** Det av dette som følger av noe han selv gjør (resten kommer bare med tiden): det går han utenom når han tenker seg fram. */
const RISK: ReadonlySet<number> = new Set([F.lost * 2 + 1, F.far * 2 + 1]);
/** Så mange celler og ferdigheter får plass i hodet hans. Hver celle har en tråd fra hver sans. */
// (Ferdighetene får numrene etter musklene, og et nummer må få plass i ett tegn sammen med resten – derav taket.)
export const MAX_CELLS = 384, MAX_SKILLS = 32, MAX_LINKS = MAX_CELLS * NF;
const PATIENCE = 30, TRACES = 24, MEMORIES = 24;

export type AlfState = {
  v: 4; seed: number; tick: number; at: number;
  energy: number; hunger: number; sleep: number; joy: number;
  /** Bær i sekken (han plukker dem selv), stjernestøv han har fått i alt fra sjakken (`taken`) og hvor mye av det som er spart opp til neste forvandling (`growth`). */
  berries: number; taken: number; growth: number; stage: number; cocoon: number;
  /** Hvor mange modne bær hver busk i skogen har akkurat nå (med desimaler mens det vokser). */
  bush: number[];
  gene: Record<Gene, number>; hue: number; life: Record<Tally, number>;
  /** Lynnet han ble født med: hvor godt han i seg selv liker hver ting som kan skje (to tall per sans: at den slår på, at den slår av). Derfor lever to Alfer aldri likt. */
  temper: number[];
  /** Driftene han ble født med – trangen til å lage noe, til å lage lyd og til selskap – og hvor sterkt hver av dem kjennes akkurat nå. Hvordan de stilles, må han finne ut selv. */
  drive: number[]; itch: number[];
  x: number; z: number; area: number; goal: [number, number] | null; route: number[]; doing: Act; left: number; carry: number;
  /** Hva han ser mot: 0 hjem, 1 funnstedet, 2 innover, 3 tilbake, 4 helten, 5 ut i det blå, 10 og oppover byggeplassene. */
  look: number;
  /** Muskelen han sist satte i gang. */
  last: number;
  /** Muskelen som er i gang: hvilken, hva han sanset da den startet, når, om den fikk til noe og hvor langt han har gått. */
  run: { m: number; x: string; t: number; ok: boolean; d: number } | null;
  /** Ferdighetene som er i gang, ytterst først: hvilken, hvor langt han er kommet, hva han sanset da den startet, og det som har skjedd underveis. */
  stack: { id: number; i: number; x: string; j: number }[];
  /** Det som nettopp skjedde (en bit per sans fra `TR`), hvorfor han gjør det han gjør (0 instinkt, 1 tenkt ut, 2 lek), og det han sist sanset. */
  just: number; how: number; seen: string;
  /** Hjernen: én celle per ting han har sett at en muskel eller ferdighet fører til (se `touch`). */
  cells: string[];
  /** Ferdighetene han har satt sammen selv: rekker av muskler og andre ferdigheter. */
  skills: { id: number; seq: number[]; used: number; born: number }[];
  /** Målet han har satt seg nå: hva som skal skje, når han begynte, hvor mange ting han har prøvd, hva han gjorde, og i hvilke situasjoner (så han merker når han går i ring). */
  aim: { e: number; t: number; n: number; did: string; seen: string[] } | null;
  /** For hvert mål: hvor mange ganger han har prøvd og klart det, og hvor ofte det lykkes i det siste (gf) og over lengre tid (gs), i prosent. */
  gt: number[]; gw: number[]; gf: number[]; gs: number[];
  /** Hvor mange ganger han har prøvd hver muskel i hver slags situasjon, rekkene som lyktes, steder han husker, og ideen han fikk sist han sov. */
  tried: string; traces: string[]; mem: string[]; idea: number;
  /** Hvor ofte instinktet, tanken eller leken har bestemt. Hvor ofte han når målene sine nå, hvor mange av de 60 første han nådde, og hvor mange mål han har hatt. */
  n: [number, number, number]; now: number; then: number; eps: number;
  dreams: number; found: number; sprout: number; high: number;
  style: number[]; base: number[]; best: number; works: Work[];
  song: number[]; diary: { tick: number; text: string }[]; bond: number;
};
export type AlfWorld = {
  /** Mynter vunnet ved brettet i alt (Progress.alfFood). */
  food: number;
  /** Hvor mange områder som er åpne for ham (1–4) – han følger de samme portene som helten. */
  areas: number;
  home: readonly [number, number];
  hubs: readonly (readonly [number, number])[];
  sites: readonly (readonly [number, number, number])[];
  /** Bærbuskene: x, z og hvilket område de står i. */
  bushes: readonly (readonly [number, number, number])[];
  /** Veien mellom to områder, som x,z,x,z … */
  road: (from: number, to: number) => number[];
  walkable: (x: number, z: number) => boolean;
  /** Hvilket område et sted ligger i (0–3). */
  areaOf: (x: number, z: number) => number;
  hero: { x: number; z: number } | null;
  night: boolean;
};
export type AlfEvent =
  | { type: "berries"; n: number } | { type: "eat" } | { type: "pick"; bush: number } | { type: "piece"; work: number; kind: Kind } | { type: "work"; pieces: number; height: number }
  | { type: "sing"; notes: number[]; kept: boolean } | { type: "cocoon" } | { type: "stage"; gene: Gene } | { type: "greet" } | { type: "dream"; act: Act; good: boolean } | { type: "brain"; grew: number; pruned: number; cells: number }
  | { type: "found"; cells: number } | { type: "aim"; won: boolean } | { type: "skill"; steps: number } | { type: "idea" };
/** For forsøk: `learn: false` gir en Alf som aldri gror celler, `dream: false` en som aldri setter sammen ferdigheter eller får ideer, `plan: false` en som har mål, men ikke tenker seg fram. */
export type AlfOpt = { learn?: boolean; dream?: boolean; plan?: boolean };

const clamp = (v: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
const round2 = (v: number) => Math.round(v * 100) / 100;
const round3 = (v: number) => Math.round(v * 1000) / 1000;
/** Tilfeldighet som bor i tilstanden hans, så livet kan spilles om igjen. */
const dice = (s: { seed: number }) => () => { s.seed = (s.seed + 0x6d2b79f5) | 0; let t = s.seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const note = (s: AlfState, text: string) => { s.diary.push({ tick: s.tick, text: text.slice(0, 160) }); if (s.diary.length > DIARY) s.diary.shift(); };
/** Hva en forvandling ga ham mest av, i ord («lengre bein»). */
export const shapeOf = (g: Gene) => SHAPES[g][2];
export const dayOf = (tick: number) => 1 + Math.floor(tick / 400);
export const needOf = (stage: number) => Math.min(36, 8 + stage * 3);
export const capOf = (s: AlfState) => 20 + Math.round(s.gene.arms * 14);
export const songMax = (s: AlfState) => 4 + Math.round(s.gene.crest * 8);

// Tall fra 0 til 63 lagres som ett tegn, så hele hjernen får plass i lagringen.
const A64 = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ-_";
const D64 = new Uint8Array(128); for (let i = 0; i < 64; i++) D64[A64.charCodeAt(i)] = i;
const num64 = (c: string, i: number) => D64[c.charCodeAt(i)] ?? 0;
const chr = (v: number) => A64[v & 63]!;
const PACKED = Math.ceil(NF / 6);
const pack = (x: Uint8Array) => { let out = ""; for (let i = 0; i < NF; i += 6) { let v = 0; for (let b = 0; b < 6 && i + b < NF; b++) v |= (x[i + b]! & 1) << b; out += A64[v]; } return out; };
const unpack = (p: string) => { const x = new Uint8Array(NF); for (let i = 0; i < NF; i++) x[i] = (num64(p, (i / 6) | 0) >> i % 6) & 1; return x; };
const bit = (f: number) => 1 << (f - TR);

/** Den nyfødte hjernen: ingen celler, ingen ferdigheter, ingen mål – bare et lynne. */
type Mind = Pick<AlfState, "look" | "last" | "drive" | "itch" | "run" | "stack" | "just" | "how" | "seen" | "cells" | "skills" | "aim" | "gt" | "gw" | "gf" | "gs" | "temper" | "tried" | "traces" | "mem" | "idea" | "n" | "now" | "then" | "eps" | "dreams" | "found" | "sprout" | "high">;
function mind(rnd: () => number): Mind {
  return {
    look: 5, last: 0, run: null, stack: [], just: 0, how: 2, seen: pack(new Uint8Array(NF)), cells: [], skills: [], aim: null,
    gt: Array.from({ length: NE }, () => 0), gw: Array.from({ length: NE }, () => 0), gf: Array.from({ length: NE }, () => 0), gs: Array.from({ length: NE }, () => 0),
    temper: Array.from({ length: NE }, (_, e) => (BAD.has(e) || rnd() >= 0.3 ? 0 : round2((rnd() - 0.4) * 0.8))),
    drive: [round2(0.5 + rnd() * 0.5), round2(0.2 + rnd() * 0.8), round2(0.3 + rnd() * 0.7)], itch: [0.3, 0.3, 0.3],
    tried: "0".repeat(64 * NM), traces: [], mem: [], idea: -1, n: [0, 0, 0], now: 0, then: 0, eps: 0, dreams: 0, found: 0, sprout: 0, high: 0,
  };
}

export function newAlf(seed: number, world: Pick<AlfWorld, "food" | "home">, now: number): AlfState {
  const first = { seed: seed | 0 }, rnd = dice(first), brain = mind(rnd);
  const s: AlfState = {
    v: 4, seed: first.seed, tick: 0, at: now, energy: 70, hunger: 30, sleep: 10, joy: 0.5, berries: 3, taken: Math.floor(world.food / COINS_PER_BERRY), growth: 0, stage: 0, cocoon: 0, bush: [],
    gene: { legs: 0.2, arms: 0.2, crest: 0.2, eyes: 0.2, round: 0.2, glow: 0.1, tail: 0.2, horn: 0.1 }, hue: 0, life: { walk: 0, build: 0, sing: 0, friend: 0, rest: 0, night: 0, eat: 0, far: 0 },
    x: world.home[0], z: world.home[1], area: 0, goal: null, route: [], doing: "rest", left: 0, carry: -1, ...brain,
    style: [], base: [], best: 0, works: [], song: [0, 2, 4], diary: [], bond: 0,
  };
  const more = dice(s);
  s.hue = more(); for (const g of GENES) s.gene[g] = round2(clamp(s.gene[g] + (more() - 0.5) * 0.16));
  s.style = Array.from({ length: 8 }, () => round2(more())); s.base = s.style.slice();
  s.works.push({ seed: (more() * 1e9) | 0, style: s.style.slice(), kinds: "", site: 0, done: false });
  note(s, "Alf våknet i skogen for første gang.");
  return s;
}

// ─── Byggverk: en vekstregel på åtte tall ────────────────────────────────────────────────────────────────────
// [vri, stigning, bredde, forgrening, søyler, helning, avsmalning, –]. Hver bit hviler på biten under, så alt
// han bygger kan stå: tårn, spiraler, buer som møtes og trær som deler seg – han har ikke fått vite hvilke.
export function piecesOf(w: Work, upTo = w.kinds.length): Piece[] {
  const [twist = 0.5, rise = 0.5, spread = 0.5, branch = 0, sym = 0, lean = 0.5, taper = 0.5] = w.style, rnd = dice({ seed: w.seed });
  const cols = 1 + Math.round(sym * 4), out: Piece[] = [];
  const tips = Array.from({ length: cols }, (_, i) => ({ a: (i / cols) * TAU + rnd() * 0.4, d: cols > 1 ? 0.55 + spread * 1.3 : 0, y: 0, h: 0, top: -1, turn: twist - 0.5 }));
  for (let i = 0; i < Math.min(upTo, w.kinds.length); i++) {
    const t = tips[i % tips.length]!, size = (0.6 + 0.3 * rnd()) * (1 - taper * 0.45 * Math.min(1, t.h / 12));
    out.push({ kind: KINDS[Number(w.kinds[i])] ?? "stone", x: Math.cos(t.a) * t.d, y: t.y + size * 0.4, z: Math.sin(t.a) * t.d, rot: rnd() * TAU, size, parent: t.top });
    t.top = i; t.y += size * 0.8 * (0.65 + rise * 0.5); t.h++;
    // Neste bit flytter seg aldri lenger bort enn at den hviler på denne.
    t.a += (t.turn * 0.5) / Math.max(1, t.d * 1.8); t.d = clamp(t.d + (0.5 - lean) * 0.2, 0, 3.4);
    if (rnd() < branch * 0.14 && tips.length < 7 && t.h >= 3) tips.push({ ...t, a: t.a + (rnd() < 0.5 ? 0.16 : -0.16) / Math.max(0.5, t.d), d: t.d + 0.18, turn: -t.turn });
  }
  return out;
}
/** Smaken hans: hva han synes er et godt byggverk, avhenger av kroppen han har akkurat nå – så smaken flytter seg med ham. */
export function judge(w: Work, gene: Record<Gene, number>): { score: number; height: number } {
  const p = piecesOf(w); if (!p.length) return { score: 0, height: 0 };
  const height = Math.max(...p.map((x) => x.y + x.size * 0.4)), wide = Math.max(...p.map((x) => Math.hypot(x.x, x.z))), kinds = new Set(p.map((x) => x.kind)).size;
  const tops = p.filter((x, i) => !p.some((y) => y.parent === i)), meet = tops.length > 1 && tops.every((a) => Math.hypot(a.x - tops[0]!.x, a.z - tops[0]!.z) < 0.7) ? 1 : 0;
  const score = height * (0.4 + gene.eyes) + wide * (0.3 + gene.round) + kinds * (0.4 + gene.crest) * 0.6 + meet * (1 + gene.horn) * 1.5 + Math.abs((w.style[0] ?? 0.5) - 0.5) * height * (0.3 + gene.tail) + tops.length * gene.arms * 0.4;
  return { score: round2(score), height: round2(height) };
}

// ─── Sangen ──────────────────────────────────────────────────────────────────────────────────────────────────
export function likes(song: number[], gene: Record<Gene, number>): number {
  const step = 1 + Math.round(gene.tail * 2); let v = Math.min(song.length, 4 + Math.round(gene.crest * 8)) * 0.35;
  for (let i = 1; i < song.length; i++) v -= Math.abs(Math.abs(song[i]! - song[i - 1]!) - step) * 0.4;
  const pairs = new Map<string, number>(); for (let i = 1; i < song.length; i++) { const k = `${song[i - 1]},${song[i]}`; pairs.set(k, (pairs.get(k) ?? 0) + 1); }
  for (const c of pairs.values()) if (c > 1) v += (c - 1) * (0.4 + gene.eyes * 0.6);
  if (new Set(song).size < 3) v -= 3;
  return v + (song[song.length - 1]! % 5 === 0 ? 0.5 : 0);
}

// ─── Sansene ─────────────────────────────────────────────────────────────────────────────────────────────────
const heroNear = (s: AlfState, w: AlfWorld) => !!w.hero && Math.hypot(w.hero.x - s.x, w.hero.z - s.z) < 5 + s.gene.eyes * 8;
/** Byggeplassen han står ved (nummeret), eller -1. */
const siteAt = (s: AlfState, w: AlfWorld) => { let best = -1, near = 3; w.sites.forEach((p, i) => { const d = Math.hypot(p[0] - s.x, p[1] - s.z); if (d < near) { near = d; best = i; } }); return best; };
/**
 * Står et ferdig byggverk støtt? Det eldste ferdige gjør ikke det når han trenger plassen – når fire står, eller når hver
 * byggeplass han kan nå, er i bruk. Da kan han bygge nytt der, og det gamle synker tilbake i skogbunnen.
 */
const firm = (s: AlfState, w: AlfWorld, k: Work) => k.done && !(s.works.find((o) => o.done) === k && (s.works.length >= WORKS || !w.sites.some((p, i) => p[2] < w.areas && !s.works.some((o) => o.site === i))));
/** Hvor mange modne bær busken har (en busk han ikke har hørt om før, er full). Og busken med bær han står ved, eller -1. */
const ripe = (s: AlfState, i: number) => s.bush[i] ?? RIPE;
const bushAt = (s: AlfState, w: AlfWorld) => { let best = -1, near = 2.6; w.bushes.forEach((p, i) => { const d = Math.hypot(p[0] - s.x, p[1] - s.z); if (d < near && ripe(s, i) >= 1) { near = d; best = i; } }); return best; };
/** Det han kan snu seg mot der han står, rundt i ring: hjem, funnstedet, byggeplassene her, buskene her som har bær, innover, tilbake, helten, ut i det blå. */
function ring(s: AlfState, w: AlfWorld): number[] {
  const r = [0, 1]; w.sites.forEach((p, i) => { if (p[2] === s.area) r.push(10 + i); }); w.bushes.forEach((p, i) => { if (p[2] === s.area && ripe(s, i) >= 1) r.push(30 + i); });
  if (s.area + 1 < w.areas) r.push(2); if (s.area > 0) r.push(3); if (heroNear(s, w)) r.push(4); r.push(5); return r;
}
/** Alt han sanser akkurat nå, som ja (1) eller nei (0) for hver sans i `SENSES`. Ser han mot noe som ikke lenger er der, glipper blikket ut i det blå. */
export function feel(s: AlfState, w: AlfWorld): Uint8Array {
  if (!ring(s, w).includes(s.look)) s.look = 5;
  const x = new Uint8Array(NF), hub = w.hubs[s.area] ?? w.hubs[0]!, here = siteAt(s, w), built = (k: Work) => k.kinds.length > 0, work = here < 0 ? undefined : s.works.find((k) => k.site === here && built(k));
  const set = (f: number, on: boolean | undefined) => { if (on) x[f] = 1; };
  set(F.hungry, s.hunger >= 50); set(F.starving, s.hunger >= 80); set(F.sleepy, s.sleep >= 50); set(F.weak, s.energy <= 30); set(F.fresh, s.energy >= 70); set(F.berries, s.berries >= 1); set(F.plenty, s.berries >= 3); set(F.glad, s.joy >= 0.45);
  if (s.carry >= 0) { x[F.carry] = 1; x[F.kind + s.carry] = 1; }
  set(F.home, Math.hypot(w.home[0] - s.x, w.home[1] - s.z) < 4); set(F.hub, Math.hypot(hub[0] - s.x, hub[1] - s.z) < 3); set(F.site, here >= 0); set(F.work, !!work); set(F.big, !!work && work.kinds.length >= 10); set(F.done, !!work && firm(s, w, work));
  set(F.away, s.area >= 1); set(F.deep, s.area >= 2); set(F.deepest, s.area >= 3); set(F.hero, heroNear(s, w));
  const L = s.look; set(F.berryAt, bushAt(s, w) >= 0);
  if (L >= 30) x[F.berryLook] = 1;
  else { x[F.look + (L >= 10 ? 2 : L === 0 ? 0 : L === 1 ? 1 : L === 2 ? 4 : L === 3 ? 5 : L === 4 ? 6 : 7)] = 1; if (L >= 10 && s.works.some((k) => k.site === L - 10 && built(k))) x[F.look + 3] = 1; }
  set(F.night, w.night); set(F.several, s.works.filter(built).length >= 2);
  for (let f = TR; f < TE; f++) if ((s.just >> (f - TR)) & 1) x[f] = 1;
  return x;
}
/** Hva han ser mot, som et tall: 0–7 i rekkefølgen sansene «ser mot …» står i, og 9 for en busk med bær (8 er «spiller ingen rolle»). `lookOf` gir sansen tilbake. */
const gaze = (x: Uint8Array) => { if (x[F.berryLook]) return 9; for (let i = 0; i < 8; i++) if (x[F.look + i]) return i; return 7; };
const lookOf = (g: number) => (g === 9 ? F.berryLook : F.look + g);
/** Hva slags situasjon han er i, grovt (64 slag): hvor han er, om han bærer noe, og hva han ser mot. Brukes bare til å prøve seg jevnt fram. */
const situation = (x: Uint8Array) => ((x[F.home] ? 0 : x[F.hub] ? 1 : x[F.site] ? 2 : 3) * 2 + x[F.carry]!) * 8 + (gaze(x) === 9 ? 3 : gaze(x));

// ─── Ferdigheter: rekker av muskler han har satt sammen selv ────────────────────────────────────────────────
type Skills = Pick<AlfState, "skills">;
/** En ferdighet brettet ut til muskler. */
function unfold(s: Skills, seq: readonly number[], depth = 0): number[] {
  const out: number[] = []; for (const a of seq) { if (a < NM) out.push(a); else if (depth < 4) out.push(...unfold(s, s.skills.find((k) => k.id === a)?.seq ?? [], depth + 1)); } return out;
}
/**
 * Tre av musklene er rettet: å snu seg og å gå gjør forskjellige ting etter hva han ser mot. Det samme gjelder en ferdighet
 * som begynner med en av dem. Hjernen holder derfor slike handlinger fra hverandre per blikkretning – «gå mot et funnsted»
 * er noe annet enn «gå innover i skogen». Gir blikkretningen (se `gaze`), eller 8 når den ikke spiller noen rolle.
 */
const aimed = (s: Skills, a: number, x: Uint8Array) => { const first = a < NM ? a : unfold(s, [a])[0]; return first === M.left || first === M.right || first === M.go ? gaze(x) : 8; };

// ─── Hjernen: celler som lærer hva som pleier å skje ────────────────────────────────────────────────────────
// En celle hører til én handling (en muskel eller ferdighet, og for de rettede: én blikkretning) og én ting som kan skje
// («ta» → «bærer noe»). For hver sans husker den hvor ofte sansen var på de gangene det skjedde. Det som har vært likt hver
// gang (eller så godt som), kan være en betingelse. Regelen sin bygger den av bommene: når alt den trodde måtte til var på plass og det
// likevel ikke skjedde, legger den til den sansen som oftest har vært «feil» i slike tilfeller. Skjer det en gang selv om en
// sans i regelen var annerledes, var den ikke nødvendig, og den går ut igjen. Slik blir «sette ned» → «byggverket vokser»
// til: bærer noe, og er ved en byggeplass.
// Lagret som tegn: [handling, blikk, sans, retning, skjedd ×2, prøvd ×2, husket ja, husket bom, ja per sans …, regelen, holdt ×2, gjaldt ×2, bom per sans …].
// Den siste delen er bare med så lenge cellen har bommer den ikke har forklart – de fleste cellene er derfor korte.
const C = { act: 0, gaze: 1, sense: 2, up: 3, k: 4, n: 6, yes: 8, miss: 9, on: 10, rule: 10 + NF, held: 10 + NF + PACKED, off: 14 + NF + PACKED } as const, CELL = C.off + NF;
const two = (c: string, i: number) => num64(c, i) * 64 + num64(c, i + 1);
const cellA = (c: string) => num64(c, C.act), cellG = (c: string) => num64(c, C.gaze), cellE = (c: string) => num64(c, C.sense) * 2 + num64(c, C.up), cellK = (c: string) => two(c, C.k), cellN = (c: string) => two(c, C.n);
const keyOf = (a: number, g: number) => a * 16 + g, cellKey = (c: string) => keyOf(cellA(c), cellG(c));
/** Regelen cellen har kommet fram til: sansene som må være på (1) eller av (0) for at det skal skje. En rettet celle krever dessuten blikket sitt. */
function ruleOf(c: string): [number, number][] {
  const yes = num64(c, C.yes), g = cellG(c), out: [number, number][] = g === 8 ? [] : [[lookOf(g), 1]];
  for (const f of STEADY) if ((num64(c, C.rule + ((f / 6) | 0)) >> f % 6) & 1) out.push([f, num64(c, C.on + f) * 2 >= yes ? 1 : 0]);
  return out;
}
/** Hvor ofte det har skjedd når regelen var oppfylt – og om cellen er en som nesten aldri slår til selv da (etter minst `n` slike forsøk). */
const trust = (c: string) => (two(c, C.held) + 1) / (two(c, C.held + 2) + 2), idle = (c: string, n: number, below: number) => two(c, C.held + 2) >= n && trust(c) < below;
/** Hva en celle er verdt: hvor sikkert den slår til, og hvor mye den har å vise til. */
const NEWEST = 48, worth = (c: string) => trust(c) * Math.log2(2 + two(c, C.held));
const fits = (c: string, x: Uint8Array) => ruleOf(c).every(([f, v]) => x[f] === v);
/** En ny erfaring: han gjorde det mens han sanset `x`, og det cellen venter på skjedde – eller skjedde ikke. Gamle erfaringer blekner. */
function touch(c: string, x: Uint8Array, hit: boolean): string {
  const v = new Uint8Array(CELL); for (let i = 0; i < c.length; i++) v[i] = num64(c, i);
  const own = v[C.sense]!, at = (f: number) => C.rule + ((f / 6) | 0), inRule = (f: number) => (v[at(f)]! >> f % 6) & 1, flip = (f: number) => { v[at(f)] = v[at(f)]! ^ (1 << f % 6); };
  /** Hva sansen har vært de gangene det skjedde: på (1), av (0) eller begge deler (-1). Ett unntak blant ti velter ikke en regel. */
  const must = (f: number) => { const on = v[C.on + f]!, yes = v[C.yes]!, some = yes >= 10 ? yes / 10 : 0; return on >= yes - some ? 1 : on <= some ? 0 : -1; };
  let k = v[C.k]! * 64 + v[C.k + 1]!, n = v[C.n]! * 64 + v[C.n + 1]! + 1, kr = v[C.held]! * 64 + v[C.held + 1]!, nr = v[C.held + 2]! * 64 + v[C.held + 3]!, held = true;
  for (const f of STEADY) if (inRule(f) && x[f] !== must(f)) held = false;
  const count = (side: number, base: number) => {
    if (v[side]! >= 63) { const half = v[side]! >> 1; for (let f = 0; f < NF; f++) { const o = v[base + f]!; v[base + f] = o === v[side] ? half : o === 0 ? 0 : clamp(o >> 1, 1, half - 1); } v[side] = half; }
    v[side] = v[side]! + 1; for (let f = 0; f < NF; f++) if (x[f]) v[base + f] = v[base + f]! + 1;
  };
  if (hit) {
    k++; count(C.yes, C.on); if (held) { kr++; nr++; }
    for (const f of STEADY) if (inRule(f) && must(f) < 0) flip(f);
  } else if (held) {
    // Bare bommene regelen ikke forklarer, er verdt å huske. Regelen vokser først når de peker tydelig én vei – helst mot noe som må være på.
    count(C.miss, C.off); let pick = -1, most = 0; const seen = v[C.miss]!;
    for (const f of STEADY) { const want = must(f); if (f === own || inRule(f) || want < 0) continue; const miss = (want ? seen - v[C.off + f]! : v[C.off + f]!) + want * 0.5; if (miss > most) { most = miss; pick = f; } }
    if (pick >= 0 && ((seen >= 6 && most * 10 >= seen * 7) || (seen >= 14 && most * 20 >= seen * 9))) { flip(pick); nr = kr; v[C.miss] = 0; for (let f = 0; f < NF; f++) v[C.off + f] = 0; } else nr++;
  }
  if (n > 4000) { n >>= 1; k >>= 1; } if (nr > 4000) { nr >>= 1; kr >>= 1; }
  v[C.k] = k >> 6; v[C.k + 1] = k & 63; v[C.n] = n >> 6; v[C.n + 1] = n & 63; v[C.held] = kr >> 6; v[C.held + 1] = kr & 63; v[C.held + 2] = nr >> 6; v[C.held + 3] = nr & 63;
  let out = ""; for (let i = 0; i < (v[C.miss] ? CELL : C.off); i++) out += A64[v[i]!]; return out;
}
const cellFor = (s: AlfState, action: number, event: number, x: Uint8Array) => { const key = keyOf(action, aimed(s, action, x)); return s.cells.find((q) => cellKey(q) === key && cellE(q) === event); };
/** Hvor sannsynlig han tror det er at `event` skjer hvis han gjør `action` mens han sanser `x` (0 når han aldri har sett det skje, eller regelen ikke er oppfylt). */
export function expects(s: AlfState, action: number, event: number, x: Uint8Array): number { const c = cellFor(s, action, event, x); return c && fits(c, x) ? trust(c) : 0; }
/** Regelen han har for at `action` skal gi `event` når han sanser `x`, som [sans, må være på/av] – eller null når han aldri har sett det skje. */
export function ruleFor(s: AlfState, action: number, event: number, x: Uint8Array): [number, number][] | null { const c = cellFor(s, action, event, x); return c ? ruleOf(c) : null; }
/** Alt han har lært, celle for celle – for tester og forsøk: handlingen, blikkretningen (8 = uten betydning), hva som skjer, hvor ofte, regelen og tilliten. */
export const knows = (s: AlfState) => s.cells.map((c) => ({ action: cellA(c), gaze: cellG(c), event: cellE(c), seen: cellK(c), tried: cellN(c), trust: trust(c), rule: ruleOf(c) }));
/** Kan dette skje nå? Noe som nettopp-skjer kan alltid skje; en sans kan bare slå på når den er av, og omvendt. */
const open = (x: Uint8Array, e: number) => (tr(e >> 1) ? (e & 1) === 1 : x[e >> 1] !== (e & 1));

// ─── Tanken: fra noe han vil, ledd for ledd bakover til noe han kan gjøre nå ───────────────────────────────
/** Det han kom fram til: hva han skal gjøre nå (`a`), hvor sikker han er, kjeden av ting som må skje (det han vil først), handlingen som til slutt gir det, og hvor mye som mangler før den kan brukes. */
export type Thought = { a: number; p: number; chain: number[]; last: number; miss: number };
/**
 * Tenker ut hvordan noe kan skje fra situasjonen `x`. For hver celle som har sett det skje: er regelen dens oppfylt, er det
 * bare å gjøre det. Mangler noe, tenker han ut hvordan det kan ordnes – med de samme cellene, ledd for ledd, det som krever
 * flest ledd først. Blant alle veiene velger han den han tror mest på – men aldri en der det som mangler, ordnes med ett grep
 * som samtidig river ned det som alt er på plass (`keep`): ellers ble han stående og bytte det ene mot det andre, fram og tilbake.
 * `harm` sier om en handling ser ut til å føre til noe kroppen ikke vil akkurat nå.
 */
function thinker(s: AlfState, x: Uint8Array) {
  const by = new Map<number, number[]>(), bad = new Map<number, number[]>(), memo = new Map<number | string, Thought | null>(), busy = new Uint8Array(NE);
  const size = new Map(s.skills.map((k) => [k.id, unfold(s, k.seq).length]));
  // Han snur seg nødig rett tilbake dit han nettopp så – ellers ble han stående og se fram og tilbake.
  const undo = s.last === M.left ? M.right : s.last === M.right ? M.left : -1;
  const push = (map: Map<number, number[]>, key: number, i: number) => { const list = map.get(key); if (list) list.push(i); else map.set(key, [i]); };
  s.cells.forEach((c, i) => { const e = cellE(c); push(by, e, i); if (RISK.has(e)) push(bad, cellKey(c), i); });
  /** Cellen som sier at handlingen fører til noe kroppen ikke vil, om det finnes en han stoler på – slik det vil være når `own` (regelen for det han vil) er oppfylt. */
  const risk = (key: number, own: [number, number][] = []) => (bad.get(key) ?? []).map((i) => s.cells[i]!).find((b) => cellK(b) >= 3 && trust(b) >= 0.5 && ruleOf(b).every(([f, v]) => (own.find(([g]) => g === f)?.[1] ?? x[f]) === v));
  /** Venter han seg at handlingen slår av noe av det som må stå på (eller på noe som må være av)? */
  const breaks = (a: number, keep: [number, number][]) => { const key = keyOf(a, aimed(s, a, x)); return keep.some(([f, v]) => (by.get(f * 2 + 1 - v) ?? []).some((i) => { const b = s.cells[i]!; return cellKey(b) === key && cellK(b) >= 3 && trust(b) >= 0.5 && fits(b, x); })); };
  const want = (e: number, depth = 0, keep: [number, number][] = []): Thought | null => {
    const slot = keep.length ? `${e}|${keep.map(([f, v]) => f * 2 + v).sort((p, q) => p - q).join(",")}` : e, known = memo.get(slot); if (known !== undefined) return known;
    if (depth > 7 || busy[e]) return null;
    busy[e] = 1; let best: Thought | null = null;
    for (const ci of by.get(e) ?? []) {
      const c = s.cells[ci]!, a = cellA(c), steps = a < NM ? 1 : size.get(a); if (cellK(c) < 1 || !steps) continue;
      const own = ruleOf(c), unmet = own.filter(([f, v]) => x[f] !== v);
      if (!unmet.length && keep.length && breaks(a, keep)) continue;
      // Det som alt er på plass for denne cellen, skal det neste leddet ikke rive ned i samme slengen. (Å gå bort for å hente noe og komme tilbake er noe annet – det er flere ledd.)
      const hold = unmet.length && own.length > unmet.length ? own.filter(([f, v]) => x[f] === v) : []; let p = trust(c) * 0.98 ** (steps - 1) * (a === undo && !unmet.length ? 0.4 : 1), first: Thought | null = null, can = true;
      for (const [f, v] of unmet) { const sub = want(f * 2 + v, depth + 1, hold); if (!sub) { can = false; break; } p *= sub.p * 0.9; if (!first || sub.chain.length > first.chain.length) first = sub; }
      if (!can) continue;
      let cand: Thought = first ? { a: first.a, p, chain: [e, ...first.chain], last: a, miss: unmet.length } : { a, p, chain: [e], last: a, miss: 0 };
      // Kan han gjøre det nå, men venter seg at det samtidig fører til noe kroppen ikke vil (en lang vei, å miste det han bærer)?
      // Da ordner han først det som skal til for å slippe – og gjør det likevel bare når han ikke finner noen annen råd.
      const b = RISK.has(e) ? undefined : risk(cellKey(c), own);
      if (b) { const out = first ? undefined : ruleOf(b).find(([f, v]) => !own.some(([g, u]) => g === f && u === v)), sub = out ? want(out[0] * 2 + (1 - out[1]), depth + 1, keep) : null; cand = sub ? { a: sub.a, p: p * sub.p * 0.9, chain: [e, ...sub.chain], last: a, miss: 1 } : { ...cand, p: cand.p * 0.3 }; }
      if (!best || cand.p > best.p) best = cand;
    }
    busy[e] = 0; memo.set(slot, best); return best;
  };
  return { want, harm: (a: number) => !!risk(keyOf(a, aimed(s, a, x))) };
}
/** Hva han ville gjort for å få `event` til å skje fra situasjonen `x` – for å se hva han har forstått. */
export const thinks = (s: AlfState, x: Uint8Array, event: number): Thought | null => (open(x, event) ? thinker(s, x).want(event) : null);

// ─── Det han oppdager ────────────────────────────────────────────────────────────────────────────────────────
const not = (clause: string) => clause.replace(/^(\S+ \S+)( |$)/, "$1 ikke lenger$2");
const happens = (e: number) => (e & 1 ? FEEL[e >> 1]![1] : not(FEEL[e >> 1]![1]));
const wish = (e: number) => FEEL[e >> 1]![e & 1 ? 2 : 3] || (e & 1 ? `få til at ${FEEL[e >> 1]![1]}` : `få slutt på at ${FEEL[e >> 1]![1]}`);
const GOES = ["går hjemover", "går mot et funnsted", "går mot en byggeplass", "går mot et byggverk", "går innover i skogen", "går tilbake dit han kom fra", "går mot helten", "går ut i det blå"];
/** En handling sagt med ord: en muskel («tar»), en rettet muskel («går mot et funnsted») eller en ferdighet («tar, så setter ned»). */
function say(s: Skills, a: number, g = 8): string {
  if (a === M.go && g !== 8) return g === 9 ? "går mot en bærbusk" : GOES[g]!;
  const m = a < NM ? [a] : unfold(s, [a]), words = m.slice(0, 6).map((i) => DOES[i]!).join(", så ") + (m.length > 6 ? " …" : "");
  return g !== 8 ? `${words} mens ${FEEL[lookOf(g)]![1]}` : words;
}
/**
 * Han har gjort noe (brukt en muskel, eller en hel ferdighet): `x0` var det han sanset før, `x1` etter. Alt som ble
 * annerledes, er noe som «skjedde». Cellene som ventet på noe, får vite om det skjedde. Skjedde det noe ingen celle ventet
 * på, gror det en ny.
 */
function observe(s: AlfState, a: number, x0: Uint8Array, x1: Uint8Array, just: number, out: AlfEvent[], opt: AlfOpt): number[] {
  const ev: number[] = [], g = aimed(s, a, x0), key = keyOf(a, g);
  for (let f = 0; f < NF; f++) { if (PASSIVE.has(f)) continue; if (tr(f)) { if ((just >> (f - TR)) & 1) ev.push(f * 2 + 1); } else if (x0[f] !== x1[f]) ev.push(f * 2 + x1[f]!); }
  if (opt.learn === false) return ev;
  const waiting = new Set<number>();
  for (let i = 0; i < s.cells.length; i++) { const c = s.cells[i]!; if (cellKey(c) !== key) continue; const e = cellE(c); waiting.add(e); if (open(x0, e)) s.cells[i] = touch(c, x0, ev.includes(e)); }
  for (const e of ev) {
    if (waiting.has(e)) continue;
    // Er hodet fullt, må den cellen som er minst verdt, vike plassen: en som sjelden slår til og har lite å vise til.
    // De nyeste rører han ikke – de har ikke rukket å vise hva de er verdt. Slik er det alltid rom for å lære noe nytt.
    if (s.cells.length >= MAX_CELLS) { let at = 0, least = Infinity; for (let i = 0; i < s.cells.length - NEWEST; i++) { const v = worth(s.cells[i]!); if (v < least) { least = v; at = i; } } s.cells.splice(at, 1); }
    let c = chr(a) + chr(g) + chr(e >> 1) + chr(e & 1) + "0101" + "10"; for (let i = 0; i < NF; i++) c += x0[i] ? "1" : "0"; c += "0".repeat(PACKED) + "0101";
    const fresh = !s.cells.some((q) => cellE(q) === e); s.cells.push(c); s.found++; s.sprout++; s.joy = round2(Math.min(1, s.joy + 0.08)); out.push({ type: "found", cells: s.cells.length });
    // Dagboka får det første han oppdager, og siden det som er helt nytt – men ikke mer enn én gang i blant.
    const last = [...s.diary].reverse().find((d) => d.text.startsWith("Alf oppdaget"));
    if (fresh && !BAD.has(e) && (s.found <= 6 || !last || s.tick - last.tick > 150)) note(s, `Alf oppdaget noe: når han ${say(s, a, a === M.go ? g : 8)}, hender det at ${happens(e)}.`);
  }
  return ev;
}

// ─── Målene han setter seg selv ──────────────────────────────────────────────────────────────────────────────
/** Det kroppen og driftene ber om akkurat nå. Resten av det han vil, kommer fra ham selv. */
function urge(s: AlfState, e: number): number {
  if (BAD.has(e)) return -1;
  const f = e >> 1, up = e & 1;
  if (f === F.hungry && !up) return s.hunger / 50;
  if (f === F.starving && !up) return 2;
  if (f === F.sleepy && !up) return 1.5;
  if (f === F.weak && !up) return 1.5;
  if (f === F.fresh && up) return (75 - s.energy) / 30;
  if (f === F.ate) return s.hunger >= 25 ? s.hunger / 50 : 0;
  if (f === F.rested) return s.sleep >= 30 ? s.sleep / 40 : 0;
  if (f === F.grew) return 1.3 * s.drive[0]! * s.itch[0]!;
  if (f === F.sound) return 0.9 * s.drive[1]! * s.itch[1]!;
  if (f === F.greeted) return 1.2 * s.drive[2]! * s.itch[2]!;
  return 0;
}
/** Kan han det? Minst åtte forsøk, og det lykkes nesten hver gang. */
const mastered = (s: AlfState, e: number) => s.gt[e]! >= 8 && s.gf[e]! >= 85;
/**
 * Han velger hva han vil blant det han har sett at han kan få til å skje – og som han kan tenke seg en vei til.
 * Mest frister det kroppen og driftene ber om, det han er i ferd med å bli flinkere (eller dårligere) til, det som er nytt,
 * og det han liker fra fødselen av. Det han kan til fingerspissene, kjeder ham. Av og til vil han ingenting og bare leker.
 */
function pickAim(s: AlfState, x: Uint8Array, want: (e: number) => Thought | null, rnd: () => number) {
  const seen = new Uint8Array(NE); for (const c of s.cells) if (cellK(c) >= 1) seen[cellE(c)] = 1;
  const list: [number, number][] = [];
  for (let e = 0; e < NE; e++) {
    if (!seen[e] || !open(x, e)) continue;
    const body = urge(s, e); if (body < 0) continue;
    const way = want(e); if (!way || way.p < 0.03) continue;
    const tries = s.gt[e]!, fast = s.gf[e]! / 100, slow = s.gs[e]! / 100, moving = Math.max(0, Math.abs(fast - slow) - 0.2);
    // Også det kroppen og driftene ber om, slipper taket når han gang på gang ikke får det til.
    let v = 2 * moving + (tries < 3 ? 0.35 : 0) + (s.temper[e] ?? 0) + body * (tries >= 4 ? 0.3 + 0.7 * fast : 1) + 0.2 * way.p + (s.idea === e ? 1 : 0);
    // Det han ikke lenger blir bedre til – enten han kan det godt eller bare sånn passe – kjeder ham. Det han aldri får til, enda mer.
    if (tries >= 8 && !moving) v -= 0.35; if (tries >= 6 && fast <= 0.08 && slow <= 0.1) v -= 0.25;
    list.push([e, v]);
  }
  const none = 0.1 + (s.cells.length < 12 ? 0.5 : 0), z = list.map(([, v]) => Math.exp(clamp(v / 0.15, -30, 30))), total = z.reduce((a, b) => a + b, Math.exp(none / 0.15));
  let pick = rnd() * total, e = -1;
  for (let i = 0; i < z.length; i++) { pick -= z[i]!; if (pick <= 0) { e = list[i]![0]; break; } }
  // Ingenting frister mest: da leker han med musklene – eller, når han har levd en stund, med noe han kan fra før.
  if (e < 0 && list.length && rnd() > Math.max(0.15, 1 - s.cells.length / 60)) e = list[Math.floor(rnd() * list.length)]![0];
  if (e < 0) return;
  s.aim = { e, t: s.tick, n: 0, did: "", seen: [] }; if (s.idea === e) s.idea = -1;
}
/** Målet er nådd eller oppgitt. Han husker hvordan det gikk – det er det som avgjør hva han får lyst til siden. */
function endAim(s: AlfState, won: boolean, out: AlfEvent[]) {
  const aim = s.aim!, e = aim.e, first = won && s.gw[e] === 0, could = mastered(s, e), o = won ? 100 : 0;
  s.gt[e] = Math.min(9999, s.gt[e]! + 1); if (won) s.gw[e] = Math.min(9999, s.gw[e]! + 1);
  s.gf[e] = round2(s.gf[e]! + 0.2 * (o - s.gf[e]!)); s.gs[e] = round2(s.gs[e]! + 0.05 * (o - s.gs[e]!));
  if (s.eps < 60 && won) s.then++;
  s.eps++; s.now = round3(s.now + 0.05 * ((won ? 1 : 0) - s.now)); s.joy = round2(clamp(s.joy + (first ? 0.4 : won ? 0.15 : -0.02)));
  if (won && aim.did.length >= 2) { s.traces.push(aim.did); if (s.traces.length > TRACES) s.traces.shift(); }
  if (first && aim.n >= 2) note(s, `Alf ville ${wish(e)} – og klarte det for første gang.`);
  else if (!could && mastered(s, e) && s.gs[e]! < 75) note(s, `Nå kan Alf ${wish(e)} når han vil.`);
  out.push({ type: "aim", won }); s.aim = null;
}
/** Lek: han bruker en muskel han har prøvd lite akkurat her – eller en ferdighet han nettopp har satt sammen og ikke kjenner ennå. Det han venter seg vondt av, lar han helst være. */
function play(s: AlfState, x: Uint8Array, harm: (a: number) => boolean, rnd: () => number): number {
  const untried = s.skills.filter((k) => k.used < 3 && !harm(k.id));
  if (untried.length && rnd() < 0.4) return untried[Math.floor(rnd() * untried.length)]!.id;
  const base = situation(x) * NM, wgt = MUSCLES.map((_, m) => (0.02 + 1 / (1 + num64(s.tried, base + m)) ** 1.5) * (harm(m) ? 0.1 : 1)); let pick = rnd() * wgt.reduce((a, b) => a + b, 0);
  for (let m = 0; m < NM; m++) { pick -= wgt[m]!; if (pick <= 0) return m; }
  return NM - 1;
}

// ─── Søvnen: det han har gjort, blir til noe han kan ────────────────────────────────────────────────────────
/**
 * Han går gjennom rekkene som førte fram da han nådde et mål. En avslutning som går igjen i minst fire av dem, blir en
 * ferdighet: en ny handling han kan bruke som én – også inni neste ferdighet han setter sammen.
 */
function chunk(s: AlfState): number[] | null {
  const count = new Map<string, number>(), have = new Set(s.skills.map((k) => k.seq.map(chr).join(""))), ids = (sub: string) => [...sub].map((_, i) => num64(sub, i));
  for (const t of s.traces) for (let n = 2; n <= Math.min(4, t.length); n++) { const sub = t.slice(-n); if (new Set(sub).size >= 2) count.set(sub, (count.get(sub) ?? 0) + 1); }
  let best = "", score = 0; const alive = (sub: string) => ids(sub).every((a) => a < NM || s.skills.some((k) => k.id === a));
  for (const [sub, c] of count) { const v = (c - 2) * sub.length; if (c >= 4 && v > score && !have.has(sub) && alive(sub) && unfold(s, ids(sub)).length <= 14) { best = sub; score = v; } }
  if (!best) return null;
  let id = NM; while (s.skills.some((k) => k.id === id)) id++;
  if (id >= NM + MAX_SKILLS) return null;
  const seq = ids(best); s.skills.push({ id, seq, used: 0, born: s.tick });
  s.traces = s.traces.map((t) => t.split(best).join(chr(id)));
  return seq;
}
const DREAM: Record<Act, string> = { rest: "å sove", eat: "søte bær", roam: "en lang tur", gather: "noe han fant", build: "byggverket sitt", sing: "sangen sin", greet: "at noen hilste på ham" };
/**
 * Drøm. Noen ganger setter han sammen en ferdighet av det som har lyktes. Andre ganger tenker han seg tilbake til et sted
 * han husker, og kommer på hvordan noe han sjelden har prøvd, kunne gått – en idé han får lyst til å prøve når han våkner.
 */
function dream(s: AlfState, rnd: () => number, out: AlfEvent[]) {
  s.dreams++; let good = false; const last = s.traces[s.traces.length - 1], pose = last ? unfold(s, [num64(last, last.length - 1)]).pop() : undefined;
  let act: Act = pose === undefined ? "rest" : POSE[pose]!;
  if (s.traces.length >= 5 && rnd() < 0.3) {
    const seq = chunk(s);
    if (seq) { good = true; const steps = unfold(s, seq); act = POSE[steps[steps.length - 1] ?? 0]!; out.push({ type: "skill", steps: steps.length }); note(s, `Alf satte sammen noe eget i søvne: han ${steps.slice(0, 6).map((i) => DOES[i]!).join(", så ")}.`); }
  } else if (s.mem.length && s.idea < 0 && rnd() < 0.3) {
    const x = unpack(s.mem[Math.floor(rnd() * s.mem.length)]!), { want } = thinker(s, x), rare: number[] = [];
    for (const c of s.cells) { const e = cellE(c); if (cellK(c) >= 1 && s.gt[e]! < 3 && urge(s, e) >= 0 && open(x, e) && !rare.includes(e)) rare.push(e); }
    const e = rare[Math.floor(rnd() * rare.length)], way = e === undefined ? null : want(e);
    if (e !== undefined && way && way.p >= 0.1 && way.chain.length >= 2) {
      s.idea = e; good = true; out.push({ type: "idea" }); const told = [...s.diary].reverse().find((d) => d.text.startsWith("Alf fikk en idé"));
      if (!told || s.tick - told.tick > 400) note(s, `Alf fikk en idé mens han sov: han vil prøve å ${wish(e)}.`);
    }
  }
  out.push({ type: "dream", act, good });
  const told = s.diary[s.diary.length - 1];
  if (!good && act !== "rest" && rnd() < 0.05 && !(told && told.text.startsWith("Alf drømte") && dayOf(told.tick) === dayOf(s.tick))) note(s, `Alf drømte om ${DREAM[act]}.`);
}
/** Ved hver forvandling rydder hjernen: celler som nesten aldri slår til, visner, og ferdigheter han ikke bruker, glemmer han. */
function tidy(s: AlfState): { grew: number; pruned: number } {
  const before = s.cells.length + s.skills.length, used = new Set(s.skills.flatMap((k) => k.seq));
  if (s.skills.length > 16) s.skills = s.skills.filter((k) => k.used >= 5 || used.has(k.id) || s.tick - k.born < 3000);
  const alive = new Set(s.skills.map((k) => k.id));
  s.cells = s.cells.filter((c) => { const a = cellA(c); return (a < NM || alive.has(a)) && !idle(c, 24, 0.08); });
  s.traces = s.traces.filter((t) => [...t].every((_, i) => num64(t, i) < NM || alive.has(num64(t, i))));
  const grew = s.sprout; s.sprout = 0;
  return { grew, pruned: before - s.cells.length - s.skills.length };
}
/** Hvor mange nerveceller han har: sansene, musklene, ferdighetene og cellene han har grodd. */
const sizeOf = (s: AlfState) => NF + NM + s.skills.length + s.cells.length;

// ─── Ett steg i livet ────────────────────────────────────────────────────────────────────────────────────────
// Kartet han har i beina: bakken i halvmeters ruter, alt som henger sammen med stien han bor ved. Bare der setter han foten.
// Slik blir han aldri stående bak en bekk han ikke kommer over igjen – og han finner veien rundt når rett fram er stengt.
const GRID = 0.5, TURNS = [0, 0.7, -0.7, 1.4, -1.4];
type Land = { areas: number; x0: number; z0: number; nx: number; nz: number; land: Uint8Array; seen: Int32Array; link: Int32Array; gen: number };
const LANDS = new WeakMap<AlfWorld["walkable"], Land>();
function landOf(w: AlfWorld): Land {
  const old = LANDS.get(w.walkable); if (old && old.areas === w.areas) return old;
  let ax = Infinity, bx = -Infinity, az = Infinity, bz = -Infinity;
  for (const p of [w.home, ...w.hubs, ...w.sites, ...w.bushes]) { ax = Math.min(ax, p[0]); bx = Math.max(bx, p[0]); az = Math.min(az, p[1]); bz = Math.max(bz, p[1]); }
  const x0 = Math.floor((ax - 40) / GRID), z0 = Math.floor((az - 40) / GRID), nx = Math.ceil((bx + 40) / GRID) - x0 + 1, nz = Math.ceil((bz + 40) / GRID) - z0 + 1;
  // 0 = ukjent, 255 = der går det ikke an å stå, ellers hvilken sammenhengende flekk det er (én per sti-knute som ikke alt er nådd).
  const land = new Uint8Array(nx * nz), free = (c: number) => w.walkable(((c % nx) + x0) * GRID, (Math.floor(c / nx) + z0) * GRID);
  [w.home, ...w.hubs.slice(0, Math.max(1, w.areas))].forEach((p, id) => {
    const i = Math.round(p[0] / GRID) - x0, j = Math.round(p[1] / GRID) - z0, queue: number[] = [];
    for (const [di, dj] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const c = (j + dj!) * nx + i + di!; if (land[c]! > 0 && land[c]! < 255) return; if (!land[c] && free(c)) { land[c] = id + 1; queue.push(c); break; } }
    for (let q = 0; q < queue.length; q++) {
      const c = queue[q]!, ci = c % nx, cj = (c - ci) / nx;
      for (const n of [ci > 0 ? c - 1 : -1, ci < nx - 1 ? c + 1 : -1, cj > 0 ? c - nx : -1, cj < nz - 1 ? c + nx : -1]) if (n >= 0 && !land[n]) { if (free(n)) { land[n] = id + 1; queue.push(n); } else land[n] = 255; }
    }
  });
  const made: Land = { areas: w.areas, x0, z0, nx, nz, land, seen: new Int32Array(nx * nz), link: new Int32Array(nx * nz), gen: 0 };
  LANDS.set(w.walkable, made); return made;
}
const isLand = (m: Land, c: number) => m.land[c]! > 0 && m.land[c]! < 255;
/** Står dette stedet på kartet – er minst ett av de fire hjørnene rundt det trygg grunn? */
function onLand(m: Land, x: number, z: number): boolean {
  const i = Math.floor(x / GRID) - m.x0, j = Math.floor(z / GRID) - m.z0; if (i < 0 || j < 0 || i >= m.nx - 1 || j >= m.nz - 1) return false;
  const c = j * m.nx + i; return isLand(m, c) || isLand(m, c + 1) || isLand(m, c + m.nx) || isLand(m, c + m.nx + 1);
}
/** Ett skritt mot et sted: rett fram, ellers et lite skritt til siden rundt stammer og steiner. */
function hop(w: AlfWorld, m: Land, at: number[], dx: number, dz: number, d: number): boolean {
  const len = Math.min(0.5, d), dir = Math.atan2(dx, dz);
  for (const turn of TURNS) { const x = round2(at[0]! + Math.sin(dir + turn) * len), z = round2(at[1]! + Math.cos(dir + turn) * len); if (w.walkable(x, z) && onLand(m, x, z)) { at[0] = x; at[1] = z; return true; } }
  return false;
}
/** Ett strekk rett mot et punkt, tenkt akkurat slik beina går det. `at` flyttes dit han ender. */
function stride(w: AlfWorld, m: Land, at: number[], tx: number, tz: number): boolean {
  for (let steps = 0; ; steps++) { const dx = tx - at[0]!, dz = tz - at[1]!, d = Math.hypot(dx, dz); if (d < 0.7) return true; if (steps > 600 || !hop(w, m, at, dx, dz, d)) return false; }
}
/** Kommer han fram om han går denne veien fra `from`? */
function passable(w: AlfWorld, from: readonly number[], route: readonly number[]): boolean {
  const m = landOf(w), at = [from[0]!, from[1]!];
  for (let i = 0; i + 1 < route.length; i += 2) if (!stride(w, m, at, route[i]!, route[i + 1]!)) return false;
  return true;
}
/** Veien rundt: over trygg grunn fra der han står til et sted, kortet ned til de få punktene han må svinge ved – hvert strekk prøvd slik beina går det. */
function wayRound(w: AlfWorld, from: readonly number[], to: readonly number[]): number[] | null {
  const m = landOf(w), { nx, nz, x0, z0, land, seen, link } = m, gi = Math.round(to[0]! / GRID) - x0, gj = Math.round(to[1]! / GRID) - z0, goal = gj * nx + gi;
  if (gi < 0 || gj < 0 || gi >= nx || gj >= nz || !isLand(m, goal)) return null;
  const gen = ++m.gen, open: number[][] = [];
  const put = (c: number, g: number, from: number) => { if (seen[c] === gen || land[c] !== land[goal]) return; seen[c] = gen; link[c] = from; const f = g + Math.abs((c % nx) - gi) + Math.abs(Math.floor(c / nx) - gj); (open[f] ??= []).push(c, g); };
  const i0 = Math.floor(from[0]! / GRID) - x0, j0 = Math.floor(from[1]! / GRID) - z0;
  if (i0 >= 0 && j0 >= 0 && i0 < nx - 1 && j0 < nz - 1) for (const c of [j0 * nx + i0, j0 * nx + i0 + 1, (j0 + 1) * nx + i0, (j0 + 1) * nx + i0 + 1]) put(c, 0, -1);
  let found = false;
  for (let f = 0; f < open.length && !found; f++) {
    const q = open[f]; if (!q) continue;
    for (let k = 0; k < q.length; k += 2) { const c = q[k]!, g = q[k + 1]! + 1, ci = c % nx, cj = (c - ci) / nx; if (c === goal) { found = true; break; } if (ci > 0) put(c - 1, g, c); if (ci < nx - 1) put(c + 1, g, c); if (cj > 0) put(c - nx, g, c); if (cj < nz - 1) put(c + nx, g, c); }
  }
  if (!found) return null;
  const cells: number[] = []; for (let c = goal; c >= 0; c = link[c]!) cells.push(c); cells.reverse();
  const px = (k: number) => ((cells[k]! % nx) + x0) * GRID, pz = (k: number) => (Math.floor(cells[k]! / nx) + z0) * GRID, out: number[] = [], at = [from[0]!, from[1]!];
  for (let i = -1; i < cells.length - 1; ) {
    let j = -1;
    // Så langt fram han kan gå i ett strekk – det blir neste sving.
    for (let jump = 64; jump >= 1 && j < 0; jump >>= 1) { const k = Math.min(cells.length - 1, i + jump), probe = [at[0]!, at[1]!]; if (stride(w, m, probe, px(k), pz(k))) { j = k; at[0] = probe[0]!; at[1] = probe[1]!; } }
    if (j < 0) return null;
    out.push(px(j), pz(j)); i = j;
  }
  if (stride(w, m, at, to[0]!, to[1]!)) out.push(to[0]!, to[1]!);
  return out;
}
/** Veien beina hans finner fra et sted til et annet i samme område: rett fram når det går, ellers rundt. Null når det ikke finnes noen vei. */
export function alfWay(w: AlfWorld, from: readonly number[], to: readonly number[]): number[] | null {
  return passable(w, from, to) ? [to[0]!, to[1]!] : wayRound(w, from, to);
}
/** Står han utenfor kartet (det kunne skje før han fikk det i beina), kravler han rett til nærmeste trygge grunn. */
function ashore(s: AlfState, w: AlfWorld, m: Land) {
  const ci = Math.round(s.x / GRID) - m.x0, cj = Math.round(s.z / GRID) - m.z0; let tx = w.home[0], tz = w.home[1], near = Infinity;
  for (let r = 1; r <= 80 && near === Infinity; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di += Math.abs(dj) === r ? 1 : 2 * r) {
    const i = ci + di, j = cj + dj; if (i < 0 || j < 0 || i >= m.nx || j >= m.nz || !isLand(m, j * m.nx + i)) continue;
    const x = (i + m.x0) * GRID, z = (j + m.z0) * GRID, d = Math.hypot(x - s.x, z - s.z); if (d < near) { near = d; tx = x; tz = z; }
  }
  const d = Math.hypot(tx - s.x, tz - s.z), step = Math.min(1, d); if (d < 0.01) return;
  s.x = round2(s.x + ((tx - s.x) / d) * step); s.z = round2(s.z + ((tz - s.z) / d) * step); s.goal = null; s.route = [];
}
function walk(s: AlfState, w: AlfWorld): "going" | "there" | "blocked" {
  if (!s.goal) return "there";
  const m = landOf(w), at = [s.x, s.z];
  // Like mange skritt i hvert steg av livet, så veien han har sett for seg, er veien han går.
  for (let n = Math.max(2, Math.round(((1 + s.gene.legs * 1.6) * TICK_SECONDS) / 0.5)); n > 0; n--) {
    const dx = s.goal[0] - at[0]!, dz = s.goal[1] - at[1]!, d = Math.hypot(dx, dz);
    if (d < 0.7) { if (s.route.length >= 2) { s.goal = [s.route.shift()!, s.route.shift()!]; n++; continue; } s.goal = null; return "there"; }
    if (!hop(w, m, at, dx, dz, d)) { s.goal = null; s.route = []; return "blocked"; }
    const len = Math.min(0.5, d); s.x = at[0]!; s.z = at[1]!; s.life.walk += len; s.energy = clamp(s.energy - len * 0.08, 0, 100);
  }
  return "going";
}
/**
 * Han legger veien til et sted: rett fram – langs stien når det ligger i et annet område – og ellers rundt det som står i veien.
 * Finnes det ingen vei, blir han stående. Bare hjem, til funnstedet og langs stien prøver han uansett (`anyway`).
 */
function headFor(s: AlfState, w: AlfWorld, x: number, z: number, area: number, anyway = false) {
  const to = [round2(x), round2(z)], here = [s.x, s.z], hub = w.hubs[s.area] ?? w.hubs[0]!, far = area !== s.area, direct = far ? [...w.road(s.area, area), ...to] : to;
  let route: number[] | null = passable(w, here, direct) ? direct : null;
  if (!route) { const round = wayRound(w, here, far ? hub : to), all = round && far ? [...round, ...direct] : round; if (all && all.length <= 60 && (!far || passable(w, here, all))) route = all; }
  if (!route && anyway) route = direct;
  if (route) { s.route = route.slice(2); s.goal = [route[0]!, route[1]!]; }
}
/** «Gå» betyr: dit han ser. */
function setOff(s: AlfState, w: AlfWorld, rnd: () => number) {
  const L = s.look, hub = w.hubs[s.area] ?? w.hubs[0]!;
  if (L === 0) headFor(s, w, w.home[0], w.home[1], 0, true);
  else if (L === 1) headFor(s, w, hub[0], hub[1], s.area, true);
  else if (L === 2 || L === 3) { const to = s.area + (L === 2 ? 1 : -1), far = w.hubs[to]; if (far && to >= 0 && to < w.areas) headFor(s, w, far[0], far[1], to, true); }
  else if (L === 4) { if (w.hero) { const d = Math.hypot(s.x - w.hero.x, s.z - w.hero.z) || 1; if (d > 2.6) headFor(s, w, w.hero.x + ((s.x - w.hero.x) / d) * 2, w.hero.z + ((s.z - w.hero.z) / d) * 2, s.area); } }
  else if (L >= 30) { const b = w.bushes[L - 30], turn = rnd() * TAU; if (b) headFor(s, w, b[0] + Math.sin(turn) * 1.3, b[1] + Math.cos(turn) * 1.3, b[2]); }
  else if (L >= 10) { const site = w.sites[L - 10], turn = rnd() * TAU; if (site) headFor(s, w, site[0] + Math.sin(turn) * 1.9, site[1] + Math.cos(turn) * 1.9, site[2]); }
  else { const far = 6 + s.gene.legs * 16; for (let i = 0; i < 6 && !s.goal; i++) { const turn = rnd() * TAU, d = 2 + rnd() * far; headFor(s, w, hub[0] + Math.sin(turn) * d, hub[1] + Math.cos(turn) * d, s.area); } }
}
/** Han setter i gang en muskel. */
function start(s: AlfState, w: AlfWorld, m: number, x: Uint8Array, rnd: () => number) {
  s.just = 0; s.goal = null; s.route = []; s.doing = POSE[m]!; s.last = m; s.run = { m, x: pack(x), t: s.tick, ok: false, d: 0 }; s.left = m === M.rest ? 40 : m === M.go ? 60 : m === M.take ? 2 : 1;
  const at = situation(x) * NM + m; s.tried = s.tried.slice(0, at) + chr(Math.min(63, num64(s.tried, at) + 1)) + s.tried.slice(at + 1);
  if (m === M.left || m === M.right) { const r = ring(s, w); s.look = r[(r.indexOf(s.look) + (m === M.left ? r.length - 1 : 1)) % r.length]!; s.run.ok = r.length > 1; }
  else if (m === M.go && s.energy > 10) setOff(s, w, rnd);
}
/** Hva gjør han nå? Kroppen går foran alt. Ellers: neste ledd i ferdigheten han er i gang med – eller han tenker ut noe som fører mot målet sitt – eller han leker. */
function decide(s: AlfState, w: AlfWorld, rnd: () => number, out: AlfEvent[], opt: AlfOpt) {
  const x = feel(s, w); s.seen = pack(x); let m = -1;
  if (s.sleep >= 92 || s.energy <= 8) { m = M.rest; s.how = 0; s.stack = []; s.n[0]++; }
  else if (s.hunger >= 80 && s.berries >= 1) { m = M.eat; s.how = 0; s.stack = []; s.n[0]++; }
  else if (!s.stack.length) {
    if (s.aim && (s.aim.n >= PATIENCE || s.tick - s.aim.t > 260)) endAim(s, false, out);
    // Har det han ville, ordnet seg av seg selv i mellomtiden, slipper han det uten å telle det som noe han klarte.
    if (s.aim && !open(x, s.aim.e)) s.aim = null;
    const { want, harm } = thinker(s, x); let a = -1;
    if (!s.aim && opt.learn !== false) pickAim(s, x, want, rnd);
    // Mangler det bare én ting før han kan gjøre det han vil, hender det at han prøver likevel – slik blir han kvitt det han har trodd uten grunn.
    if (s.aim && opt.plan !== false) { const way = want(s.aim.e); if (way) a = way.miss === 1 && rnd() < 0.05 && !harm(way.last) ? way.last : way.a; }
    // Står han et sted der det er muskler han knapt har prøvd, blir han lett avledet – det er slik han oppdager nye ting.
    // Har han allerede gjort akkurat dette i akkurat denne situasjonen to ganger for det samme målet, går han i ring. Da prøver han noe annet.
    if (s.aim && a >= 0) { const key = s.seen + chr(a); if (s.aim.seen.filter((k) => k === key).length >= 2) a = -1; else { s.aim.seen.push(key); if (s.aim.seen.length > 24) s.aim.seen.shift(); } }
    const base = situation(x) * NM; let least = 63; for (let i = 0; i < NM; i++) least = Math.min(least, num64(s.tried, base + i));
    if (least < 2 && rnd() < (least ? 0.2 : 0.45)) a = -1;
    s.how = a < 0 ? 2 : 1; if (a < 0) a = play(s, x, harm, rnd);
    s.n[s.how as 1 | 2]++;
    if (s.aim) { s.aim.n++; if (s.aim.did.length < 24) s.aim.did += chr(a); }
    s.mem.push(s.seen); if (s.mem.length > MEMORIES) s.mem.shift();
    if (a >= NM) s.stack.push({ id: a, i: 0, x: s.seen, j: 0 }); else m = a;
  }
  // Er han inne i en ferdighet, er det leddet som står for tur. Et ledd kan selv være en ferdighet.
  for (let guard = 0; m < 0 && guard < 8; guard++) {
    const top = s.stack[s.stack.length - 1], step = top && s.skills.find((k) => k.id === top.id)?.seq[top.i];
    if (step === undefined) break;
    if (step < NM) m = step; else if (s.stack.length < 3) s.stack.push({ id: step, i: 0, x: s.seen, j: 0 }); else break;
  }
  if (m < 0) { s.stack = []; m = M.right; }
  start(s, w, m, x, rnd);
}
/** Muskelen er ferdig. Han ser hva som ble annerledes og lærer av det – også for ferdigheten den var et ledd i. */
function learn(s: AlfState, w: AlfWorld, out: AlfEvent[], opt: AlfOpt) {
  const run = s.run!, x1 = feel(s, w), ev = observe(s, run.m, unpack(run.x), x1, s.just, out, opt);
  if (s.aim && ev.includes(s.aim.e)) endAim(s, true, out);
  // Driftene stilles av det som faktisk skjedde, uansett hvorfor han gjorde det.
  if (s.just & bit(F.grew)) s.itch[0] = round3(s.itch[0]! * 0.8); if (s.just & bit(F.sound)) s.itch[1] = 0; if (s.just & (bit(F.greeted) | bit(F.hailed))) s.itch[2] = 0;
  for (const f of s.stack) f.j |= s.just;
  while (s.stack.length) {
    const top = s.stack[s.stack.length - 1]!, k = s.skills.find((q) => q.id === top.id);
    // Gikk leddet bra, er neste ledd for tur. Gikk det ikke, er hele ferdigheten avbrutt.
    if (run.ok && k && ++top.i < k.seq.length) break;
    s.stack.pop();
    if (k) { if (run.ok) k.used = Math.min(9999, k.used + 1); observe(s, k.id, unpack(top.x), x1, top.j, out, opt); }
  }
  s.run = null; s.goal = null; s.route = [];
}
function finish(s: AlfState, index: number, rnd: () => number, out: AlfEvent[]) {
  const done = s.works[index]!, got = judge(done, s.gene); done.done = true;
  // Ble det bedre enn det beste han har laget, bygger han videre på den stilen. Ellers går han tilbake og prøver noe annet.
  if (got.score >= s.best * 0.97) { s.base = done.style.slice(); s.best = got.score; }
  s.best = round2(s.best * 0.92);
  const style = s.base.map((v) => round2(clamp(v + (rnd() - 0.5) * 0.3))); if (rnd() < 0.35) style[Math.floor(rnd() * style.length)] = round2(rnd());
  s.style = style;
  out.push({ type: "work", pieces: done.kinds.length, height: got.height });
  note(s, `Alf ble ferdig med et byggverk: ${done.kinds.length} biter, ${got.height.toFixed(1).replace(".", ",")} meter høyt.`);
}
/** Han setter ned det han bærer. Står han ved en byggeplass, blir det en bit i byggverket der – eller den første i et nytt. */
function putDown(s: AlfState, w: AlfWorld, rnd: () => number, out: AlfEvent[]) {
  const here = siteAt(s, w); let at = here < 0 ? -1 : s.works.findIndex((k) => k.site === here);
  // Et gammelt, ferdig byggverk som ikke lenger står støtt, viker for et nytt på samme plass.
  if (at >= 0 && s.works[at]!.done && !firm(s, w, s.works[at]!)) { s.works.splice(at, 1); at = -1; note(s, "Det eldste byggverket hans sank tilbake i skogbunnen."); }
  if (here >= 0 && at < 0) {
    // Et nytt byggverk: plassen han har sett seg ut flytter hit, eller et av de fire som står, må vike.
    const empty = s.works.findIndex((k) => !k.kinds.length), old = s.works.findIndex((k) => k.done);
    if (empty >= 0) { s.works[empty]!.site = here; s.works[empty]!.style = s.style.slice(); at = empty; }
    else {
      // Står det fire, må ett vike: det eldste ferdige – og er ingen ferdige, det minste av dem han aldri gjorde ferdig. Slik kan han alltid bygge der han står.
      if (s.works.length >= WORKS) { let out = old, least = 99; if (out < 0) s.works.forEach((k, i) => { if (k.kinds.length < least) { least = k.kinds.length; out = i; } }); const gone = s.works.splice(out, 1)[0]; if (gone?.done) note(s, "Det eldste byggverket hans sank tilbake i skogbunnen."); else if (gone && gone.kinds.length >= 3) note(s, "Et byggverk han aldri gjorde ferdig, sank tilbake i skogbunnen."); }
      at = s.works.push({ seed: (rnd() * 1e9) | 0, style: s.style.slice(), kinds: "", site: here, done: false }) - 1;
    }
  }
  const work = s.works[at];
  if (!work || work.done) { s.carry = -1; s.just |= bit(F.lost); return; }
  for (let i = 0; i < (rnd() < s.gene.arms - 0.3 ? 2 : 1) && work.kinds.length < capOf(s); i++) { work.kinds += String(s.carry); out.push({ type: "piece", work: at, kind: KINDS[s.carry] ?? "stone" }); }
  s.carry = -1; s.energy = clamp(s.energy - 5, 0, 100); s.life.build++; s.joy = round2(Math.min(1, s.joy + 0.1)); s.just |= bit(F.grew);
  const tall = judge(work, s.gene).height; if (tall > s.high + 0.05) { s.high = tall; s.just |= bit(F.record); }
  if (work.kinds.length >= capOf(s)) { finish(s, at, rnd, out); s.just |= bit(F.finished); }
}
function emerge(s: AlfState, rnd: () => number): AlfEvent {
  const share = GENES.map((g) => s.life[SHAPES[g][0]] * SHAPES[g][1]), total = share.reduce((a, b) => a + b, 0) || 1;
  let top: Gene = "legs", most = -9;
  // Kroppen har et budsjett: det han har gjort mest av, vokser – på bekostning av resten. Slik blir han spesialist på sitt eget liv.
  const next = GENES.map((g, i) => clamp(s.gene[g] + 1.1 * (share[i]! / total - 1 / GENES.length) + (rnd() - 0.5) * 0.1, 0.03, 1)), budget = Math.min(3, 1.9 + (s.stage + 1) * 0.06), sum = next.reduce((a, b) => a + b, 0);
  GENES.forEach((g, i) => { const to = round2(clamp((next[i]! * budget) / sum, 0.03, 1)); if (to - s.gene[g] > most) { most = to - s.gene[g]; top = g; } s.gene[g] = to; });
  s.growth = Math.max(0, s.growth - needOf(s.stage)); s.stage++; s.hue = round2((s.hue + (rnd() - 0.5) * 0.12 + 1) % 1); for (const k of Object.keys(s.life) as Tally[]) s.life[k] = 0;
  note(s, `Alf kom ut av puppen for ${s.stage}. gang. Han har fått ${SHAPES[top][2]}.`);
  return { type: "stage", gene: top };
}

/** Ett steg. Endrer `s` og forteller hva som skjedde, så skogen kan vise det. */
export function tick(s: AlfState, w: AlfWorld, opt: AlfOpt = {}): AlfEvent[] {
  const out: AlfEvent[] = [], rnd = dice(s);
  s.tick++;
  const fresh = Math.floor(w.food / COINS_PER_BERRY) - s.taken;
  // Stjernestøv fra sjakken: det metter ikke, men det får ham til å vokse.
  if (fresh > 0) { s.taken += fresh; s.growth = Math.min(99, s.growth + fresh); out.push({ type: "berries", n: fresh }); }
  // Bærene vokser ut igjen, enten han ser det eller ikke.
  if (s.bush.length !== w.bushes.length) s.bush = w.bushes.map((_, i) => ripe(s, i));
  for (let i = 0; i < s.bush.length; i++) s.bush[i] = round3(Math.min(RIPE, s.bush[i]! + REGROW));
  s.hunger = clamp(s.hunger + 0.45, 0, 100); s.sleep = clamp(s.sleep + (w.night ? 1.1 : 0.6), 0, 100); s.energy = clamp(s.energy - (s.hunger >= 90 ? 0.6 : 0.25), 0, 100); s.joy = round2(s.joy * 0.97); if (w.night) s.life.night += 0.2;
  if (s.cocoon > 0) {
    s.cocoon--; s.sleep = clamp(s.sleep - 6, 0, 100); s.energy = clamp(s.energy + 2, 0, 100); if (s.aim) s.aim.t++;
    if (!s.cocoon) {
      out.push(emerge(s, rnd));
      // Hjernen rydder mens kroppen forvandles: det som aldri slår til, visner.
      const g = tidy(s); out.push({ type: "brain", ...g, cells: sizeOf(s) });
      note(s, `Hjernen hans har ${sizeOf(s)} nerveceller nå: ${g.grew} nye siden sist${g.pruned ? `, ${g.pruned} visnet` : ""}.`);
    }
    return out;
  }
  for (let i = 0; i < 3; i++) s.itch[i] = round3(Math.min(1, s.itch[i]! + 0.004));
  // Har han fått nok stjernestøv, spinner han seg inn – så snart han ikke er midt i noe.
  if (!s.run && !s.stack.length && s.growth >= needOf(s.stage)) { s.cocoon = 16; s.carry = -1; s.just = bit(F.cocoon); out.push({ type: "cocoon" }); note(s, "Alf spant seg inn i en puppe."); return out; }
  // Står han utenfor kartet han har i beina, kravler han inn på trygg grunn igjen.
  const ground = landOf(w); if (!w.walkable(s.x, s.z) || !onLand(ground, s.x, s.z)) ashore(s, w, ground);
  if (!s.run) decide(s, w, rnd, out, opt);
  const run = s.run!, m = run.m, px = s.x, pz = s.z, way = walk(s, w), here = Math.min(w.areas - 1, w.areaOf(s.x, s.z)); let done = true;
  s.left--; run.d = round2(run.d + Math.hypot(s.x - px, s.z - pz));
  if (here !== s.area) { s.area = here; s.life.far++; }
  if (m === M.rest) {
    // Hvile: der han står. Hjemme hviler han best. Sover han, drømmer han.
    const home = Math.hypot(w.home[0] - s.x, w.home[1] - s.z) < 4, rested = () => s.sleep < 8 && s.energy > 55;
    s.energy = clamp(s.energy + (home ? 6 : 4) * (s.hunger >= 100 ? 0.5 : 1) * (1 + s.gene.round * 0.6), 0, 100); s.sleep = clamp(s.sleep - 9, 0, 100); s.life.rest++; run.ok = true;
    if (s.sleep >= 8 && s.tick % 2 === 0 && opt.dream !== false && opt.learn !== false) dream(s, rnd, out);
    done = s.left <= 0 || rested() || (s.hunger >= 85 && s.berries >= 1 && s.sleep < 60);
    if (done && rested() && s.tick - run.t >= 3) s.just |= bit(F.rested);
  } else if (m === M.go) { done = way !== "going" || s.left <= 0; run.ok = run.d >= 1; if (done && run.d >= 45) s.just |= bit(F.far); }
  else if (m === M.take) {
    done = s.left <= 0; const hub = w.hubs[s.area] ?? w.hubs[0]!, bush = bushAt(s, w);
    // Ved en busk med bær plukker han et bær i sekken. Ved et funnsted tar han noe å bygge med.
    if (done && bush >= 0 && s.berries < POUCH) { s.bush[bush] = round3(ripe(s, bush) - 1); s.berries++; run.ok = true; out.push({ type: "pick", bush }); }
    else if (done && s.carry < 0 && s.energy > 5 && Math.hypot(hub[0] - s.x, hub[1] - s.z) < 3) { const list = FINDS[s.area] ?? FINDS[0]!; s.carry = rnd() < s.gene.glow * 0.5 ? 4 : list[Math.floor(rnd() * list.length)]!; s.energy = clamp(s.energy - 3, 0, 100); run.ok = true; }
  } else if (m === M.put) { if (s.carry >= 0) { putDown(s, w, rnd, out); run.ok = true; } }
  else if (m === M.eat) {
    if (s.berries >= 1 && s.hunger > 15) { s.berries--; s.hunger = clamp(s.hunger - 34, 0, 100); s.energy = clamp(s.energy + 8 + s.gene.tail * 10, 0, 100); s.life.eat++; s.just |= bit(F.ate); run.ok = true; out.push({ type: "eat" }); }
  } else if (m === M.sound) {
    // Lyd: han endrer litt på sangen sin, og beholder det nye når han selv liker det minst like godt.
    const next = s.song.slice(), r = rnd(), at = Math.floor(rnd() * next.length), up = rnd() < 0.5 ? 1 : -1;
    if (r < 0.5) next[at] = clamp(next[at]! + up * (rnd() < 0.7 ? 1 : 2), 0, 9); else if (r < 0.8 && next.length < songMax(s)) next.splice(at + 1, 0, clamp(next[at]! + up, 0, 9)); else if (r < 0.9 && next.length > 3) next.splice(at, 1); else if (next.length + 2 <= songMax(s)) next.push(next[0]!, next[1]!); else next[at] = Math.floor(rnd() * 10);
    const was = likes(s.song, s.gene), now = likes(next, s.gene), kept = now >= was; if (kept) s.song = next;
    s.life.sing++; s.energy = clamp(s.energy - 1.5, 0, 100); s.joy = round2(Math.min(1, s.joy + 0.08)); s.just |= bit(F.sound) | (now > was ? bit(F.better) : 0); run.ok = true; out.push({ type: "sing", notes: s.song.slice(), kept });
  } else if (m === M.wave) { if (heroNear(s, w)) { s.bond = round2(Math.min(1, s.bond + 0.01)); s.life.friend++; s.joy = round2(Math.min(1, s.joy + 0.3)); s.just |= bit(F.greeted); run.ok = true; out.push({ type: "greet" }); } }
  if (done) learn(s, w, out, opt);
  return out;
}

/** Tiden som har gått mens ingen så på. Gir antall steg han levde. */
export function wake(s: AlfState, now: number, w: AlfWorld): number {
  const steps = Math.max(0, Math.min(AWAY_CAP, Math.floor((now - s.at) / 1000 / AWAY_SECONDS)));
  for (let i = 0; i < steps; i++) tick(s, { ...w, hero: null });
  s.at = now; return steps;
}
/** Helten hilste på ham. */
export function greeted(s: AlfState) { s.bond = round2(Math.min(1, s.bond + 0.03)); s.joy = round2(Math.min(1, s.joy + 0.5)); s.life.friend += 2; s.just |= bit(F.hailed); s.itch[2] = 0; }

// ─── Det kortet om ham viser ─────────────────────────────────────────────────────────────────────────────────
export type AlfView = {
  day: number; stage: number; mood: "puppe" | "sover" | "sulten" | "trøtt" | "glad" | "rolig"; doing: string; berries: number; growth: number; need: number; works: number; pieces: number; cap: number;
  /** Hjernen som bilde: [x, y, slag (0 sans, 1 egen celle, 2 muskel, 3 ferdighet), hvor mye liv det er i den] og trådene [fra, til, styrke]. */
  net: { cells: number; own: number; links: number; nodes: number[][]; edges: number[][]; senses: string[]; acts: string[] };
  /** Hvor ofte han når målene sine nå, og da han var nyfødt (null til han har hatt 60 mål). */
  now: number; then: number | null; dreams: number; brain: [number, number, number]; body: string; song: number[]; diary: string[];
  /** Hva han vil akkurat nå, hvordan han har tenkt, ferdighetene han har satt sammen, det han tror han har funnet ut, og hvor mye av det han har oppdaget, han kan. */
  aim: string | null; thought: string[]; skills: string[]; theories: string[]; found: number; goals: number; can: number;
};
export function moodOf(s: AlfState): AlfView["mood"] { return s.cocoon > 0 ? "puppe" : s.doing === "rest" && s.sleep > 20 && !s.goal ? "sover" : s.hunger > 75 ? "sulten" : s.sleep > 75 || s.energy < 25 ? "trøtt" : s.joy > 0.45 ? "glad" : "rolig"; }
const TOWARD: Record<number, string> = { 0: "går hjemover", 1: "går mot et funnsted", 2: "går innover i skogen", 3: "går tilbake dit han kom fra", 4: "går mot helten", 5: "er på oppdagelsesferd" };
/** Hva han holder på med, i ord («går mot et funnsted») – billig nok til å spørre om hele tiden. */
export function alfDoing(s: AlfState): string {
  const mood = moodOf(s), m = s.last;
  if (mood === "puppe") return "ligger i puppen"; if (mood === "sover") return "sover";
  if (m === M.go) return s.goal ? (s.look >= 30 ? "går mot en bærbusk" : s.look >= 10 ? (s.carry >= 0 ? "bærer noe til en byggeplass" : "går mot en byggeplass") : TOWARD[s.look] ?? "går") : "blir stående";
  return ["hviler", "ser seg om", "ser seg om", "går", s.look >= 30 ? "plukker bær" : "leter etter noe å bygge med", s.just & bit(F.grew) ? "bygger" : "setter noe fra seg", "spiser bær", "synger", "vinker"][m] ?? "hviler";
}
/** Hjernen slik den kan tegnes: sansene til venstre, musklene og ferdighetene til høyre, og cellene han har grodd i en spiral i midten. */
function brainOf(s: AlfState, x: Uint8Array): AlfView["net"] {
  const right = NM + s.skills.length, at = new Map<number, number>(), nodes: number[][] = [], edges: number[][] = [];
  for (let f = 0; f < NF; f++) nodes.push([0.05, round3((f + 0.5) / NF), 0, x[f]!]);
  for (let m = 0; m < NM; m++) { at.set(m, nodes.length); nodes.push([0.95, round3((m + 0.5) / right), 2, s.last === m ? 1 : 0.3]); }
  s.skills.forEach((k, i) => { at.set(k.id, nodes.length); nodes.push([0.95, round3((NM + i + 0.5) / right), 3, s.stack.some((f) => f.id === k.id) ? 1 : 0.3]); });
  const first = nodes.length, shown = new Set(s.cells.map((_, i) => i).sort((u, v) => cellK(s.cells[v]!) - cellK(s.cells[u]!)).slice(0, 70));
  s.cells.forEach((c, i) => {
    const r = 0.06 + 0.4 * Math.sqrt((i + 0.5) / Math.max(60, s.cells.length)), turn = i * 2.39996, e = cellE(c);
    // En celle lyser når det den venter på, kan skje akkurat nå.
    nodes.push([round3(0.5 + r * 0.5 * Math.cos(turn)), round3(0.5 + r * Math.sin(turn)), 1, open(x, e) && fits(c, x) ? round2(trust(c)) : 0]);
    if (!shown.has(i)) return;
    const from = at.get(cellA(c)); if (from !== undefined) edges.push([from, first + i, round2(0.3 + trust(c))]);
    edges.push([first + i, e >> 1, e & 1 ? 0.8 : -0.8]);
    // Regelen: gul tråd fra en sans som må være på, blå fra en som må være av.
    for (const [f, v] of ruleOf(c)) edges.push([f, first + i, v ? 1.6 : -1.6]);
  });
  return { cells: sizeOf(s), own: s.cells.length + s.skills.length, links: s.cells.length * NF + s.skills.reduce((n, k) => n + k.seq.length, 0), nodes, edges, senses: [...SENSES], acts: [...MUSCLES, ...s.skills.map((_, i) => `ferdighet ${i + 1}`)] };
}
/** Det en celle har lært, sagt med ord: «Når han tar mens han er ved et funnsted: han bærer noe.» */
function theoryOf(s: AlfState, c: string): string {
  const a = cellA(c), g = cellG(c), told = a === M.go ? g : 8, rule = ruleOf(c).filter(([f]) => told === 8 || f !== lookOf(g)).sort((u, v) => v[1] - u[1]).slice(0, 2).map(([f, v], i) => (v ? FEEL[f]![1] : FEEL[f]![1].replace(/^(\S+) /, "$1 ikke ")).replace(i ? /^han / : /^$/, ""));
  return `Når han ${say(s, a, told)}${rule.length ? ` mens ${rule.join(" og ")}` : ""}: ${happens(cellE(c))}.`;
}
export function alfView(s: AlfState): AlfView {
  const total = Math.max(1, s.n[0] + s.n[1] + s.n[2]), strong = [...GENES].sort((a, b) => s.gene[b] - s.gene[a]).slice(0, 2).map((g) => SHAPES[g][2].replace(/^(en |et )/, ""));
  const x = unpack(s.seen), built = s.works.filter((w) => w.kinds.length), unfinished = built.filter((w) => !w.done), current = unfinished[unfinished.length - 1];
  const way = s.aim && open(x, s.aim.e) ? thinker(s, x).want(s.aim.e) : null, thought: string[] = [];
  if (s.aim) {
    if (way) { way.chain.slice(1).forEach((e) => thought.push(`Da må han først ${wish(e)}.`)); thought.push(`Derfor: han ${say(s, way.a, way.a === M.go ? gaze(x) : 8)}.`); }
    else thought.push("Han vet ikke hvordan ennå, så han prøver seg fram.");
  }
  // Det han er sikrest på, og som det trengs noe for – det er det nærmeste han kommer å ha funnet ut noe.
  const sure = s.cells.filter((c) => cellK(c) >= 4 && trust(c) >= 0.7 && ruleOf(c).length > 0 && !BAD.has(cellE(c))).sort((u, v) => ruleOf(v).length - ruleOf(u).length || cellK(v) - cellK(u));
  const known = new Set<number>(); for (const c of s.cells) if (cellK(c) >= 1 && urge(s, cellE(c)) >= 0) known.add(cellE(c));
  return {
    day: dayOf(s.tick), stage: s.stage, mood: moodOf(s), doing: alfDoing(s), berries: s.berries, growth: s.growth, need: needOf(s.stage),
    works: built.length, pieces: current?.kinds.length ?? 0, cap: capOf(s), net: brainOf(s, x), now: s.now, then: s.eps >= 60 ? round2(s.then / 60) : null, dreams: s.dreams,
    brain: [Math.round((s.n[0] / total) * 100), Math.round((s.n[1] / total) * 100), Math.round((s.n[2] / total) * 100)], body: strong.join(" og "), song: s.song.slice(), diary: s.diary.slice(-6).reverse().map((d) => `Dag ${dayOf(d.tick)}: ${d.text}`),
    aim: s.aim ? wish(s.aim.e) : null, thought, skills: [...s.skills].sort((u, v) => v.used - u.used).slice(0, 5).map((k) => `${say(s, k.id)} (brukt ${k.used} ${k.used === 1 ? "gang" : "ganger"})`),
    theories: sure.slice(0, 5).map((c) => theoryOf(s, c)), found: s.found, goals: known.size, can: [...known].filter((e) => mastered(s, e)).length,
  };
}

/** Det som er lagret, eller null når det ikke er en Alf vi kjenner igjen (da blir det født en ny). */
export function alfOf(raw: unknown, sites: number): AlfState | null {
  const a = raw as AlfState | undefined, num = (v: unknown, lo: number, hi: number) => typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi, int = (v: unknown, lo: number, hi: number) => Number.isInteger(v) && num(v, lo, hi), list = (v: unknown, n: number, lo: number, hi: number) => Array.isArray(v) && v.length === n && v.every((x) => num(x, lo, hi));
  const text = (v: unknown, n: number): v is string => typeof v === "string" && v.length === n && /^[\w-]*$/.test(v), bits = (1 << (TE - TR)) - 1;
  if (!a || typeof a !== "object") return null;
  // En Alf fra før han fikk muskler og egne mål beholder kroppen, byggverkene, sangen og dagboka – og får en nyfødt hjerne.
  const first = (a.v as number) === 1 || (a.v as number) === 2;
  if (first) {
    const old = a as unknown as Record<string, unknown>; for (const k of ["q", "k", "habits", "cells", "from", "to", "w", "seen", "rbar", "r0", "picks", "mem", "plan", "last", "streak", "temper", "n", "dreams"]) delete old[k];
    if (!int(a.seed, -2147483648, 2147483647) || !Array.isArray(a.diary) || !Array.isArray(a.works) || !a.gene) return null;
    Object.assign(a, mind(dice(a)), { goal: null, route: [], doing: "rest", left: 0 });
    try { a.high = Math.max(0, ...a.works.map((w) => judge(w, a.gene).height)); } catch { return null; }
    note(a, "Alf fikk en ny og større hjerne. Nå må han finne ut av alt selv – helt fra musklene.");
  }
  // En Alf fra før bærbuskene beholder alt han har lært: cellene og alt han teller per hendelse, får plass til de to nye sansene
  // (å se mot bær og å stå ved en busk – de har aldri vært på). Stjernebærene han hadde spart, blir til stjernestøv, og han får
  // tre bær i sekken å begynne med.
  if (first || (a.v as number) === 3) {
    if (!num(a.berries, 0, 1e6) || !num(a.growth, 0, 99) || !Array.isArray(a.diary)) return null;
    if (!first) {
      const short = 22 + 46, long = short + 46;
      if (!Array.isArray(a.cells) || !a.cells.every((c) => typeof c === "string" && (c.length === short || c.length === long))) return null;
      a.cells = a.cells.map((c) => c.slice(0, 56) + "00" + c.slice(56, short) + (c.length === long ? c.slice(short) + "00" : ""));
      for (const k of ["gt", "gw", "gf", "gs", "temper"] as const) { const v: unknown = a[k]; if (!Array.isArray(v) || v.length !== 92) return null; v.push(0, 0, 0, 0); }
      if (a.aim && typeof a.aim === "object") a.aim.seen = [];
    }
    Object.assign(a, { v: 4, growth: Math.min(99, a.growth + a.berries), berries: 3, bush: [] });
    note(a, "Det har begynt å vokse bær på buskene i skogen.");
  }
  if (a.v !== 4) return null;
  const skill = (id: unknown) => Array.isArray(a.skills) && a.skills.some((k) => !!k && k.id === id);
  const ok = int(a.seed, -2147483648, 2147483647) && num(a.tick, 0, 1e9) && num(a.at, 0, 1e14) && [a.energy, a.hunger, a.sleep].every((v) => num(v, 0, 100)) && num(a.joy, 0, 1) && int(a.berries, 0, POUCH) && num(a.taken, -1e9, 1e9) && num(a.growth, 0, 99) && num(a.stage, 0, 9999) && num(a.cocoon, 0, 99)
    && !!a.gene && GENES.every((g) => num(a.gene[g], 0, 1)) && num(a.hue, 0, 1) && list(a.temper, NE, -1, 1) && list(a.drive, 3, 0, 1) && list(a.itch, 3, 0, 1) && !!a.life && (Object.keys(SHAPES) as Gene[]).every((g) => num(a.life[SHAPES[g][0]], 0, 1e9))
    && num(a.x, -200, 200) && num(a.z, -200, 200) && int(a.area, 0, 3) && (a.goal === null || list(a.goal, 2, -200, 200)) && Array.isArray(a.route) && a.route.length <= 60 && a.route.every((v) => num(v, -200, 200)) && ACTS.includes(a.doing) && num(a.left, -5, 99) && int(a.carry, -1, KINDS.length - 1)
    && (int(a.look, 0, 5) || int(a.look, 10, 9 + sites) || int(a.look, 30, 45)) && Array.isArray(a.bush) && a.bush.length <= 16 && a.bush.every((v) => num(v, 0, RIPE)) && int(a.last, 0, NM - 1) && int(a.just, 0, bits) && int(a.how, 0, 2) && text(a.seen, PACKED)
    && (a.run === null || (!!a.run && int(a.run.m, 0, NM - 1) && text(a.run.x, PACKED) && num(a.run.t, 0, 1e9) && typeof a.run.ok === "boolean" && num(a.run.d, 0, 1e4)))
    && Array.isArray(a.skills) && a.skills.length <= MAX_SKILLS && new Set(a.skills.map((k) => k?.id)).size === a.skills.length
    && a.skills.every((k) => !!k && int(k.id, NM, NM + MAX_SKILLS - 1) && Array.isArray(k.seq) && k.seq.length >= 2 && k.seq.length <= 4 && k.seq.every((q) => int(q, 0, NM - 1) || (q !== k.id && skill(q))) && num(k.used, 0, 9999) && num(k.born, 0, 1e9))
    && Array.isArray(a.stack) && a.stack.length <= 3 && a.stack.every((f) => !!f && int(f.id, NM, NM + MAX_SKILLS - 1) && int(f.i, 0, 3) && text(f.x, PACKED) && int(f.j, 0, bits))
    && Array.isArray(a.cells) && a.cells.length <= MAX_CELLS && a.cells.every((c) => (text(c, CELL) || (text(c, C.off) && num64(c, C.miss) === 0)) && (cellA(c) < NM || skill(cellA(c))) && cellG(c) <= 9 && num64(c, C.sense) < NF && num64(c, C.up) <= 1 && cellK(c) <= cellN(c))
    && (a.aim === null || (!!a.aim && int(a.aim.e, 0, NE - 1) && num(a.aim.t, 0, 1e9) && num(a.aim.n, 0, 999) && typeof a.aim.did === "string" && a.aim.did.length <= 24 && /^[\w-]*$/.test(a.aim.did) && Array.isArray(a.aim.seen) && a.aim.seen.length <= 24 && a.aim.seen.every((k) => text(k, PACKED + 1))))
    && list(a.gt, NE, 0, 9999) && list(a.gw, NE, 0, 9999) && list(a.gf, NE, 0, 100) && list(a.gs, NE, 0, 100)
    && text(a.tried, 64 * NM) && Array.isArray(a.traces) && a.traces.length <= TRACES && a.traces.every((t) => typeof t === "string" && t.length <= 24 && /^[\w-]*$/.test(t)) && Array.isArray(a.mem) && a.mem.length <= MEMORIES && a.mem.every((m) => text(m, PACKED)) && int(a.idea, -1, NE - 1)
    && list(a.n, 3, 0, 1e9) && num(a.now, 0, 1) && int(a.then, 0, 60) && num(a.eps, 0, 1e9) && num(a.dreams, 0, 1e9) && num(a.found, 0, 1e9) && num(a.sprout, 0, 1e9) && num(a.high, 0, 1e4)
    && list(a.style, 8, 0, 1) && list(a.base, 8, 0, 1) && num(a.best, 0, 1e6) && Array.isArray(a.works) && a.works.length <= WORKS && a.works.every((w) => !!w && num(w.seed, -2147483648, 2147483647) && list(w.style, 8, 0, 1) && typeof w.kinds === "string" && /^[0-4]{0,40}$/.test(w.kinds) && int(w.site, 0, sites - 1) && typeof w.done === "boolean")
    && Array.isArray(a.song) && a.song.length >= 3 && a.song.length <= 12 && a.song.every((v) => Number.isInteger(v) && v >= 0 && v <= 9) && Array.isArray(a.diary) && a.diary.length <= DIARY && a.diary.every((d) => !!d && num(d.tick, 0, 1e9) && typeof d.text === "string" && d.text.length <= 160) && num(a.bond, 0, 1);
  return ok ? a : null;
}

/** Hvor han kan sette føttene i den ekte skogen: tørt, slakt, ikke inne i noe, ikke bak en stengt port – og på brua når den er oppe. */
export function alfFooting(g: Ground): { walkable: (x: number, z: number) => boolean; height: (x: number, z: number) => number } {
  const height = (x: number, z: number) => { const f = g.floor(x, z, 6, 0); return f.solid?.id.startsWith("bridge") ? f.y : g.terrain(x, z); };
  return {
    height,
    walkable: (x, z) => {
      const y = height(x, z), bridge = y !== g.terrain(x, z);
      if (y < g.waterAt(x, z) + 0.15 || g.fenced(x, z) || (!bridge && g.slope(x, z).tan > 0.9)) return false;
      const p = g.push(x, z, y, 0.4, 1.2); return Math.hypot(p.x - x, p.z - z) < 0.01;
    },
  };
}
