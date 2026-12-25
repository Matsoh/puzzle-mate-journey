import { describe, expect, it } from "vitest";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { CLASSES } from "./curriculum";
import { MONSTER_NAMES, isMonster } from "./monsters";
import { OPPONENTS } from "./opponents";
import { DEFAULT_PROGRESS, type Progress } from "./progress";
import { emptyRivals, spawnWild } from "./rivals";
import { emptyTourState } from "./tour";
import { destinations } from "./village";
import { GOAL, ROUTES, VILLAGE_CHALLENGERS, actionOf, allCards, challengers, levels, snapshot, todayCards, worldCtx, type GameInput } from "./world-game";

const DAY = "2026-12-15"; // a Tuesday
const T = 1_800_000_000_000;
const input = (over: Partial<GameInput> = {}, p: Partial<Progress> = {}): GameInput => ({
  day: DAY, p: { ...DEFAULT_PROGRESS, rating: 1520, ...p }, rivals: emptyRivals(), tour: emptyTourState(), tournamentDate: null, repertoire: [], pals: [], ...over,
});

describe("everything is reachable from the world", () => {
  it("has a route file for every destination", () => {
    for (const path of Object.values(ROUTES)) expect(existsSync(`src/routes${path}.tsx`), path).toBe(true);
  });

  it("leads to every page of the game that a player opens from a menu", () => {
    // Pages reached from inside another page (a game, a training game, a live game, a friend's profile) and the sign-in pages are not places.
    const inner = new Set(["__root", "index", "parti", "eventyr", "treningsparti", "live.$gameId", "spiller.$id", "innlogging", "tilbakestill-passord"]);
    const pages = readdirSync("src/routes").filter((f) => f.endsWith(".tsx")).map((f) => f.replace(/\.tsx$/, "")).filter((f) => !inner.has(f));
    const reachable = new Set(Object.values(ROUTES).map((r) => r.slice(1)));
    expect(pages.filter((f) => !reachable.has(f))).toEqual([]);
  });

  it("gives every card an action, and every route a card somewhere", () => {
    const i = input();
    const s = snapshot(i);
    const seen = new Set<string>();
    for (const card of allCards(s)) {
      const a = actionOf(card.id, i);
      expect(a.type, card.id).not.toBe("none");
      if (a.type === "go") seen.add(a.to);
    }
    // Rivalboken is closed while the rivals are switched off in the village (VILLAGE_CHALLENGERS).
    const closed = VILLAGE_CHALLENGERS ? [] : [ROUTES.rivals];
    expect([...new Set(Object.values(ROUTES))].filter((r) => !seen.has(r))).toEqual(closed);
  });

  it("keeps the village portal to Kongeveien shut until the Vargoth victory", () => {
    const adventure = { v: 1 as const, world: 2, coins: 1600, riverDock: true, riverBank: 6, cleared: {} };
    const visiting = input({}, { adventure });
    expect(actionOf("place:river", visiting)).toEqual({ type: "place", place: "forest", river: 0 });
    expect(actionOf("place:crown", visiting)).toEqual({ type: "none" });
    const next = { ...adventure, world: 3 };
    expect(actionOf("place:crown", input({}, { adventure: next }))).toEqual({ type: "none" });
    const won = input({}, { adventure: { ...next, cleared: { "w2:boss": 1 } } });
    expect(actionOf("place:crown", won)).toEqual({ type: "place", place: "forest", river: 6 });
  });

  it("ignores ids the world did not hand out", () => {
    const i = input();
    for (const id of ["go:admin", "go:", "enc:nope", "shadow:9", "shadow:x", "quest:other", "friend:someone", "friend:", "javascript:alert(1)", ""]) {
      expect(actionOf(id, i), id).toEqual({ type: "none" });
    }
  });
});

describe("friends in the world", () => {
  const F = "22222222-2222-2222-2222-222222222222";

  it("counts the friends who are here and lets him tap one of them", () => {
    const i = input({ pals: [F] });
    expect(snapshot(i).hud.friends).toBe(1);
    expect(actionOf(`friend:${F}`, i)).toEqual({ type: "sheet", sheet: "friend", arg: F });
  });

  it("cannot open a sheet for someone who is not standing in the world", () => {
    expect(actionOf(`friend:${F}`, input())).toEqual({ type: "none" });
    expect(snapshot(input()).hud.friends).toBe(0);
  });
});

