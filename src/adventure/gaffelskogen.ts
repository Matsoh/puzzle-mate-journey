// Gaffelskogen – den første verdenen. Bare data: hvordan landet er formet, hva man kan stå på, hvor monstrene
// bor, hvor portene står og hvor skattene er gjemt. Bildet tegnes av scene/forest.ts fra de samme tallene.
//
// Skogen er delt i fire områder som ligger høyere og høyere, med Soppkongens ruin øverst – synlig fra start:
//   1 Lysningen  →(stjernebrua, 2 ★)→  2 Soppskogen  →(rotporten, 5 ★)→  3 Høydene  →(borgporten, 8 ★)→  4 Ruinen
// Stjernene vinner han bare ved brettet, så det er sjakken som åpner verden.
import type { Fence, LevelShape, Solid } from "./ground";

const S = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export const SEA = -0.9;
export const POND = { x: -14, z: -26.2, r: 5.2, level: 1.35 };
export const POOL = { x: 10.5, z: 20, r: 4, level: 0.2 };
export const LEVELS = { cliff: 8, top: 13.5 } as const;
export const riverZ = (x: number) => 4 + 2.2 * Math.sin(x * 0.085 + 0.6);
export const riverHalf = (x: number) => 4.7 + 5 * S(15, 27, x);
export const cliffZ = (x: number) => -32 + 2.2 * Math.sin(x * 0.13) - 4.6 * (1 - S(2.1, 2.9, Math.abs(x + 14)));
export const wallZ = (x: number) => -56 + 1.8 * Math.sin(x * 0.11 + 2);
export const RAMP = { x: 25, half: 2.7, from: -19, to: -43 };
export const STAIRS = { half: 3.4, from: -48.5, to: -60.5 };
export const ARENA = { x: 0, z: -69, r: 9 };
export const BOARD = { x: -27, z: -11, size: 6, tile: 1.7, y: 2.9 };
export const FALL = { x: -14, half: 2 };
/** Portene står der veien går gjennom fjellet: rotporten i kløfta i klippen, borgporten i trappehuset foran muren. */
export const DOORS = { root: { x: RAMP.x, z: -33.3 }, castle: { x: 0, z: -50.5 } } as const;
/** Trappehuset: en mur fra hvert tårn og inn i bergveggen, så porten er den eneste veien opp trappa. */
export const WINGS = { x: 5.6, thick: 1.2, from: -51.4, to: -57.6, top: 14.6 } as const;
/** Stjernebrua: sjakkruter fra bredd til bredd. Den lander plant på begge sider, så man går rett ut på den. */
export const BRIDGE = { x: 0, from: 12.1, step: 1.5, rows: 11, width: 4.2 } as const;

const rough = (x: number, z: number) => 0.34 * Math.sin(x * 0.15 + 0.8) * Math.cos(z * 0.12) + 0.2 * Math.sin(x * 0.33 - z * 0.27) + 0.09 * Math.sin(x * 0.71 + z * 0.63);

export const PATH: [number, number][] = [[0, 45], [-1.5, 37], [1.5, 28], [0.5, 18], [0, 11], [0, 4], [0, -3], [1.5, -9], [8, -15], [17, -17], [24, -18], [25, -28], [25, -40], [21, -45], [10, -45.5], [2, -45.5], [0, -49], [0, -55], [0, -61], [0, -66]];
export const TRAILS: [number, number][][] = [[[-1.5, 35], [-7, 31], [-13, 20]], [[1.5, 26], [8, 26.5]], [[2, -9], [-7, -12], [-16, -20.5]], [[-8, -12], [-20, -11]], [[8, -45.5], [-6, -46], [-23, -44]], [[18, -45], [30, -46]], [[0, -63], [-9, -66]]];
export function pathDistance(x: number, z: number): number {
  let best = Infinity;
  for (const line of [PATH, ...TRAILS]) for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1]!, [bx, bz] = line[i]!, dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t) + (line === PATH ? 0 : 0.55));
  }
  return best;
}

