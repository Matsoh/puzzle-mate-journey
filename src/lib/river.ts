// The portal, river trail and map share one clock. Exploring the river
// only unlocks travel, with no effect on Elo or chess progression.
import { adventureOf, eloOf, type AdventureState } from "./adventure";

import { RUNES, firstMissing, hasRune, canFaceDragon, liberated, bankDone } from "./river-quests";
import {
  type RiverEvent,
  VargothFight,
  ARENA_D,
  riverGems,
  rapids,
  alcoves,
  poison,
} from "./vargoth";
import { RiverFight, RiverTrial } from "./river-guards";
import {
  GUARDS,
  freed,
  savedGuards,
  BANKS,
  LAST,
  PIER,
  bankAt,
  riverX,
  riverWidth,
  clamp,
  smooth,
} from "./river-path";
export { PIER, clamp, smooth } from "./river-path";

export function discoverBank<T extends { adventure?: AdventureState | undefined }>(
  p: T,
  bank: number,
): T {
  const a = adventureOf(p);
  if (!a.riverDock || !Number.isInteger(bank) || bank <= (a.riverBank ?? 0) || bank >= BANKS.length)
    return p;
  return { ...p, adventure: { ...a, riverBank: bank } };
}

export function freeGuardian<T extends { adventure?: AdventureState | undefined }>(
  p: T,
  id: number,
): T {
  const a = adventureOf(p);
  if (!Number.isInteger(id) || !GUARDS[id] || !a.riverDock) return p;
  const mask = savedGuards((a.riverAllies ?? 0) | (1 << id), a.riverBank ?? 0);
  return mask && mask !== a.riverAllies ? { ...p, adventure: { ...a, riverAllies: mask } } : p;
}

export const riverOpen = (world: number) => world > 1;
export function discoverDock<T extends { adventure?: AdventureState | undefined }>(p: T): T {
  const adventure = adventureOf(p);
  if (!riverOpen(adventure.world) || adventure.riverDock) return p;
  return { ...p, adventure: { ...adventure, riverDock: true } };
}
export const nearGate = (x: number, z: number) => Math.abs(x) < 3.35 && z < -65 && z > -79.4;
export type Chapter = "little" | "mike" | "cross" | "flight" | "title" | "dock";
export const DURATION = { little: 4.4, mike: 4.2, cross: 2.6, flight: 7.2, title: 4.8 };
const next: Record<Exclude<Chapter, "dock">, Chapter> = {
  little: "mike",
  mike: "cross",
  cross: "flight",
  flight: "title",
  title: "dock",
};
type Frame = {
  right: number;
  up: number;
  lookX: number;
  lookY: number;
  jump: boolean;
  glim: boolean;
  recenter: boolean;
  act: boolean;
};