describe("the HUD", () => {
  it("shows the road to 2000 from the same numbers as the rest of the game", () => {
    const s = snapshot(input({}, { rating: 1612, coins: 42, schoolClass: 2, adventure: { v: 1, world: 1, coins: 730, cleared: {} } }));
    // The number is the adventure's Elo (100 chess coins = +5), not the hidden playing strength.
    expect(s.hud).toMatchObject({ rating: 1535, goal: GOAL, level: 2, levelName: "Gaffelskogen", coins: 42, questsTotal: 3, chestReady: true });
    expect(s.adventure).toMatchObject({ elo: 1535, world: 1, name: "Gaffelskogen", toNext: 70 });
    expect(s.adventure.scenes["forest"]![0]).toMatchObject({ id: "adv:w1:nubb", figure: "mushnub", state: "open" });
    expect(s.hud.motto).toBe(CLASSES[1]!.motto);
  });

  it("keeps a graduate in the last level", () => {
    expect(snapshot(input({}, { schoolClass: 8, rating: 2010 })).hud).toMatchObject({ level: 7, levelName: "Mesterborgen" });
  });
});

describe("today on the square", () => {
  it("lists the three quests, the chest and the school day", () => {
    const cards = todayCards(input());
    expect(cards.map((c) => c.id)).toEqual(["adv:w1:nubb", "quest:puzzles", "quest:game", "quest:win", "chest", "go:school"]);
    expect(cards.find((c) => c.id === "chest")).toMatchObject({ tone: "gold" });
  });

  it("marks the chest as opened and stops offering it", () => {
    const i = input({}, { chests: { [DAY]: 35 } });
    expect(todayCards(i).find((c) => c.id === "chest")).toMatchObject({ tone: "done" });
    expect(actionOf("chest", i)).toEqual({ type: "none" });
    expect(snapshot(i).hud.chestReady).toBe(false);
  });
});

describe("challengers in the level", () => {
  it("always has the next gym leader and Skyggen of the level he stands in", () => {
    const i = input();
    const ch = challengers(i);
    expect(ch.map((c) => c.kind)).toEqual(["gym", "shadow"]);
    expect(ch[0]).toMatchObject({ id: `gym:${OPPONENTS[0]!.id}`, name: OPPONENTS[0]!.name, secret: false });
    expect(actionOf(ch[0]!.id, i)).toEqual({ type: "go", to: "/stigen", boss: OPPONENTS[0]!.id });
    expect(actionOf(ch[1]!.id, i)).toEqual({ type: "sheet", sheet: "shadow", arg: "1" });
  });

  it("puts a mysterious player first, without giving away who it is", () => {
    const rivals = spawnWild(emptyRivals(), 1520, DAY, T);
    expect(rivals.encounters).toHaveLength(1);
    const i = input({ rivals });
    const first = challengers(i)[0]!;
    expect(first).toMatchObject({ kind: "rival", name: "En mystisk spiller", secret: true });
    expect(first.sub).not.toMatch(/\d{4}/);
    expect(actionOf(first.id, i)).toEqual({ type: "sheet", sheet: "encounter", arg: rivals.encounters[0]!.id });
    expect(snapshot(i).hud.challengers).toBe(VILLAGE_CHALLENGERS ? 3 : 0);
  });

  it("sends a creature of the Goblin world for each of them: ninja for the stranger, a giant for the leader, a ghost for Skyggen", () => {
    const rivals = spawnWild(emptyRivals(), 1520, DAY, T);
    const ch = challengers(input({ rivals }));
    expect(ch.map((c) => `${c.kind}:${c.figure}`)).toEqual(["rival:ninja", "gym:yeti", "shadow:ghost"]);
    expect(ch.every((c) => isMonster(c.figure))).toBe(true);
  });

  it("opens a creature of the adventure only when it is open or already beaten", () => {
    const i = input();
    expect(actionOf("adv:w1:nubb", i)).toEqual({ type: "sheet", sheet: "adventure", arg: "w1:nubb" });
    expect(actionOf("adv:w1:gorm", i)).toEqual({ type: "none" });
    expect(actionOf("adv:w1:boss", i)).toEqual({ type: "none" });
    expect(actionOf("adv:w7:nope", i)).toEqual({ type: "none" });
  });

  it("keeps the village calm: nobody waits on the square, no post from rivals, no Rivalboken card", () => {
    const rivals = spawnWild(emptyRivals(), 1520, DAY, T);
    const s = snapshot(input({ rivals }));
    expect(VILLAGE_CHALLENGERS).toBe(false);
    expect(s.challengers).toEqual([]);
    expect(s.hud).toMatchObject({ challengers: 0, mail: 0 });
    expect(allCards(s).some((c) => c.id === "go:rivals")).toBe(false);
    // The ladder with the gym leaders and the tournament are still there, as places in the houses.
    expect(s.places.gamehouse.map((c) => c.id)).toEqual(["go:ladder", "go:free", "go:friends"]);
    expect(s.places.hall.map((c) => c.id)).toEqual(["go:tour"]);
  });

  it("forgets yesterday's challengers", () => {
    const rivals = spawnWild(emptyRivals(), 1520, "2026-12-14", T);
    expect(challengers(input({ rivals })).filter((c) => c.kind === "rival")).toEqual([]);
  });

  it("drops Skyggen from the list once it has fallen in this level", () => {
    const rivals = { ...emptyRivals(), shadow: [1] };
    expect(challengers(input({ rivals })).map((c) => c.kind)).toEqual(["gym"]);
  });
});

