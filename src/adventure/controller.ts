// Hvordan helten beveger seg. Målet er at det skal kjennes godt i fingrene: han snur seg dit man peker med
// en gang, bygger fart på et kvart sekund, hopper høyere når man holder inne, tilgir et hopp som kommer litt
// for sent (eller litt for tidlig), og belønner rytme med et stort tredje hopp. Rent og testbart.
import type { Ground, Live } from "./ground";

export const FEEL = {
  run: 6.6, sprint: 7.6,
  accel: 36, brake: 44, skid: 62, airAccel: 17, airBrake: 5,
  gravity: 25, fallGravity: 31, cutGravity: 58, maxFall: 22,
  /** Startfart oppover for hopp nummer 1, 2 og 3 i rytme. */
  jump: [9.3, 10.4, 12.8] as const,
  coyote: 0.11, buffer: 0.13, chain: 0.24,
  glimLift: 6.4,
  radius: 0.42, height: 1.35,
  /** Brattere enn dette (stigning per meter) kan ingen stå: han sklir ned, kommer seg ikke oppover og får ikke satset. */
  steep: 1.15, slide: 7.5,
} as const;

export type HeroState = {
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  /** Retningen kroppen peker (0 = mot +z). */
  face: number;
  grounded: boolean;
  /** Hva han står på (for å bli med plattformer). */
  on: Live | null;
  coyote: number; buffer: number; chain: number;
  /** Hvilket hopp i rekka som kommer neste gang (0–2), og hvilket han er i nå (0 = ikke hoppet). */
  next: number; jumping: number;
  /** Sluppet hoppknappen, sprettet på sopp, brukt Glimt-løftet i dette svevet. */
  cut: boolean; bounced: boolean; lifted: boolean;
  air: number; skid: number;
  /** Står i en skrent som er for bratt (sklir). */
  slip: boolean;
  /** Siste trygge sted (for når han havner i vannet). */
  safe: { x: number; y: number; z: number }; safeFor: number;
};
export type HeroInput = {
  /** Ønsket retning i verden, lengde 0–1. */
  x: number; z: number;
  /** Hopp trykket nå / holdt inne. */
  jump: boolean; hold: boolean;
  /** Glimt kastet nå. */
  glim: boolean;
  /** Sprettstøvler: litt høyere hopp (1 = vanlig). */
  boost?: number;
};
export type HeroEvent = { type: "jump"; n: 1 | 2 | 3 } | { type: "land"; speed: number } | { type: "bounce"; solid: Live } | { type: "lift" } | { type: "splash"; x: number; y: number; z: number } | { type: "skid" } | { type: "fence"; gate: string };

export const newHero = (x: number, y: number, z: number, face = Math.PI): HeroState => ({
  x, y, z, vx: 0, vy: 0, vz: 0, face, grounded: true, on: null, coyote: 0, buffer: 0, chain: 0, next: 0, jumping: 0, cut: false, bounced: false, lifted: false, air: 0, skid: 0, slip: false, safe: { x, y, z }, safeFor: 0,
});

export const wrap = (a: number): number => { let r = a % (2 * Math.PI); if (r > Math.PI) r -= 2 * Math.PI; if (r <= -Math.PI) r += 2 * Math.PI; return r; };
/** Glir mot målet med samme følelse uansett bildefrekvens. */
export const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);

