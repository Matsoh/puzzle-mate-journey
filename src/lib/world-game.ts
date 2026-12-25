// Verden er spillet: alt Goblin Chess kan, sett fra 3D-verdenen. Denne modulen
// er kontrakten mellom spillogikken og 3D-fila (bondelandsbyen.html):
// `snapshot` sier hva verden skal vise (HUD, dagens gjøremål, kortene i hvert
// hus, utfordrerne på torget, de sju nivåene), og `actionOf` sier hva et trykk
// betyr. 3D-fila tegner og kaller `act(id)` – den regner aldri ut regler selv.
// Ren logikk; testet i world-game.test.ts.
import { liberated } from "./river-quests";
import { houseSigns } from "./village-rooms";
import { ADV_PREFIX, adventureView, eloOf, stationOf, stationState, adventureOf, type AdventureView } from "./adventure";
import { avatarName } from "./avatar";
import { chestOpened } from "./chest";
import { dailyClip, seenOf } from "./cinema";
import { CLASSES, daysUntil, examOpen, periodsDone, timetable } from "./curriculum";
import { OPPONENTS, isUnlocked } from "./opponents";
import type { Progress } from "./progress";
import { dailyQuests, levelTitle, questDone } from "./quests";
import { PERSONAS, gamesOf, h2h, pendingRequests, rivalDef, unread, type RivalState } from "./rivals";
import { figureFor, type MonsterName } from "./monsters";
import { levelFromXp, liveStreak } from "./rules";
import { schoolDone } from "./school";
import { ROUNDS, podiums, tierFor, tierInfo, tierOpen, type TourState } from "./tour";
import { REGIONS, regionOf, worldView, type RegionState, type WorldCtx } from "./world";

export const GOAL = 2000;
/**
 * The village is a calm hub: nobody stands on the square waiting for a game, and the mysterious players
 * (the rivals) and Skyggen are switched off – the creatures of the adventure are the opponents now.
 * The gym leaders are still in Spillhuset (the ladder), the exam is still in the school.
 * Set to true to bring the challengers, Rivalboken and the rivals' post back.
 */
export const VILLAGE_CHALLENGERS = false;

/** Everything the world reads, gathered once so the rules stay pure. */
export type GameInput = {
  day: string;
  p: Progress;
  rivals: RivalState;
  tour: TourState;
  /** Date of the next real club tournament, if one is planned. */
  tournamentDate: string | null;
  /** Openings chosen in «Repertoaret mitt». */
  repertoire: string[];
  /** Friends (user ids) who are in the world right now. */
  pals: string[];
};

export type Tone = "gold" | "alert" | "done" | "locked";
/** One thing to tap in a house or on the board of today's tasks. */
export type Card = { id: string; icon: string; title: string; sub: string; tone?: Tone; badge?: string };
export type PlaceKey = "school" | "gamehouse" | "hall" | "cinema" | "home" | "mike" | "post";
/** Someone in the level who wants a game. `secret` hides who they are until met. */
/** `figure` is the creature that stands on the square for this challenger (see monsters.ts). */
export type Challenger = { id: string; kind: "gym" | "rival" | "shadow" | "gate"; name: string; sub: string; line: string; img: string | null; secret: boolean; figure: MonsterName };
export type LevelView = { n: number; name: string; motto: string; from: number; to: number; state: RegionState; gyms: number; gymsBeaten: number; shadowBeaten: boolean };
export type Hud = {
  name: string;
  /** The adventure's Elo number (coins and bosses) – not the hidden playing strength. */
  rating: number;
  goal: number;
  /** The level (region) he stands in, 1–7. */
  level: number;
  levelName: string;
  motto: string;
  xpLevel: number;
  title: string;
  streak: number;
  coins: number;
  questsDone: number;
  questsTotal: number;
  chestReady: boolean;
  /** Unread news from the world (requests, challenges). */
  mail: number;
  challengers: number;
  /** Friends in the world right now. */
  friends: number;
};
/** `adventure` is the road to 2000: the Elo number, the six worlds and the creatures to draw in each 3D scene (adventure.ts). */
export type WorldSnapshot = ReturnType<typeof houseSigns> & { v: 2; day: string; hud: Hud; today: Card[]; places: Record<PlaceKey, Card[]>; challengers: Challenger[]; levels: LevelView[]; adventure: AdventureView };

