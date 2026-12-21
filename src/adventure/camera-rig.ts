// Kameraet: henger bak helten i en usynlig strikk. Det følger mykt, svinger etter når han løper sideveis,
// lar spilleren se seg fritt rundt, og går nærmere når noe er i veien. Rent og testbart.
//
// yaw = 0 ser mot −z (inn i verden). `tilt` er hvor høyt over helten kameraet står (radianer).
import { ease, wrap, type HeroState } from "./controller";

export type Rig = {
  yaw: number; tilt: number; dist: number;
  /** Punktet kameraet ser på. */
  x: number; y: number; z: number;
  /** Tid siden spilleren sist så seg rundt selv. */
  free: number;
  /** Mens «se bak ham»-knappen virker: målretningen. */
  aim: number | null;
};
export const RIG = { tilt: 0.33, minTilt: -0.28, maxTilt: 1.15, follow: 0.8, lookAhead: 0.75, above: 1.25 } as const;
export const newRig = (h: { x: number; y: number; z: number; face: number }): Rig => ({ yaw: wrap(h.face + Math.PI), tilt: RIG.tilt, dist: 8.4, x: h.x, y: h.y + RIG.above, z: h.z, free: 9, aim: null });

/** Stikken (høyre, opp) → retning i verden, sett fra kameraet. */
export function toWorld(rig: Pick<Rig, "yaw">, right: number, up: number): { x: number; z: number } {
  const s = Math.sin(rig.yaw), c = Math.cos(rig.yaw);
  return { x: right * c - up * s, z: -right * s - up * c };
}

/**
 * Flytter kameraet ett bilde. `look`: hvor mye spilleren så seg rundt (radianer; høyre og opp er positivt).
 * `clear(dist)`: hvor langt unna kameraet kan stå uten at noe er i veien.
 */
export function stepRig(r: Rig, h: HeroState, look: { x: number; y: number }, dt: number, far: number, clear: (r: Rig, dist: number) => number) {
  if (look.x || look.y) { r.free = 0; r.aim = null; } else r.free += dt;
  r.yaw = wrap(r.yaw - look.x);
  r.tilt = Math.max(RIG.minTilt, Math.min(RIG.maxTilt, r.tilt - look.y));

  const speed = Math.hypot(h.vx, h.vz);
  if (r.aim !== null) {
    r.yaw = wrap(r.yaw + wrap(r.aim - r.yaw) * ease(11, dt)); r.tilt += (RIG.tilt - r.tilt) * ease(9, dt);
    if (Math.abs(wrap(r.aim - r.yaw)) < 0.02) r.aim = null;
  } else if (speed > 1.2 && r.free > 0.9) {
    // Løper han sideveis, svinger kameraet rolig etter. Løper han mot kameraet, lar det ham være i fred.
    const heading = wrap(Math.atan2(-h.vx, -h.vz) - r.yaw), side = Math.sin(heading);
    r.yaw = wrap(r.yaw + side * RIG.follow * Math.min(1, speed / 6) * Math.min(1, (r.free - 0.9) / 0.8) * dt);
    if (r.free > 1.6) r.tilt += (RIG.tilt - r.tilt) * ease(0.9, dt);
  }

  // Litt foran ham i fartsretningen. Små hopp løfter ikke bildet; høye gjør.
  const ax = h.x + (h.vx / 7) * RIG.lookAhead, az = h.z + (h.vz / 7) * RIG.lookAhead, ay = h.y + RIG.above;
  r.x += (ax - r.x) * ease(9, dt); r.z += (az - r.z) * ease(9, dt);
  const off = ay - r.y;
  const pull = h.grounded ? 7 : off > 1.9 ? 5 : off < -0.4 ? 11 : 0.6;
  r.y += off * ease(pull, dt);

  const want = clear(r, far);
  r.dist += (want - r.dist) * ease(want < r.dist ? 16 : 2.6, dt);
}
/** Still kameraet rett bak helten. */
export const recenter = (r: Rig, h: { face: number }) => { r.aim = wrap(h.face + Math.PI); r.free = 0; };
export const eyeOf = (r: Rig): { x: number; y: number; z: number } => ({ x: r.x + Math.sin(r.yaw) * Math.cos(r.tilt) * r.dist, y: r.y + Math.sin(r.tilt) * r.dist, z: r.z + Math.cos(r.yaw) * Math.cos(r.tilt) * r.dist });
