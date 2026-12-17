// The live inputs for the world model, read from the player's stores. Kept
// apart from world-game.ts so the rules there stay pure and testable.
import { openChestToday } from "./world-chest";
import { today, getProgress } from "./progress";
import { readPrep } from "./prep-store";
import { getRivals } from "./rivals-store";
import { getTour } from "./tour-store";
import { getTournaments } from "./tournament-store";
import { actionOf, snapshot, type Action, type GameInput, type WorldSnapshot } from "./world-game";
import { palIds } from "./world-pals-store";

export function gameInput(day: string = today()): GameInput {
  const t = getTournaments();
  const current = t.list.find((x) => x.id === t.current && !x.archived) ?? null;
  return { day, p: getProgress(), rivals: getRivals(), tour: getTour(), tournamentDate: current?.setup.date ?? null, repertoire: readPrep().plan?.openings ?? [], pals: palIds() };
}

export const liveSnapshot = (): WorldSnapshot => snapshot(gameInput());
export const liveAction = (id: string): Action => actionOf(id, gameInput());
export { openChestToday };
