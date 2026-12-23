import { Button } from "@/components/ui/button";
import { ArrowRight, RotateCcw, Lightbulb, Swords, House, Puzzle as PuzzleIcon } from "lucide-react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Chess } from "chess.js";
import { AppHeader } from "@/components/AppHeader";
import { Board } from "@/components/Board";
import { CoachBubble } from "@/components/CoachAvatar";
import { getPuzzle, pickDaily, PUZZLES, themeLabels, type Puzzle } from "@/lib/puzzles";
import { getProgress, markActive, today, updateProgress, useProgress, withHistoryPoint } from "@/lib/progress";
import { puzzleCoins } from "@/lib/economy";
import { withChessCoins } from "@/lib/adventure";
import { withMotifs } from "@/lib/collection";
import { announceDiscovery, celebrateBadges, celebrateDiff } from "@/lib/celebrate";
import { K_PUZZLE, newRating, XP } from "@/lib/rules";
import { applyBadges } from "@/lib/badges";
import { play, unlockAudio } from "@/lib/sound";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/pusler")({
  ssr: false,
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Dagens pusler – Goblin Chess" },
      { name: "description", content: "5 nye taktikkpusler hver dag tilpasset din puslerating." },
      { property: "og:title", content: "Dagens pusler – Goblin Chess" },
      { property: "og:description", content: "Gafler, bindinger, spyd og matt – 5 pusler hver dag." },
    ],
  }),
  component: Puzzles,
});

type Status = "intro" | "yourTurn" | "solved" | "failed" | "retry";

function Puzzles() {
  const p = useProgress();
  const [ids, setIds] = useState<string[]>([]);
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    const t = today();
    const s = getProgress();
    if (s.daily?.day === t && s.daily.ids.length) {
      setIds(s.daily.ids);
      const firstOpen = s.daily.ids.findIndex((id) => !s.daily!.results[id]);
      setCurrent(firstOpen < 0 ? s.daily.ids.length : firstOpen);
    } else {
      const picked = pickDaily(PUZZLES, s.puzzleRating, s.seenPuzzles, t);
      updateProgress((x) => ({ ...x, daily: { day: t, ids: picked, results: {} } }));
      setIds(picked);
      setCurrent(0);
    }
  }, []);

  const results = p.daily?.results ?? {};
  const puzzle = ids[current] ? getPuzzle(ids[current]) : undefined;
  const allDone = ids.length > 0 && current >= ids.length;

  return (
    <main className="page-layout" onPointerDown={unlockAudio}>
      <AppHeader house="school" title="Dagens pusler" />
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex gap-2">
            {ids.map((id, i) => (
              <span
                key={id}
                className={cn(
                  "grid size-9 place-items-center rounded-lg border text-sm font-medium",
                  results[id] === "solved" && "bg-success/30 border-success",
                  results[id] === "failed" && "bg-destructive/30 border-destructive",
                  !results[id] && i === current && "border-primary animate-pulse",
                  !results[id] && i !== current && "border-border",
                )}
              >
                {results[id] === "solved" ? "✓" : results[id] === "failed" ? "✗" : i + 1}
              </span>
            ))}
          </div>
          <span className="chip"><PuzzleIcon className="size-3" /> {p.puzzleRating}</span>
        </div>

        {allDone ? (
          <DailySummary ids={ids} results={results} />
        ) : puzzle ? (
          <PuzzlePlayer key={puzzle.id} puzzle={puzzle} alreadyRated={!!results[puzzle.id]} onNext={() => setCurrent((c) => c + 1)} />
        ) : null}
      </div>
    </main>
  );
}

