import { useEffect } from "react";
import { isLocalDev } from "@/lib/cloud-sync";
import { useOnline } from "@/lib/online-store";
import { useProgress } from "@/lib/progress";
import { audience, worldFriends } from "@/lib/world-pals";
import { setAudience, setPresent, startWorldPresence, stopWorldPresence } from "@/lib/world-pals-store";

// Local dev has no accounts: each tab is its own "player", so two windows can meet.
let devId: string | null = null;
const localId = () => (devId ??= `dev-${Math.random().toString(36).slice(2, 10)}`);

/**
 * Keeps the player present in the world for their friends: joins when the
 * social layer is ready, listens only to accepted friends who are online, and
 * steps out of sight while a house is open or the app is in the background.
 * Renders nothing.
 */
export function WorldPresence({ active }: { active: boolean }) {
  const online = useOnline();
  const hidden = useProgress().worldHidden === true;
  const uid = isLocalDev() ? localId() : online.me?.user_id ?? null;

  useEffect(() => {
    if (!uid || hidden) return;
    startWorldPresence(uid);
    return () => stopWorldPresence();
  }, [uid, hidden]);

  const listenTo = uid && !hidden ? audience(worldFriends(online.friendships, uid), online.online).join(",") : "";
  useEffect(() => { setAudience(listenTo ? listenTo.split(",") : []); }, [listenTo, uid, hidden]);

  useEffect(() => {
    const update = () => setPresent(active && document.visibilityState === "visible");
    update();
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, [active]);

  return null;
}