export class RiverJourney {
  progress: AdventureState | null = null;
  store?: (event: RiverEvent) => AdventureState;
  collect?: (id: string) => AdventureState;
  quest: { index: number; q: RiverTrial } | null = null;
  dragon: VargothFight | null = null;
  council = false;
  victory = false;
  gate = false;
  message = "";
  until = 0;
  moored: (typeof alcoves)[number] | null = null;
  sail() {
    if (!this.moored) return;
    this.hero.x = riverX(this.depth);
    this.moored = null;
    this.until = 0;
  }
  private bumped = 0;
  private nestDistance = 0;
  get boating() {
    return !!this.progress && this.depth >= 78 && this.depth < 105;
  }
  get rescued() {
    return !!this.progress && hasRune(this.progress, 1);
  }
  get captive() {
    return (
      !!this.progress &&
      !this.rescued &&
      (this.furthest >= 3 || this.depth >= 38 || freed(this.allies, 1))
    );
  }
  get sunny() {
    return !!this.progress && liberated(this.progress);
  }
  get petDragon() {
    return this.sunny && this.progress?.dragonSteps === 3;
  }
  get pearls() {
    return Object.keys(this.progress?.finds ?? {}).filter((k) => k.startsWith("w2:bell:")).length;
  }
  get blocked() {
    return this.council || this.victory || this.gate || !!this.quest || !!this.dragon?.frozen;
  }
  get riverKey() {
    return [
      this.urgent,
      this.moored?.name,
      this.warning,
      this.captive,
      this.boating,
      this.quest?.q.seconds,
      this.quest?.q.result,
      this.dragon?.key,
      this.blocked,
      this.feedback,
      this.sunny,
      this.petDragon,
    ].join(",");
  }
  get feedback() {
    return this.time < this.until ? this.message : "";
  }
  say(text: string, duration = 4) {
    this.message = text;
    this.until = this.time + duration;
  }
  get urgent() {
    const a = this.progress;
    if (!a || this.peaceful || this.dragon || this.fight) return -1;
    return RUNES.findIndex(
      (r, i) =>
        i < 7 &&
        r.bank === this.bank &&
        !hasRune(a, i) &&
        this.depth >= r.d - 0.72 &&
        (!GUARDS[this.bank - 1] || freed(this.allies, this.bank - 1) || i === 6),
    );
  }
  get nextLimit() {
    const a = this.progress;
    if (!a) return LAST;
    if (this.bank === 6 && !this.sunny) return 159;
    if (this.peaceful) return LAST;
    const i = bankDone(a, this.bank) ? firstMissing(a) : this.bank;
    if (i < 0 || i === 6 || this.bank > i) return LAST;
    const rune = RUNES.find((r, n) => r.bank === i && n < 7 && !hasRune(a, n));
    return rune ? rune.d : BANKS[i + 1]!.start - 1.2;
  }
  get atBarrier() {
    return this.nextLimit < LAST && this.depth > this.nextLimit - 0.4;
  }
  get warning() {
    if (
      !this.progress ||
      this.bank === 6 ||
      this.peaceful ||
      this.fight ||
      (this.captive && this.bank !== 2)
    )
      return "";
    const g = GUARDS.find(
      (g, i) => !freed(this.allies, i) && g.start - this.depth < 5 && g.start > this.depth,
    );
    if (g) return (this.captive ? "" : "Lillekongen · ") + g.name + " nærmer seg!";
    const g2 = riverGems.find(
      (g) =>
        !this.progress?.finds?.[g.id] &&
        Math.abs(g.d - this.depth) < 1.3 &&
        Math.abs(g.x - this.hero.x) > 1.6,
    );
    return g2 && !this.captive
      ? "Lillekongen · Perle til " + (g2.x > this.hero.x ? "høyre!" : "venstre!")
      : "";
  }
  get activeChain() {
    const a = this.progress;
    return a?.vargothPhase === 3 ? RUNES.findIndex((_, i) => i >= 7 && !hasRune(a, i)) : -1;
  }
  startRune(index: number) {
    const r = RUNES[index];
    if (!r || index < 0 || this.quest || this.fight || this.peaceful || !this.progress) return;
    if (
      index >= 7
        ? index !== this.activeChain ||
          this.bank !== 6 ||
          !canFaceDragon(this.progress, eloOf(this.progress))
        : index !== this.urgent
    )
      return;
    this.council = false;
    this.quest = { index, q: new RiverTrial(r.line) };
  }
  finishRune() {
    const t = this.quest;
    if (!t?.q.result || !this.store) return;
    this.quest = null;
    if (t.q.solved) {
      this.progress = this.store({ rune: t.index });
      this.say(
        [
          "Velg en utfordring for å få seglet fra Elveånden.",
          "Lillekongen · Du fant meg! Jeg blir hos deg.",
          "Det første spennet er på plass.",
          "To spenn!",
          "Broen er hel!",
          "Giften slipper taket.",
          "Ridderen er fri fra steinen. Møt ham ved sverdet.",
          "To lenker igjen.",
          "Én lenke igjen.",
          "Siste lenke brutt! Vinn partiet mot Vargoth.",
        ][t.index]!,
      );
    } else this.say("Du kan prøve igjen. De andre runene er trygge.");
  }
  toGate() {
    if (!this.sunny) return;
    this.arrive(165);
    this.gate = true;
  }
  challenge() {
    const a = this.progress;
    if (this.bank !== 6 || !a || this.peaceful || !canFaceDragon(a, eloOf(a))) return;
    this.council = false;
    this.arrive(ARENA_D);
    if (a.vargothPhase === 3) this.startRune(this.activeChain);
    else if (a.vargothPhase !== 4) this.dragon = new VargothFight(a.vargothPhase ?? 1);
  }
  resolvePhase() {
    if (!this.dragon?.frozen || !this.store) return;
    const d = this.dragon;
    this.dragon = null;
    if (d.mode === "won") this.progress = this.store({ phase: d.phase === 1 ? 2 : 3 });
    this.challenge();
  }
  private explore(old: number) {
    const a = this.progress;
    if (!a) return;
    const d = this.depth,
      h = this.hero;
    if (this.sunny && old < 165 && d >= 165) this.gate = true;
    if (this.sunny && !this.petDragon && this.store) {
      this.nestDistance += Math.abs(d - old);
      if (this.nestDistance >= 12) {
        this.nestDistance = 0;
        this.progress = this.store({ nest: true });
        this.say(
          this.petDragon
            ? "Egget klekket! En liten drage følger deg."
            : "Egget rører på seg! Fortsett langs elva.",
        );
      }
    }
    if (this.bank === 4 && !this.peaceful && this.time > this.bumped && !h.y) {
      const toxin = poison.find(
        (p) => Math.abs(p.d - d) < 0.58 && Math.abs(h.x - riverX(p.d) - p.side * 0.61) < 0.97,
      );
      if (toxin) {
        this.bumped = this.time + 1.1;
        h.z = -(toxin.d - 2);
        h.x = riverX(-h.z) - toxin.side;
        this.say("Gift! Hopp over eller gå rundt de grønne sporene.", 2);
        return;
      }
    }
    if (this.boating && !this.moored) {
      const landing = alcoves.find(
        (c) => Math.abs(c.d - d) < 0.85 && (h.x - riverX(d)) * c.side > 2.19,
      );
      if (landing) {
        this.moored = landing;
        h.x = riverX(landing.d) + landing.side * 2.8;
        h.z = -landing.d;
        h.vx = h.vy = h.vz = h.y = 0;
        this.say(landing.name + " · Du fant en hemmelig brygge!", 4);
      }
      const hazard = rapids.find(
        (r) => Math.abs(d - r.d) < 0.7 && Math.abs(h.x - riverX(r.d) - 1.46 * r.side) < 0.88,
      );
      if (hazard && this.time > this.bumped) {
        this.bumped = this.time + 1.3;
        const back = Math.max(78.1, d - 2.5);
        h.x = riverX(back) + (hazard.side > 0 ? -1.32 : 1.32);
        h.z = -back;
        this.say("Skjær! Styr forbi med venstre og høyre.", 2);
      }
      if ((old < 89 && d >= 89) || (old < 99 && d >= 99))
        this.say("Se etter gull ved bredden. Hold igjen for å snu.", 3);
    }
    if (old < 38 && d >= 38 && this.captive)
      this.say("Lillekongen! Skyggespinneren dro ham opp i nettet.", 6);
    const gem = riverGems.find(
      (g) => Math.abs(this.depth - g.d) < 0.62 && Math.abs(h.x - g.x) < 0.75 && !a.finds?.[g.id],
    );
    if (gem && this.collect) {
      this.progress = this.collect(gem.id);
      if (!this.feedback) this.say("Elveperle · " + this.pearls + " / 75", 1.15);
    }
    if (!this.peaceful && this.urgent >= 0 && this.depth >= this.nextLimit)
      this.startRune(this.urgent);
  }
  chapter: Chapter;
  elapsed = 0;
  time = 0;
  // Coordinates relative to the jetty, not the old forest floor.
  hero = { x: 0, y: 0, z: 4.35, vx: 0, vy: 0, vz: 0, face: Math.PI };
  yaw = 0;
  pitch = 0;
  glow = 0;
  private sighting = 0;
  private pinUntil = 0;
  get atPin() {
    return this.depth >= BANKS[5].start && this.depth < 137;
  }
  get showingPin() {
    return this.pinUntil > this.elapsed;
  }
  private reveal = -1;
  private entered = 0;
  map = false;
  peaceful = false;
  fight: RiverFight | null = null;
  friend: number | null = null;
  blessing = false;
  private metSerpent = false;
  private tries = Array<number>(GUARDS.length).fill(0);
  private startGuard(id: number) {
    const count = this.tries[id]!;
    this.tries[id] = count + 1;
    this.fight = new RiverFight(
      id,
      this.blessing,
      id + count * GUARDS.length,
      freed(this.allies, id),
      !!this.progress,
    );
    if (this.rescued && !this.fight.practice && id === 4) this.fight.shield = true;
    this.blessing = false;
    this.pitch = this.yaw = this.glow = 0;
  }
  get count() {
    return GUARDS.filter((_, i) => freed(this.allies, i)).length;
  }
  travelPeacefully(on: boolean) {
    if (this.fight?.phase === "trial" || this.blocked) return;
    if (on) this.dragon = null;
    if (this.peaceful && !on && this.progress && !bankDone(this.progress, this.bank))
      this.arrive(BANKS[this.bank]!.land);
    this.peaceful = on;
    if (on) this.fight = null;
  }
  practice(id: number) {
    const guard = GUARDS[id];
    if (!this.map || this.peaceful || !guard || !freed(this.allies, id) || this.fight?.frozen)
      return;
    this.arrive(guard.start);
    this.startGuard(id);
  }
  retry() {
    if (this.fight?.phase !== "lost") return;
    const { id, guard } = this.fight;
    this.arrive(guard.start);
    this.startGuard(id);
  }
  canFollow(id: number) {
    return (
      freed(this.allies, id) && (id !== 4 || !this.progress || !!this.progress.cleared["w2:knight"])
    );
  }
  finish(together: boolean) {
    if (this.fight?.phase !== "free") return;
    if (together && this.canFollow(this.fight.id)) this.friend = this.fight.id;
    this.fight = null;
  }
  private arrive(d: number) {
    this.dragon = this.moored = null;
    this.council = this.gate = this.victory = false;
    this.until = 0;
    this.hero = { x: riverX(d), z: -d, y: 0, vx: 0, vy: 0, vz: 0, face: Math.PI };
    this.yaw = this.pitch = this.glow = this.sighting = this.pinUntil = 0;
    this.entered = this.elapsed;
    this.map = false;
    this.fight = null;
  }
  get depth() {
    return -this.hero.z;
  }
  get bank() {
    return bankAt(this.depth);
  }
  get location() {
    return this.depth >= 84 && this.depth < 106 ? "Månegrotta" : BANKS[this.bank]!.name;
  }
  get opening() {
    return this.furthest > 0
      ? 1
      : this.reveal < 0
        ? 0
        : smooth((this.elapsed - this.reveal - 0.95) / 1.63);
  }
  get seen() {
    return this.furthest + 1;
  }
  visit(i: number) {
    if (
      this.quest ||
      this.fight?.phase === "trial" ||
      !this.landed ||
      !Number.isInteger(i) ||
      i < 0 ||
      i > this.furthest
    )
      return;
    const stop = BANKS[i];
    if (!stop) return;
    this.arrive(stop.land);
  }
  get hint() {
    if (
      this.atBarrier ||
      this.fight ||
      this.dragon ||
      this.blocked ||
      (this.bank === 6 && this.progress) ||
      this.boating ||
      this.urgent >= 0 ||
      this.feedback ||
      this.warning
    )
      return null;
    if (this.blessing && this.depth >= 89 && this.depth < 102) return "serpent";
    if (!this.peaceful && this.depth > 4 && this.depth < 14) return "spirit";
    if (this.sighting > 0 && this.glow < 2) return "wake";
    if (this.showingPin && this.atPin) return "pin";
    if (this.glow > 0) return null;
    if (this.atPin) return "place";
    if (this.bank === 5) return null;
    if (this.depth > 165) return "gate";
    if (this.depth > 84 && this.depth < 106) return "cave";
    if (this.bank > 0) return this.elapsed - this.entered < 4 ? "place" : null;
    if (this.opening === 1) return this.depth < 4 ? "path" : null;
    if (this.atEnd) return "throw";
    return this.elapsed < 7 ? "walk" : null;
  }
  constructor(
    readonly reduced = false,
    shortcut = false,
    public furthest = 0,
    public allies = 0,
  ) {
    this.chapter = shortcut ? "dock" : "little";
  }
  get inRuin() {
    return this.chapter === "little" || this.chapter === "mike" || this.chapter === "cross";
  }
  get landed() {
    return this.chapter === "dock";
  }
  get flight() {
    return this.chapter === "flight"
      ? this.elapsed
      : this.chapter === "title"
        ? DURATION.flight + this.elapsed
        : DURATION.flight + DURATION.title;
  }
  get atEnd() {
    return this.hero.z < 0.25;
  }
  get fade() {
    if (this.chapter === "cross") return smooth((this.elapsed - 1.94) / 0.64);
    if (this.chapter === "flight") return 1 - smooth(this.elapsed / 1.05);
    return 0;
  }
  skip() {
    this.chapter = "dock";
    this.elapsed = 0;
  }
  advance() {
    if (this.chapter !== "dock") this.chapter = next[this.chapter];
    this.elapsed = 0;
  }
  step(dt: number, f: Frame) {
    if (this.map || this.fight?.frozen || this.blocked) return;
    this.elapsed += dt;
    this.time += dt;
    if (this.chapter !== "dock") {
      if (f.act && this.elapsed > 0.3 && (this.chapter === "little" || this.chapter === "mike"))
        this.advance();
      else if (
        this.elapsed >= (this.reduced && this.chapter === "flight" ? 1.15 : DURATION[this.chapter])
      )
        this.advance();
      return;
    }
    if (this.moored) {
      if (f.act || f.jump || f.glim) this.sail();
      return;
    }
    const fight = this.fight,
      dragon = this.dragon;
    if (dragon || this.boating) this.yaw = this.pitch = 0;
    if (f.recenter || fight) this.yaw = this.pitch = 0;
    this.yaw = clamp(
      fight || dragon || this.boating ? 0 : this.yaw + f.lookX,
      this.opening === 1 ? -Math.PI : -1.19,
      this.opening === 1 ? Math.PI : 1.19,
    );
    this.pitch = clamp(fight || dragon || this.boating ? 0 : this.pitch + f.lookY, -0.32, 0.38);
    const h = this.hero,
      s = Math.sin(this.yaw),
      c = Math.cos(this.yaw);
    const strafe = f.right * c + f.up * s,
      forward = f.up * c - f.right * s;
    const speed = 4.95 / Math.max(1, Math.hypot(strafe, forward));
    const oldBank = this.bank,
      d = this.depth;
    // The banks guide forward travel around bends. Side input still crosses the full path.
    const flow = this.boating ? (this.bumped > this.time ? 0 : 1.75) : 0;
    const limit = this.nextLimit;
    const advance = dragon
      ? ARENA_D
      : clamp(
          d + dt * (speed * forward + flow),
          fight ? fight.guard.start - 1 : 0.44 - PIER.rear,
          fight
            ? fight.guard.start + 2.6
            : this.opening === 1
              ? Math.max(d, limit)
              : -PIER.front - 0.44,
        );
    const half = riverWidth(advance) - 0.54,
      mid = riverX(advance);
    const lateral = dragon?.phase === 2 ? (dragon.mode === "jump" ? 2.53 : 0) : speed;
    const boundary = dragon ? Math.min(half, 2.42) : half;
    const x =
        mid +
        clamp(
          h.x - riverX(d) + dt * (lateral * strafe + flow * 0.46 * Math.cos(d)),
          -boundary,
          boundary,
        ),
      z = -advance;
    h.vx = (x - h.x) / dt;
    h.vz = (z - h.z) / dt;
    if (fight && (f.glim || f.act || Math.hypot(h.vx, h.vz) < 0.1)) {
      h.face = Math.atan2(riverX(fight.depth) - x, advance - fight.depth);
    } else if (Math.hypot(h.vx, h.vz) > 0.1) h.face = Math.atan2(h.vx, h.vz);
    if (f.jump && !h.y && !this.boating && (!dragon || dragon.mode === "jump")) h.vy = 8.4;
    h.vy -= dt * 23;
    h.y = Math.max(0, h.y + h.vy * dt);
    if (!h.y) h.vy = 0;
    h.x = x;
    h.z = z;
    if (this.bank !== oldBank) {
      this.entered = this.elapsed;
      this.furthest = Math.max(this.bank, this.furthest);
    }
    this.glow = Math.max(0, this.glow - dt);
    this.sighting = Math.max(0, this.sighting - dt);
    if (dragon) {
      dragon.step(dt, h, f.glim || f.act);
      if (dragon.mode === "cast" && !this.glow) this.glow = 0.58;
      return;
    }
    if (fight) {
      fight.step(dt, h, f.glim || f.act);
      if (!fight.hp && fight.frozen) this.allies |= 1 << fight.id;
      return;
    }
    if (!this.peaceful) {
      if (!this.metSerpent && advance >= 89 && advance < 102) {
        this.blessing = this.metSerpent = true;
      }
      const id = GUARDS.findIndex(
        (g, i) => !freed(this.allies, i) && advance >= g.start && advance < g.start + 2.6,
      );
      if (id >= 0) {
        this.startGuard(id);
        return;
      }
    }
    this.explore(d);
    if (this.quest) return;
    if (f.act && this.urgent >= 0) {
      this.startRune(this.urgent);
      return;
    }
    if ((f.glim || f.act) && !this.glow) {
      this.glow = 2.6;
      this.pinUntil = this.atPin ? this.elapsed + 5 : 0;
      if (this.bank === 0 && this.depth < 2) {
        this.sighting = 4;
        if (this.reveal < 0) this.reveal = this.elapsed;
      }
    }
  }
}