/** Where a card can lead inside the app. Every route of the game is reachable from the world. */
export const ROUTES = {
  school: "/trener", puzzles: "/pusler", ladder: "/stigen", free: "/fritt", friends: "/venner",
  rivals: "/rivaler", tour: "/turnering", kino: "/kino", avatar: "/avatar", stats: "/fremgang",
  collection: "/samling", games: "/partier", mike: "/mike",
} as const;
export type RouteKey = keyof typeof ROUTES;
export type GamePath = (typeof ROUTES)[RouteKey];
export type SheetKind = "encounter" | "shadow" | "inbox" | "settings" | "chest" | "friend" | "adventure";
export type Action =
  | { type: "go"; to: GamePath; boss?: string }
  | { type: "sheet"; sheet: SheetKind; arg?: string }
  /** Through the gate: the adventure forest, or back to the village. */
  | { type: "place"; place: "forest" | "village"; open?: "wardrobe"; river?: number }
  | { type: "none" };

const todayPeriods = (i: GameInput) => timetable(i.p, i.day, daysUntil(i.day, i.tournamentDate), i.repertoire);

/** The same facts the school, the cinema and the ladder use, for the level model. */
export function worldCtx(i: GameInput, periods = todayPeriods(i)): WorldCtx {
  const { p, day } = i;
  const clip = dailyClip(p, day, periods);
  const pod = podiums(i.tour.history);
  return {
    cls: p.schoolClass ?? 1,
    rating: p.rating,
    beaten: p.beaten,
    periods: periodsDone(p, day),
    schoolDone: schoolDone(p, day),
    examOpen: examOpen(p, day),
    puzzlesDone: p.daily && p.daily.day === day ? Math.min(5, Object.keys(p.daily.results).length) : 0,
    puzzlesTotal: 5,
    kinoTitle: clip.title,
    kinoSeen: !!seenOf(p, clip.id)?.done,
    shadow: i.rivals.shadow,
    tourOpen: { begynner: true, amator: tierOpen("amator", p.rating, pod), proff: tierOpen("proff", p.rating, pod) },
  };
}

const go = (key: RouteKey, icon: string, title: string, sub: string, extra: Partial<Card> = {}): Card => ({ id: `go:${key}`, icon, title, sub, ...extra });

/** Those who want a game in the level he stands in: the next gym leader, the faces that spotted him, Skyggen and the gate. */
export function challengers(i: GameInput, c: WorldCtx = worldCtx(i)): Challenger[] {
  const out: Omit<Challenger, "figure">[] = [];
  const cur = worldView(c).find((v) => v.state === "current");
  // Mysterious players and rematches come first: they are the ones who came looking for him.
  for (const e of i.rivals.encounters) {
    if (e.day !== i.day) continue;
    const def = rivalDef(e.rival);
    if (!def) continue;
    const rec = i.rivals.recs[e.rival];
    const known = gamesOf(rec) > 0;
    out.push({
      id: `enc:${e.id}`, kind: "rival",
      name: known ? def.alias : "En mystisk spiller",
      sub: known ? `${e.kind === "rematch" ? "Omkamp" : "Dere møtes igjen"} · dere står ${h2h(rec)} · ${PERSONAS[def.persona].style}` : "Har fått øye på deg · ukjent styrke",
      line: e.text, img: `/figures/${def.figure}.png`, secret: !known,
    });
  }
  const gym = cur?.nodes.find((n) => n.kind === "gym" && n.state === "open");
  if (gym) {
    const o = OPPONENTS.find((x) => x.id === gym.ref);
    out.push({ id: `gym:${gym.ref ?? ""}`, kind: "gym", name: gym.title, sub: gym.sub, line: o?.line ?? "", img: gym.img ?? null, secret: false });
  }
  const gate = cur?.nodes.find((n) => n.kind === "gate" && n.state === "open");
  if (gate) out.push({ id: "gate", kind: "gate", name: gate.title, sub: gate.sub, line: "Bestå eksamen, så åpner porten seg.", img: null, secret: false });
  const shadow = cur?.nodes.find((n) => n.kind === "shadow" && n.state === "open");
  if (shadow) out.push({ id: `shadow:${shadow.region}`, kind: "shadow", name: "Skyggen", sub: "Ingen vet hvor sterk den er", line: "…", img: shadow.img ?? null, secret: true });
  return out.map((x) => ({ ...x, figure: figureFor(x.kind) }));
}

