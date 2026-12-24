// The portal, river trail and map share one clock. Exploring the river
// only unlocks travel, with no effect on Elo or chess progression.
import { adventureOf, type AdventureState } from "./adventure";

import { BANKS, LAST, PIER, bankAt, riverX, riverWidth, clamp, smooth } from "./river-path";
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
    if (!this.landed || !Number.isInteger(i) || i < 0 || i > this.furthest) return;
    const stop = BANKS[i];
    if (!stop) return;
    const d = stop.land;
    this.hero = { x: riverX(d), z: -d, y: 0, vx: 0, vy: 0, vz: 0, face: Math.PI };
    this.yaw = this.pitch = this.glow = this.sighting = this.pinUntil = 0;
    this.entered = this.elapsed;
    this.map = false;
  }
  get hint() {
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
    if (this.map) return;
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
    if (f.recenter) this.yaw = this.pitch = 0;
    this.yaw = clamp(
      this.yaw + f.lookX,
      this.opening === 1 ? -Math.PI : -1.19,
      this.opening === 1 ? Math.PI : 1.19,
    );
    this.pitch = clamp(this.pitch + f.lookY, -0.32, 0.38);
    const h = this.hero,
      s = Math.sin(this.yaw),
      c = Math.cos(this.yaw);
    const strafe = f.right * c + f.up * s,
      forward = f.up * c - f.right * s;
    const speed = 4.95 / Math.max(1, Math.hypot(strafe, forward));
    const oldBank = this.bank,
      d = this.depth;
    // The banks guide forward travel around bends. Side input still crosses the full path.
    const advance = clamp(
      d + dt * speed * forward,
      0.44 - PIER.rear,
      this.opening === 1 ? LAST : -PIER.front - 0.44,
    );
    const half = riverWidth(advance) - 0.54,
      mid = riverX(advance);
    const x = mid + clamp(h.x - riverX(d) + dt * speed * strafe, -half, half),
      z = -advance;
    h.vx = (x - h.x) / dt;
    h.vz = (z - h.z) / dt;
    if (Math.hypot(h.vx, h.vz) > 0.1) h.face = Math.atan2(h.vx, h.vz);
    if (f.jump && !h.y) h.vy = 8.4;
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
