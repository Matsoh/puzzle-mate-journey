// Alf – et eksperiment som lever i Gaffelskogen. Han er ikke en motstander og ikke en del av reglene i spillet:
// han har en kropp som trenger mat og søvn, en hjerne som lærer vaner av det som faktisk skjer med ham, en kropp
// som forvandles etter livet han har levd, og han bygger og synger etter regler han selv endrer underveis.
// Ingen har tegnet hva han blir til eller hva han bygger – det vokser fram, forskjellig i hver skog.
//
// Ren logikk uten 3D og uten språkmodell: samme frø og samme verden gir samme liv (testet i alf.test.ts).
// Sjakken er maten: hver mynt vunnet ved brettet blir til stjernebær (se `withChessCoins`). Uten bær sover han
// mer og bygger mindre – men han sulter aldri i hjel, og ingenting han har laget går tapt.

import type { Ground } from "./ground";

export const TICK_SECONDS = 1.5;
/** Når ingen ser på, går livet hans saktere: ett steg per to minutter, og aldri mer enn så mange på en gang. */
export const AWAY_SECONDS = 120;
export const AWAY_CAP = 600;
export const COINS_PER_BERRY = 20;
const BERRY_CAP = 40, DIARY = 24, WORKS = 4, TAU = Math.PI * 2;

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

export type AlfState = {
  v: 2; seed: number; tick: number; at: number;
  energy: number; hunger: number; sleep: number; joy: number;
  berries: number; taken: number; growth: number; stage: number; cocoon: number;
  gene: Record<Gene, number>; hue: number; life: Record<Tally, number>;
  /** Lynnet han ble født med: hvor godt han liker hver ting i seg selv (plass som i ACTS). Det er derfor to Alfer aldri lever likt. */
  temper: number[];
  x: number; z: number; area: number; goal: [number, number] | null; route: number[]; doing: Act; left: number; carry: number;
  /** Det han holder på med: handlingen, hva han sanset da han valgte (x), hva han kunne velge mellom (m, som biter) og hvordan han hadde det. */
  plan: { a: number; x: number[]; m: number; w: number; bonus: number; t: number } | null;
  /** Det forrige han gjorde, og hvor mange ganger på rad: det samme om og om igjen blir kjedelig. */
  last: number; streak: number;
  /** Hjernen: nerveceller og koblingene mellom dem (fra, til, styrke). De ti første cellene er sansene, de sju neste handlingene, resten har han grodd selv. */
  cells: number; from: number[]; to: number[]; w: number[];
  /** Det han sist sanset, hvor godt valgene hans pleier å gå nå (rbar) og gikk da han var nyfødt (r0, de 200 første), og hvor mange valg han har tatt. */
  seen: number[]; rbar: number; r0: number; picks: number;
  /** Minner han spiller om igjen når han sover, og hvor mange drømmer han har hatt. */
  mem: { x: string; a: number; m: number; r: number }[]; dreams: number;
  /** Hvor ofte instinktet, en sikker vane eller prøving har bestemt. */
  n: [number, number, number];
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
  /** Veien mellom to områder, som x,z,x,z … */
  road: (from: number, to: number) => number[];
  walkable: (x: number, z: number) => boolean;
  /** Hvilket område et sted ligger i (0–3). */
  areaOf: (x: number, z: number) => number;
  hero: { x: number; z: number } | null;
  night: boolean;
};
export type AlfEvent =
  | { type: "berries"; n: number } | { type: "eat" } | { type: "piece"; work: number; kind: Kind } | { type: "work"; pieces: number; height: number }
  | { type: "sing"; notes: number[]; kept: boolean } | { type: "cocoon" } | { type: "stage"; gene: Gene } | { type: "greet" } | { type: "dream"; act: Act; good: boolean } | { type: "brain"; grew: number; pruned: number; cells: number };