export function levels(c: WorldCtx): LevelView[] {
  return worldView(c).map(({ region, state, nodes }) => {
    const gyms = nodes.filter((n) => n.kind === "gym");
    return { n: region.n, name: region.name, motto: region.motto, from: region.from, to: region.to, state, gyms: gyms.length, gymsBeaten: gyms.filter((g) => g.state === "done").length, shadowBeaten: c.shadow.includes(region.n) };
  });
}

/** Today's board on the square: the three quests, the chest, the school day and the exam when it is open. */
export function todayCards(i: GameInput, c: WorldCtx = worldCtx(i)): Card[] {
  const { p, day } = i;
  const quests = dailyQuests(p, day);
  const out: Card[] = quests.map((q) => ({
    id: `quest:${q.id}`, icon: questDone(q) ? "✓" : q.id === "puzzles" ? "♞" : q.id === "win" ? "♛" : "♟",
    title: q.title, sub: questDone(q) ? "Fullført" : `${q.done}/${q.goal} · ${q.hint} · +${q.xp} XP`, ...(questDone(q) ? { tone: "done" as const } : {}),
  }));
  // The adventure first: the next creature on the road to 2000 (also how the adventure is reached when 3D cannot start).
  const adv = adventureView(p, p.rating);
  const here = Object.values(adv.scenes).flat().filter(s=>s.id.startsWith(ADV_PREFIX+"w"+adv.world+":"));
  const nextUp = here.find((s) => s.boss && s.state === "open") ?? here.find((s) => s.state === "open");
  if (nextUp) out.unshift({ id: nextUp.id, icon: nextUp.boss ? "♚" : nextUp.kind === "puzzle" ? "✦" : "⚔", title: `Eventyret · ${nextUp.name}`, sub: `${adv.name} · ${nextUp.sub}`, tone: nextUp.boss ? "alert" : "gold" });
  const opened = chestOpened(p, day);
  out.push({ id: "chest", icon: "◈", title: opened ? "Dagens kiste er åpnet" : "Åpne dagens kiste", sub: opened ? `Du fikk ${p.chests?.[day] ?? 0} mynter. Ny kiste i morgen.` : "Én kiste hver dag – større sjanse med lang rekke", tone: opened ? "done" : "gold" });
  if (c.examOpen) out.push({ id: "gate", icon: "⛩", title: "Eksamen er åpen i dag", sub: `Bestå, så åpner veien til ${regionOf(Math.min(REGIONS.length, c.cls + 1)).name}`, tone: "alert" });
  out.push(go("school", "✎", "Dagens skoledag", c.schoolDone ? "Fullført" : `${c.periods}/4 timer hos Mike`, c.schoolDone ? { tone: "done" } : {}));
  return out;
}

