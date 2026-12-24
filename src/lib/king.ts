// Soppkongens spillbrett. Koordinater er i meter fra midten av ruinen.
// Kampen har ingen avhengighet til grafikk, React, lagring eller en sjakkmotor.
import { Chess } from "chess.js";
import bank from "@/data/trainer-bank.json";
import { PUZZLES } from "@/lib/puzzles";
import { adventureOf, gameResult, stationState } from "@/lib/adventure";
import { withCredit, type Progress } from "@/lib/progress";
import { FEEL } from "@/adventure/controller";

export const KING = "w1:boss";
export const HEARTS = 3;
export const DUEL_MS = 30_000;
export const WINDOW = 3;
export const PHASES = ["Den sovende kongen", "Kongens raseri", "Den siste gaffelen"];
export const PIECES = {
  pawn: "Bonden",
  rook: "Tårnet",
  knight: "Springeren",
  bishop: "Løperen",
  queen: "Dronningen",
  spore: "Giftsporene",
};
export type Kind = keyof typeof PIECES;
export type Phase = 1 | 2 | 3;
export type Mode =
  | "intro"
  | "warning"
  | "attack"
  | "duel"
  | "answer"
  | "open"
  | "shot"
  | "hit"
  | "lost"
  | "finish"
  | "won";
type Point = { x: number; z: number };
export type Attack = { kind: Kind; start: Point; end: Point };
export type Controls = { right: number; up: number; jump: boolean; glim: boolean };
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const sq = (v: number) => (Math.floor(v / 1.8) + 0.5) * 1.8;
export const width = (phase: Phase) => (phase === 3 ? 3.6 : 5.4);
export const KING_XP = 100;
export const startingHealth = (phase: Phase) => 12 - phase * 3;

export function savePhase(p: Progress, phase: Phase) {
  const a = adventureOf(p);
  if (phase === 1 || stationState(a, KING) !== "open" || phase <= (a.kingPhase ?? 1)) return p;
  return { ...p, adventure: { ...a, kingPhase: phase } };
}

// Begge veier deler førstegangspremien. Repetisjon av Glimt-kampen er gratis øving.
export function kingVictory(p: Progress, day: string) {
  if (stationState(adventureOf(p), KING) !== "open") return p;
  const result = gameResult(p, KING, "win", day);
  return result.reward.first ? withCredit(result.p, "gaffelskogen:king", KING_XP) : p;
}