/** One puzzle. `onResult` (optional) hears whether it was solved at the first try – the adventure's puzzle stations use it. */
export function PuzzlePlayer({ puzzle, alreadyRated, onNext, onResult }: { puzzle: Puzzle; alreadyRated: boolean; onNext: () => void; onResult?: (solved: boolean) => void }) {
  const solution = puzzle.moves.split(" ");
  const chess = useRef(new Chess(puzzle.fen));
  const [fen, setFen] = useState(puzzle.fen);
  const [idx, setIdx] = useState(0);
  const [status, setStatus] = useState<Status>("intro");
  const [lastMove, setLastMove] = useState<[string, string] | null>(null);
  const [shake, setShake] = useState(false);
  const [delta, setDelta] = useState<number | null>(null);
  const [coins, setCoins] = useState(0);
  const [hintSquare, setHintSquare] = useState<string | null>(null);
  const rated = useRef(alreadyRated);
  const playerColor = puzzle.fen.split(" ")[1] === "w" ? "b" : "w";

  const playUci = useCallback((uci: string) => {
    const mv = chess.current.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || "q" });
    setFen(chess.current.fen());
    setLastMove([mv.from, mv.to]);
    play(chess.current.inCheck() ? "check" : mv.captured ? "capture" : "move");
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      playUci(solution[0]!);
      setIdx(1);
      setStatus("yourTurn");
    }, 700);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const told = useRef(false);
  const rate = (solved: boolean) => {
    if (!told.current) { told.current = true; onResult?.(solved); }
    if (rated.current) return;
    rated.current = true;
    updateProgress((p0) => {
      const r = newRating(p0.puzzleRating, puzzle.rating, solved ? 1 : 0, K_PUZZLE);
      setDelta(r - p0.puzzleRating);
      const paid = puzzleCoins(p0, puzzle.id, solved);
      setCoins(paid);
      let p = {
        ...p0,
        puzzleRating: r,
        xp: p0.xp + (solved ? XP.puzzleSolved : XP.puzzleFailed),
        puzzlesSolved: p0.puzzlesSolved + (solved ? 1 : 0),
        puzzlesTried: p0.puzzlesTried + 1,
        seenPuzzles: [...new Set([...p0.seenPuzzles, puzzle.id])],
        daily: p0.daily ? { ...p0.daily, results: { ...p0.daily.results, [puzzle.id]: solved ? "solved" : "failed" } } : p0.daily,
      } as typeof p0;
      // Coins won on puzzles count towards the adventure's Elo number.
      p = withChessCoins(p, paid);
      const done = p.daily && p.daily.ids.every((id) => p.daily!.results[id]);
      if (done) p.xp += XP.dailyAllDone;
      if (solved) {
        const m = withMotifs(p, puzzle.themes);
        p = m.progress;
        if (m.discovered.length) announceDiscovery(m.discovered);
      }
      p = withHistoryPoint(markActive(p));
      const b = applyBadges(p);
      celebrateDiff(p0, b.progress);
      celebrateBadges(b.earned);
      return b.progress;
    });
  };

  const onMove = (from: string, to: string) => {
    if (status !== "yourTurn" && status !== "retry") return false;
    const expected = solution[idx] ?? "";
    let mv;
    try {
      mv = chess.current.move({ from, to, promotion: expected?.[4] || "q" });
    } catch {
      return false;
    }
    const uci = mv.from + mv.to;
    const correct = uci === expected.slice(0, 4) || chess.current.isCheckmate();
    setFen(chess.current.fen());
    setLastMove([mv.from, mv.to]);
    setHintSquare(null);
    if (!correct) {
      play("wrong");
      setShake(true);
      setTimeout(() => {
        chess.current.undo();
        setFen(chess.current.fen());
        setShake(false);
      }, 600);
      if (status === "yourTurn") rate(false);
      setStatus("failed");
      return true;
    }
    const next = idx + 1;
    if (next >= solution.length || chess.current.isCheckmate()) {
      play("correct");
      if (status === "yourTurn") rate(true);
      setStatus("solved");
      return true;
    }
    play("correct");
    setTimeout(() => {
      playUci(solution[next]!);
      setIdx(next + 1);
    }, 450);
    return true;
  };

  const showSolution = () => {
    const expected = solution[idx] ?? "";
    setHintSquare(expected.slice(0, 2));
  };

  const labels = themeLabels(puzzle);
  const arrows = hintSquare && status !== "solved" ? [{ startSquare: solution[idx]!.slice(0, 2), endSquare: solution[idx]!.slice(2, 4), color: "var(--arrow-good)" }] : [];

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
      <div className="mx-auto w-full max-w-[min(94vw,66vh)]">
        <Board fen={fen} orientation={playerColor === "w" ? "white" : "black"} onMove={onMove} canMove={status === "yourTurn" || status === "retry"} lastMove={lastMove} arrows={arrows} shake={shake} />
      </div>
      <div className="space-y-4">
        <div className="card-game p-4 space-y-2">
          <div className="flex flex-wrap gap-2">
            {labels.map((l) => (
              <span key={l} className="chip text-accent">{l}</span>
            ))}
            <span className="chip">Rating {puzzle.rating}</span>
          </div>
          <p className="text-xl font-semibold">{playerColor === "w" ? "Hvit" : "Svart"} i trekket</p>
        </div>

        {status === "intro" && <CoachBubble>Se nøye på stillingen… motstanderen flytter først!</CoachBubble>}
        {status === "yourTurn" && <CoachBubble>Finn det beste trekket! Tips: {labels[0] ? `se etter ${labels[0].toLowerCase()}` : "sjekk sjakker og slag først"}.</CoachBubble>}
        {status === "retry" && <CoachBubble>Prøv igjen – du klarer det! 💪</CoachBubble>}
        {status === "failed" && (
          <div className="space-y-3 animate-pop">
            <CoachBubble>Nesten! Det var ikke helt riktig. {delta !== null && <b>({delta} poeng)</b>}</CoachBubble>
            <div className="grid grid-cols-2 gap-3">
              <Button variant="outline" className="" onClick={() => setStatus("retry")}><RotateCcw /> Prøv igjen</Button>
              <Button variant="outline" className="" onClick={() => { setStatus("retry"); showSolution(); }}><Lightbulb /> Vis trekk</Button>
            </div>
            <Button className=" w-full" onClick={onNext}>Neste pusle <ArrowRight /></Button>
          </div>
        )}
        {status === "solved" && (
          <div className="space-y-3 animate-pop">
            <div className="card-game p-5 text-center">
              <p className="text-2xl font-semibold text-primary">Riktig!</p>
              {delta !== null && <p className="chip mt-2 text-success">+{delta} puslerating · +{XP.puzzleSolved} XP{coins > 0 ? ` · +${coins} 🪙` : ""}</p>}
            </div>
            <Button className=" w-full" onClick={onNext}>Neste pusle <ArrowRight /></Button>
          </div>
        )}
      </div>
    </div>
  );
}

function DailySummary({ ids, results }: { ids: string[]; results: Record<string, string> }) {
  const solved = ids.filter((id) => results[id] === "solved").length;
  useEffect(() => {
    play("win");
  }, []);
  return (
    <div className="mx-auto max-w-lg space-y-4 animate-pop">
      <div className="card-game p-6 text-center space-y-2">
        <p className="text-3xl font-semibold text-primary">Ferdig for i dag!</p>
        <p className="text-2xl font-semibold">{solved} / {ids.length} løst</p>
        <span className="chip text-accent">+{XP.dailyAllDone} XP bonus</span>
      </div>
      <CoachBubble>
        {solved >= 4 ? "Fantastisk! Hjernen din er en tornado av taktikk! 🌪️" : solved >= 2 ? "Godt jobbet! Hver dag blir du litt skarpere." : "Tøffe pusler i dag! Det er sånn man blir sterk. Nye pusler i morgen!"}
      </CoachBubble>
      <div className="grid gap-3">
        <Link to="/stigen" className="btn-game btn-secondary"><Swords /> Utfordre en motstander</Link>
        <Link to="/" className="btn-game btn-ghost"><House /> Landsbyen</Link>
      </div>
    </div>
  );
}
