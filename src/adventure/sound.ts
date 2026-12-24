// Lyden i eventyret: små effekter og en rolig, egenkomponert melodi – alt laget med oscillatorer, ingen lydfiler.
import { audio } from "@/lib/sound";

let bus: GainNode | null = null, busCtx: AudioContext | null = null;
function out(a: AudioContext): GainNode {
  if (bus && busCtx === a) return bus;
  bus = a.createGain(); busCtx = a; bus.gain.value = 0.85;
  const c = a.createDynamicsCompressor(); c.threshold.value = -14; c.ratio.value = 5; bus.connect(c).connect(a.destination);
  return bus;
}
function note(f: number, o: { at?: number; dur?: number; vol?: number; type?: OscillatorType; to?: number; attack?: number } = {}) {
  const a = audio(); if (!a) return;
  const osc = a.createOscillator(), g = a.createGain(), t = a.currentTime + (o.at ?? 0), d = o.dur ?? 0.2;
  osc.type = o.type ?? "triangle"; osc.frequency.setValueAtTime(f, t); if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + d);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(o.vol ?? 0.12, t + (o.attack ?? 0.008)); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  osc.connect(g).connect(out(a)); osc.start(t); osc.stop(t + d + 0.03);
}
let hiss: AudioBuffer | null = null;
function noise(dur: number, vol: number, freq: number, to = freq, q = 0.8) {
  const a = audio(); if (!a) return;
  if (!hiss || hiss.sampleRate !== a.sampleRate) { hiss = a.createBuffer(1, a.sampleRate, a.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(), t = a.currentTime; s.buffer = hiss; f.type = "bandpass"; f.Q.value = q; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(f).connect(g).connect(out(a)); s.start(t, Math.random() * 0.5, dur + 0.05);
}
const PENTA = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5, 1567.98, 1760];
let combo = 0, comboAt = 0;
export const sfx = {
  jump: (n: number) => { note([330, 392, 494][n - 1] ?? 330, { to: [560, 680, 990][n - 1] ?? 560, dur: 0.16 + n * 0.03, vol: 0.1, type: "square" }); if (n === 3) [784, 988, 1319].forEach((f, i) => note(f, { at: 0.05 + i * 0.05, dur: 0.18, vol: 0.06 })); },
  land: (v: number) => noise(0.12, Math.min(0.22, 0.04 + v * 0.012), 420, 160),
  step: () => noise(0.05, 0.035, 900 + Math.random() * 500, 420),
  bounce: () => { note(180, { to: 760, dur: 0.28, vol: 0.16, type: "sine" }); note(360, { to: 1500, dur: 0.24, vol: 0.05 }); },
  splash: () => { noise(0.5, 0.3, 1400, 340, 0.5); note(420, { to: 110, dur: 0.3, vol: 0.1, type: "sine" }); },
  glim: () => { note(880, { to: 1760, dur: 0.2, vol: 0.05, type: "sine" }); noise(0.18, 0.04, 3000, 5200); },
  lift: () => note(520, { to: 1180, dur: 0.24, vol: 0.09, type: "sine" }),
  /** Blåklokker spiller en stigende skala når man tar dem tett. */
  bell: () => { const now = Date.now(); combo = now - comboAt < 1600 ? combo + 1 : 0; comboAt = now; const f = PENTA[Math.min(PENTA.length - 1, combo)]!; note(f, { dur: 0.5, vol: 0.12, type: "sine" }); note(f * 2.01, { dur: 0.34, vol: 0.045, type: "sine" }); note(f * 3, { dur: 0.16, vol: 0.02, type: "sine" }); },
  notice: () => { note(660, { dur: 0.08, vol: 0.1, type: "square" }); note(990, { at: 0.07, dur: 0.14, vol: 0.1, type: "square" }); },
  bonk: () => { note(240, { to: 120, dur: 0.18, vol: 0.16, type: "square" }); note(900, { to: 500, at: 0.05, dur: 0.2, vol: 0.05 }); },
  cheer: () => [523, 659, 784, 1047].forEach((f, i) => note(f, { at: i * 0.07, dur: 0.16, vol: 0.06 })),
  hop: (tile: number) => note(PENTA[tile % PENTA.length]!, { dur: 0.22, vol: 0.12 }),
  wrong: () => { note(196, { to: 130, dur: 0.35, vol: 0.12, type: "sawtooth" }); },
  tick: () => note(1200, { dur: 0.04, vol: 0.04, type: "square" }),
  tile: (i: number) => { note(PENTA[Math.min(9, i)]! / 2, { dur: 0.35, vol: 0.13 }); noise(0.16, 0.08, 700, 300); },
  rumble: () => { noise(1.5, 0.22, 140, 70, 0.6); note(58, { dur: 1.4, vol: 0.18, type: "sine" }); },
  coin: (i: number) => { note(1319, { at: i * 0.055, dur: 0.06, vol: 0.05, type: "square" }); note(1760, { at: i * 0.055 + 0.045, dur: 0.16, vol: 0.05, type: "square" }); },
  /** Stjernen: en egen liten fanfare. */
  star: () => { [392, 523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => { note(f, { at: i * 0.095, dur: 0.34, vol: 0.13 }); note(f / 2, { at: i * 0.095, dur: 0.3, vol: 0.07, type: "sine" }); }); [1046.5, 1318.5, 1568].forEach((f) => note(f, { at: 0.62, dur: 1.5, vol: 0.075 })); note(130.8, { at: 0.62, dur: 1.4, vol: 0.12, type: "sine" }); },
  /** Livet rundt: `k` er hvor nær det er (0–1). */
  chirp: (k = 1) => { const f = 2600 + Math.random() * 900; [0, 0.09, 0.2].forEach((at, i) => note(f * (i === 1 ? 1.12 : 1), { at, to: f * 1.25, dur: 0.07, vol: 0.022 * k, type: "sine" })); },
  flutter: (k = 1) => { for (let i = 0; i < 5; i++) setTimeout(() => noise(0.07, 0.05 * k, 1500, 700, 0.5), i * 55); },
  plop: (k = 1) => { note(420, { to: 110, dur: 0.14, vol: 0.09 * k, type: "sine" }); noise(0.16, 0.035 * k, 2400, 900); },
  pop: () => note(700, { to: 1250, dur: 0.07, vol: 0.06, type: "sine" }),
  /** Alfs sang: tonene han selv har funnet på, som trinn i skalaen. */
  alf: (notes: number[]) => notes.slice(0, 12).forEach((n, i) => note(PENTA[Math.max(0, Math.min(PENTA.length - 1, n))]! / 2, { at: i * 0.17, dur: 0.24, vol: 0.05, type: "triangle" })),
  buy: () => { [988, 1319, 1568, 2093].forEach((f, i) => note(f, { at: i * 0.06, dur: 0.2, vol: 0.07, type: "square" })); note(2637, { at: 0.26, dur: 0.5, vol: 0.06, type: "sine" }); },
  gold: () => [659, 988, 1319, 1976].forEach((f, i) => note(f, { at: i * 0.08, dur: 0.5, vol: 0.09, type: "sine" })),
};

// Melodien: fire takter som går i ring, med små variasjoner så den ikke blir masete.
const CHORDS = [[196, 246.94, 293.66], [164.81, 220, 261.63], [174.61, 220, 293.66], [196, 246.94, 329.63]], LEAD = [0, 2, 4, 2, 5, 4, 2, 0, 1, 2, 4, 5, 4, 2, 1, -1];
export class Music {
  private nextAt = 0; private beat = 0;
  /** 0 = rolig skog, 1 = ruinen: dypere og litt mer spenning. */
  mood = 0;
  update(playing: boolean) {
    const a = playing ? audio() : null; if (!a) { this.nextAt = 0; return; }
    if (!this.nextAt || this.nextAt < a.currentTime - 0.5) this.nextAt = a.currentTime + 0.4;
    const step = 0.29;
    while (this.nextAt < a.currentTime + 0.35) {
      const b = this.beat++, bar = Math.floor(b / 8) % 4, ch = CHORDS[bar]!, w = this.nextAt - a.currentTime, low = this.mood > 0.5 ? 0.5 : 1;
      if (b % 8 === 0) { note(ch[0]! / 2, { at: w, dur: 1.9, vol: 0.075, type: "sine", attack: 0.04 }); for (const f of ch) note(f * low, { at: w, dur: 2.2, vol: 0.016, type: "sine", attack: 0.35 }); }
      if (b % 2 === 1) note(ch[(b >> 1) % 3]! * 2 * low, { at: w, dur: 0.22, vol: 0.024 });
      const phrase = Math.floor(b / 32) % 4, m = LEAD[(b >> 1) % 16]!; if (b % 2 === 0 && phrase !== 3 && m >= 0 && !(phrase === 1 && b % 8 === 6)) note(PENTA[Math.min(9, m + (phrase === 2 ? 2 : 0))]! * (this.mood > 0.5 ? 0.5 : 1), { at: w, dur: 0.42, vol: 0.036, type: "triangle" });
      this.nextAt += step;
    }
  }
}
