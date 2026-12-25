import { useEffect } from "react";
import { Heart, ShieldCheck, Timer, X, Link2, Sparkles, RotateCcw } from "lucide-react";
import type { Adventure } from "@/adventure/scene/game";
import { Board } from "@/components/Board";
import type { RiverFight } from "@/lib/river-guards";

type Props = { game: Adventure; fight: RiverFight };
function RiverDuel({ game, fight }: Props) {
  const q = fight.trial!;
  const { puzzle, current, next, result, seconds, solved } = q;
  useEffect(() => {
    const frame = requestAnimationFrame(() => q.ready(performance.now()));
    return () => cancelAnimationFrame(frame);
  }, [q]);
  return (
    <div
      className="king-screen river-duel"
      role="dialog"
      aria-modal="true"
      aria-label="Bryt bindingen"
    >
      <div className="king-duel">
        <div className="king-board">
          <Board
            key={puzzle.id + (result ?? "play")}
            fen={current.fen}
            orientation={puzzle.white ? "white" : "black"}
            canMove={!result}
            lastMove={[current.from, current.to]}
            arrows={
              result && !solved && next
                ? [{ startSquare: next.from, endSquare: next.to, color: "#1a956c" }]
                : []
            }
            onMove={(from, to) => {
              let ok = false;
              game.riverAction((j) => {
                if (j.fight?.trial === q) ok = q.move(from, to, performance.now());
              });
              return ok;
            }}
          />
        </div>
        <div className="king-copy">
          <button
            className="king-exit"
            aria-label="Til Gaffelskogen"
            onClick={() => game.returnForest()}
          >
            <X size={18} />
          </button>
          <span className="king-label">Bindeglød · {puzzle.rating}</span>
          <h2>
            {!result
              ? puzzle.white
                ? "Hvit i trekket"
                : "Svart i trekket"
              : result === "fast"
                ? "Superglimt!"
                : solved
                  ? "Skjoldet er ditt!"
                  : result === "timeout"
                    ? "Tiden gikk ut"
                    : "Se på pila"}
          </h2>
          {!result ? (
            <>
              <div className={"king-clock" + (seconds <= 8 ? " danger" : "")}>
                <Timer size={19} />
                0:{String(seconds).padStart(2, "0")}
                <span>
                  <i style={{ width: (100 * seconds) / 30 + "%" }} />
                </span>
              </div>
              <p>
                {q.cursor
                  ? "Fortsett kombinasjonen."
                  : fight.guard.name +
                    " traff deg. Finn beste trekk. Motstanderen svarer automatisk."}
              </p>
              <small>
                Riktig løsning gir skjold. Klarer du det på ti sekunder, gir neste Glimt dobbelt
                treff.
              </small>
            </>
          ) : (
            <>
              <p role="status">
                {solved ? (
                  result === "fast" ? (
                    "Dobbelt treff og skjold mot neste treff!"
                  ) : (
                    "Skjoldet tar neste treff."
                  )
                ) : (
                  <>
                    {fight.hearts === 1 ? "Du mistet siste hjerte." : "Du mistet ett hjerte."}
                    {next && (
                      <strong>
                        Prøv {next.from}–{next.to}.
                      </strong>
                    )}
                  </>
                )}
              </p>
              <small>{q.lesson}</small>
              <button
                className="king-action"
                onClick={() => game.riverAction((j) => j.fight?.resume())}
              >
                {!solved && fight.hearts === 1 ? "Se resultatet" : "Tilbake · kast Glimt"}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
export function RiverCombatHud({ game, fight: f }: Props) {
  if (f.trial) return <RiverDuel game={game} fight={f} />;
  const free = f.phase === "free";
  if (free || f.phase === "lost")
    return (
      <div className="river-resolve" role="dialog" aria-modal="true" aria-label={f.guard.name}>
        <section>
          <small>
            {free ? (f.practice ? "Du vant vennskapskampen" : "Vokteren er fri") : "Nytt forsøk"}
          </small>
          <h2>{f.guard.name}</h2>
          <p>
            {free && f.id === 1 && f.hunt && !f.practice
              ? "Jeg kan løsne nettet, men bare du kan redde Lillekongen. Følg stien til kokongen!"
              : free && f.id === 4 && f.hunt && !f.practice
                ? "Én ed står igjen. Slå meg ved sjakkbrettet, så kjemper vi sammen."
                : free
                  ? f.practice
                    ? "«Godt spilt! Skal vi reise videre sammen?»"
                    : "«" + f.guard.thanks + "»"
                  : "Du har beholdt alt du fant. Gå ut av feltet eller hopp rett før treffet. Kast Glimt når gullringen vises."}
          </p>
          <div>
            <button
              onClick={() =>
                game.riverAction((j) => {
                  if (!free) return j.retry();
                  j.finish(true);
                  if (f.id === 4 && !j.canFollow(4)) j.council = true;
                })
              }
            >
              {free ? <Heart size={17} /> : <RotateCcw size={17} />}
              {free
                ? game.journey?.canFollow(f.id)
                  ? "Bli med meg"
                  : "Til sjakkbrettet"
                : "Prøv igjen"}
            </button>
            <button
              onClick={() =>
                game.riverAction((j) => (free ? j.finish(false) : j.travelPeacefully(true)))
              }
            >
              {free ? "Vi sees!" : "Utforsk i fred"}
            </button>
          </div>
        </section>
      </div>
    );
  return (
    <>
      <div className="guard-health">
        <div aria-label={f.hearts + " av 3 hjerter"}>
          {[0, 1, 2].map((i) => (
            <Heart
              key={i}
              size={19}
              color={f.hearts > i ? "#ff778a" : "#94516c"}
              fill={f.hearts > i ? "#ee4065" : "transparent"}
            />
          ))}
          {f.shield && <ShieldCheck size={20} color="#8effff" aria-label="Skjold" />}
        </div>
        <strong>{f.guard.name}</strong>
        <div aria-label={f.hp + " treff igjen"}>
          {Array.from({ length: f.guard.health + (f.hunt && f.id > 0 ? 1 : 0) }, (_, i) => (
            <Link2 key={i} size={19} color={i < f.hp ? "#ffe189" : "#6a6b88"} />
          ))}
        </div>
      </div>
      <div
        className={
          "guard-hint " +
          (f.phase === "open" ? "ready" : f.phase === "warn" ? (f.magic ? "magic" : "warning") : "")
        }
        role="status"
      >
        {f.phase === "warn" && (
          <small>{f.magic ? "Bindeglød · 30 sekunder i sjakk" : f.guard.spell}</small>
        )}
        {f.phase === "open" && (
          <small>
            {f.feedback} <Sparkles size={13} /> F · stjerneknappen
          </small>
        )}
        <strong>{f.cue}</strong>
      </div>
    </>
  );
}
