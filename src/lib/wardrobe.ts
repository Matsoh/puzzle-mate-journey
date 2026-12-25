// Garderoben: farger og gjenstander til Mike og Fluffy. Ren fil – hva som finnes, hva det koster, hvem som eier
// hva, og hvordan et utseende pakkes til ett tall som venner kan få over nettet.
//
// Mynter brukt her senker aldri Elo: Elo teller myntene han har VUNNET i sjakk (adventure.coins), ikke saldoen.
// Noen ting kan ikke kjøpes; de må finnes i eventyret (blåklokker, gullspringere, en slått sjef).
import { liberated } from "./river-quests";
import { adventureOf, findsIn, type AdventureState } from "./adventure";

export type Slot = "body" | "accent" | "eye" | "head" | "face" | "neck" | "back" | "trail" | "glimt" | "coat";
export type Need = { bells?: number; gold?: number; world?: number };
export type Item = { id: string; slot: Slot; name: string; icon: string; price: number; color?: number; need?: Need };
export type Look = Partial<Record<Slot, string>>;
export type Closet = { owned: string[]; on: Look };

/** Rekkefølgen er også fanene i garderoben. Bitene er plassen hvert valg får i tallet som sendes til venner. */
export const SLOTS: { id: Slot; name: string; bits: number }[] = [
  { id: "body", name: "Farge", bits: 4 }, { id: "accent", name: "Detaljer", bits: 3 }, { id: "eye", name: "Øyne", bits: 3 }, { id: "head", name: "Hatt", bits: 4 },
  { id: "face", name: "Ansikt", bits: 2 }, { id: "neck", name: "Hals", bits: 2 }, { id: "back", name: "Rygg", bits: 3 }, { id: "trail", name: "Spor", bits: 3 }, { id: "glimt", name: "Glimt", bits: 3 },
  { id: "coat", name: "Klær", bits: 3 },
];
const c = (slot: Slot, id: string, name: string, color: number, price: number): Item => ({ id, slot, name, icon: "", price, color });
const i = (slot: Slot, id: string, name: string, icon: string, price: number, need?: Need): Item => ({ id, slot, name, icon, price, ...(need ? { need } : {}) });
/**
 * Alt som finnes. NYE TING LEGGES SIST I SIN GRUPPE: plassen i gruppa er tallet venner får, så rekkefølgen
 * kan aldri endres, og ingenting kan fjernes (en test passer på antallet per gruppe).
 */
export const WARDROBE: Item[] = [
  c("body", "kb-bla", "Havblå", 0x2f7fd6, 40), c("body", "kb-lilla", "Lilla", 0x8a4fd6, 40), c("body", "kb-rod", "Rød", 0xd8402f, 40), c("body", "kb-oransje", "Oransje", 0xf08a24, 40),
  c("body", "kb-rosa", "Rosa", 0xf07ab0, 40), c("body", "kb-gul", "Solgul", 0xf2c21f, 40), c("body", "kb-turkis", "Turkis", 0x1fb8a8, 40), c("body", "kb-natt", "Nattsvart", 0x2c313c, 80),
  c("body", "kb-sno", "Snøhvit", 0xe9eef2, 80), c("body", "kb-gull", "Gull", 0xe0a82a, 400),
  c("accent", "ka-gul", "Gul", 0xf2c21f, 30), c("accent", "ka-bla", "Blå", 0x3a8fe6, 30), c("accent", "ka-gronn", "Grønn", 0x4fc24a, 30), c("accent", "ka-lilla", "Lilla", 0xa860e8, 30),
  c("accent", "ka-hvit", "Hvit", 0xf4f0e6, 30), c("accent", "ka-rosa", "Rosa", 0xff7ab8, 30),
  c("eye", "ke-gronn", "Grønne", 0x3fbf74, 30), c("eye", "ke-rav", "Rav", 0xe89a2a, 30), c("eye", "ke-lilla", "Lilla", 0xa878f0, 30), c("eye", "ke-rod", "Røde", 0xe04848, 30), c("eye", "ke-bla", "Isblå", 0x66b4f0, 30),
  i("head", "sopphatt", "Sopphatten", "🍄", 0, { bells: 20 }), i("head", "nisse", "Nisselue", "🎅", 60), i("head", "lue", "Topplue", "🧶", 80), i("head", "caps", "Caps", "🧢", 90),
  i("head", "krans", "Blomsterkrans", "🌼", 120), i("head", "trollhatt", "Trollmannshatt", "🧙", 180), i("head", "viking", "Vikinghjelm", "🪖", 220),
  i("head", "soppkrone", "Soppkongens krone", "👑", 0, { world: 2 }),
  i("face", "briller", "Briller", "👓", 70), i("face", "solbriller", "Solbriller", "🕶️", 110), i("face", "bart", "Bart", "🥸", 60),
  i("neck", "sloyfe", "Sløyfe", "🎀", 50), i("neck", "skjerf", "Skjerf", "🧣", 80), i("neck", "medalje", "Mestermedalje", "🏅", 0, { world: 2 }),
  i("back", "bladkappe", "Bladkappen", "🍃", 0, { bells: 40 }), i("back", "sekk", "Ryggsekk", "🎒", 120), i("back", "ballong", "Ballong", "🎈", 90), i("back", "vinger", "Vinger", "🦋", 300),
  i("back", "soppkappe", "Soppkongens kappe", "🍄", 0, { world: 2 }),
  i("back", "elvekappe", "Vargoths elvekappe", "🌊", 0, {world:3}),
  i("trail", "blader", "Løvspor", "🍂", 80), i("trail", "bobler", "Bobler", "🫧", 100), i("trail", "stjerner", "Stjernestøv", "✨", 150), i("trail", "regnbue", "Regnbuespor", "🌈", 400), i("trail", "gull", "Gullspor", "🌟", 0, { gold: 5 }),
  c("glimt", "kg-bla", "Blå Glimt", 0x6fc8ff, 40), c("glimt", "kg-rosa", "Rosa Glimt", 0xff8ad0, 40), c("glimt", "kg-gronn", "Grønn Glimt", 0x8aff7a, 40),
  {...c("glimt","kg-drage","Drageglimt",0x23ffeb,0), need:{world:3}},
  i("coat", "vinter", "Vintergenser", "🧶", 60), i("coat", "skogvakt", "Skogvokterjakke", "🌲", 120), i("coat", "stjernefrakk", "Stjernefrakk", "🌠", 180),
  i("coat","dragerustning","Dragerustning","🐉",0,{world:3}),
];
const BY = new Map(WARDROBE.map((x) => [x.id, x]));
export const itemOf = (id: string | undefined | null): Item | undefined => (id ? BY.get(id) : undefined);
export const itemsIn = (slot: Slot): Item[] => WARDROBE.filter((x) => x.slot === slot);
/** Fargen et valg gir (for tegningen), eller null for originalen. */
export const colorOf = (id: string | undefined): number | null => itemOf(id)?.color ?? null;

