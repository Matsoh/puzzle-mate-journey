// Venner i verden: reglene for hvem som ser hvem, hva som sendes og hva som
// godtas når det kommer inn. Bare tall går over nettet – aldri tekst – og alt
// som mottas blir kontrollert her før verden får se det. Navnet hentes fra
// vennens profil, ikke fra meldingen. Ren logikk; testet i world-pals.test.ts.

export type Hero = "mike" | "fluffy";
/** What one player shows of themselves in the world. */
export type PalState = {
  /** 0 = Gaffelskogen, 1 = stjernehavet (gammel), 2 = landsbyen. Friends are drawn only in the zone you are in. */
  zone: 0 | 1 | 2;
  x: number;
  /** Height above sea level – friends jump and stand on mushrooms too. 0 in the village. */
  y: number;
  z: number;
  /** Which way the figure faces (radians). */
  face: number;
  moving: boolean;
  hero: Hero;
  boots: boolean;
  crown: boolean;
  cloak: boolean;
  lantern: boolean;
  /** Set for a moment after the player waved. */
  wave: boolean;
  /** What they wear (colours, hat, glasses …) packed into one number by wardrobe.ts; 0 = nothing. */
  look: number;
  /** Gone into a house (or closed the game): friends stop drawing the figure at once. */
  away: boolean;
};
/** A friend as the world draws them. */
export type Pal = PalState & { id: string; name: string };

export const WIRE_VERSION = 3;
/** The look is a bit field; anything at or above this is not a look. Same as LOOK_LIMIT in wardrobe.ts (a test checks). */
export const LOOK_MAX = 2 ** 30;
/** While walking: five updates a second (the world smooths between them). */
export const SEND_MOVING_MS = 200;
/** Standing still: a heartbeat, so friends know you are still there. */
export const SEND_IDLE_MS = 3000;
/** Never faster than this, whatever happens. */
export const SEND_MIN_MS = 90;
/** A friend not heard from for this long has left. */
export const STALE_MS = 9000;
/** At most this many friends are drawn at once. */
export const MAX_PALS = 4;
/** How long a wave shows. */
export const WAVE_MS = 2500;
/** The world is small; anything outside this is not a real position. */
export const WORLD_LIMIT = 88;
export const HEIGHT_LIMIT = 60;

const F = { moving: 1, fluffy: 2, boots: 4, crown: 8, cloak: 16, lantern: 32, wave: 64, away: 128 } as const;
const ALL_FLAGS = 255;

/** Eight integers: version, zone, x·100, y·100, z·100, face·100, flags, look. */
export function encode(s: PalState): number[] {
  const flags = (s.moving ? F.moving : 0) | (s.hero === "fluffy" ? F.fluffy : 0) | (s.boots ? F.boots : 0) | (s.crown ? F.crown : 0) | (s.cloak ? F.cloak : 0) | (s.lantern ? F.lantern : 0) | (s.wave ? F.wave : 0) | (s.away ? F.away : 0);
  return [WIRE_VERSION, s.zone, Math.round(s.x * 100), Math.round(s.y * 100), Math.round(s.z * 100), Math.round(wrapAngle(s.face) * 100), flags, s.look];
}

/** Strict: anything that is not exactly a well-formed position is dropped. */
export function decode(raw: unknown): PalState | null {
  if (!Array.isArray(raw) || raw.length !== 8) return null;
  if (!raw.every((n) => typeof n === "number" && Number.isInteger(n))) return null;
  const [v, zone, x, y, z, face, flags, look] = raw as number[];
  if (v !== WIRE_VERSION) return null;
  if (zone !== 0 && zone !== 1 && zone !== 2) return null;
  if (Math.abs(x!) > WORLD_LIMIT * 100 || Math.abs(z!) > WORLD_LIMIT * 100) return null;
  if (y! < -500 || y! > HEIGHT_LIMIT * 100) return null;
  if (Math.abs(face!) > 315) return null;
  if (flags! < 0 || flags! > ALL_FLAGS) return null;
  if (look! < 0 || look! >= LOOK_MAX) return null;
  const has = (bit: number) => (flags! & bit) !== 0;
  return { zone, x: x! / 100, y: y! / 100, z: z! / 100, face: face! / 100, moving: has(F.moving), hero: has(F.fluffy) ? "fluffy" : "mike", boots: has(F.boots), crown: has(F.crown), cloak: has(F.cloak), lantern: has(F.lantern), wave: has(F.wave), away: has(F.away), look: look! };
}

