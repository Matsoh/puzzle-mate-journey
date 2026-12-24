// The first journey to Bindingselva. Progress unlocks the landing, never a
// second boss win or a new Elo tier. The movie and the hero use the same clock.
import { adventureOf, type AdventureState } from "./adventure";

export const riverOpen = (world: number) => world > 1;
export function discoverDock<T extends { adventure?: AdventureState | undefined }>(p: T): T {
  const adventure = adventureOf(p);
  if (!riverOpen(adventure.world) || adventure.riverDock) return p;
  return { ...p, adventure: { ...adventure, riverDock: true } };
}
export const nearGate = (x: number, z: number) => Math.abs(x) < 3.35 && z < -65 && z > -79.4;
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export function smooth(x: number) {
  const t = clamp(x);
  return t * t * (3 - 2 * t);
}
export const PIER = { half: 3.95, front: -1.6, rear: 9.2, floor: 1.26 };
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
  get hint() {
    if (this.sighting > 0 && this.glow < 2) return "wake";
    if (this.glow > 0) return null;
    if (this.atEnd) return "throw";
    return this.elapsed < 7 ? "walk" : null;
  }
  constructor(
    readonly reduced = false,
    shortcut = false,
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
    this.yaw = clamp(this.yaw + f.lookX, -1.19, 1.19);
    this.pitch = clamp(this.pitch + f.lookY, -0.32, 0.38);
    const h = this.hero,
      s = Math.sin(this.yaw),
      c = Math.cos(this.yaw);
    const strafe = f.right * c + f.up * s,
      forward = f.up * c - f.right * s;
    const speed = 4.95 / Math.max(1, Math.hypot(strafe, forward));
    const left = PIER.half - 0.54;
    const x = clamp(h.x + dt * speed * strafe, -left, left),
      z = clamp(h.z - dt * speed * forward, PIER.front + 0.44, PIER.rear - 0.44);
    h.vx = (x - h.x) / dt;
    h.vz = (z - h.z) / dt;
    if (Math.hypot(h.vx, h.vz) > 0.1) h.face = Math.atan2(h.vx, h.vz);
    if (f.jump && !h.y) h.vy = 8.4;
    h.vy -= dt * 23;
    h.y = Math.max(0, h.y + h.vy * dt);
    if (!h.y) h.vy = 0;
    h.x = x;
    h.z = z;
    this.glow = Math.max(0, this.glow - dt);
    this.sighting = Math.max(0, this.sighting - dt);
    if ((f.glim || f.act) && !this.glow) {
      this.glow = 2.6;
      this.sighting = 4;
    }
  }
}