// Lichess-stillingene som allerede er med i spillet. Start etter motstanderens
// siste trekk. Den siste oppgaven er et dronningoffer fulgt av en kongegaffel.
const deck = {
  pawn: ["00ieR", "02GU0"],
  rook: ["1Fze1", "15agt", "1Jy67", "00gyK"],
  knight: ["0KjMN", "006pe", "0dPMD"],
  bishop: ["0KZw0", "0z3QA", "18cuc", "0qC49"],
  queen: ["0UlF5", "00Nf5", "009BH", "1MhlH"],
  spore: ["00Nf5", "0KZw0", "0UlF5"],
  final: ["1Ecun"],
};
export const KING_PUZZLES = [...new Set(Object.values(deck).flat())];
// Only shown after a timed attempt. Keep each explanation tied to its position.
const lesson: Record<string, string> = {
  "00ieR": "Skyv a-bonden. Tar tårnet på b5, står ditt eget tårn klart på b1.",
  "02GU0": "Kongen kan slå tårnet på c4. Etter b6 kan a-bonden rykke fram mens kongen støtter den.",
  "1Fze1": "Ofre det første tårnet på h1. Det andre følger etter og setter matt.",
  "15agt": "Lok tårnet bort fra f1 med to sjakker. Da mister dronningen på f5 forsvaret sitt.",
  "1Jy67": "Med sjakk på g3 rydder tårnet diagonalen fra f6 til dronningen på b2.",
  "00gyK": "Ta c-linjen med tårnet. Sjakk på c1 hjelper b-bonden mot forvandling.",
  "0KjMN": "På a6 angriper springeren både kongen og tårnet på b8.",
  "006pe": "Springeren gir sjakk på f5 og dekker g7, der dronningen setter matt.",
  "0dPMD": "Sjakk med springeren på e6 dekker også mattfeltet g7.",
  "0KZw0": "Løperen gir sjakk på g3. Når kongen flytter, faller tårnet på c7. Det kalles et spyd.",
  "0z3QA": "Løperen gir sjakk fra h6 og beskytter dronningen når den går til g7.",
  "18cuc": "Begge løperne trengs. Den på e7 dekker fluktfeltene, den andre slår på c6.",
  "0qC49": "Løperen på e5 angriper dronningen. Når den flytter, faller tårnet på g3.",
  "0UlF5": "Sjakk fra b3 driver kongen til a5. Bonden på a2 dekker b3 og løperen dekker b4.",
  "00Nf5": "Gi sjakk langs diagonalen fra b6. Etter sjakken faller løperen på b2.",
  "009BH": "Løperen på e5 beskytter g7. La dronningen gå via h6 for å sette matt.",
  "1MhlH": "Dronningen går til b1 med sjakk. Hvit må blokkere med sin egen dronning.",
  "1Ecun":
    "Offeret på f6 lokker kongen inn i gaffelen. Fra d5 angriper springeren både konge og dronning.",
};
export function puzzleLine(id: string) {
  const q = PUZZLES.find((p) => p.id === id) ?? bank.find((p) => p.id === id);
  if (!q) throw new Error("Ukjent oppgave " + id);
  const game = new Chess(q.fen);
  const line = q.moves.split(" ").map((uci) => {
    const move = game.move(uci);
    return {
      from: move.from,
      to: move.to,
      san: move.san,
      fen: game.fen(),
      mate: game.isCheckmate(),
    };
  });
  return {
    id,
    rating: q.rating,
    lesson: lesson[id],
    line,
    white: line[0]!.fen.split(" ")[1] === "w",
  };
}
type Puzzle = ReturnType<typeof puzzleLine>;
const order: Record<Phase, Kind[]> = {
  1: ["pawn", "rook", "pawn", "rook"],
  2: ["bishop", "knight", "spore", "rook", "knight", "bishop"],
  3: ["queen", "knight", "bishop", "spore", "queen", "rook"],
};

// Legg den varslede banen gjennom ruten han sto på da brikken ble kastet.
// Ingen brikker følger etter spilleren når varselet er gitt.
export function paths(phase: Phase, n: number, hero: Point): Attack[] {
  const sequence = order[phase],
    kind = sequence[n % sequence.length]!;
  const x = sq(hero.x),
    z = sq(hero.z),
    side = x > 0 ? -1 : 1;
  const lane = (kind: Kind, x0: number, z0: number, x1: number, z1: number): Attack => ({
    kind,
    start: { x: x0, z: z0 },
    end: { x: x1, z: z1 },
  });
  const file = (k: Kind, pos: number) => lane(k, pos, -2.7, pos, 6.3);
  const row = () => lane(kind, -6.3 * side, z, 6.3 * side, z);
  function diagonal(direction: number) {
    const before = Math.min(z + 2.7, 6.3 + x * direction);
    const after = Math.min(6.3 - z, 6.3 - x * direction);
    return lane(kind, x - before * direction, z - before, x + after * direction, z + after);
  }
  switch (kind) {
    case "pawn":
      return [file(kind, x), file(kind, x + 3.6 * side)];
    case "rook":
      return [n % 4 === 3 ? row() : file(kind, x)];
    case "bishop":
      return [diagonal(n % 2 ? -side : side)];
    case "knight":
      return [lane(kind, x + 1.8 * side, z - 3.6, x, z)];
    case "queen":
      return [row(), file(kind, x), ...(n % 6 === 4 ? [diagonal(side)] : [])];
    case "spore":
      return [lane(kind, x, z, x, z), lane(kind, -x, 3.6 - z, -x, 3.6 - z)];
  }
}

export function projectile(a: Attack, k: number) {
  const knight = a.kind === "knight",
    f = clamp(k, 0, 1);
  const t = knight ? Math.min(f / 0.8, 1) : f;
  return {
    x: a.start.x + (a.end.x - a.start.x) * t,
    z: a.start.z + (a.end.z - a.start.z) * t,
    y: knight ? Math.sin(t * Math.PI) * 3.6 : 0,
    radius: a.kind === "spore" ? 1.42 : knight ? 1.12 : 0.94,
  };
}

