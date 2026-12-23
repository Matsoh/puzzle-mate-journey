import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { setPlace, usePlace } from "@/adventure/session";
import { Celebrations } from "./Celebrations";
import { MergeNotice, SyncStatus } from "./SyncStatus";
import { AdventureMount } from "./world/AdventureMount";
import { WorldFallback } from "./world/WorldFallback";
import { WorldMount } from "./world/WorldMount";
import { WorldPresence } from "./world/WorldPresence";
import { useWorldSheets } from "./world/WorldSheets";
import { useProgress } from "@/lib/progress";
import { unlockAudio } from "@/lib/sound";

/** The house a page belongs to – shown in the bar, so he always knows where in the world he is. */
const HOUSE: [string, string][] = [
  ["/trener", "Mike Skolen"], ["/treningsparti", "Mike Skolen"], ["/pusler", "Mike Skolen · Oppgaver"], ["/mike", "Mike"],
  ["/stigen", "Spillhuset · Stigen"], ["/parti", "Spillhuset"], ["/fritt", "Spillhuset · Fritt parti"], ["/rivaler", "Spillhuset · Rivalboken"],
  ["/venner", "Spillhuset · Venner"], ["/live", "Spillhuset · Venner"], ["/spiller", "Spillhuset · Venner"],
  ["/turnering", "Turneringshallen"], ["/kino", "Kinosalen"], ["/eventyr", "Eventyret"],
  ["/avatar", "Huset mitt · Avatar"], ["/fremgang", "Huset mitt · Fremgang"], ["/samling", "Huset mitt · Monsterboken"], ["/partier", "Huset mitt · Mine partier"],
];
export const houseOf = (path: string): string => HOUSE.find(([p]) => path === p || path.startsWith(`${p}/`))?.[1] ?? "Goblin Chess";

/**
 * The game's frame. The 3D world is the home and the only menu: it is mounted
 * once and stays alive, and every page opens on top of it as the inside of a
 * house, with one way back out. No side menu, no bottom bar.
 */
export function GameShell({ children }: { children: ReactNode }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const inWorld = path === "/";
  const world = useWorldSheets();
  const p = useProgress();
  const [failed, setFailed] = useState(false);
  // Two worlds, one at a time: the village (always alive) and the adventure (alive from the gate until he walks back).
  const place = usePlace();
  const [noForest, setNoForest] = useState(false);
  const forestFailed = useCallback(() => { setPlace("village"); setNoForest(true); }, []);
  // A house always opens at its door, not where the last page was scrolled to.
  useEffect(() => { if (!inWorld) window.scrollTo(0, 0); }, [path, inWorld]);

  return (
    <div onPointerDown={unlockAudio}>
      {!failed && <WorldMount active={inWorld && place === "village"} act={world.act} onFail={() => setFailed(true)} />}
      {place === "forest" && <AdventureMount active={inWorld} act={world.act} open={world.open} onFail={forestFailed} />}
      {noForest && inWorld && <button type="button" className="world__toast" onClick={() => setNoForest(false)}><span className="world__bang" aria-hidden>!</span><span className="min-w-0">3D-skogen startet ikke på denne enheten. Monstrene finner du under «Veien til 2000 Elo».</span></button>}
      <WorldPresence active={inWorld && (place === "forest" || !failed)} />
      {inWorld ? (
        <>{failed && place === "village" && <div className="game-interior"><WorldFallback act={world.act} /></div>}{children}</>
      ) : (
        <div className="game-interior">
          <header className="game-bar">
            <Link to="/" className="game-bar__back" aria-label={place === "forest" ? "Gaffelskogen" : "Landsbyen"} data-testid="to-world"><ArrowLeft className="size-4" aria-hidden /><span>{place === "forest" ? "Gaffelskogen" : "Landsbyen"}</span></Link>
            <p className="game-bar__title">{houseOf(path)}</p>
            <div className="game-bar__side"><SyncStatus compact /><span className="chip text-gold" title="Mynter" data-testid="bar-coins">{p.coins ?? 0} 🪙</span></div>
          </header>
          <MergeNotice />
          {children}
        </div>
      )}
      {world.ui}
      <Celebrations />
    </div>
  );
}
