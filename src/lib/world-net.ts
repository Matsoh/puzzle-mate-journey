// The line between friends in the world. Each player sends their place on a
// private channel of their own (`world:<user id>`); the database lets only
// that player send there and only their accepted friends listen (RLS on
// realtime.messages – see docs/world-multiplayer.sql). Nothing is stored.
// In the local dev mode a BroadcastChannel between tabs stands in, so two
// windows on one machine can see each other without a server.
import type { RealtimeChannel } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { isLocalDev } from "./cloud-sync";
import { worldTopic } from "./world-pals";

export type LinkStatus = "connecting" | "on" | "denied";
export type WorldLink = {
  /** Send my place to the friends who are listening. Dropped while the line is not up. */
  send(wire: number[]): void;
  /** The friends to listen to right now (others are unsubscribed). */
  listenTo(ids: readonly string[]): void;
  status(): LinkStatus;
  close(): void;
};
type OnState = (from: string, raw: unknown) => void;

const EVENT = "s";

/** After this many failed joins in a row the line rests, then tries again later (a dropped network heals by itself long before). */
const GIVE_UP_AFTER = 6;
const REST_MS = 5 * 60_000;

function supabaseLink(me: string, onState: OnState): WorldLink {
  let status: LinkStatus = "connecting";
  let closed = false;
  let own: RealtimeChannel | null = null;
  let fails = 0;
  let rest: number | null = null;
  const friends = new Map<string, RealtimeChannel>();
  let wanted: string[] = [];

  const hear = (id: string) => {
    if (closed || friends.has(id) || id === me) return;
    const ch = supabase
      .channel(worldTopic(id), { config: { private: true } })
      .on("broadcast", { event: EVENT }, (m) => onState(id, (m["payload"] as { s?: unknown } | undefined)?.s));
    friends.set(id, ch);
    ch.subscribe();
  };
  const dropFriends = () => { for (const ch of friends.values()) void supabase.removeChannel(ch); friends.clear(); };
  const sync = () => {
    for (const [id, ch] of friends) if (!wanted.includes(id)) { friends.delete(id); void supabase.removeChannel(ch); }
    if (status === "on") for (const id of wanted) hear(id);
  };

  const join = async () => {
    // Private channels are authorised with the player's own session, never the public key alone.
    try { await supabase.realtime.setAuth(); } catch { /* the subscribe below reports the failure */ }
    if (closed) return;
    status = "connecting";
    const ch = supabase.channel(worldTopic(me), { config: { private: true, broadcast: { self: false, ack: false } } });
    own = ch;
    ch.subscribe((s) => {
      if (closed || own !== ch) return;
      if (s === "SUBSCRIBED") { fails = 0; status = "on"; sync(); }
      else if (s === "CHANNEL_ERROR" || s === "TIMED_OUT") {
        // A dropped network rejoins by itself. A database that keeps refusing (no policy yet, or not an
        // approved player) is left alone for a while: the world simply stays single-player.
        if (++fails < GIVE_UP_AFTER) return;
        status = "denied";
        void supabase.removeChannel(ch); own = null; dropFriends();
        rest = window.setTimeout(() => { rest = null; fails = 0; void join(); }, REST_MS);
      }
    });
  };
  void join();

  return {
    send(wire) { if (status === "on" && own) void own.send({ type: "broadcast", event: EVENT, payload: { s: wire } }); },
    listenTo(ids) { wanted = [...ids]; sync(); },
    status: () => status,
    close() {
      closed = true;
      if (rest !== null) window.clearTimeout(rest);
      if (own) void supabase.removeChannel(own);
      dropFriends(); own = null;
    },
  };
}

/** Local dev only: every other tab on this machine is a "friend". */
function localLink(me: string, onState: OnState): WorldLink {
  const bc = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel("goblin-world-dev");
  if (bc) bc.onmessage = (e: MessageEvent) => { const d = e.data as { from?: unknown; s?: unknown } | null; if (d && typeof d.from === "string" && d.from !== me) onState(d.from, d.s); };
  return {
    send(wire) { bc?.postMessage({ from: me, s: wire }); },
    listenTo() { /* everyone on this machine */ },
    status: () => (bc ? "on" : "denied"),
    close() { bc?.close(); },
  };
}

export function openWorldLink(me: string, onState: OnState): WorldLink {
  return isLocalDev() ? localLink(me, onState) : supabaseLink(me, onState);
}