export function height(x: number, z: number): number {
  // Lysningen: rolig, med en liten bakke å starte på (utsikt over hele verden).
  let h = 0.55 + rough(x, z) + 2.6 * S(35, 44, z);
  // Bak elva stiger skogen sakte mot klippen.
  const zc = riverZ(x);
  h = mix(h, 1.5 + rough(x, z) * 0.9 + 1.1 * S(-6, -28, z), S(zc + 2, zc - 2, z));
  h = mix(-2.9, h, S(riverHalf(x), riverHalf(x) + 2.3, Math.abs(z - zc)));
  h = mix(POOL.level - 0.42, h, S(POOL.r - 0.7, POOL.r + 1.4, Math.hypot(x - POOL.x, z - POOL.z)));
  h = mix(POND.level - 0.4, h, S(POND.r - 0.6, POND.r + 1.5, Math.hypot(x - POND.x, z - POND.z)));
  const board = Math.max(Math.abs(x - BOARD.x), Math.abs(z - BOARD.z));
  h = mix(BOARD.y - 0.35, h, S(6, 9.5, board));
  // Klippen, og alkoven bak fossen.
  const c1 = cliffZ(x);
  h = mix(h, LEVELS.cliff + rough(x, z) * 0.55, S(c1 + 0.9, c1 - 0.9, z));
  // Bekken på toppen som blir til fossen.
  h -= 0.55 * (1 - S(1.1, 2.1, Math.abs(x - FALL.x - 0.5 * Math.sin(z * 0.4)))) * S(-52, -49, z) * (1 - S(c1 - 1.2, c1 - 0.2, z));
  // Den slyngede veien opp gjennom klippen.
  if (z < RAMP.from + 6 && z > RAMP.to - 6) {
    const t = S(RAMP.from, RAMP.to, z), y = mix(2.5, LEVELS.cliff, (Math.max(RAMP.to, Math.min(RAMP.from, z)) - RAMP.from) / (RAMP.to - RAMP.from) * 0.5 + t * 0.5);
    const inside = 1 - S(RAMP.half, RAMP.half + 1.1, Math.abs(x - RAMP.x));
    const ends = S(RAMP.from + 6, RAMP.from, z) * S(RAMP.to - 6, RAMP.to, z);
    h = mix(h, y, inside * ends);
  }
  // Muren opp til ruinen, og trappa.
  const c2 = wallZ(x);
  h = mix(h, LEVELS.top + rough(x, z) * 0.35, S(c2 + 0.9, c2 - 0.9, z));
  if (z < STAIRS.from + 1 && z > STAIRS.to - 1) {
    const y = mix(LEVELS.cliff, LEVELS.top, Math.max(0, Math.min(1, (z - STAIRS.from) / (STAIRS.to - STAIRS.from))));
    h = mix(h, y, 1 - S(STAIRS.half, STAIRS.half + 0.8, Math.abs(x)));
  }
  h = mix(LEVELS.top, h, S(ARENA.r + 0.3, ARENA.r + 3, Math.hypot(x - ARENA.x, z - ARENA.z)));
  // Åsene rundt.
  const rim = Math.max(S(36.5, 44, Math.abs(x)), S(47, 53, z), S(-79.5, -86, z));
  return h + rim * (9 + 2 * rough(x * 1.7, z * 1.3));
}

export function bridgeRow(i: number): { z: number; top: number } {
  const t = i / (BRIDGE.rows - 1), north = height(BRIDGE.x, BRIDGE.from + 0.7) - 0.04, south = height(BRIDGE.x, BRIDGE.from - (BRIDGE.rows - 1) * BRIDGE.step - 0.7) - 0.04;
  return { z: BRIDGE.from - i * BRIDGE.step, top: mix(north, south, t) + 0.5 * Math.sin(t * Math.PI) };
}

