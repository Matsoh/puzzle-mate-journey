import { RUNES } from "./river-quests";
import { Chess } from "chess.js";
import { puzzleLine, DUEL_MS } from "./king";
import { GUARDS, clamp, riverWidth, riverX } from "./river-path";

// These positions are included in the local Lichess banks. Show the lesson only after play.
export const RIVER_LINES = [
  ["01Btz", "Bonden på c2 kan ikke slå dronningen på b3. Tårnet på c8 ville ha gitt sjakk."],
  [
    "00LNH",
    "Løperen på f5 angriper dronningen langs diagonalen mot kongen på b1. Bonden på g6 dekker løperen.",
  ],
  ["00IUW", "Dronningofferet på g3 lokker h-bonden bort. Tårnet får fri vei til h1."],
  [
    "00CMj",
    "Sjakk med e-bonden får kongen bort fra f2. Nå kan den svarte kongen gå til g3 og hjelpe h-bonden.",
  ],
  ["00aG8", "Doble tårnene i b-linjen. Når det første tårnet går til b1, må dronningen gi seg."],
  ["0ByKg", "Tårnsjakken på h3 lokker tårnet bort fra e2. Dronningen på c2 står ubeskyttet."],
  [
    "1amQa",
    "Ofre tårnet på h7. Da kommer kongen ut på h-linjen, der dronningen setter matt fra h5.",
  ],
  ["006pe", "Springeren sjakker fra f5 og dekker g7. Bonden på g6 er bundet til kongen."],
  ["01UyQ", "Fribonden lokker tårnet til d1. Tårnet på c1 binder det til kongen."],
  ["009BH", "Bonden på g7 er bundet av løperen på e5. Den kan ikke slå dronningen på h6."],
  ["0KjMN", "Tårnet på a7 binder b-bonden. Springeren kan gi sjakk på a6 og ta tårnet på b8."],
  [
    "1L7Zg",
    "Dronningen på g5 binder bonden til kongen. Springeren kan sjakke fra h5 og ta dronningen.",
  ],
] as const;

// Reserve Vargoth's three combinations for the castle, including on retries.
const guardLines = RIVER_LINES.map((_, i) => i).filter(
  (i) => !RUNES.slice(7).some((r) => r.line === i),
);

export class RiverTrial {
  readonly puzzle: ReturnType<typeof puzzleLine>;
  readonly lesson: string;
  seconds = 30;
  deadline = 0;
  cursor = 0;
  result: "wrong" | "timeout" | "fast" | "correct" | null = null;
  constructor(index: number) {
    const [id, lesson] = RIVER_LINES[index % RIVER_LINES.length]!;
    this.puzzle = puzzleLine(id);
    this.lesson = lesson;
  }
  get current() {
    return this.puzzle.line[this.cursor]!;
  }
  get next() {
    return this.puzzle.line[this.cursor + 1];
  }
  get solved() {
    return this.result === "correct" || this.result === "fast";
  }
  ready(now: number) {
    if (!this.deadline) this.deadline = now + DUEL_MS;
  }
  clock(now: number) {
    if (!this.deadline || this.result) return;
    this.seconds = Math.max(0, Math.ceil((this.deadline - now) / 1000));
    if (!this.seconds) this.result = "timeout";
  }
  move(from: string, to: string, now: number) {
    this.clock(now);
    if (!this.deadline || this.result || !this.next) return false;
    const chess = new Chess(this.current.fen);
    let move;
    try {
      move = chess.move({ from, to, promotion: "q" });
    } catch {
      return false;
    }
    const mate = chess.isCheckmate();
    if (!mate && (from !== this.next.from || to !== this.next.to)) {
      this.result = "wrong";
      return false;
    }
    if (mate || this.cursor + 2 >= this.puzzle.line.length) {
      this.cursor++;
      if (mate)
        this.puzzle.line[this.cursor] = {
          from: move.from,
          to: move.to,
          san: move.san,
          fen: chess.fen(),
          mate,
        };
      this.result = now - this.deadline + DUEL_MS <= 10000 ? "fast" : "correct";
    } else this.cursor += 2;
    return true;
  }
}

type Phase = "intro" | "warn" | "open" | "cast" | "hit" | "trial" | "lost" | "free";
type Hero = { x: number; z: number; y: number };
export type Mark = { x: number; d: number; rx: number; rd: number };
// Both the ring drawn on the terrain and collision use the same ellipse.
export function inMark(m: Mark, h: Hero) {
  return h.y < 0.62 && Math.hypot((m.x - h.x) / m.rx, (m.d + h.z) / m.rd) <= 1;
}