type Holder = { coins: number; closet?: Closet | undefined; adventure?: AdventureState | undefined };
/** Hva som må til for det som ikke kan kjøpes – som tekst til garderoben. */
export function needText(n: Need): string {
  return n.bells ? `Finn ${n.bells} blåklokker i Gaffelskogen` : n.gold ? `Finn alle ${n.gold} gullspringerne` : n.world===3 ? "Slå Vargoth" : "Slå Soppkongen";
}
export function unlocked(p: { adventure?: AdventureState | undefined }, n: Need): boolean {
  const a = adventureOf(p), f = findsIn(a, 1);
  if(n.world===3&&!liberated(a))return false;
  return (!n.bells || f.bells.size >= n.bells) && (!n.gold || f.gold.size >= n.gold) && (!n.world || a.world >= n.world);
}
/** Lagringen slik den er trygg å bruke: bare ting som finnes, og bare på seg det han faktisk har. */
export function closetOf(p: { closet?: Closet | undefined; adventure?: AdventureState | undefined }): Closet {
  const raw = p.closet, owned: string[] = [], on: Look = {};
  if (raw && typeof raw === "object") {
    if (Array.isArray(raw.owned)) for (const id of raw.owned) { const it = typeof id === "string" ? BY.get(id) : undefined; if (it && !it.need && !owned.includes(it.id)) owned.push(it.id); }
    if (raw.on && typeof raw.on === "object") for (const s of SLOTS) { const it = BY.get(String((raw.on as Record<string, unknown>)[s.id] ?? "")); if (it && it.slot === s.id && (it.need ? unlocked(p, it.need) : owned.includes(it.id))) on[s.id] = it.id; }
  }
  return { owned, on };
}
/** Har han den – kjøpt, eller funnet i eventyret? */
export function has(p: Holder, id: string): boolean {
  const it = BY.get(id);
  return !!it && (it.need ? unlocked(p, it.need) : closetOf(p).owned.includes(id));
}
/** Kjøp og ta på. Skjer ingenting hvis den ikke finnes, ikke er til salgs, er kjøpt før eller koster for mye. */
export function buy<T extends Holder>(p: T, id: string): T {
  const it = BY.get(id), k = closetOf(p);
  if (!it || it.need || k.owned.includes(id) || !(p.coins >= it.price)) return p;
  return { ...p, coins: p.coins - it.price, closet: { owned: [...k.owned, id], on: { ...k.on, [it.slot]: id } } };
}
/** Ta på noe han har, eller ta av (null). */
export function wear<T extends Holder>(p: T, slot: Slot, id: string | null): T {
  const k = closetOf(p), on = { ...k.on };
  if (id === null) delete on[slot]; else { const it = BY.get(id); if (!it || it.slot !== slot || !has(p, id)) return p; on[slot] = id; }
  return { ...p, closet: { owned: k.owned, on } };
}
/** Det helten har på seg. (Drakten fra den første utgaven av skogen følger med til han velger noe annet.) */
export function lookOf(p: { closet?: Closet | undefined; adventure?: AdventureState | undefined }): Look {
  const on = { ...closetOf(p).on }, old = adventureOf(p).wear;
  if (old === "hat" && !on.head && !p.closet) on.head = "sopphatt";
  if (old === "leaf" && !on.back && !p.closet) on.back = "bladkappe";
  return on;
}

