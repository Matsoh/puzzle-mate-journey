import { describe, expect, it } from "vitest";
import { Chess } from "chess.js";
import {
  KING,
  KING_PUZZLES,
  KingFight,
  kingVictory,
  paths,
  projectile,
  puzzleLine,
  savePhase,
  width,
  type Controls,
  type Phase,
} from "./king";
import {
  adventureOf,
  adventureView,
  emptyAdventure,
  gameResult,
  playElo,
  WORLDS,
} from "./adventure";
import { DEFAULT_PROGRESS } from "./progress";
import { has } from "./wardrobe";
import { houseSigns } from "./village-rooms";
import { emptyTourState } from "./tour";

const idle: Controls = { right: 0, up: 0, glim: false, jump: false };
const tick = (b: KingFight, input: Partial<Controls> = {}) =>
  b.step(1 / 30, { ...idle, ...input }, 1000);
function advance(b: KingFight, stop: KingFight["mode"]) {
  for (let i = 0; i < 900 && b.mode !== stop && !b.frozen; i++) tick(b);
  expect(b.mode).toBe(stop);
}
function solve(b: KingFight, ms = 12000) {
  b.ready(1000);
  while (b.mode === "duel") {
    const move = b.puzzle!.line[b.cursor + 1]!;
    expect(b.move(move.from, move.to, 1000 + ms)).toBe(true);
  }
  expect(b.mode).toBe("answer");
}
function start(phase: Phase = 1) {
  const b = new KingFight(phase);
  b.begin();
  return b;
}

describe("Soppkongens angrep", () => {
  it("låser varselet og lar spilleren løpe unna, uten å slippe gjennom tidlig Glimt", () => {
    const b = start(),
      before = JSON.stringify(b.attacks);
    for (let i = 0; i < 10; i++) tick(b, { right: 1, glim: true });
    expect(JSON.stringify(b.attacks)).toBe(before);
    advance(b, "open");
    expect(b.hp).toBe(9);
    advance(b, "warning");
    expect(b.hp).toBe(9);
  });
  it("lar helten hoppe over en bonde eller bli truffet selv på rutekanten", () => {
    const b = start();
    advance(b, "attack");
    for (let i = 0; i < 25; i++) tick(b);
    tick(b, { jump: true });
    advance(b, "open");
    const still = start();
    still.hero.x = 0;
    advance(still, "duel");
    expect(still.piece).toBe("pawn");
  });
  it("springeren hopper i L, damen kombinerer tre baner og arenaen krymper", () => {
    const h = { x: -0.9, z: 2.7 },
      n = paths(2, 1, h)[0]!;
    expect(n.kind).toBe("knight");
    expect(Math.abs(n.start.x - n.end.x)).toBeCloseTo(1.8);
    expect(n.end.z - n.start.z).toBeCloseTo(3.6);
    expect(projectile(n, 0.4).y).toBeGreaterThan(3);
    expect(projectile(n, 1).y).toBeCloseTo(0);
    expect(paths(3, 4, h).map((a) => a.kind)).toEqual(["queen", "queen", "queen"]);
    expect(width(3)).toBeLessThan(width(1));
  });
  it("treffer to ganger med Superglimt og lar skjoldet vare til neste angrep", () => {
    const b = start();
    advance(b, "duel");
    solve(b, 9900);
    b.resume();
    tick(b, { glim: true });
    advance(b, "warning");
    expect(b.hp).toBe(7);
    expect(b.shield).toBe(5.5);
    advance(b, "open");
    expect(b.shield).toBeGreaterThan(0);
  });
  it("gjennomfører ni vanlige treff, alle tre faser og en obligatorisk siste gaffel", () => {
    const b = start();
    for (let i = 0; i < 9; i++) {
      expect(b.phase).toBe(1 + Math.floor(i / 3));
      for (let j = 0; j < 1000 && !b.frozen && b.mode !== "open"; j++) tick(b);
      if (b.mode === "duel") {
        solve(b);
        b.resume();
      }
      expect(b.mode).toBe("open");
      tick(b, { glim: true });
      advance(b, "hit");
      expect(b.hp).toBe(8 - i);
      expect(b.conquered).toBe(false);
      advance(b, i === 8 ? "duel" : "warning");
    }
    expect(b.piece).toBe("final");
    expect(b.puzzle!.rating).toBe(1539);
    expect(b.puzzle!.line.slice(1).map((m) => m.san)).toEqual([
      "Qxf6+",
      "Kxf6",
      "Nd5+",
      "Kg7",
      "Nxc7",
    ]);
    b.ready(1000);
    b.clock(31000);
    expect(b.conquered).toBe(false);
    b.resume();
    expect(b.mode).toBe("duel");
    expect(b.hearts).toBe(2);
    solve(b);
    expect(b.conquered).toBe(true);
    b.resume();
    advance(b, "won");
  });
});