export type Mushroom = { id: string; x: number; z: number; /** hatten */ r: number; top: number; stem: number; color: "red" | "blue" | "violet" | "gold"; bounce?: number; gate?: string };
/** Sopper man kan hoppe på. De med `bounce` slynger ham til værs. */
export const MUSHROOMS: Mushroom[] = [
  // Kjempesoppen i øst: sprett deg opp, topp for topp.
  { id: "m1", x: 17, z: 30, r: 1.7, top: 2.1, stem: 0.55, color: "red", bounce: 15.6 },
  { id: "m2", x: 21.5, z: 34.5, r: 2, top: 6.2, stem: 0.6, color: "red", bounce: 16.6 },
  { id: "giant", x: 25.5, z: 27, r: 5, top: 11, stem: 1.5, color: "violet" },
  { id: "m3", x: -15, z: 30, r: 1.4, top: 1.9, stem: 0.5, color: "blue", bounce: 13.5 },
  { id: "m4", x: -20, z: 27, r: 1.9, top: 4.6, stem: 0.6, color: "blue" },
  { id: "m5", x: -23.5, z: 21.5, r: 2.2, top: 6.2, stem: 0.7, color: "blue" },
  // Soppskogen
  { id: "m6", x: 12.5, z: -8.5, r: 1.5, top: 3.4, stem: 0.5, color: "red", bounce: 14.5 },
  { id: "m7", x: 16.8, z: -9.5, r: 2.2, top: 6.6, stem: 0.7, color: "violet" },
  { id: "m8", x: 21.5, z: -9, r: 1.8, top: 7.6, stem: 0.6, color: "violet" },
  { id: "m9", x: -2.5, z: -19, r: 1.6, top: 4, stem: 0.5, color: "blue", bounce: 14 },
  { id: "m10", x: 1.5, z: -23, r: 2, top: 6.8, stem: 0.65, color: "blue" },
  // Snarveien opp klippen: spirer først når rotporten er åpen.
  { id: "m11", x: 5.5, z: -27.5, r: 1.7, top: 4.2, stem: 0.6, color: "red", bounce: 16.4, gate: "root" },
  // Høydene
  { id: "m12", x: 14, z: -38.5, r: 1.5, top: 9.8, stem: 0.5, color: "gold", bounce: 13.4 },
  { id: "m13", x: -9.5, z: -40, r: 1.8, top: 10, stem: 0.6, color: "blue" },
];

export type Rock = { x: number; z: number; y: number; r: number; h: number };
export const ROCKS: Rock[] = [
  { x: -8.5, z: 24, y: 1.3, r: 1.3, h: 1.7 }, { x: -10.6, z: 25.2, y: 2.4, r: 1.1, h: 2.9 }, { x: 13.5, z: 14.8, y: 1.6, r: 1.4, h: 2.2 },
  { x: -10.5, z: -5.5, y: 3, r: 1.5, h: 2 }, { x: -13, z: -6.8, y: 4.3, r: 1.3, h: 3.4 }, { x: 28.5, z: -14, y: 3.7, r: 1.6, h: 2.4 },
  { x: -20, z: -27, y: 3.1, r: 1.5, h: 2.4 }, { x: -21.8, z: -24.6, y: 4.5, r: 1.4, h: 4 }, { x: 4, z: -40, y: 9.4, r: 1.4, h: 2 }, { x: -29, z: -47, y: 9.5, r: 1.6, h: 2 },
];

