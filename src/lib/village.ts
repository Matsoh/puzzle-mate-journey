// Shared by the village and the existing, account-scoped Goblin Chess progress store.
export const TOWN = "goblin.mike.town.v1";
export const STARS = "goblin.mike.stars.v2";
export const GUESTS = "goblin.mike.visitors.v1";
export const VILLAGE_KEYS = [TOWN, STARS, GUESTS] as const;

export type VillageHero = "mike" | "fluffy";
export const isVillageHero = (id: unknown): id is VillageHero => id === "mike" || id === "fluffy";
type HeroProfile = { villageHero?: VillageHero; avatar: Record<string, string> };

/** Only players who chose a plush portrait in the workshop link it to their playing piece. */
export function villageHeroOf(p: HeroProfile): VillageHero {
  const figure = p.avatar?.["figure"];
  if (isVillageHero(figure)) return figure;
  return isVillageHero(p.villageHero) ? p.villageHero : "mike";
}

export function withVillageHero<P extends HeroProfile>(p: P, id: unknown): P {
  if (!isVillageHero(id)) return p;
  const avatar = isVillageHero(p.avatar?.["figure"]) ? { ...p.avatar, figure: id } : p.avatar;
  return { ...p, villageHero: id, avatar };
}

export const destinations = {
  school: "/trener", major: "/turnering", ranked: "/stigen", free: "/fritt",
  film: "/kino", puzzles: "/pusler", friends: "/venner", rivals: "/rivaler",
  avatar: "/avatar", mike: "/mike", mygames: "/partier",
  stats: "/fremgang", collection: "/samling",
} as const;
export type Destination = keyof typeof destinations;
export type VillageProfile = { coins: number; village?: Record<string, string> };

function checkKey(key: string) {
  if (!VILLAGE_KEYS.some(k => k === key)) throw Error("Ukjent lagringsnøkkel");
}

export function readVillage(p: VillageProfile, key: string): string | null {
  checkKey(key);
  const value = p.village?.[key];
  if (key !== TOWN) return value ?? null;
  return JSON.stringify({ ...JSON.parse(value || "{}"), coins: p.coins });
}

/** What the hero wears from the village shop (so he looks the same everywhere). */
export function villageKit(p: VillageProfile): { boots: boolean; crown: boolean; cloak: boolean } {
  let on: unknown[] = [], owned: unknown[] = [];
  try { const t = JSON.parse(p.village?.[TOWN] ?? "{}") as { on?: unknown; owned?: unknown }; if (Array.isArray(t.on)) on = t.on; if (Array.isArray(t.owned)) owned = t.owned; } catch { /* odelagt lagring: ingenting på */ }
  const has = (id: string) => on.includes(id) && owned.includes(id);
  return { boots: has("boots"), crown: has("crown"), cloak: has("cloak") };
}

// Guard against using an old balance after a cloud update or another purchase.
export function writeVillage<P extends VillageProfile>(p: P, key: string, value: string, expected: string | null): P {
  const before = readVillage(p, key);
  if (value === before) return p;
  if (before !== expected) throw Error("Fremgangen er endret. Åpne landsbyen på nytt.");
  const payload = JSON.parse(value);
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) throw Error("Ugyldig tilstand");
  let coins = p.coins;
  if (key === TOWN) {
    const prev = JSON.parse(before || "{}");
    const already = prev.day === payload.day ? prev.earned ?? 0 : 0;
    const delta = payload.coins - coins;
    const gain = payload.earned - already;
    const prices = new Map([["boots", 10], ["blocks", 15], ["crystals", 15], ["lantern", 15], ["cloak", 25], ["crown", 30]]);
    if (!Array.isArray(payload.owned) || !Array.isArray(payload.on) ||
        !Number.isSafeInteger(payload.coins) || payload.coins < 0 ||
        !Number.isSafeInteger(payload.earned) || gain < 0 || payload.earned > 80)
      throw Error("Ugyldig saldo");
    const owned = new Set<string>(prev.owned || []);
    for (const item of owned) if (!payload.owned.includes(item)) throw Error("Mangler utstyr");
    let cost = 0;
    for (const item of new Set<string>(payload.owned)) {
      const price = prices.get(item);
      if (!price) throw Error("Ukjent vare");
      if (!owned.has(item)) cost += price;
    }
    if (delta !== gain - cost) throw Error("Sjekk beløpet");
    coins = payload.coins;
  }
  return { ...p, coins, village: { ...p.village, [key]: value } };
}

export function villagePort<P extends VillageProfile>(
  get: () => P, update: (f: (p: P) => P) => void, go: (key: Destination) => void,
) {
  const snapshot = new Map<string, string | null>();
  return {
    go,
    getItem(key: string) {
      const value = readVillage(get(), key);
      snapshot.set(key, value);
      return value;
    },
    setItem(key: string, value: string) {
      if (!snapshot.has(key)) throw Error("Fremgangen er ikke lastet");
      const before = snapshot.get(key) ?? null;
      if (value === before) return;
      let applied = false;
      update(p => {
        const next = writeVillage(p, key, value, before);
        applied = true;
        return next;
      });
      if (!applied) throw Error("Ingen aktiv spiller");
      snapshot.set(key, value);
    },
  };
}

export function trainingElo(rating: number, difficulty: number) {
  const offset = difficulty === 2 ? 125 : difficulty === 1 ? -40 : -230;
  return Math.min(2400, Math.max(1350, Math.round(rating) + offset));
}
