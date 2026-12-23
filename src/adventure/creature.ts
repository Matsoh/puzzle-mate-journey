// Hvordan skapningene i skogen oppfører seg. Hver har et hjem, en rekkevidde og et lynne, og lever sitt eget
// liv: rusler, ser seg rundt, får øye på helten, kommer bort og vil spille. Er de slått, er de venner og jubler.
// Rent og testbart: ingen 3D-bibliotek, og alt tilfeldig kommer fra `rnd`.
import { ease, wrap } from "./controller";
import type { Temper } from "./gaffelskogen";

export type Mode = "sleep" | "idle" | "roam" | "notice" | "come" | "wait" | "dash" | "dizzy" | "home" | "cheer" | "talk" | "chat" | "follow";
export type Creature = {
  id: string; temper: Temper;
  homeX: number; homeZ: number; roam: number;
  x: number; y: number; z: number; face: number;
  /** Fart i lufta når den hopper; `lift` er høyden over bakken. */
  vy: number; lift: number;
  mode: Mode; time: number; until: number;
  toX: number; toZ: number;
  speed: number;
  /** Klippet som spilles, hvor langt det er kommet, og om det går i ring. */
  clip: string; at: number; loop: boolean;
  /** Klemt sammen når noen lander på hodet (0–1). */
  squash: number;
  /** Når den kan legge merke til helten igjen. */
  calm: number;
  /** Hopperne: hvilket hopp i L-en den er i. */
  leg: number;
  state: "locked" | "open" | "done";
  /** En liten gest spilles til dette tidspunktet (i `time`), og om denne pausen har hatt sin småvane. */
  busy: number; fid: number;
  /** Hvile mellom småvaner og prat, så de ikke maser. */
  rest: number;
};
export type Scene = {
  heroX: number; heroY: number; heroZ: number;
  floor: (x: number, z: number, y: number) => number;
  /** Skyver ut av hindre; `ok` er false der den ikke skal gå (vann, bratt). */
  clear: (x: number, z: number, y: number) => { x: number; z: number; ok: boolean };
  rnd: () => number;
  /** Nærmeste våkne nabo, om noen står nær nok til en prat. */
  buddy?: { x: number; z: number } | null;
  /** Helten er høyt i lufta akkurat nå. */
  heroUp?: boolean;
};
export type CreatureEvent = "notice" | "hop" | "land" | "step" | "charge" | "bonk" | "cheer" | "wave" | "fidget" | "chat" | "follow" | "bye" | "gasp";
/** Småvanen hver type har når den står for seg selv. Alle figurene har disse klippene. */
const FIDGET: Record<Temper, string> = { clumsy: "no", greedy: "yes", hopper: "yes", charger: "taunt", calm: "yes", lurker: "no", scout: "wave", brute: "taunt", keeper: "yes", king: "taunt" };

type Gait = { walk: number; run: number; hop: number; sees: number; near: number };
/** hop > 0: beveger seg i hopp av den lengden. */
export const GAIT: Record<Temper, Gait> = {
  clumsy: { walk: 1.1, run: 2.4, hop: 0, sees: 8, near: 2 },
  greedy: { walk: 1.4, run: 3, hop: 1.1, sees: 8, near: 2 },
  hopper: { walk: 2.2, run: 3.6, hop: 1.5, sees: 9.5, near: 2.3 },
  charger: { walk: 1.3, run: 7.5, hop: 0, sees: 10, near: 2.4 },
  calm: { walk: 0.8, run: 1.6, hop: 0, sees: 7, near: 2.2 },
  lurker: { walk: 0.7, run: 1.5, hop: 0, sees: 6, near: 2.4 },
  scout: { walk: 2, run: 4.6, hop: 0, sees: 12, near: 2.5 },
  brute: { walk: 1.2, run: 3.2, hop: 0, sees: 10, near: 2.7 },
  keeper: { walk: 0, run: 0, hop: 0, sees: 7, near: 2.4 },
  king: { walk: 0, run: 0, hop: 0, sees: 15, near: 4 },
};

export function newCreature(id: string, temper: Temper, x: number, y: number, z: number, roam: number, seed = 0): Creature {
  return { id, temper, homeX: x, homeZ: z, roam, x, y, z, face: 0, vy: 0, lift: 0, mode: "idle", time: 0, until: 1 + (seed % 7) * 0.45, toX: x, toZ: z, speed: 0, clip: "idle", at: (seed % 5) * 0.37, loop: true, squash: 0, calm: 0, leg: 0, state: "open", busy: 0, fid: 0, rest: 2 + (seed % 5) };
}
const go = (c: Creature, mode: Mode, until: number) => { c.mode = mode; c.time = 0; c.until = until; c.busy = 0; c.fid = 0; };
const play = (c: Creature, clip: string, loop: boolean, restart = false) => { if (c.clip !== clip || restart) { c.clip = clip; c.at = 0; c.loop = loop; } };

