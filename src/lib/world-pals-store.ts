// The friends who are in the world right now, and my own place as friends see
// it. A small session store (nothing is saved): the 3D file reports where I
// am through the host port, this module decides what is sent and when, and it
// hands the world the friends to draw. Rules are in world-pals.ts.
import { useSyncExternalStore } from "react";
import { isLocalDev } from "./cloud-sync";
import { getOnline } from "./online-store";
import { WAVE_MS, decode, dueToSend, encode, livePals, prune, sanitizeOwn, type Pal, type PalState, type Seen } from "./world-pals";
import { openWorldLink, type LinkStatus, type WorldLink } from "./world-net";

const seen = new Map<string, Seen>();
let link: WorldLink | null = null;
let meId: string | null = null;
let listeners = 0;           // friends who can hear me right now
let present = true;          // false while a house is open on top of the world
let own: PalState | null = null;
let sent: PalState | null = null;
let sentAt = 0;
let waveUntil = 0;
let version = 0;
const subs = new Set<() => void>();
const emit = () => { version++; subs.forEach((f) => f()); };

/** The name always comes from the friend's profile, never from what they send. */
const nameOf = (id: string): string => getOnline().profiles[id]?.name ?? "Venn";

function receive(from: string, raw: unknown) {
  const state = decode(raw);
  if (!state || from === meId) return;
  const before = seen.get(from);
  if (state.away) { if (seen.delete(from)) emit(); return; }
  seen.set(from, { state, at: Date.now() });
  // Tell React only when someone arrives, leaves or changes looks – not on every step.
  if (!before || before.state.zone !== state.zone || before.state.hero !== state.hero || before.state.wave !== state.wave) emit();
}

function flush(now: number) {
  if (!link || !own) return;
  const next: PalState = { ...own, wave: now < waveUntil, away: !present };
  if (!listeners && !isLocalDev()) { sent = null; return; }
  if (!dueToSend(sent, next, now - sentAt)) return;
  link.send(encode(next));
  sent = next; sentAt = now;
}

let sweeper: number | null = null;
/** Join as `me`. Safe to call again with the same id. */
export function startWorldPresence(me: string) {
  if (link && meId === me) return;
  stopWorldPresence();
  meId = me;
  link = openWorldLink(me, receive);
  // Friends who went quiet without saying goodbye (closed lid, lost network) are swept out.
  sweeper = window.setInterval(() => { const n = seen.size; prune(seen, Date.now()); if (seen.size !== n) emit(); }, 2000);
}

export function stopWorldPresence() {
  if (link && sent && !sent.away && own) link.send(encode({ ...own, wave: false, away: true }));
  link?.close();
  if (sweeper !== null) { window.clearInterval(sweeper); sweeper = null; }
  link = null; meId = null; sent = null; own = null; listeners = 0;
  if (seen.size) { seen.clear(); emit(); }
}

/** The friends who should hear me and whom I listen to (accepted friends who are online). */
export function setAudience(ids: readonly string[]) {
  listeners = ids.length;
  link?.listenTo(ids);
  for (const id of [...seen.keys()]) if (!isLocalDev() && !ids.includes(id)) { seen.delete(id); emit(); }
}

/** A house opened on top of the world (false) or the player is back in it (true). */
export function setPresent(on: boolean) {
  if (present === on) return;
  present = on;
  flush(Date.now());
}

/** Called by the 3D file a few times a second with where the player is. */
export function reportOwn(raw: unknown, now: number = Date.now()) {
  const s = sanitizeOwn(raw);
  if (!s) return;
  own = s;
  flush(now);
}

/** The friends to draw right now. */
export function currentPals(now: number = Date.now()): Pal[] {
  return livePals(seen, nameOf, now);
}
export const palIds = (): string[] => currentPals().map((p) => p.id);

/** Wave to everyone who can see me. */
export function wave(now: number = Date.now()) {
  waveUntil = now + WAVE_MS;
  flush(now);
  window.setTimeout(() => flush(Date.now()), WAVE_MS + 50);
}

export const linkStatus = (): LinkStatus | "off" => link?.status() ?? "off";

/** For React: re-render when a friend arrives, leaves or changes looks. */
export function usePals(): Pal[] {
  useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => version, () => 0);
  return currentPals();
}
