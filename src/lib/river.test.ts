import { describe, expect, it } from "vitest";
import { adventureOf, adventureView, emptyAdventure, gameResult, stationState } from "./adventure";
import { kingVictory, KING, savePhase } from "./king";
import { DEFAULT_PROGRESS } from "./progress";
import { DURATION, PIER, RiverJourney, discoverDock, nearGate, riverOpen } from "./river";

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
});
