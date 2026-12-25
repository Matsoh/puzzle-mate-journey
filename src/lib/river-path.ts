// Distances increase upstream (-Z). The path, camera and terrain all sample this profile.
export const BANKS = [
  { name: "Tåkebrygga", start: -10, land: -4.35, clue: "Send Glimt over vannet." },
  {
    name: "Den druknede landsbyen",
    start: 14,
    land: 17,
    clue: "Det lyser i husene. Hvem tente lyktene?",
  },
  { name: "Hviskeskogen", start: 33, land: 37, clue: "Se mellom røttene. Noe ser tilbake." },
  { name: "De tusen fossene", start: 56, land: 60, clue: "Følg hengebroen ned under elva." },
  { name: "Skyggesumpen", start: 109, land: 112, clue: "Hold deg på plankene mellom vannliljene." },
  {
    name: "De bundne ruinene",
    start: 129,
    land: 132,
    clue: "Send Glimt for å se hva som binder springeren.",
  },
  { name: "Elveborgen", start: 153, land: 156, clue: "Følg lyktene opp til borgporten." },
] as const;
export const BINDING = { bishop: "b6", knight: "d4", king: "e3" } as const;
export const LAST = 169;
export const PIER = { half: 3.95, front: -1.6, rear: 9.2, floor: 1.26 };
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export function smooth(x: number) {
  const t = clamp(x);
  return t * t * (3 - 2 * t);
}
export const blend = (d: number, start: number, end: number) => smooth((d - start) / (end - start));
export function bankAt(d: number) {
  for (let i = BANKS.length - 1; i > 0; i--) if (d >= BANKS[i]!.start) return i;
  return 0;
}
export const submerged = (d: number) => blend(d, 78, 90) - blend(d, 99, 111);
export const riverX = (d: number) =>
  6.3 * blend(d, 2, 18) -
  11.8 * blend(d, 26, 47) +
  14.5 * blend(d, 51, 77) -
  15.2 * blend(d, 100, 136) +
  10.2 * blend(d, 140, 154);
export const riverFloor = (d: number) =>
  PIER.floor -
  0.76 * blend(d, 1.6, 6) +
  0.64 * blend(d, 10, 16) +
  2.7 * blend(d, 31, 56) -
  1.47 * Math.sin(Math.PI * blend(d, 56, 76)) -
  3.28 * blend(d, 76, 83) -
  6.6 * (blend(d, 81, 91) - blend(d, 99, 109)) +
  0.29 * blend(d, 109, 112) +
  2.96 * blend(d, 127, 140) +
  3.92 * blend(d, 158, 169);
export const riverWidth = (d: number) =>
  PIER.half -
  2.42 * blend(d, 1.4, 2.4) +
  2.9 * blend(d, 13, 17) +
  0.62 * blend(d, 30, 35) -
  3.56 * blend(d, 50, 56) +
  2.15 * blend(d, 76, 82) -
  1.6 * blend(d, 105, 110) +
  3.35 * blend(d, 126, 132) -
  1.2 * blend(d, 147, 153) -
  0.5 * blend(d, 161, 168);

// One stable bit per guardian. The encounter starts a little beyond the map stop.
export const GUARDS = [
  {
    name: "Myrtrollet",
    start: 19,
    health: 2,
    spell: "Myrstein",
    line: "Jeg prøver å slippe steinen. Lenken vil ikke!",
    thanks: "Det er lenge siden jeg kunne åpne hånda. Kan jeg bli med deg?",
  },
  {
    name: "Skyggespinneren",
    start: 39,
    health: 2,
    spell: "Skyggenett",
    line: "Ikke trå i nettet. Jeg styrer det ikke lenger!",
    thanks: "Fri igjen! Skal jeg spinne et sikkerhetsnett for deg?",
  },
  {
    name: "Nattflygeren",
    start: 62,
    health: 2,
    spell: "Vingeslag",
    line: "Når jeg slår med vingene, må du hoppe!",
    thanks: "Nå kan jeg fly hvor jeg vil. Jeg vil helst fly med deg.",
  },
  {
    name: "Tåkeulven",
    start: 113,
    health: 3,
    spell: "Tåkeklo",
    line: "Følg sporene. De viser hvor klørne treffer.",
    thanks: "Du så meg gjennom tåka! Vil du ha en ulv i flokken?",
  },
  {
    name: "Den falne ridderen",
    start: 144,
    health: 3,
    spell: "Sverdhugg",
    line: "Bryt lenkene før sverdet mitt treffer deg!",
    thanks: "Forbannelsen er brutt. Skal vi gå til borgen sammen?",
  },
] as const;
export const freed = (mask: number, id: number) => (mask & (1 << id)) !== 0;
export const savedGuards = (mask: unknown, bank: number) => {
  if (typeof mask !== "number" || !Number.isInteger(mask) || mask < 0 || mask >= 1 << GUARDS.length)
    return 0;
  return mask & ((1 << Math.min(bank, GUARDS.length)) - 1);
};
