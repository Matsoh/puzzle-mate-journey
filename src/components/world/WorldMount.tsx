import { useEffect, useRef } from "react";
import { useNavigate } from "@tanstack/react-router";
import { getClip } from "@/data/gotham";
import { adventureOf, eloOf, withChessCoins } from "@/lib/adventure";
import { ENGINE_ELO_OFFSET, OPPONENTS, isUnlocked } from "@/lib/opponents";
import { townFigure } from "@/lib/monster-store";
import { getProgress, updateProgress, useProgress } from "@/lib/progress";
import { pendingRequests } from "@/lib/rivals";
import { getRivals, useRivals } from "@/lib/rivals-store";
import { destinations, isVillageHero, trainingElo, villageHeroOf, villagePort, withVillageHero } from "@/lib/village";
import { HERO_PARTS, lookCode, lookFromCode, lookOf, recolor, toneOf, type Look } from "@/lib/wardrobe";
import { VILLAGE_CHALLENGERS } from "@/lib/world-game";
import { liveSnapshot } from "@/lib/world-host";
import { currentPals, reportOwn } from "@/lib/world-pals-store";

/** What the 3D file may call back into: `sync` after the player's numbers changed elsewhere, `pause` while a house is open. */
type WorldWindow = Window & { goblinWorld?: { sync?: () => void; pause?: (on: boolean) => void } };
type WorldFrame = HTMLIFrameElement & { goblinVillage?: unknown };

/** The last colour choice asked about, so the look is not unpacked for every corner. */
const toned: { code: number; look: Look } = { code: -1, look: {} };

function profile() {
  const p = getProgress();
  const next = OPPONENTS.find((o, i) => isUnlocked(i, p.beaten) && !p.beaten.includes(o.id));
  // The number the world shows is the adventure's Elo; the hidden playing strength only picks opponents.
  return { hero: villageHeroOf(p), rating: eloOf(adventureOf(p)), cls: p.schoolClass, beaten: p.beaten.length, next: next?.name ?? "", requests: VILLAGE_CHALLENGERS ? pendingRequests(getRivals()).length : 0 };
}

/**
 * The 3D world, mounted once for the whole game. It stays alive while a house
 * (a page) is open on top of it, so walking back out is instant and Mike
 * stands where he was left. All rules come through the host port: the world
 * asks `world()` what to show and calls `act(id)` when something is tapped.
 */
