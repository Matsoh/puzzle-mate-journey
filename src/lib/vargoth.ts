import { adventureOf, eloOf, type AdventureState } from "./adventure";
import { clamp, riverX, riverWidth } from "./river-path";
import { RUNES, hasRune, canFaceDragon, liberated } from "./river-quests";

export type RiverEvent = { rune: number } | { phase: 2 | 3 } | { nest: true };
// Always re-read the profile here. Repeating a callback or abandoning an arena never grants a win.
export function advanceRiver<T extends { adventure?: AdventureState | undefined }>(
  p: T,
  event: RiverEvent,
): T {
  const a = adventureOf(p);
  if (!a.riverDock) return p;
  if ("nest" in event) {
    if (!liberated(a) || (a.dragonSteps ?? 0) >= 3) return p;
    a.dragonSteps = (a.dragonSteps ?? 0) + 1;
  } else if ("phase" in event) {
    if (!canFaceDragon(a, eloOf(a)) || event.phase !== (a.vargothPhase ?? 1) + 1) return p;
    a.vargothPhase = event.phase;
  } else {
    const i = event.rune,
      r = RUNES[i];
    if (!r || !Number.isInteger(i) || (a.riverBank ?? 0) < r.bank || hasRune(a, i)) return p;
    if ((i === 3 || i === 4 || i >= 8) && !hasRune(a, i - 1)) return p;
    if (i >= 7 && (!canFaceDragon(a, eloOf(a)) || a.vargothPhase !== 3)) return p;
    a.riverRunes = (a.riverRunes ?? 0) | (1 << i);
    if (i === 9) a.vargothPhase = 4;
  }
  return { ...p, adventure: a };
}
export const ARENA_D = 156;
export const RAFT_GAP = 1.78;
export const SCALE_X = 1.94;
export const alcoves = [
  { d: 88.6, side: 1, gem: 40, name: "Lyktvika" },
  { d: 97.8, side: -1, gem: 45, name: "Stjernebrønnen" },
];
export const poison = [
  { d: 117.8, side: -1 },
  { d: 121, side: 1 },
  { d: 125.4, side: -1 },
];
export const riverGems = Array.from({ length: 75 }, (_, i) => {
  const cove = alcoves.find((c) => c.gem === i);
  if (cove) return { d: cove.d, x: riverX(cove.d) + cove.side * 2.8, id: "w2:bell:" + i };
  const d = i === 0 ? -1 : 2.4 + i * 2.14;
  const offset = (i % 4 === 0 ? 0.91 : 0.74) * Math.sin(i * 2.37) * (riverWidth(d) - 0.45);
  return { d, x: riverX(d) + offset, id: "w2:bell:" + i };
});
export const rapids = [
  { d: 82, side: -1 },
  { d: 86, side: 1 },
  { d: 91, side: -1 },
  { d: 96, side: 1 },
  { d: 100, side: 0 },
];

export type ActionHero = { x: number; y: number; vy: number; face: number };
export class VargothFight {
  hearts = 3;
  hits = 0;
  round = 0;
  elapsed = 0;
  aim = 0;
  lane = 0;
  target = 1;
  mode: "intro" | "fire" | "scale" | "cast" | "jump" | "lost" | "won" = "intro";
  airborne = false;
  feedback = "";
  constructor(readonly phase: 1 | 2) {}
  get duration() {
    return this.phase === 1 ? 1.65 - this.hits * 0.16 : 2.25 - this.hits * 0.16;
  }
  get fraction() {
    return clamp(this.elapsed / this.duration);
  }
  get exposed() {
    return this.mode === "scale" || this.mode === "cast";
  }
  get aligned() {
    return Math.abs(this.offset - this.target * SCALE_X) < 0.79;
  }
  get frozen() {
    return this.mode === "lost" || this.mode === "won";
  }
  private offset = 0;
  get cue() {
    if (this.mode === "lost") return "Strømmen tok deg. Prøv fasen igjen!";
    if (this.mode === "won") return this.phase === 1 ? "Skjellene brast!" : "Du er over!";
    if (this.mode === "intro")
      return this.phase === 1
        ? "Vik til siden for vannkanonen. Treff tre gylne skjell!"
        : "Hopp til den gylne steinen før din synker!";
    if (this.mode === "fire") return "Ut av vannstrålen! Hopp alene hjelper ikke.";
    if (this.mode === "jump")
      return (
        (this.target > this.lane ? "Hopp til høyre" : "Hopp til venstre") + " · land på gullet!"
      );
    if (this.mode === "cast") return "Fulltreffer!";
    return this.aligned
      ? "Kast Glimt nå!"
      : this.offset < this.target * SCALE_X
        ? "Gå til høyre mot det gylne skjellet"
        : "Gå til venstre mot det gylne skjellet";
  }
  get key() {
    return [
      this.mode,
      this.hearts,
      this.hits,
      this.cue,
      this.feedback,
      Math.floor(this.fraction * 20),
    ].join(".");
  }
  private enter(mode: typeof this.mode) {
    this.mode = mode;
    this.elapsed = 0;
  }
  private next() {
    this.round++;
    this.airborne = false;
    if (this.phase === 1) {
      this.aim = this.offset;
      this.target = this.aim > 0.15 ? -1 : this.aim < -0.15 ? 1 : this.round % 2 ? 1 : -1;
      this.enter("fire");
    } else {
      this.target = this.lane === 0 ? (this.hits < 2 ? 1 : -1) : 0;
      this.enter("jump");
    }
  }
  step(dt: number, h: ActionHero, glim: boolean) {
    if (this.frozen) return;
    const x = riverX(ARENA_D);
    this.offset = h.x - x;
    h.face = Math.PI;
    this.elapsed += dt;
    if (this.mode === "intro") {
      if (this.elapsed > 2.35) this.next();
    } else if (this.mode === "fire" && this.fraction === 1) {
      if (Math.abs(this.offset - this.aim) < 1.31) {
        this.hearts--;
        this.feedback = "Vannkanonen traff!";
        if (!this.hearts) {
          this.enter("lost");
          return;
        }
      } else this.feedback = "";
      this.enter("scale");
    } else if (this.mode === "scale") {
      if (glim && this.aligned) this.enter("cast");
      else if (this.elapsed > 1.95 - this.hits * 0.18) this.next();
    } else if (this.mode === "cast" && this.elapsed >= 0.58) {
      if (++this.hits === 3) this.enter("won");
      else this.next();
    } else if (this.mode === "jump") {
      if (h.y > 0.35 && Math.abs(this.offset - this.lane * RAFT_GAP) < 1.05) this.airborne = true;
      const landing = this.airborne && h.y === 0;
      const landed = landing && Math.abs(this.offset - this.target * RAFT_GAP) < 0.84;
      if (landed && this.elapsed <= this.duration) {
        this.lane = this.target;
        this.feedback = "";
        if (++this.hits === 4) {
          this.enter("won");
          return;
        }
        this.next();
      } else if (
        this.fraction === 1 ||
        (!h.y && Math.abs(this.offset - this.lane * RAFT_GAP) > 0.89)
      ) {
        if (!--this.hearts) {
          this.enter("lost");
          return;
        }
        this.feedback = "Hopp fra steinen og land midt på gullet.";
        h.x = x + this.lane * RAFT_GAP;
        h.y = h.vy = 0;
        this.next();
      } else if (landing) this.airborne = false;
    }
  }
}
