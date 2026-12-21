// Springerbrettet: et sjakkbrett i skogen der Mike hopper som en springer. Målet er å lande på ruta som
// truer to brikker på en gang – altså å finne gaffelen, med kroppen. Rent og testbart.
//
// Fin ting å oppdage: en springer som gafler kongen og dronningen kan aldri bli tatt av noen av dem.

export type Sq = readonly [col: number, row: number];
export type Piece = "king" | "queen" | "rook";
export type Round = {
  start: Sq;
  targets: { piece: Piece; at: Sq }[];
  /** Vaktløpere: rutene de ser langs diagonalene er farlige. */
  guards: Sq[];
  /** Ruter som mangler. */
  holes: Sq[];
  /** Færrest hopp det går an å klare det på. */
  par: number;
  say: string;
};
export const SIZE = 6;
export const JUMPS: Sq[] = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];

export const ROUNDS: Round[] = [
  { start: [2, 5], targets: [{ piece: "king", at: [2, 1] }, { piece: "queen", at: [4, 1] }], guards: [], holes: [], par: 1, say: "One jump. Attack the king AND the queen!" },
  { start: [0, 4], targets: [{ piece: "king", at: [5, 2] }, { piece: "rook", at: [1, 0] }], guards: [], holes: [[5, 0], [2, 3]], par: 2, say: "Two jumps now. Find the square first, then the way." },
  // Den opplagte gaffelen ligger ett hopp unna – men løperen ser den. Det finnes en til.
  { start: [3, 4], targets: [{ piece: "king", at: [0, 1] }, { piece: "queen", at: [4, 1] }], guards: [[0, 4]], holes: [[5, 5], [0, 0]], par: 3, say: "It's a trap! The bishop guards the easy square. Find the other fork." },
];

const same = (a: Sq, b: Sq) => a[0] === b[0] && a[1] === b[1];
const has = (list: readonly Sq[], s: Sq) => list.some((x) => same(x, s));
export const inside = (s: Sq) => s[0] >= 0 && s[1] >= 0 && s[0] < SIZE && s[1] < SIZE;
const hits = (from: Sq, to: Sq) => JUMPS.some(([a, b]) => same([from[0] + a, from[1] + b], to));

/** Rutene vaktløperne ser. En brikke eller et hull i veien stopper blikket. */
export function danger(r: Round): Sq[] {
  const out: Sq[] = [], solid = [...r.targets.map((t) => t.at), ...r.guards];
  for (const g of r.guards) for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) for (let k = 1; k < SIZE; k++) {
    const s: Sq = [g[0] + a * k, g[1] + b * k];
    if (!inside(s) || has(solid, s) || has(r.holes, s)) break;
    if (!has(out, s)) out.push(s);
  }
  return out;
}
/** Rutene man kan hoppe til herfra (også de farlige – de er en feil man kan gjøre). */
export function hops(r: Round, from: Sq): Sq[] {
  return JUMPS.map(([a, b]): Sq => [from[0] + a, from[1] + b]).filter((s) => inside(s) && !has(r.holes, s) && !has(r.guards, s) && !r.targets.some((t) => same(t.at, s)));
}
export const isFork = (r: Round, at: Sq): boolean => r.targets.filter((t) => hits(at, t.at)).length >= 2;
export const isDanger = (r: Round, at: Sq): boolean => has(danger(r), at);

/** Korteste trygge vei til en gaffel (uten startruta), eller null. */
export function solve(r: Round): Sq[] | null {
  const queue: { at: Sq; path: Sq[] }[] = [{ at: r.start, path: [] }], seen: Sq[] = [r.start];
  while (queue.length) {
    const { at, path } = queue.shift()!;
    if (path.length && isFork(r, at)) return path;
    for (const s of hops(r, at)) if (!has(seen, s) && !isDanger(r, s)) { seen.push(s); queue.push({ at: s, path: [...path, s] }); }
  }
  return null;
}
/** Ruta som ligger nærmest retningen stikken peker (dx, dz i brettets plan), eller null når ingen passer. */
export function aimHop(r: Round, from: Sq, dx: number, dz: number): Sq | null {
  const l = Math.hypot(dx, dz);
  if (l < 0.3) return null;
  let best: Sq | null = null, score = 0.72;
  for (const s of hops(r, from)) { const u = s[0] - from[0], v = s[1] - from[1], c = (u * dx + v * dz) / (Math.hypot(u, v) * l); if (c > score) { score = c; best = s; } }
  return best;
}