/** Into (−π, π]. */
export function wrapAngle(a: number): number {
  if (!Number.isFinite(a)) return 0;
  let r = a % (2 * Math.PI);
  if (r > Math.PI) r -= 2 * Math.PI;
  if (r <= -Math.PI) r += 2 * Math.PI;
  return r;
}

/** What the 3D file reports about the player; anything odd becomes a safe default. */
export function sanitizeOwn(raw: unknown): PalState | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
  const x = num(r["x"]), z = num(r["z"]);
  if (x === null || z === null || Math.abs(x) > WORLD_LIMIT || Math.abs(z) > WORLD_LIMIT) return null;
  const zone = r["zone"] === 0 || r["zone"] === 1 || r["zone"] === 2 ? r["zone"] : null;
  if (zone === null) return null;
  const y = Math.max(-5, Math.min(HEIGHT_LIMIT, num(r["y"]) ?? 0));
  return { zone, x, y, z, face: wrapAngle(num(r["face"]) ?? 0), moving: r["moving"] === true, hero: r["hero"] === "fluffy" ? "fluffy" : "mike", boots: r["boots"] === true, crown: r["crown"] === true, cloak: r["cloak"] === true, lantern: r["lantern"] === true, wave: false, away: false, look: Number.isInteger(r["look"]) && (r["look"] as number) >= 0 && (r["look"] as number) < LOOK_MAX ? (r["look"] as number) : 0 };
}

const look = (s: PalState) => `${s.zone}${s.moving ? 1 : 0}${s.hero}${s.boots ? 1 : 0}${s.crown ? 1 : 0}${s.cloak ? 1 : 0}${s.lantern ? 1 : 0}${s.wave ? 1 : 0}${s.away ? 1 : 0}${s.look}`;

/** Is it time to tell friends where I am? `sinceMs` is the time since the last message. */
export function dueToSend(prev: PalState | null, next: PalState, sinceMs: number): boolean {
  if (!prev) return true;
  if (sinceMs < SEND_MIN_MS) return false;
  if (look(prev) !== look(next)) return true;
  // Once friends know I am away there is nothing more to say until I am back.
  if (next.away) return false;
  return sinceMs >= (next.moving ? SEND_MOVING_MS : SEND_IDLE_MS);
}

/** Accepted friends only – a pending request shows nothing. */
export function worldFriends(friendships: readonly { requester: string; addressee: string; status: string }[], me: string): string[] {
  const out = new Set<string>();
  for (const f of friendships) {
    if (f.status !== "accepted") continue;
    if (f.requester === me) out.add(f.addressee);
    else if (f.addressee === me) out.add(f.requester);
  }
  out.delete(me);
  return [...out].sort();
}

/** The friends worth listening to right now: accepted, and online. */
export function audience(friends: readonly string[], online: ReadonlySet<string>): string[] {
  return friends.filter((id) => online.has(id));
}

/** A profile name as it is shown above a figure: short, one line, never empty. */
export function palName(name: string | null | undefined): string {
  const clean = (name ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
  return clean ? [...clean].slice(0, 16).join("") : "Venn";
}

export type Seen = { state: PalState; at: number };

/** The friends to draw: heard from recently, in a stable order, never more than MAX_PALS. */
export function livePals(seen: ReadonlyMap<string, Seen>, names: (id: string) => string, now: number): Pal[] {
  const out: Pal[] = [];
  for (const id of [...seen.keys()].sort()) {
    const s = seen.get(id)!;
    if (s.state.away || now - s.at > STALE_MS || now < s.at - 1000) continue;
    out.push({ ...s.state, id, name: palName(names(id)) });
    if (out.length >= MAX_PALS) break;
  }
  return out;
}

/** Drop everyone who has gone quiet (keeps the map from growing). */
export function prune(seen: Map<string, Seen>, now: number): void {
  for (const [id, s] of seen) if (s.state.away || now - s.at > STALE_MS) seen.delete(id);
}

/** The channel a player sends on. Only they may send there; only their friends may listen (enforced by the database). */
export const worldTopic = (userId: string): string => `world:${userId}`;
