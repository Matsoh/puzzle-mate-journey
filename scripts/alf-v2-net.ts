// Alfs første nervesystem, slik det var da tegn-forsøket i alf-signals.ts ble gjort: ti innganger, sju utganger og noen
// egne celler i mellom, med læringen uendret (`teach`). Alf i spillet bruker det ikke lenger – hjernen han har nå, står i
// src/adventure/alf.ts. Dette er beholdt her, utenfor spillet, så forsøket kan kjøres om igjen og gi de samme tallene.
export type Net = { seed: number; cells: number; from: number[]; to: number[]; w: number[] };

const NS = 10, NM = 7, FIRST = NS + NM, TEMP = 0.5, MAX_CELLS = 302, MAX_LINKS = 900;
const clamp = (v: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v)), round3 = (v: number) => Math.round(v * 1000) / 1000;
const dice = (s: { seed: number }) => () => { s.seed = (s.seed + 0x6d2b79f5) | 0; let t = s.seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

function sortLinks(s: Net) {
  const key = (t: number) => (t >= FIRST ? t : 1e6 + t), order = s.to.map((_, i) => i).sort((a, b) => key(s.to[a]!) - key(s.to[b]!) || s.from[a]! - s.from[b]!);
  const f = order.map((i) => s.from[i]!), t = order.map((i) => s.to[i]!), w = order.map((i) => s.w[i]!); s.from = f; s.to = t; s.w = w;
}
function sprout(s: Net, rnd: () => number, n: number): number {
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
/** Et nyfødt nett: hver inngang har en svak, tilfeldig tråd til hver utgang, og seks egne celler. */
export function newNet(seed: number): Net {
  const s: Net = { seed: seed | 0, cells: FIRST, from: [], to: [], w: [] }, rnd = dice(s);
  for (let i = 0; i < NS; i++) for (let m = 0; m < NM; m++) { s.from.push(i); s.to.push(NS + m); s.w.push(round3((rnd() - 0.5) * 0.2)); }
  sprout(s, rnd, 6);
  return s;
}
function think(s: Net, x: number[]) {
  const a = new Float64Array(s.cells), sum = new Float64Array(s.cells), ready = new Uint8Array(s.cells);
  for (let i = 0; i < NS; i++) { a[i] = x[i] ?? 0; ready[i] = 1; }
  for (let i = 0; i < s.from.length; i++) { const f = s.from[i]!, t = s.to[i]!; if (!ready[f]) { a[f] = Math.tanh(sum[f]!); ready[f] = 1; } sum[t] = sum[t]! + s.w[i]! * a[f]!; }
  for (let c = FIRST; c < s.cells; c++) if (!ready[c]) a[c] = Math.tanh(sum[c]!);
  return { a, sum };
}
function odds(sum: Float64Array, mask: number): number[] {
  const z = Array.from({ length: NM }, (_, i) => ((mask >> i) & 1 ? Math.exp(clamp(sum[NS + i]! / TEMP, -30, 30)) : 0)), total = z.reduce((a, b) => a + b, 0) || 1, open = z.filter((v) => v > 0).length || 1;
  return z.map((v) => (v > 0 ? 0.9 * (v / total) + 0.1 / open : 0));
}
/** Hvor sannsynlig hver utgang er for inngangen `x` (bare de som er åpne i `mask`). */
export const prefer = (s: Net, x: number[], mask = 127): number[] => odds(think(s, x).sum, mask);
/** Læringen: trådene som var med på et valg, styrkes når det gikk bedre enn ventet (`surprise` > 0), og svekkes ellers. */
export function teach(s: Net, x: number[], mask: number, act: number, surprise: number, rate: number) {
  const { a, sum } = think(s, x), p = odds(sum, mask), blame = new Float64Array(s.cells);
  for (let i = s.from.length - 1; i >= 0; i--) {
    const f = s.from[i]!, t = s.to[i]!, w = s.w[i]!;
    const push = t < FIRST ? ((mask >> (t - NS)) & 1 ? (t - NS === act ? 1 : 0) - p[t - NS]! : 0) : blame[t]! * (1 - a[t]! * a[t]!);
    if (f >= FIRST) blame[f] = blame[f]! + w * push;
    s.w[i] = round3(clamp(w + rate * (t < FIRST ? 0.12 : 0.05) * surprise * a[f]! * push, -3, 3));
  }
}