export class RiverFight {
  readonly guard: (typeof GUARDS)[number];
  phase: Phase = "intro";
  hp: number;
  hearts = 3;
  elapsed = 0;
  wave = 0;
  marks: Mark[] = [];
  power = 1;
  trial: RiverTrial | null = null;
  feedback = "";
  constructor(
    readonly id: number,
    public shield: boolean,
    private question: number,
    readonly practice = false,
    readonly hunt = false,
  ) {
    this.guard = GUARDS[id]!;
    this.hp = this.guard.health + (hunt && id > 0 ? 1 : 0);
  }
  get depth() {
    return this.guard.start + 7;
  }
  get magic() {
    return this.wave % 2 === 1;
  }
  get warning() {
    if (this.hunt) return (this.magic ? 1.64 : 1.47) - this.id * 0.095;
    return (this.magic ? 2.25 : 2.04) - this.id * 0.1;
  }
  get snare() {
    return this.hunt && (this.magic || this.id === 3);
  }
  get frozen() {
    return this.phase === "trial" || this.phase === "lost" || this.phase === "free";
  }
  get key() {
    return [
      this.phase,
      this.hp,
      this.hearts,
      this.shield,
      this.wave,
      this.trial?.seconds,
      this.trial?.cursor,
      this.trial?.result,
      this.feedback,
      this.phase === "warn" && this.warning - this.elapsed < 0.34,
    ].join("-");
  }
  get cue() {
    switch (this.phase) {
      case "intro":
        return this.practice ? "Klar for en vennskapskamp? Se etter gullringen!" : this.guard.line;
      case "warn":
        if (this.snare)
          return this.magic
            ? "Lilla nett! Løp ut av feltet, hopp hjelper ikke."
            : "Ulven følger deg. Bytt side nå!";
        return this.warning - this.elapsed < 0.34
          ? "Hopp nå!"
          : this.id === 2 && !this.magic
            ? "Hopp når ringen lukker seg!"
            : this.magic
              ? "Lilla treff gir en sjakkgåte. Vik unna!"
              : "Ut av det røde feltet!";
      case "open":
        return this.power > 1 ? "Kast Superglimt!" : "Kast Glimt nå!";
      case "cast":
        return this.power > 1 ? "Superglimt!" : "Glimt!";
      case "hit":
        return this.hp ? "Lenken slår sprekker!" : "Forbannelsen er brutt!";
      default:
        return "";
    }
  }
  private enter(p: Phase) {
    this.elapsed = 0;
    this.phase = p;
  }
  private warn(hero: Hero) {
    this.feedback = "";
    const d = -hero.z,
      x = hero.x;
    const target = { x, d, rx: this.magic ? 1.52 : 1.24, rd: 1.34 };
    if (this.magic) this.marks = [target];
    else if (this.id === 1)
      this.marks = [target, { ...target, x: x + (x > riverX(d) ? -2.5 : 2.5) }];
    else if (this.id === 2) this.marks = [{ x: riverX(d), d, rx: riverWidth(d) + 1, rd: 1.16 }];
    else if (this.id === 3) this.marks = [{ x, d, rx: 0.91, rd: 3.2 }];
    else if (this.id === 4)
      this.marks = [
        { x, d, rx: 3.15, rd: 0.94 },
        { x, d, rx: 0.94, rd: 3.15 },
      ];
    else this.marks = [target];
    this.enter("warn");
  }
  get flight() {
    return clamp(1 - (this.warning - this.elapsed) / 0.87);
  }
  private impact(hero: Hero) {
    const hit = this.marks.some((m) => inMark(m, this.snare ? { ...hero, y: 0 } : hero));
    if (!hit) this.feedback = "Unna!";
    else if (this.shield) {
      this.shield = false;
      this.feedback = "Skjoldet tok treffet";
    } else if (this.magic) {
      const index = this.question++;
      this.trial = new RiverTrial(guardLines[index % guardLines.length]!);
      this.enter("trial");
      return;
    } else {
      this.hearts--;
      this.feedback = "Du mistet et hjerte";
    }
    this.enter(this.hearts ? "open" : "lost");
  }
  resume() {
    if (this.phase !== "trial" || !this.trial?.result) return;
    if (this.trial.solved) {
      this.shield = true;
      if (this.trial.result === "fast") this.power = 2;
    } else this.hearts--;
    this.trial = null;
    this.enter(this.hearts ? "open" : "lost");
  }
  step(dt: number, hero: Hero, glim: boolean) {
    if (this.frozen) return;
    this.elapsed += dt;
    switch (this.phase) {
      case "intro":
        if (this.elapsed >= 2.9) this.warn(hero);
        break;
      case "warn":
        if (this.hunt && this.id === 3 && this.elapsed < this.warning * 0.44) {
          this.marks[0]!.x = hero.x;
          this.marks[0]!.d = -hero.z;
        }
        if (this.elapsed >= this.warning) this.impact(hero);
        break;
      case "open":
        if (glim) this.enter("cast");
        else if (this.elapsed >= (this.hunt ? 2.35 - this.id * 0.16 : 3.25)) {
          this.wave++;
          this.warn(hero);
        }
        break;
      case "cast":
        if (this.elapsed >= 0.54) {
          this.hp = Math.max(0, this.hp - this.power);
          this.power = 1;
          this.enter("hit");
        }
        break;
      case "hit":
        if (this.elapsed >= 0.84) {
          if (!this.hp) this.enter("free");
          else {
            this.wave++;
            this.warn(hero);
          }
        }
        break;
    }
  }
}
