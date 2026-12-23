import { describe, expect, it } from "vitest";
import { timetable, withPeriod } from "./curriculum";
import { DEFAULT_PROGRESS } from "./progress";
import { emptyTourState, myBoard, newTour, standings, withMyResult } from "./tour";
import { houseSigns, roundCard } from "./village-rooms";

const day = "2026-12-23";
const start = newTour("begynner", "10+0", { name: "Elev", elo: 1510 }, 54, 1000);
const p = DEFAULT_PROGRESS;
const periods = timetable(p, day);

describe("Skolen, huset og turneringen", () => {
  it("følger timeplanen uten å gi en time på forskudd", () => {
    expect(houseSigns(p, periods, day, emptyTourState()).schoolBell).toContain(periods[0]!.title);
    expect(houseSigns(withPeriod(p, day, 0), periods, day, emptyTourState()).schoolBell).toContain(periods[1]!.title);
  });
  it("viser bare fullførte pallplasser i pokalskapet", () => {
    const t = emptyTourState();
    t.history = [1, 4, 3].map((place) => ({ id: String(place), tier: "amator", place, score: 3.5, tc: "10+0", finishedAt: 1000 }));
    const signs = houseSigns({ ...p, tourPodiums: 2 }, periods, day, t);
    expect(signs.honours).toEqual(["3. plass · Amatør · 3½ av 5 poeng", "1. plass · Amatør · 3½ av 5 poeng"]);
    expect(signs.podiumCount).toBe(2);
  });
  it("bruker den ekte trekningen og røper ingen utfall før tabellen gjør det", () => {
    const seat = myBoard(start)!;
    const signs = houseSigns(p, periods, day, { ...emptyTourState(), current: start });
    expect(signs.draw).toContain(seat.opp.name);
    expect(signs).toMatchObject({ round: 1, rounds: 5, clock: "10+0" });
    const t = withMyResult(start, 0, "draw", 1000, 3000);
    const now = roundCard(t, standings(t, 3000), 0);
    expect(now).toHaveLength(5);
    expect(now.find((b) => b.mine)?.score).toBe("½–½");
    expect(now.some((b) => !b.mine && !b.score)).toBe(true);
    expect(roundCard(t, standings(t), 0).every((b) => b.score)).toBe(true);
    expect(roundCard(t, standings(t), 1)).toEqual([]);
  });
});