/** Noen landet på hodet: den klemmes sammen, blir svimmel et øyeblikk – og er like blid. */
export function bonk(c: Creature) { c.squash = 1; go(c, "dizzy", 0.9); play(c, "hit", false, true); c.speed = 0; }
/** Slått, og god på det: står ved siden av helten og jubler. */
export function applaud(c: Creature, secs: number) { c.state = "done"; go(c, "cheer", secs); play(c, "cheer", true, true); c.vy = 3; c.speed = 0; c.calm = 9; }
/** Naboen sa noe: snu deg og svar. */
export function answer(c: Creature, x: number, z: number) { if ((c.mode !== "idle" && c.mode !== "roam") || c.state === "locked") return false; c.toX = x; c.toZ = z; go(c, "chat", 2.8); play(c, "wave", false, true); c.busy = 1.3; c.fid = 1; c.rest = 9; c.speed = 0; return true; }
/** Stå stille og snakk med helten (mens arket er åpent). */
export function talk(c: Creature, on: boolean) { if (on) { if (c.mode !== "talk") { go(c, "talk", 999); play(c, "wave", false, true); c.speed = 0; } } else if (c.mode === "talk") { go(c, "idle", 1.4); c.calm = 6; } }

export function stepCreature(c: Creature, s: Scene, dt: number): CreatureEvent[] {
  const out: CreatureEvent[] = [], g = GAIT[c.temper];
  c.time += dt; c.at += dt; c.calm = Math.max(0, c.calm - dt); c.rest = Math.max(0, c.rest - dt); c.squash = Math.max(0, c.squash - dt * 2.4);
  const dx = s.heroX - c.x, dz = s.heroZ - c.z, d = Math.hypot(dx, dz), level = Math.abs(s.heroY - c.y) < 3.2;
  const heroHome = Math.hypot(s.heroX - c.homeX, s.heroZ - c.homeZ), leash = c.roam + g.sees * 0.75;
  let face: number | null = null, want = 0;

  if (c.state === "locked" && c.mode !== "sleep") go(c, "sleep", 1e9);
  if (c.state !== "locked" && c.mode === "sleep") { go(c, "notice", 1); play(c, "yes", false, true); out.push("notice"); }

  switch (c.mode) {
    case "sleep": play(c, "idle", true); break;
    case "talk": face = Math.atan2(dx, dz); if (c.clip !== "idle" && c.time > 1.7) play(c, "idle", true); break;
    case "idle":
      if (c.time >= c.busy) play(c, "idle", true);
      // Ser opp når helten svever forbi.
      if (s.heroUp && d < 5.5 && c.rest <= 0 && c.lift < 0.05) { c.rest = 6; c.vy = 2.6; play(c, "yes", false, true); c.busy = c.time + 1; c.until = Math.max(c.until, c.busy); face = Math.atan2(dx, dz); out.push("gasp"); }
      if (c.temper === "keeper" || c.temper === "king") { if (d < g.sees && level) face = Math.atan2(dx, dz);
        if (c.time > c.until) { c.until = c.time + 6 + s.rnd() * 6; play(c, FIDGET[c.temper], false, true); c.busy = c.time + 1.5; out.push("fidget"); } if (d < g.near + 1.6 && level && c.calm <= 0) { c.calm = 7; go(c, "wait", 2.2); play(c, "wave", false, true); out.push("wave"); } }
      else if (!c.fid && c.time > 0.4) {
        // Hver pause har plass til én småvane – eller en prat med naboen.
        c.fid = 1;
        if (c.rest <= 0 && s.buddy && s.rnd() < 0.6) { c.toX = s.buddy.x; c.toZ = s.buddy.z; go(c, "chat", 3.2); play(c, "yes", false, true); c.busy = 1.4; c.fid = 1; c.rest = 10 + s.rnd() * 6; out.push("chat"); }
        else if (c.rest <= 0 && s.rnd() < 0.55) { play(c, FIDGET[c.temper], false, true); c.busy = c.time + 1.5; c.until = Math.max(c.until, c.busy + 0.3); c.rest = 5 + s.rnd() * 5; out.push("fidget"); }
      }
      else if (c.time > c.until) {
        const a = s.rnd() * Math.PI * 2, r = c.roam * (0.35 + 0.65 * s.rnd());
        c.toX = c.homeX + Math.sin(a) * r; c.toZ = c.homeZ + Math.cos(a) * r; c.leg = 0; go(c, "roam", 6);
      }
      break;
    case "roam":
      want = g.walk; face = Math.atan2(c.toX - c.x, c.toZ - c.z);
      if (Math.hypot(c.toX - c.x, c.toZ - c.z) < 0.5 || c.time > c.until) { go(c, "idle", 1 + s.rnd() * 2.6); want = 0; }
      break;
    case "notice":
      face = Math.atan2(dx, dz);
      if (c.time > c.until) { if (c.temper === "charger") { go(c, "dash", 1.1); play(c, "taunt", false, true); out.push("charge"); c.toX = s.heroX + (dx / (d || 1)) * 3.4; c.toZ = s.heroZ + (dz / (d || 1)) * 3.4; } else go(c, "come", 7); }
      break;
    case "come":
      face = Math.atan2(dx, dz); want = g.run;
      if (d < g.near) { go(c, "wait", 5); play(c, c.temper === "brute" ? "taunt" : "wave", false, true); out.push("wave"); want = 0; }
      else if (heroHome > leash || c.time > c.until || !level) { go(c, "home", 8); c.calm = 3; }
      break;
    case "dash":
      // Tar fart, stormer forbi – og blir svimmel. Angrep før utvikling …
      face = Math.atan2(c.toX - c.x, c.toZ - c.z); want = c.time > 0.35 ? g.run : 0;
      if (c.time > c.until || Math.hypot(c.toX - c.x, c.toZ - c.z) < 0.7) { go(c, "dizzy", 1.5); play(c, "hit", false, true); out.push("bonk"); want = 0; }
      break;
    case "dizzy":
      if (c.time > c.until) { play(c, "idle", true); go(c, "wait", 4); }
      break;
    case "wait":
      face = Math.atan2(dx, dz);
      if (c.time > 1.8) play(c, "idle", true);
      if (d > g.near + 2.2 || c.time > c.until) { go(c, c.roam ? "home" : "idle", 8); c.calm = 5; }
      break;
    case "home":
      want = g.walk; face = Math.atan2(c.homeX - c.x, c.homeZ - c.z);
      if (Math.hypot(c.homeX - c.x, c.homeZ - c.z) < 0.8 || c.time > c.until) go(c, "idle", 1.5);
      break;
    case "cheer":
      face = Math.atan2(dx, dz);
      // De han har slått, er fans: de følger gjerne med et stykke.
      if (c.time > c.until) { if (c.roam && level && d < 8 && s.rnd() < 0.75) { go(c, "follow", 5 + s.rnd() * 4); out.push("follow"); } else go(c, "idle", 2); c.calm = 14; }
      break;
    case "chat":
      face = Math.atan2(c.toX - c.x, c.toZ - c.z);
      if (c.time >= c.busy) play(c, "idle", true);
      if (c.time > c.until) go(c, "idle", 1 + s.rnd() * 2);
      break;
    case "follow":
      face = Math.atan2(dx, dz); want = d > 2.7 ? Math.min(4.4, Math.max(g.run, 3)) : 0;
      if (c.time > c.until || heroHome > leash + 3 || !level) { go(c, "wait", 2.4); play(c, "wave", false, true); c.calm = 12; want = 0; out.push("bye"); }
      break;
  }

  // Får øye på helten: de uslåtte vil spille, de slåtte jubler.
  if ((c.mode === "idle" || c.mode === "roam" || c.mode === "home" || c.mode === "chat") && c.temper !== "keeper" && c.temper !== "king" && c.calm <= 0 && level && c.lift < 0.05) {
    if (c.state === "open" && d < g.sees && heroHome < leash) { go(c, "notice", 0.65); play(c, "jump", false, true); c.vy = 3.4; out.push("notice"); want = 0; }
    else if (c.state === "done" && d < 5) { go(c, "cheer", 2.4); play(c, "cheer", true, true); c.vy = 3; out.push("cheer"); want = 0; }
  }

  // Bevegelse: noen går, andre hopper. Springerharen hopper i L – to fram og én til siden.
  const target = want * (c.lift > 0.02 || !g.hop ? 1 : 0.0);
  if (g.hop && want > 0 && c.lift <= 0.001 && c.vy <= 0) {
    c.vy = 3.6; c.speed = want * 1.35; out.push("hop"); play(c, "jump", false, true);
    if (c.temper === "hopper") { c.leg = (c.leg + 1) % 3; if (c.leg === 0 && face !== null) c.face = wrap(face + (s.rnd() < 0.5 ? 1.35 : -1.35)); }
  } else if (!g.hop) c.speed += (target - c.speed) * ease(7, dt);
  else if (c.lift <= 0.001) c.speed = 0;
  if (face !== null && !(c.temper === "hopper" && c.lift > 0 && c.leg === 0)) c.face = wrap(c.face + wrap(face - c.face) * ease(g.hop ? 9 : 6.5, dt));

  if (c.speed > 0.05 && c.mode !== "sleep") {
    const p = s.clear(c.x + Math.sin(c.face) * c.speed * dt, c.z + Math.cos(c.face) * c.speed * dt, c.y);
    if (p.ok) { c.x = p.x; c.z = p.z; } else { c.speed = 0; if (c.mode === "roam") go(c, "idle", 0.8); else if (c.mode === "come") { go(c, "wait", 3); } else if (c.mode === "dash") { go(c, "dizzy", 1.5); play(c, "hit", false, true); out.push("bonk"); } }
    if (!g.hop && c.mode !== "dash") play(c, c.speed > 2.3 ? "run" : "walk", true);
  } else if (!g.hop && (c.clip === "walk" || c.clip === "run")) play(c, "idle", true);

  // Opp og ned.
  if (c.vy !== 0 || c.lift > 0) {
    c.vy -= 13 * dt; c.lift += c.vy * dt;
    if (c.lift <= 0 && c.vy < 0) { c.lift = 0; c.vy = 0; out.push("land"); if (c.mode === "cheer" && c.time < c.until - 0.5) c.vy = 2.8; }
  }
  c.y += (s.floor(c.x, c.z, c.y) - c.y) * ease(18, dt);
  return out;
}
