// Kjør med bun scripts/alf-signals.ts. Isolert forsøk, ingen spillfiler eller lagringer leses.
// Kan to nyfødte Alf-nett avtale en kode uten at vi bestemmer hva hvert tegn betyr?
// Vi låner de to første inngangene for én bit pluss konstanten, og de to første utgangene
// (uten medfødt preferanse). Ingen sult, søvn, vekst, drømmer eller vanlige skogshandlinger.
// Nettene er Alfs første nervesystem, beholdt uendret i alf-v2-net.ts. Hjernen han har i spillet nå, er en annen (roadmap 59).
import { newNet, prefer, teach, type Net as AlfState } from "./alf-v2-net";

const input = [
  [1, 0, 0, 0, 0, 0, 0, 0, 0, 1],
  [0, 1, 0, 0, 0, 0, 0, 0, 0, 1],
];
const pairCount = 64,
  rounds = [0, 100, 500, 1000, 2000];
const mask = 0b11;
const first = (s: AlfState, bit: number) => prefer(s, input[bit]!, mask)[0]!;
const newborn = (seed: number) => newNet(seed);
const policy = (s: AlfState) => [first(s, 0), first(s, 1)] as const;
type Policy = ReturnType<typeof policy>;

function train(index: number) {
  const sender = newborn(8765 + 2 * index),
    receiver = newborn(8766 + 2 * index);
  let seed = 20261225 + index;
  const draw = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const snapshot = () => ({ send: policy(sender), read: policy(receiver) });
  const results = [snapshot()];
  let baseline = 0;
  for (let i = 1; i <= rounds[rounds.length - 1]!; i++) {
    const side = Number(draw() < 0.5);
    const signal = Number(draw() >= first(sender, side));
    const guess = Number(draw() >= first(receiver, signal));
    // Begge får samme tilbakemelding, ett poeng for riktig side. Ingen fasit på signalet.
    const surprise = Number(guess === side) - baseline;
    teach(sender, input[side]!, mask, signal, surprise, 1);
    teach(receiver, input[signal]!, mask, guess, surprise, 1);
    baseline += 0.05 * surprise;
    if (rounds.includes(i)) results.push(snapshot());
  }
  return results;
}

const states = Array.from({ length: pairCount }, (_, i) => train(i));
const mean = (v: number[]) => v.reduce((a, b) => a + b) / v.length;
// Regn eksakt forventet treffandel med like sannsynlige sider og utforskningen fortsatt på.
// Halvparten av gangene er målet side 0, da må mottakeren svare 0, ellers 1.
function accuracy(send: Policy, read: Policy) {
  const chooseZero = (p: number) => p * read[0] + (1 - p) * read[1];
  return 0.5 * (chooseZero(send[0]) + 1 - chooseZero(send[1]));
}
const pct = (v: number[]) => (100 * mean(v)).toFixed(2) + " %";
console.table(
  rounds.map((runder, i) => {
    const pairs = states.map((results) => results[i]!);
    const rates = pairs.map((p) => accuracy(p.send, p.read));
    const swapped = pairs.flatMap((p) =>
      pairs.filter((q) => q !== p).map((q) => accuracy(p.send, q.read)),
    );
    const reversed = pairs.map((p) => accuracy([1 - p.send[0], 1 - p.send[1]], p.read));
    const strong = pairs.filter((_, i) => rates[i]! > 0.8);
    const firstCode = strong.filter((p) => p.send[0] > p.send[1]).length;
    return {
      runder,
      par: pairCount,
      sammen: pct(rates),
      byttet: pct(swapped),
      snudd: pct(reversed),
      utenTegn: pct(pairs.map((p) => accuracy([1, 1], p.read))),
      over80: strong.length,
      "tegn 0 betyr venstre blant disse": firstCode,
      "tegn 1 betyr venstre blant disse": strong.length - firstCode,
    };
  }),
);