export type Tree = { x: number; z: number; r: number; h: number };
/** De store trærne man møter på veien (resten av skogen er bare kulisse utenfor stien). */
export const TREES: Tree[] = [
  { x: -8, z: 41, r: 0.9, h: 13 }, { x: 9, z: 40, r: 1, h: 14 }, { x: -20, z: 36, r: 1.1, h: 15 }, { x: 12.5, z: 35, r: 0.8, h: 12 }, { x: -28, z: 30, r: 1.2, h: 16 }, { x: -18, z: 13.5, r: 1, h: 14 },
  { x: -29, z: 15, r: 1.1, h: 15 }, { x: 19, z: 21.5, r: 0.9, h: 13 }, { x: 33, z: 35, r: 1.2, h: 16 }, { x: -6.5, z: 14.5, r: 0.8, h: 12 }, { x: 34, z: 18, r: 1, h: 15 },
  { x: -5, z: -6.5, r: 0.9, h: 14 }, { x: 6, z: -21, r: 1, h: 15 }, { x: 12, z: -24, r: 1.1, h: 16 }, { x: -8, z: -22, r: 0.9, h: 14 }, { x: 31, z: -7, r: 1.1, h: 15 }, { x: 33, z: -22, r: 1.2, h: 16 }, { x: -33, z: -24, r: 1.2, h: 16 }, { x: 18.5, z: -25, r: 0.9, h: 14 }, { x: -25, z: -30, r: 1, h: 14 },
  { x: 11, z: -51, r: 1, h: 13 }, { x: -13, z: -52.5, r: 1.1, h: 14 }, { x: 33, z: -52, r: 1.1, h: 14 }, { x: -33, z: -40, r: 1.2, h: 15 }, { x: -18, z: -38.5, r: 0.9, h: 12 }, { x: 34, z: -36, r: 1, h: 13 },
  { x: 17, z: -64, r: 1, h: 12 }, { x: -18, z: -62, r: 1.1, h: 13 }, { x: 22, z: -74, r: 1.1, h: 13 }, { x: -22, z: -75, r: 1.1, h: 13 },
];
/** Stubber og stokker i lysløypa på Høydene. */
export const STUMPS: { x: number; z: number; top: number; r: number }[] = [
  { x: 29.5, z: -41, top: 9.4, r: 1.1 }, { x: 31.8, z: -44.2, top: 10.4, r: 1 }, { x: 29.2, z: -47.4, top: 11.3, r: 1 }, { x: 25.4, z: -49.2, top: 12.1, r: 1 }, { x: 21.4, z: -48.6, top: 11.4, r: 1 },
];
export const TABLES: { x: number; z: number }[] = [{ x: -11, z: 17.5 }, { x: 19.5, z: -14.2 }, { x: -25.5, z: -43 }, { x: -11.5, z: -64 }];

export type Gate = { id: "bridge" | "root" | "castle"; stars: number; x: number; z: number; name: string };
/** Hvert område åpner seg når han har nok sjakkstjerner. */
export const GATES: Gate[] = [
  { id: "bridge", stars: 2, x: 0, z: 13, name: "Stjernebrua" },
  { id: "root", stars: 5, x: DOORS.root.x, z: DOORS.root.z + 1.5, name: "Rotporten" },
  { id: "castle", stars: 8, x: 0, z: -49.5, name: "Borgporten" },
];
export const openGates = (stars: number): Set<string> => new Set(GATES.filter((g) => stars >= g.stars).map((g) => g.id));

// Stjernesløret. Portene er dørene man ser; disse linjene er det som faktisk stenger – tvers over hele verden,
// uten høyde og uten hull. Sjakkstjernene er eneste nøkkel: ingen kommer rundt en stolpe, over fjellet eller gjennom lufta.
/** Sørbredden av elva. Elva selv, øya og vannliljene er fri. */
export const bankZ = (x: number) => riverZ(x) - riverHalf(x) - 1.6;
/** Øverst i klippeveggen (i kløfta: rett bak rotporten). Alkoven bak fossen er fri. */
export const ledgeZ = (x: number) => { const z = cliffZ(x) - 0.6; return Math.abs(x - DOORS.root.x) < 4.6 ? Math.min(z, DOORS.root.z - 0.2) : z; };
/** Øverst i muren rundt ruinen (i trappehuset: rett bak borgporten). */
export const keepZ = (x: number) => (Math.abs(x) < WINGS.x ? DOORS.castle.z - 0.2 : wallZ(x) - 0.6);
export const FENCE_LINES: Record<Gate["id"], (x: number) => number> = { bridge: bankZ, root: ledgeZ, castle: keepZ };
export const FENCES: Fence[] = GATES.map((g) => ({ gate: g.id, behind: (x: number, z: number) => z < FENCE_LINES[g.id](x) }));

export type Area = { id: "clearing" | "mushrooms" | "heights" | "ruin"; name: string; gate: Gate["id"] | null; arrive: [number, number, number]; };
export const AREAS: Area[] = [
  { id: "clearing", name: "Lysningen", gate: null, arrive: [0, 39.5, Math.PI] },
  { id: "mushrooms", name: "Soppskogen", gate: "bridge", arrive: [0.5, -5, Math.PI] },
  { id: "heights", name: "Høydene", gate: "root", arrive: [23, -44.5, -Math.PI / 2] },
  { id: "ruin", name: "Ruinen", gate: "castle", arrive: [0, -62.5, Math.PI] },
];
export const areaAt = (x: number, z: number): Area => AREAS[z < wallZ(x) - 1.5 || (Math.abs(x) < 4 && z < STAIRS.to + 3) ? 3 : z < cliffZ(x) || (Math.abs(x - RAMP.x) < 4 && z < -36) ? 2 : z < riverZ(x) ? 1 : 0]!;

