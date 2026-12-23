// Det som bare gjelder så lenge appen er åpen: er han i landsbyen eller i eventyret, hvor sto han, og hva
// skjedde i partiet han nettopp spilte (så skogen kan feire når han kommer tilbake).
import { useSyncExternalStore } from "react";

export type Place = "village" | "forest";
export type LastResult = { station: string; outcome: "win" | "draw" | "loss"; first: boolean; coins: number; eloBefore: number; eloAfter: number; openedWorld: number | null };
export type Spot = { x: number; y: number; z: number; face: number; yaw: number };

const KEY = "goblin.place";
const stored = (): Place => { try { return sessionStorage.getItem(KEY) === "forest" ? "forest" : "village"; } catch { return "village"; } };
let place: Place = typeof window === "undefined" ? "village" : stored(), result: LastResult | null = null, spot: Spot | null = null;
const subs = new Set<() => void>();
export const getPlace = () => place;
export function setPlace(p: Place) { if (p !== place) { place = p; try { sessionStorage.setItem(KEY, p); } catch { /* privat vindu */ } subs.forEach((f) => f()); } }
export const usePlace = (): Place => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, getPlace, (): Place => "village");
/** Partisiden og gåtesiden legger igjen resultatet her … */
export const leaveResult = (r: LastResult) => { result = r; };
/** … og skogen henter det én gang. */
export const takeResult = (): LastResult | null => { const r = result; result = null; return r; };
/** Noe han ba om i landsbyen som skal åpnes når skogen er klar (garderoben). */
let wish: "wardrobe" | null = null;
export const askFor = (w: "wardrobe") => { wish = w; };
export const takeWish = () => { const w = wish; wish = null; return w; };
export const rememberSpot = (s: Spot | null) => { spot = s; };
export const lastSpot = () => spot;