const clamp = (v: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
const round2 = (v: number) => Math.round(v * 100) / 100;
/** Tilfeldighet som bor i tilstanden hans, så livet kan spilles om igjen. */
const dice = (s: { seed: number }) => () => { s.seed = (s.seed + 0x6d2b79f5) | 0; let t = s.seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const note = (s: AlfState, text: string) => { s.diary.push({ tick: s.tick, text }); if (s.diary.length > DIARY) s.diary.shift(); };
/** Hva en forvandling ga ham mest av, i ord («lengre bein»). */
export const shapeOf = (g: Gene) => SHAPES[g][2];
export const dayOf = (tick: number) => 1 + Math.floor(tick / 400);
export const needOf = (stage: number) => Math.min(36, 8 + stage * 3);
export const capOf = (s: AlfState) => 20 + Math.round(s.gene.arms * 14);
export const songMax = (s: AlfState) => 4 + Math.round(s.gene.crest * 8);

export function newAlf(seed: number, world: Pick<AlfWorld, "food" | "home">, now: number): AlfState {
  const s: AlfState = {
    v: 2, seed: seed | 0, tick: 0, at: now, energy: 70, hunger: 30, sleep: 10, joy: 0.5, berries: 0, taken: Math.floor(world.food / COINS_PER_BERRY) - 6, growth: 0, stage: 0, cocoon: 0,
    gene: { legs: 0.2, arms: 0.2, crest: 0.2, eyes: 0.2, round: 0.2, glow: 0.1, tail: 0.2, horn: 0.1 }, hue: 0, temper: [], life: { walk: 0, build: 0, sing: 0, friend: 0, rest: 0, night: 0, eat: 0, far: 0 },
    x: world.home[0], z: world.home[1], area: 0, goal: null, route: [], doing: "rest", left: 0, carry: -1, plan: null, last: -1, streak: 0, cells: 0, from: [], to: [], w: [], seen: [0, 0, 0, 0, 0, 0, 0, 0, 0, 1], rbar: 0, r0: 0, picks: 0, mem: [], dreams: 0, n: [0, 0, 0],
    style: [], base: [], best: 0, works: [], song: [0, 2, 4], diary: [], bond: 0,
  };
  const rnd = dice(s);
  wire(s, rnd);
  s.hue = rnd(); s.temper = ACTS.map((_, i) => (i < 2 ? 0 : round2((rnd() - 0.5) * 0.8))); for (const g of GENES) s.gene[g] = round2(clamp(s.gene[g] + (rnd() - 0.5) * 0.16));
  s.style = Array.from({ length: 8 }, () => round2(rnd())); s.base = s.style.slice();
  s.works.push({ seed: (rnd() * 1e9) | 0, style: s.style.slice(), kinds: "", site: 0, done: false });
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

// ─── Ett steg i livet ────────────────────────────────────────────────────────────────────────────────────────
const wellbeing = (s: AlfState) => (s.energy - 0.7 * s.hunger - 0.5 * s.sleep) / 100 + s.joy * 0.3;
const heroNear = (s: AlfState, w: AlfWorld) => !!w.hero && Math.hypot(w.hero.x - s.x, w.hero.z - s.z) < 5 + s.gene.eyes * 8;

// ─── Hjernen: et nett av nerveceller som han selv får til å vokse ───────────────────────────────────────────
// De ti første cellene er sansene, de sju neste er handlingene. Resten har han grodd selv, og hver ny celle kan
// bare lytte til eldre celler – så tanken går én vei, fra sans til handling, gjennom stadig flere lag.
// Ingen har trent nettet: det begynner med svake, tilfeldige koblinger og formes bare av livet hans.
export const SENSES = ["lite energi", "mye energi", "sulten", "trøtt", "bærer noe", "helten er nær", "kveld", "har bær", "glad", "alltid på"] as const;
const NS = SENSES.length, NM = ACTS.length, FIRST = NS + NM, MEMORIES = 48, TEMP = 0.5;
/** Like mange nerveceller som rundormen C. elegans – lenger vokser ikke hjernen hans. */
export const MAX_CELLS = 302, MAX_LINKS = 900;
const round3 = (v: number) => Math.round(v * 1000) / 1000;
export function sense(s: AlfState, w: AlfWorld): number[] {
  return [clamp(1 - s.energy / 50), clamp((s.energy - 50) / 50), s.hunger / 100, s.sleep / 100, s.carry >= 0 ? 1 : 0, heroNear(s, w) ? 1 : 0, w.night ? 1 : 0, clamp(s.berries / 5), clamp(s.joy), 1].map(round2);
}
type Wiring = Pick<AlfState, "cells" | "from" | "to" | "w">;
/** Koblingene ligger i den rekkefølgen tanken går: først inn til de eldste cellene han har grodd, til slutt inn til handlingene. */
function sortLinks(s: Wiring) {
  const key = (t: number) => (t >= FIRST ? t : 1e6 + t), order = s.to.map((_, i) => i).sort((a, b) => key(s.to[a]!) - key(s.to[b]!) || s.from[a]! - s.from[b]!);
  const f = order.map((i) => s.from[i]!), t = order.map((i) => s.to[i]!), w = order.map((i) => s.w[i]!); s.from = f; s.to = t; s.w = w;
}
/** Nye celler: hver lytter til fire av cellene det er mest liv i, og snakker til to–tre handlinger. */
function sprout(s: Wiring, rnd: () => number, n: number): number {
  let grew = 0;
  for (; grew < n && s.cells < MAX_CELLS && s.from.length + 7 <= MAX_LINKS; grew++) {
    const c = s.cells++, pool: number[] = Array.from({ length: c }, (_, i) => (i >= NS && i < FIRST ? 0 : 0.3));
    for (let i = 0; i < s.from.length; i++) pool[s.from[i]!]! += Math.abs(s.w[i]!);
    const pick = () => { let r = rnd() * pool.reduce((a, b) => a + b, 0); for (let i = 0; i < pool.length; i++) { r -= pool[i]!; if (r <= 0 && pool[i]! > 0) { pool[i] = 0; return i; } } return 0; };
    for (let i = 0; i < 4; i++) { s.from.push(pick()); s.to.push(c); s.w.push(round3((rnd() - 0.5) * 0.9)); }
    const first = Math.floor(rnd() * NM), outs = 2 + (rnd() < 0.5 ? 1 : 0);
    for (let i = 0; i < outs; i++) { s.from.push(c); s.to.push(NS + ((first + i * 3) % NM)); s.w.push(round3((rnd() - 0.5) * 0.3)); }
  }
  sortLinks(s); return grew;
}
/** Nyfødt: hver sans har en svak, tilfeldig tråd til hver handling, og seks egne celler. */
function wire(s: Wiring, rnd: () => number) {
  s.cells = FIRST; s.from = []; s.to = []; s.w = [];
  for (let i = 0; i < NS; i++) for (let m = 0; m < NM; m++) { s.from.push(i); s.to.push(NS + m); s.w.push(round3((rnd() - 0.5) * 0.2)); }
  sprout(s, rnd, 6);
}
/** Tanken: fra det han sanser, celle for celle, til hvor mye hver handling frister. */
function think(s: Wiring, x: number[]) {
  const a = new Float64Array(s.cells), sum = new Float64Array(s.cells), ready = new Uint8Array(s.cells);
  for (let i = 0; i < NS; i++) { a[i] = x[i] ?? 0; ready[i] = 1; }
  for (let i = 0; i < s.from.length; i++) { const f = s.from[i]!, t = s.to[i]!; if (!ready[f]) { a[f] = Math.tanh(sum[f]!); ready[f] = 1; } sum[t] = sum[t]! + s.w[i]! * a[f]!; }
  for (let c = FIRST; c < s.cells; c++) if (!ready[c]) a[c] = Math.tanh(sum[c]!);
  return { a, sum };
}
/** Hvor sannsynlig hver handling er (bare de han kan gjøre akkurat nå, gitt som biter i `mask`). */
function odds(s: AlfState, sum: Float64Array, mask: number): number[] {
  const z = ACTS.map((_, i) => ((mask >> i) & 1 ? Math.exp(clamp((sum[NS + i]! + (s.temper[i] ?? 0)) / TEMP, -30, 30)) : 0)), total = z.reduce((a, b) => a + b, 0) || 1;
  const open = z.filter((v) => v > 0).length || 1;
  // Litt lek er det alltid igjen: ett valg av ti er ren nysgjerrighet, så han stivner aldri helt i det han kan.
  return z.map((v) => (v > 0 ? 0.9 * (v / total) + 0.1 / open : 0));
}
/** Det nettet hans ville valgt i en gitt situasjon – for å se hva han har lært. */
export const prefer = (s: AlfState, x: number[], mask = 127): number[] => odds(s, think(s, x).sum, mask);
/**
 * Læring. Koblingene som var med på et valg, styrkes når det gikk bedre enn han pleier å ha det, og svekkes når det
 * gikk dårligere – sterkest for de cellene som var mest aktive. `surprise` er forskjellen, `rate` hvor mye han tar inn.
 */
export function teach(s: AlfState, x: number[], mask: number, act: number, surprise: number, rate: number) {
  const { a, sum } = think(s, x), p = odds(s, sum, mask), blame = new Float64Array(s.cells);
  for (let i = s.from.length - 1; i >= 0; i--) {
    const f = s.from[i]!, t = s.to[i]!, w = s.w[i]!;
    const push = t < FIRST ? ((mask >> (t - NS)) & 1 ? (t - NS === act ? 1 : 0) - p[t - NS]! : 0) : blame[t]! * (1 - a[t]! * a[t]!);
    if (f >= FIRST) blame[f] = blame[f]! + w * push;
    s.w[i] = round3(clamp(w + rate * (t < FIRST ? 0.12 : 0.05) * surprise * a[f]! * push, -3, 3));
  }
}
/** Ved hver forvandling: koblinger han ikke bruker, visner, celler ingen lytter til, forsvinner – og nye vokser fram. */
function grow(s: AlfState, rnd: () => number): { grew: number; pruned: number } {
  const before = s.from.length; let keep = s.w.map((v, i) => Math.abs(v) >= 0.015 || (s.from[i]! < NS && s.to[i]! < FIRST));
  for (let again = true; again; ) {
    again = false; const heard = new Uint8Array(s.cells), fed = new Uint8Array(s.cells);
    keep.forEach((k, i) => { if (k) { heard[s.from[i]!] = 1; fed[s.to[i]!] = 1; } });
    keep = keep.map((k, i) => { const f = s.from[i]!, t = s.to[i]!; if (k && ((t >= FIRST && !heard[t]) || (f >= FIRST && !fed[f]))) { again = true; return false; } return k; });
  }
  const used = new Uint8Array(s.cells); keep.forEach((k, i) => { if (k) { used[s.from[i]!] = 1; used[s.to[i]!] = 1; } });
  const map: number[] = []; let n = FIRST; for (let c = 0; c < s.cells; c++) map[c] = c < FIRST ? c : used[c] ? n++ : -1;
  const f: number[] = [], t: number[] = [], w: number[] = []; keep.forEach((k, i) => { if (k) { f.push(map[s.from[i]!]!); t.push(map[s.to[i]!]!); w.push(s.w[i]!); } });
  s.from = f; s.to = t; s.w = w; s.cells = n;
  return { pruned: before - f.length, grew: sprout(s, rnd, 3 + Math.min(9, s.stage)) };
}
const DREAM: Record<Act, string> = { rest: "å sove", eat: "stjernebær", roam: "en lang tur", gather: "noe han fant", build: "byggverket sitt", sing: "sangen sin", greet: "at noen hilste på ham" };
/**
 * Drøm. Han henter fram noen minner og spiller om igjen det som gikk best i forhold til hva han ventet – og lærer av det
 * en gang til. Samtidig svekkes alle koblinger en anelse, så det han ikke bruker, blekner mens han sover.
 */
function dream(s: AlfState, rnd: () => number, out: AlfEvent[]) {
  let m = s.mem[Math.floor(rnd() * s.mem.length)]!;
  for (let i = 0; i < 4; i++) { const o = s.mem[Math.floor(rnd() * s.mem.length)]!; if (o.r > m.r) m = o; }
  const act = ACTS[m.a]!, good = m.r > s.rbar, last = s.diary[s.diary.length - 1];
  if (good) teach(s, [...m.x].map((d) => Number(d) / 9), m.m, m.a, clamp(m.r - s.rbar, 0, 1.5), 0.2);
  for (let i = 0; i < s.w.length; i++) s.w[i] = round3(s.w[i]! * 0.999);
  s.dreams++; out.push({ type: "dream", act, good });
  if (good && act !== "rest" && rnd() < 0.2 && !(last && last.text.startsWith("Alf drømte") && dayOf(last.tick) === dayOf(s.tick))) note(s, `Alf drømte om ${DREAM[act]}.`);
}

const current = (s: AlfState) => s.works[s.works.length - 1]!;

function walk(s: AlfState, w: AlfWorld): "going" | "there" | "blocked" {
  if (!s.goal) return "there";
  let reach = (1 + s.gene.legs * 1.6) * TICK_SECONDS;
  while (reach > 0) {
    const dx = s.goal[0] - s.x, dz = s.goal[1] - s.z, d = Math.hypot(dx, dz);
    if (d < 0.7) { if (s.route.length >= 2) { s.goal = [s.route.shift()!, s.route.shift()!]; continue; } s.goal = null; return "there"; }
    const hop = Math.min(0.5, d, reach), dir = Math.atan2(dx, dz); let moved = false;
    // Rett fram, ellers et lite skritt til siden rundt stammer og steiner.
    for (const turn of [0, 0.7, -0.7, 1.4, -1.4]) { const x = round2(s.x + Math.sin(dir + turn) * hop), z = round2(s.z + Math.cos(dir + turn) * hop); if (w.walkable(x, z)) { s.x = x; s.z = z; moved = true; break; } }
    if (!moved) { s.goal = null; s.route = []; return "blocked"; }
    reach -= hop; s.life.walk += hop; s.energy = clamp(s.energy - hop * 0.08, 0, 100);
  }
  return "going";
}
const headFor = (s: AlfState, w: AlfWorld, x: number, z: number, area: number) => { s.route = area !== s.area ? w.road(s.area, area) : []; s.route.push(x, z); s.goal = [s.route.shift()!, s.route.shift()!]; };

function choose(s: AlfState, w: AlfWorld, rnd: () => number) {
  const x = sense(s, w); s.seen = x;
  const can = ACTS.map((a) => a === "rest" || (a === "eat" ? s.berries >= 1 && s.hunger > 15 : a === "build" ? s.carry >= 0 && s.energy > 15 : a === "gather" ? s.carry < 0 && s.energy > 14 : a === "greet" ? heroNear(s, w) : s.energy > 10));
  const mask = can.reduce((bits, ok, i) => bits | (ok ? 1 << i : 0), 0);
  let a = 0, how = 2;
  // Instinkt: kroppen går foran alt annet.
  if (s.sleep >= 92 || s.energy <= 8) how = 0; else if (s.hunger >= 80 && can[1]) { a = 1; how = 0; }
  else {
    // Ellers bestemmer nettet: hver handling frister så mye som cellene sier, og han velger etter det – oftest det som frister mest.
    const p = odds(s, think(s, x).sum, mask); let pick = rnd();
    for (let i = 0; i < p.length; i++) if (p[i]! > 0) { a = i; pick -= p[i]!; if (pick <= 0) break; }
    // Er han sikker i sin sak, er det en vane. Ellers prøver han seg fram.
    how = p[a]! >= 0.6 ? 1 : 2;
  }
  s.streak = a === s.last ? Math.min(5, s.streak + 1) : 0; s.last = a;
  s.n[how as 0 | 1 | 2]++; s.doing = ACTS[a]!; // Lynnet teller: det han liker i seg selv, gir ham litt ekstra glede hver gang – derfor velger to Alfer ulikt selv i samme skog.
  s.plan = { a, x, m: mask, w: wellbeing(s), bonus: (a > 1 ? -0.08 * s.streak : 0) + (s.temper[a] ?? 0) * 0.3, t: s.tick }; s.goal = null; s.route = [];
  const act = s.doing;
  if (act === "rest") { s.left = 40; if (s.energy > 5 && Math.hypot(w.home[0] - s.x, w.home[1] - s.z) > 3) headFor(s, w, w.home[0], w.home[1], 0); }
  else if (act === "roam") {
    s.left = 14;
    if (w.areas > 1 && rnd() < 0.05 + s.gene.legs * 0.3) { const to = (s.area + 1 + Math.floor(rnd() * (w.areas - 1))) % w.areas, hub = w.hubs[to]!; s.plan.bonus += 0.2; headFor(s, w, hub[0], hub[1], to); }
    else { const hub = w.hubs[s.area] ?? w.hubs[0]!, far = 6 + s.gene.legs * 16; for (let i = 0; i < 6 && !s.goal; i++) { const a2 = rnd() * TAU, d = 2 + rnd() * far, x = hub[0] + Math.sin(a2) * d, z = hub[1] + Math.cos(a2) * d; if (w.walkable(x, z)) s.goal = [round2(x), round2(z)]; } }
  } else if (act === "gather") s.left = 2;
  else if (act === "build") { const site = w.sites[current(s).site] ?? w.sites[0]!, a2 = rnd() * TAU; s.left = 90; headFor(s, w, site[0] + Math.sin(a2) * 1.9, site[1] + Math.cos(a2) * 1.9, site[2]); }
  else s.left = 1;
}

function finish(s: AlfState, w: AlfWorld, rnd: () => number, out: AlfEvent[]) {
  const done = current(s), got = judge(done, s.gene); done.done = true;
  // Ble det bedre enn det beste han har laget, bygger han videre på den stilen. Ellers går han tilbake og prøver noe annet.
  if (got.score >= s.best * 0.97) { s.base = done.style.slice(); s.best = got.score; }
  s.best = round2(s.best * 0.92);
  const style = s.base.map((v) => round2(clamp(v + (rnd() - 0.5) * 0.3))); if (rnd() < 0.35) style[Math.floor(rnd() * style.length)] = round2(rnd());
  s.style = style;
  out.push({ type: "work", pieces: done.kinds.length, height: got.height });
  note(s, `Alf ble ferdig med et byggverk: ${done.kinds.length} biter, ${got.height.toFixed(1).replace(".", ",")} meter høyt.`);
  // Hvert byggverk har sin egen plass. Er alle plassene han kan nå i bruk (eller han har fire stående), synker det eldste tilbake i skogbunnen.
  const open = () => { const taken = new Set(s.works.map((x) => x.site)); return w.sites.map((x, i) => [x, i] as const).filter(([x, i]) => x[2] < w.areas && !taken.has(i)); };
  let free = open(), sank = false;
  while (s.works.length > 1 && (s.works.length >= WORKS || !free.length)) { s.works.shift(); sank = true; free = open(); }
  if (sank) note(s, "Det eldste byggverket hans sank tilbake i skogbunnen.");
  // Neste byggverk legger han helst der han er, men av og til et helt annet sted.
  const here = free.filter(([x]) => x[2] === s.area), pool = here.length && rnd() < 0.7 ? here : free, site = pool.length ? pool[Math.floor(rnd() * pool.length)]![1] : done.site;
  s.works.push({ seed: (rnd() * 1e9) | 0, style: style.slice(), kinds: "", site, done: false });
}

function emerge(s: AlfState, rnd: () => number): AlfEvent {
  const share = GENES.map((g) => s.life[SHAPES[g][0]] * SHAPES[g][1]), total = share.reduce((a, b) => a + b, 0) || 1;
  let top: Gene = "legs", most = -9;
  // Kroppen har et budsjett: det han har gjort mest av, vokser – på bekostning av resten. Slik blir han spesialist på sitt eget liv.
  const next = GENES.map((g, i) => clamp(s.gene[g] + 1.1 * (share[i]! / total - 1 / GENES.length) + (rnd() - 0.5) * 0.1, 0.03, 1)), budget = Math.min(3, 1.9 + (s.stage + 1) * 0.06), sum = next.reduce((a, b) => a + b, 0);
  GENES.forEach((g, i) => { const to = round2(clamp((next[i]! * budget) / sum, 0.03, 1)); if (to - s.gene[g] > most) { most = to - s.gene[g]; top = g; } s.gene[g] = to; });
  s.stage++; s.growth = 0; s.hue = round2((s.hue + (rnd() - 0.5) * 0.12 + 1) % 1); for (const k of Object.keys(s.life) as Tally[]) s.life[k] = 0;
  note(s, `Alf kom ut av puppen for ${s.stage}. gang. Han har fått ${SHAPES[top][2]}.`);
  return { type: "stage", gene: top };
}

/** Ett steg. Endrer `s` og forteller hva som skjedde, så skogen kan vise det. */
export function tick(s: AlfState, w: AlfWorld, opt: { learn?: boolean; dream?: boolean } = {}): AlfEvent[] {
  const out: AlfEvent[] = [], rnd = dice(s);
  s.tick++;
  const fresh = Math.floor(w.food / COINS_PER_BERRY) - s.taken;
  if (fresh > 0) { const got = Math.min(fresh, BERRY_CAP - s.berries); s.taken += fresh; if (got > 0) { s.berries += got; out.push({ type: "berries", n: got }); } }
  s.hunger = clamp(s.hunger + 0.45, 0, 100); s.sleep = clamp(s.sleep + (w.night ? 1.1 : 0.6), 0, 100); s.energy = clamp(s.energy - (s.hunger >= 90 ? 0.6 : 0.25), 0, 100); s.joy = round2(s.joy * 0.97); if (w.night) s.life.night += 0.2;
  if (s.cocoon > 0) { s.cocoon--; s.sleep = clamp(s.sleep - 6, 0, 100); s.energy = clamp(s.energy + 2, 0, 100); if (!s.cocoon) {
      out.push(emerge(s, rnd));
      // Hjernen vokser sammen med kroppen: nye celler der det er mest liv, og det han ikke bruker, visner.
      const g = grow(s, rnd); out.push({ type: "brain", ...g, cells: s.cells });
      note(s, `Hjernen hans vokste: ${g.grew} nye nerveceller, ${s.cells} i alt.${g.pruned ? ` ${g.pruned} koblinger visnet.` : ""}`);
    }
    return out;
  }
  if (!s.plan) choose(s, w, rnd);
  const plan = s.plan!, act = s.doing; let done = false;
  const way = walk(s, w), here = Math.min(w.areas - 1, w.areaOf(s.x, s.z)); s.left--;
  if (here !== s.area) { s.area = here; s.life.far++; }
  if (act === "rest") {
    if (way !== "going") { const home = Math.hypot(w.home[0] - s.x, w.home[1] - s.z) < 4; s.energy = clamp(s.energy + (home ? 6 : 4) * (s.hunger >= 100 ? 0.5 : 1) * (1 + s.gene.round * 0.6), 0, 100); s.sleep = clamp(s.sleep - 9, 0, 100); s.life.rest++; }
    // Drømmer: når han sover, spiller han om igjen det som overrasket ham mest, og lærer av det en gang til.
    if (way !== "going" && s.sleep >= 8 && s.tick % 2 === 0 && opt.dream !== false && s.mem.length >= 6) dream(s, rnd, out);
    done = s.left <= 0 || (way !== "going" && s.sleep < 8 && s.energy > 55) || (s.hunger >= 85 && s.berries >= 1 && s.sleep < 60);
  } else if (act === "eat") {
    s.berries--; s.hunger = clamp(s.hunger - 34, 0, 100); s.energy = clamp(s.energy + 8 + s.gene.tail * 10, 0, 100); s.growth++; s.life.eat++; plan.bonus += 0.25; out.push({ type: "eat" }); done = true;
    if (s.growth >= needOf(s.stage)) { s.cocoon = 16; s.carry = -1; out.push({ type: "cocoon" }); note(s, "Alf spant seg inn i en puppe."); }
  } else if (act === "roam") done = way !== "going" || s.left <= 0;
  else if (act === "gather") { if (s.left <= 0) { const list = FINDS[s.area] ?? FINDS[0]!; s.carry = rnd() < s.gene.glow * 0.5 ? 4 : list[Math.floor(rnd() * list.length)]!; s.energy = clamp(s.energy - 3, 0, 100); plan.bonus += 0.1; done = true; } }
  else if (act === "build") {
    if (way === "blocked" || s.left <= 0) done = true;
    else if (way === "there") {
      const work = current(s), index = s.works.length - 1;
      for (let i = 0; i < (rnd() < s.gene.arms - 0.3 ? 2 : 1) && work.kinds.length < capOf(s); i++) { work.kinds += String(s.carry); out.push({ type: "piece", work: index, kind: KINDS[s.carry] ?? "stone" }); }
      s.carry = -1; s.energy = clamp(s.energy - 5, 0, 100); s.life.build++; plan.bonus += 0.8; s.joy = round2(Math.min(1, s.joy + 0.2)); done = true;
      if (work.kinds.length >= capOf(s)) { finish(s, w, rnd, out); plan.bonus += 1.5; }
    }
  } else if (act === "sing") {
    const next = s.song.slice(), r = rnd(), at = Math.floor(rnd() * next.length), up = rnd() < 0.5 ? 1 : -1;
    if (r < 0.5) next[at] = clamp(next[at]! + up * (rnd() < 0.7 ? 1 : 2), 0, 9); else if (r < 0.8 && next.length < songMax(s)) next.splice(at + 1, 0, clamp(next[at]! + up, 0, 9)); else if (r < 0.9 && next.length > 3) next.splice(at, 1); else if (next.length + 2 <= songMax(s)) next.push(next[0]!, next[1]!); else next[at] = Math.floor(rnd() * 10);
    const kept = likes(next, s.gene) >= likes(s.song, s.gene); if (kept) s.song = next;
    s.life.sing++; s.energy = clamp(s.energy - 1.5, 0, 100); s.joy = round2(Math.min(1, s.joy + (heroNear(s, w) ? 0.3 : 0.12))); plan.bonus += kept ? 0.15 : 0; out.push({ type: "sing", notes: s.song.slice(), kept }); done = true;
  } else { if (heroNear(s, w)) { s.bond = round2(Math.min(1, s.bond + 0.01)); s.life.friend++; s.joy = round2(Math.min(1, s.joy + 0.4)); plan.bonus += 0.4; out.push({ type: "greet" }); } done = true; }
  if (done) {
    // Læring: gikk det bedre eller dårligere enn han pleier å ha det? Det han lærer, er bare hans egne erfaringer.
    // (Tiden går uansett – at noe tok lang tid, skal ikke i seg selv telle mot det.)
    const reward = wellbeing(s) - plan.w + plan.bonus + 0.006 * (s.tick - plan.t);
    if (opt.learn !== false) teach(s, plan.x, plan.m, plan.a, clamp(reward - s.rbar, -1.5, 1.5), 1);
    // Han husker det, så han kan drømme om det.
    s.mem.push({ x: plan.x.map((v) => Math.round(v * 9)).join(""), a: plan.a, m: plan.m, r: round2(reward) }); if (s.mem.length > MEMORIES) s.mem.shift();
    if (s.picks < 200) s.r0 = round3(s.r0 + reward / 200);
    s.picks++; s.rbar = round3(s.rbar + 0.03 * (reward - s.rbar)); s.plan = null; s.goal = null; s.route = [];
  }
  return out;
}

/** Tiden som har gått mens ingen så på. Gir antall steg han levde. */
export function wake(s: AlfState, now: number, w: AlfWorld): number {
  const steps = Math.max(0, Math.min(AWAY_CAP, Math.floor((now - s.at) / 1000 / AWAY_SECONDS)));
  for (let i = 0; i < steps; i++) tick(s, { ...w, hero: null });
  s.at = now; return steps;
}
/** Helten hilste på ham. */
export function greeted(s: AlfState) { s.bond = round2(Math.min(1, s.bond + 0.03)); s.joy = round2(Math.min(1, s.joy + 0.5)); s.life.friend += 2; if (s.plan) s.plan.bonus += 0.3; }

export type AlfView = { day: number; stage: number; mood: "puppe" | "sover" | "sulten" | "trøtt" | "glad" | "rolig"; doing: string; berries: number; growth: number; need: number; works: number; pieces: number; cap: number; net: { cells: number; own: number; links: number; nodes: number[][]; edges: number[][]; senses: string[]; acts: string[] }; now: number; then: number | null; dreams: number; brain: [number, number, number]; body: string; song: number[]; diary: string[] };
const DOING: Record<Act, string> = { rest: "hviler", eat: "spiser stjernebær", roam: "er på oppdagelsesferd", gather: "leter etter noe å bygge med", build: "bygger", sing: "synger", greet: "hilser" };
export function moodOf(s: AlfState): AlfView["mood"] { return s.cocoon > 0 ? "puppe" : s.doing === "rest" && s.sleep > 20 && !s.goal ? "sover" : s.hunger > 75 ? "sulten" : s.sleep > 75 || s.energy < 25 ? "trøtt" : s.joy > 0.45 ? "glad" : "rolig"; }
const ACT_NAME: Record<Act, string> = { rest: "hvile", eat: "spise", roam: "utforske", gather: "lete", build: "bygge", sing: "synge", greet: "hilse" };
/** Hjernen slik den kan tegnes: sansene til venstre, handlingene til høyre, og cellene han har grodd i en spiral i midten. */
function brainOf(s: AlfState): AlfView["net"] {
  const { a, sum } = think(s, s.seen), p = odds(s, sum, 127), own = s.cells - FIRST, nodes: number[][] = [];
  for (let c = 0; c < s.cells; c++) {
    if (c < NS) nodes.push([0.06, round3((c + 0.5) / NS), 0, round2(a[c]!)]);
    else if (c < FIRST) nodes.push([0.94, round3((c - NS + 0.5) / NM), 2, round2(p[c - NS]!)]);
    else { const k = c - FIRST, r = 0.07 + 0.4 * Math.sqrt((k + 0.5) / Math.max(40, own)), turn = k * 2.39996; nodes.push([round3(0.5 + r * 0.62 * Math.cos(turn)), round3(0.5 + r * Math.sin(turn)), 1, round2(Math.abs(a[c]!))]); }
  }
  const strong = s.w.map((_, i) => i).sort((x, y) => Math.abs(s.w[y]!) - Math.abs(s.w[x]!)).slice(0, 160);
  return { cells: s.cells, own, links: s.from.length, nodes, edges: strong.map((i) => [s.from[i]!, s.to[i]!, round2(s.w[i]!)]), senses: [...SENSES], acts: ACTS.map((x) => ACT_NAME[x]) };
}
export function alfView(s: AlfState): AlfView {
  const total = Math.max(1, s.n[0] + s.n[1] + s.n[2]), strong = [...GENES].sort((a, b) => s.gene[b] - s.gene[a]).slice(0, 2).map((g) => SHAPES[g][2].replace(/^(en |et )/, ""));
  const mood = moodOf(s);
  return {
    day: dayOf(s.tick), stage: s.stage, mood, doing: mood === "puppe" ? "ligger i puppen" : mood === "sover" ? "sover" : s.doing === "build" && s.goal ? "er på vei til byggverket sitt" : DOING[s.doing], berries: s.berries, growth: s.growth, need: needOf(s.stage),
    works: s.works.filter((w) => w.kinds.length).length, pieces: current(s).kinds.length, cap: capOf(s), net: brainOf(s), now: s.rbar, then: s.picks >= 200 ? s.r0 : null, dreams: s.dreams, brain: [Math.round((s.n[0] / total) * 100), Math.round((s.n[1] / total) * 100), Math.round((s.n[2] / total) * 100)],
    body: strong.join(" og "), song: s.song.slice(), diary: s.diary.slice(-6).reverse().map((d) => `Dag ${dayOf(d.tick)}: ${d.text}`),
  };
}

/** Det som er lagret, eller null når det ikke er en Alf vi kjenner igjen (da blir det født en ny). */
export function alfOf(raw: unknown, sites: number): AlfState | null {
  const a = raw as AlfState | undefined, num = (v: unknown, lo: number, hi: number) => typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi, list = (v: unknown, n: number, lo: number, hi: number) => Array.isArray(v) && v.length === n && v.every((x) => num(x, lo, hi));
  if (!a || typeof a !== "object") return null;
  // En Alf fra før han fikk nervesystem beholder kroppen, byggverkene og sangen, og får en nyfødt hjerne.
  if ((a.v as number) === 1) {
    const old = a as unknown as Record<string, unknown>; delete old["q"]; delete old["k"]; delete old["habits"];
    Object.assign(a, { v: 2, plan: null, goal: null, route: [], seen: [0, 0, 0, 0, 0, 0, 0, 0, 0, 1], rbar: 0, r0: 0, picks: 0, mem: [], dreams: 0 });
    if (typeof a.seed !== "number" || !Array.isArray(a.diary)) return null;
    wire(a, dice(a)); note(a, "Alf fikk et nervesystem.");
  }
  if (a.v !== 2) return null;
  const ok = num(a.seed, -2147483648, 2147483647) && num(a.tick, 0, 1e9) && num(a.at, 0, 1e14) && [a.energy, a.hunger, a.sleep].every((v) => num(v, 0, 100)) && num(a.joy, 0, 1) && num(a.berries, 0, BERRY_CAP) && num(a.taken, -1e9, 1e9) && num(a.growth, 0, 99) && num(a.stage, 0, 9999) && num(a.cocoon, 0, 99)
    && !!a.gene && GENES.every((g) => num(a.gene[g], 0, 1)) && num(a.hue, 0, 1) && list(a.temper, ACTS.length, -1, 1) && !!a.life && (Object.keys(SHAPES) as Gene[]).every((g) => num(a.life[SHAPES[g][0]], 0, 1e9))
    && num(a.x, -200, 200) && num(a.z, -200, 200) && num(a.area, 0, 3) && (a.goal === null || list(a.goal, 2, -200, 200)) && Array.isArray(a.route) && a.route.length <= 60 && a.route.every((v) => num(v, -200, 200)) && ACTS.includes(a.doing) && num(a.left, -5, 99) && num(a.carry, -1, KINDS.length - 1)
    && (a.plan === null || (!!a.plan && num(a.plan.a, 0, ACTS.length - 1) && list(a.plan.x, NS, 0, 1) && num(a.plan.m, 0, 127) && num(a.plan.w, -9, 9) && num(a.plan.bonus, -9, 99) && num(a.plan.t, 0, 1e9))) && num(a.last, -1, ACTS.length - 1) && num(a.streak, 0, 5)
    && Number.isInteger(a.cells) && num(a.cells, FIRST, MAX_CELLS) && [a.from, a.to, a.w].every((v) => Array.isArray(v) && v.length === a.w.length) && a.w.length <= MAX_LINKS
    && a.w.every((v, i) => { const f = a.from[i], t = a.to[i]; return num(v, -3, 3) && Number.isInteger(f) && Number.isInteger(t) && f! >= 0 && f! < a.cells && !(f! >= NS && f! < FIRST) && t! >= NS && t! < a.cells && (t! < FIRST || f! < t!); })
    && list(a.seen, NS, 0, 1) && num(a.rbar, -9, 9) && num(a.r0, -9, 9) && num(a.picks, 0, 1e9) && num(a.dreams, 0, 1e9)
    && Array.isArray(a.mem) && a.mem.length <= MEMORIES && a.mem.every((m) => !!m && /^\d{10}$/.test(m.x) && num(m.a, 0, NM - 1) && num(m.m, 0, 127) && num(m.r, -9, 9))
    && list(a.n, 3, 0, 1e9)
    && list(a.style, 8, 0, 1) && list(a.base, 8, 0, 1) && num(a.best, 0, 1e6) && Array.isArray(a.works) && a.works.length >= 1 && a.works.length <= WORKS && a.works.every((w) => !!w && num(w.seed, -2147483648, 2147483647) && list(w.style, 8, 0, 1) && typeof w.kinds === "string" && /^[0-4]{0,40}$/.test(w.kinds) && num(w.site, 0, sites - 1) && typeof w.done === "boolean")
    && Array.isArray(a.song) && a.song.length >= 3 && a.song.length <= 12 && a.song.every((v) => Number.isInteger(v) && v >= 0 && v <= 9) && Array.isArray(a.diary) && a.diary.length <= DIARY && a.diary.every((d) => !!d && num(d.tick, 0, 1e9) && typeof d.text === "string" && d.text.length <= 160) && num(a.bond, 0, 1);
  if (!ok) return null;
  sortLinks(a);
  return a;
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
