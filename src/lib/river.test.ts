import { describe, expect, it } from "vitest";
import { adventureOf, adventureView, emptyAdventure, gameResult, stationState } from "./adventure";
import { kingVictory, KING, savePhase } from "./king";
import { DEFAULT_PROGRESS } from "./progress";
import {
  DURATION,
  PIER,
  RiverJourney,
  discoverBank,
  discoverDock,
  nearGate,
  riverOpen,
} from "./river";

import { Chess } from "chess.js";
import { BANKS, BINDING, LAST, riverWidth, riverX } from "./river-path";

const idle = {
  right: 0,
  up: 0,
  lookX: 0,
  lookY: 0,
  act: false,
  jump: false,
  recenter: false,
  glim: false,
};
function tick(j: RiverJourney, frames: number, input: Partial<typeof idle> = {}) {
  for (let i = 0; i < frames; i++) j.step(1 / 30, { ...idle, ...input });
}
describe("Reisen til Bindingselva", () => {
  const before = savePhase(
    { ...DEFAULT_PROGRESS, adventure: { ...emptyAdventure(), coins: 1600 } },
    3,
  );
  const day = "2026-12-24";
  it("holder porten stengt under kampen og godtar ikke en lagret snarvei i verden 1", () => {
    expect(riverOpen(adventureOf(before).world)).toBe(false);
    expect(discoverDock(before)).toBe(before);
    expect(
      adventureOf({ adventure: { ...adventureOf(before), riverDock: true } }).riverDock,
    ).toBeUndefined();
    expect(nearGate(0, -66.3)).toBe(true);
    expect(nearGate(-6, -66.3)).toBe(false);
    expect(nearGate(0, -61)).toBe(false);
  });
  it.each(["arena", "parti"])(
    "gir samme reise etter seier i %s uten ekstra betaling eller nye motstandere",
    (mode) => {
      const won =
        mode === "arena" ? kingVictory(before, day) : gameResult(before, KING, "win", day).p;
      const a = adventureOf(won);
      expect(riverOpen(a.world)).toBe(true);
      expect(adventureView(won, won.rating).next).toContain("portalen");
      const landing = discoverDock(won);
      expect(landing).toEqual({ ...won, adventure: { ...a, riverDock: true } });
      expect(discoverDock(landing)).toBe(landing);
      expect(kingVictory(landing, day)).toBe(landing);
      expect(adventureView(landing, landing.rating).next).toContain("Tåkebrygga");
      expect(stationState(adventureOf(landing), "w2:boss")).toBe("locked");
      expect(adventureOf(gameResult(landing, KING, "win", day).p).riverDock).toBe(true);
    },
  );
  it("gir først kontroll når siste kameratur er ferdig", () => {
    const j = new RiverJourney();
    for (const chapter of ["little", "mike", "cross", "flight", "title"] as const) {
      expect(j.chapter).toBe(chapter);
      j.step(DURATION[chapter], { ...idle, up: 1, glim: true });
    }
    expect(j.landed).toBe(true);
    expect(j.hero.z).toEqual(new RiverJourney().hero.z);
    expect(j.glow).toBe(0);
    expect(j.fade).toBe(0);
  });
  it("kan gå videre i dialogen, dempe bevegelsen eller hoppe helt over", () => {
    const j = new RiverJourney(true);
    tick(j, 10, { act: true });
    expect(j.chapter).toBe("mike");
    j.advance();
    expect(j.chapter).toBe("cross");
    j.step(2.56, idle);
    expect(j.fade).toBeGreaterThan(0.95);
    j.step(0.08, idle);
    expect(j.inRuin).toBe(false);
    tick(j, 36);
    expect(j.chapter).toBe("title");
    j.skip();
    expect(j.landed).toBe(true);
    expect(j.fade).toBe(0);
    const fresh = new RiverJourney();
    fresh.skip();
    expect(fresh.chapter).toBe(new RiverJourney(false, true).chapter);
  });
  it("lar helten hoppe og se rundt uten å havne utenfor brygga", () => {
    const j = new RiverJourney(false, true);
    j.step(0.03, { ...idle, jump: true, lookX: 4, lookY: 8 });
    expect(j.hero.y).toBeGreaterThan(0);
    expect(j.yaw).toBeLessThan(Math.PI / 2);
    tick(j, 180, { up: 1, right: 1, recenter: true });
    expect(j.hero.y).toBe(0);
    expect(j.pitch).toBe(0);
    expect(j.atEnd).toBe(true);
    expect(j.hero.z).toBeGreaterThan(PIER.front);
    expect(j.hero.x).toBeLessThan(PIER.half);
    tick(j, 180, { up: -1, right: -1 });
    expect(j.hero.z).toBeLessThan(PIER.rear);
    expect(j.hero.x).toBeGreaterThan(-PIER.half);
  });
  it("sender Glimt én gang per kast og tar imot et nytt når Glimt er tilbake", () => {
    const j = new RiverJourney(false, true);
    tick(j, 1, { glim: true });
    expect(j.glow).toBeGreaterThan(0);
    expect(j.hint).toBeNull();
    tick(j, 15, { act: true });
    expect(j.glow).toBeLessThan(2.3);
    tick(j, 6);
    expect(j.hint).toBe("wake");
    tick(j, 90);
    expect(j.glow).toBe(0);
    tick(j, 1, { act: true });
    expect(j.glow).toBeGreaterThan(0);
  });

  it("hever runesteinene før helten kan gå helt til porten og tilbake", () => {
    const j = new RiverJourney(false, true);
    j.travelPeacefully(true);
    tick(j, 60, { up: 1 });
    expect(j.hero.z).toBeGreaterThan(PIER.front);
    tick(j, 1, { glim: true });
    tick(j, 48, { up: 1 });
    expect(j.opening).toBeGreaterThan(0);
    expect(j.opening).toBeLessThan(1);
    expect(j.hero.z).toBeGreaterThan(PIER.front);
    tick(j, 48);
    expect(j.opening).toBe(1);
    const places = new Set<string>();
    for (let i = 0; i < 1100; i++) {
      tick(j, 1, { up: 1 });
      places.add(j.location);
      expect(Math.abs(j.hero.x - riverX(j.depth))).toBeLessThan(riverWidth(j.depth));
    }
    expect(places).toEqual(new Set([...BANKS.map((b) => b.name), "Månegrotta"]));
    expect(j.depth).toBe(LAST);
    expect(j.hint).toBe("gate");
    expect(j.seen).toBe(BANKS.length);
    tick(j, 1100, { up: -1 });
    expect(j.bank).toBe(0);
    expect(j.hero.z).toBeGreaterThan(4);
    expect(j.seen).toBe(BANKS.length);
  });
  it("stanser ved åpent kart og godtar bare steder som allerede er besøkt", () => {
    const j = new RiverJourney(true, true, 2);
    j.map = true;
    tick(j, 200, { up: 1, glim: true });
    for (const index of [-1, 1.4, 3, 6, NaN]) j.visit(index);
    expect(j.map).toBe(true);
    expect(j.depth).toBe(BANKS[0].land);
    expect(j.time).toBe(0);
    j.visit(2);
    expect(j.map).toBe(false);
    expect(j.depth).toBe(BANKS[2].land);
    expect(j.hero.x).toBeCloseTo(riverX(j.depth));
    expect(j.hint).toBe("place");
    expect(j.opening).toBe(1);
  });
  it("bevarer kun høyeste gyldige stopp etter ankomst, uten å endre belønninger", () => {
    const won = kingVictory(before, day);
    expect(discoverBank(before, 1)).toBe(before);
    expect(discoverBank(won, 1)).toBe(won);
    const dock = discoverDock(won);
    const saved = discoverBank(dock, 4);
    expect(saved).toEqual({ ...dock, adventure: { ...dock.adventure, riverBank: 4 } });
    expect(discoverBank(saved, 3)).toBe(saved);
    expect(adventureOf(gameResult(saved, KING, "win", day).p).riverBank).toBe(4);
    for (const bad of [-1, 1.5, NaN, BANKS.length]) {
      expect(discoverBank(saved, bad)).toBe(saved);
      expect(
        adventureOf({ adventure: { ...adventureOf(saved), riverBank: bad } }).riverBank,
      ).toBeUndefined();
    }
    expect(stationState(adventureOf(saved), "w2:boss")).toBe("locked");
  });
  it("viser en absolutt binding ved ruinene når Glimt kastes", () => {
    const board = new Chess();
    board.clear();
    board.put({ type: "k", color: "w" }, "h8");
    board.put({ type: "k", color: "b" }, BINDING.king);
    board.put({ type: "n", color: "b" }, BINDING.knight);
    board.put({ type: "b", color: "w" }, BINDING.bishop);
    board.setTurn("b");
    expect(board.isCheck()).toBe(false);
    expect(board.moves({ square: BINDING.knight })).toHaveLength(0);
    board.remove(BINDING.knight);
    expect(board.isCheck()).toBe(true);
    const j = new RiverJourney(false, true, 5);
    j.visit(5);
    tick(j, 1, { glim: true });
    expect(j.hint).toBe("pin");
    tick(j, 90);
    expect(j.hint).toBe("pin");
    j.visit(0);
    expect(j.showingPin).toBe(false);
    expect(j.seen).toBe(6);
  });
});