function placeCards(i: GameInput, c: WorldCtx): Record<PlaceKey, Card[]> {
  const { p, day } = i;
  const cls = CLASSES[Math.min(CLASSES.length, Math.max(1, c.cls)) - 1]!;
  const next = OPPONENTS.find((o, idx) => isUnlocked(idx, p.beaten) && !p.beaten.includes(o.id));
  const left = Math.max(0, c.puzzlesTotal - c.puzzlesDone);
  const t = i.tour.current;
  const tier = tierInfo(tierFor(p.rating));
  const requests = VILLAGE_CHALLENGERS ? pendingRequests(i.rivals).length : 0;
  const news = VILLAGE_CHALLENGERS ? unread(i.rivals) : 0;
  const met = Object.values(i.rivals.recs).filter((r) => gamesOf(r) > 0).length;
  const elo = eloOf(adventureOf(p));
  return {
    school: [
      go("school", "✎", "Min skoledag", c.schoolDone ? "Skoledagen er fullført" : `${cls.name} · ${c.periods}/4 timer i dag`, c.schoolDone ? { tone: "done" } : { tone: "gold" }),
      ...(c.examOpen ? [{ id: "gate", icon: "⛩", title: "Ta eksamen", sub: `Bestå for å komme til ${regionOf(Math.min(REGIONS.length, c.cls + 1)).name}`, tone: "alert" as const }] : []),
      go("puzzles", "♞", "Dagens oppgaver", left ? `${c.puzzlesDone}/${c.puzzlesTotal} løst · 3 mynter per riktig` : "Alle dagens oppgaver er gjort", left ? {} : { tone: "done" }),
      go("mike", "✧", "Snakk med Mike", "Skriv til ham, eller ring"),
    ],
    gamehouse: [
      go("ladder", "♛", "Stigen · gymlederne", next ? `Neste: ${next.name}` : "Alle gymledere er slått", { tone: "gold" }),
      ...(VILLAGE_CHALLENGERS ? [go("rivals", "⚔", "Rivalboken", met ? `${met} du har møtt · utfordre til omkamp` : "Spillerne du møter på veien", requests ? { badge: String(requests) } : {})] : []),
      go("free", "♟", "Fritt parti", "Velg styrke, farge og tid"),
      go("friends", "☺", "Venner", "Spill mot ekte venner med vennekode"),
    ],
    hall: [
      go("tour", "♜", t ? "Fortsett turneringen" : `Turnering · ${tier.name}`, t ? `Runde ${Math.min(ROUNDS, t.rounds.length)} av ${ROUNDS} · ${tierInfo(t.tier).name}` : `10 spillere · ${ROUNDS} runder · premie til pallen`, t ? { tone: "alert" } : { tone: "gold" }),
    ],
    cinema: [
      go("kino", "▶", "Kinosalen", c.kinoSeen ? "Dagens video er sett" : `I dag: ${c.kinoTitle}`, c.kinoSeen ? { tone: "done" } : { tone: "gold" }),
    ],
    home: [
      { id: "place:wardrobe", icon: "🎩", title: "Garderoben", sub: "Prøv klær, hatter og utstyr på Mike og Fluffy" },
      go("avatar", "☻", "Avatarverkstedet", `${p.coins ?? 0} mynter å handle for`),
      go("stats", "↗", "Fremgang", `${elo} Elo · ${Math.max(0, GOAL - elo)} igjen til ${GOAL}`),
      go("collection", "❖", "Monsterboken", "Motivene du har funnet og dem du har slått"),
      go("games", "♟", "Mine partier", p.importedGames?.length === 1 ? "1 parti · Mike ser på det" : `${p.importedGames?.length ?? 0} partier · Mike ser på dem`),
      { id: "settings", icon: "⚙", title: "Innstillinger", sub: "Lyd, tema, lagring og logg ut" },
    ],
    mike: [
      go("mike", "✧", "Snakk med Mike", "Skriv til ham, eller ring"),
      go("school", "✎", "Mike Skolen", c.schoolDone ? "Skoledagen er fullført" : `${c.periods}/4 timer i dag`),
      go("games", "♟", "Vis Mike et parti", "Han ser gjennom partiene dine"),
    ],
    post: [
      { id: "inbox", icon: "✉", title: "Posten din", sub: news ? `${news} nye beskjeder fra Goblin-verdenen` : "Ingen nye beskjeder", ...(news ? { tone: "alert" as const, badge: String(news) } : {}) },
      ...(VILLAGE_CHALLENGERS ? [go("rivals", "⚔", "Rivalboken", requests ? `${requests} vil bli lagt til` : "Stillingen mot hver du har møtt", requests ? { badge: String(requests) } : {})] : []),
      go("friends", "☺", "Venner", "Ekte venner – med vennekode"),
    ],
  };
}