/** Hvem som bor hvor (stasjonene i adventure.ts), og hvordan de er. */
export type Temper = "clumsy" | "greedy" | "hopper" | "charger" | "calm" | "lurker" | "scout" | "brute" | "keeper" | "king";
export type Home = { station: string; x: number; z: number; roam: number; temper: Temper; area: Area["id"] };
export const HOMES: Home[] = [
  { station: "w1:nubb", x: -6.5, z: 32, roam: 4.5, temper: "clumsy", area: "clearing" },
  { station: "w1:slimo", x: 7.5, z: 26, roam: 4, temper: "greedy", area: "clearing" },
  { station: "w1:gaffel", x: -12.6, z: 19, roam: 0, temper: "keeper", area: "clearing" },
  { station: "w1:hoppsan", x: 6.5, z: -11, roam: 5, temper: "hopper", area: "mushrooms" },
  { station: "w1:pigg", x: -8, z: -14.5, roam: 4, temper: "charger", area: "mushrooms" },
  { station: "w1:binding", x: 18, z: -15.6, roam: 0, temper: "keeper", area: "mushrooms" },
  { station: "w1:kvekk", x: -15.5, z: -20, roam: 3.5, temper: "hopper", area: "mushrooms" },
  { station: "w1:storsopp", x: 6, z: -44, roam: 2.5, temper: "lurker", area: "heights" },
  { station: "w1:matt", x: -24, z: -44.2, roam: 0, temper: "keeper", area: "heights" },
  { station: "w1:pipp", x: 17, z: -47, roam: 5, temper: "scout", area: "heights" },
  { station: "w1:gorm", x: 4.5, z: -63, roam: 3, temper: "brute", area: "ruin" },
  { station: "w1:skog", x: -10, z: -65.4, roam: 0, temper: "keeper", area: "ruin" },
  { station: "w1:boss", x: 0, z: -74, roam: 0, temper: "king", area: "ruin" },
];

const arc = (x0: number, z0: number, x1: number, z1: number, n: number, up: number): [number, number, number][] => Array.from({ length: n }, (_, i) => { const t = n > 1 ? i / (n - 1) : 0; return [mix(x0, x1, t), up + Math.sin(t * Math.PI) * 1.1, mix(z0, z1, t)]; });
const ring = (x: number, z: number, r: number, n: number, up: number): [number, number, number][] => Array.from({ length: n }, (_, i) => [x + Math.sin((i / n) * 6.283) * r, up, z + Math.cos((i / n) * 6.283) * r]);
const column = (x: number, z: number, from: number, to: number, n: number): [number, number, number][] => Array.from({ length: n }, (_, i) => [x, mix(from, to, n > 1 ? i / (n - 1) : 0), z]);
/** Blåklokker: x, høyde over det man står på der, z. 40 i alt. Rekkefølgen er lagret hos spilleren – legg bare til på slutten. */
export const BELLS: [number, number, number][] = [
  ...arc(-1, 41, 1, 31, 5, 0.8),
  ...ring(POOL.x, POOL.z, 5.6, 4, 0.8),
  ...column(17, 30, 2, 4.6, 3), ...ring(25.5, 27, 3, 3, 0.8),
  [-20, 0.8, 27], [-23.5, 0.8, 21.5], [-10.6, 0.8, 25.2],
  ...arc(0, 9.5, 0, -1.5, 3, 0.9),
  ...column(12.5, -8.5, 2, 4.2, 2), [21.5, 0.8, -9], [1.5, 0.8, -23], [-13, 0.8, -6.8],
  ...ring(POND.x, POND.z, 3.2, 3, 0.8), [-21.8, 0.8, -24.6],
  ...arc(25, -23, 25, -38, 3, 0.8),
  [-9.5, 0.8, -40], [4, 0.8, -40], [-29, 0.8, -47],
  ...ring(ARENA.x, ARENA.z, 7, 4, 0.8),
];
export type Gold = { id: string; x: number; z: number; /** høyde over det man står på */ up: number; name: string; hint: string; /** vinnes i stedet for å plukkes */ earned?: boolean };
/** Fem gullspringere – én for hver måte å utforske på. */
export const GOLD: Gold[] = [
  { id: "giant", x: 25.5, z: 27, up: 1, name: "Toppen av kjempesoppen", hint: "Sprett fra sopp til sopp øst i Lysningen." },
  { id: "fall", x: FALL.x, z: -34.6, up: 0.9, name: "Bak fossen", hint: "Fossen i Soppskogen skjuler noe." },
  { id: "island", x: 27.5, z: 4.4, up: 1, name: "Øya i elva", hint: "Vannliljene i elva flyter fram og tilbake." },
  { id: "board", x: BOARD.x, z: BOARD.z, up: 1.2, name: "Springerbrettet", hint: "Hopp som en springer og finn gaffelen.", earned: true },
  { id: "lights", x: 17.6, z: -47, up: 1, name: "Lysløypa", hint: "Tenn lykta på Høydene og rekk alle lysene.", earned: true },
];
export const LIGHTS: { x: number; z: number; up: number }[] = [{ x: 27, z: -44.5, up: 1 }, ...STUMPS.map((s) => ({ x: s.x, z: s.z, up: 0.9 })), { x: 17.6, z: -47, up: 1 }];
export const LANTERN = { x: 22.5, z: -41.5, seconds: 24 };