describe("Tidsduell", () => {
  it("kan spille alle stillingene fra motstanderens trekk til spillerens siste", () => {
    for (const id of KING_PUZZLES) {
      const { rating, line, lesson } = puzzleLine(id);
      expect(lesson).toBeTruthy();
      expect(rating).toBeGreaterThanOrEqual(1450);
      expect(rating).toBeLessThanOrEqual(1590);
      expect(line.length % 2).toBe(0);
      const b = start();
      advance(b, "duel");
      b.puzzle = puzzleLine(id);
      solve(b);
      expect(b.outcome).toBe("correct");
    }
  });
  it("gir nøyaktig 30 sekunder fra brettet er klart, også om fanen sover", () => {
    const b = start();
    advance(b, "duel");
    b.clock(200000);
    expect(b.seconds).toBe(30);
    b.ready(1000);
    b.ready(30000);
    b.clock(30999);
    expect(b.seconds).toBe(1);
    const m = b.puzzle!.line[1]!;
    expect(b.move(m.from, m.to, 31000)).toBe(false);
    b.clock(41000);
    expect(b.hearts).toBe(2);
    expect(b.outcome).toBe("timeout");
  });
  it("ignorerer ulovlig trekk, tar ett hjerte per feil og starter på samme fase etter tap", () => {
    const b = start(3);
    for (let i = 2; i >= 0; i--) {
      advance(b, "duel");
      b.ready(1000);
      expect(b.move("a1", "a1", 1200)).toBe(false);
      expect(b.mode).toBe("duel");
      const [initial, next] = b.puzzle!.line;
      const wrong = new Chess(initial!.fen)
        .moves({ verbose: true })
        .find((m) => m.san !== next!.san && !m.san.endsWith("#"))!;
      b.move(wrong.from, wrong.to, 3000);
      expect(b.outcome).toBe("wrong");
      expect(b.hearts).toBe(i);
      b.resume();
    }
    expect(b.mode).toBe("lost");
    b.retry();
    expect(b.hearts).toBe(3);
    expect(b.hp).toBe(3);
    expect(b.phase).toBe(3);
  });
});

describe("Felles seier i Gaffelskogen", () => {
  const p = { ...DEFAULT_PROGRESS, adventure: { ...emptyAdventure(), coins: 1600 } };
  const day = "2026-12-24";
  it("tar vare på 1540-partiet og gir ingen snarvei forbi en låst konge", () => {
    const king = WORLDS[0]!.boss;
    expect(playElo(king, 800)).toBe(1540);
    expect(king.tc).toBe("15+10");
    expect(kingVictory(DEFAULT_PROGRESS, day)).toBe(DEFAULT_PROGRESS);
    expect(savePhase(DEFAULT_PROGRESS, 3)).toBe(DEFAULT_PROGRESS);
    expect(
      adventureOf({ adventure: { ...emptyAdventure(), kingPhase: 3 } }).kingPhase,
    ).toBeUndefined();
  });
  it("beholder alle skogstjernene og gir pokalen en egen plass hjemme", () => {
    const cleared = Object.fromEntries(WORLDS[0]!.stations.map((station) => [station.id, 1]));
    const before = { ...p, adventure: { ...emptyAdventure(), cleared } };
    const won = kingVictory(before, day);
    expect(houseSigns(before, [], day, emptyTourState()).kingTrophy).toBe(false);
    const signs = houseSigns(won, [], day, emptyTourState());
    expect(signs.kingTrophy).toBe(true);
    expect(signs.podiumCount).toBe(0);
    expect(adventureView(won, won.rating).worlds[0]).toMatchObject({
      stars: 13,
      starsTotal: 13,
      state: "done",
    });
  });
  it("husker beste fase, deler ut belønningen én gang og åpner begge plaggene", () => {
    const saved = savePhase(savePhase(p, 2), 3);
    expect(savePhase(saved, 2)).toBe(saved);
    expect(adventureOf(saved).kingPhase).toBe(3);
    const won = kingVictory(saved, day);
    expect(won.coins - p.coins).toBe(300);
    expect(won.xp - p.xp).toBe(100);
    expect(won.rating).toBe(p.rating);
    expect(adventureOf(won).world).toBe(2);
    expect(adventureOf(won).kingPhase).toBeUndefined();
    for (const id of ["soppkrone", "soppkappe"]) {
      expect(has(p, id)).toBe(false);
      expect(has(won, id)).toBe(true);
    }
    expect(kingVictory(won, day)).toBe(won);
    const classic = gameResult(saved, KING, "win", day).p;
    expect(kingVictory(classic, day)).toBe(classic);
    expect(adventureOf(classic).kingPhase).toBeUndefined();
  });
});