// ─── Til venner: ett tall ────────────────────────────────────────────────────
// Bits 26–27 already encode the original three coats. Keep all old codes identical.
// Extend the coat at bit 28 and store the third Glimt bit separately at 29.
const SHIFT = [0,4,7,10,14,16,18,21,24,26];
export const LOOK_LIMIT = 2 ** SLOTS.reduce((n, s) => n + s.bits, 0);
export function lookCode(look: Look): number {
  return SLOTS.reduce((n, s, k) => {
    const value = itemsIn(s.id).findIndex(x=>x.id===look[s.id])+1;
    return n + (s.id==="glimt" && value>=4 ? 2**29+(value%4)*2**24 : value*2**SHIFT[k]!);
  }, 0);
}
/** Alt som ikke er et gyldig tall, blir «ingenting på». Ukjente valg (en nyere utgave av spillet) hoppes over. */
export function lookFromCode(n: unknown): Look {
  const out: Look = {};
  if (typeof n !== "number" || !Number.isInteger(n) || n < 0 || n >= LOOK_LIMIT) return out;
  SLOTS.forEach((s, k) => { const value=s.id==="glimt"? Math.floor(n/2**24)%4 + Math.floor(n/2**29)*4 : Math.floor(n/2**SHIFT[k]!)%2**s.bits; const it = itemsIn(s.id)[value - 1]; if (it) out[s.id] = it.id; });
  return out;
}

/** Bare fargene i et utseende (de tre første gruppene) – det landsbyens 3D-fil trenger for å farge heltene. */
export const toneOf = (code: number): number => (Number.isInteger(code) && code >= 0 ? code % 2 ** (SLOTS[0]!.bits + SLOTS[1]!.bits + SLOTS[2]!.bits) : 0);

// ─── Omfarging ───────────────────────────────────────────────────────────────
/** Delene heltene består av, i samme rekkefølge som leddene i figurfilene (scripts/heroes.mjs). */
export const HERO_PARTS = {
  mike: ["mike", "eye", "pupil", "blink", "footL", "footR", "boot-1", "boot1", "crownKit", "cape"],
  fluffy: ["fluffyBody", "fluffyHead", "fluffyEyes", "fluffyBlink", "fluffyEar-1", "fluffyEar1", "fluffyArm-1", "fluffyArm1", "fluffyFoot-1", "fluffyFoot1", "fluffyTail", "boot-1", "boot1", "crownKit", "cape"],
} as const;
const light = (r: number, g: number, b: number) => 0.3 * r + 0.59 * g + 0.11 * b;
const toward = (hex: number, k: number): [number, number, number] => [Math.min(255, ((hex >> 16) & 255) * k), Math.min(255, ((hex >> 8) & 255) * k), Math.min(255, (hex & 255) * k)];
const FUR = new Set([0, 1, 4, 5, 6, 7, 8, 9, 10]);
/**
 * Ny farge for ett hjørne (0–255), eller null når det skal være som det er. Skygger og sømmer beholdes:
 * den nye fargen får samme lyshet i forhold til originalen som hjørnet hadde.
 */
export function recolor(hero: "mike" | "fluffy", part: number, r: number, g: number, b: number, look: Look): [number, number, number] | null {
  const body = colorOf(look.body), accent = colorOf(look.accent), eye = colorOf(look.eye), hi = Math.max(r, g, b), lo = Math.min(r, g, b);
  if (hero === "mike") {
    if (part === 0 && body !== null && g > r * 1.25 && g > b * 1.1 && g > 60) return toward(body, Math.min(1.5, light(r, g, b) / 88));
    if (part === 0 && accent !== null && r > 150 && r > g * 1.8 && r > b * 1.8) return toward(accent, Math.min(1.4, light(r, g, b) / 105));
    if (part === 1 && eye !== null && b > r * 1.2 && b > 150 && r < 150) return toward(eye, Math.min(1.3, light(r, g, b) / 157));
    return null;
  }
  if (FUR.has(part) && body !== null && hi < 0x70 && hi - lo < 24) return toward(body, 0.62 + (hi / 255) * 1.5);
  if (FUR.has(part) && accent !== null && r > 200 && g > 100 && g < 175 && b > 85 && b < 165 && r > g * 1.45) return toward(accent, Math.min(1.3, light(r, g, b) / 169));
  if (part === 2 && eye !== null && r > 180 && g > 100 && g < 200 && b < 115) return toward(eye, Math.min(1.3, light(r, g, b) / 169));
  return null;
}
