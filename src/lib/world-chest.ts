// Opening today's chest from the world: the same roll and the same celebration
// as before, in one place so the square and the fallback list behave alike.
import { celebrate } from "./celebrate";
import { chestOpened, rollChest, withChest } from "./chest";
import { getProgress, today, updateProgress } from "./progress";
import { liveStreak } from "./rules";
import { play } from "./sound";

/** Returns the coins won, or 0 when the chest was already opened today. */
export function openChestToday(day: string = today()): number {
  const p = getProgress();
  if (chestOpened(p, day)) return 0;
  const roll = rollChest(`${day}:${p.games}:${p.puzzlesTried}`, liveStreak(p.lastDay, day, p.streak));
  let paid = 0;
  updateProgress((s) => {
    if (chestOpened(s, day)) return s;
    paid = roll.coins;
    return withChest(s, day, roll);
  });
  if (paid) { play("boss"); celebrate({ kind: "chest", coins: roll.coins, tier: roll.tier }); }
  return paid;
}
