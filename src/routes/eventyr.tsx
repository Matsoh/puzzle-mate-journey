import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Map as MapIcon, RotateCcw } from "lucide-react";
import { leaveResult } from "@/adventure/session";
import { AppHeader } from "@/components/AppHeader";
import { Button } from "@/components/ui/button";
import { PUZZLE_PASS, adventureOf, puzzleResult, puzzleSet, stationOf, stationState, type AdventureReward } from "@/lib/adventure";
import { monsterPortrait } from "@/lib/monsters";
import { getProgress, updateProgress } from "@/lib/progress";
import bank from "@/data/trainer-bank.json";
import { getPuzzle } from "@/lib/puzzles";
import { play, unlockAudio } from "@/lib/sound";
import { cn } from "@/lib/utils";
import { PuzzlePlayer } from "./pusler";

type Search = { s?: string | undefined };

/** A puzzle station in the adventure: five puzzles on the world's theme, four right at the first try to pass. */
export const Route = createFileRoute("/eventyr")({
  ssr: false,
  validateSearch: (s: Record<string, unknown>): Search => ({ s: typeof s["s"] === "string" ? s["s"] : undefined }),
  head: () => ({ meta: [{ title: "Eventyret – Goblin Chess" }] }),
  component: Station,
});

function Station() {
  const { s: id } = Route.useSearch();
  const station = id ? stationOf(id) : undefined;
  // Fixed for the visit: what was open and which puzzles had been seen when he walked in.
  const [start] = useState(() => ({ open: !!id && stationState(adventureOf(getProgress()), id) !== "locked", seen: new Set(getProgress().seenPuzzles) }));
  const ids = useMemo(() => (id ? puzzleSet(id) : []), [id]);
  const [round, setRound] = useState(0);
  const [current, setCurrent] = useState(0);
  const [results, setResults] = useState<boolean[]>([]);
  const [reward, setReward] = useState<(AdventureReward & { passed: boolean }) | null>(null);
  const settled = useRef(-1);
  const done = ids.length > 0 && current >= ids.length;

  useEffect(() => {
    if (!done || !id || settled.current === round) return;
    settled.current = round;
    const solved = results.filter(Boolean).length;
    let got: (AdventureReward & { passed: boolean }) | null = null;
    updateProgress((p) => { const r = puzzleResult(p, id, solved); got = r.reward; return r.p; });
    if (got) { const g = got as AdventureReward & { passed: boolean }; leaveResult({ station: id, outcome: g.passed ? "win" : "loss", first: g.first, coins: g.coins, eloBefore: g.eloBefore, eloAfter: g.eloAfter, openedWorld: null }); }
    setReward(got);
    play(solved >= PUZZLE_PASS ? "win" : "lose");
  }, [done, id, results, round]);

  if (!station || station.def.kind !== "puzzle" || !station.def.figure || !start.open || !ids.length) {
    return (
      <main className="page-layout">
        <AppHeader title="Eventyret" />
        <div className="card-game mx-auto max-w-lg space-y-3 p-6 text-center">
          <p className="font-semibold">Denne gåten er ikke åpen ennå.</p>
          <Link to="/" className="btn-game btn-primary w-full"><MapIcon /> Tilbake til eventyret</Link>
        </div>
      </main>
    );
  }
  const { def, world } = station;
  const key = ids[current];
  const extra = world.n === 2 ? bank.find(q=>q.id===key) : undefined;
  const puzzle = key ? getPuzzle(key) ?? (extra && {...extra,themes:extra.lichessThemes}) : undefined;
  const solved = results.filter(Boolean).length;
  const again = () => { setRound((r) => r + 1); setCurrent(0); setResults([]); setReward(null); };

  return (
    <main className="page-layout" onPointerDown={unlockAudio}>
      <AppHeader title={def.name} />
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex gap-2" data-testid="adv-dots">
            {ids.map((pid, i) => (
              <span key={pid} className={cn("grid size-9 place-items-center rounded-lg border text-sm font-medium", results[i] === true && "bg-success/30 border-success", results[i] === false && "bg-destructive/30 border-destructive", results[i] === undefined && i === current && "border-primary animate-pulse", results[i] === undefined && i !== current && "border-border")}>
                {results[i] === true ? "✓" : results[i] === false ? "✗" : i + 1}
              </span>
            ))}
          </div>
          <span className="chip">{world.name} · {PUZZLE_PASS} av {ids.length} for å klare den</span>
        </div>

        {done ? (
          <div className="mx-auto max-w-lg space-y-4 animate-pop" data-testid="adv-summary">
            <div className="card-game space-y-2 p-6 text-center">
              <img src={monsterPortrait(def.figure)} alt="" width={120} height={120} className="mx-auto" draggable={false} />
              <p className="text-3xl font-semibold text-primary">{solved >= PUZZLE_PASS ? "Gåten er løst!" : "Nesten!"}</p>
              <p className="text-2xl font-semibold">{solved} / {ids.length} på første forsøk</p>
              <p className="italic">«{solved >= PUZZLE_PASS ? def.winLine : "Fire av fem må til. Se på dem en gang til – du er nær."}»</p>
              {reward && reward.coins > 0 && (
                <div className="flex flex-wrap justify-center gap-2 pt-1">
                  <span className="chip text-gold" data-testid="coins-won">+{reward.coins} 🪙</span>
                  {reward.eloAfter > reward.eloBefore && <span className="chip">Elo {reward.eloBefore} → {reward.eloAfter}</span>}
                  <span className="chip text-accent">★ Ny stjerne</span>
                </div>
              )}
            </div>
            <div className="grid gap-3">
              <Link to="/" className="btn-game btn-primary w-full" data-testid="to-map"><MapIcon /> Tilbake til eventyret</Link>
              <Button variant="outline" onClick={again}><RotateCcw /> {solved >= PUZZLE_PASS ? "Øv en gang til" : "Prøv igjen"}</Button>
            </div>
          </div>
        ) : puzzle ? (
          <PuzzlePlayer key={`${round}:${puzzle.id}`} puzzle={puzzle} alreadyRated={round > 0 || start.seen.has(puzzle.id)} onResult={(ok) => setResults((r) => { const next = [...r]; next[current] = ok; return next; })} onNext={() => setCurrent((c) => c + 1)} />
        ) : null}
      </div>
    </main>
  );
}