/** Ett steg (kall med dt ≤ 1/60; `runHero` deler opp lengre bilder). */
export function stepHero(h: HeroState, i: HeroInput, g: Ground, dt: number, speed: number = FEEL.run): HeroEvent[] {
  const out: HeroEvent[] = [];
  // Fart bortover.
  const want = Math.min(1, Math.hypot(i.x, i.z)), now = Math.hypot(h.vx, h.vz);
  const tx = want > 0.08 ? i.x * speed : 0, tz = want > 0.08 ? i.z * speed : 0;
  let rate: number;
  if (want > 0.08) {
    const back = now > 3.2 && (h.vx * i.x + h.vz * i.z) / (now * want) < -0.35;
    if (h.grounded && back) { if (h.skid <= 0) out.push({ type: "skid" }); h.skid = 0.12; }
    rate = h.grounded ? (h.skid > 0 ? FEEL.skid : FEEL.accel) : FEEL.airAccel;
  } else rate = h.grounded ? FEEL.brake : FEEL.airBrake;
  h.skid = Math.max(0, h.skid - dt);
  const dx = tx - h.vx, dz = tz - h.vz, d = Math.hypot(dx, dz), k = d > 0 ? Math.min(1, (rate * dt) / d) : 0;
  h.vx += dx * k; h.vz += dz * k;
  if (want > 0.08) h.face += wrap(Math.atan2(i.x, i.z) - h.face) * ease(h.grounded ? 17 : 8, dt);
  // I en skrent som er for bratt, kommer han seg ikke oppover – bare bortover og ned.
  const bank = h.grounded && !h.on ? g.slope(h.x, h.z) : null;
  h.slip = !!bank && bank.tan > FEEL.steep;
  if (h.slip) { const down = h.vx * bank!.x + h.vz * bank!.z; if (down < 0) { h.vx -= bank!.x * down; h.vz -= bank!.z * down; } }

  // Hopp: trykket huskes et øyeblikk, og kanten er litt snill.
  h.buffer = i.jump ? FEEL.buffer : Math.max(0, h.buffer - dt);
  h.coyote = h.slip ? 0 : h.grounded ? FEEL.coyote : Math.max(0, h.coyote - dt);
  h.chain = Math.max(0, h.chain - dt);
  if (h.buffer > 0 && h.coyote > 0) {
    const n = h.chain > 0 && now > 2.6 ? h.next : 0;
    h.vy = FEEL.jump[n]! * (i.boost ?? 1); h.grounded = false; h.on = null; h.coyote = 0; h.buffer = 0; h.air = 0;
    h.jumping = n + 1; h.next = (n + 1) % 3; h.cut = false; h.bounced = false; h.lifted = false; h.chain = 0;
    out.push({ type: "jump", n: (n + 1) as 1 | 2 | 3 });
  }
  if (i.glim && !h.grounded && !h.lifted) { h.lifted = true; h.vy = Math.max(h.vy, FEEL.glimLift); h.cut = false; out.push({ type: "lift" }); }

  // Tyngdekraft: lett på vei opp, tyngre ned, og tyngst når knappen er sluppet på vei opp.
  if (!h.grounded) {
    h.air += dt;
    if (!i.hold && h.vy > 2 && !h.bounced && !h.lifted) h.cut = true;
    h.vy = Math.max(-FEEL.maxFall, h.vy - (h.vy > 0 ? (h.cut ? FEEL.cutGravity : FEEL.gravity) : FEEL.fallGravity) * dt);
  }

  // Bortover: vegger skyver ham ut, bratte bakker stopper ham.
  let nx = h.x + h.vx * dt, nz = h.z + h.vz * dt;
  const step = h.grounded ? 0.45 : 0.3, here = g.terrain(h.x, h.z);
  // En skrent som er for bratt til å stå i, er en vegg: han går ikke inn i den nedenfra, og ingen blir løftet oppover en klippe på vei opp i et hopp.
  const blocked = (x: number, z: number) => { const t = g.terrain(x, z); return t > here && (t > h.y + step || (t > h.y + 0.04 && g.slope(x, z).tan > FEEL.steep)); };
  if (blocked(nx, nz)) {
    if (!blocked(nx, h.z)) { nz = h.z; h.vz = 0; } else if (!blocked(h.x, nz)) { nx = h.x; h.vx = 0; } else { nx = h.x; nz = h.z; h.vx = 0; h.vz = 0; }
  }
  // Stjernesløret foran en stengt port: han glir langs det, men kommer aldri gjennom.
  const free = !g.fenced(h.x, h.z), shut = free ? g.fenced(nx, nz) : null;
  if (shut) {
    if (!g.fenced(nx, h.z)) { nz = h.z; h.vz = 0; } else if (!g.fenced(h.x, nz)) { nx = h.x; h.vx = 0; } else { nx = h.x; nz = h.z; h.vx = 0; h.vz = 0; }
    out.push({ type: "fence", gate: shut });
  }
  const p = g.push(nx, nz, h.y, FEEL.radius, FEEL.height, step);
  if (p.hit) { const ox = p.x - nx, oz = p.z - nz, l = Math.hypot(ox, oz); if (l > 1e-5) { const into = (h.vx * ox + h.vz * oz) / l; if (into < 0) { h.vx -= (ox / l) * into; h.vz -= (oz / l) * into; } } }
  // Ingenting – verken en stein eller en stolpe – skyver ham gjennom sløret eller inn i fjellet.
  if ((free && g.fenced(p.x, p.z)) || (p.hit && g.terrain(p.x, p.z) > Math.max(h.y, here) + step)) { p.x = h.x; p.z = h.z; }
  h.x = p.x; h.z = p.z;

  // Opp og ned.
  if (h.grounded) {
    const f = g.floor(h.x, h.z, h.y);
    if (f.y >= h.y - 0.38) {
      h.y = f.y; h.on = f.solid;
      if (!f.solid) {
        const s = g.slope(h.x, h.z);
        // For bratt til å stå: skli ned – aldri oppover, aldri inn i fjellet og aldri gjennom sløret.
        if (s.tan > FEEL.steep) { const v = FEEL.slide * dt; const q = g.push(h.x + s.x * v, h.z + s.z * v, h.y, FEEL.radius, FEEL.height); if (g.terrain(q.x, q.z) <= f.y + 0.02 && (!free || !g.fenced(q.x, q.z))) { h.x = q.x; h.z = q.z; } h.y = Math.min(h.y, g.floor(h.x, h.z, h.y).y); }
      }
    } else { h.grounded = false; h.on = null; h.vy = 0; h.jumping = 0; h.air = 0; h.cut = false; h.bounced = false; h.lifted = false; }
  } else {
    let y = h.y + h.vy * dt;
    // Tak: alt som har undersiden over livet hans. Hodet kommer aldri inn i det, uansett fart.
    if (h.vy > 0) { const c = g.ceiling(h.x, h.z, h.y + FEEL.height * 0.5); if (y + FEEL.height > c) { y = Math.min(y, Math.max(h.y, c - FEEL.height)); h.vy = 0; } }
    const f = g.floor(h.x, h.z, h.y, 0.3);
    // Lander når han faller ned på noe – eller når en slak bakke kommer opp og møter ham midt i satsen.
    if (y <= f.y && (h.vy <= 0 || !f.solid)) {
      const speedDown = -h.vy;
      h.y = f.y;
      if (f.solid?.bounce) {
        h.vy = f.solid.bounce * (i.hold ? 1.1 : 1); h.bounced = true; h.cut = false; h.lifted = false; h.air = 0; h.jumping = 1; h.next = 0;
        out.push({ type: "bounce", solid: f.solid });
      } else {
        h.grounded = true; h.on = f.solid; h.vy = 0; h.air = 0; h.chain = FEEL.chain; h.jumping = 0;
        out.push({ type: "land", speed: speedDown });
      }
    } else h.y = Math.max(y, f.y - 0.02);
  }

  // Vann: plask, og tilbake til siste trygge sted. Ingen straff.
  const w = g.waterAt(h.x, h.z);
  if (h.y < w - 0.75) {
    out.push({ type: "splash", x: h.x, y: w, z: h.z });
    Object.assign(h, { ...newHero(h.safe.x, h.safe.y, h.safe.z, h.face), safe: h.safe });
  } else if (h.grounded && !h.on?.move && !h.on?.bounce && !h.on?.gate && h.y > w + 0.1 && g.slope(h.x, h.z).tan < 0.7) {
    h.safeFor += dt;
    if (h.safeFor > 0.2) { h.safeFor = 0; h.safe = { x: h.x, y: h.y, z: h.z }; }
  } else h.safeFor = 0;
  return out;
}

/** Et helt bilde: deler opp i små steg, så fysikken er lik på 60 og 120 Hz og aldri går gjennom ting. */
export function runHero(h: HeroState, i: HeroInput, g: Ground, dt: number, speed: number = FEEL.run): HeroEvent[] {
  // Plattformen under føttene tar ham med seg.
  if (h.grounded && h.on?.move) { h.x += h.on.dx; h.y += h.on.dy; h.z += h.on.dz; }
  const n = Math.max(1, Math.ceil(dt * 100 - 1e-6)), out: HeroEvent[] = [];
  for (let k = 0; k < n; k++) out.push(...stepHero(h, k ? { ...i, jump: false, glim: false } : i, g, dt / n, speed));
  return out;
}
