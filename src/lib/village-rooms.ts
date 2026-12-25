// What can be put on a sign, on a shelf or on the arena screen. These
// projections never start a game or award a credit.
import { liberated } from "./river-quests";
import { adventureOf } from "./adventure";
import { periodDone, type Period } from "./curriculum";
import type { Progress } from "./progress";
import { fmtScore, myBoard, myIndex, ROUNDS, tierInfo, TIERS, type Standing, type Tour, type TourState } from "./tour";

export function houseSigns(p: Progress, periods: Period[], day: string, tour: TourState) {
  const next = periods.find((lesson) => !periodDone(p, day, lesson.idx));
  const t = tour.current;
  const seat = t && myBoard(t);
  const honours = tour.history
    .filter((h) => [1, 2, 3].includes(h.place) && TIERS.some((ti) => ti.id === h.tier))
    .slice(-3).reverse()
    .map((h) => `${h.place}. plass · ${tierInfo(h.tier).name} · ${fmtScore(h.score)} av ${ROUNDS} poeng`);
  return {
    schoolBell: next ? `Neste time · ${next.title}. ${next.hint}` : "Skoledagen er fullført. Velg et rom i akademiet for å øve videre.",
    round: t?.rounds.length ?? 0,
    rounds: ROUNDS,
    clock: t?.tc ?? "",
    draw: !t || !seat ? "" : t.finishedAt ? "Turneringen er ferdig. Pallen venter!" :
      seat.board.result ? "Partiet ditt er ferdig. Se resultatene fra de andre bordene." :
      `Bord ${seat.no} · ${seat.opp.name} venter. Du har ${seat.color === "w" ? "hvit" : "svart"}.`,
    honours,
    dragonTrophy: liberated(adventureOf(p)),
    riverDock: !!adventureOf(p).riverDock,
    kingTrophy: !!adventureOf(p).cleared["w1:boss"],
    podiumCount: p.tourPodiums ?? 0,
  };
}

// Read only the cells already revealed in the official table. Never read a
// simulated future result to show the score of a selected board.
export function roundCard(t: Tour, table: Standing[], round: number) {
  const me = myIndex(t);
  return (t.rounds[round]?.boards ?? []).map(({ w, b }, index) => {
    const result = table.find((row) => row.idx === w)?.cells[round]?.result;
    return { no: index + 1, white: t.players[w]!, black: t.players[b]!, mine: w === me || b === me,
      score: result === "1" ? "1–0" : result === "0" ? "0–1" : result === "½" ? "½–½" : null };
  });
}
