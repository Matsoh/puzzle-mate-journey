// Kjør med bun scripts/alf-brain.ts. Måler hjernen til Alf utenfor spillet: tolv liv på 12 000 steg i en flat prøveskog
// med fire områder, og de samme livene med deler av hjernen slått av. Ingen spillfiler eller lagringer leses.
// Tallene står i roadmap.md (punkt 59) – kjør dette om igjen når noe i src/adventure/alf.ts endres, og oppdater dem.
import { newAlf, tick, type AlfOpt, type AlfWorld } from "../src/adventure/alf";

const world = (): AlfWorld => ({ food: 0, areas: 4, home: [0, 0], hubs: [[0, 0], [0, -60], [0, -120], [0, -180]], sites: [[10, 0, 0], [-10, 4, 0], [6, -64, 1], [5, -120, 2], [0, -185, 3]], road: (_a, b) => [0, -60 * b], walkable: () => true, areaOf: (_x, z) => Math.max(0, Math.min(3, Math.round(-z / 60))), hero: null, night: false });
const ticks = 12000, seeds = Array.from({ length: 12 }, (_, i) => 100 + i * 17), mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
function life(seed: number, opt: AlfOpt) {
  const w = world(), s = newAlf(seed, w, 0); let pieces = 0, works = 0, well = 0, wins = 0, aims = 0, first = ticks;
  for (let i = 0; i < ticks; i++) {
    w.food += 0.5; w.night = i % 400 > 300; // et stjernebær hvert førtiende steg, natt en firedel av tiden
    for (const e of tick(s, w, opt)) { if (e.type === "piece") { pieces++; first = Math.min(first, i); } if (e.type === "work") works++; if (e.type === "aim") { aims++; if (e.won) wins++; } }
    well += (s.energy - 0.7 * s.hunger - 0.5 * s.sleep) / 100;
  }
  return { s, pieces, works, well: well / ticks, wins, aims, first };
}
const row = (hva: string, opt: AlfOpt) => {
  const r = seeds.map((x) => life(x, opt));
  return { hva, "biter bygget": mean(r.map((x) => x.pieces)).toFixed(1), "færrest": Math.min(...r.map((x) => x.pieces)), "ferdige byggverk": mean(r.map((x) => x.works)).toFixed(2), "første bit (steg)": mean(r.map((x) => x.first)).toFixed(0), "mål satt": mean(r.map((x) => x.aims)).toFixed(0), "mål nådd %": (100 * mean(r.map((x) => x.wins / Math.max(1, x.aims)))).toFixed(0), "celler grodd": mean(r.map((x) => x.s.cells.length)).toFixed(0), ferdigheter: mean(r.map((x) => x.s.skills.length)).toFixed(1), "kroppen (−1 til 1)": mean(r.map((x) => x.well)).toFixed(2), "lagret kB": (mean(r.map((x) => JSON.stringify(x.s).length)) / 1000).toFixed(1) };
};
console.table([row("hele hjernen", {}), row("uten søvnarbeid (ingen ferdigheter eller ideer)", { dream: false }), row("uten tanke (mål, men ingen plan)", { plan: false }), row("uten læring (bare lek og instinkt)", { learn: false })]);