describe("the seven levels", () => {
  it("opens one level per school class and keeps the rest in fog", () => {
    const view = levels(worldCtx(input({}, { schoolClass: 3 })));
    expect(view.map((l) => l.state)).toEqual(["past", "past", "current", "next", "fog", "fog", "fog"]);
    expect(view[6]).toMatchObject({ name: "Mesterborgen", to: GOAL });
    expect(view.reduce((n, l) => n + l.gyms, 0)).toBeGreaterThan(0);
  });

  it("counts the gym leaders he has beaten in a level", () => {
    const first = levels(worldCtx(input()))[0]!;
    const beaten = levels(worldCtx(input({}, { beaten: [OPPONENTS[0]!.id] })))[0]!;
    expect(beaten.gymsBeaten).toBe(first.gymsBeaten + 1);
  });
});

describe("the 3D file keeps to the contract", () => {
  const html = readFileSync("src/data/bondelandsbyen.html", "utf8");

  it("draws what the host says and reports taps – it never routes on its own", () => {
    expect(html).toContain("host.world()");
    expect(html).toContain("host?.act?.(id)");
    expect(html).toContain("window.goblinWorld=");
  });

  it("has no way back to the old menu or the old 2D map", () => {
    expect(html).not.toMatch(/['"]classic['"]/);
    expect(html).not.toContain("/kart");
    expect(html).not.toContain("Vanlig meny");
  });

  it("only links to pages that exist", () => {
    const paths = JSON.parse(/appPaths=(\{[^}]*\})/.exec(html)![1]!) as Record<string, string>;
    for (const [key, path] of Object.entries(paths)) {
      expect(existsSync(`src/routes${path}.tsx`), path).toBe(true);
      expect((destinations as Record<string, string>)[key], key).toBe(path);
    }
  });

  it("leaves all networking to the app: friends come through the host, never a connection of its own", () => {
    expect(html).not.toMatch(/\bWebSocket\b|\bfetch\(|XMLHttpRequest|BroadcastChannel|EventSource|sendBeacon|RTCPeerConnection/);
    expect(html).toContain("host.pals()");
    expect(html).toContain("host.me?.(");
  });

  it("draws challengers as creatures the app hands over – it never picks or fetches a figure itself", () => {
    expect(html).toContain("host.mesh(name)");
    expect(html).toContain("c.figure");
    for (const name of MONSTER_NAMES) expect(html, name).not.toMatch(new RegExp(`['"\`]${name}['"\`]`));
    expect(html).not.toMatch(/\.gmon|\/monsters\//);
  });

  it("writes a friend's name as text, never as markup", () => {
    expect(html).toMatch(/el\.textContent=label/);
    expect(html).not.toMatch(/innerHTML[^;]*p\.name/);
  });

  it("never pays more from the square than the save guard accepts", () => {
    const cap = Number(/townKey='goblin\.mike\.town\.v1',cap=(\d+)/.exec(html)![1]);
    expect(cap).toBeGreaterThan(0);
    expect(cap).toBeLessThanOrEqual(80);
  });
});