export class KingFight {
  mode: Mode = "intro";
  phase: Phase;
  hp: number;
  hearts = HEARTS;
  elapsed = 0;
  time = 0;
  wave = 0;
  volley = 0;
  attacks: Attack[] = [];
  hero = { x: 0.9, z: 2.7, y: 0, vy: 0, vx: 0, vz: 0, face: Math.PI };
  from: Point = { x: 0, z: 0 };
  shield = 0;
  power = 1;
  damage = 0;
  puzzle: Puzzle | null = null;
  piece: Kind | "final" = "pawn";
  cursor = 0;
  deadline = 0;
  seconds = 30;
  outcome: "fast" | "correct" | "wrong" | "timeout" | null = null;
  private used = new Set<string>();
  private turn = 0;
  constructor(
    phase: Phase = 1,
    private seed = 0,
  ) {
    this.phase = phase;
    this.hp = startingHealth(phase);
  }
  get frozen() {
    return ["duel", "answer", "lost", "won"].includes(this.mode);
  }
  get warning() {
    return 2.1 - this.phase * 0.2;
  }
  get duration() {
    return 2.15 - this.phase * 0.21;
  }
  get final() {
    return this.hp === 0;
  }
  get conquered() {
    return (
      this.final &&
      this.piece === "final" &&
      (this.outcome === "fast" || this.outcome === "correct")
    );
  }
  private previousX = 0;
  private destinationX = 0;
  get kingX() {
    const k = this.mode === "warning" ? Math.min(1, this.elapsed * 2) : 1;
    return this.previousX + (this.destinationX - this.previousX) * k;
  }
  private enter(mode: Mode) {
    this.mode = mode;
    this.elapsed = 0;
  }
  private warn() {
    this.previousX = this.kingX;
    this.attacks = paths(this.phase, this.wave++, this.hero);
    this.destinationX = this.phase === 1 ? 0 : 2.22 * Math.sin(this.wave * 1.91);
    this.enter("warning");
  }
  begin() {
    if (this.mode === "intro") this.warn();
  }
  retry() {
    if (this.mode !== "lost") return;
    this.hp = startingHealth(this.phase);
    this.outcome = null;
    this.puzzle = null;
    this.hearts = HEARTS;
    this.power = 1;
    this.shield = 0;
    this.hero = { x: 0.9, z: 2.7, y: 0, vy: 0, vx: 0, vz: 0, face: Math.PI };
    this.wave = this.volley = 0;
    this.warn();
  }
  private ask(kind: Kind | "final") {
    const ids = deck[kind];
    if (ids.every((id) => this.used.has(id))) ids.forEach((id) => this.used.delete(id));
    const available = ids.filter((id) => !this.used.has(id));
    const id = available[(this.seed + this.turn++) % available.length]!;
    this.used.add(id);
    this.puzzle = puzzleLine(id);
    this.outcome = null;
    this.cursor = 0;
    this.piece = kind;
    this.seconds = 30;
    this.deadline = 0;
    this.enter("duel");
  }
  ready(now: number) {
    if (this.mode === "duel" && !this.deadline) this.deadline = now + DUEL_MS;
  }
  clock(now: number) {
    if (this.mode !== "duel" || !this.deadline) return;
    this.seconds = Math.max(0, Math.ceil((this.deadline - now) / 1000));
    if (!this.seconds) this.answer("timeout");
  }
  move(from: string, to: string, now: number) {
    this.clock(now);
    if (this.mode !== "duel" || !this.deadline || !this.puzzle) return false;
    const line = this.puzzle.line,
      next = line[this.cursor + 1]!;
    const board = new Chess(line[this.cursor]!.fen);
    let played;
    try {
      played = board.move({ from, to, promotion: "q" });
    } catch {
      return false;
    }
    if (board.isCheckmate() || (from === next.from && to === next.to)) {
      if (board.isCheckmate() || this.cursor + 2 >= line.length) {
        this.cursor++;
        this.puzzle = {
          ...this.puzzle,
          line: [
            ...line.slice(0, this.cursor),
            {
              fen: board.fen(),
              from: played.from,
              to: played.to,
              san: played.san,
              mate: board.isCheckmate(),
            },
          ],
        };
        this.answer(now <= this.deadline - 20_000 ? "fast" : "correct");
      } else this.cursor += 2; // Hopp til stillingen etter det lagrede svaret.
      return true;
    }
    this.answer("wrong");
    return false;
  }
  private answer(result: NonNullable<KingFight["outcome"]>) {
    this.outcome = result;
    if (result === "wrong" || result === "timeout") this.hearts--;
    else if (!this.final) {
      this.shield = 5.5;
      this.power = result === "fast" ? 2 : 1;
    }
    this.enter("answer");
  }
  resume() {
    if (this.mode !== "answer") return;
    if (!this.hearts) {
      this.enter("lost");
      return;
    }
    if (this.final) {
      if (this.outcome === "fast" || this.outcome === "correct") this.enter("finish");
      else this.ask("final");
    } else if (this.outcome === "wrong" || this.outcome === "timeout") {
      this.volley = 0;
      this.warn();
    } else this.enter("open");
  }
  step(dt: number, input: Controls, now: number) {
    this.clock(now);
    if (this.frozen) return;
    this.time += dt;
    this.elapsed += dt;
    if (this.mode === "intro") {
      if (this.elapsed >= 5 || input.glim) this.begin();
      return;
    }
    if (this.mode === "finish") {
      if (this.elapsed >= 3.3) this.enter("won");
      return;
    }
    const h = this.hero;
    // Count shield time only while the king is on the offensive.
    if (this.mode === "warning" || this.mode === "attack")
      this.shield = Math.max(0, this.shield - dt);
    h.vx = input.right * FEEL.run;
    h.vz = -input.up * FEEL.run;
    const bound = width(this.phase) - FEEL.radius;
    h.x = clamp(h.x + h.vx * dt, -bound, bound);
    h.z = clamp(h.z + h.vz * dt, -1.8 + FEEL.radius, 5.4 - FEEL.radius);
    if (h.y === 0 && input.jump) h.vy = FEEL.jump[1];
    h.vy -= FEEL.gravity * dt;
    h.y = Math.max(0, h.y + h.vy * dt);
    if (!h.y) h.vy = 0;
    h.face =
      Math.hypot(h.vx, h.vz) > 0.1
        ? Math.atan2(h.vx, h.vz)
        : Math.atan2(this.kingX - h.x, -5 - h.z);
    switch (this.mode) {
      case "warning":
        if (this.elapsed >= this.warning) this.enter("attack");
        break;
      case "attack": {
        const k = this.elapsed / this.duration;
        for (const a of this.attacks) {
          const p = projectile(a, k);
          // Bare nedslaget til springeren teller. Hopp over lave brikker og sporer.
          if (a.kind === "knight" && k < 0.79) continue;
          if (Math.hypot(p.x - h.x, p.z - h.z) <= p.radius && h.y <= 0.86 && !this.shield) {
            this.ask(a.kind);
            return;
          }
        }
        if (k >= 1) {
          if (++this.volley < this.phase) this.warn();
          else this.enter("open");
        }
        break;
      }
      case "open":
        if (input.glim && this.elapsed <= WINDOW) {
          this.from = { ...h };
          this.enter("shot");
        } else if (this.elapsed >= WINDOW) {
          this.volley = 0;
          this.warn();
        }
        break;
      case "shot":
        if (this.elapsed >= 0.44) {
          this.damage = Math.min(this.hp, this.power);
          this.hp -= this.damage;
          this.power = 1;
          this.enter("hit");
        }
        break;
      case "hit":
        if (this.elapsed >= 1.06) {
          if (!this.hp) this.ask("final");
          else {
            const phase = this.hp <= 3 ? 3 : this.hp <= 6 ? 2 : 1;
            if (phase !== this.phase) {
              this.wave = 0;
              this.phase = phase;
            }
            this.volley = 0;
            this.warn();
          }
        }
        break;
    }
  }
}