export function snapshot(i: GameInput): WorldSnapshot {
  const { p, day } = i;
  const periods = todayPeriods(i);
  const c = worldCtx(i, periods);
  const ch = VILLAGE_CHALLENGERS ? challengers(i, c) : [];
  const quests = dailyQuests(p, day);
  const level = Math.min(REGIONS.length, Math.max(1, c.cls));
  const xp = levelFromXp(p.xp);
  const adv = adventureView(p, p.rating);
  return {
    v: 2,
    ...houseSigns(p, periods, day, i.tour),
    day,
    hud: {
      name: avatarName(p), rating: adv.elo, goal: GOAL, level, levelName: regionOf(level).name, motto: regionOf(level).motto,
      xpLevel: xp.level, title: levelTitle(xp.level), streak: liveStreak(p.lastDay, day, p.streak), coins: p.coins ?? 0,
      questsDone: quests.filter(questDone).length, questsTotal: quests.length, chestReady: !chestOpened(p, day),
      mail: VILLAGE_CHALLENGERS ? unread(i.rivals) : 0, challengers: ch.length, friends: i.pals.length,
    },
    today: todayCards(i, c),
    places: placeCards(i, c),
    challengers: ch,
    levels: levels(c),
    adventure: adv,
  };
}

const isRoute = (k: string): k is RouteKey => Object.hasOwn(ROUTES, k);

/** What a tap means. Unknown ids do nothing – the 3D file can never invent a destination. */
export function actionOf(id: string, i: GameInput): Action {
  const [kind, ...rest] = id.split(":");
  const arg = rest.join(":");
  if (kind === "go") return isRoute(arg) ? { type: "go", to: ROUTES[arg] } : { type: "none" };
  if (kind === "gym") return OPPONENTS.some((o) => o.id === arg) ? { type: "go", to: ROUTES.ladder, boss: arg } : { type: "go", to: ROUTES.ladder };
  if (kind === "enc") return i.rivals.encounters.some((e) => e.id === arg) ? { type: "sheet", sheet: "encounter", arg } : { type: "none" };
  if (kind === "shadow") { const n = Number(arg); return Number.isInteger(n) && n >= 1 && n <= Math.min(REGIONS.length, i.p.schoolClass ?? 1) ? { type: "sheet", sheet: "shadow", arg: String(n) } : { type: "none" }; }
  // A friend can be tapped only while they are actually standing in the world.
  if (kind === "friend") return i.pals.includes(arg) ? { type: "sheet", sheet: "friend", arg } : { type: "none" };
  if (kind === "quest") { const q = dailyQuests(i.p, i.day).find((x) => x.id === arg); return q ? { type: "go", to: q.to } : { type: "none" }; }
  if (id === "gate") return { type: "go", to: ROUTES.school };
  if(id==="place:river" || id==="place:crown"){
    const a=adventureOf(i.p);
    if(!a.riverDock || id==="place:crown"&&!liberated(a))return {type:"none"};
    return {type:"place",place:"forest",river:id==="place:crown"?6:0};
  }
  if (id === "place:wardrobe") return { type: "place", place: "forest", open: "wardrobe" };
  if (id === "place:forest" || id === "place:village") return { type: "place", place: id === "place:forest" ? "forest" : "village" };
  // A creature or a puzzle keeper in the adventure: only the ones that are open or already beaten.
  if (id.startsWith(ADV_PREFIX)) { const sid = id.slice(ADV_PREFIX.length); return stationOf(sid) && stationState(adventureOf(i.p), sid) !== "locked" ? { type: "sheet", sheet: "adventure", arg: sid } : { type: "none" }; }
  if (id === "chest") return chestOpened(i.p, i.day) ? { type: "none" } : { type: "sheet", sheet: "chest" };
  if (id === "inbox" || id === "settings") return { type: "sheet", sheet: id };
  return { type: "none" };
}

/** Every card the world can show right now – used to prove nothing is unreachable or dangling. */
export function allCards(s: WorldSnapshot): Card[] {
  return [...s.today, ...Object.values(s.places).flat()];
}