/**
 * Alf (se alf.ts): hvor han bor, hvor han kan bygge og hvor bærbuskene hans står (x, z, område), og hvilke punkter på stien
 * som er midten av hvert område. Stedene er flate, tørre og ligger unna stien, monstrene og skattene, og beina hans finner
 * veien dit – en test passer på det.
 */
export const ALF_PLACES = {
  home: [-24, 32] as const,
  hubs: [2, 7, 14, 18] as const,
  sites: [[-16, 44, 0], [-25, 11, 0], [-14, 12, 0], [18, -5, 1], [-29, -27, 1], [33, -15, 1], [-4, -37, 2], [12, -34, 2], [-22, -53, 2], [-24, -69, 3], [20, -61, 3]] as const,
  /** Bærbuskene han finner maten sin på: tre i lysningen, to i hvert av de andre områdene. */
  bushes: [[-6, 20, 0], [5, 39, 0], [22, 19, 0], [-3, -26, 1], [16, -22, 1], [4, -35, 2], [28, -53, 2], [-12, -59, 3], [14, -72, 3]] as const,
};
/** Veien han går mellom to områder: langs stien, fra midten av det ene til midten av det andre. */
export function alfRoad(from: number, to: number): number[] {
  const a = ALF_PLACES.hubs[from] ?? 2, b = ALF_PLACES.hubs[to] ?? 2, out: number[] = [];
  for (let i = a; i !== b; i += a < b ? 1 : -1) out.push(...PATH[i]!);
  out.push(...PATH[b]!);
  return out;
}