export function WorldMount({ active, act, onFail }: { active: boolean; act: (id: string) => void; onFail: () => void }) {
  const frame = useRef<WorldFrame>(null);
  const navigate = useNavigate();
  const actRef = useRef(act);
  actRef.current = act;
  const failRef = useRef(onFail);
  failRef.current = onFail;
  const activeRef = useRef(active);
  activeRef.current = active;

  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    let alive = true;
    // Coins won in the village's own lessons and games are chess coins too: they count towards Elo.
    const save = (f: (p: ReturnType<typeof getProgress>) => ReturnType<typeof getProgress>) => updateProgress((p) => { const next = f(p); const won = next.coins - p.coins; return won > 0 ? withChessCoins({ ...next, coins: p.coins }, won) : next; });
    const port = villagePort(getProgress, save, (key) => {
      if (Object.hasOwn(destinations, key)) void navigate({ to: destinations[key] });
    });
    let renderGear: typeof import("@/adventure/scene/town-wear").townOutfit | undefined;
    let requested = false;
    el.goblinVillage = {
      look: () => lookCode(lookOf(getProgress())),
      outfit: (kind: unknown, code: number) => {
        if (!requested) {
          requested = true;
          void import("@/adventure/scene/town-wear").then(m => { if (alive) renderGear = m.townOutfit; }).catch(() => { renderGear = () => []; });
        }
        return renderGear?.(kind === "fluffy" ? "fluffy" : "mike", code);
      },
      ...port,
      profile,
      /** Everything the world shows that comes from the game's rules (see src/lib/world-game.ts). */
      world: () => liveSnapshot(),
      /** Multiplayer: the scene says where the player stands (a few times a second) … */
      me: (raw: unknown) => { if (alive) reportOwn(raw && typeof raw === "object" ? { ...raw, look: lookCode(lookOf(getProgress())) } : raw); },
      /** … and asks which friends to draw. Names come from their profiles; positions are validated numbers. */
      pals: () => currentPals().map((q) => ({ ...q, tone: toneOf(q.look) })),
      /** Colours from the wardrobe: which colour choice the player has (0 = original) … */
      tone: () => toneOf(lookCode(lookOf(getProgress()))),
      /** … and what one corner of a hero part (colour 0–1) becomes in a given choice. Null = as it is. */
      tint: (who: unknown, part: unknown, r: number, g: number, b: number, tone: unknown) => {
        const hero = who === "fluffy" ? "fluffy" : "mike", at = (HERO_PARTS[hero] as readonly string[]).indexOf(String(part));
        if (at < 0 || typeof tone !== "number") return null;
        if (tone !== toned.code) { toned.code = tone; toned.look = lookFromCode(toneOf(tone)); }
        const c = recolor(hero, at, r * 255, g * 255, b * 255, toned.look);
        return c && [c[0] / 255, c[1] / 255, c[2] / 255];
      },
      /** The creature for a challenger (`world().challengers[i].figure`): the ready mesh, or null while it is being fetched. */
      mesh: (name: unknown) => (alive ? townFigure(name) : null),
      /** Asked once when the scene starts: is something else open on top (a house, the forest)? Then it waits with drawing. */
      asleep: () => !activeRef.current,
      /** The 3D scene could not start or lost its graphics context: show the plain list instead. */
      failed: () => { if (alive) failRef.current(); },
      /** A tap on a card, a challenger or the chest. Unknown ids do nothing. */
      act: (id: unknown) => { if (alive && typeof id === "string") actRef.current(id); },
      chooseHero(id: unknown) {
        if (!alive || !isVillageHero(id)) return false;
        updateProgress((p) => withVillageHero(p, id));
        return villageHeroOf(getProgress()) === id;
      },
      watch(id: string) {
        const clip = getClip(id);
        if (alive && clip && clip.cls <= getProgress().schoolClass) void navigate({ to: "/kino", search: { klipp: clip.id } });
      },
      async reply(fen: string, level: number) {
        const [{ botMove }, { getEngine }, { maiaInit }] = await Promise.all([import("@/lib/bot"), import("@/lib/engine"), import("@/lib/maia")]);
        if (!alive) throw Error("Landsbyen er lukket");
        const rating = getProgress().rating;
        const elo = trainingElo(rating, level);
        maiaInit();
        await getEngine().setStrength(elo + ENGINE_ELO_OFFSET);
        if (!alive) throw Error("Partiet er avsluttet");
        return botMove(fen, elo, rating, 370);
      },
    };
    // Same-origin srcdoc. No browser-wide message listener or anonymous progress imports.
    import("../../data/bondelandsbyen.html?raw").then(({ default: html }) => { if (alive) el.srcdoc = html; }).catch(() => { if (alive) failRef.current(); });
    // A scene that never comes up at all (blocked script, broken file) must not lock the player out either.
    const watchdog = window.setTimeout(() => {
      try { if (alive && !el.contentDocument?.querySelector("canvas")) failRef.current(); } catch { if (alive) failRef.current(); }
    }, 20_000);
    return () => { alive = false; window.clearTimeout(watchdog); delete el.goblinVillage; };
  }, [navigate]);

  // Coins, rating, class, quests and post change in the houses: tell the world, so its HUD and its own saves never work from old numbers.
  const p = useProgress();
  const rivals = useRivals();
  useEffect(() => {
    try { (frame.current?.contentWindow as WorldWindow | null)?.goblinWorld?.sync?.(); } catch { /* the world is still loading */ }
  }, [p.coins, p.rating, p.adventure, p.schoolClass, p.villageHero, p.closet, p.xp, p.chests, p.daily, p.dayStats, rivals.encounters, rivals.notes, rivals.shadow, active]);
  useEffect(() => {
    try { (frame.current?.contentWindow as WorldWindow | null)?.goblinWorld?.pause?.(!active); } catch { /* the world is still loading */ }
    if (active) frame.current?.focus({ preventScroll: true });
  }, [active]);

  return (
    <section aria-label="Verden" aria-hidden={!active} className={`game-world${active ? "" : " is-away"}`}>
      <iframe title="Goblin Chess – verden" ref={frame} allowFullScreen tabIndex={active ? 0 : -1} className="block h-full w-full border-0" />
    </section>
  );
}