function solids(): Solid[] {
  const out: Solid[] = [];
  for (const m of MUSHROOMS) {
    out.push({ id: m.id, shape: "disc", x: m.x, z: m.z, r: m.r * 0.94, top: m.top, h: Math.min(0.9, m.r * 0.4), ...(m.bounce ? { bounce: m.bounce } : {}), ...(m.gate ? { gate: m.gate } : {}) });
    out.push({ id: `${m.id}-stem`, shape: "disc", x: m.x, z: m.z, r: m.stem, top: m.top - 0.5, h: m.top + 3, tall: m.stem > 1, ...(m.gate ? { gate: m.gate } : {}) });
  }
  ROCKS.forEach((r, i) => out.push({ id: `rock${i}`, shape: "disc", x: r.x, z: r.z, r: r.r, top: r.y, h: r.h + 1 }));
  TREES.forEach((t, i) => out.push({ id: `tree${i}`, shape: "disc", x: t.x, z: t.z, r: t.r * 1.05, top: 40, h: 60, tall: true }));
  STUMPS.forEach((s, i) => out.push({ id: `stump${i}`, shape: "disc", x: s.x, z: s.z, r: s.r, top: s.top, h: 5 }));
  TABLES.forEach((t, i) => out.push({ id: `table${i}`, shape: "disc", x: t.x, z: t.z, r: 0.8, top: height(t.x, t.z) + 0.8, h: 1.2 }));
  // Stjernebrua: sjakkruter som stiger opp av elva.
  for (let i = 0; i < BRIDGE.rows; i++) { const r = bridgeRow(i); out.push({ id: `bridge${i}`, shape: "box", x: BRIDGE.x, z: r.z, w: BRIDGE.width, d: BRIDGE.step + 0.04, top: r.top, h: 0.5, gate: "bridge" }); }
  // Porter som sperrer til de åpner seg.
  const rootTop = height(DOORS.root.x, DOORS.root.z) + 6.8;
  out.push({ id: "root-door", shape: "box", x: DOORS.root.x, z: DOORS.root.z, w: 7.4, d: 1.1, top: rootTop, h: 9, until: "root", tall: true });
  out.push({ id: "castle-door", shape: "box", x: DOORS.castle.x, z: DOORS.castle.z, w: 7.6, d: 0.9, top: 14.5, h: 9, until: "castle", tall: true });
  for (const s of [-1, 1]) {
    out.push({ id: `tower${s}`, shape: "disc", x: s * 4.9, z: DOORS.castle.z, r: 1.45, top: 16.5, h: 12, tall: true });
    out.push({ id: `wing${s}`, shape: "box", x: s * WINGS.x, z: (WINGS.from + WINGS.to) / 2, w: WINGS.thick, d: WINGS.from - WINGS.to, top: WINGS.top, h: 8, tall: true });
    out.push({ id: `rootpost${s}`, shape: "disc", x: DOORS.root.x + s * 4.3, z: DOORS.root.z, r: 1.2, top: rootTop, h: 9, tall: true });
  }
  // Steinhella fossen renner over (taket i alkoven).
  out.push({ id: "fall-roof", shape: "box", x: FALL.x, z: -35.1, w: 6.4, d: 6, top: LEVELS.cliff - 0.35, h: 1.5 });
  // Øya og vannliljene.
  out.push({ id: "island", shape: "disc", x: 27.5, z: 4.4, r: 2.5, top: 0.25, h: 3 });
  out.push({ id: "lily1", shape: "disc", x: 22, z: 10.6, r: 1.35, top: -0.62, h: 0.4, move: { x: 2.6, period: 7 } });
  out.push({ id: "lily2", shape: "disc", x: 31.5, z: 9, r: 1.35, top: -0.62, h: 0.4, move: { z: 2.4, period: 6, phase: 0.3 } });
  // Søylene rundt arenaen og Soppkongens trone.
  for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * Math.PI * 2; if (Math.cos(a) > 0.85) continue; out.push({ id: `pillar${i}`, shape: "disc", x: ARENA.x + Math.sin(a) * (ARENA.r + 1.6), z: ARENA.z + Math.cos(a) * (ARENA.r + 1.6), r: 0.75, top: LEVELS.top + 3.4 + (i % 3) * 0.9, h: 6, tall: true }); }
  out.push({ id: "throne", shape: "box", x: 0, z: -76.4, w: 4.6, d: 2.4, top: LEVELS.top + 1.1, h: 2 });
  return out;
}

export const GAFFELSKOGEN: LevelShape = {
  minX: -46, maxX: 46, minZ: -88, maxZ: 54, height,
  water: [
    { level: SEA, inside: (x, z) => Math.abs(z - riverZ(x)) < riverHalf(x) + 2.4 },
    { level: POND.level, inside: (x, z) => Math.hypot(x - POND.x, z - POND.z) < POND.r + 0.5 },
    { level: POOL.level, inside: (x, z) => Math.hypot(x - POOL.x, z - POOL.z) < POOL.r + 0.4 },
  ],
  solids: solids(),
  fences: FENCES,
};
